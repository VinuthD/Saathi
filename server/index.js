'use strict';
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const express = require('express');
const multer = require('multer');
const config = require('./config');
const providers = require('./providers');
const companion = require('./companion');
const { Users, Profiles, Facts, Sessions, Messages, Summaries, Followups, Contacts, Voices, Consents, FamilyTokens, Safety, forgetEverything, db, now } = require('./db');
const voices = require('./voices');
const personalVoice = require('./personalvoice');
const onboarding = require('./onboarding');
const { detectLanguageName, hasAny, WORDS } = require('../public/i18n');
const { phrase, LANGS } = require('../public/i18n');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 'loopback'); // correct client IPs behind a local tunnel (cloudflared / ngrok)
app.use(express.json({ limit: '200kb' }));
app.use(express.text({ type: 'text/plain', limit: '50kb' })); // navigator.sendBeacon bodies

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 25 * 1024 * 1024, files: 12 } });

// --------------------------------------------------------------- helpers
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
function bodyObj(req) {
  if (typeof req.body === 'string') { try { return JSON.parse(req.body); } catch { return {}; } }
  return req.body || {};
}
function elder(req, res, next) {
  const token = req.get('x-device-token') || bodyObj(req).token;
  const user = token && Users.byToken(token);
  if (!user) return res.status(401).json({ error: 'unknown_device' });
  req.user = user; next();
}
function family(req, res, next) {
  const user = FamilyTokens.user(req.get('x-family-token') || '');
  if (!user) return res.status(401).json({ error: 'not_paired' });
  req.user = user; next();
}
const buckets = new Map();
function rateLimit(perMinute, keyFn) {
  return (req, res, next) => {
    const k = `${req.path}|${keyFn ? keyFn(req) : (req.get('x-device-token') || req.get('x-family-token') || req.ip)}`;
    const b = buckets.get(k) || { n: 0, t: Date.now() };
    if (Date.now() - b.t > 60000) { b.n = 0; b.t = Date.now(); }
    b.n++; buckets.set(k, b);
    if (b.n > perMinute) return res.status(429).json({ error: 'rate_limited' });
    next();
  };
}
function keytermsFor(user) {
  const names = [user.name, user.call_name, user.companion_name, ...Contacts.list(user.id).map((c) => c.name)];
  return [...new Set(names.filter(Boolean))].slice(0, 30);
}
function sttLangFor(user) {
  if (user.onboarded) return user.lang;
  return ['welcome', 'language', 'language_confirm'].includes(user.onboarding_step) ? null : user.lang;
}

// --------------------------------------------------------------- elder app API
app.get('/api/health', (req, res) => {
  res.json({ ok: true, version: require('../package.json').version, capabilities: providers.capabilities(), accessCodeRequired: !!config.accessCode, loginRequired: !config.allowGuest });
});

require('./auth').install(app, { rateLimit, bodyObj, wrap, family });

app.post('/api/session/start', wrap(async (req, res) => {
  const b = bodyObj(req);
  let user = b.token ? Users.byToken(b.token) : null;
  if (!user) {
    if (!config.allowGuest) return res.status(401).json({ error: 'login_required' });
    if (config.accessCode && b.accessCode !== config.accessCode) return res.status(403).json({ error: 'access_code_required' });
    user = Users.create();
  }
  // Close and summarise any session that was left open (app closed without saying bye).
  for (const s of db.prepare('SELECT id FROM sessions WHERE user_id=? AND ended_at IS NULL').all(user.id)) {
    Sessions.end(s.id); companion.summarizeSession(user.id, s.id).catch(() => {});
  }
  const profiles = companion.ensureProfiles(user);
  const want = Number(b.profileId) || user.current_profile_id;
  const profile = profiles.find((p) => p.id === want) || profiles[0];
  Users.update(user.id, { current_profile_id: profile.id });
  const session = Sessions.start(user.id, profile.id);
  const greeting = await companion.greet(Users.byId(user.id), session);
  res.json({ token: user.device_token, sessionId: session.id, capabilities: providers.capabilities(), greeting });
}));

