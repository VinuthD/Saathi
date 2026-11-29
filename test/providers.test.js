'use strict';
globalThis.__realFetch = globalThis.fetch;
// Verifies the exact requests sent to Sarvam, Anthropic, OpenAI and ElevenLabs (fetch is intercepted,
// so this runs offline) and that responses are decoded correctly.
const test = require('node:test');
const assert = require('node:assert');
const os = require('os');
const path = require('path');
const fs = require('fs');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'saathi-prov-'));
Object.assign(process.env, {
  DATA_DIR: tmp, DB_FILE: path.join(tmp, 'p.db'), LLM_PROVIDER: 'anthropic', STT_PROVIDER: 'sarvam', TTS_PROVIDER: 'sarvam',
  ANTHROPIC_API_KEY: 'sk-ant-test', SARVAM_API_KEY: 'sarvam-test', ELEVENLABS_API_KEY: 'el-test', OPENAI_API_KEY: '',
});
const providers = require('../server/providers');

const calls = [];
let reply = () => ({});
global.fetch = async (url, opts = {}) => {
  const c = { url: String(url), method: opts.method || 'GET', headers: opts.headers || {}, body: opts.body };
  calls.push(c);
  const r = reply(c);
  if (r instanceof Response) return r;
  return new Response(JSON.stringify(r), { status: 200, headers: { 'content-type': 'application/json' } });
};

test('Sarvam speech-to-text: multipart with model, codemix mode, language and keyterms', async () => {
  reply = () => ({ transcript: 'ನಾನು holige ಮಾಡಿದೆ', language_code: 'kn-IN', language_probability: 0.93 });
  const r = await providers.transcribe(Buffer.from('RIFF....'), 'audio/wav', 'kn', { keyterms: ['ಲಕ್ಷ್ಮಿ', 'Ravi'] });
  const c = calls.at(-1);
  assert.strictEqual(c.url, 'https://api.sarvam.ai/speech-to-text');
  assert.strictEqual(c.headers['api-subscription-key'], 'sarvam-test');
  assert.strictEqual(c.body.get('model'), 'saaras:v4');
  assert.strictEqual(c.body.get('mode'), 'codemix');
  assert.strictEqual(c.body.get('language_code'), 'kn-IN');
  assert.deepStrictEqual(JSON.parse(c.body.get('keyterms')), ['ಲಕ್ಷ್ಮಿ', 'Ravi']);
  assert.ok(c.body.get('file') instanceof Blob);
  assert.deepStrictEqual(r, { text: 'ನಾನು holige ಮಾಡಿದೆ', lang: 'kn', confidence: 0.93 });
});

test('Sarvam STT uses auto-detection before the language is known', async () => {
  reply = () => ({ transcript: 'வணக்கம்', language_code: 'ta-IN' });
  const r = await providers.transcribe(Buffer.from('x'), 'audio/wav', null);
  assert.strictEqual(calls.at(-1).body.get('language_code'), 'unknown');
  assert.strictEqual(r.lang, 'ta');
});

test('Sarvam text-to-speech: JSON body with language_code, speaker, pace; decodes base64 audio', async () => {
  reply = () => ({ audios: [Buffer.from('ID3fakeaudio').toString('base64')] });
  const out = await providers.synthesize({ text: 'ನಮಸ್ಕಾರ', lang: 'kn', voice: { provider: 'sarvam', id: 'kavitha' }, pace: 0.8 });
  const body = JSON.parse(calls.at(-1).body);
  assert.strictEqual(calls.at(-1).url, 'https://api.sarvam.ai/text-to-speech');
  assert.deepStrictEqual({ l: body.language_code, s: body.speaker, p: body.pace, m: body.model, codec: body.output_audio_codec },
    { l: 'kn-IN', s: 'kavitha', p: 0.8, m: 'bulbul:v3', codec: 'mp3' });
  assert.strictEqual(out.audio.toString(), 'ID3fakeaudio');
});

test('Anthropic: system prompt separate, alternating roles, x-api-key + version headers', async () => {
  reply = () => ({ content: [{ type: 'text', text: 'Namaskara!\n<<<META>>>\n{}' }] });
  const t = await providers.complete({ system: 'SYS', messages: [{ role: 'assistant', content: 'hi' }, { role: 'user', content: 'a' }, { role: 'user', content: 'b' }] });
  const c = calls.at(-1); const body = JSON.parse(c.body);
  assert.strictEqual(c.url, 'https://api.anthropic.com/v1/messages');
  assert.strictEqual(c.headers['x-api-key'], 'sk-ant-test');
  assert.strictEqual(c.headers['anthropic-version'], '2023-06-01');
  assert.strictEqual(body.system, 'SYS');
  assert.strictEqual(body.model, 'claude-sonnet-5-5');
  assert.deepStrictEqual(body.messages.map((m) => m.role), ['user', 'assistant', 'user']);
  assert.strictEqual(body.messages[2].content, 'a\nb');
  assert.match(t, /Namaskara/);
});

test('Retries once on 5xx, then reports an upstream error kind', async () => {
  let n = 0;
  reply = () => { n++; return new Response('busy', { status: 503 }); };
  await assert.rejects(providers.complete({ system: 's', messages: [{ role: 'user', content: 'x' }] }), (e) => e.kind === 'upstream');
  assert.strictEqual(n, 2);
});

