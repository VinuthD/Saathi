'use strict';
// Personal voices: a loved one records (or uploads) 2–3 minutes of their own voice and records their
// permission. Saathi then creates a synthetic copy of that voice with OpenAI custom voices or ElevenLabs,
// and makes a voice companion card (name, relation, photo) that talks in it.
// Rules kept everywhere: the voice owner must give recorded permission themselves; the companion always
// says it is an AI and never claims to be the person; the voice can be deleted at any time.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const config = require('./config');
const providers = require('./providers');
const voices = require('./voices');
const wav = require('./wav');
const { Voices, Consents, Profiles } = require('./db');

const REQUIRED_CHECKS = ['isOwner', 'isAdult', 'consentsToClone', 'understandsAI', 'canWithdraw'];
const MAX_ACTIVE = Number(process.env.MAX_PERSONAL_VOICES || 10);

const STATEMENT = {
  en: (owner, elder) => `I, ${owner}, am recording this of my own free will. I agree that my voice may be used to create a synthetic voice for ${elder || 'my family member'}'s AI companion in the Saathi app. I understand the companion is an AI and must never pretend to be me, and that I can withdraw this permission and delete the voice at any time.`,
  hi: (owner, elder) => `मैं, ${owner}, अपनी मर्ज़ी से यह रिकॉर्ड कर रहा/रही हूँ। मैं सहमत हूँ कि मेरी आवाज़ से साथी ऐप में ${elder || 'मेरे परिवार के सदस्य'} के AI साथी के लिए एक कृत्रिम आवाज़ बनाई जाए। मैं समझता/समझती हूँ कि यह साथी एक AI है और कभी भी मेरे होने का दिखावा नहीं करेगा, और मैं जब चाहूँ यह अनुमति वापस लेकर आवाज़ मिटा सकता/सकती हूँ।`,
};
const statementFor = (lang, owner, elder) => (STATEMENT[lang] || STATEMENT.en)(owner || '[your name]', elder);

// ------------------------------------------------------------------ which engine can make the voice?
let oa = { at: 0, ok: null, phrases: [], reason: null, detail: null };

async function openaiStatus(force = false) {
  if (!config.openaiOfficial) return { ok: false, reason: 'no_openai_key', phrases: [] };
  const ttl = oa.ok ? 30 * 60e3 : oa.reason === 'openai_unreachable' ? 60e3 : 10 * 60e3;
  if (!force && oa.at && Date.now() - oa.at < ttl) return oa;
  try {
    const phrases = await providers.openaiConsentPhrases();
    oa = { at: Date.now(), ok: phrases.length > 0, phrases, reason: phrases.length ? null : 'no_phrases', detail: null };
  } catch (e) {
    const notAllowed = e.kind === 'auth' || e.status === 403 || e.status === 404;
    oa = { at: Date.now(), ok: false, phrases: [], reason: notAllowed ? 'openai_not_eligible' : 'openai_unreachable', detail: e.message };
  }
  return oa;
}
function markOpenAINotEligible(detail) { oa = { at: Date.now(), ok: false, phrases: [], reason: 'openai_not_eligible', detail }; }

async function pickEngine() {
  const pref = config.voiceClone.provider;
  const eleven = !!config.keys.elevenlabs;
  if (pref === 'elevenlabs') return eleven ? { engine: 'elevenlabs' } : { engine: null, reason: 'no_elevenlabs_key' };
  const s = await openaiStatus();
  if (s.ok) return { engine: 'openai', phrases: s.phrases };
  if (pref !== 'openai' && eleven) return { engine: 'elevenlabs', openaiReason: s.reason };
  return { engine: null, reason: s.reason === 'no_openai_key' ? 'no_clone_key' : s.reason, detail: s.detail };
}

const REASONS = {
  no_clone_key: 'Personal voices need a voice service on the server: an OpenAI key from an account approved for custom voices, or an ElevenLabs key (ELEVENLABS_API_KEY).',
  no_elevenlabs_key: 'VOICE_CLONE_PROVIDER is set to elevenlabs, but ELEVENLABS_API_KEY is missing in the .env file.',
  openai_not_eligible: 'Your OpenAI key works, but OpenAI has not switched on custom voices for this account. OpenAI gives custom voices only to approved accounts (ask OpenAI sales), and the key needs the api.voices.write permission. Or add an ElevenLabs key (ELEVENLABS_API_KEY, paid plan) — that works straight away.',
  openai_unreachable: 'Could not reach OpenAI to check custom voices. Check the internet connection and try again.',
  no_phrases: 'OpenAI did not send the permission sentences needed to make a voice. Try again later.',
};

