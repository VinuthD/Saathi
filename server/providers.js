'use strict';
// External AI services: speech-to-text, language model, text-to-speech and voice cloning.
// Each function throws a ProviderError with a `kind` the client can turn into a spoken message.
const config = require('./config');
const { LANGS } = require('../public/i18n');

class ProviderError extends Error {
  constructor(kind, message, status) { super(message); this.kind = kind; this.status = status; }
}

async function fetchJSON(url, opts, { timeoutMs = 20000, retries = 1, raw = false, retryTimeouts = true } = {}) {
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(url, { ...opts, signal: ctrl.signal });
      if (!res.ok) {
        const body = await res.text().catch(() => '');
        const kind = res.status === 401 || res.status === 403 ? 'auth' : res.status === 429 ? 'rate_limit' : res.status >= 500 ? 'upstream' : 'bad_request';
        lastErr = new ProviderError(kind, `${new URL(url).host} ${res.status}: ${body.slice(0, 300)}`, res.status);
        if ((kind === 'rate_limit' || kind === 'upstream') && attempt < retries) { await sleep(600 * (attempt + 1)); continue; }
        throw lastErr;
      }
      return raw ? Buffer.from(await res.arrayBuffer()) : await res.json();
    } catch (err) {
      if (err instanceof ProviderError) throw err;
      lastErr = new ProviderError(err.name === 'AbortError' ? 'timeout' : 'network', `${new URL(url).host}: ${err.message}`);
      // A slow AI is not retried (that would double the wait); real network blips are.
      if (attempt < retries && (retryTimeouts || lastErr.kind !== 'timeout')) { await sleep(500); continue; }
      throw lastErr;
    } finally { clearTimeout(timer); }
  }
  throw lastErr;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------- Speech to text
const mockQueue = config.mock.sttScript ? config.mock.sttScript.split('|') : [];

// The file name must match the real format (OpenAI checks it): MP3 sent as "speech.wav" is refused.
function audioFileName(mime) {
  const m = String(mime || 'audio/wav').toLowerCase();
  const ext = m.includes('mpeg') || m.includes('mp3') ? 'mp3' : m.includes('webm') ? 'webm' : m.includes('ogg') || m.includes('opus') ? 'ogg'
    : m.includes('mp4') || m.includes('m4a') || m.includes('aac') ? 'm4a' : m.includes('flac') ? 'flac' : 'wav';
  return `speech.${ext}`;
}

async function transcribe(audio, mime, lang, { keyterms = [], mockText } = {}) {
  const provider = config.stt.provider;
  if (provider === 'mock' || (mockText !== undefined && process.env.NODE_ENV === 'test')) {
    return { text: mockText !== undefined ? mockText : (mockQueue.shift() || ''), lang: null };
  }
  if (provider === 'sarvam') {
    const form = new FormData();
    form.append('file', new Blob([audio], { type: String(mime || 'audio/wav').split(';')[0] }), audioFileName(mime));
    form.append('model', config.stt.sarvamModel);
    // 'unknown' lets Sarvam auto-detect (used during onboarding before we know the language).
    form.append('language_code', lang ? LANGS[lang].bcp47 : 'unknown');
    if (config.stt.sarvamModel.startsWith('saaras')) form.append('mode', config.stt.sarvamMode);
    if (keyterms.length && config.stt.sarvamModel === 'saaras:v4') form.append('keyterms', JSON.stringify(keyterms.slice(0, 50).map((k) => String(k).slice(0, 64))));
    const r = await fetchJSON('https://api.sarvam.ai/speech-to-text', {
      method: 'POST', headers: { 'api-subscription-key': config.keys.sarvam }, body: form,
    }, { timeoutMs: config.stt.timeoutMs });
    const detected = r.language_code ? Object.keys(LANGS).find((k) => LANGS[k].bcp47 === r.language_code) || null : null;
    return { text: (r.transcript || '').trim(), lang: detected, confidence: r.language_probability ?? null };
  }
  if (provider === 'openai') {
    const form = new FormData();
    form.append('file', new Blob([audio], { type: String(mime || 'audio/wav').split(';')[0] }), audioFileName(mime));
    form.append('model', config.stt.openaiModel);
    if (lang) form.append('language', lang);
    if (keyterms.length) form.append('prompt', `Names that may be mentioned: ${keyterms.join(', ')}. Speech may mix English with Indian languages.`);
    const r = await fetchJSON(`${config.llm.openaiBaseUrl}/audio/transcriptions`, {
      method: 'POST', headers: { Authorization: `Bearer ${config.keys.openai}` }, body: form,
    }, { timeoutMs: config.stt.timeoutMs });
    return { text: (r.text || '').trim(), lang: null };
  }
  throw new ProviderError('not_configured', 'Server-side speech recognition is not configured; the browser recogniser should be used.');
}

