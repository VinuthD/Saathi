'use strict';
// Built-in voice library ("preloaded voices") + resolving a profile's voice to a TTS engine.
//   sarvam:<speaker>  natural Indian voices (needs SARVAM_API_KEY)
//   phone:<style>     the phone's own voices with a tuned pitch/speed (always available, free)
//   clone:<id>        a family member's own voice, created with recorded consent (ElevenLabs)
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const config = require('./config');
const providers = require('./providers');
const { Voices } = require('./db');
const { LANGS } = require('../public/i18n');

const ALL_LANGS = ['kn', 'hi', 'ta', 'te', 'en'];
// Style descriptions are Sarvam's own (Bulbul v3 voice guide).
const SARVAM = [
  { speaker: 'tanya', gender: 'female', style: 'Friendly & Modern', tag: 'friendly', recommended: true },
  { speaker: 'suhani', gender: 'female', style: 'Pleasant & Soothing', tag: 'soft' },
  { speaker: 'roopa', gender: 'female', style: 'Gentle & Soothing', tag: 'gentle' },
  { speaker: 'shruti', gender: 'female', style: 'Sweet & Melodious', tag: 'sweet' },
  { speaker: 'priya', gender: 'female', style: 'Cheerful & Engaging', tag: 'cheerful' },
  { speaker: 'kavitha', gender: 'female', style: 'Graceful & Articulate', tag: 'graceful' },
  { speaker: 'simran', gender: 'female', style: 'Rich & Mature', tag: 'mature' },
  { speaker: 'anand', gender: 'male', style: 'Warm & Reassuring', tag: 'warm', recommended: true },
  { speaker: 'mani', gender: 'male', style: 'Calm & Composed', tag: 'calm' },
  { speaker: 'sunny', gender: 'male', style: 'Cheerful & Upbeat', tag: 'cheerful' },
  { speaker: 'gokul', gender: 'male', style: 'Trustworthy & Dependable', tag: 'steady' },
  { speaker: 'ashutosh', gender: 'male', style: 'Traditional & Narrative', tag: 'storyteller' },
  { speaker: 'ratan', gender: 'male', style: 'Rich & Mature', tag: 'mature' },
];
// OpenAI's built-in voices (optimised for English; Indian languages sound accented). Styles are approximate.
const OPENAI = [
  { voice: 'coral', gender: 'female', style: 'Warm & bright', recommended: true },
  { voice: 'shimmer', gender: 'female', style: 'Soft & gentle' },
  { voice: 'sage', gender: 'female', style: 'Calm & steady' },
  { voice: 'nova', gender: 'female', style: 'Friendly & lively' },
  { voice: 'marin', gender: 'female', style: 'Natural & clear' },
  { voice: 'ash', gender: 'male', style: 'Warm & friendly', recommended: true },
  { voice: 'cedar', gender: 'male', style: 'Natural & relaxed' },
  { voice: 'ballad', gender: 'male', style: 'Gentle & expressive' },
  { voice: 'echo', gender: 'male', style: 'Clear & even' },
  { voice: 'onyx', gender: 'male', style: 'Deep & calm' },
];
const PHONE = [
  { key: 'female-friendly', name: 'Friendly', gender: 'female', style: 'Friendly & bright', pitch: 1.1, rate: 0.95, recommended: true },
  { key: 'female-soft', name: 'Soft', gender: 'female', style: 'Soft & slow', pitch: 1.15, rate: 0.85 },
  { key: 'male-warm', name: 'Warm', gender: 'male', style: 'Warm & steady', pitch: 0.92, rate: 0.92, recommended: true },
  { key: 'male-calm', name: 'Calm', gender: 'male', style: 'Calm & slow', pitch: 0.85, rate: 0.85 },
];
const cap = (s) => s[0].toUpperCase() + s.slice(1);

function catalog(userId) {
  const list = [];
  if (config.keys.sarvam) {
    for (const v of SARVAM) list.push({ id: `sarvam:${v.speaker}`, name: cap(v.speaker), gender: v.gender, style: v.style, tag: v.tag, type: 'standard', engine: 'sarvam', langs: ALL_LANGS, recommended: !!v.recommended });
  }
  if (config.openaiOfficial) {
    for (const v of OPENAI) list.push({ id: `openai:${v.voice}`, name: `${cap(v.voice)} (OpenAI)`, gender: v.gender, style: v.style, type: 'standard', engine: 'openai', langs: ALL_LANGS, recommended: !config.keys.sarvam && !!v.recommended });
  }
  for (const v of PHONE) list.push({ id: `phone:${v.key}`, name: `Phone · ${v.name}`, gender: v.gender, style: v.style, type: 'standard', engine: 'phone', langs: ALL_LANGS, pitch: v.pitch, rate: v.rate, recommended: !config.keys.sarvam && !config.openaiOfficial && v.recommended });
  if (userId) {
    for (const v of Voices.list(userId).filter((x) => x.status === 'active')) {
      list.push({ id: `clone:${v.id}`, name: `${v.owner_name}'s voice`, owner: v.owner_name, relation: v.owner_relation, gender: null, style: 'Personal voice, made with their recorded permission', type: 'personal', engine: v.provider, langs: ALL_LANGS, usable: cloneUsable(v), recordId: v.id, createdAt: v.created_at });
    }
  }
  return list;
}