/** Everything the "Create personal voice" screen needs before recording starts. */
async function info(user, lang) {
  const pick = await pickEngine();
  const active = Voices.list(user.id).filter((v) => v.status === 'active').length;
  const base = {
    available: !!pick.engine && active < MAX_ACTIVE, engine: pick.engine, active, maxVoices: MAX_ACTIVE,
    limits: { minSeconds: config.voiceClone.minSeconds, bestFrom: 120, bestTo: 180, maxSeconds: config.voiceClone.maxSeconds, openaiSeconds: config.voiceClone.openaiMaxSeconds },
  };
  if (!pick.engine) return { ...base, reason: pick.reason, message: REASONS[pick.reason] || REASONS.no_clone_key };
  if (active >= MAX_ACTIVE) return { ...base, reason: 'too_many', message: `This account already has ${active} personal voices. Delete one to add another.` };
  if (pick.engine === 'openai') {
    // OpenAI checks that the permission recording says one of its sentences exactly.
    const opts = pick.phrases.map((p) => ({ language: p.language, text: p.text }));
    const want = lang === 'hi' ? 'hi' : 'en';
    const selected = opts.find((o) => o.language.toLowerCase().startsWith(want)) || opts.find((o) => o.language.toLowerCase().startsWith('en')) || opts[0];
    return { ...base, consent: { kind: 'phrase', options: opts, selected } };
  }
  const elder = user.call_name || user.name;
  return { ...base, consent: { kind: 'statement', options: ['en', 'hi'].map((l) => ({ language: l, text: statementFor(l, '{owner}', elder) })), selected: { language: lang === 'hi' ? 'hi' : 'en', text: statementFor(lang === 'hi' ? 'hi' : 'en', '{owner}', elder) } } };
}

class VoiceError extends Error { constructor(code, message, status = 400, extra = {}) { super(message); this.code = code; this.status = status; this.extra = extra; } }

/** Joins the uploaded WAV pieces, removes long pauses and measures real speech. */
function prepareSample(files) {
  const parts = files.map((f) => wav.parseWav(f.buffer));
  if (!parts.length || parts.some((p) => !p)) return null;
  const rate = parts[0].rate;
  if (parts.some((p) => p.rate !== rate)) return null;
  const gap = new Int16Array(Math.round(rate * 0.4));
  const total = parts.reduce((a, p) => a + p.samples.length, 0) + gap.length * (parts.length - 1);
  const joined = new Int16Array(total); let o = 0;
  parts.forEach((p, i) => { if (i) { joined.set(gap, o); o += gap.length; } joined.set(p.samples, o); o += p.samples.length; });
  let w = wav.squeezeSilence({ rate, samples: joined, seconds: joined.length / rate });
  if (w.seconds > config.voiceClone.maxSeconds) w = wav.bestWindow(w, config.voiceClone.maxSeconds);
  return { wav: w, speech: wav.speechSeconds(w) };
}

/**
 * input: { name, relation, photo, language, consentLanguage, consentText, checks, consent (file), samples (files),
 *          profileId?, accepted (1 when the elder created it on their own dashboard), source, ip, userAgent }
 */
