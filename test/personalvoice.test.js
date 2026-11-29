'use strict';
// Personal voices (v1.6): consent + 2–3 minute sample → OpenAI custom voice → companion card that talks in it.
// Offline: calls to api.openai.com / api.elevenlabs.io are intercepted; the local server is real.
const test = require('node:test');
const assert = require('node:assert');
const os = require('os'); const fs = require('fs'); const path = require('path');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'saathi-pv-'));
Object.assign(process.env, {
  NODE_ENV: 'test', DATA_DIR: tmp, DB_FILE: path.join(tmp, 'pv.db'), OPENAI_API_KEY: 'sk-proj-test123',
  ANTHROPIC_API_KEY: '', GEMINI_API_KEY: '', SARVAM_API_KEY: '', ELEVENLABS_API_KEY: '', LLM_PROVIDER: 'mock', STT_PROVIDER: 'browser', TTS_PROVIDER: 'auto', OPENAI_BASE_URL: '', VOICE_CLONE_PROVIDER: 'auto',
});
const wav = require('../server/wav');
const app = require('../server/index.js');
const { Consents } = require('../server/db');
const personalVoice = require('../server/personalvoice');

const realFetch = global.fetch;
const calls = []; let handler = () => ({});
global.fetch = async (url, opts = {}) => {
  const u = String(url);
  if (u.startsWith('http://127.0.0.1')) return realFetch(url, opts);
  const c = { url: u, method: opts.method || 'GET', opts, form: opts.body instanceof FormData ? opts.body : null, json: typeof opts.body === 'string' ? JSON.parse(opts.body) : null };
  calls.push(c);
  const r = await handler(c);
  if (r instanceof Response) return r;
  if (Buffer.isBuffer(r)) return new Response(r, { status: 200, headers: { 'content-type': 'audio/mpeg' } });
  return new Response(JSON.stringify(r), { status: 200, headers: { 'content-type': 'application/json' } });
};
const fail = (status, message) => new Response(JSON.stringify({ error: { message } }), { status });

const PHRASES = { data: [{ language: 'en', text: 'I consent to OpenAI creating a custom voice from my recordings.' }, { language: 'hi', text: 'मैं अपनी रिकॉर्डिंग से कस्टम आवाज़ बनाने की अनुमति देता हूँ।' }] };
function openaiOK(c) {
  if (c.url.endsWith('/audio/consent_phrases')) return PHRASES;
  if (c.url.endsWith('/audio/voice_consents')) return { id: `cons_${calls.length}`, object: 'audio.voice_consent', language: c.form.get('language') };
  if (c.url.endsWith('/audio/voices')) return { id: `voice_${calls.length}`, object: 'audio.voice', type: 'audio_sample' };
  if (c.url.endsWith('/audio/speech')) return Buffer.from('ID3fakeMP3');
  if (c.method === 'DELETE') return {};
  return fail(404, 'unexpected ' + c.url);
}

// "Speech": 2 s of a voiced tone, then 1.5 s of near-silence, repeated.
function fakeSpeech(seconds, rate = 22050) {
  const s = new Int16Array(Math.round(seconds * rate));
  for (let i = 0; i < s.length; i++) {
    const t = i / rate; const speaking = t % 3.5 < 2;
    const v = speaking ? 0.35 * Math.sin(2 * Math.PI * 180 * t) * (0.6 + 0.4 * Math.sin(2 * Math.PI * 3 * t)) : (Math.random() - 0.5) * 0.002;
    s[i] = Math.round(v * 32767);
  }
  return wav.writeWav(s, rate);
}