app.post('/api/turn', rateLimit(40), upload.single('audio'), elder, wrap(async (req, res) => {
  const b = req.body || {};
  const session = Sessions.get(b.sessionId);
  if (!session || session.user_id !== req.user.id) return res.status(400).json({ error: 'bad_session' });
  let text = typeof b.text === 'string' ? b.text : '';
  let sttLang = b.lang && LANGS[b.lang] ? b.lang : null;
  if (req.file && req.file.size > 0) {
    if (req.file.size > 4 * 1024 * 1024) return res.status(413).json({ error: 'audio_too_long' });
    try {
      const r = await providers.transcribe(req.file.buffer, req.file.mimetype, sttLangFor(req.user), {
        keyterms: keytermsFor(req.user), mockText: process.env.NODE_ENV === 'test' ? b.mockText : undefined,
      });
      text = r.text; sttLang = r.lang || sttLang;
    } catch (err) {
      console.error('[stt]', err.kind, err.message);
      return res.status(502).json({ error: 'stt_failed', kind: err.kind || 'unknown' });
    }
  }
  const out = await companion.handleTurn(Users.byId(req.user.id), session, { text, sttLang, listenMode: b.listenMode });
  res.json(out);
}));

const ttsCache = new Map();
app.post('/api/tts', rateLimit(90), elder, wrap(async (req, res) => {
  const { text, lang, profileId } = bodyObj(req);
  const user = req.user;
  const L = LANGS[lang] ? lang : user.lang;
  const profile = Profiles.get(user.id, Number(profileId) || user.current_profile_id) || null;
  let voice = companion.resolveProfileVoice(user, profile);
  if (voice.provider === 'browser') return res.status(204).end();
  const pace = user.speech_pace;
  const key = crypto.createHash('sha1').update([voice.provider, voice.id, L, pace, text].join('|')).digest('hex');
  let hit = ttsCache.get(key);
  if (!hit) {
    try {
      hit = await providers.synthesize({ text, lang: L, voice, pace });
    } catch (err) {
      console.error('[tts]', voice.provider, err.kind, err.message);
      // A cloned-voice failure falls back to a standard voice rather than going silent.
      if (voice.cloned) {
        voice = voices.resolve(user.id, voices.defaultVoiceId('female'));
        if (voice.provider !== 'browser') { try { hit = await providers.synthesize({ text, lang: L, voice, pace }); } catch { /* fall through */ } }
        if (!hit) return res.status(204).end(); // the phone's own voice speaks instead
      }
      if (!hit) return res.status(502).json({ error: 'tts_failed', kind: err.kind || 'unknown' });
    }
    ttsCache.set(key, hit);
    if (ttsCache.size > 300) ttsCache.delete(ttsCache.keys().next().value);
  }
  res.set('content-type', hit.mime).set('cache-control', 'private, max-age=86400').send(hit.audio);
}));

app.post('/api/session/end', elder, wrap(async (req, res) => {
  const { sessionId } = bodyObj(req);
  const s = Sessions.get(sessionId);
  if (s && s.user_id === req.user.id) {
    Sessions.end(s.id);
    companion.summarizeSession(req.user.id, s.id).catch(() => {});
  }
  res.json({ ok: true });
}));

app.get('/api/me', elder, (req, res) => {
  const u = req.user; const st = Users.state(u);
  res.json({
    settings: companion.settings(u), voice: companion.voiceInfo(u), pairingCode: u.pairing_code, onboarded: !!u.onboarded,
    name: u.call_name || u.name || null, phone: u.phone ? `••••••${u.phone.slice(-4)}` : null,
    shareWithFamily: !!st.shareWithFamily, contacts: Contacts.list(u.id).map((c) => ({ id: c.id, name: c.name, relation: c.relation, phone: c.phone })),
    hasClonedVoice: !!Voices.active(u.id),
  });
});

app.post('/api/settings', elder, (req, res) => {
  const b = bodyObj(req); const u = req.user; const f = {};
  if (b.lang && LANGS[b.lang]) f.lang = b.lang;
  if (b.pace) f.speech_pace = Math.min(1.3, Math.max(0.6, Number(b.pace)));
  if (b.volume) f.volume = Math.min(2, Math.max(0.4, Number(b.volume)));
  if (['tap', 'handsfree'].includes(b.listenMode)) f.listen_mode = b.listenMode;
  if (['male', 'female'].includes(b.voiceGender)) f.voice_gender = b.voiceGender;
  Users.update(u.id, f);
  if (typeof b.shareWithFamily === 'boolean') { const st = Users.state(u); st.shareWithFamily = b.shareWithFamily; Users.setState(u.id, st); }
  if (typeof b.useClonedVoice === 'boolean') { const v = Voices.active(u.id); if (v) Voices.setAccepted(v.id, b.useClonedVoice ? 1 : 0); }
  if (b.restartSetup) Users.update(u.id, { onboarded: 0, onboarding_step: 'welcome' });
  const fresh = Users.byId(u.id);
  res.json({ settings: companion.settings(fresh), voice: companion.voiceInfo(fresh) });
});

