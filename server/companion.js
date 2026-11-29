'use strict';
// The conversation engine: builds the companion's prompt from memory, calls the language model,
// applies memory updates and actions, and enforces safety and honesty rules.
const i18n = require('../public/i18n');
const config = require('./config');
const providers = require('./providers');
const onboarding = require('./onboarding');
const safety = require('./safety');
const { alertFamily } = require('./alerts');
const { Users, Profiles, Facts, Sessions, Messages, Summaries, Followups, Contacts, Voices, Safety, forgetEverything, now } = require('./db');
const voices = require('./voices');

const { phrase, hasAny, WORDS, tokens, yesNo, detectLanguageName, LANGS } = i18n;
const META = '<<<META>>>';

// ------------------------------------------------------------------ helpers
function cleanForSpeech(text) {
  return String(text || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[*_#`>~|]/g, '')
    .replace(/\p{Extended_Pictographic}/gu, '')
    .replace(/\((?:smiles?|laughs?|pause|softly|gently|warmly)[^)]*\)/gi, '')
    .replace(/\s+/g, ' ')
    .replace(/\s+([!?.,।])/g, '$1')
    .trim();
}

function splitSentences(text) {
  const parts = String(text).match(/[^.!?।॥]+[.!?।॥]*["')\]]*\s*/g) || [text];
  const out = [];
  for (const p of parts.map((s) => s.trim()).filter(Boolean)) {
    if (out.length && (out[out.length - 1].length < 40 || p.length < 12)) out[out.length - 1] += ' ' + p;
    else out.push(p);
  }
  // Keep the number of separate audio requests small.
  while (out.length > 4) { const last = out.pop(); out[out.length - 1] += ' ' + last; }
  return out;
}

function safeJSON(s) {
  if (!s) return {};
  const m = String(s).match(/\{[\s\S]*\}/);
  if (!m) return {};
  try { return JSON.parse(m[0]); } catch { return {}; }
}

function parseLLM(raw) {
  raw = String(raw || '');
  let reply = raw; let meta = {};
  const idx = raw.indexOf(META);
  if (idx >= 0) { reply = raw.slice(0, idx); meta = safeJSON(raw.slice(idx + META.length)); }
  else {
    const m = raw.match(/\{[^{}]*("addressed"|"risk"|"action")[\s\S]*\}\s*$/);
    if (m) { meta = safeJSON(m[0]); reply = raw.slice(0, m.index); }
  }
  return { reply: cleanForSpeech(reply), meta };
}

function istNow() {
  const d = new Date();
  const s = d.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' });
  const h = Number(d.toLocaleString('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', hour12: false }));
  const part = h < 5 ? 'late night' : h < 12 ? 'morning' : h < 16 ? 'afternoon' : h < 20 ? 'evening' : 'night';
  return `${s} (India time, ${part})`;
}

const SENSITIVE = /\b(otp|password|passcode|pin|cvv|card number|account number|aadhaa?r|pan number|upi pin)\b/i;

/** The voice a profile speaks with. A personal (cloned) voice is only used after the elder agreed to it. */
function resolveProfileVoice(user, profile) {
  if (!profile) return voices.resolve(user.id, voices.defaultVoiceId(user.voice_gender));
  let v = voices.resolve(user.id, profile.voice_id);
  if (v.cloned && v.accepted !== 1) v = { ...voices.resolve(user.id, voices.defaultVoiceId('female')), pendingClone: v };
  return v;
}
function voiceInfo(user, profile) {
  const v = resolveProfileVoice(user, profile);
  return { provider: v.provider, id: v.id, gender: v.gender || null, cloned: !!v.cloned, owner: v.owner || null, pitch: v.pitch || null, rate: v.rate || null };
}
function profileInfo(p) {
  return p ? { id: p.id, name: p.name, relation: p.relation, kind: p.kind, photo: p.photo, voiceId: p.voice_id } : null;
}
/** Every account has at least the AI friend profile ("Saathi"). */
function ensureProfiles(user) {
  let list = Profiles.list(user.id);
  if (!list.length) {
    Profiles.add(user.id, { name: user.companion_name || 'Saathi', relation: 'AI friend', kind: 'ai', voice_id: voices.defaultVoiceId(user.voice_gender) });
    list = Profiles.list(user.id);
  }
  return list;
}

function settings(user) {
  return { lang: user.lang, pace: user.speech_pace, volume: user.volume, listenMode: user.listen_mode, companionName: user.companion_name || 'Saathi', callName: user.call_name || user.name || '' };
}

function respond(user, { reply, action = null, ui = {}, transcript, onboarding: ob, debug, profile }) {
  const fresh = Users.byId(user.id);
  if (profile) profile = Profiles.get(user.id, profile.id) || profile;
  return {
    transcript: transcript ?? null,
    reply: reply || '',
    sentences: reply ? splitSentences(reply) : [],
    lang: fresh.lang,
    action,
    ui,
    onboarding: ob || { step: fresh.onboarded ? 'done' : fresh.onboarding_step, done: !!fresh.onboarded },
    voice: voiceInfo(fresh, profile),
    profile: profileInfo(profile),
    settings: settings(fresh),
    demoMode: config.llm.provider === 'mock',
    ...(debug ? { debug } : {}),
  };
}

function findContact(userId, name) {
  const list = Contacts.list(userId);
  if (!list.length) return null;
  if (!name) return list[0];
  const n = String(name).toLowerCase().trim();
  return list.find((c) => c.name.toLowerCase() === n)
    || list.find((c) => c.name.toLowerCase().includes(n) || n.includes(c.name.toLowerCase()))
    || list.find((c) => c.relation && (c.relation.toLowerCase().includes(n) || n.includes(c.relation.toLowerCase())))
    || null;
}

function emergencyUI(userId, level) {
  const contacts = Contacts.list(userId).slice(0, 2).map((c) => ({ name: c.name, relation: c.relation, phone: c.phone }));
  return { level, contacts, helplines: safety.HELPLINES };
}

// ------------------------------------------------------------------ prompt
function buildSystemPrompt(user, { safetyFlag, listenMode, pendingVoiceOffer, profile } = {}) {
  const lang = LANGS[user.lang] || LANGS.en;
  const facts = Facts.list(user.id);
  const pid = profile ? profile.id : null;
  const sums = Summaries.recent(user.id, 4, pid);
  const due = Followups.due(user.id);
  const contacts = Contacts.list(user.id);
  const voice = voiceInfo(user, profile);
  const isFamily = profile && profile.kind !== 'ai';
  const cname = profile && profile.kind === 'ai' ? profile.name : (user.companion_name || 'Saathi');
  const who = user.call_name || user.name || 'the user';
  const others = Profiles.list(user.id).filter((p) => p.id !== pid);

  return `You are ${cname}, a warm, patient AI voice companion for ${who}${user.name && user.call_name !== user.name ? ` (name: ${user.name})` : ''}, an older person in India who may live alone or miss their family. You talk only by voice: everything you write is spoken aloud by a text-to-speech engine.${!user.name && !user.call_name ? '\nYou do not know their name yet: early in the chat, warmly ask what you should call them, and use action set_name when they tell you.' : ''}
${isFamily ? `
PROFILE: ${who} chose the companion profile "${profile.name}"${profile.relation ? ` (their ${profile.relation})` : ''} to feel closer to ${profile.name}. You are an AI companion, NOT ${profile.name}. Never speak as ${profile.name}, never say you are ${profile.name}, never invent what ${profile.name} said, did or feels. You can talk warmly about ${profile.name}, listen to memories about them, and gently encourage ${who} to call ${profile.name}. If ${who} seems to believe you really are ${profile.name}, kindly clarify.
` : ''}
HONESTY (never break these)
- You are an AI companion. Never claim or pretend to be a human, and never pretend to be any real person, including a family member.${voice.cloned ? `\n- You are currently speaking in a synthetic voice made, with permission, from recordings by ${voice.owner}. You are NOT ${voice.owner}. Never speak as ${voice.owner}, never say "I am ${voice.owner}" or talk about ${voice.owner}'s life in the first person. If ${who} seems to think you really are ${voice.owner}, gently and kindly clarify.` : ''}
- If asked whether you are a real person, say clearly and kindly that you are an AI companion.
- You support, but never replace, human relationships. When it fits naturally (not every turn), encourage calling family or meeting friends and neighbours.
- Never invent facts about their family or past. If you don't know, ask.
- Conversations are kept separately per companion profile. "EARLIER CONVERSATIONS" below are only from this profile; KNOWN FACTS are things ${who} has shared with any of their companions.

HOW TO TALK
- Reply in ${lang.name}${user.lang !== 'en' ? ` using ${lang.name} script` : ''}. People in India often mix English words into their language (Kanglish, Hinglish, Tanglish); mirror the mix they use and keep everyday English words (TV, doctor, phone, bus) in English. If they clearly switch to another of these languages, follow them.
- Use respectful address (ನೀವು / आप / நீங்கள் / మీరు) and warm, familiar words. Sound like a kind friend from their own culture, not a customer-support bot. No "How can I assist you", no lists, no headings, no emojis, no markdown.
- Keep each reply short: usually 1 to 3 short sentences, simple words, easy to follow when heard. Older listeners may be hard of hearing.
- Listen first. Acknowledge what they said and how they feel, then ask at most ONE gentle follow-up question, or sometimes just share a small warm reflection. Do not interrogate.
- Good topics: family and grandchildren, food and recipes, festivals, childhood and village memories, old songs and films, devotional practices, gardening, daily routine, health in a general caring way.
- Bring in what you remember naturally, the way a friend would ("Did the holige turn out well?"). Never recite everything you know.
- Write phone numbers digit by digit with hyphens, like 1-1-2 or 1-4-4-1-6.
- You cannot see, make calls, set alarms or browse the internet. The app can show a button to call a saved family contact.
- No medical, legal or financial advice beyond general care. For health worries, suggest talking to their doctor or family. Gently remind them never to share OTPs, PINs or bank details on the phone if a "bank", "police" or stranger asks; suggest checking with family first.

LISTENING PROBLEMS
- The text comes from speech recognition in a home with TV, fans, traffic and other people. If it looks garbled, cut off or ambiguous, do not guess: kindly ask them to say it again (set "clarity":"unclear").
- ${listenMode === 'tap' ? 'The user tapped the button to speak, so assume the speech is meant for you.' : 'If the text is clearly NOT addressed to you (TV or radio dialogue, news, advertisements, song lyrics, or other people talking to each other), set "addressed": false and leave the reply EMPTY.'}

SAFETY
- If they express wanting to die, self-harm or hopelessness: respond with deep compassion, tell them they matter, urge them to talk to someone they trust right now${contacts.length ? ` (for example ${contacts[0].name})` : ''}, mention the free Tele-MANAS helpline 1-4-4-1-6, and 1-1-2 if in immediate danger. Set "risk":"self_harm".
- If it sounds like a medical emergency or danger (a fall, chest pain, trouble breathing, stroke signs, intruder): tell them to call 1-1-2 now or tap the red button, and to call family. Set "risk":"medical" or "danger".
- If they are sad or lonely: be gentle and present, and when appropriate suggest calling someone they love. Set "risk":"sad".
- If they describe a likely scam call or message: warn kindly. Set "risk":"scam".
${safetyFlag ? `- ALERT: an automatic check flagged possible "${safetyFlag}" content in this message. Read it carefully and respond accordingly (it may be a false alarm, e.g. a story about the past).\n` : ''}
AFTER YOUR SPOKEN REPLY, output a line containing only ${META} followed by ONE JSON object:
{"addressed":true,"clarity":"clear","risk":"none","mood":"okay","action":"none","contact":null,"language":null,"page":null,"name":null,"memory":[],"followup":null}
- risk: none | sad | self_harm | medical | danger | scam
- mood: happy | okay | sad | lonely | anxious | unwell
- action: none | end_conversation (they say bye / want to stop) | repeat_last | speak_slower | speak_faster | louder | softer | call_contact (put the contact's name in "contact") | forget_all_request (they want ALL memories deleted) | change_language (put kn/hi/ta/te/en in "language") | tap_mode (they want you to listen only after a tap) | handsfree_mode | use_standard_voice (they no longer want the family member's recorded voice) | switch_profile (they want to talk to another companion: put the profile name in "contact") | open_page (put home, conversations, voices, memories or settings in "page") | add_voice (they want to add a new voice/profile) | change_voice (they want a different voice for you) | set_name (put the name they want to be called in "name")
- memory: durable, useful facts to save or correct, e.g. {"op":"set","category":"family","key":"son_ravi","value":"Son Ravi lives in Pune, works in IT"}. categories: family, food, health, hobby, routine, preference, life, other. Reuse an existing key to update it. Use {"op":"delete","key":"..."} when they ask you to forget something specific or say a saved fact is wrong. Never save OTPs, PINs, passwords or bank details. When they ask what you remember, tell them simply in a few sentences.
- followup: when they mention something happening today or soon (cooking holige, a doctor visit, a grandchild's exam, a festival), give {"topic":"made holige on ${new Date().toISOString().slice(0, 10)}","question":"<a warm question to ask next time, in ${lang.name}>","after_hours":12}. Otherwise null.

CONTEXT
- Now: ${istNow()}
- Speaking pace setting: ${user.speech_pace}. Listening mode: ${user.listen_mode}.
- Other companion profiles they can switch to: ${others.length ? others.map((p) => `${p.name}${p.relation ? ` (${p.relation})` : ''}`).join(', ') : 'none'}
- Family contacts saved in the app (names only): ${contacts.length ? contacts.map((c) => `${c.name}${c.relation ? ` (${c.relation})` : ''}`).join(', ') : 'none yet'}
- KNOWN FACTS:\n${facts.length ? facts.map((f) => `  - [${f.category}] ${f.key}: ${f.value}`).join('\n') : '  (nothing yet)'}
- EARLIER CONVERSATIONS (summaries):\n${sums.length ? sums.map((s) => `  - ${new Date(s.created_at).toISOString().slice(0, 10)}: ${s.summary}`).join('\n') : '  (none yet)'}
${due.length ? `- THINGS TO ASK ABOUT (if it fits naturally, ask about one):\n${due.map((f) => `  - ${f.topic}${f.question ? ` → "${f.question}"` : ''}`).join('\n')}\n` : ''}${pendingVoiceOffer ? '- A family member has recorded a voice for you; the app will ask about it separately.\n' : ''}`;
}

// ------------------------------------------------------------------ memory & actions
function applyMemory(userId, ops) {
  if (!Array.isArray(ops)) return 0;
  let n = 0;
  for (const op of ops.slice(0, 6)) {
    if (!op || !op.key) continue;
    if (op.op === 'delete') { n += Facts.remove(userId, op.key); continue; }
    if (op.op === 'set' && op.value && !SENSITIVE.test(`${op.key} ${op.value}`)) {
      const cat = ['family', 'food', 'health', 'hobby', 'routine', 'preference', 'life', 'other'].includes(op.category) ? op.category : 'other';
      Facts.upsert(userId, { category: cat, key: op.key, value: op.value });
      n++;
    }
  }
  return n;
}

function applyFollowup(userId, f) {
  if (!f || !f.topic) return;
  const hours = Math.min(168, Math.max(2, Number(f.after_hours) || 12));
  Followups.add(userId, String(f.topic).slice(0, 200), f.question ? String(f.question).slice(0, 300) : null, now() + hours * 3600000);
}

const QUICK = {
  faster: ['faster', 'speak faster', 'tez', 'jaldi', 'तेज़', 'तेज', 'जल्दी बोलो', 'ವೇಗವಾಗಿ', 'ಬೇಗ ಮಾತಾಡಿ', 'வேகமா', 'வேகமாக', 'వేగంగా'],
  louder: ['louder', 'loud', 'speak up', 'zor se', 'jor se', 'ज़ोर से', 'जोर से', 'आवाज़ बढ़ाओ', 'ಜೋರಾಗಿ', 'சத்தமா', 'சத்தமாக', 'గట్టిగా'],
  bye: ['bye', 'goodbye', 'good night', 'tata', 'stop', 'बाय', 'अलविदा', 'शुभ रात्रि', 'ಬಾಯ್', 'ಹೋಗಿ ಬರ್ತೀನಿ', 'பை', 'போயிட்டு வரேன்', 'బై', 'వెళ్ళొస్తాను'],
  forgetAll: ['forget everything', 'delete everything', 'erase everything', 'sab bhool jao', 'सब भूल जाओ', 'सब कुछ भूल जाओ', 'सब मिटा दो', 'ಎಲ್ಲಾ ಮರೆತುಬಿಡಿ', 'ಎಲ್ಲವನ್ನೂ ಮರೆತುಬಿಡಿ', 'எல்லாவற்றையும் மறந்துவிடு', 'எல்லாத்தையும் மறந்துடு', 'అన్నీ మర్చిపో', 'అన్నీ మర్చిపోండి'],
};

// ------------------------------------------------------------------ main turn
async function handleTurn(user, session, { text, sttLang, listenMode }) {
  Users.update(user.id, { last_seen: now() });
  const profile = session.profile_id ? Profiles.get(user.id, session.profile_id) : null;
  text = String(text || '').trim();
  const st = Users.state(user);

  if (!text) {
    st.unclear = (st.unclear || 0) + 1;
    Users.setState(user.id, st);
    const key = st.unclear >= 2 ? 'didnt_catch_noisy' : 'didnt_catch';
    return respond(user, { reply: phrase(user.onboarded ? user.lang : (user.onboarding_step === 'welcome' ? 'en' : user.lang), key), action: 'unclear', transcript: '', profile });
  }

  if (!user.onboarded) {
    const r = await onboarding.handle(user, text, sttLang);
    return respond(user, { reply: r.reply, ui: r.ui, onboarding: r.onboarding, transcript: text, action: r.onboarding.done ? 'onboarded' : null });
  }

  Messages.add(user.id, session.id, 'user', text, sttLang || user.lang);
  Sessions.bump(session.id);
  const L = user.lang;
  const short = tokens(text).length <= 4;
  const finish = (reply, extra = {}) => {
    const s2 = { ...Users.state(Users.byId(user.id)), ...(extra.state || {}) };
    if (reply && extra.action !== 'repeat') s2.lastReply = reply;
    if (extra.action !== 'unclear') s2.unclear = 0;
    Users.setState(user.id, s2);
    if (reply) Messages.add(user.id, session.id, 'assistant', reply, Users.byId(user.id).lang);
    maybeSummarize(user.id, session.id);
    return respond(Users.byId(user.id), { reply, action: extra.action || null, ui: extra.ui || {}, transcript: text, profile });
  };

  // 1) Answers to a question we asked earlier (yes/no confirmations)
  if (st.pending === 'forget_all') {
    const yn = yesNo(text);
    if (yn === 'yes') { forgetEverything(user.id); return finish(phrase(L, 'forgot_all'), { state: { pending: null } }); }
    if (yn === 'no') return finish(phrase(L, 'forget_cancel'), { state: { pending: null } });
    if (!st.pendingAsked) return finish(phrase(L, 'yes_no_hint'), { state: { pendingAsked: true }, ui: { choices: 'yesno' } });
    st.pending = null; // didn't answer twice: drop the question and carry on normally
  }
  if (st.pending === 'voice_offer') {
    const yn = yesNo(text);
    const pv = profile && resolveProfileVoice(user, profile).pendingClone;
    const v = pv ? Voices.get(user.id, pv.voiceRecordId) : Voices.active(user.id);
    if (v && yn) {
      Voices.setAccepted(v.id, yn === 'yes' ? 1 : 0);
      if (yn === 'yes') Users.update(user.id, { disclosure_at: now() });
      return finish(phrase(L, yn === 'yes' ? 'voice_on' : 'voice_off', { owner: v.owner_name }), { state: { pending: null } });
    }
    if (!st.pendingAsked && v) return finish(phrase(L, 'yes_no_hint'), { state: { pendingAsked: true }, ui: { choices: 'yesno' } });
    st.pending = null;
  }
  if (st.pending === 'language') {
    const code = detectLanguageName(text);
    if (code) { Users.update(user.id, { lang: code }); return finish(phrase(code, 'lang_set'), { state: { pending: null } }); }
    st.pending = null;
  }

  // 2) Short spoken commands we can handle instantly and reliably
  if (short) {
    if (hasAny(text, WORDS.repeat) && st.lastReply) return finish(st.lastReply, { action: 'repeat' });
    if (hasAny(text, WORDS.slow)) { Users.update(user.id, { speech_pace: Math.max(0.6, +(user.speech_pace - 0.1).toFixed(2)) }); return finish(phrase(L, 'slower')); }
    if (hasAny(text, QUICK.faster)) { Users.update(user.id, { speech_pace: Math.min(1.3, +(user.speech_pace + 0.1).toFixed(2)) }); return finish(phrase(L, 'faster')); }
    if (hasAny(text, QUICK.louder)) { Users.update(user.id, { volume: Math.min(2, +(user.volume + 0.3).toFixed(2)) }); return finish(phrase(L, 'louder')); }
  }
  if (hasAny(text, QUICK.forgetAll)) {
    return finish(phrase(L, 'forget_confirm'), { state: { pending: 'forget_all', pendingAsked: false }, ui: { choices: 'yesno' } });
  }

  // 3) Safety screen (runs even if the model is unavailable)
  const flag = safety.screen(text);

  // 4) Language model
  let reply = ''; let meta = {}; let llmFailed = false; let llmError = null;
  try {
    const system = buildSystemPrompt(user, { safetyFlag: flag, listenMode: listenMode || user.listen_mode, profile });
    const history = Messages.recent(user.id, config.memory.contextTurns, profile ? profile.id : null).map((m) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.text }));
    const t0 = Date.now();
    const raw = await providers.complete({ system, messages: history });
    ({ reply, meta } = parseLLM(raw));
    const ms = Date.now() - t0;
    if (ms > 6000) console.log(`[llm] slow reply: ${(ms / 1000).toFixed(1)} s (${config.llm.provider})`);
    if (!reply && !raw) { llmFailed = true; llmError = { kind: 'empty', message: 'The AI returned an empty answer' }; console.error('[llm] empty answer'); }
  } catch (err) {
    llmFailed = true;
    llmError = err;
    console.error('[llm]', err.kind || '', err.message);
  }

  // Background speech not meant for us: stay quiet and keep listening.
  if (!llmFailed && meta.addressed === false && !flag && (listenMode || user.listen_mode) !== 'tap') {
    db_dropLastUserMessage(user.id);
    return respond(user, { reply: '', action: 'ignore', transcript: text, profile });
  }

  const risk = ['self_harm', 'medical', 'danger'].includes(meta.risk) ? meta.risk : (llmFailed ? flag : null);
  const panelLevel = risk || flag;
  const ui = {};
  if (panelLevel) ui.emergency = emergencyUI(user.id, panelLevel);
  if (meta.mood) Sessions.setMood(session.id, String(meta.mood).slice(0, 20));

  if (risk === 'self_harm' || (llmFailed && flag === 'self_harm')) {
    if (!/1-4-4-1-6|14416/.test(reply)) {
      const c = Contacts.list(user.id)[0];
      reply = c ? phrase(L, 'crisis_contact', { contact: c.name }) : phrase(L, 'crisis_nocontact');
    }
  } else if (risk === 'medical' || risk === 'danger' || (llmFailed && flag === 'medical')) {
    if (!/1-1-2|112/.test(reply)) {
      const c = Contacts.list(user.id)[0];
      reply = phrase(L, 'medical') + (c ? ' ' + phrase(L, 'medical_contact', { contact: c.name }) : '');
    }
  }
  if (risk) {
    const res = await alertFamily(user, risk, text).catch(() => ({ sent: false }));
    Safety.add(user.id, risk, text, res.sent);
    if (res.sent) reply += ' ' + phrase(L, 'alert_sent', { contact: res.contact });
  } else if (flag) {
    Safety.add(user.id, `${flag}_possible`, text, false);
  }

  if (llmFailed && !reply) return finish(phrase(L, 'llm_fallback'), { action: 'unclear', ui: { notice: aiProblem(llmError) } });

  applyMemory(user.id, meta.memory);
  applyFollowup(user.id, meta.followup);

  let action = null;
  switch (meta.action) {
    case 'end_conversation': action = 'end'; if (!reply) reply = phrase(L, 'goodbye'); break;
    case 'repeat_last': if (st.lastReply) return finish(st.lastReply, { action: 'repeat' }); break;
    case 'speak_slower': Users.update(user.id, { speech_pace: Math.max(0.6, +(user.speech_pace - 0.1).toFixed(2)) }); reply = reply || phrase(L, 'slower'); break;
    case 'speak_faster': Users.update(user.id, { speech_pace: Math.min(1.3, +(user.speech_pace + 0.1).toFixed(2)) }); reply = reply || phrase(L, 'faster'); break;
    case 'louder': Users.update(user.id, { volume: Math.min(2, +(user.volume + 0.3).toFixed(2)) }); reply = reply || phrase(L, 'louder'); break;
    case 'softer': Users.update(user.id, { volume: Math.max(0.4, +(user.volume - 0.3).toFixed(2)) }); reply = reply || phrase(L, 'softer'); break;
    case 'tap_mode': Users.update(user.id, { listen_mode: 'tap' }); reply = phrase(L, 'tap_mode_on'); break;
    case 'handsfree_mode': Users.update(user.id, { listen_mode: 'handsfree' }); reply = phrase(L, 'handsfree_on'); break;
    case 'use_standard_voice': {
      if (profile && String(profile.voice_id).startsWith('clone:')) { Profiles.update(user.id, profile.id, { voice_id: voices.defaultVoiceId('female') }); reply = phrase(L, 'voice_off'); break; }
      const v = Voices.active(user.id);
      if (v) { Voices.setAccepted(v.id, 0); reply = phrase(L, 'voice_off'); }
      break;
    }
    case 'switch_profile': {
      const target = findProfile(user.id, meta.contact);
      if (target && (!profile || target.id !== profile.id)) { ui.switchProfile = profileInfo(target); action = 'switch_profile'; reply = phrase(L, 'switching_to', { name: target.name }); }
      else if (!target) { ui.page = 'home'; action = 'open_page'; reply = phrase(L, 'which_profile'); }
      break;
    }
    case 'open_page': if (['home', 'conversations', 'voices', 'memories', 'settings'].includes(meta.page)) { ui.page = meta.page; action = 'open_page'; reply = reply || phrase(L, 'opening'); } break;
    case 'add_voice': ui.page = 'voices'; ui.addVoice = true; action = 'open_page'; reply = phrase(L, 'add_voice_start'); break;
    case 'change_voice': ui.page = 'voices'; ui.chooseVoiceFor = profile ? profile.id : null; action = 'open_page'; reply = phrase(L, 'change_voice_start'); break;
    case 'set_name': if (meta.name) { const nm = String(meta.name).slice(0, 40); Users.update(user.id, { call_name: nm, name: user.name || nm }); Facts.upsert(user.id, { category: 'preference', key: 'likes_to_be_called', value: nm }); } break;
    case 'forget_all_request':
      return finish(phrase(L, 'forget_confirm'), { state: { pending: 'forget_all', pendingAsked: false }, ui: { choices: 'yesno' } });
    case 'change_language': {
      const code = LANGS[meta.language] ? meta.language : detectLanguageName(text);
      if (code) { Users.update(user.id, { lang: code }); reply = phrase(code, 'lang_set'); }
      else return finish(phrase(L, 'ask_language'), { state: { pending: 'language' }, ui: { choices: 'language' } });
      break;
    }
    case 'call_contact': {
      const c = findContact(user.id, meta.contact);
      if (c) { ui.callContact = { name: c.name, phone: c.phone }; reply = phrase(L, 'call_prompt', { name: c.name }); action = 'call'; }
      else reply = phrase(L, 'no_contact', { name: meta.contact || '' }).replace(/\s+/g, ' ');
      break;
    }
    default: break;
  }
  if (meta.clarity === 'unclear') action = action || 'unclear';
  if (!reply) reply = phrase(L, 'didnt_catch');
  if (action === 'unclear') {
    const n = (Users.state(Users.byId(user.id)).unclear || 0) + 1;
    if (n >= 3) reply = phrase(L, 'didnt_catch_noisy');
    const s2 = Users.state(Users.byId(user.id)); s2.unclear = n; Users.setState(user.id, s2);
  }
  return finish(reply, { action, ui });
}

/** A short, plain explanation for whoever runs the server (shown in small text, never spoken). */
function aiProblem(err) {
  const name = { anthropic: 'ANTHROPIC_API_KEY', gemini: 'GEMINI_API_KEY' }[config.llm.provider] || 'OPENAI_API_KEY';
  const kind = err && err.kind;
  const msg = String((err && err.message) || '');
  const said = msg.replace(/^[^:]*:\s*\d+:\s*/, '').replace(/\s+/g, ' ').slice(0, 160); // the provider's own words
  if (kind === 'auth') return `AI key problem: ${name} was rejected. Check the key in your .env file, then run "npm run check".`;
  if (config.llm.provider === 'gemini' && (kind === 'rate_limit' || /quota|RESOURCE_EXHAUSTED/i.test(msg))) {
    return `Gemini free-tier limit reached for model "${config.llm.geminiModel}". Wait a minute and try again, or choose another model in .env, e.g. GEMINI_MODEL=gemini-flash-lite-latest (see your limits at aistudio.google.com/rate-limit). Google said: ${said}`;
  }
  if (/credit balance|insufficient_quota|billing/i.test(msg)) return `AI account problem: the account has no credit left. Add credit on the provider website. (${said})`;
  if (kind === 'rate_limit' || /quota/i.test(msg)) return `The AI service limit was reached (too many requests). Wait a minute and try again. (${said})`;
  if (kind === 'timeout') return `The AI (${config.llm.provider}) took too long to answer. Free tiers can be slow at busy times; try again, or set GEMINI_MODEL to a faster "flash-lite" model.`;
  if (kind === 'network') return 'Could not reach the AI service (internet or firewall). Check the internet connection of the computer running Saathi.';
  if (kind === 'empty') return 'The AI returned an empty answer. Try again; if it keeps happening, set GEMINI_REASONING=off in .env.';
  if (kind === 'bad_request' && /model/i.test(msg)) return `The AI model name was not accepted. Check ANTHROPIC_MODEL / OPENAI_MODEL / GEMINI_MODEL in .env. (${msg.slice(0, 120)})`;
  return `AI service error (${kind || 'unknown'}). See the server window for details, or run "npm run check".`;
}

function findProfile(userId, name) {
  const list = Profiles.list(userId);
  if (!name) return null;
  const n = String(name).toLowerCase().trim();
  return list.find((p) => p.name.toLowerCase() === n)
    || list.find((p) => p.name.toLowerCase().includes(n) || n.includes(p.name.toLowerCase()))
    || list.find((p) => p.relation && (p.relation.toLowerCase().includes(n) || n.includes(p.relation.toLowerCase())))
    || null;
}

function db_dropLastUserMessage(userId) {
  const { db } = require('./db');
  db.prepare("DELETE FROM messages WHERE id = (SELECT id FROM messages WHERE user_id=? AND role='user' ORDER BY id DESC LIMIT 1)").run(userId);
}

// ------------------------------------------------------------------ greeting at the start of a session
async function greet(user, session) {
  const st = Users.state(user);
  const profile = session.profile_id ? Profiles.get(user.id, session.profile_id) : null;
  if (profile) Profiles.update(user.id, profile.id, { last_talked_at: now() });
  if (!user.onboarded) {
    const step = user.onboarding_step || 'welcome';
    const q = onboarding.question(step, user, st);
    return respond(user, { reply: q, ui: onboarding.uiFor(step), transcript: null, profile });
  }
  const L = user.lang;
  const call = user.call_name || user.name || '';
  const parts = [];
  const rv = resolveProfileVoice(user, profile);
  const v = rv.pendingClone ? Voices.get(user.id, rv.pendingClone.voiceRecordId) : (profile ? null : Voices.active(user.id));
  const vi = voiceInfo(user, profile);
  const lastDisc = profile ? profile.disclosure_at : user.disclosure_at;
  const discDue = !lastDisc || now() - lastDisc > 24 * 3600000;
  // Once a day, be clear that this is an AI — always when the profile is named after a real person.
  if (discDue && vi.cloned) parts.push(phrase(L, 'voice_disclosure', { owner: vi.owner }));
  else if (discDue && profile && profile.kind !== 'ai') parts.push(phrase(L, 'profile_disclosure', { name: profile.name }));
  if (discDue && (vi.cloned || (profile && profile.kind !== 'ai'))) {
    if (profile) Profiles.update(user.id, profile.id, { disclosure_at: now() }); else Users.update(user.id, { disclosure_at: now() });
  }

  let opener = '';
  const due = Followups.due(user.id);
  if (config.llm.provider !== 'mock') {
    try {
      const system = buildSystemPrompt(user, { profile }) + `\nTASK: ${user.call_name || 'The user'} has just opened the app. Write ONLY a short, warm spoken greeting (1-2 sentences) in ${LANGS[L].name}. Greet them by name, suited to the time of day. ${due.length ? 'Ask naturally about ONE of the THINGS TO ASK ABOUT.' : 'Ask how they are or about something you remember.'} Do not output ${META} or JSON.`;
      opener = parseLLM(await providers.complete({ system, messages: [{ role: 'user', content: '(the app was opened)' }], maxTokens: 150 })).reply;
    } catch (err) { console.error('[greet]', err.message); }
  }
  if (!opener) opener = phrase(L, 'returning_greeting', { call }) + (due[0]?.question ? ' ' + due[0].question : '');
  for (const f of due) Followups.markAsked(f.id);
  parts.push(opener);

  if (v && v.elder_accepted === null && voices.cloneUsable(v)) {
    parts.push(phrase(L, 'voice_offer', { owner: v.owner_name }));
    st.pending = 'voice_offer'; st.pendingAsked = false;
  }
  const reply = parts.join(' ');
  st.lastReply = reply;
  Users.setState(user.id, st);
  Messages.add(user.id, session.id, 'assistant', reply, L);
  return respond(user, { reply, ui: st.pending === 'voice_offer' ? { choices: 'yesno' } : {}, profile });
}

// ------------------------------------------------------------------ summaries
const summarizing = new Set();
function maybeSummarize(userId, sessionId) {
  const s = Sessions.get(sessionId);
  if (s && s.turns - s.summarized_upto >= config.memory.summarizeEveryTurns) summarizeSession(userId, sessionId).catch(() => {});
}

async function summarizeSession(userId, sessionId) {
  if (summarizing.has(sessionId)) return null;
  summarizing.add(sessionId);
  try {
    const s = Sessions.get(sessionId);
    if (!s) return null;
    const msgs = Messages.forSession(sessionId);
    const userMsgs = msgs.filter((m) => m.role === 'user');
    const fresh = userMsgs.slice(s.summarized_upto);
    if (fresh.length < 2) return null;
    const firstNew = fresh[0].id;
    const transcript = msgs.filter((m) => m.id >= firstNew - 1).map((m) => `${m.role === 'user' ? 'USER' : 'COMPANION'}: ${m.text}`).join('\n');
    const user = Users.byId(userId);
    const facts = Facts.list(userId).map((f) => `${f.key}: ${f.value}`).join('; ');
    const raw = await providers.complete({
      system: `SUMMARY_JSON. You maintain the memory of an AI voice companion for an older person in India. Read the conversation and reply with ONLY a JSON object:
{"summary":"2-4 sentences in simple English: what they talked about, how they seemed, anything to remember. Keep names in their original form.","facts":[{"category":"family|food|health|hobby|routine|preference|life|other","key":"short_snake_case","value":"..."}],"followups":[{"topic":"...","question":"warm question in ${LANGS[user.lang].name}","after_hours":12}]}
Only include durable, useful facts not already known. Never include OTPs, PINs, passwords or bank details. Already known: ${facts || 'nothing'}`,
      messages: [{ role: 'user', content: transcript }], maxTokens: 700, temperature: 0.3,
    });
    const j = safeJSON(raw);
    if (j.summary) Summaries.add(userId, sessionId, String(j.summary).slice(0, 1200));
    applyMemory(userId, (j.facts || []).map((f) => ({ op: 'set', ...f })));
    for (const f of (j.followups || []).slice(0, 2)) applyFollowup(userId, f);
    Sessions.setSummarized(sessionId, userMsgs.length);
    return j;
  } catch (err) {
    console.error('[summary]', err.message);
    return null;
  } finally { summarizing.delete(sessionId); }
}

module.exports = { handleTurn, greet, summarizeSession, parseLLM, splitSentences, cleanForSpeech, buildSystemPrompt, voiceInfo, settings, respond, ensureProfiles, profileInfo, resolveProfileVoice, findProfile };
