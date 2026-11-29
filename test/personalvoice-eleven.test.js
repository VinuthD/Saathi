'use strict';
// Personal voices (v1.6), ElevenLabs path: OpenAI key not approved for custom voices + an ElevenLabs key.
// Offline: calls to api.openai.com / api.elevenlabs.io are intercepted; the local server is real.
const test = require('node:test');
const assert = require('node:assert');
const os = require('os'); const fs = require('fs'); const path = require('path');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'saathi-pv11-'));
Object.assign(process.env, {
  NODE_ENV: 'test', DATA_DIR: tmp, DB_FILE: path.join(tmp, 'pv.db'), OPENAI_API_KEY: 'sk-proj-test123',
  ANTHROPIC_API_KEY: '', GEMINI_API_KEY: '', SARVAM_API_KEY: '', ELEVENLABS_API_KEY: 'sk_eleven_test123', LLM_PROVIDER: 'mock', STT_PROVIDER: 'browser', TTS_PROVIDER: 'auto', OPENAI_BASE_URL: '', VOICE_CLONE_PROVIDER: 'auto',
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

test('Falls back to ElevenLabs: owner reads Saathi’s statement, full 2–3 minutes are used, companion speaks with it', async () => {
  handler = (c) => {
    if (c.url.includes('api.openai.com')) return fail(403, 'Custom voices are not enabled for this organization.');
    if (c.url.endsWith('/v1/voices/add')) return { voice_id: 'el_voice_1' };
    if (c.url.includes('/v1/text-to-speech/')) return Buffer.from('ID3fakeMP3');
    return {};
  };
  personalVoice._reset();
  const i = await getJSON('/api/personal-voice/info?lang=en');
  assert.strictEqual(i.body.engine, 'elevenlabs'); assert.strictEqual(i.body.consent.kind, 'statement');
  assert.match(i.body.consent.selected.text, /never pretend to be me/);
  calls.length = 0;
  const r = await postVoice(voiceForm({ seconds: 170 }));
  assert.strictEqual(r.status, 200, JSON.stringify(r.body)); assert.strictEqual(r.body.engine, 'elevenlabs');
  const add = calls.find((c) => c.url.endsWith('/v1/voices/add'));
  const files = add.form.getAll('files');
  const sample = wav.parseWav(Buffer.from(await files[0].arrayBuffer()));
  assert.ok(sample.seconds > 80, `ElevenLabs gets the long sample (${sample.seconds}s)`);
  calls.length = 0;
  const s = await realFetch(base + '/api/tts', { method: 'POST', headers: { ...H(), 'content-type': 'application/json' }, body: JSON.stringify({ text: 'Hello', lang: 'en', profileId: r.body.profileId }) });
  assert.strictEqual(s.status, 200);
  assert.ok(calls.some((c) => c.url.includes('/v1/text-to-speech/el_voice_1')));
  // withdraw
  calls.length = 0;
  const del = await realFetch(base + `/api/personal-voice/${r.body.voiceId}`, { method: 'DELETE', headers: H() });
  assert.strictEqual(del.status, 200);
  assert.ok(calls.some((c) => c.method === 'DELETE' && c.url.endsWith('/v1/voices/el_voice_1')));
  const d = await getJSON('/api/dashboard');
  assert.strictEqual(d.body.profiles.find((p) => p.id === r.body.profileId).voiceType, 'standard');
});

test('ElevenLabs refusals are explained in plain words (plan, slots, permission, other)', async () => {
  personalVoice._reset();
  const cases = [
    [400, { detail: { status: 'can_not_use_instant_voice_cloning', message: 'Your subscription does not include instant voice cloning.' } }, 'clone_plan', /Starter plan/],
    [400, { detail: { status: 'voice_limit_reached', message: 'You have reached your maximum amount of custom voices.' } }, 'clone_limit', /voice slots/],
    [401, { detail: { status: 'missing_permissions', message: 'The API key you used is missing the permission voices_write.' } }, 'clone_permission', /Voices: Write/],
    [400, { detail: { status: 'something_new', message: 'Something unusual happened.' } }, 'clone_failed', /Something unusual happened/],
  ];
  for (const [status, body, code, re] of cases) {
    handler = (c) => (c.url.includes('api.openai.com') ? fail(403, 'no') : c.url.endsWith('/v1/voices/add') ? new Response(JSON.stringify(body), { status }) : {});
    const r = await postVoice(voiceForm({ name: 'Test ' + code }));
    assert.strictEqual(r.body.error, code, JSON.stringify(r.body));
    assert.match(r.body.message, re);
  }
});