app.get('/api/memory', elder, (req, res) => {
  const id = req.user.id;
  res.json({ facts: Facts.list(id), summaries: Summaries.list(id).slice(0, 30), followups: Followups.pending(id) });
});
app.delete('/api/memory/fact/:id', elder, (req, res) => res.json({ deleted: Facts.removeById(req.user.id, Number(req.params.id)) }));
app.delete('/api/memory/summary/:id', elder, (req, res) => res.json({ deleted: Summaries.removeById(req.user.id, Number(req.params.id)) }));
app.delete('/api/memory', elder, (req, res) => { forgetEverything(req.user.id); res.json({ ok: true }); });
app.delete('/api/account', elder, wrap(async (req, res) => {
  for (const v of Voices.list(req.user.id).filter((x) => x.status === 'active')) await personalVoice.remove(req.user, v.id).catch(() => {});
  Users.delete(req.user.id);
  res.json({ ok: true });
}));

// --------------------------------------------------------------- dashboard, profiles, voice library
function profileOut(user, p) {
  const v = companion.voiceInfo(user, p);
  const entry = voices.catalog(user.id).find((c) => c.id === p.voice_id);
  return { ...companion.profileInfo(p), voice: v, voiceName: entry ? entry.name : null, voiceType: String(p.voice_id).startsWith('clone:') ? 'personal' : 'standard', lastTalkedAt: p.last_talked_at };
}
app.get('/api/dashboard', elder, (req, res) => {
  const u = req.user;
  if (!u.onboarded) Users.update(u.id, { onboarded: 1, onboarding_step: 'done' }); // the dashboard replaces the old setup guide
  const profiles = companion.ensureProfiles(u);
  const st = Users.state(u);
  res.json({
    version: require('../package.json').version,
    me: { name: u.call_name || u.name || null, lang: u.lang, phone: u.phone ? `••••••${u.phone.slice(-4)}` : null, pairingCode: u.pairing_code, shareWithFamily: !!st.shareWithFamily },
    settings: companion.settings(Users.byId(u.id)),
    profiles: profiles.map((p) => profileOut(u, p)),
    currentProfileId: u.current_profile_id || profiles[0].id,
    catalog: voices.catalog(u.id),
    capabilities: providers.capabilities(),
    contacts: Contacts.list(u.id).map((c) => ({ name: c.name, relation: c.relation, phone: c.phone })),
    demoMode: config.llm.provider === 'mock',
  });
});

function profileFields(req, res) {
  const b = bodyObj(req); const f = {};
  if (b.name !== undefined) { f.name = String(b.name).trim().slice(0, 40); if (!f.name) { res.status(400).json({ error: 'name_required' }); return null; } }
  if (b.relation !== undefined) f.relation = String(b.relation).trim().slice(0, 40);
  if (b.kind !== undefined) f.kind = b.kind === 'ai' ? 'ai' : 'family';
  if (b.photo !== undefined) {
    if (b.photo && !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(b.photo)) { res.status(400).json({ error: 'bad_photo' }); return null; }
    if (b.photo && b.photo.length > 300000) { res.status(413).json({ error: 'photo_too_large' }); return null; }
    f.photo = b.photo || null;
  }
  if (b.voiceId !== undefined) {
    if (!voices.isValidVoiceId(req.user.id, b.voiceId)) { res.status(400).json({ error: 'unknown_voice' }); return null; }
    f.voice_id = b.voiceId;
    // Choosing a family member's personal voice yourself counts as agreeing to hear it.
    if (b.voiceId.startsWith('clone:')) Voices.setAccepted(Number(b.voiceId.slice(6)), 1);
  }
  return f;
}
app.post('/api/profiles', elder, (req, res) => {
  const f = profileFields(req, res); if (!f) return;
  if (!f.name) return res.status(400).json({ error: 'name_required' });
  if (Profiles.list(req.user.id).length >= 12) return res.status(400).json({ error: 'too_many_profiles' });
  const id = Profiles.add(req.user.id, { kind: 'family', voice_id: voices.defaultVoiceId('female'), ...f });
  res.json({ profile: profileOut(req.user, Profiles.get(req.user.id, id)) });
});
app.patch('/api/profiles/:id', elder, (req, res) => {
  const p = Profiles.get(req.user.id, Number(req.params.id));
  if (!p) return res.status(404).json({ error: 'not_found' });
  const f = profileFields(req, res); if (!f) return;
  Profiles.update(req.user.id, p.id, f);
  const after = Profiles.get(req.user.id, p.id);
  if (String(after.voice_id).startsWith('clone:') && (f.name || f.relation !== undefined)) Voices.rename(req.user.id, Number(after.voice_id.slice(6)), after.name, after.relation);
  res.json({ profile: profileOut(req.user, after) });
});
app.delete('/api/profiles/:id', elder, wrap(async (req, res) => {
  const all = Profiles.list(req.user.id);
  if (all.length <= 1) return res.status(400).json({ error: 'last_profile' });
  const p = all.find((x) => x.id === Number(req.params.id));
  if (!p) return res.status(404).json({ error: 'not_found' });
  const n = Profiles.remove(req.user.id, p.id);
  if (req.user.current_profile_id === p.id) Users.update(req.user.id, { current_profile_id: null });
  // Deleting a loved one's card also deletes their personal voice, unless another card still uses it.
  let voiceDeleted = false;
  if (String(p.voice_id).startsWith('clone:') && !all.some((x) => x.id !== p.id && x.voice_id === p.voice_id)) {
    voiceDeleted = !!(await personalVoice.remove(req.user, Number(p.voice_id.slice(6))));
  }
  res.json({ deleted: n, voiceDeleted });
}));

