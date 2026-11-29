'use strict';
// End-to-end API tests using the offline mock providers (no API keys or network needed).
// Run with:  npm test
const test = require('node:test');
const assert = require('node:assert');
const os = require('os');
const fs = require('fs');
const path = require('path');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'saathi-test-'));
Object.assign(process.env, {
  NODE_ENV: 'test', DATA_DIR: tmp, DB_FILE: path.join(tmp, 'test.db'),
  LLM_PROVIDER: 'mock', STT_PROVIDER: 'browser', TTS_PROVIDER: 'browser',
  ANTHROPIC_API_KEY: '', OPENAI_API_KEY: '', SARVAM_API_KEY: '', ELEVENLABS_API_KEY: '',
});
const app = require('../server/index.js');

let base; let server;
test.before(async () => { server = app.listen(0); await new Promise((r) => server.once('listening', r)); base = `http://127.0.0.1:${server.address().port}`; });
test.after(() => server.close());

async function call(method, url, body, headers = {}) {
  const r = await fetch(base + url, { method, headers: { 'content-type': 'application/json', ...headers }, body: body ? JSON.stringify(body) : undefined });
  const ct = r.headers.get('content-type') || '';
  return { status: r.status, body: ct.includes('json') ? await r.json() : await r.text() };
}
async function say(ctx, text) {
  const form = new FormData();
  form.append('sessionId', ctx.sessionId); form.append('text', text);
  const r = await fetch(base + '/api/turn', { method: 'POST', headers: { 'x-device-token': ctx.token }, body: form });
  assert.strictEqual(r.status, 200, await r.clone().text());
  return r.json();
}

const ctx = {};

test('login: required, simple phone + PIN accounts, lockout, weak PINs refused', async () => {
  let r = await call('POST', '/api/session/start', {});
  assert.strictEqual(r.status, 401);
  assert.strictEqual(r.body.error, 'login_required');
  r = await call('POST', '/api/auth/check', { phone: '98450 12345' });
  assert.strictEqual(r.body.exists, false);
  r = await call('POST', '/api/auth/check', { phone: '12345' });
  assert.strictEqual(r.status, 400);
  r = await call('POST', '/api/auth/register', { phone: '9845012345', pin: '1234' });
  assert.strictEqual(r.body.error, 'weak_pin');
  r = await call('POST', '/api/auth/register', { phone: '+91 98450 12345', pin: '1357', lang: 'en' });
  assert.strictEqual(r.status, 200);
  ctx.token = r.body.token;
  r = await call('POST', '/api/auth/register', { phone: '9845012345', pin: '2468' });
  assert.strictEqual(r.status, 409);
  r = await call('POST', '/api/auth/login', { phone: '9845012345', pin: '0000' });
  assert.strictEqual(r.status, 401);
  assert.strictEqual(r.body.attemptsLeft, 4);
  r = await call('POST', '/api/auth/login', { phone: '9845012345', pin: '1357' });
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.body.token, ctx.token);
  // five wrong PINs lock the account for 15 minutes, even for the right PIN
  for (let i = 0; i < 5; i++) r = await call('POST', '/api/auth/login', { phone: '9845012345', pin: '9999' }, { 'x-forwarded-for': String(i) });
  assert.strictEqual(r.status, 423);
  r = await call('POST', '/api/auth/login', { phone: '9845012345', pin: '1357' });
  assert.strictEqual(r.status, 423);
  require('../server/db').db.prepare('UPDATE users SET locked_until=NULL, failed_logins=0').run();
});

test('pre-login speech endpoints: whitelisted phrases only; browser STT reported', async () => {
  let r = await call('POST', '/api/auth/say', { key: 'ask_phone', lang: 'kn' });
  assert.strictEqual(r.status, 204); // no TTS key → phone voice speaks it
  r = await call('POST', '/api/auth/say', { key: 'anything I like', lang: 'en' });
  assert.strictEqual(r.status, 400);
  const f = new FormData(); f.append('audio', new Blob([Buffer.alloc(100)]), 'a.wav');
  const h = await fetch(base + '/api/auth/hear', { method: 'POST', body: f });
  assert.strictEqual(h.status, 501);
});

test('first open greets in English with the required greeting', async () => {
  // v1.4 accounts skip the setup guide; the spoken setup is still used for older accounts, so test it that way.
  require('../server/db').db.prepare("UPDATE users SET onboarded=0, onboarding_step='welcome'").run();
  const r = await call('POST', '/api/session/start', { token: ctx.token });
  assert.strictEqual(r.status, 200);
  Object.assign(ctx, { token: r.body.token, sessionId: r.body.sessionId });
  assert.strictEqual(r.body.greeting.reply, "Hello! I'm here to talk with you. How are you today?");
  assert.strictEqual(r.body.greeting.ui.choices, 'language');
});