async function create(user, input) {
  // First: is any voice service available at all? (Say so before asking for anything else.)
  const pick = await pickEngine();
  if (!pick.engine) throw new VoiceError(pick.reason || 'voice_cloning_not_configured', REASONS[pick.reason] || REASONS.no_clone_key, pick.reason === 'openai_not_eligible' ? 403 : 501);
  const name = String(input.name || '').trim().slice(0, 60);
  const relation = String(input.relation || '').trim().slice(0, 40);
  if (!name) throw new VoiceError('owner_name_required', 'Please give the name of the person whose voice this is.');
  const missing = REQUIRED_CHECKS.filter((k) => !input.checks || input.checks[k] !== true);
  if (missing.length) throw new VoiceError('consent_incomplete', 'The voice owner must tick all the permission boxes.', 400, { missing });
  if (Voices.list(user.id).filter((v) => v.status === 'active').length >= MAX_ACTIVE) throw new VoiceError('too_many', `You already have ${MAX_ACTIVE} personal voices. Delete one first.`);
  const consent = input.consent;
  if (!consent || consent.size < 8000) throw new VoiceError('consent_recording_required', 'Please record the voice owner reading the permission sentence aloud.');
  const cw = wav.parseWav(consent.buffer);
  if (cw && wav.speechSeconds(cw) < 1.5) throw new VoiceError('consent_recording_required', 'The permission recording is almost silent. Please record it again, a little closer to the phone.');

  const samples = input.samples || [];
  const prepared = prepareSample(samples);
  if (!prepared && pick.engine === 'openai') throw new VoiceError('sample_format', 'Could not read the voice recording. Please record again or choose a different file.');
  const speech = prepared ? prepared.speech : Number(input.sampleSeconds || 0);
  if (speech < config.voiceClone.minSeconds) {
    throw new VoiceError('samples_too_short', `Only ${Math.round(speech)} seconds of speech found. Please give at least ${config.voiceClone.minSeconds} seconds — 2 to 3 minutes gives the best voice.`, 400, { speechSeconds: Math.round(speech) });
  }

  // Keep a private record of the permission (the recording itself stays on this server).
  const consentText = String(input.consentText || '').slice(0, 1200) || statementFor(input.consentLanguage, name, user.call_name || user.name);
  fs.mkdirSync(path.join(config.dataDir, 'consent'), { recursive: true });
  const ext = (String(consent.mimetype || 'audio/wav').split('/')[1] || 'wav').split(';')[0].replace('x-', '');
  const consentPath = path.join(config.dataDir, 'consent', `${user.id}-${Date.now()}.${ext}`);
  fs.writeFileSync(consentPath, consent.buffer);
  let transcript = null;
  if (providers.capabilities().stt === 'server') transcript = await providers.transcribe(consent.buffer, consent.mimetype, null).then((r) => r.text).catch(() => null);
  const consentId = Consents.add(user.id, {
    owner_name: name, owner_relation: relation, statement: consentText, statement_lang: input.consentLanguage || 'en', statement_transcript: transcript,
    recording_path: consentPath, checkboxes: { ...input.checks, engine: pick.engine, source: input.source || 'dashboard' },
    ip_hash: crypto.createHash('sha256').update(String(input.ip || '')).digest('hex').slice(0, 16), user_agent: input.userAgent,
  });

  const label = `Saathi – ${name} for ${user.call_name || user.name || 'elder'}`.slice(0, 90);
  let engine = pick.engine; let made;
  try {
    if (engine === 'openai') {
      try {
        const clip = wav.bestWindow(prepared.wav, config.voiceClone.openaiMaxSeconds);
        made = await providers.openaiCreateVoice({
          name: label, language: input.consentLanguage || 'en', consent,
          sample: { buffer: wav.writeWav(clip.samples, clip.rate), mimetype: 'audio/wav', originalname: 'sample.wav' },
        });
      } catch (e) {
        const notAllowed = e.kind === 'auth' || e.status === 403 || e.status === 404;
        if (notAllowed) markOpenAINotEligible(e.message);
        if (notAllowed && config.keys.elevenlabs && config.voiceClone.provider !== 'openai') { engine = 'elevenlabs'; made = null; }
        else throw e;
      }
    }
    if (engine === 'elevenlabs') {
      const files = prepared
        ? [{ buffer: wav.writeWav(prepared.wav.samples, prepared.wav.rate), mimetype: 'audio/wav', originalname: 'sample.wav' }]
        : samples;
      const id = await providers.createClonedVoice({
        name: label,
        description: `Synthetic voice created with recorded consent (consent #${consentId}) for an AI companion. Must not be used to impersonate ${name}.`,
        files: [...files, consent],
      });
      made = { voiceId: id, consentId: null };
    }
  } catch (e) {
    Consents.revoke(consentId);
    console.error('[personal voice]', engine, e.kind, e.message);
    throw friendlyError(engine, e);
  }

  if (config.voiceClone.keepSamples && prepared) {
    fs.mkdirSync(path.join(config.dataDir, 'samples'), { recursive: true });
    fs.writeFileSync(path.join(config.dataDir, 'samples', `${user.id}-${consentId}.wav`), wav.writeWav(prepared.wav.samples, prepared.wav.rate));
  }
  const vid = Voices.add(user.id, {
    owner_name: name, owner_relation: relation, provider: engine, provider_voice_id: made.voiceId, consent_id: consentId,
    language: input.language || user.lang, provider_consent_id: made.consentId, sample_seconds: Math.round(speech), elder_accepted: input.accepted ? 1 : null,
  });

  // The companion card: reuse the chosen profile, or one with the same name, or make a new one.
  const voiceRef = `clone:${vid}`;
  const fields = { name, relation, kind: 'family', voice_id: voiceRef };
  if (input.photo !== undefined) fields.photo = input.photo || null;
  let profile = input.profileId ? Profiles.get(user.id, Number(input.profileId)) : null;
  if (profile && profile.kind === 'ai') profile = null;
  if (!profile) profile = Profiles.list(user.id).find((p) => p.kind !== 'ai' && p.name.toLowerCase() === name.toLowerCase()) || null;
  let profileId;
  if (profile) { Profiles.update(user.id, profile.id, fields); profileId = profile.id; }
  else profileId = Profiles.add(user.id, { ...fields, photo: fields.photo || null });
  return { voiceId: vid, voiceRef, profileId, engine, speechSeconds: Math.round(speech), usedSeconds: engine === 'openai' ? Math.min(Math.round(speech), config.voiceClone.openaiMaxSeconds) : Math.round(speech) };
}