// --------------------------------------------------------------- personal voices (from the dashboard)
app.get('/api/personal-voice/info', elder, wrap(async (req, res) => {
  res.json(await personalVoice.info(req.user, String(req.query.lang || req.user.lang)));
}));

function sendVoiceError(res, e) {
  if (e instanceof personalVoice.VoiceError) return res.status(e.status).json({ error: e.code, message: e.message, ...e.extra });
  throw e;
}
const voiceUpload = upload.fields([{ name: 'consent', maxCount: 1 }, { name: 'sample', maxCount: 1 }, { name: 'samples', maxCount: 10 }]);

app.post('/api/personal-voice', elder, rateLimit(6), voiceUpload, wrap(async (req, res) => {
  const b = req.body || {};
  let checks = {}; try { checks = JSON.parse(b.checkboxes || '{}'); } catch { /* invalid */ }
  if (b.photo && (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(b.photo) || b.photo.length > 300000)) return res.status(400).json({ error: 'bad_photo', message: 'That photo could not be used. Please choose a smaller photo.' });
  try {
    const r = await personalVoice.create(req.user, {
      name: b.name, relation: b.relation, photo: b.photo === undefined ? undefined : b.photo || null, language: LANGS[b.language] ? b.language : req.user.lang,
      consentLanguage: String(b.consentLanguage || 'en').slice(0, 12), consentText: b.consentText, checks,
      consent: req.files?.consent?.[0], samples: [...(req.files?.sample || []), ...(req.files?.samples || [])], sampleSeconds: b.sampleSeconds,
      profileId: b.profileId ? Number(b.profileId) : null, accepted: true, source: 'dashboard', ip: req.ip, userAgent: req.get('user-agent'),
    });
    res.json({ ...r, profile: profileOut(req.user, Profiles.get(req.user.id, r.profileId)) });
  } catch (e) { sendVoiceError(res, e); }
}));

app.delete('/api/personal-voice/:id', elder, wrap(async (req, res) => {
  const r = await personalVoice.remove(req.user, Number(req.params.id));
  if (!r) return res.status(404).json({ error: 'not_found' });
  res.json({ ok: true, ...r, message: r.provider === 'openai'
    ? 'Personal voice deleted. Its permission was withdrawn at OpenAI, so it can no longer be used.'
    : 'Personal voice deleted from the voice service.' });
}));

app.get('/api/voices/preview', elder, rateLimit(40), wrap(async (req, res) => {
  const vid = String(req.query.voiceId || '');
  if (!voices.isValidVoiceId(req.user.id, vid)) return res.status(400).json({ error: 'unknown_voice' });
  try {
    const out = await voices.preview(req.user.id, vid, req.query.lang || req.user.lang);
    if (out.browser) return res.json({ browser: true, text: out.text, pitch: out.voice.pitch, rate: out.voice.rate, gender: out.voice.gender });
    res.set('content-type', out.mime).set('cache-control', 'private, max-age=86400').send(out.audio);
  } catch (err) { res.status(502).json({ error: 'preview_failed', kind: err.kind }); }
}));

app.get('/api/conversations', elder, (req, res) => {
  const pid = Number(req.query.profileId) || null;
  res.json({ sessions: Sessions.list(req.user.id, pid).map((s) => ({ id: s.id, profileId: s.profile_id, startedAt: s.started_at, messages: s.message_count, summary: s.summary, firstLine: s.first_line, mood: s.mood })) });
});
app.get('/api/conversations/:sid', elder, (req, res) => {
  const s = Sessions.get(req.params.sid);
  if (!s || s.user_id !== req.user.id) return res.status(404).json({ error: 'not_found' });
  res.json({ session: { id: s.id, profileId: s.profile_id, startedAt: s.started_at }, messages: Messages.forSession(s.id).map((m) => ({ role: m.role, text: m.text, at: m.created_at })) });
});