// ---------------------------------------------------------------- Language model
async function complete({ system, messages, maxTokens = config.llm.maxTokens, temperature = 0.8 }) {
  const provider = config.llm.provider;
  if (provider === 'anthropic') {
    const r = await fetchJSON('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': config.keys.anthropic, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: config.llm.anthropicModel, max_tokens: maxTokens, temperature, system, messages: mergeRoles(messages) }),
    }, { timeoutMs: config.llm.timeoutMs, retryTimeouts: false });
    return (r.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('').trim();
  }
  if (provider === 'openai') return openaiChat({ system, messages, maxTokens, temperature });
  if (provider === 'gemini') {
    // Gemini models "think" before answering; keep that minimal so spoken replies stay quick.
    const body = { model: config.llm.geminiModel, max_tokens: Math.max(maxTokens, 1500), temperature, messages: [{ role: 'system', content: system }, ...mergeRoles(messages)] };
    if (config.llm.geminiReasoning !== 'off') body.reasoning_effort = config.llm.geminiReasoning;
    const send = (b) => fetchJSON(`${config.llm.geminiBaseUrl}/chat/completions`, {
      method: 'POST', headers: { Authorization: `Bearer ${config.keys.gemini}`, 'content-type': 'application/json' }, body: JSON.stringify(b),
    }, { timeoutMs: config.llm.timeoutMs, retryTimeouts: false });
    let r;
    try { r = await send(body); } catch (e) {
      // Some models don't accept the thinking setting: try once more without it.
      if (e.kind === 'bad_request' && /reasoning|thinking/i.test(e.message) && body.reasoning_effort) { delete body.reasoning_effort; r = await send(body); } else throw e;
    }
    return (r.choices?.[0]?.message?.content || '').trim();
  }
  return require('./mockllm').complete({ system, messages });
}

