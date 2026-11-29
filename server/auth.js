'use strict';
// Simple, elder-friendly login: mobile number + 4-digit PIN, both of which can be SPOKEN or tapped
// on a big keypad. Voice is NOT used as a biometric password (that would be unsafe to promise).
const crypto = require('crypto');
const multer = require('multer');
const config = require('./config');
const providers = require('./providers');
const { Users } = require('./db');
const { phrase, LANGS, normalizePhone } = require('../public/i18n');

const MAX_FAILS = 5;
const LOCK_MS = 15 * 60 * 1000;
const WEAK = new Set(['0000', '1111', '2222', '3333', '4444', '5555', '6666', '7777', '8888', '9999', '1234', '4321', '0123', '9876', '1212', '2580']);

function hashPin(pin) {
  const salt = crypto.randomBytes(16);
  return `${salt.toString('hex')}:${crypto.scryptSync(pin, salt, 32).toString('hex')}`;
}
function checkPin(pin, stored) {
  if (!stored) return false;
  const [salt, hash] = stored.split(':');
  const got = crypto.scryptSync(String(pin), Buffer.from(salt, 'hex'), 32);
  return crypto.timingSafeEqual(got, Buffer.from(hash, 'hex'));
}
const validPin = (p) => /^\d{4}$/.test(String(p || ''));

// Phrases that may be spoken before login (whitelist: keeps the public TTS endpoint from being abused).
const PUBLIC_PHRASES = new Set(['login_welcome', 'ask_phone', 'confirm_phone', 'bad_phone', 'ask_pin', 'wrong_pin', 'locked', 'new_account',
  'choose_pin', 'repeat_pin', 'pin_mismatch', 'weak_pin', 'account_created', 'ask_name_login', 'login_later', 'didnt_catch', 'yes_no_hint', 'net_error', 'mic_denied', 'welcome']);