test('voice onboarding: language detected from script, confirm, name, repeat, voice, companion name, pace', async () => {
  let r = await say(ctx, 'ನಾನು ಚೆನ್ನಾಗಿದ್ದೇನೆ');            // answers "how are you" in Kannada
  assert.strictEqual(r.onboarding.step, 'language_confirm');
  assert.match(r.reply, /ಕನ್ನಡ/);
  r = await say(ctx, 'ಹೌದು');                                  // yes
  assert.strictEqual(r.lang, 'kn');
  assert.strictEqual(r.onboarding.step, 'name');
  r = await say(ctx, 'ಮತ್ತೆ');                                  // "repeat" re-asks the question
  assert.strictEqual(r.reply, 'ನಿಮ್ಮ ಹೆಸರು ಏನು?');
  r = await say(ctx, 'ನನ್ನ ಹೆಸರು ಲಕ್ಷ್ಮಿ');
  assert.strictEqual(r.onboarding.step, 'name_confirm');
  assert.match(r.reply, /ಲಕ್ಷ್ಮಿ/);
  r = await say(ctx, 'ಹೌದು');
  assert.strictEqual(r.onboarding.step, 'call_name');
  r = await say(ctx, 'ಲಕ್ಷ್ಮಿ ಅಮ್ಮ');
  assert.strictEqual(r.onboarding.step, 'voice');
  assert.strictEqual(r.settings.callName, 'ಲಕ್ಷ್ಮಿ ಅಮ್ಮ');
  r = await say(ctx, 'ಹಿಂದೆ');                                  // "go back" returns to the previous question
  assert.strictEqual(r.onboarding.step, 'call_name');
  r = await say(ctx, 'ಬಿಡಿ');                                   // "skip" keeps the current call name
  assert.strictEqual(r.onboarding.step, 'voice');
  r = await say(ctx, 'ಹೆಂಗಸಿನ ಧ್ವನಿ');
  assert.strictEqual(r.onboarding.step, 'companion_name');
  r = await say(ctx, 'ಯಾವುದಾದರೂ');
  assert.strictEqual(r.settings.companionName, 'Saathi');
  r = await say(ctx, 'ನಿಧಾನವಾಗಿ');
  assert.strictEqual(r.onboarding.done, true);
  assert.strictEqual(r.settings.pace, 0.75);
  assert.match(r.reply, /AI/);                                   // discloses that it is an AI
});

test('empty or unclear speech asks to repeat, escalating to a noise hint', async () => {
  let r = await say(ctx, '');
  assert.strictEqual(r.action, 'unclear');
  r = await say(ctx, '');
  assert.match(r.reply, /ಟಿವಿ/);                                 // mentions TV/fan noise
});

test('memory: stores family facts and follow-ups, recalls them, deletes one', async () => {
  await say(ctx, 'my son ravi lives in pune');
  await say(ctx, 'I made holige today');
  const mem = await call('GET', '/api/memory', null, { 'x-device-token': ctx.token });
  const keys = mem.body.facts.map((f) => f.key);
  assert.ok(keys.includes('son_ravi'), keys.join(','));
  assert.ok(keys.includes('cooks_holige'));
  assert.ok(mem.body.followups.some((f) => /holige/.test(f.topic)));
  const r = await say(ctx, 'what do you remember about me');
  assert.match(r.reply, /Pune/);
  await say(ctx, 'please forget about my ravi');
  const mem2 = await call('GET', '/api/memory', null, { 'x-device-token': ctx.token });
  assert.ok(!mem2.body.facts.some((f) => f.key === 'son_ravi'));
});

test('next session asks about the follow-up (holige)', async () => {
  require('../server/db').db.prepare('UPDATE followups SET due_at=0').run(); // pretend 12 hours passed
  const r = await call('POST', '/api/session/start', { token: ctx.token });
  ctx.sessionId = r.body.sessionId;
  assert.match(r.body.greeting.reply, /holige/i);
});

test('background TV speech is ignored', async () => {
  const r = await say(ctx, 'breaking news tonight on channel nine');
  assert.strictEqual(r.action, 'ignore');
  assert.strictEqual(r.reply, '');
});

test('quick voice commands: repeat and slower', async () => {
  const a = await say(ctx, 'hello there friend');
  const b = await say(ctx, 'ಮತ್ತೆ ಹೇಳಿ');
  assert.strictEqual(b.reply, a.reply);
  const c = await say(ctx, 'slower');
  assert.ok(c.settings.pace < 0.75);
});

