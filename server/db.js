'use strict';
const path = require('path');
const crypto = require('crypto');
// Node's built-in SQLite (Node 22.5+): nothing to compile, works the same on Windows, macOS and Linux.
const { DatabaseSync } = require('node:sqlite');
const config = require('./config');

const db = new DatabaseSync(process.env.DB_FILE || path.join(config.dataDir, 'saathi.db'));
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');

// Small helper matching better-sqlite3's db.transaction(fn)().
db.transaction = (fn) => (...args) => {
  db.exec('BEGIN');
  try { const r = fn(...args); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; }
};

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  device_token TEXT UNIQUE NOT NULL,
  created_at INTEGER NOT NULL,
  last_seen INTEGER,
  onboarded INTEGER NOT NULL DEFAULT 0,
  onboarding_step TEXT NOT NULL DEFAULT 'welcome',
  lang TEXT NOT NULL DEFAULT 'en',
  name TEXT,
  call_name TEXT,
  companion_name TEXT,
  voice_gender TEXT NOT NULL DEFAULT 'female',
  speech_pace REAL NOT NULL DEFAULT 0.9,
  volume REAL NOT NULL DEFAULT 1.0,
  listen_mode TEXT NOT NULL DEFAULT 'handsfree',
  pairing_code TEXT,
  disclosure_at INTEGER,
  state_json TEXT NOT NULL DEFAULT '{}'
);
CREATE TABLE IF NOT EXISTS facts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category TEXT NOT NULL DEFAULT 'other',
  key TEXT NOT NULL,
  value TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'conversation',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE(user_id, key)
);
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  started_at INTEGER NOT NULL,
  ended_at INTEGER,
  turns INTEGER NOT NULL DEFAULT 0,
  summarized_upto INTEGER NOT NULL DEFAULT 0,
  mood TEXT
);
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  session_id TEXT,
  role TEXT NOT NULL,
  text TEXT NOT NULL,
  lang TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_messages_user ON messages(user_id, id);