test('ElevenLabs cloning: consent-labelled voice with noise removal; TTS uses the cloned voice id', async () => {
  reply = (c) => (c.url.endsWith('/v1/voices/add') ? { voice_id: 'vid123' } : new Response(Buffer.from('mp3'), { status: 200, headers: { 'content-type': 'audio/mpeg' } }));
  const id = await providers.createClonedVoice({ name: 'Saathi – Ravi', description: 'consent #1', files: [{ buffer: Buffer.from('a'), mimetype: 'audio/wav', originalname: 's.wav' }] });
  const c = calls.at(-1);
  assert.strictEqual(id, 'vid123');
  assert.strictEqual(c.headers['xi-api-key'], 'el-test');
  assert.strictEqual(c.body.get('remove_background_noise'), 'true');
  assert.strictEqual(c.body.getAll('files').length, 1);
  const out = await providers.synthesize({ text: 'hello', lang: 'en', voice: { provider: 'elevenlabs', id: 'vid123' }, pace: 0.9 });
  assert.match(calls.at(-1).url, /text-to-speech\/vid123/);
  assert.strictEqual(JSON.parse(calls.at(-1).body).model_id, 'eleven_v3');
  assert.strictEqual(out.audio.toString(), 'mp3');
});

test('Cloned voice is only used after the elder has said yes', () => {
  const user = { voice_gender: 'female' };
  assert.strictEqual(providers.resolveVoice(user, { elder_accepted: null, provider_voice_id: 'v' }).provider, 'sarvam');
  assert.strictEqual(providers.resolveVoice(user, { elder_accepted: 0, provider_voice_id: 'v' }).provider, 'sarvam');
  assert.strictEqual(providers.resolveVoice(user, { elder_accepted: 1, provider_voice_id: 'v', owner_name: 'Ravi' }).cloned, true);
});

test('Familiar voice end-to-end: consent is enforced, elder is asked, AI disclosure is spoken', async () => {
  const app = require('../server/index.js');
  const { Users, db } = require('../server/db');
  const server = app.listen(0); await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const realFetch = globalThis.__realFetch || (await import('node:undici').catch(() => null))?.fetch;
  const local = (u, o) => (String(u).startsWith(base) ? realFetch(u, o) : null);
  // route local calls to the real network stack, external ones to the fakes above
  const fake = global.fetch;
  global.fetch = (u, o) => local(u, o) || fake(u, o);
  reply = (c) => {
    if (c.url.endsWith('/v1/voices/add')) return { voice_id: 'vid-ravi' };
    if (c.url.includes('anthropic')) return { content: [{ type: 'text', text: 'Namaskara Lakshmi Amma!' }] };
    return {};
  };
  try {
    const reg = await (await fetch(base + '/api/auth/register', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ phone: '9900112233', pin: '3141' }) })).json();
    let r = await (await fetch(base + '/api/session/start', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: reg.token }) })).json();
    const token = r.token; const u = Users.byToken(token);
    Users.update(u.id, { onboarded: 1, onboarding_step: 'done', lang: 'en', name: 'Lakshmi', call_name: 'Lakshmi Amma' });
    const pair = await (await fetch(base + '/api/family/pair', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code: Users.byId(u.id).pairing_code }) })).json();
    const fam = { 'x-family-token': pair.familyToken };
    const form = (checks) => {
      const f = new FormData();
      f.append('ownerName', 'Ravi'); f.append('ownerRelation', 'son'); f.append('samplesSeconds', '75');
      f.append('checkboxes', JSON.stringify(checks));
      f.append('consent', new Blob([Buffer.alloc(300000)], { type: 'audio/wav' }), 'consent.wav');
      f.append('samples', new Blob([Buffer.alloc(900000)], { type: 'audio/wav' }), 's1.wav');
      return f;
    };
    const all = { isOwner: true, isAdult: true, consentsToClone: true, understandsAI: true, canWithdraw: true };
    let res = await fetch(base + '/api/family/voice', { method: 'POST', headers: fam, body: form({ ...all, understandsAI: false }) });
    assert.strictEqual(res.status, 400);
    assert.deepStrictEqual((await res.json()).missing, ['understandsAI']);
    res = await fetch(base + '/api/family/voice', { method: 'POST', headers: fam, body: form(all) });
    assert.strictEqual(res.status, 200, await res.clone().text());
    const consent = db.prepare('SELECT * FROM consents WHERE user_id=?').get(u.id);
    assert.ok(fs.existsSync(consent.recording_path), 'consent recording stored');
    assert.match(consent.statement, /never pretend to be me/);

    // Next time the app opens, the elder is asked (voice not used until she agrees)
    // The family member's voice appears as a companion profile; opening it asks the elder first.
    const ravi = require('../server/db').Profiles.list(u.id).find((p) => p.name === 'Ravi');
    assert.ok(ravi && ravi.voice_id.startsWith('clone:'), 'profile created for the new voice');
    r = await (await fetch(base + '/api/session/start', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, profileId: ravi.id }) })).json();
    assert.match(r.greeting.reply, /not Ravi myself/);
    assert.match(r.greeting.reply, /Ravi has recorded their voice/);
    assert.strictEqual(r.greeting.voice.cloned, false);
    const f = new FormData(); f.append('sessionId', r.sessionId); f.append('text', 'yes');
    const t = await (await fetch(base + '/api/turn', { method: 'POST', headers: { 'x-device-token': token }, body: f })).json();
    assert.strictEqual(t.voice.cloned, true);
    assert.match(t.reply, /not Ravi/);

    // Withdrawal deletes the voice at the provider
    const vid = db.prepare('SELECT id FROM voices WHERE user_id=?').get(u.id).id;
    res = await fetch(`${base}/api/family/voice/${vid}`, { method: 'DELETE', headers: fam });
    assert.strictEqual(res.status, 200);
    assert.ok(calls.some((c) => c.method === 'DELETE' && c.url.endsWith('/v1/voices/vid-ravi')));
  } finally { server.close(); global.fetch = fake; }
});