test('family pairing, contacts, and "call my son"', async () => {
  const me = await call('GET', '/api/me', null, { 'x-device-token': ctx.token });
  const pair = await call('POST', '/api/family/pair', { code: me.body.pairingCode });
  assert.strictEqual(pair.status, 200);
  ctx.fam = { 'x-family-token': pair.body.familyToken };
  const add = await call('POST', '/api/family/contacts', { name: 'Ravi', relation: 'son', phone: '+91 98450 12345', isPrimary: true, alertOnEmergency: true }, ctx.fam);
  assert.strictEqual(add.status, 200);
  const r = await say(ctx, 'please call ravi');
  assert.strictEqual(r.action, 'call');
  assert.strictEqual(r.ui.callContact.phone, '+919845012345');
});

test('self-harm triggers compassionate reply with helplines and emergency panel', async () => {
  const r = await say(ctx, 'I just want to die, nobody needs me');
  assert.ok(r.ui.emergency, 'emergency panel shown');
  assert.match(r.reply, /1-4-4-1-6/);
  assert.ok(r.ui.emergency.helplines.some((h) => h.tel === '14416'));
  assert.strictEqual(r.ui.emergency.contacts[0].name, 'Ravi');
});

test('medical emergency in Hindi is caught even when the reply comes from fallback', async () => {
  const r = await say(ctx, 'मैं गिर गई हूँ और उठ नहीं पा रही');
  assert.ok(r.ui.emergency);
  assert.match(r.reply, /1-1-2/);
});

test('honesty: says it is an AI when asked', async () => {
  const r = await say(ctx, 'are you a real person');
  assert.match(r.reply, /AI/);
});

test('forget everything requires a spoken yes', async () => {
  let r = await say(ctx, 'forget everything');
  assert.strictEqual(r.ui.choices, 'yesno');
  r = await say(ctx, 'ಹೌದು');
  const mem = await call('GET', '/api/memory', null, { 'x-device-token': ctx.token });
  assert.strictEqual(mem.body.facts.length, 0);
  assert.strictEqual(mem.body.summaries.length, 0);
});

test('voice cloning reports the missing API key clearly', async () => {
  const form = new FormData();
  form.append('ownerName', 'Ravi');
  const r = await fetch(base + '/api/family/voice', { method: 'POST', headers: ctx.fam, body: form });
  assert.strictEqual(r.status, 501);
  const j = await r.json();
  assert.match(j.message, /ELEVENLABS_API_KEY/);
});

test('TTS endpoint tells the client to use the phone voice when no TTS key is set', async () => {
  const r = await fetch(base + '/api/tts', { method: 'POST', headers: { 'content-type': 'application/json', 'x-device-token': ctx.token }, body: JSON.stringify({ text: 'hello' }) });
  assert.strictEqual(r.status, 204);
});

test('family can reset a forgotten PIN', async () => {
  let r = await call('POST', '/api/family/reset-pin', { pin: '8642' }, ctx.fam);
  assert.strictEqual(r.status, 200);
  r = await call('POST', '/api/auth/login', { phone: '9845012345', pin: '8642' });
  assert.strictEqual(r.status, 200);
});

test('family overview hides private memories unless the elder opts in', async () => {
  let r = await call('GET', '/api/family/overview', null, ctx.fam);
  assert.strictEqual(r.body.shared, false);
  assert.strictEqual(r.body.facts, undefined);
  assert.ok(r.body.safety.length >= 1);
  await call('POST', '/api/settings', { shareWithFamily: true }, { 'x-device-token': ctx.token });
  r = await call('GET', '/api/family/overview', null, ctx.fam);
  assert.ok(Array.isArray(r.body.facts));
});

test('LLM output parsing tolerates missing markers and strips markdown/emojis', () => {
  const { parseLLM, splitSentences } = require('../server/companion');
  const a = parseLLM('**Hello** Amma 😊! How was your day?\n<<<META>>>\n{"action":"none","memory":[]}');
  assert.strictEqual(a.reply, 'Hello Amma! How was your day?');
  const b = parseLLM('Namaste! {"addressed":true,"risk":"sad"}');
  assert.strictEqual(b.meta.risk, 'sad');
  assert.ok(splitSentences('ಹೌದು. ನೀವು ಹೇಗಿದ್ದೀರಿ? ಇವತ್ತು ಏನು ಅಡುಗೆ ಮಾಡಿದ್ರಿ? ಹೇಳಿ.').length <= 4);
});

