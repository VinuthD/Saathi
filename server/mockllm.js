'use strict';
// Offline stand-in for a real language model. It exists so the whole voice pipeline, memory,
// safety and onboarding can be tested without API keys. It is NOT a real conversational AI:
// the app shows a "demo mode" banner whenever it is active.
const safety = require('./safety');

function meta(o) {
  return '\n<<<META>>>\n' + JSON.stringify({ addressed: true, clarity: 'clear', risk: 'none', mood: 'okay', action: 'none', contact: null, language: null, memory: [], followup: null, ...o });
}

async function complete({ system, messages }) {
  const last = [...messages].reverse().find((m) => m.role === 'user')?.content || '';
  const t = last.toLowerCase();

  if (system.startsWith('SUMMARY_JSON')) {
    const users = (messages[0]?.content || '').split('\n').filter((l) => l.startsWith('USER:')).map((l) => l.slice(5).trim());
    return JSON.stringify({ summary: `They talked about: ${users.slice(0, 4).join(' / ').slice(0, 300)}`, facts: [], followups: [] });
  }
  if (system.includes('TASK:') && system.includes('just opened the app')) return 'Hello again! How are you today?';

  const risk = safety.screen(last);
  if (risk === 'self_harm') return "I'm so sorry you're feeling this way. You matter to me. Please call someone you trust now, or the free Tele-MANAS helpline at 1-4-4-1-6, and 1-1-2 if you are in danger." + meta({ risk: 'self_harm', mood: 'sad' });
  if (risk === 'medical') return 'That sounds serious. Please call 1-1-2 right now, or tap the red button.' + meta({ risk: 'medical', mood: 'unwell' });

  if (/breaking news|advertisement|^\[tv\]/.test(t)) return meta({ addressed: false });
  if (/what do you remember|what do you know about me/.test(t)) {
    const facts = (system.split('KNOWN FACTS:')[1] || '').split('- EARLIER')[0].split('\n').map((l) => l.replace(/^\s*-\s*\[[a-z]+\]\s*/, '').trim()).filter((l) => l && !l.startsWith('('));
    return (facts.length ? `I remember a few things: ${facts.slice(0, 4).map((f) => f.split(': ').slice(1).join(': ')).join('; ')}.` : "I don't remember anything about you yet.") + meta({});
  }
  if (/forget (that|about) (my )?(\w+)/.test(t)) {
    const key = t.match(/forget (?:that|about) (?:my )?(\w+)/)[1];
    return "Okay, I've forgotten that." + meta({ memory: [{ op: 'delete', key: `son_${key}` }] });
  }
  let m = t.match(/my (son|daughter|grandson|granddaughter|brother|sister) (\w+)(?: lives in (\w+))?/);
  if (m) {
    const name = m[2][0].toUpperCase() + m[2].slice(1);
    return `How lovely. Tell me more about ${name}?` + meta({ memory: [{ op: 'set', category: 'family', key: `${m[1]}_${m[2]}`, value: `${m[1]} ${name}${m[3] ? ` lives in ${m[3][0].toUpperCase() + m[3].slice(1)}` : ''}` }] });
  }
  if (/holige|made .* today|cooked .* today/.test(t)) {
    return 'Oh, that sounds delicious! Who taught you to make it?' + meta({ mood: 'happy', memory: [{ op: 'set', category: 'food', key: 'cooks_holige', value: 'Makes holige' }], followup: { topic: 'made holige today', question: 'How did the holige turn out? Did everyone enjoy it?', after_hours: 0 } });
  }
  m = t.match(/(?:call|phone|ring) (?:my )?(\w+)/);
  if (m) return 'Okay.' + meta({ action: 'call_contact', contact: m[1] });
  if (/^(bye|good ?night|goodbye)/.test(t)) return 'It was lovely talking with you. Take care!' + meta({ action: 'end_conversation' });
  if (/are you (a )?(real|human|person)|are you ravi|is this ravi/.test(t)) return "I'm your AI companion, not a real person — but I'm always happy to talk with you." + meta({});
  if (/lonely|alone|miss (my|them)/.test(t)) return "I'm sorry you're feeling lonely. I'm here with you. Would you like to call someone you love today?" + meta({ risk: 'sad', mood: 'lonely' });
  if (/otp|bank called|share my pin/.test(t)) return 'Please never share an OTP or PIN with anyone on the phone, even if they say they are from the bank. Shall we check with your family first?' + meta({ risk: 'scam' });
  if (t.split(/\s+/).length <= 1 && /^(uh|um|hmm|ah)$/.test(t)) return 'Sorry, could you say that again?' + meta({ clarity: 'unclear' });
  return '[Demo mode] That sounds nice. Tell me a little more?' + meta({});
}

module.exports = { complete };