app.post('/api/me/name', elder, wrap(async (req, res) => {
  const b = bodyObj(req);
  let name = b.name ? String(b.name).trim().slice(0, 40) : null;
  if (!name && b.text) name = await onboarding.extractNameFrom(String(b.text), 'What would you like me to call you?');
  if (!name) return res.status(400).json({ error: 'no_name' });
  Users.update(req.user.id, { call_name: name, name: req.user.name || name, onboarded: 1, onboarding_step: 'done' });
  Facts.upsert(req.user.id, { category: 'preference', key: 'likes_to_be_called', value: name, source: 'onboarding' });
  res.json({ name });
}));

// Voice commands on the dashboard ("Talk to Meghana", "Show my conversations", "Change my language"…)
const PAGE_WORDS = {
  conversations: ['conversation', 'conversations', 'history', 'previous', 'बातचीत', 'पुरानी', 'ಮಾತುಕತೆ', 'ಹಳೆಯ', 'உரையாடல்', 'பழைய', 'సంభాషణ', 'పాత'],
  memories: ['memories', 'memory', 'remember', 'यादें', 'याद', 'ನೆನಪು', 'நினைவு', 'జ్ఞాపక', 'గుర్తు'],
  settings: ['settings', 'setting', 'सेटिंग', 'ಸೆಟ್ಟಿಂಗ್', 'அமைப்பு', 'సెట్టింగ్'],
  voices: ['voices', 'profiles', 'आवाज़ें', 'प्रोफ़ाइल', 'ಧ್ವನಿಗಳು', 'ಪ್ರೊಫೈಲ್', 'குரல்கள்', 'சுயவிவர', 'గొంతులు', 'ప్రొఫైల్'],
  home: ['home', 'होम', 'ಮುಖಪುಟ', 'முகப்பு', 'హోమ్'],
};
const VOICE_W = ['voice', 'आवाज़', 'आवाज', 'ಧ್ವನಿ', 'ದನಿ', 'குரல்', 'గొంతు', 'స్వరం'];
const ADD_W = ['add', 'new', 'create', 'नई', 'नया', 'जोड़', 'ಹೊಸ', 'ಸೇರಿಸ', 'புதிய', 'சேர்', 'కొత్త', 'చేర్చ'];
const CHANGE_W = ['change', 'different', 'another', 'बदल', 'दूसरी', 'ಬದಲ', 'ಬೇರೆ', 'மாற்று', 'வேறு', 'మార్చ', 'వేరే'];
const LANG_W = ['language', 'भाषा', 'ಭಾಷೆ', 'மொழி', 'భాష'];
const LOUD_W = ['louder', 'loud', 'ज़ोर', 'जोर', 'ಜೋರಾಗಿ', 'சத்தமா', 'గట్టిగా'];
const FAST_W = ['faster', 'fast', 'तेज़', 'तेज', 'ವೇಗ', 'வேகமா', 'వేగంగా'];

function localCommand(text, profiles) {
  const t = text.toLowerCase();
  const prof = profiles.find((p) => t.includes(p.name.toLowerCase())) || profiles.find((p) => p.relation && p.kind !== 'ai' && t.includes(p.relation.toLowerCase()));
  const voiceWord = hasAny(text, VOICE_W);
  if (voiceWord && hasAny(text, ADD_W)) return { intent: 'add_voice' };
  if (voiceWord && hasAny(text, CHANGE_W)) return { intent: 'change_voice', profileId: prof ? prof.id : null };
  if (hasAny(text, LANG_W) || (hasAny(text, CHANGE_W) && detectLanguageName(text))) return { intent: 'change_language', lang: detectLanguageName(text) };
  if (prof) return { intent: 'talk', profileId: prof.id };
  for (const [page, words] of Object.entries(PAGE_WORDS)) if (hasAny(text, words)) return { intent: 'open_page', page };
  if (hasAny(text, WORDS.slow)) return { intent: 'slower' };
  if (hasAny(text, FAST_W)) return { intent: 'faster' };
  if (hasAny(text, LOUD_W)) return { intent: 'louder' };
  return null;
}