function install(app, { rateLimit, bodyObj, wrap, family }) {
  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 4 * 1024 * 1024 } });
  const ipLimit = (n) => rateLimit(n, (req) => req.ip);

  app.post('/api/auth/check', ipLimit(20), (req, res) => {
    const phone = normalizePhone(bodyObj(req).phone);
    if (!phone) return res.status(400).json({ error: 'bad_phone' });
    const u = Users.byPhone(phone);
    res.json({ exists: !!u, locked: !!(u && u.locked_until && u.locked_until > Date.now()) });
  });

  app.post('/api/auth/login', ipLimit(20), (req, res) => {
    const b = bodyObj(req);
    const phone = normalizePhone(b.phone);
    const u = phone && Users.byPhone(phone);
    if (!u) return res.status(404).json({ error: 'no_account' });
    if (u.locked_until && u.locked_until > Date.now()) return res.status(423).json({ error: 'locked', until: u.locked_until });
    if (!validPin(b.pin) || !checkPin(b.pin, u.pin_hash)) {
      const fails = (u.failed_logins || 0) + 1;
      Users.loginFailed(u.id, fails >= MAX_FAILS ? Date.now() + LOCK_MS : null);
      if (fails >= MAX_FAILS) return res.status(423).json({ error: 'locked' });
      return res.status(401).json({ error: 'wrong_pin', attemptsLeft: MAX_FAILS - fails });
    }
    Users.loginOk(u.id);
    res.json({ token: u.device_token, name: u.call_name || u.name || null, lang: u.lang, onboarded: !!u.onboarded });
  });

  app.post('/api/auth/register', ipLimit(10), (req, res) => {
    const b = bodyObj(req);
    if (config.accessCode && b.accessCode !== config.accessCode) return res.status(403).json({ error: 'access_code_required' });
    const phone = normalizePhone(b.phone);
    if (!phone) return res.status(400).json({ error: 'bad_phone' });
    if (!validPin(b.pin)) return res.status(400).json({ error: 'bad_pin' });
    if (WEAK.has(b.pin)) return res.status(400).json({ error: 'weak_pin' });
    if (Users.byPhone(phone)) return res.status(409).json({ error: 'exists' });
    // A phone that already used Saathi before logins existed keeps its memories.
    const legacy = req.get('x-device-token') && Users.byToken(req.get('x-device-token'));
    const u = legacy && !legacy.phone ? legacy : Users.create();
    Users.setCredentials(u.id, phone, hashPin(b.pin));
    if (u !== legacy) {
      const lang = LANGS[b.lang] ? b.lang : 'en';
      // If they already picked a language on the login screen, setup starts by asking their name.
      // v1.4: no setup guide — the login screen asks their name, then the dashboard opens.
      Users.update(u.id, { lang, onboarded: 1, onboarding_step: 'done' });
    }
    res.json({ token: Users.byId(u.id).device_token, created: u !== legacy });
  });

  // Speech-to-text before login (server STT only). Returns plain text; nothing is stored.
  app.post('/api/auth/hear', ipLimit(30), upload.single('audio'), wrap(async (req, res) => {
    if (providers.capabilities().stt !== 'server') return res.status(501).json({ error: 'browser_stt' });
    if (!req.file) return res.status(400).json({ error: 'no_audio' });
    const lang = LANGS[req.body.lang] ? req.body.lang : null;
    try {
      const r = await providers.transcribe(req.file.buffer, req.file.mimetype, lang, { mockText: process.env.NODE_ENV === 'test' ? req.body.mockText : undefined });
      res.json({ text: r.text, lang: r.lang });
    } catch (err) { res.status(502).json({ error: 'stt_failed', kind: err.kind }); }
  }));

  // Text-to-speech before login: only whitelisted phrases; the only variable allowed is a digit string.
  const sayCache = new Map();
  app.post('/api/auth/say', ipLimit(40), wrap(async (req, res) => {
    const b = bodyObj(req);
    if (!PUBLIC_PHRASES.has(b.key)) return res.status(400).json({ error: 'unknown_phrase' });
    const lang = LANGS[b.lang] ? b.lang : 'en';
    const digits = String(b.digits || '').replace(/\D/g, '').slice(0, 12);
    const text = phrase(lang, b.key, { digits: digits.split('').join(', ') });
    let voice = providers.resolveVoice({ voice_gender: 'female' }, null);
    if (config.keys.sarvam) voice = { provider: 'sarvam', id: config.tts.loginVoice, gender: 'female' };
    else if (config.openaiOfficial) voice = { provider: 'openai', id: config.tts.openaiLoginVoice, gender: 'female' };
    if (voice.provider === 'elevenlabs' && config.tts.elevenLogin) voice = { ...voice, id: config.tts.elevenLogin };
    if (voice.provider === 'browser') return res.status(204).end();
    const key = `${voice.id}|${lang}|${b.key}|${digits}`;
    let hit = sayCache.get(key);
    if (!hit) {
      try { hit = await providers.synthesize({ text, lang, voice, pace: config.tts.loginPace }); } catch (err) { return res.status(502).json({ error: 'tts_failed' }); }
      sayCache.set(key, hit); if (sayCache.size > 200) sayCache.delete(sayCache.keys().next().value);
    }
    res.set('content-type', hit.mime).send(hit.audio);
  }));

  // A paired family member can reset a forgotten PIN.
  app.post('/api/family/reset-pin', family, (req, res) => {
    const pin = String(bodyObj(req).pin || '');
    if (!validPin(pin)) return res.status(400).json({ error: 'bad_pin' });
    if (WEAK.has(pin)) return res.status(400).json({ error: 'weak_pin' });
    if (!req.user.phone) return res.status(400).json({ error: 'no_login_yet' });
    Users.setPin(req.user.id, hashPin(pin));
    res.json({ ok: true });
  });
}

module.exports = { install, hashPin, checkPin, WEAK };
