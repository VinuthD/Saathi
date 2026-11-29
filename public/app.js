/* Saathi elder app: hands-free voice loop
 *   listen (VAD or phone recogniser) → /api/turn (STT + AI) → /api/tts → play → listen again
 * with barge-in, retries, spoken error messages and big tap targets. */
(function () {
  'use strict';
  const I = window.SAATHI_I18N; const A = window.SaathiAudio;
  const $ = (id) => document.getElementById(id);
  const bcp = (l) => (I.LANGS[l] || I.LANGS.en).bcp47;

  const S = {
    token: localStorage.getItem('saathi.token'), sessionId: null, caps: null, lang: 'en', settings: {}, voice: { provider: 'browser' },
    state: 'start', onboarded: false, idlePrompted: false, hiddenAt: 0, patience: localStorage.getItem('saathi.patience') || 'normal',
    retryFn: null, demo: false, falseBarge: 0, bargeTurn: false,
  };
  const capture = new A.Capture();
  const player = new A.Player();
  const recog = new A.BrowserRecognizer();

  // Labels for tap-choices (the same words are sent to the server as if spoken).
  const CHOICE = {
    yes: { en: 'Yes', hi: 'हाँ', kn: 'ಹೌದು', ta: 'ஆமாம்', te: 'అవును' },
    no: { en: 'No', hi: 'नहीं', kn: 'ಇಲ್ಲ', ta: 'இல்லை', te: 'కాదు' },
    female: { en: "Woman's voice", hi: 'महिला आवाज़', kn: 'ಹೆಂಗಸಿನ ಧ್ವನಿ', ta: 'பெண் குரல்', te: 'ఆడవారి గొంతు' },
    male: { en: "Man's voice", hi: 'पुरुष आवाज़', kn: 'ಗಂಡಸಿನ ಧ್ವನಿ', ta: 'ஆண் குரல்', te: 'మగవారి గొంతు' },
    fine: { en: 'This speed is fine', hi: 'रफ़्तार ठीक है', kn: 'ಸರಿ ಇದೆ', ta: 'சரியாக இருக்கிறது', te: 'సరే, బాగుంది' },
    slow: { en: 'Slower please', hi: 'धीरे बोलिए', kn: 'ನಿಧಾನವಾಗಿ', ta: 'மெதுவாக', te: 'నెమ్మదిగా' },
  };
  const FINE_WORD = { en: 'yes', hi: 'हाँ', kn: 'ಹೌದು', ta: 'ஆமாம்', te: 'అవును' };

  // ------------------------------------------------------------ UI state
  function setState(s, labelKey) {
    S.state = s;
    document.body.classList.remove('idle', 'listening', 'thinking', 'speaking', 'error', 'start');
    document.body.classList.add(s);
    const key = labelKey || { idle: 'paused', listening: 'listening', thinking: 'thinking', speaking: 'speaking', error: 'try_again' }[s];
    $('status').textContent = key ? I.ui(S.lang, key) : '';
    $('mic').setAttribute('aria-label', $('status').textContent || 'Talk');
  }
  player.onLevel = (lvl) => $('mic').style.setProperty('--talk', lvl.toFixed(2));
  capture.onLevel = (lvl) => { if (S.state === 'listening') $('mic').style.setProperty('--lvl', lvl.toFixed(2)); };

  function showChoices(kind) {
    const box = $('choices'); box.innerHTML = '';
    if (!kind) { box.hidden = true; return; }
    const add = (label, send, wide) => {
      const b = document.createElement('button'); b.textContent = label; if (wide) b.className = 'wide';
      b.onclick = () => { player.stop(); capture.stop(); recog.stop(); sendTurn({ text: send }); };
      box.appendChild(b);
    };
    const L = S.lang;
    if (kind === 'language') {
      for (const code of ['kn', 'hi', 'ta', 'te', 'en']) add(I.LANGS[code].native + (code !== 'en' ? ` · ${I.LANGS[code].name}` : ''), I.LANGS[code].name, code === 'en');
    } else if (kind === 'yesno') { add(CHOICE.yes[L], CHOICE.yes[L]); add(CHOICE.no[L], CHOICE.no[L]); }
    else if (kind === 'gender') { add(CHOICE.female[L], CHOICE.female[L]); add(CHOICE.male[L], CHOICE.male[L]); }
    else if (kind === 'pace') { add(CHOICE.fine[L], FINE_WORD[L]); add(CHOICE.slow[L], CHOICE.slow[L]); }
    box.hidden = false;
  }

  function applyResponse(r) {
    if (!r) return;
    S.lang = r.lang || S.lang; S.settings = r.settings || S.settings; S.voice = r.voice || S.voice;
    S.onboarded = !!(r.onboarding && r.onboarding.done); S.demo = !!r.demoMode;
    document.documentElement.lang = S.lang;
    player.setVolume(S.settings.volume || 1);
    player.preferFemale = S.voice.gender !== 'male';
    player.pitch = S.voice.pitch || (S.voice.gender === 'male' ? 0.95 : 1.08);
    if (r.profile) S.profile = r.profile;
    renderTypeUI();
    $('demo').hidden = !S.demo;
    renderTalkWith();
    if (r.reply) { const el = $('reply'); el.textContent = r.reply; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
    $('heard').textContent = r.transcript ? `${I.ui(S.lang, 'you_said')}: “${r.transcript}”` : '';
    showChoices(r.ui && r.ui.choices);
    if (r.ui && r.ui.callContact) {
      $('callBtn').href = 'tel:' + r.ui.callContact.phone;
      $('callLabel').textContent = callText(r.ui.callContact.name);
      $('callBtn').hidden = false;
    } else if (r.transcript) $('callBtn').hidden = true;
    if (r.ui && r.ui.emergency) showEmergency(r.ui.emergency);
    if (r.ui && r.ui.notice) $('heard').textContent = '⚠ ' + r.ui.notice; // setup problem for the family / server owner
    checkLocalVoice();
  }

  // Who you're talking with: photo, name, and an honest "AI" label.
  function renderTalkWith() {
    const p = S.profile; const el = $('talkWith');
    if (!p) { el.innerHTML = ''; return; }
    const esc = (x) => String(x || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const pic = p.photo ? `<img src="${p.photo}" alt="">` : p.kind === 'ai' ? '<span class="ini ai" aria-hidden="true"></span>' : `<span class="ini" aria-hidden="true">${esc(p.name[0] || '?')}</span>`;
    const voiceTag = S.voice.cloned ? I.ui(S.lang, 'personal_voice') : I.ui(S.lang, 'standard_voice');
    el.innerHTML = `${pic}<span><b>${esc(p.name)}</b><small>${esc(p.kind === 'ai' ? I.ui(S.lang, 'ai_friend') : p.relation)} · AI · ${esc(voiceTag)}</small></span>`;
  }

  // English puts the verb first ("Call Ravi"); Indian languages put it last ("Ravi · फ़ोन करें").
  const callText = (name) => (S.lang === 'en' ? `Call ${name}` : `${name} · ${I.ui(S.lang, 'call')}`);

  function showEmergency(em) {
    const box = $('emContacts'); box.innerHTML = '';
    for (const c of em.contacts || []) {
      const a = document.createElement('a'); a.className = 'em em-green'; a.href = 'tel:' + c.phone;
      a.textContent = '📞 ' + callText(c.name); box.appendChild(a);
    }
    $('em112').textContent = '🚨 ' + I.ui(S.lang, 'emergency');
    $('emManas').textContent = '💚 ' + I.ui(S.lang, 'tele_manas');
    $('emElder').textContent = '🤝 ' + I.ui(S.lang, 'elderline');
    $('emClose').textContent = I.ui(S.lang, 'close');
    $('emergency').hidden = false;
  }
  $('emClose').onclick = () => { $('emergency').hidden = true; };

  let voiceWarned = false;
  function checkLocalVoice() {
    if (S.voice.provider !== 'browser' || voiceWarned || !window.speechSynthesis) return;
    setTimeout(() => {
      if (!A.hasLocalVoice(bcp(S.lang)) && speechSynthesis.getVoices().length) {
        voiceWarned = true;
        $('heard').textContent = `This phone has no ${I.LANGS[S.lang].name} voice installed. Family: install it in the phone's Text-to-speech settings, or add a Sarvam API key on the server.`;
      }
    }, 800);
  }

  // ------------------------------------------------------------ network
  async function api(path, { method = 'POST', body, form, timeout = 30000 } = {}) {
    const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), timeout);
    try {
      const headers = { 'x-device-token': S.token || '' }; let b;
      if (form) b = form; else if (body) { headers['content-type'] = 'application/json'; b = JSON.stringify(body); }
      const r = await fetch(path, { method, headers, body: b, signal: ctrl.signal });
      if (r.status === 204) return null;
      if (!r.ok) { const e = new Error('HTTP ' + r.status); e.status = r.status; try { e.body = await r.json(); } catch (x) { /* ignore */ } throw e; }
      return (r.headers.get('content-type') || '').includes('json') ? r.json() : r.arrayBuffer();
    } finally { clearTimeout(t); }
  }
  const retryable = (e) => !e.status || e.status >= 500 || e.status === 429;
  async function withRetry(fn, beforeRetry) {
    try { return await fn(); } catch (e) {
      // A timed-out turn is not sent again: the server may still be working on it, and the wait would double.
      if (!retryable(e) || e.name === 'AbortError') throw e;
      if (beforeRetry) await beforeRetry();
      await new Promise((r) => setTimeout(r, 1500));
      return fn();
    }
  }
  function networkFailure(retryFn) {
    capture.stop(); recog.stop();
    setState('error');
    S.retryFn = retryFn;
    $('retry').textContent = '🔄 ' + I.ui(S.lang, 'try_again');
    $('retry').hidden = false;
    speakPhrase('net_error_final');
  }
  $('retry').onclick = () => runRetry();
  function runRetry() { const fn = S.retryFn; S.retryFn = null; $('retry').hidden = true; if (fn) fn(); else listen(); }
  window.addEventListener('online', () => { if (S.state === 'error' && S.retryFn) runRetry(); });

  // ------------------------------------------------------------ speaking
  function ttsItem(text, lang) {
    const local = { text, lang: bcp(lang), rate: (S.settings.pace || 0.9) * (S.voice.rate ? S.voice.rate / 0.92 : 1) };
    if (S.voice.provider === 'browser') return Promise.resolve(local);
    // Any TTS failure falls back to the phone's own voice instead of going silent.
    return api('/api/tts', { body: { text, lang, profileId: S.profile && S.profile.id }, timeout: 20000 }).then((ab) => ab || local).catch(() => local);
  }

  async function speakResponse(r) {
    if (!r.sentences || !r.sentences.length) return afterSpeaking(r);
    setState('speaking');
    const items = r.sentences.map((s) => ttsItem(s, r.lang)); // fetched in parallel, played in order
    S.barged = false;
    startBargeIn();
    const finished = await player.playQueue(items);
    if (S.barged) return; // the user started talking; the capture is already recording them
    capture.stop();
    if (finished) afterSpeaking(r);
  }

  function startBargeIn() {
    // If the phone's speaker keeps triggering false interruptions (echo), voice barge-in is
    // switched off for this session; tapping the big button still interrupts.
    if (!S.caps || S.caps.stt !== 'server' || !capture.ready || S.falseBarge >= 2) return;
    capture.start('barge', {
      onSpeechStart: () => {
        S.barged = true; S.bargeTurn = true; player.stop();
        capture.promote(listenHandlers());
        setState('listening');
      },
    });
  }

  async function speakPhrase(key, vars) {
    const text = I.phrase(S.lang, key, vars);
    $('reply').textContent = text;
    const prev = S.state; setState('speaking');
    const cached = await phraseFromCache(key);
    await player.playQueue([cached ? Promise.resolve(cached) : Promise.resolve({ text, lang: bcp(S.lang), rate: S.settings.pace || 0.9 })]);
    if (S.state === 'speaking') setState(prev === 'speaking' ? 'idle' : prev);
  }

  const PHRASES = ['net_error', 'net_error_final', 'didnt_catch', 'mic_denied', 'idle_prompt'];
  const voiceKey = () => `${S.voice.provider}-${S.voice.gender}-${S.voice.cloned ? 'c' : 's'}`;
  async function prefetchPhrases() {
    if (S.voice.provider === 'browser' || !('caches' in window)) return;
    try {
      const cache = await caches.open('saathi-phrases');
      for (const k of PHRASES) {
        const url = `/phrase-cache/${S.lang}/${voiceKey()}/${k}`;
        if (await cache.match(url)) continue;
        const ab = await api('/api/tts', { body: { text: I.phrase(S.lang, k), lang: S.lang } }).catch(() => null);
        if (ab) await cache.put(url, new Response(ab, { headers: { 'content-type': 'audio/mpeg' } }));
      }
    } catch (e) { /* storage may be unavailable */ }
  }
  async function phraseFromCache(k) {
    try { if (!('caches' in window)) return null; const r = await (await caches.open('saathi-phrases')).match(`/phrase-cache/${S.lang}/${voiceKey()}/${k}`); return r ? r.arrayBuffer() : null; } catch (e) { return null; }
  }

  function afterSpeaking(r) {
    // Voice control from inside a conversation: "I want to talk to my daughter", "show my conversations"…
    if (r.action === 'switch_profile' && r.ui && r.ui.switchProfile) return talk(r.ui.switchProfile.id);
    if (r.action === 'open_page' && r.ui && r.ui.page) { stopTalk(); return window.SaathiDash && window.SaathiDash.go(r.ui.page, { addVoice: r.ui.addVoice, chooseVoiceFor: r.ui.chooseVoiceFor }); }
    if (r.action === 'end') return goIdle();
    if (S.typeMode) { goIdle(); $('typeInput').focus({ preventScroll: true }); return; }
    if (S.onboarded && S.settings.listenMode === 'tap') return goIdle();
    listen();
  }

  // ------------------------------------------------------------ listening
  function listenHandlers() {
    return {
      timeoutMs: S.idlePrompted ? 60000 : 30000,
      onSpeechStart: () => setState('listening'),
      onUtterance: (wav) => sendTurn({ audio: wav }),
      onDiscard: () => capture.start('listen', listenHandlers()), // a cough or a door: keep listening
      onTimeout: onSilence,
    };
  }

  function listen() {
    $('retry').hidden = true;
    setState('listening');
    if (!S.caps) return;
    if (S.caps.stt === 'server') {
      if (!capture.ready) { capture.init().then(listen).catch(micFailure); return; }
      capture.opts.endSilenceMs = S.patience === 'long' ? 2600 : 1700;
      capture.start('listen', listenHandlers());
    } else {
      if (!recog.supported) { setState('idle'); $('heard').textContent = 'This browser cannot recognise speech. Please use Google Chrome, or ask family to add a Sarvam API key on the server.'; return; }
      const lang = S.onboarded || !['welcome', 'language'].includes(S.step) ? bcp(S.lang) : 'en-IN';
      recog.listen(lang, {
        endSilenceMs: S.patience === 'long' ? 2600 : 1800,
        timeoutMs: S.idlePrompted ? 60000 : 30000,
        onSpeechStart: () => setState('listening'),
        onResult: (text) => (text === null ? onSilence() : sendTurn({ text, lang: S.lang })),
        onError: (err) => (err === 'not-allowed' || err === 'service-not-allowed' ? micFailure({ name: 'NotAllowedError' }) : err === 'network' ? networkFailure(listen) : listen()),
      });
    }
  }

  function onSilence() {
    if (!S.idlePrompted) { S.idlePrompted = true; speakPhrase('idle_prompt').then(() => listen()); }
    else goIdle();
  }

  function goIdle() {
    capture.stop(); recog.stop();
    setState('idle');
    // Turn the microphone fully off after a minute of quiet (privacy and battery).
    clearTimeout(S.releaseTimer);
    S.releaseTimer = setTimeout(() => { if (S.state === 'idle') capture.release(); }, 60000);
  }

  function micFailure(e) {
    setState('error', 'mic_off');
    const key = e && (e.name === 'NotAllowedError' || e.name === 'SecurityError') ? 'mic_denied' : 'mic_missing';
    if (e && e.name === 'NotSupportedError' && !window.isSecureContext) $('heard').textContent = 'The microphone only works when this app is opened over https:// (or on localhost).';
    S.retryFn = () => capture.init().then(listen).catch(micFailure);
    $('retry').textContent = '🎤 ' + I.ui(S.lang, 'try_again'); $('retry').hidden = false;
    speakPhrase(key);
  }

  // ------------------------------------------------------------ typing instead of speaking
  S.typeMode = localStorage.getItem('saathi.type') === '1';
  function renderTypeUI() {
    $('typeToggle').textContent = I.ui(S.lang, S.typeMode ? 'use_voice' : 'type_instead');
    $('typeSend').textContent = I.ui(S.lang, 'send');
    $('typeInput').placeholder = I.ui(S.lang, 'type_placeholder');
    $('typeBar').hidden = !S.typeMode;
    $('typeToggle').classList.toggle('on', S.typeMode);
  }
  $('typeToggle').onclick = () => {
    S.typeMode = !S.typeMode; localStorage.setItem('saathi.type', S.typeMode ? '1' : '0');
    renderTypeUI();
    if (S.typeMode) { capture.stop(); recog.stop(); if (S.state === 'listening') goIdle(); $('typeInput').focus(); }
    else if (S.sessionId && S.state !== 'speaking' && S.state !== 'thinking') listen();
  };
  $('typeInput').addEventListener('focus', () => { if (S.state === 'listening') { capture.stop(); recog.stop(); goIdle(); } });
  $('typeBar').addEventListener('submit', (e) => {
    e.preventDefault();
    const text = $('typeInput').value.trim();
    if (!text || !S.sessionId || S.state === 'thinking') return;
    $('typeInput').value = '';
    player.stop(); capture.stop(); recog.stop();
    sendTurn({ text });
  });
  renderTypeUI();

  // ------------------------------------------------------------ one turn
  async function sendTurn(p) {
    S.idlePrompted = false;
    capture.stop(); recog.stop();
    setState('thinking');
    const form = new FormData();
    form.append('sessionId', S.sessionId);
    form.append('listenMode', S.settings.listenMode || 'handsfree');
    if (p.audio) form.append('audio', p.audio, 'speech.wav');
    if (p.text != null) form.append('text', p.text);
    if (p.lang) form.append('lang', p.lang);
    let r;
    try {
      const slow = setTimeout(() => { if (S.state === 'thinking') $('status').textContent = I.ui(S.lang, 'still_thinking'); }, 8000);
      try { r = await withRetry(() => api('/api/turn', { form, timeout: 40000 }), () => speakPhrase('net_error')); } finally { clearTimeout(slow); }
    } catch (e) {
      if (e.status === 400 && e.body && e.body.error === 'bad_session') return beginSession();
      if (e.status === 401) return logout();
      return networkFailure(() => sendTurn(p));
    }
    S.step = r.onboarding && r.onboarding.step;
    if (S.bargeTurn) { if (r.action === 'ignore' || (r.action === 'unclear' && !r.transcript)) S.falseBarge = (S.falseBarge || 0) + 1; else S.falseBarge = 0; }
    S.bargeTurn = false;
    if (r.action === 'ignore') { // background TV / other people: stay quiet
      $('heard').textContent = I.ui(S.lang, 'background');
      return listen();
    }
    applyResponse(r);
    speakResponse(r);
  }

  async function beginSession() {
    setState('thinking');
    let r;
    try {
      r = await withRetry(() => api('/api/session/start', { body: { token: S.token, profileId: S.profileId, accessCode: localStorage.getItem('saathi.access') || undefined } }), () => speakPhrase('net_error'));
    } catch (e) {
      if (e.status === 401) return logout(); // not logged in (or the account was removed)
      return networkFailure(beginSession);
    }
    S.token = r.token; localStorage.setItem('saathi.token', r.token);
    S.sessionId = r.sessionId; S.caps = r.capabilities; S.step = r.greeting.onboarding && r.greeting.onboarding.step;
    applyResponse(r.greeting);
    if (S.caps.stt === 'server') {
      try { await capture.init(); } catch (e) { await speakResponse({ ...r.greeting, action: 'end' }); return micFailure(e); }
    }
    speakResponse(r.greeting);
    prefetchPhrases();
  }

  // ------------------------------------------------------------ the big button
  $('mic').onclick = () => {
    switch (S.state) {
      case 'speaking': player.stop(); capture.stop(); listen(); break; // interrupt
      case 'listening':
        // In tap mode a second tap means "I'm done"; otherwise it pauses.
        if (!capture.finish()) goIdle();
        break;
      case 'thinking': break;
      case 'error': runRetry(); break;
      default:
        if (!S.sessionId || Date.now() - S.hiddenAt > 10 * 60000 && S.hiddenAt) { S.hiddenAt = 0; beginSession(); }
        else listen();
    }
  };

  // Called by the login screen once the person is logged in (always from a tap or after one): open the dashboard.
  async function begin() {
    $('landing').hidden = true;
    S.token = localStorage.getItem('saathi.token');
    try { await A.unlock(); } catch (e) { /* ignore */ }
    if (window.speechSynthesis) speechSynthesis.getVoices();
    wakeLock();
    window.SaathiDash.enter();
  }
  /** Start (or switch to) a conversation with a companion profile. */
  function talk(profileId) {
    stopTalk(true);
    S.token = localStorage.getItem('saathi.token');
    S.profileId = profileId; S.profile = null;
    $('reply').textContent = ''; $('heard').textContent = ''; $('callBtn').hidden = true; $('choices').hidden = true;
    window.SaathiDash.showTalk();
    beginSession();
  }
  /** Leave the conversation (back to the dashboard). */
  function stopTalk(keepPage) {
    player.stop(); recog.stop(); capture.stop();
    if (S.sessionId && S.token) navigator.sendBeacon('/api/session/end', new Blob([JSON.stringify({ token: S.token, sessionId: S.sessionId })], { type: 'text/plain' }));
    S.sessionId = null; $('retry').hidden = true;
    if (!keepPage) capture.release();
    S.state = 'idle'; document.body.classList.remove('listening', 'thinking', 'speaking', 'error');
  }
  function logout() {
    stopTalk(); capture.release();
    localStorage.removeItem('saathi.token');
    Object.assign(S, { token: null, sessionId: null, state: 'start' });
    $('emergency').hidden = true;
    if (window.SaathiDash) window.SaathiDash.hide();
    if (window.SaathiLogin) window.SaathiLogin.show();
  }
  window.SaathiApp = { begin, logout, talk, stopTalk, get active() { return !!S.sessionId; } };

  // ------------------------------------------------------------ app lifecycle
  let lock = null;
  async function wakeLock() { try { if ('wakeLock' in navigator) lock = await navigator.wakeLock.request('screen'); } catch (e) { /* not critical */ } }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      S.hiddenAt = Date.now(); player.stop(); recog.stop(); capture.release();
      if (S.sessionId && S.token) navigator.sendBeacon('/api/session/end', new Blob([JSON.stringify({ token: S.token, sessionId: S.sessionId })], { type: 'text/plain' }));
      if (S.state !== 'start') setState('idle');
    } else if (S.state !== 'start') { wakeLock(); }
  });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});

  // Expose for automated browser tests only.
  window.__saathi = { S, capture, player, sendTurn };
})();