function cloneUsable(v) {
  return v.provider === 'openai' ? !!config.openaiOfficial : v.provider === 'elevenlabs' ? !!config.keys.elevenlabs : v.provider === 'mock';
}

function defaultVoiceId(gender = 'female') {
  if (config.keys.sarvam) return gender === 'male' ? 'sarvam:anand' : 'sarvam:tanya';
  if (config.openaiOfficial) return gender === 'male' ? 'openai:ash' : 'openai:coral';
  return gender === 'male' ? 'phone:male-warm' : 'phone:female-friendly';
}

function isValidVoiceId(userId, vid) { return catalog(userId).some((v) => v.id === vid); }

/** → { provider, id, gender, pitch?, rate?, cloned?, owner?, voiceRecordId? } */
function resolve(userId, voiceId) {
  const [kind, key] = String(voiceId || '').split(':');
  if (kind === 'clone') {
    const v = Voices.get(userId, Number(key));
    if (v && v.status === 'active' && cloneUsable(v)) {
      return { provider: v.provider, id: v.provider_voice_id, custom: v.provider === 'openai', cloned: true, owner: v.owner_name, voiceRecordId: v.id, accepted: v.elder_accepted };
    }
  }
  if (kind === 'sarvam' && config.keys.sarvam) {
    const v = SARVAM.find((x) => x.speaker === key);
    if (v) return { provider: 'sarvam', id: v.speaker, gender: v.gender };
  }
  if (kind === 'openai' && config.openaiOfficial) {
    const v = OPENAI.find((x) => x.voice === key);
    if (v) return { provider: 'openai', id: v.voice, gender: v.gender };
  }
  if (kind === 'phone') {
    const v = PHONE.find((x) => x.key === key);
    if (v) return { provider: 'browser', id: v.key, gender: v.gender, pitch: v.pitch, rate: v.rate };
  }
  // Voice no longer available (key removed / voice deleted): fall back to the friendly default.
  const d = defaultVoiceId(SARVAM.find((x) => x.speaker === key)?.gender || OPENAI.find((x) => x.voice === key)?.gender || PHONE.find((x) => x.key === key)?.gender);
  return d === voiceId ? { provider: 'browser', id: 'female-friendly', gender: 'female', pitch: 1.1, rate: 0.95 } : resolve(userId, d);
}

const SAMPLE = {
  en: 'Hello! It is so nice to talk with you. How was your day today?',
  hi: 'नमस्ते! आपसे बात करके बहुत अच्छा लग रहा है। आज आपका दिन कैसा रहा?',
  kn: 'ನಮಸ್ಕಾರ! ನಿಮ್ಮ ಜೊತೆ ಮಾತನಾಡಲು ತುಂಬಾ ಖುಷಿಯಾಗುತ್ತಿದೆ. ಇವತ್ತಿನ ದಿನ ಹೇಗಿತ್ತು?',
  ta: 'வணக்கம்! உங்களுடன் பேசுவது மிகவும் மகிழ்ச்சி. இன்றைய நாள் எப்படி இருந்தது?',
  te: 'నమస్కారం! మీతో మాట్లాడటం చాలా సంతోషంగా ఉంది. ఈ రోజు ఎలా గడిచింది?',
};

// Previews are cached on disk so listening to the library doesn't keep spending API credit.
async function preview(userId, voiceId, lang) {
  const L = LANGS[lang] ? lang : 'en';
  const v = resolve(userId, voiceId);
  if (v.provider === 'browser') return { browser: true, text: SAMPLE[L], voice: v };
  const dir = path.join(config.dataDir, 'previews');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, crypto.createHash('sha1').update(`${v.provider}|${v.id}|${L}`).digest('hex') + '.mp3');
  if (fs.existsSync(file)) return { audio: fs.readFileSync(file), mime: 'audio/mpeg' };
  const out = await providers.synthesize({ text: SAMPLE[L], lang: L, voice: v, pace: 0.92 });
  if (!v.cloned) fs.writeFileSync(file, out.audio); // personal voices are never written to disk
  return out;
}

module.exports = { catalog, resolve, preview, defaultVoiceId, isValidVoiceId, cloneUsable, SAMPLE };