function friendlyError(engine, e) {
  if (e instanceof VoiceError) return e;
  const up = String(e.message || '').replace(/^[^:]+:\s*/, '').slice(0, 240);
  if (engine === 'openai') {
    if (e.kind === 'auth' || e.status === 403 || e.status === 404) return new VoiceError('openai_not_eligible', REASONS.openai_not_eligible, 403);
    if (e.kind === 'bad_request') {
      return new VoiceError('voice_rejected', 'OpenAI could not make the voice. Most often: the permission sentence was not read exactly, the permission and the voice recording are not the same person, or there is too much background noise. Please record again in a quiet room.', 422, { detail: up });
    }
  }
  if (engine === 'elevenlabs') {
    // ElevenLabs explains itself in JSON: {"detail":{"status":"…","message":"…"}} — use it.
    let st = ''; let msg = '';
    try { const j = JSON.parse(String(e.message).slice(String(e.message).indexOf('{'))); st = String(j.detail?.status || j.detail?.code || ''); msg = String(j.detail?.message || (typeof j.detail === 'string' ? j.detail : '')); } catch { /* not JSON */ }
    const all = `${st} ${msg}`.toLowerCase();
    const say = (code, text, status = 400) => new VoiceError(code, text, status, { detail: msg || up });
    if (/instant_voice_cloning|can_not_use|cannot use|subscription|upgrade|plan/.test(all)) return say('clone_plan', 'Your ElevenLabs plan does not include Instant Voice Cloning. Upgrade to the Starter plan (or higher) at elevenlabs.io/pricing, then try again.', 402);
    if (/voice_limit|limit_reached|maximum.*voices|too many voices/.test(all)) return say('clone_limit', 'Your ElevenLabs account has no free voice slots. Delete an unused voice at elevenlabs.io (My Voices) or upgrade, then try again.', 409);
    if (/missing_permissions|permission/.test(all)) return say('clone_permission', 'This ElevenLabs API key is not allowed to create voices. Create a new key with "Voices: Write" and "Text to Speech" turned on (or full access), put it in .env and restart.', 403);
    if (/invalid_api_key|unauthorized|api key/.test(all) || e.kind === 'auth') return say('clone_auth', 'ElevenLabs rejected the API key. Check ELEVENLABS_API_KEY in .env (it starts with "sk_") and run npm run check.', 403);
    if (/quota|credits|character_limit/.test(all)) return say('clone_busy', 'Your ElevenLabs account is out of credits for this month. Add credits or upgrade, then try again.', 429);
    if (/audio|file|sample|duration|too short|corrupt|format/.test(all)) return say('clone_audio', `ElevenLabs could not use the recording${msg ? ` ("${msg.slice(0, 160)}")` : ''}. Try a clearer recording of only that person's voice.`, 422);
    if (msg) return say('clone_failed', `ElevenLabs said: "${msg.slice(0, 220)}"`, 502);
  }
  if (e.kind === 'auth') return new VoiceError('clone_auth', 'The voice service rejected the API key (or the plan does not include voice cloning).', 403, { detail: up });
  if (e.kind === 'rate_limit') return new VoiceError('clone_busy', 'The voice service is busy or out of credit. Please try again in a few minutes.', 429, { detail: up });
  if (e.kind === 'timeout' || e.kind === 'network') return new VoiceError('clone_unreachable', 'Could not reach the voice service. Check the internet and try again.', 502);
  return new VoiceError('clone_failed', `The voice service could not create the voice.${up ? ` It said: "${up.slice(0, 200)}"` : ' Try clearer recordings in a quiet room.'}`, 502, { detail: up });
}

/** Withdraw permission: delete the voice at the service, revoke the consent, move companions to a standard voice. */
async function remove(user, voiceRecordId) {
  const v = Voices.get(user.id, Number(voiceRecordId));
  if (!v) return null;
  await providers.deleteClonedVoice(v.provider_voice_id, { provider: v.provider, consentId: v.provider_consent_id }).catch((e) => console.error('[voice delete]', e.message));
  Voices.revoke(user.id, v.id);
  if (v.consent_id) Consents.revoke(v.consent_id);
  const moved = [];
  for (const p of Profiles.list(user.id).filter((x) => x.voice_id === `clone:${v.id}`)) {
    Profiles.update(user.id, p.id, { voice_id: voices.defaultVoiceId('female') }); moved.push(p.id);
  }
  return { provider: v.provider, moved };
}

module.exports = { info, create, remove, statementFor, VoiceError, REQUIRED_CHECKS, _reset: () => { oa = { at: 0, ok: null, phrases: [], reason: null, detail: null }; } };
