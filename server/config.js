'use strict';
// Central configuration. Every external service is optional; the app degrades
// gracefully to the browser's built-in speech engines when keys are missing.
const fs = require('fs');
const path = require('path');

// Minimal .env loader (no dependency). Tolerates what Windows Notepad produces: UTF-16 ("Unicode")
// files, a BOM, CRLF line endings, spaces around "=", quotes, trailing spaces and "export".
const envPath = path.join(__dirname, '..', '.env');
// Automated tests never read the real .env (so they can't spend credit or depend on your keys).
const underTest = !!process.env.NODE_TEST_CONTEXT || process.env.NODE_ENV === 'test';
const envFound = !underTest && fs.existsSync(envPath);
const envTxt = fs.existsSync(envPath + '.txt');
const envLines = {}; // key name -> what we saw (for the startup diagnosis)
const envOverridden = []; // names that Windows also had, with a different value (the .env value is used)
const keySource = {};
function readEnvText(file) {
  const raw = fs.readFileSync(file);
  if (raw[0] === 0xff && raw[1] === 0xfe) return raw.toString('utf16le');
  if (raw[0] === 0xfe && raw[1] === 0xff) return Buffer.from(raw).swap16().toString('utf16le');
  if (raw.length > 3 && raw[1] === 0 && raw[3] === 0) return raw.toString('utf16le'); // UTF-16 without BOM
  return raw.toString('utf8');
}
if (envFound) {
  for (let line of readEnvText(envPath).replace(/^\uFEFF/, '').split(/\r?\n|\r/)) {
    line = line.replace(/\u0000/g, '');
    if (!line.trim() || line.trim().startsWith('#')) continue;
    const m = line.match(/^\s*(?:export\s+)?([A-Za-z0-9_]+)\s*[=:]\s*(.*?)\s*$/);
    if (!m) continue;
    const name = m[1].toUpperCase();
    let v = m[2];
    if ((v.startsWith('"') && v.endsWith('"') && v.length > 1) || (v.startsWith("'") && v.endsWith("'") && v.length > 1)) v = v.slice(1, -1).trim();
    else v = v.replace(/\s+#.*$/, '').trim(); // "KEY=value   # comment"
    envLines[name] = v ? 'set' : 'empty';
    // The .env file wins (it is what people edit). If Windows has a DIFFERENT value of its own, remember
    // that so the startup message / npm run check can warn about it. Tests and hosting can opt out.
    const sys = process.env[name];
    if (sys !== undefined && sys !== '' && sys !== v && v) envOverridden.push(name);
    if (v && process.env.SAATHI_ENV_FIRST !== 'true') process.env[name] = v;
    else if (sys === undefined || sys === '') process.env[name] = v;
    keySource[name] = v && process.env.SAATHI_ENV_FIRST !== 'true' ? '.env file' : sys ? 'Windows environment' : '.env file';
  }
}

const e = (k, d) => (process.env[k] !== undefined && process.env[k] !== '' ? process.env[k] : d);
const num = (k, d) => Number(e(k, d));
const bool = (k, d) => String(e(k, d)).toLowerCase() === 'true';

// Ignore example text left in .env (e.g. "paste-your-anthropic-key-here") instead of sending it as a key.
const ignoredKeys = [];
function key(name) {
  const v = e(name);
  if (!v) return undefined;
  if (/paste|your[-_ ]?(api[-_ ]?)?key|key[-_ ]?here|^x{4,}|\.\.\.|^<.*>$|^sk_x+$/i.test(v) || /\s/.test(v)) { ignoredKeys.push(name); return undefined; }
  return v;
}
const keys = {
  anthropic: key('ANTHROPIC_API_KEY'),
  openai: key('OPENAI_API_KEY'),
  gemini: key('GEMINI_API_KEY'),
  sarvam: key('SARVAM_API_KEY'),
  elevenlabs: key('ELEVENLABS_API_KEY'),
};

function pick(explicit, order) {
  if (explicit && explicit !== 'auto') return explicit;
  for (const [name, ok] of order) if (ok) return name;
  return order[order.length - 1][0];
}

const config = {
  port: num('PORT', 3000),
  dataDir: path.resolve(e('DATA_DIR', path.join(__dirname, '..', 'data'))),
  accessCode: e('ACCESS_CODE', ''), // optional shared code to stop strangers using your API keys
  allowGuest: bool('ALLOW_GUEST', 'false'), // true = skip login (single-device kiosk use)
  keys,
  ignoredKeys,
  // OpenAI's own audio APIs only exist on api.openai.com (not on Groq, OpenRouter… which reuse the key name).
  openaiOfficial: !!keys.openai && /api\.openai\.com/.test(e('OPENAI_BASE_URL', 'https://api.openai.com/v1')),
  envFile: { path: envPath, found: envFound, savedAsTxt: envTxt, lines: envLines, overridden: envOverridden, source: keySource },

  llm: {
    provider: pick(e('LLM_PROVIDER', 'auto'), [['anthropic', keys.anthropic], ['openai', keys.openai], ['gemini', keys.gemini], ['mock', true]]),
    anthropicModel: e('ANTHROPIC_MODEL', 'claude-sonnet-5-5'),
    // Empty = try OPENAI_MODELS in order and keep the first one this API key can use.
    openaiModel: e('OPENAI_MODEL', ''),
    openaiModels: e('OPENAI_MODELS', 'gpt-6-luna,gpt-5.6-luna,gpt-5.4-mini,gpt-5-mini,gpt-4.1-mini').split(',').map((x) => x.trim()).filter(Boolean),
    openaiReasoning: e('OPENAI_REASONING', 'low'), // none | minimal | low | medium | off
    openaiBaseUrl: e('OPENAI_BASE_URL', 'https://api.openai.com/v1'),
    // Google Gemini (has a free tier): OpenAI-compatible endpoint
    geminiModel: e('GEMINI_MODEL', 'gemini-flash-latest'),
    geminiReasoning: e('GEMINI_REASONING', 'minimal'), // minimal | low | off
    geminiBaseUrl: e('GEMINI_BASE_URL', 'https://generativelanguage.googleapis.com/v1beta/openai'),
    timeoutMs: num('LLM_TIMEOUT_MS', 20000),
    maxTokens: num('LLM_MAX_TOKENS', 600),
  },
  stt: {
    // 'browser' means the phone's own speech recogniser (Web Speech API) is used client-side.
    provider: pick(e('STT_PROVIDER', 'auto'), [['sarvam', keys.sarvam], ['openai', keys.openai && /api\.openai\.com/.test(e('OPENAI_BASE_URL', 'https://api.openai.com/v1'))], ['browser', true]]),
    sarvamModel: e('SARVAM_STT_MODEL', 'saaras:v4'),
    sarvamMode: e('SARVAM_STT_MODE', 'codemix'), // keeps English words in Latin script inside Indic sentences
    openaiModel: e('OPENAI_STT_MODEL', 'gpt-4o-mini-transcribe'),
    timeoutMs: num('STT_TIMEOUT_MS', 20000),
  },
  tts: {
    provider: pick(e('TTS_PROVIDER', 'auto'), [['sarvam', keys.sarvam], ['openai', keys.openai && /api\.openai\.com/.test(e('OPENAI_BASE_URL', 'https://api.openai.com/v1'))], ['elevenlabs', keys.elevenlabs], ['browser', true]]),
    sarvamModel: e('SARVAM_TTS_MODEL', 'bulbul:v3'),
    sarvamFemale: e('SARVAM_VOICE_FEMALE', 'kavitha'),
    sarvamMale: e('SARVAM_VOICE_MALE', 'anand'),
    // Voice for the login screen: soft, soothing female voice ("suhani"; try "shruti" or "roopa").
    loginVoice: e('LOGIN_VOICE', 'suhani'),
    loginPace: num('LOGIN_VOICE_PACE', 0.88),
    elevenLogin: e('ELEVENLABS_LOGIN_VOICE', ''),
    elevenModel: e('ELEVENLABS_MODEL', 'eleven_v3'),
    openaiModel: e('OPENAI_TTS_MODEL', 'gpt-4o-mini-tts'),
    openaiInstructions: e('OPENAI_TTS_INSTRUCTIONS', 'Speak warmly, gently and a little slowly, like a caring friend talking to an elderly person. Use a natural Indian accent and pronounce Indian names and words correctly.'),
    openaiLoginVoice: e('OPENAI_LOGIN_VOICE', 'shimmer'),
    elevenFemale: e('ELEVENLABS_VOICE_FEMALE', ''),
    elevenMale: e('ELEVENLABS_VOICE_MALE', ''),
    timeoutMs: num('TTS_TIMEOUT_MS', 20000),
  },
  // Personal voices (a loved one's own voice, made from their recording + their recorded permission).
  // openai = OpenAI custom voices (only for OpenAI accounts approved for custom voices);
  // elevenlabs = ElevenLabs Instant Voice Cloning (paid ElevenLabs plan). auto tries OpenAI first.
  voiceClone: {
    provider: e('VOICE_CLONE_PROVIDER', 'auto').toLowerCase(),
    enabled: !!keys.elevenlabs || (!!keys.openai && /api\.openai\.com/.test(e('OPENAI_BASE_URL', 'https://api.openai.com/v1'))),
    keepSamples: bool('KEEP_VOICE_SAMPLES', 'false'),
    openaiMaxSeconds: num('OPENAI_VOICE_SAMPLE_SECONDS', 55),
    maxSeconds: num('VOICE_SAMPLE_MAX_SECONDS', 225),
    minSeconds: num('VOICE_SAMPLE_MIN_SECONDS', 30),
  },
  alerts: {
    webhookUrl: e('ALERT_WEBHOOK_URL', ''),
    twilioSid: e('TWILIO_ACCOUNT_SID', ''),
    twilioToken: e('TWILIO_AUTH_TOKEN', ''),
    twilioFrom: e('TWILIO_FROM_NUMBER', ''),
  },
  memory: {
    retainMessagesDays: num('RETAIN_MESSAGES_DAYS', 30),
    summarizeEveryTurns: num('SUMMARIZE_EVERY_TURNS', 16),
    contextTurns: num('CONTEXT_TURNS', 14),
  },
  mock: {
    sttScript: e('MOCK_STT_SCRIPT', ''), // '|' separated transcripts, used only for automated tests
  },
};

fs.mkdirSync(config.dataDir, { recursive: true });
fs.mkdirSync(path.join(config.dataDir, 'consent'), { recursive: true });
fs.mkdirSync(path.join(config.dataDir, 'samples'), { recursive: true });

module.exports = config;