// ---------------------------------------------------------------- OpenAI chat
// Newer OpenAI models (GPT-5 and later) reject `temperature` and `max_tokens` and accept `reasoning_effort`;
// older models and OpenAI-compatible services (Groq, OpenRouter…) are the other way round. We start with the
// right style for the endpoint and adapt once if the API names a parameter it doesn't accept.
let openaiWorkingModel = null;
const openaiStyle = {}; // model -> request style that worked
function openaiModelsToTry() {
  if (config.llm.openaiModel) return [config.llm.openaiModel];
  if (!config.openaiOfficial) return ['gpt-4.1-mini'];
  return openaiWorkingModel ? [openaiWorkingModel] : config.llm.openaiModels;
}
function openaiBody(model, style, { system, messages, maxTokens, temperature }) {
  const body = { model, messages: [{ role: 'system', content: system }, ...mergeRoles(messages)] };
  if (style.modern) {
    body.max_completion_tokens = Math.max(maxTokens, 1200); // room for brief reasoning + the reply
    if (style.reasoning && config.llm.openaiReasoning !== 'off') body.reasoning_effort = config.llm.openaiReasoning;
  } else {
    body.max_tokens = maxTokens; body.temperature = temperature;
  }
  return body;
}
async function openaiChat(args) {
  let lastErr;
  for (const model of openaiModelsToTry()) {
    let style = openaiStyle[model] || { modern: config.openaiOfficial, reasoning: config.openaiOfficial };
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const r = await fetchJSON(`${config.llm.openaiBaseUrl}/chat/completions`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${config.keys.openai || 'none'}`, 'content-type': 'application/json' },
          body: JSON.stringify(openaiBody(model, style, args)),
        }, { timeoutMs: config.llm.timeoutMs, retryTimeouts: false });
        openaiStyle[model] = style;
        if (!config.llm.openaiModel && openaiWorkingModel !== model) { openaiWorkingModel = model; console.log(`[llm] using OpenAI model ${model}`); }
        return (r.choices?.[0]?.message?.content || '').trim();
      } catch (e) {
        lastErr = e;
        const m = String(e.message);
        if (e.kind !== 'bad_request') throw e;
        if (/reasoning_effort|reasoning/i.test(m) && style.reasoning) { style = { ...style, reasoning: false }; continue; }
        if (/max_completion_tokens|max_tokens|temperature/i.test(m)) { style = { ...style, modern: !style.modern, reasoning: false }; continue; }
        break; // probably the model itself: try the next one
      }
    }
    if (lastErr && !/model|not found|does not exist|access/i.test(String(lastErr.message)) && lastErr.status !== 404) throw lastErr;
  }
  throw lastErr || new ProviderError('bad_request', 'No usable OpenAI model');
}
const openaiCurrentModel = () => config.llm.openaiModel || openaiWorkingModel || (config.openaiOfficial ? config.llm.openaiModels[0] : 'gpt-4.1-mini');

// Anthropic requires alternating roles starting with 'user'.
function mergeRoles(messages) {
  const out = [];
  for (const m of messages) {
    if (!m.content) continue;
    if (out.length && out[out.length - 1].role === m.role) out[out.length - 1].content += '\n' + m.content;
    else out.push({ role: m.role, content: m.content });
  }
  if (out.length && out[0].role !== 'user') out.unshift({ role: 'user', content: '(conversation start)' });
  return out;
}

// ---------------------------------------------------------------- Text to speech
// voice: { provider: 'sarvam'|'elevenlabs'|'browser', id?, gender }
function resolveVoice(user, activeVoice) {
  if (activeVoice && activeVoice.elder_accepted === 1 && config.keys.elevenlabs) {
    return { provider: 'elevenlabs', id: activeVoice.provider_voice_id, cloned: true, owner: activeVoice.owner_name };
  }
  const gender = user.voice_gender === 'male' ? 'male' : 'female';
  if (config.tts.provider === 'sarvam') return { provider: 'sarvam', id: gender === 'male' ? config.tts.sarvamMale : config.tts.sarvamFemale, gender };
  if (config.tts.provider === 'elevenlabs') {
    const id = gender === 'male' ? config.tts.elevenMale : config.tts.elevenFemale;
    if (id) return { provider: 'elevenlabs', id, gender };
  }
  return { provider: 'browser', gender };
}

async function synthesize({ text, lang, voice, pace = 1 }) {
  if (!text || !text.trim()) throw new ProviderError('bad_request', 'empty text');
  if (voice.provider === 'sarvam') {
    const r = await fetchJSON('https://api.sarvam.ai/text-to-speech', {
      method: 'POST',
      headers: { 'api-subscription-key': config.keys.sarvam, 'content-type': 'application/json' },
      body: JSON.stringify({
        text: text.slice(0, 2400), language_code: LANGS[lang]?.bcp47 || 'en-IN', model: config.tts.sarvamModel,
        speaker: voice.id, pace: clamp(pace, 0.5, 2), output_audio_codec: 'mp3', speech_sample_rate: 24000,
      }),
    }, { timeoutMs: config.tts.timeoutMs });
    return { audio: Buffer.from((r.audios || []).join(''), 'base64'), mime: 'audio/mpeg' };
  }
  if (voice.provider === 'openai') {
    const audio = await fetchJSON(`${config.llm.openaiBaseUrl}/audio/speech`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${config.keys.openai}`, 'content-type': 'application/json' },
      // A personal (custom) voice is passed as { id }; built-in voices by name.
      body: JSON.stringify({ model: voice.custom && config.tts.openaiModel.startsWith('tts-1') ? 'gpt-4o-mini-tts' : config.tts.openaiModel,
        voice: voice.custom ? { id: voice.id } : voice.id, input: text.slice(0, 4000), response_format: 'mp3', speed: clamp(pace, 0.6, 1.4),
        ...(config.tts.openaiModel.startsWith('tts-1') && !voice.custom ? {} : { instructions: voice.custom ? OPENAI_CUSTOM_INSTRUCTIONS : config.tts.openaiInstructions }) }),
    }, { timeoutMs: config.tts.timeoutMs, raw: true });
    return { audio, mime: 'audio/mpeg' };
  }
  if (voice.provider === 'elevenlabs') {
    const audio = await fetchJSON(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voice.id)}?output_format=mp3_44100_64`, {
      method: 'POST',
      headers: { 'xi-api-key': config.keys.elevenlabs, 'content-type': 'application/json', accept: 'audio/mpeg' },
      body: JSON.stringify({
        text: text.slice(0, 2400), model_id: config.tts.elevenModel,
        voice_settings: { stability: 0.55, similarity_boost: 0.8, speed: clamp(pace, 0.7, 1.2) },
      }),
    }, { timeoutMs: config.tts.timeoutMs, raw: true });
    return { audio, mime: 'audio/mpeg' };
  }
  return null; // browser speaks it
}
const clamp = (v, a, b) => Math.min(b, Math.max(a, Number(v) || 1));

// The personal voice should sound like the person, so no accent styling, just warmth and pace.
const OPENAI_CUSTOM_INSTRUCTIONS = 'Speak warmly, gently and a little slowly, with clear pronunciation, like talking to an elderly family member.';

// ---------------------------------------------------------------- Personal voices: OpenAI custom voices
// Only for OpenAI organisations approved for custom voices. The voice owner reads one of OpenAI's
// consent phrases (checked by OpenAI against the sample: it must be the same person).
const oaHeaders = () => ({ Authorization: `Bearer ${config.keys.openai}` });

/** → [{ language: 'en', text: '…' }]  (tolerant of the exact response shape) */
async function openaiConsentPhrases() {
  const r = await fetchJSON(`${config.llm.openaiBaseUrl}/audio/consent_phrases`, { headers: oaHeaders() }, { timeoutMs: 15000, retries: 1 });
  const out = [];
  const push = (lang, text) => { if (typeof text === 'string' && text.trim()) out.push({ language: String(lang || 'en'), text: text.trim() }); };
  const items = Array.isArray(r) ? r : Array.isArray(r.data) ? r.data : Array.isArray(r.phrases) ? r.phrases : Array.isArray(r.consent_phrases) ? r.consent_phrases : null;
  if (items) {
    for (const it of items) {
      if (typeof it === 'string') push('en', it);
      else if (it && typeof it === 'object') {
        const lang = it.language || it.lang || it.locale || it.language_code;
        const text = it.text || it.phrase || it.consent_phrase || it.content || it.script;
        if (Array.isArray(text)) text.forEach((t) => push(lang, t)); else push(lang, text);
        if (Array.isArray(it.phrases)) it.phrases.forEach((t) => push(lang, typeof t === 'string' ? t : t.text));
      }
    }
  } else if (r && typeof r === 'object') {
    for (const [lang, v] of Object.entries(r)) if (lang !== 'object') (Array.isArray(v) ? v : [v]).forEach((t) => push(lang, typeof t === 'string' ? t : t && t.text));
  }
  return out;
}

async function openaiCreateVoice({ name, language, consent, sample }) {
  const cf = new FormData();
  cf.append('name', name.slice(0, 200)); cf.append('language', language || 'en');
  cf.append('recording', new Blob([consent.buffer], { type: baseMime(consent.mimetype) }), consent.originalname || 'consent.wav');
  const c = await fetchJSON(`${config.llm.openaiBaseUrl}/audio/voice_consents`, { method: 'POST', headers: oaHeaders(), body: cf }, { timeoutMs: 60000, retries: 0 });
  if (!c.id) throw new ProviderError('upstream', 'OpenAI did not return a consent id.');
  const vf = new FormData();
  vf.append('name', name.slice(0, 200)); vf.append('consent', c.id);
  vf.append('audio_sample', new Blob([sample.buffer], { type: baseMime(sample.mimetype) }), sample.originalname || 'sample.wav');
  try {
    const v = await fetchJSON(`${config.llm.openaiBaseUrl}/audio/voices`, { method: 'POST', headers: oaHeaders(), body: vf }, { timeoutMs: 90000, retries: 0 });
    if (!v.id) throw new ProviderError('upstream', 'OpenAI did not return a voice id.');
    return { voiceId: v.id, consentId: c.id };
  } catch (err) {
    await openaiDeleteConsent(c.id).catch(() => {});
    throw err;
  }
}
// OpenAI rejects "audio/webm;codecs=opus" style types: send the base type only.
const baseMime = (m) => String(m || 'audio/wav').split(';')[0].trim() || 'audio/wav';

async function openaiDeleteConsent(consentId) {
  if (!consentId) return;
  await fetchJSON(`${config.llm.openaiBaseUrl}/audio/voice_consents/${encodeURIComponent(consentId)}`, { method: 'DELETE', headers: oaHeaders() }, { timeoutMs: 20000, retries: 1 })
    .catch((e) => { if (e.status !== 404) throw e; });
}
/** No documented delete for voices yet: try it, and always delete the consent (which revokes the voice). */
async function openaiDeleteVoice(voiceId, consentId) {
  await fetchJSON(`${config.llm.openaiBaseUrl}/audio/voices/${encodeURIComponent(voiceId)}`, { method: 'DELETE', headers: oaHeaders() }, { timeoutMs: 20000, retries: 0 }).catch(() => {});
  await openaiDeleteConsent(consentId);
}

// ---------------------------------------------------------------- Voice cloning (ElevenLabs Instant Voice Cloning)
async function createClonedVoice({ name, description, files }) {
  if (!config.keys.elevenlabs) throw new ProviderError('not_configured', 'ELEVENLABS_API_KEY is not set, so voice cloning is unavailable.');
  const form = new FormData();
  form.append('name', name.slice(0, 90));
  form.append('description', description.slice(0, 480));
  form.append('remove_background_noise', 'true');
  form.append('labels', JSON.stringify({ app: 'saathi', consent: 'recorded' }));
  for (const f of files) form.append('files', new Blob([f.buffer], { type: f.mimetype || 'audio/webm' }), f.originalname || 'sample.webm');
  const r = await fetchJSON('https://api.elevenlabs.io/v1/voices/add', {
    method: 'POST', headers: { 'xi-api-key': config.keys.elevenlabs }, body: form,
  }, { timeoutMs: 90000, retries: 0 });
  if (!r.voice_id) throw new ProviderError('upstream', 'Voice cloning service did not return a voice id.');
  return r.voice_id;
}
async function deleteClonedVoice(voiceId, { provider = 'elevenlabs', consentId } = {}) {
  if (provider === 'openai') return openaiDeleteVoice(voiceId, consentId);
  if (!config.keys.elevenlabs) return;
  await fetchJSON(`https://api.elevenlabs.io/v1/voices/${encodeURIComponent(voiceId)}`, {
    method: 'DELETE', headers: { 'xi-api-key': config.keys.elevenlabs },
  }, { timeoutMs: 20000, retries: 1 }).catch((e) => { if (e.status !== 404) throw e; });
}

function capabilities() {
  return {
    stt: config.stt.provider === 'mock' ? 'server' : config.stt.provider === 'browser' ? 'browser' : 'server',
    sttProvider: config.stt.provider,
    tts: config.tts.provider,
    llm: config.llm.provider,
    voiceCloning: config.voiceClone.enabled,
    voiceCloneEngines: [config.openaiOfficial && 'openai', config.keys.elevenlabs && 'elevenlabs'].filter(Boolean),
  };
}

module.exports = { ProviderError, openaiCurrentModel, transcribe, complete, synthesize, resolveVoice, createClonedVoice, deleteClonedVoice, openaiConsentPhrases, openaiCreateVoice, openaiDeleteVoice, capabilities, fetchJSON };