CREATE TABLE IF NOT EXISTS summaries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  session_id TEXT,
  summary TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS followups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  topic TEXT NOT NULL,
  question TEXT,
  due_at INTEGER NOT NULL,
  asked_at INTEGER,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS contacts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  relation TEXT,
  phone TEXT NOT NULL,
  is_primary INTEGER NOT NULL DEFAULT 0,
  alert_on_emergency INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS consents (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  owner_name TEXT NOT NULL,
  owner_relation TEXT,
  statement TEXT NOT NULL,
  statement_lang TEXT,
  statement_transcript TEXT,
  recording_path TEXT,
  checkboxes_json TEXT NOT NULL,
  ip_hash TEXT,
  user_agent TEXT,
  created_at INTEGER NOT NULL,
  revoked_at INTEGER
);
CREATE TABLE IF NOT EXISTS voices (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  owner_name TEXT NOT NULL,
  owner_relation TEXT,
  provider TEXT NOT NULL,
  provider_voice_id TEXT NOT NULL,
  consent_id INTEGER REFERENCES consents(id),
  status TEXT NOT NULL DEFAULT 'active',
  elder_accepted INTEGER,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS family_tokens (
  token TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS safety_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  level TEXT NOT NULL,
  excerpt TEXT,
  alerted INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
`);

// Columns added after the first release (simple, idempotent migrations).
{
  const cols = db.prepare('PRAGMA table_info(users)').all().map((c) => c.name);
  for (const [c, def] of [['phone', 'TEXT'], ['pin_hash', 'TEXT'], ['failed_logins', 'INTEGER NOT NULL DEFAULT 0'], ['locked_until', 'INTEGER']]) {
    if (!cols.includes(c)) db.exec(`ALTER TABLE users ADD COLUMN ${c} ${def}`);
  }
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_users_phone ON users(phone)');
  // v1.4: voice profiles ("companions") with their own voice and conversation history
  db.exec(`CREATE TABLE IF NOT EXISTS profiles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    relation TEXT,
    kind TEXT NOT NULL DEFAULT 'family',
    photo TEXT,
    voice_id TEXT NOT NULL,
    disclosure_at INTEGER,
    last_talked_at INTEGER,
    created_at INTEGER NOT NULL
  )`);
  for (const t of ['sessions', 'messages', 'summaries']) {
    const c = db.prepare(`PRAGMA table_info(${t})`).all().map((x) => x.name);
    if (!c.includes('profile_id')) db.exec(`ALTER TABLE ${t} ADD COLUMN profile_id INTEGER`);
  }
  const uc = db.prepare('PRAGMA table_info(users)').all().map((x) => x.name);
  if (!uc.includes('current_profile_id')) db.exec('ALTER TABLE users ADD COLUMN current_profile_id INTEGER');
  // v1.6: personal voices from OpenAI or ElevenLabs, several per account
  const vc = db.prepare('PRAGMA table_info(voices)').all().map((x) => x.name);
  for (const [c, def] of [['language', 'TEXT'], ['provider_consent_id', 'TEXT'], ['sample_seconds', 'REAL']]) {
    if (!vc.includes(c)) db.exec(`ALTER TABLE voices ADD COLUMN ${c} ${def}`);
  }
}

const now = () => Date.now();
const id = () => crypto.randomUUID();
const pairingCode = () => String(crypto.randomInt(100000, 999999));

const Users = {
  byToken: (t) => db.prepare('SELECT * FROM users WHERE device_token=?').get(t),
  byId: (i) => db.prepare('SELECT * FROM users WHERE id=?').get(i),
  byPairing: (c) => db.prepare('SELECT * FROM users WHERE pairing_code=?').get(c),
  byPhone: (p) => db.prepare('SELECT * FROM users WHERE phone=?').get(p),
  setCredentials: (userId, phone, pinHash) => db.prepare('UPDATE users SET phone=?, pin_hash=?, failed_logins=0, locked_until=NULL WHERE id=?').run(phone, pinHash, userId),
  setPin: (userId, pinHash) => db.prepare('UPDATE users SET pin_hash=?, failed_logins=0, locked_until=NULL WHERE id=?').run(pinHash, userId),
  loginFailed: (userId, lockUntil) => db.prepare('UPDATE users SET failed_logins=failed_logins+1, locked_until=? WHERE id=?').run(lockUntil, userId),
  loginOk: (userId) => db.prepare('UPDATE users SET failed_logins=0, locked_until=NULL, last_seen=? WHERE id=?').run(Date.now(), userId),
  create() {
    const u = { id: id(), device_token: crypto.randomBytes(24).toString('base64url'), created_at: now() };
    let code = pairingCode();
    while (Users.byPairing(code)) code = pairingCode();
    db.prepare('INSERT INTO users (id, device_token, created_at, last_seen, pairing_code) VALUES (?,?,?,?,?)')
      .run(u.id, u.device_token, u.created_at, u.created_at, code);
    return Users.byId(u.id);
  },
  update(userId, fields) {
    const allowed = ['onboarded', 'onboarding_step', 'lang', 'name', 'call_name', 'companion_name', 'voice_gender',
      'speech_pace', 'volume', 'listen_mode', 'last_seen', 'disclosure_at', 'state_json', 'pairing_code', 'current_profile_id'];
    const keys = Object.keys(fields).filter((k) => allowed.includes(k));
    if (!keys.length) return;
    const params = { id: userId };
    for (const k of keys) params[k] = fields[k] === undefined ? null : fields[k];
    db.prepare(`UPDATE users SET ${keys.map((k) => `${k}=@${k}`).join(',')} WHERE id=@id`).run(params);
  },
  state(u) { try { return JSON.parse(u.state_json || '{}'); } catch { return {}; } },
  setState(userId, st) { Users.update(userId, { state_json: JSON.stringify(st) }); },
  delete: (userId) => db.prepare('DELETE FROM users WHERE id=?').run(userId),
};

const Facts = {
  list: (userId) => db.prepare('SELECT * FROM facts WHERE user_id=? ORDER BY category, updated_at DESC').all(userId),
  upsert(userId, { category = 'other', key, value, source = 'conversation' }) {
    if (!key || !value) return;
    key = String(key).trim().toLowerCase().replace(/\s+/g, '_').slice(0, 80);
    value = String(value).trim().slice(0, 500);
    db.prepare(`INSERT INTO facts (user_id, category, key, value, source, created_at, updated_at)
      VALUES (?,?,?,?,?,?,?) ON CONFLICT(user_id, key) DO UPDATE SET value=excluded.value,
      category=excluded.category, updated_at=excluded.updated_at`)
      .run(userId, category, key, value, source, now(), now());
  },
  remove(userId, key) {
    const k = String(key).trim().toLowerCase().replace(/\s+/g, '_');
    return db.prepare('DELETE FROM facts WHERE user_id=? AND key=?').run(userId, k).changes;
  },
  removeById: (userId, factId) => db.prepare('DELETE FROM facts WHERE user_id=? AND id=?').run(userId, factId).changes,
};

const Sessions = {
  start(userId, profileId = null) {
    const s = { id: id(), user_id: userId, started_at: now() };
    db.prepare('INSERT INTO sessions (id, user_id, started_at, profile_id) VALUES (?,?,?,?)').run(s.id, s.user_id, s.started_at, profileId);
    return Sessions.get(s.id);
  },
  list: (userId, profileId) => db.prepare(`SELECT s.*, (SELECT COUNT(*) FROM messages m WHERE m.session_id=s.id) AS message_count,
      (SELECT summary FROM summaries x WHERE x.session_id=s.id ORDER BY x.id DESC LIMIT 1) AS summary,
      (SELECT text FROM messages m WHERE m.session_id=s.id AND m.role='user' ORDER BY m.id LIMIT 1) AS first_line
    FROM sessions s WHERE s.user_id=? ${profileId ? 'AND s.profile_id=?' : ''} AND s.turns > 0 ORDER BY s.started_at DESC LIMIT 60`)
    .all(...(profileId ? [userId, profileId] : [userId])),
  get: (sid) => db.prepare('SELECT * FROM sessions WHERE id=?').get(sid),
  bump: (sid) => db.prepare('UPDATE sessions SET turns=turns+1 WHERE id=?').run(sid),
  end: (sid) => db.prepare('UPDATE sessions SET ended_at=? WHERE id=? AND ended_at IS NULL').run(now(), sid),
  setSummarized: (sid, n) => db.prepare('UPDATE sessions SET summarized_upto=? WHERE id=?').run(n, sid),
  setMood: (sid, m) => db.prepare('UPDATE sessions SET mood=? WHERE id=?').run(m, sid),
  lastMood: (userId) => db.prepare('SELECT mood, started_at FROM sessions WHERE user_id=? AND mood IS NOT NULL ORDER BY started_at DESC LIMIT 1').get(userId),
};

const Messages = {
  add: (userId, sessionId, role, text, lang) =>
    db.prepare('INSERT INTO messages (user_id, session_id, role, text, lang, created_at, profile_id) VALUES (?,?,?,?,?,?,(SELECT profile_id FROM sessions WHERE id=?))')
      .run(userId, sessionId, role, String(text).slice(0, 4000), lang, now(), sessionId),
  // Each companion profile only sees its own conversation history.
  recent: (userId, n, profileId = null) => db.prepare(`SELECT * FROM (SELECT * FROM messages WHERE user_id=? AND profile_id IS ? ORDER BY id DESC LIMIT ?) ORDER BY id ASC`).all(userId, profileId, n),
  forSession: (sid) => db.prepare('SELECT * FROM messages WHERE session_id=? ORDER BY id ASC').all(sid),
  lastAssistant: (userId) => db.prepare("SELECT * FROM messages WHERE user_id=? AND role='assistant' ORDER BY id DESC LIMIT 1").get(userId),
  purgeOld: (days) => db.prepare('DELETE FROM messages WHERE created_at < ?').run(now() - days * 86400000).changes,
};

const Summaries = {
  add: (userId, sid, text) => db.prepare('INSERT INTO summaries (user_id, session_id, summary, created_at, profile_id) VALUES (?,?,?,?,(SELECT profile_id FROM sessions WHERE id=?))').run(userId, sid, text, now(), sid),
  recent: (userId, n, profileId = null) => db.prepare('SELECT * FROM summaries WHERE user_id=? AND profile_id IS ? ORDER BY id DESC LIMIT ?').all(userId, profileId, n).reverse(),
  list: (userId) => db.prepare('SELECT * FROM summaries WHERE user_id=? ORDER BY id DESC').all(userId),
  removeById: (userId, sid) => db.prepare('DELETE FROM summaries WHERE user_id=? AND id=?').run(userId, sid).changes,
};

const Followups = {
  add: (userId, topic, question, dueAt) =>
    db.prepare('INSERT INTO followups (user_id, topic, question, due_at, created_at) VALUES (?,?,?,?,?)').run(userId, topic, question || null, dueAt, now()),
  due: (userId) => db.prepare('SELECT * FROM followups WHERE user_id=? AND asked_at IS NULL AND due_at<=? AND created_at > ? ORDER BY due_at DESC LIMIT 3')
    .all(userId, now(), now() - 14 * 86400000),
  pending: (userId) => db.prepare('SELECT * FROM followups WHERE user_id=? AND asked_at IS NULL ORDER BY due_at').all(userId),
  markAsked: (fid) => db.prepare('UPDATE followups SET asked_at=? WHERE id=?').run(now(), fid),
};

const Profiles = {
  list: (userId) => db.prepare('SELECT * FROM profiles WHERE user_id=? ORDER BY (kind=\'ai\') DESC, COALESCE(last_talked_at, created_at) DESC').all(userId),
  get: (userId, pid) => db.prepare('SELECT * FROM profiles WHERE user_id=? AND id=?').get(userId, pid),
  add(userId, p) {
    return db.prepare('INSERT INTO profiles (user_id, name, relation, kind, photo, voice_id, created_at) VALUES (?,?,?,?,?,?,?)')
      .run(userId, p.name, p.relation || '', p.kind || 'family', p.photo || null, p.voice_id, now()).lastInsertRowid;
  },
  update(userId, pid, f) {
    const allowed = ['name', 'relation', 'kind', 'photo', 'voice_id', 'disclosure_at', 'last_talked_at'];
    const keys = Object.keys(f).filter((k) => allowed.includes(k) && f[k] !== undefined);
    if (!keys.length) return;
    const params = { uid: userId, pid };
    for (const k of keys) params[k] = f[k];
    db.prepare(`UPDATE profiles SET ${keys.map((k) => `${k}=@${k}`).join(',')} WHERE user_id=@uid AND id=@pid`).run(params);
  },
  remove(userId, pid) {
    db.prepare('UPDATE sessions SET profile_id=NULL WHERE user_id=? AND profile_id=?').run(userId, pid);
    return db.prepare('DELETE FROM profiles WHERE user_id=? AND id=?').run(userId, pid).changes;
  },
};

const Contacts = {
  list: (userId) => db.prepare('SELECT * FROM contacts WHERE user_id=? ORDER BY is_primary DESC, id').all(userId),
  add(userId, c) {
    if (c.is_primary) db.prepare('UPDATE contacts SET is_primary=0 WHERE user_id=?').run(userId);
    return db.prepare('INSERT INTO contacts (user_id, name, relation, phone, is_primary, alert_on_emergency, created_at) VALUES (?,?,?,?,?,?,?)')
      .run(userId, c.name, c.relation || '', c.phone, c.is_primary ? 1 : 0, c.alert_on_emergency ? 1 : 0, now()).lastInsertRowid;
  },
  remove: (userId, cid) => db.prepare('DELETE FROM contacts WHERE user_id=? AND id=?').run(userId, cid).changes,
};

const Voices = {
  active: (userId) => db.prepare("SELECT * FROM voices WHERE user_id=? AND status='active' ORDER BY id DESC LIMIT 1").get(userId),
  list: (userId) => db.prepare('SELECT * FROM voices WHERE user_id=? ORDER BY id DESC').all(userId),
  add: (userId, v) => db.prepare('INSERT INTO voices (user_id, owner_name, owner_relation, provider, provider_voice_id, consent_id, language, provider_consent_id, sample_seconds, elder_accepted, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)')
    .run(userId, v.owner_name, v.owner_relation || '', v.provider, v.provider_voice_id, v.consent_id, v.language || null, v.provider_consent_id || null, v.sample_seconds || null, v.elder_accepted ?? null, now()).lastInsertRowid,
  rename: (userId, vid, name, relation) => db.prepare('UPDATE voices SET owner_name=?, owner_relation=? WHERE user_id=? AND id=?').run(name, relation || '', userId, vid),
  setAccepted: (vid, val) => db.prepare('UPDATE voices SET elder_accepted=? WHERE id=?').run(val, vid),
  revoke: (userId, vid) => db.prepare("UPDATE voices SET status='revoked' WHERE user_id=? AND id=?").run(userId, vid).changes,
  get: (userId, vid) => db.prepare('SELECT * FROM voices WHERE user_id=? AND id=?').get(userId, vid),
};

const Consents = {
  add: (userId, c) => db.prepare(`INSERT INTO consents (user_id, owner_name, owner_relation, statement, statement_lang, statement_transcript,
    recording_path, checkboxes_json, ip_hash, user_agent, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
    .run(userId, c.owner_name, c.owner_relation || '', c.statement, c.statement_lang, c.statement_transcript || null,
      c.recording_path || null, JSON.stringify(c.checkboxes), c.ip_hash || null, c.user_agent || null, now()).lastInsertRowid,
  revoke: (cid) => db.prepare('UPDATE consents SET revoked_at=? WHERE id=?').run(now(), cid),
  get: (cid) => db.prepare('SELECT * FROM consents WHERE id=?').get(cid),
};

const FamilyTokens = {
  create(userId) {
    const t = crypto.randomBytes(24).toString('base64url');
    db.prepare('INSERT INTO family_tokens (token, user_id, created_at) VALUES (?,?,?)').run(t, userId, now());
    return t;
  },
  user: (t) => db.prepare('SELECT u.* FROM family_tokens f JOIN users u ON u.id=f.user_id WHERE f.token=?').get(t),
};

const Safety = {
  add: (userId, level, excerpt, alerted) => db.prepare('INSERT INTO safety_events (user_id, level, excerpt, alerted, created_at) VALUES (?,?,?,?,?)')
    .run(userId, level, String(excerpt || '').slice(0, 300), alerted ? 1 : 0, now()),
  recent: (userId) => db.prepare('SELECT * FROM safety_events WHERE user_id=? ORDER BY id DESC LIMIT 20').all(userId),
};

function forgetEverything(userId) {
  const tx = db.transaction(() => {
    db.prepare('DELETE FROM facts WHERE user_id=?').run(userId);
    db.prepare('DELETE FROM summaries WHERE user_id=?').run(userId);
    db.prepare('DELETE FROM messages WHERE user_id=?').run(userId);
    db.prepare('DELETE FROM followups WHERE user_id=?').run(userId);
  });
  tx();
}

module.exports = { db, now, Users, Profiles, Facts, Sessions, Messages, Summaries, Followups, Contacts, Voices, Consents, FamilyTokens, Safety, forgetEverything };
