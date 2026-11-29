'use strict';
// Preload for browser tests: answers api.openai.com custom-voice + speech calls offline.
// Usage: node -r ./test/fake-voice-services.js server/index.js
const realFetch = global.fetch;
function tone(sec = 0.6, rate = 22050) {
  const n = Math.round(sec * rate); const b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(8000 * Math.sin(2 * Math.PI * 220 * i / rate)), 44 + i * 2);
  return b;
}
global.__fakeVoiceLog = [];
global.fetch = async (url, opts = {}) => {
  const u = String(url);
  if (!u.includes('api.openai.com')) return realFetch(url, opts);
  global.__fakeVoiceLog.push(u);
  const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json' } });
  if (u.endsWith('/audio/consent_phrases')) return json({ data: [{ language: 'en', text: 'I give my consent for my voice to be used to create a custom voice.' }, { language: 'hi', text: 'मैं अपनी आवाज़ से कस्टम आवाज़ बनाने की सहमति देता हूँ।' }] });
  if (u.endsWith('/audio/voice_consents')) return json({ id: 'cons_test1', object: 'audio.voice_consent' });
  if (u.endsWith('/audio/voices')) { await new Promise((r) => setTimeout(r, 1500)); return json({ id: 'voice_test1', object: 'audio.voice', type: 'audio_sample' }); }
  if (u.endsWith('/audio/speech')) {
    const body = JSON.parse(opts.body); (global.__speech = global.__speech || []).push(body.voice);
    console.log('[fake speech] voice=' + JSON.stringify(body.voice));
    return new Response(tone(), { status: 200, headers: { 'content-type': 'audio/mpeg' } });
  }
  if ((opts.method || '') === 'DELETE') return json({});
  return json({ error: { message: 'not faked: ' + u } }, 404);
};
