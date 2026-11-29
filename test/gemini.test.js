'use strict';
// Free option: Google Gemini via its OpenAI-compatible endpoint (fetch intercepted, runs offline).
const test = require('node:test');
const assert = require('node:assert');
const os = require('os'); const fs = require('fs'); const path = require('path');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'saathi-gem-'));
Object.assign(process.env, { DATA_DIR: tmp, DB_FILE: path.join(tmp, 'g.db'), GEMINI_API_KEY: 'AIzaTestKey123', ANTHROPIC_API_KEY: '', OPENAI_API_KEY: '', SARVAM_API_KEY: '', LLM_PROVIDER: 'auto', STT_PROVIDER: 'auto', TTS_PROVIDER: 'auto' });
const config = require('../server/config');
const providers = require('../server/providers');

test('Gemini is picked automatically when it is the only AI key; speech stays free (phone)', () => {
  assert.strictEqual(config.llm.provider, 'gemini');
  assert.strictEqual(config.stt.provider, 'browser');
  assert.strictEqual(config.tts.provider, 'browser');
});

test('Gemini request: OpenAI-compatible URL, Bearer key, model, short thinking', async () => {
  let call;
  global.fetch = async (url, opts) => { call = { url, opts }; return new Response(JSON.stringify({ choices: [{ message: { content: 'ನಮಸ್ಕಾರ!' } }] }), { status: 200, headers: { 'content-type': 'application/json' } }); };
  const t = await providers.complete({ system: 'SYS', messages: [{ role: 'user', content: 'hi' }] });
  const body = JSON.parse(call.opts.body);
  assert.strictEqual(call.url, 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions');
  assert.strictEqual(call.opts.headers.Authorization, 'Bearer AIzaTestKey123');
  assert.strictEqual(body.model, 'gemini-flash-latest');
  assert.strictEqual(body.reasoning_effort, 'minimal');
  assert.deepStrictEqual(body.messages[0], { role: 'system', content: 'SYS' });
  assert.strictEqual(t, 'ನಮಸ್ಕಾರ!');
});
