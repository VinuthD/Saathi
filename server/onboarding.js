'use strict';
// Spoken, one-question-at-a-time setup. Every step understands "repeat", "skip" and
// "go back / change" in all five languages, and the big on-screen choice buttons send
// the same words, so nobody ever has to type.
const i18n = require('../public/i18n');
const { Users, Facts } = require('./db');
const providers = require('./providers');
const config = require('./config');

const { phrase, hasAny, WORDS, detectLanguageName, scriptLang, yesNo, tokens } = i18n;

const ORDER = ['welcome', 'language', 'language_confirm', 'name', 'name_confirm', 'call_name', 'voice', 'companion_name', 'pace'];
const PREV = { language: 'welcome', language_confirm: 'language', name: 'language', name_confirm: 'name', call_name: 'name', voice: 'call_name', companion_name: 'voice', pace: 'companion_name' };

function question(step, user, st) {
  const L = user.lang;
  switch (step) {
    case 'welcome': return phrase('en', 'welcome');
    case 'language': return phrase(L === 'en' ? 'en' : L, 'ask_language');
    case 'language_confirm': return phrase(st.candidateLang || 'en', 'lang_detected_confirm');
    case 'name': return phrase(L, 'ask_name');
    case 'name_confirm': return phrase(L, 'confirm_name', { name: st.candidateName });
    case 'call_name': return phrase(L, 'ask_call_name', { name: user.name || '' }).replace(/\s+,/g, ',');
    case 'voice': return phrase(L, 'ask_voice');
    case 'companion_name': return phrase(L, 'ask_companion_name');
    case 'pace': return phrase(L, 'ask_pace');
    default: return '';
  }
}

function uiFor(step) {
  if (step === 'welcome' || step === 'language') return { choices: 'language' };
  if (step === 'name_confirm' || step === 'language_confirm') return { choices: 'yesno' };
  if (step === 'voice') return { choices: 'gender' };
  if (step === 'pace') return { choices: 'pace' };
  return {};
}

const NAME_NOISE = [
  'my name is', "my name's", 'i am', "i'm", 'it is', "it's", 'this is', 'call me', 'you can call me', 'please', 'just', 'name', 'is',
  'मेरा नाम', 'नाम', 'है', 'मुझे', 'कहिए', 'कहो', 'बुलाओ', 'बुलाइए', 'बुलाना', 'जी', 'mera naam', 'naam', 'hai', 'mujhe', 'bulao', 'kaho',
  'ನನ್ನ ಹೆಸರು', 'ಹೆಸರು', 'ನನ್ನನ್ನು', 'ನನ್ನ', 'ಕರೆಯಿರಿ', 'ಕರೀರಿ', 'ಅಂತ', 'ಎಂದು', 'ಅನ್ನಿ', 'nanna hesaru', 'hesaru',
  'என் பெயர்', 'என் பேர்', 'பெயர்', 'பேர்', 'என்னை', 'என்று', 'கூப்பிடுங்கள்', 'அழையுங்கள்', 'கூப்பிடுங்க', 'en peyar',
  'నా పేరు', 'పేరు', 'నన్ను', 'అని', 'పిలవండి', 'పిలువు', 'na peru', 'peru',
];

function heuristicName(text) {
  let t = ' ' + tokens(text).join(' ') + ' ';
  for (const n of NAME_NOISE.sort((a, b) => b.length - a.length)) t = t.split(' ' + tokens(n).join(' ') + ' ').join(' ');
  const words = t.trim().split(/\s+/).filter(Boolean).slice(0, 3);
  if (!words.length) return null;
  return words.map((w) => (/^[a-z]/.test(w) ? w[0].toUpperCase() + w.slice(1) : w)).join(' ');
}