let base; let server; let token;
test.before(async () => {
  server = app.listen(0); await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}`;
  const r = await realFetch(base + '/api/auth/register', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ phone: '9845012345', pin: '7391', name: 'Kamala' }) });
  token = (await r.json()).token;
  await realFetch(base + '/api/dashboard', { headers: { 'x-device-token': token } });
});
test.after(() => server.close());
const H = () => ({ 'x-device-token': token });
async function getJSON(url) { const r = await realFetch(base + url, { headers: H() }); return { status: r.status, body: await r.json() }; }
const CHECKS = { isOwner: true, isAdult: true, consentsToClone: true, understandsAI: true, canWithdraw: true };
function voiceForm({ name = 'Ravi', relation = 'Son', checks = CHECKS, seconds = 150, photo } = {}) {
  const f = new FormData();
  f.append('name', name); f.append('relation', relation); f.append('language', 'kn');
  f.append('checkboxes', JSON.stringify(checks)); f.append('consentLanguage', 'en'); f.append('consentText', PHRASES.data[0].text);
  if (photo) f.append('photo', photo);
  f.append('consent', new Blob([fakeSpeech(6)], { type: 'audio/wav' }), 'consent.wav');
  f.append('sample', new Blob([fakeSpeech(seconds)], { type: 'audio/wav' }), 'sample.wav');
  return f;
}
async function postVoice(form) { const r = await realFetch(base + '/api/personal-voice', { method: 'POST', headers: H(), body: form }); return { status: r.status, body: await r.json() }; }

test('WAV tools: pauses are shortened and OpenAI gets the clearest ≤ 55 s', () => {
  const w = wav.parseWav(fakeSpeech(150));
  assert.ok(Math.abs(w.seconds - 150) < 0.1);
  const sp = wav.speechSeconds(w);
  assert.ok(sp > 75 && sp < 95, `speech ${sp}`);
  const sq = wav.squeezeSilence(w);
  assert.ok(sq.seconds < w.seconds - 20, `squeezed ${sq.seconds}`);
  const clip = wav.bestWindow(sq, 55);
  assert.ok(clip.seconds <= 55 && clip.seconds > 50, `clip ${clip.seconds}`);
  assert.ok(wav.writeWav(clip.samples, clip.rate).length < 10 * 1024 * 1024);
  assert.strictEqual(wav.parseWav(Buffer.from('not a wav')), null);
});

test('Info: with an approved OpenAI key, the owner reads one of OpenAI’s consent sentences', async () => {
  handler = openaiOK; personalVoice._reset();
  let r = await getJSON('/api/personal-voice/info?lang=hi');
  assert.strictEqual(r.body.available, true); assert.strictEqual(r.body.engine, 'openai');
  assert.strictEqual(r.body.consent.kind, 'phrase'); assert.strictEqual(r.body.consent.selected.language, 'hi');
  assert.strictEqual(r.body.consent.options.length, 2);
  r = await getJSON('/api/personal-voice/info?lang=kn');
  assert.strictEqual(r.body.consent.selected.language, 'en'); // Kannada has no OpenAI consent sentence → English
});

test('Refused without full permission, or with too little speech', async () => {
  handler = openaiOK; calls.length = 0;
  let r = await postVoice(voiceForm({ checks: { ...CHECKS, canWithdraw: false } }));
  assert.strictEqual(r.status, 400); assert.strictEqual(r.body.error, 'consent_incomplete');
  r = await postVoice(voiceForm({ seconds: 20 }));
  assert.strictEqual(r.status, 400); assert.strictEqual(r.body.error, 'samples_too_short');
  assert.ok(!calls.some((c) => c.url.includes('/voice_consents')), 'nothing sent to OpenAI');
});

test('Creates an OpenAI custom voice + a companion card, then the companion speaks in it', async () => {
  handler = openaiOK; calls.length = 0;
  const photo = 'data:image/jpeg;base64,' + fs.readFileSync(path.join(__dirname, 'fixture-photo.jpg')).toString('base64');
  const r = await postVoice(voiceForm({ photo }));
  assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  assert.strictEqual(r.body.engine, 'openai');
  assert.ok(r.body.speechSeconds >= 75);
  assert.strictEqual(r.body.profile.name, 'Ravi'); assert.strictEqual(r.body.profile.relation, 'Son');
  assert.strictEqual(r.body.profile.voiceType, 'personal'); assert.ok(r.body.profile.photo.startsWith('data:image/jpeg'));
  assert.strictEqual(r.body.profile.voice.cloned, true, 'usable right away — the elder created it');
  const consent = calls.find((c) => c.url.endsWith('/audio/voice_consents'));
  assert.strictEqual(consent.form.get('language'), 'en');
  assert.strictEqual(consent.form.get('recording').type, 'audio/wav');
  const make = calls.find((c) => c.url.endsWith('/audio/voices'));
  assert.ok(make.form.get('consent').startsWith('cons_'));
  const sample = wav.parseWav(Buffer.from(await make.form.get('audio_sample').arrayBuffer()));
  assert.ok(sample.seconds <= 55, `OpenAI sample ${sample.seconds}s`);

  // Talk: TTS uses { id } for the custom voice
  calls.length = 0;
  const s = await realFetch(base + '/api/tts', { method: 'POST', headers: { ...H(), 'content-type': 'application/json' }, body: JSON.stringify({ text: 'Namaskara Amma', lang: 'kn', profileId: r.body.profileId }) });
  assert.strictEqual(s.status, 200);
  const speech = calls.find((c) => c.url.endsWith('/audio/speech'));
  assert.deepStrictEqual(speech.json.voice, { id: r.body.profile.voice.id });
  assert.match(speech.json.voice.id, /^voice_/);

  // The library lists it as a usable personal voice; the dashboard says the AI is not really Ravi.
  const d = await getJSON('/api/dashboard');
  const entry = d.body.catalog.find((c) => c.id === r.body.voiceRef);
  assert.ok(entry && entry.usable && entry.engine === 'openai');
});

test('Several loved ones: each gets their own voice and card', async () => {
  handler = openaiOK;
  const r = await postVoice(voiceForm({ name: 'Meena', relation: 'Daughter', seconds: 170 }));
  assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  const d = await getJSON('/api/dashboard');
  const personal = d.body.profiles.filter((p) => p.voiceType === 'personal');
  assert.deepStrictEqual(personal.map((p) => p.name).sort(), ['Meena', 'Ravi']);
  assert.strictEqual(new Set(personal.map((p) => p.voice.id)).size, 2);
});

test('Renaming the card renames the voice; deleting the card deletes the voice and withdraws consent at OpenAI', async () => {
  handler = openaiOK;
  let d = await getJSON('/api/dashboard');
  const meena = d.body.profiles.find((p) => p.name === 'Meena');
  await realFetch(base + `/api/profiles/${meena.id}`, { method: 'PATCH', headers: { ...H(), 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Meenakshi' }) });
  const vid = Number(meena.voiceId.slice(6));
  calls.length = 0;
  const del = await realFetch(base + `/api/profiles/${meena.id}`, { method: 'DELETE', headers: H() });
  const body = await del.json();
  assert.strictEqual(body.voiceDeleted, true);
  assert.ok(calls.some((c) => c.method === 'DELETE' && /\/audio\/voice_consents\/cons_/.test(c.url)), 'consent deleted at OpenAI');
  d = await getJSON('/api/dashboard');
  assert.ok(!d.body.catalog.some((c) => c.id === `clone:${vid}`));
  const rec = require('../server/db').db.prepare('SELECT * FROM voices WHERE id=?').get(vid);
  assert.strictEqual(rec.owner_name, 'Meenakshi'); assert.strictEqual(rec.status, 'revoked');
  assert.ok(Consents.get(rec.consent_id).revoked_at);
});

test('OpenAI account not approved for custom voices: clear message, nothing pretends to work', async () => {
  personalVoice._reset();
  handler = (c) => (c.url.endsWith('/audio/consent_phrases') ? PHRASES : c.url.includes('/audio/voice') ? fail(403, 'Custom voices are not enabled for this organization.') : openaiOK(c));
  const r = await postVoice(voiceForm({ name: 'Suresh', relation: 'Brother' }));
  assert.strictEqual(r.status, 403); assert.strictEqual(r.body.error, 'openai_not_eligible');
  assert.match(r.body.message, /approved accounts/);
  const i = await getJSON('/api/personal-voice/info');
  assert.strictEqual(i.body.available, false); assert.strictEqual(i.body.reason, 'openai_not_eligible');
  const d = await getJSON('/api/dashboard');
  assert.ok(!d.body.profiles.some((p) => p.name === 'Suresh'));
});

test('Consent phrases endpoint refused → explains how to switch it on', async () => {
  personalVoice._reset();
  handler = () => fail(401, 'Missing scopes: api.voices.read');
  const i = await getJSON('/api/personal-voice/info');
  assert.strictEqual(i.body.available, false); assert.match(i.body.message, /ElevenLabs/);
});