app.post('/api/command', elder, rateLimit(30), wrap(async (req, res) => {
  const text = String(bodyObj(req).text || '').trim().slice(0, 400);
  const u = req.user; const L = u.lang;
  const profiles = companion.ensureProfiles(u);
  if (!text) return res.json({ intent: 'unclear', reply: phrase(L, 'didnt_catch') });
  let cmd = localCommand(text, profiles);
  if (!cmd && config.llm.provider !== 'mock') {
    try {
      const raw = await providers.complete({
        system: `You turn an older person's spoken request on the home screen of a voice companion app into JSON. Speech may be Kannada, Hindi, Tamil, Telugu, English or mixed, and may be imperfectly transcribed.
Companion profiles (id: name, relation): ${profiles.map((p) => `${p.id}: ${p.name} (${p.relation || p.kind})`).join('; ')}.
Reply ONLY with JSON: {"intent":"talk|open_page|add_voice|change_voice|change_language|slower|faster|louder|softer|unclear","profileId":<id or null>,"page":"home|conversations|voices|memories|settings|null","lang":"kn|hi|ta|te|en|null"}.
"I want to talk to my daughter" → talk with the profile whose relation is daughter. If they want to talk but no profile clearly matches, use talk with profileId null. Use unclear when unsure — never guess.`,
        messages: [{ role: 'user', content: text }], maxTokens: 80, temperature: 0,
      });
      const m = raw.match(/\{[\s\S]*\}/); if (m) cmd = JSON.parse(m[0]);
    } catch (e) { /* fall through */ }
  }
  if (!cmd || !cmd.intent || cmd.intent === 'unclear') return res.json({ intent: 'unclear', reply: phrase(L, 'command_unclear') });
  const p = cmd.profileId ? profiles.find((x) => x.id === Number(cmd.profileId)) : null;
  switch (cmd.intent) {
    case 'talk': return p ? res.json({ intent: 'talk', profileId: p.id, reply: phrase(L, 'switching_to', { name: p.name }) }) : res.json({ intent: 'ask_profile', reply: phrase(L, 'which_profile') });
    case 'open_page': return res.json({ intent: 'open_page', page: cmd.page || 'home', reply: phrase(L, 'opening') });
    case 'add_voice': return res.json({ intent: 'add_voice', reply: phrase(L, 'add_voice_start') });
    case 'change_voice': return res.json({ intent: 'change_voice', profileId: p ? p.id : null, reply: phrase(L, 'change_voice_start') });
    case 'change_language':
      return LANGS[cmd.lang] ? res.json({ intent: 'confirm_language', lang: cmd.lang, reply: phrase(L, 'confirm_lang', { lang: LANGS[cmd.lang].native }) })
        : res.json({ intent: 'ask_language', reply: phrase(L, 'ask_language') });
    case 'slower': case 'faster': case 'louder': case 'softer':
      return res.json({ intent: cmd.intent, reply: phrase(L, cmd.intent) });
    default: return res.json({ intent: 'unclear', reply: phrase(L, 'command_unclear') });
  }
}));

// --------------------------------------------------------------- family setup API
app.post('/api/family/pair', rateLimit(10), (req, res) => {
  const code = String(bodyObj(req).code || '').replace(/\D/g, '');
  const user = code.length === 6 && Users.byPairing(code);
  if (!user) return res.status(404).json({ error: 'wrong_code' });
  res.json({ familyToken: FamilyTokens.create(user.id), elderName: user.call_name || user.name || null });
});

app.get('/api/family/overview', family, (req, res) => {
  const u = req.user; const st = Users.state(u);
  const lastMood = Sessions.lastMood(u.id);
  res.json({
    elder: { name: u.name, callName: u.call_name, hasLogin: !!u.phone, lang: u.lang, onboarded: !!u.onboarded, lastSeen: u.last_seen, companionName: u.companion_name, voiceGender: u.voice_gender },
    capabilities: providers.capabilities(),
    contacts: Contacts.list(u.id),
    voices: Voices.list(u.id).map((v) => ({ id: v.id, ownerName: v.owner_name, relation: v.owner_relation, provider: v.provider, status: v.status, elderAccepted: v.elder_accepted, createdAt: v.created_at })),
    safety: Safety.recent(u.id).map((s) => ({ level: s.level, at: s.created_at, alerted: !!s.alerted })),
    shared: !!st.shareWithFamily,
    ...(st.shareWithFamily ? { facts: Facts.list(u.id), summaries: Summaries.list(u.id).slice(0, 10), lastMood } : {}),
  });
});