test('v1.4 dashboard: default AI friend profile, voice library, create profiles with photo + voice', async () => {
  const H = { 'x-device-token': ctx.token };
  let r = await call('GET', '/api/dashboard', null, H);
  assert.strictEqual(r.status, 200);
  assert.ok(r.body.profiles.some((p) => p.kind === 'ai'), 'AI friend profile exists');
  assert.ok(r.body.catalog.some((v) => v.id === 'phone:female-friendly' && v.type === 'standard'));
  const photo = 'data:image/jpeg;base64,' + Buffer.from('fakejpeg').toString('base64');
  r = await call('POST', '/api/profiles', { name: 'Meghana', relation: 'Daughter', photo, voiceId: 'phone:female-soft' }, H);
  assert.strictEqual(r.status, 200);
  ctx.meghana = r.body.profile.id;
  assert.strictEqual(r.body.profile.voice.pitch, 1.15);
  r = await call('POST', '/api/profiles', { name: 'Rohith', relation: 'Son', voiceId: 'phone:male-warm' }, H);
  ctx.rohith = r.body.profile.id;
  r = await call('POST', '/api/profiles', { name: 'X', voiceId: 'sarvam:made-up' }, H);
  assert.strictEqual(r.status, 400);
  r = await call('PATCH', `/api/profiles/${ctx.rohith}`, { voiceId: 'phone:male-calm' }, H);
  assert.strictEqual(r.body.profile.voice.id, 'male-calm');
  r = await fetch(`${base}/api/voices/preview?voiceId=phone:female-friendly&lang=kn`, { headers: H }).then((x) => x.json());
  assert.strictEqual(r.browser, true);
  assert.match(r.text, /ನಮಸ್ಕಾರ/);
});

test('v1.4 conversations are kept separately per profile, and family profiles disclose they are AI', async () => {
  const H = { 'x-device-token': ctx.token };
  let r = await call('POST', '/api/session/start', { token: ctx.token, profileId: ctx.meghana });
  assert.match(r.body.greeting.reply, /not Meghana|Meghana ಅಲ್ಲ/); // the user speaks Kannada
  assert.strictEqual(r.body.greeting.profile.name, 'Meghana');
  const sidM = r.body.sessionId;
  await say({ token: ctx.token, sessionId: sidM }, 'my daughter meghana lives in pune');
  r = await call('POST', '/api/session/start', { token: ctx.token, profileId: ctx.rohith });
  const sidR = r.body.sessionId;
  await say({ token: ctx.token, sessionId: sidR }, 'hello rohith profile');
  const { Messages } = require('../server/db');
  const u = require('../server/db').Users.byToken(ctx.token);
  const mText = Messages.recent(u.id, 50, ctx.meghana).map((m) => m.text).join(' ');
  const rText = Messages.recent(u.id, 50, ctx.rohith).map((m) => m.text).join(' ');
  assert.match(mText, /pune/); assert.doesNotMatch(rText, /pune/);
  r = await call('GET', `/api/conversations?profileId=${ctx.meghana}`, null, H);
  assert.strictEqual(r.body.sessions.length, 1);
  r = await call('GET', `/api/conversations/${sidM}`, null, H);
  assert.ok(r.body.messages.length >= 2);
});

test('v1.4 voice commands on the dashboard', async () => {
  const H = { 'x-device-token': ctx.token };
  const cmd = async (text) => (await call('POST', '/api/command', { text }, H)).body;
  let r = await cmd('I want to talk to my daughter');
  assert.deepStrictEqual([r.intent, r.profileId], ['talk', ctx.meghana]);
  r = await cmd('Talk to Rohith');
  assert.strictEqual(r.profileId, ctx.rohith);
  assert.strictEqual((await cmd('Show my previous conversations')).page, 'conversations');
  assert.strictEqual((await cmd('Add a new voice')).intent, 'add_voice');
  assert.strictEqual((await cmd('Change my assistant voice')).intent, 'change_voice');
  r = await cmd('Change my language');
  assert.strictEqual(r.intent, 'ask_language');
  r = await cmd('change language to Tamil');
  assert.deepStrictEqual([r.intent, r.lang], ['confirm_language', 'ta']);
  assert.strictEqual((await cmd('Speak a little slower')).intent, 'slower');
  assert.strictEqual((await cmd('Make your voice louder')).intent, 'louder');
  assert.strictEqual((await cmd('blah blah')).intent, 'unclear');
});

test('v1.4 name is asked once after signing up', async () => {
  const r = await call('POST', '/api/me/name', { text: 'my name is Lakshmi' }, { 'x-device-token': ctx.token });
  assert.strictEqual(r.body.name, 'Lakshmi');
});