async function extractName(text, what) {
  if (config.llm.provider !== 'mock') {
    try {
      const out = await providers.complete({
        system: 'You extract names from short spoken answers transcribed by speech recognition in India (Kannada, Hindi, Tamil, Telugu, English, often mixed). Reply with ONLY the name, exactly as spoken and in the same script, including any honorific the person explicitly wants (e.g. "Lakshmi Amma", "Raghu Sir"). If there is no clear name, reply NONE.',
        messages: [{ role: 'user', content: `Question asked: ${what}\nAnswer heard: "${text}"` }],
        maxTokens: 30, temperature: 0,
      });
      const name = out.replace(/["'.]/g, '').trim();
      if (name && name.toUpperCase() !== 'NONE' && name.length <= 40) return name;
      return null;
    } catch { /* fall back to the heuristic */ }
  }
  return heuristicName(text);
}

const NO_PREFERENCE = ['any', 'anything', 'you decide', 'whatever', 'no preference', 'saathi', 'sathi', 'koi bhi', 'कोई भी', 'साथी', 'ಯಾವುದಾದರೂ', 'ಸಾಥಿ', 'ஏதாவது', 'சாத்தி', 'ఏదైనా', 'సాథీ'];
const FASTER = ['faster', 'fast', 'quick', 'tez', 'jaldi', 'तेज़', 'तेज', 'जल्दी', 'ವೇಗ', 'ವೇಗವಾಗಿ', 'வேகமா', 'வேகமாக', 'వేగంగా', 'speed up'];

async function handle(user, text, sttLang) {
  const st = Users.state(user);
  const step = user.onboarding_step || 'welcome';
  const L = user.lang;
  const short = tokens(text).length <= 4;
  const out = (reply, nextStep, extra = {}) => {
    if (nextStep && nextStep !== 'done') Users.update(user.id, { onboarding_step: nextStep });
    Users.setState(user.id, { ...st, ...(extra.state || {}) });
    const fresh = Users.byId(user.id);
    return { reply, lang: fresh.lang, onboarding: { step: fresh.onboarded ? 'done' : fresh.onboarding_step, done: !!fresh.onboarded }, ui: uiFor(fresh.onboarding_step) };
  };

  if (!text || !text.trim()) return out(phrase(step === 'welcome' ? 'en' : L, 'didnt_catch'), step);

  // Universal commands (only for short utterances, so "ಮತ್ತೆ" meaning "and then" isn't mistaken for "repeat").
  if (short && hasAny(text, WORDS.repeat) && step !== 'welcome') return out(question(step, user, st), step);
  if (short && hasAny(text, WORDS.back) && PREV[step] && !detectLanguageName(text)) {
    const prev = PREV[step] === 'welcome' ? 'language' : PREV[step];
    return out(question(prev, Users.byId(user.id), st), prev);
  }
  const wantsSkip = short && hasAny(text, WORDS.skip);

  switch (step) {
    case 'welcome': {
      const named = detectLanguageName(text);
      if (named) return setLang(named);
      const guess = (sttLang && sttLang !== 'en' ? sttLang : null) || (scriptLang(text) !== 'en' ? scriptLang(text) : null);
      if (guess) {
        return out(phrase(guess, 'ack_feeling') + ' ' + phrase(guess, 'lang_detected_confirm'), 'language_confirm', { state: { candidateLang: guess } });
      }
      return out(phrase('en', 'ack_feeling') + ' ' + phrase('en', 'ask_language'), 'language');
    }
    case 'language': {
      const named = detectLanguageName(text);
      if (named) return setLang(named);
      if (wantsSkip) return setLang(user.lang || 'en');
      const guess = (sttLang && sttLang !== 'en' ? sttLang : null) || (scriptLang(text) !== 'en' ? scriptLang(text) : null);
      if (guess) return out(phrase(guess, 'lang_detected_confirm'), 'language_confirm', { state: { candidateLang: guess } });
      return out(phrase('en', 'didnt_catch') + ' ' + phrase('en', 'ask_language'), 'language');
    }
    case 'language_confirm': {
      const named = detectLanguageName(text);
      if (named) return setLang(named);
      const yn = yesNo(text);
      if (yn === 'yes' || wantsSkip) return setLang(st.candidateLang || 'en');
      if (yn === 'no') return out(phrase('en', 'ask_language'), 'language');
      return out(phrase(st.candidateLang || 'en', 'yes_no_hint'), 'language_confirm');
    }
    case 'name': {
      if (wantsSkip) return out(phrase(L, 'skipped') + ' ' + phrase(L, 'ask_voice'), 'voice');
      const name = await extractName(text, 'What is your name?');
      if (!name) return out(phrase(L, 'didnt_catch') + ' ' + phrase(L, 'ask_name'), 'name');
      return out(phrase(L, 'confirm_name', { name }), 'name_confirm', { state: { candidateName: name } });
    }
    case 'name_confirm': {
      const yn = yesNo(text);
      if (yn === 'yes') {
        Users.update(user.id, { name: st.candidateName, call_name: st.candidateName });
        Facts.upsert(user.id, { category: 'life', key: 'name', value: st.candidateName, source: 'onboarding' });
        return out(phrase(L, 'ask_call_name', { name: st.candidateName }), 'call_name');
      }
      if (yn === 'no' && tokens(text).length >= 3) { // "No, it's Lakshmi"
        const name = await extractName(text, 'What is your name? (they are correcting a misheard name)');
        if (name) return out(phrase(L, 'confirm_name', { name }), 'name_confirm', { state: { candidateName: name } });
      }
      if (yn === 'no') return out(phrase(L, 'ask_name'), 'name');
      if (wantsSkip) return out(phrase(L, 'skipped') + ' ' + phrase(L, 'ask_voice'), 'voice');
      return out(phrase(L, 'yes_no_hint') + ' ' + phrase(L, 'confirm_name', { name: st.candidateName }), 'name_confirm');
    }
    case 'call_name': {
      if (!wantsSkip && !(yesNo(text) === 'yes' && short)) {
        const call = await extractName(text, 'What would you like me to call you?');
        if (call) {
          Users.update(user.id, { call_name: call });
          Facts.upsert(user.id, { category: 'preference', key: 'likes_to_be_called', value: call, source: 'onboarding' });
        }
      }
      return out(phrase(L, 'ask_voice'), 'voice');
    }
    case 'voice': {
      // check female first: "woman" contains "man" in some romanisations
      const gender = hasAny(text, WORDS.female) ? 'female' : hasAny(text, WORDS.male) ? 'male' : null;
      if (!gender && !wantsSkip) return out(phrase(L, 'didnt_catch') + ' ' + phrase(L, 'ask_voice'), 'voice');
      Users.update(user.id, { voice_gender: gender || 'female' });
      return out(phrase(L, 'ask_companion_name'), 'companion_name');
    }
    case 'companion_name': {
      let cname = 'Saathi';
      if (!wantsSkip && !hasAny(text, NO_PREFERENCE)) cname = (await extractName(text, 'What would you like to call me (the AI companion)?')) || 'Saathi';
      Users.update(user.id, { companion_name: cname });
      return out(phrase(L, 'ask_pace'), 'pace');
    }
    case 'pace': {
      let pace = user.speech_pace;
      if (hasAny(text, WORDS.slow)) pace = 0.75;
      else if (hasAny(text, FASTER)) pace = 1.0;
      else if (!wantsSkip && !yesNo(text)) return out(phrase(L, 'didnt_catch') + ' ' + phrase(L, 'ask_pace'), 'pace');
      Users.update(user.id, { speech_pace: pace, onboarded: 1, onboarding_step: 'done' });
      const fresh = Users.byId(user.id);
      Facts.upsert(user.id, { category: 'preference', key: 'preferred_language', value: i18n.LANGS[fresh.lang].name, source: 'onboarding' });
      return out(phrase(L, 'done', { call: fresh.call_name || fresh.name || '' }).replace(/\s+([,.।])/g, '$1'), 'done');
    }
    default:
      return out(question('language', user, st), 'language');
  }

  function setLang(code) {
    Users.update(user.id, { lang: code });
    return out(phrase(code, 'lang_set') + ' ' + phrase(code, 'ask_name'), 'name');
  }
}

module.exports = { handle, question, uiFor, ORDER, heuristicName, extractNameFrom: extractName };