app.post('/api/family/contacts', family, (req, res) => {
  const b = bodyObj(req);
  const name = String(b.name || '').trim().slice(0, 60);
  const phone = String(b.phone || '').replace(/[^\d+]/g, '').slice(0, 16);
  if (!name || phone.replace(/\D/g, '').length < 6) return res.status(400).json({ error: 'name_and_phone_required' });
  const id = Contacts.add(req.user.id, { name, phone, relation: String(b.relation || '').slice(0, 40), is_primary: !!b.isPrimary, alert_on_emergency: !!b.alertOnEmergency });
  Facts.upsert(req.user.id, { category: 'family', key: `contact_${name}`, value: `${b.relation ? b.relation + ' ' : ''}${name} (phone saved in the app)`, source: 'family' });
  res.json({ id });
});
app.delete('/api/family/contacts/:id', family, (req, res) => res.json({ deleted: Contacts.remove(req.user.id, Number(req.params.id)) }));

app.post('/api/family/facts', family, (req, res) => {
  const b = bodyObj(req);
  if (!b.value) return res.status(400).json({ error: 'value_required' });
  const key = b.key || `family_note_${Date.now()}`;
  Facts.upsert(req.user.id, { category: b.category || 'family', key, value: String(b.value).slice(0, 400), source: 'family' });
  res.json({ ok: true });
});

app.get('/api/family/consent-statement', family, (req, res) => {
  res.json({ statement: personalVoice.statementFor('en', String(req.query.owner || '[your name]'), req.user.call_name || req.user.name) });
});

app.get('/api/family/personal-voice/info', family, wrap(async (req, res) => {
  res.json(await personalVoice.info(req.user, String(req.query.lang || 'en')));
}));

// A family member makes a personal voice from the family page; the elder is asked before it is used.
app.post('/api/family/voice', family, rateLimit(5), voiceUpload, wrap(async (req, res) => {
  const b = req.body || {};
  let checks = {}; try { checks = JSON.parse(b.checkboxes || '{}'); } catch { /* invalid */ }
  const owner = String(b.ownerName || '').trim();
  try {
    const r = await personalVoice.create(req.user, {
      name: owner, relation: b.ownerRelation, consentLanguage: String(b.consentLanguage || 'en').slice(0, 12), consentText: b.consentText, checks,
      consent: req.files?.consent?.[0], samples: [...(req.files?.sample || []), ...(req.files?.samples || [])], sampleSeconds: b.samplesSeconds,
      accepted: false, source: 'family', ip: req.ip, userAgent: req.get('user-agent'),
    });
    res.json({ id: r.voiceId, engine: r.engine, message: 'Voice created. The next time the app opens, the companion will ask whether they want to use it.' });
  } catch (e) { sendVoiceError(res, e); }
}));

app.post('/api/family/voice/:id/preview', family, wrap(async (req, res) => {
  const v = Voices.get(req.user.id, Number(req.params.id));
  if (!v || v.status !== 'active') return res.status(404).json({ error: 'not_found' });
  const text = phrase(req.user.lang, 'voice_disclosure', { owner: v.owner_name });
  const voice = voices.resolve(req.user.id, `clone:${v.id}`);
  if (!voice.cloned) return res.status(409).json({ error: 'voice_service_missing', message: 'The voice service for this voice is not configured on the server.' });
  const out = await providers.synthesize({ text, lang: req.user.lang, voice, pace: req.user.speech_pace });
  res.set('content-type', out.mime).send(out.audio);
}));

app.delete('/api/family/voice/:id', family, wrap(async (req, res) => {
  const r = await personalVoice.remove(req.user, Number(req.params.id));
  if (!r) return res.status(404).json({ error: 'not_found' });
  res.json({ ok: true, message: 'Permission withdrawn. The synthetic voice was deleted.' });
}));

// --------------------------------------------------------------- static app
app.use(express.static(path.join(__dirname, '..', 'public'), {
  setHeaders(res, p) { if (p.endsWith('sw.js')) res.set('cache-control', 'no-cache'); },
}));
app.get('/family', (req, res) => res.sendFile(path.join(__dirname, '..', 'public', 'family.html')));

app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
  console.error('[error]', err);
  if (err instanceof multer.MulterError) return res.status(413).json({ error: 'upload_too_large' });
  res.status(500).json({ error: 'server_error' });
});

setInterval(() => Messages.purgeOld(config.memory.retainMessagesDays), 6 * 3600 * 1000).unref();

