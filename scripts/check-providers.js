#!/usr/bin/env node
'use strict';
// Verifies your API keys with tiny real requests:  npm run check
const config = require('../server/config');
const providers = require('../server/providers');
const voices = require('../server/voices');

(async () => {
  const c = providers.capabilities();
  console.log('Configured providers:', c, '\n');
  // Which keys were read, from where, and do they look right? (only first/last 4 characters are shown)
  const ef = config.envFile;
  console.log(ef.found ? `.env file: ${ef.path}` : `.env file: NOT FOUND at ${ef.path}`);
  const LOOK = {
    OPENAI_API_KEY: (v) => (!v.startsWith('sk-') ? 'should start with "sk-"' : null),
    ELEVENLABS_API_KEY: (v) => (!v.startsWith('sk_') ? 'should start with "sk_" — you may have copied the key ID instead of the key (the sk_ value is only shown once, when the key is created)' : null),
    ANTHROPIC_API_KEY: (v) => (!v.startsWith('sk-ant-') ? 'should start with "sk-ant-"' : null),
    GEMINI_API_KEY: () => null, SARVAM_API_KEY: () => null,
  };
  for (const [name, look] of Object.entries(LOOK)) {
    const v = process.env[name];
    if (!v) continue;
    const problems = [];
    if (/[^A-Za-z0-9_\-.]/.test(v)) problems.push(`contains a character keys never have (${[...new Set(v.replace(/[A-Za-z0-9_\-.]/g, ''))].map((c) => JSON.stringify(c)).join(' ')}) — delete it`);
    const p2 = look(v); if (p2) problems.push(p2);
    console.log(`  ${name}: from ${ef.source[name] || 'Windows environment'} · starts "${v.slice(0, 4)}" ends "${v.slice(-4)}" · ${v.length} chars${problems.length ? '\n    ⚠ ' + problems.join('\n    ⚠ ') : ' ✓'}`);
  }
  for (const k of ef.overridden) console.log(`  ⚠ ${k} is ALSO set in Windows with a different value. The .env value is used. To remove the Windows one: [Environment]::SetEnvironmentVariable('${k}', $null, 'User')`);
  console.log('');
  for (const k of config.ignoredKeys) console.log(`⚠ ${k} looks like example text ("paste-your-…"), so it is ignored. Paste the real key or delete the line.\n`);
  let failures = 0;
  const step = async (name, fn) => {
    process.stdout.write(`• ${name} … `);
    try { console.log('OK', (await fn()) || ''); } catch (e) { failures++; console.log(`FAILED (${e.kind || 'error'}): ${e.message}`); }
  };

  if (c.llm === 'mock') console.log('• Language model: DEMO MODE (no ANTHROPIC_API_KEY / OPENAI_API_KEY). Conversations will be canned.');
  else await step(`Language model (${c.llm})`, async () => {
    const t = await providers.complete({ system: 'Reply in Kannada, one short sentence.', messages: [{ role: 'user', content: 'Say good morning to an elderly lady.' }], maxTokens: 60 });
    return `→ "${t.slice(0, 80)}"${c.llm === 'openai' ? `  (model: ${providers.openaiCurrentModel()})` : ''}`;
  });

  let sample = null;
  if (c.tts === 'browser') console.log('• Text-to-speech: phone/browser voices (no SARVAM_API_KEY / ElevenLabs voice ids).');
  else await step(`Text-to-speech (${c.tts})`, async () => {
    const voice = voices.resolve(null, voices.defaultVoiceId('female'));
    if (voice.provider === 'browser') return 'phone voices';
    const out = await providers.synthesize({ text: 'ನಮಸ್ಕಾರ! ಇವತ್ತು ಹೇಗಿದ್ದೀರಿ?', lang: 'kn', voice, pace: 0.9 });
    sample = out;
    return `→ ${out.audio.length} bytes of ${out.mime} (voice ${voice.id})`;
  });

  if (c.stt === 'browser') console.log('• Speech-to-text: phone/browser recogniser (no SARVAM_API_KEY / OPENAI_API_KEY).');
  else if (sample) await step(`Speech-to-text (${c.sttProvider}) round-trip`, async () => {
    const r = await providers.transcribe(sample.audio, sample.mime, null);
    return `→ "${r.text}" (detected ${r.lang || 'n/a'})`;
  });
  else console.log(`• Speech-to-text (${c.sttProvider}): configured (no audio sample to round-trip without TTS).`);

  // Personal voices: is this OpenAI account approved for custom voices? (and/or ElevenLabs)
  const personalVoice = require('../server/personalvoice');
  const pv = await personalVoice.info({ id: '-', lang: 'en' }, 'en');
  if (pv.engine === 'openai') console.log(`• Personal voices: OK → OpenAI custom voices are switched on for this account (${pv.consent.options.length} consent sentence(s) available)`);
  else if (pv.engine === 'elevenlabs') console.log('• Personal voices: OK → using ElevenLabs' + (config.openaiOfficial ? ' (OpenAI custom voices are not switched on for this account)' : ''));
  else console.log(`• Personal voices: not available → ${pv.message}`);
  if (config.keys.elevenlabs) await step('ElevenLabs key', async () => {
    const r = await providers.fetchJSON('https://api.elevenlabs.io/v1/user', { headers: { 'xi-api-key': config.keys.elevenlabs } }, { timeoutMs: 10000 });
    return `→ plan: ${r.subscription?.tier || 'unknown'}${r.subscription?.can_use_instant_voice_cloning === false ? ' (WARNING: this plan cannot use instant voice cloning)' : ''}`;
  });

  console.log(failures ? `\n${failures} check(s) failed.` : '\nAll configured services responded.');
  process.exit(failures ? 1 : 0);
})();
