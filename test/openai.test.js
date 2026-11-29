'use strict';
// OpenAI-only setup: chat (modern parameters + model fallback), transcription and speech. Offline (fetch intercepted).
const test = require('node:test');
const assert = require('node:assert');
const os = require('os'); const fs = require('fs'); const path = require('path');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'saathi-oai-'));
Object.assign(process.env, { DATA_DIR: tmp, DB_FILE: path.join(tmp, 'o.db'), OPENAI_API_KEY: 'sk-proj-test123', ANTHROPIC_API_KEY: '', GEMINI_API_KEY: '', SARVAM_API_KEY: '', ELEVENLABS_API_KEY: '', LLM_PROVIDER: 'auto', STT_PROVIDER: 'auto', TTS_PROVIDER: 'auto', OPENAI_MODEL: '', OPENAI_BASE_URL: '' });
const config = require('../server/config');
const providers = require('../server/providers');
const voices = require('../server/voices');

const calls = []; let handler = () => ({});
global.fetch = async (url, opts = {}) => {
  const c = { url: String(url), opts, body: typeof opts.body === 'string' ? JSON.parse(opts.body) : opts.body }; calls.push(c);
  const r = handler(c);
  if (r instanceof Response) return r;
  return new Response(JSON.stringify(r), { status: 200, headers: { 'content-type': 'application/json' } });
};
const err = (status, message) => new Response(JSON.stringify({ error: { message } }), { status });

test('With only an OpenAI key, OpenAI does the thinking, listening and speaking', () => {
  assert.deepStrictEqual([config.llm.provider, config.stt.provider, config.tts.provider], ['openai', 'openai', 'openai']);
  assert.strictEqual(voices.defaultVoiceId('female'), 'openai:coral');
  assert.ok(voices.catalog(null).some((v) => v.id === 'openai:shimmer' && v.engine === 'openai'));
});

test('Chat uses modern parameters and falls back to the next model if one is not available', async () => {
  handler = (c) => (c.body.model === 'gpt-6-luna' ? err(404, 'The model `gpt-6-luna` does not exist or you do not have access to it.') : { choices: [{ message: { content: 'Namaste!' } }] });
  const t = await providers.complete({ system: 'SYS', messages: [{ role: 'user', content: 'hi' }] });
  assert.strictEqual(t, 'Namaste!');
  const ok = calls.at(-1).body;
  assert.strictEqual(ok.model, 'gpt-5.6-luna');
  assert.ok(ok.max_completion_tokens >= 1200); assert.strictEqual(ok.temperature, undefined); assert.strictEqual(ok.reasoning_effort, 'low');
  assert.strictEqual(providers.openaiCurrentModel(), 'gpt-5.6-luna');
  // remembered: next call goes straight to the working model
  calls.length = 0; await providers.complete({ system: 'S', messages: [{ role: 'user', content: 'x' }] });
  assert.strictEqual(calls.length, 1);
});

test('Adapts when a model rejects a parameter (e.g. reasoning_effort)', async () => {
  let n = 0;
  handler = (c) => { n++; return c.body.reasoning_effort ? err(400, "Unsupported parameter: 'reasoning_effort' is not supported with this model.") : { choices: [{ message: { content: 'ok' } }] }; };
  assert.strictEqual(await providers.complete({ system: 'S', messages: [{ role: 'user', content: 'x' }] }), 'ok');
  assert.strictEqual(n, 2);
});

test('Speech: gpt-4o-mini-tts with a warm Indian-accent instruction; transcription with gpt-4o-mini-transcribe', async () => {
  handler = (c) => (c.url.endsWith('/audio/speech') ? new Response(Buffer.from('mp3'), { status: 200, headers: { 'content-type': 'audio/mpeg' } }) : { text: 'नमस्ते' });
  const out = await providers.synthesize({ text: 'नमस्ते', lang: 'hi', voice: voices.resolve(null, 'openai:coral'), pace: 0.9 });
  const sp = calls.at(-1);
  assert.strictEqual(sp.url, 'https://api.openai.com/v1/audio/speech');
  assert.deepStrictEqual([sp.body.model, sp.body.voice, sp.body.response_format], ['gpt-4o-mini-tts', 'coral', 'mp3']);
  assert.match(sp.body.instructions, /Indian accent/);
  assert.strictEqual(out.audio.toString(), 'mp3');
  const r = await providers.transcribe(Buffer.from('RIFF'), 'audio/wav', 'hi', { keyterms: ['Ravi'] });
  const tr = calls.at(-1);
  assert.strictEqual(tr.url, 'https://api.openai.com/v1/audio/transcriptions');
  assert.strictEqual(tr.opts.body.get('model'), 'gpt-4o-mini-transcribe');
  assert.strictEqual(tr.opts.body.get('language'), 'hi');
  assert.strictEqual(r.text, 'नमस्ते');
});

test('Transcription names the file by its real format (MP3 is not sent as "speech.wav")', async () => {
  handler = () => ({ text: 'ನಮಸ್ಕಾರ' });
  for (const [mime, name] of [['audio/mpeg', 'speech.mp3'], ['audio/wav', 'speech.wav'], ['audio/webm;codecs=opus', 'speech.webm']]) {
    calls.length = 0;
    await providers.transcribe(Buffer.from('abc'), mime, null);
    const f = calls.at(-1).body.get('file');
    assert.strictEqual(f.name, name); assert.ok(!f.type.includes(';'));
  }
});