if (require.main === module) {
  app.listen(config.port, () => {
    const c = providers.capabilities();
    console.log(`Saathi v${require('../package.json').version} running on http://localhost:${config.port}`);
    console.log(`  speech-to-text: ${c.sttProvider}${c.stt === 'browser' ? ' (phone/browser recogniser)' : ''}`);
    console.log(`  language model: ${c.llm}${c.llm === 'mock' ? '  ← DEMO MODE: set ANTHROPIC_API_KEY or OPENAI_API_KEY for real conversation' : ''}`);
    console.log(`  text-to-speech: ${c.tts}${c.tts === 'browser' ? ' (phone/browser voices)' : ''}`);
    console.log(`  personal voices: ${c.voiceCloneEngines.length ? c.voiceCloneEngines.join(' / ') + (c.voiceCloneEngines[0] === 'openai' ? ' (checking OpenAI approval…)' : '') : 'off (needs an OpenAI account approved for custom voices, or ELEVENLABS_API_KEY)'}`);
    const ef = config.envFile;
    console.log(ef.found ? `  .env file     : found (${ef.path})` : `  .env file     : NOT FOUND at ${ef.path}${ef.savedAsTxt ? '  ← it was saved as ".env.txt": rename it to ".env"' : ''}`);
    const have = Object.entries({ ANTHROPIC_API_KEY: config.keys.anthropic, OPENAI_API_KEY: config.keys.openai, GEMINI_API_KEY: config.keys.gemini, SARVAM_API_KEY: config.keys.sarvam, ELEVENLABS_API_KEY: config.keys.elevenlabs }).filter(([, v]) => v).map(([k]) => k);
    console.log(`  keys found    : ${have.length ? have.join(', ') : 'none'}`);
    if (!have.length && ef.found) {
      // Explain what the .env file actually contained (names only, never values).
      const seen = Object.entries(ef.lines);
      if (!seen.length) console.log('  ⚠ The .env file has no "NAME=value" lines. Open it in Notepad and type e.g.  OPENAI_API_KEY=sk-...  on its own line, then Save.');
      for (const [k, st] of seen.filter(([k]) => /KEY/.test(k))) console.log(`    ${k}: ${st === 'empty' ? 'line is there but EMPTY after "="' : config.ignoredKeys.includes(k) ? 'ignored (looks like example text or contains spaces)' : 'read OK'}`);
    }
    if (c.llm === 'mock') console.log('  ⚠ DEMO MODE: no AI key found. Add GEMINI_API_KEY (free), ANTHROPIC_API_KEY or OPENAI_API_KEY to the .env file above, then restart.');
    for (const k of ef.overridden || []) console.log(`  ⚠ ${k} is also set in Windows with a different value; the .env value is used.`);
    for (const [k, v] of Object.entries({ OPENAI_API_KEY: config.keys.openai, ELEVENLABS_API_KEY: config.keys.elevenlabs, ANTHROPIC_API_KEY: config.keys.anthropic })) {
      if (!v) continue;
      const bad = v.replace(/[A-Za-z0-9_\-.]/g, '');
      if (bad) console.log(`  ⚠ ${k} contains ${JSON.stringify(bad)} — real keys never do. Open .env and delete it.`);
      if (k === 'ELEVENLABS_API_KEY' && !v.startsWith('sk_')) console.log('  ⚠ ELEVENLABS_API_KEY should start with "sk_". You probably copied the key ID; create a new key and copy the sk_ value shown once.');
    }
    for (const k of config.ignoredKeys) console.log(`  ⚠ ${k} in .env looks like example text, so it was ignored. Paste your real key or delete that line.`);
    if (config.openaiOfficial && config.voiceClone.provider !== 'elevenlabs') {
      personalVoice.info({ id: '-', lang: 'en' }, 'en').then((i) => {
        if (i.engine === 'openai') console.log('  ✓ personal voices: OpenAI custom voices available on this account');
        else if (i.engine === 'elevenlabs') console.log('  ✓ personal voices: using ElevenLabs (OpenAI custom voices are not switched on for this account)');
        else console.log(`  ℹ personal voices: off — ${i.message}`);
      }).catch(() => {});
    }
    // Quick self-check so a wrong key shows up here immediately, not as "trouble answering" later.
    if (c.llm !== 'mock') {
      providers.complete({ system: 'Reply with the single word OK.', messages: [{ role: 'user', content: 'ping' }], maxTokens: 5, temperature: 0 })
        .then(() => console.log(`  ✓ ${c.llm} AI key works${c.llm === 'openai' ? ` (model: ${providers.openaiCurrentModel()})` : ''}`))
        .catch((e) => console.log(`  ✗ ${c.llm} AI check failed (${e.kind}): ${e.message.slice(0, 200)}\n    → fix the key in .env, or delete the line to run in demo mode. Details: npm run check`));
    }
  });
}

module.exports = app;
