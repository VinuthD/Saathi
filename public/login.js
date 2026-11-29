/* Saathi login screen: speak (or tap) a mobile number and a 4-digit PIN.
 * - New number → offers to create an account and asks for a PIN twice.
 * - Returning device → "Welcome back, <name>! Start talking".
 * - If the microphone was already allowed, simply saying "Log in" starts it.
 * Your voice is not used as a password (no voice biometrics); the PIN protects the account. */
(function () {
  'use strict';
  const I = window.SAATHI_I18N; const A = window.SaathiAudio;
  const $ = (id) => document.getElementById(id);
  const bcp = (l) => (I.LANGS[l] || I.LANGS.en).bcp47;

  const L = {
    lang: localStorage.getItem('saathi.lang') || 'en', langChosen: !!localStorage.getItem('saathi.lang'),
    mode: 'login', step: 'idle', buf: '', phone: null, pin1: null, caps: null, me: null,
    listening: false, gen: 0, passiveUntil: 0,
  };
  const player = new A.Player();
  player.preferFemale = true; player.pitch = 1.12; // soft, friendly voice on the phone-voice fallback
  player.onLevel = (lvl) => { const o = $('lgOrb'); o.style.setProperty('--talk', lvl.toFixed(2)); waveLevel(lvl); };
  const capture = new A.Capture({ endSilenceMs: 1600 });
  const recog = new A.BrowserRecognizer();
  const ui = (k, vars) => { let s = I.ui(L.lang, k); for (const [a, b] of Object.entries(vars || {})) s = s.split(`{${a}}`).join(b); return s; };
  const CANCEL = ['cancel', 'stop', 'रद्द', 'रुको', 'ರದ್ದು', 'ನಿಲ್ಲಿಸಿ', 'ரத்து', 'நிறுத்து', 'రద్దు', 'ఆపు'];

  // ------------------------------------------------------------ rendering
  function render() {
    document.documentElement.lang = L.lang;
    $('langSel').value = L.lang;
    if (L.mode === 'returning') {
      $('lgHello').textContent = ui('welcome_back', { name: L.me.name || '' }).replace(/,\s*!/, '!');
      $('lgSub').textContent = ui('hello_sub');
      $('lgText').textContent = ui('welcome_back_text');
      $('lgBtnText').textContent = ui('start_talking');
      $('lgHint').textContent = '';
      $('lgSwitch').hidden = false; $('lgSwitch').textContent = ui('not_you', { name: L.me.name || '…' });
    } else {
      $('lgHello').textContent = ui('hello');
      $('lgSub').textContent = ui('hello_sub');
      $('lgText').textContent = ui('login_text');
      $('lgBtnText').textContent = ui('login_btn');
      $('lgHint').innerHTML = ui('say_login').replace(/“([^”]+)”/, '<b>“$1”</b>');
      $('lgSwitch').hidden = true;
    }
    $('lgCancel').textContent = ui('cancel');
    $('lgForgot').textContent = ui('forgot_pin');
    $('lgForgotHelp').textContent = ui('forgot_help', { url: location.origin + '/family' });
    $('lgYes').textContent = ui('yes'); $('lgNo').textContent = ui('no');
    $('lgSpeak').textContent = '🎤 ' + ui('paused');
    $('lgTypeHint').textContent = ui('type_digits');
    renderStep();
  }

  function renderStep() {
    const s = L.step; const flow = s !== 'idle';
    $('lgFlow').hidden = !flow;
    $('lgBtn').hidden = flow; $('lgHint').hidden = flow; $('lgText').hidden = flow; $('lgSub').hidden = flow;
    if (!flow) return;
    const pinStep = ['pin', 'choose_pin', 'repeat_pin'].includes(s);
    const nameStep = s === 'name';
    const padStep = s === 'phone' || pinStep;
    $('lgPad').hidden = !padStep;
    if (nameStep) {
      const inp = $('lgInput'); if (inp.type !== 'text') { inp.type = 'text'; inp.value = ''; }
      inp.maxLength = 40; inp.placeholder = ''; inp.readOnly = false; inp.inputMode = 'text';
      $('lgDispLabel').textContent = ui('name'); $('lgGo').hidden = false; $('lgTypeHint').hidden = true;
      $('lgYesNo').hidden = true; $('lgForgot').hidden = true; $('lgSpeak').hidden = L.listening;
      return;
    }
    $('lgInput').inputMode = 'numeric';
    $('lgYesNo').hidden = !(s === 'confirm_phone' || s === 'new_account');
    $('lgForgot').hidden = s !== 'pin';
    if (s !== 'pin') $('lgForgotHelp').hidden = true;
    $('lgDispLabel').textContent = pinStep ? ui('pin_label') : ui('phone_label');
    const inp = $('lgInput');
    const want = pinStep ? 'password' : 'tel';
    if (inp.type !== want) inp.type = want;
    inp.maxLength = pinStep ? 4 : 13;
    inp.placeholder = pinStep ? '••••' : '98450 12345';
    inp.readOnly = !padStep;
    const shown = padStep ? L.buf : (L.phone || '');
    if (inp.value !== shown) inp.value = shown;
    $('lgGo').hidden = !padStep; $('lgTypeHint').hidden = !padStep;
    $('lgSpeak').hidden = L.listening || s === 'done';
  }

  function setMicPill(state) {
    const pill = $('micPill');
    pill.className = `pill mic-pill ${state}`;
    $('micPillText').textContent = ui(state === 'ok' ? 'mic_ok' : state === 'blocked' ? 'mic_blocked' : 'mic_off');
  }
  function waveLevel(lvl) {
    const bars = $('wave').children; const base = [14, 26, 42, 64, 42, 26, 14];
    $('wave').classList.add('live');
    for (let i = 0; i < bars.length; i++) bars[i].style.height = `${Math.max(8, base[i] * (0.35 + lvl * (1.1 + ((i * 37) % 7) / 10)))}px`;
    clearTimeout(waveLevel.t); waveLevel.t = setTimeout(() => { if (!L.listening) { $('wave').classList.remove('live'); for (const b of bars) b.style.height = ''; } }, 250);
  }
  capture.onLevel = (lvl) => { if (L.listening) waveLevel(lvl); };
  function setListening(on) {
    L.listening = on;
    $('wave').classList.toggle('live', on);
    $('lgOrb').classList.toggle('active', on);
    if (!on) for (const b of $('wave').children) b.style.height = '';
    renderStep();
  }

  // ------------------------------------------------------------ speech in / out
  async function say(key, digits) {
    const my = ++L.gen;
    stopListening();
    const text = I.phrase(L.lang, key, { digits: digits ? I.spacedDigits(digits) : '' });
    const pr = $('lgPrompt'); pr.textContent = text; pr.classList.remove('pop'); void pr.offsetWidth; pr.classList.add('pop');
    $('lgOrb').classList.add('active', 'talking');
    let item = { text, lang: bcp(L.lang), rate: 0.9 };
    try {
      const r = await fetchT('/api/auth/say', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key, lang: L.lang, digits }) }, 15000);
      if (r.status === 200) item = r.arrayBuffer();
    } catch (e) { /* phone voice fallback */ }
    if (my !== L.gen) return false;
    await player.playQueue([Promise.resolve(item)]);
    $('lgOrb').classList.remove('active', 'talking'); $('lgOrb').style.removeProperty('--talk');
    return my === L.gen;
  }

  function stopListening() { capture.stop(); recog.stop(); if (L.listening) setListening(false); }

  async function listen() {
    if (L.step === 'idle') return;
    const my = L.gen;
    if (L.caps && L.caps.stt === 'server') {
      try { await capture.init(); setMicPill('ok'); } catch (e) { setMicPill('blocked'); return; } // keypad still works
      if (my !== L.gen) return;
      setListening(true);
      capture.start('listen', {
        timeoutMs: 25000,
        onUtterance: async (wav) => {
          setListening(false);
          const text = await hear(wav);
          if (my === L.gen) handle(text);
        },
        onDiscard: () => { if (my === L.gen) listen(); },
        onTimeout: () => setListening(false), // quiet: keypad and the 🎤 button remain
      });
    } else if (recog.supported) {
      setListening(true);
      recog.listen(bcp(L.lang), {
        timeoutMs: 25000, endSilenceMs: 1600,
        onResult: (text) => { setListening(false); if (my === L.gen && text !== null) handle(text); },
        onError: (err) => { setListening(false); if (err === 'not-allowed') setMicPill('blocked'); },
      });
    }
  }

  async function hear(wav) {
    const form = new FormData(); form.append('audio', wav, 'speech.wav'); form.append('lang', L.lang);
    try {
      const r = await fetchT('/api/auth/hear', { method: 'POST', body: form }, 20000);
      if (!r.ok) return '';
      return (await r.json()).text || '';
    } catch (e) { return ''; }
  }

  function fetchT(url, opts, ms) {
    const c = new AbortController(); const t = setTimeout(() => c.abort(), ms);
    return fetch(url, { ...opts, signal: c.signal }).finally(() => clearTimeout(t));
  }
  async function postJSON(url, body, headers) {
    let lastErr;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const r = await fetchT(url, { method: 'POST', headers: { 'content-type': 'application/json', ...(headers || {}) }, body: JSON.stringify(body) }, 15000);
        let j = {}; try { j = await r.json(); } catch (e) { /* empty */ }
        return { status: r.status, body: j };
      } catch (e) { lastErr = e; if (attempt === 0) await say('net_error'); }
    }
    throw lastErr;
  }

  // ------------------------------------------------------------ the conversation-like login flow
  const finePointer = window.matchMedia && window.matchMedia('(pointer: fine)').matches;
  async function go(step, key, digits) {
    L.step = step; if (['phone', 'pin', 'choose_pin', 'repeat_pin'].includes(step)) L.buf = '';
    renderStep();
    // On computers, put the cursor in the box so the keyboard works straight away.
    if (finePointer && ['phone', 'pin', 'choose_pin', 'repeat_pin', 'name'].includes(step)) $('lgInput').focus({ preventScroll: true });
    if (await say(key, digits)) listen();
  }

  async function startFlow() {
    stopPassive();
    try { await A.unlock(); } catch (e) { /* ignore */ }
    L.phone = null; L.pin1 = null; L.step = 'phone'; L.buf = ''; renderStep();
    if (await say('login_welcome')) go('phone', 'ask_phone');
  }

  function cancelFlow() {
    L.gen++; player.stop(); stopListening();
    L.step = 'idle'; renderStep(); say('login_later');
  }

  function handle(text) {
    text = String(text || '').trim();
    if (!text) return go(L.step, 'didnt_catch');
    if (I.tokens(text).length <= 3 && I.hasAny(text, CANCEL)) return cancelFlow();
    const digits = I.parseDigits(text);
    switch (L.step) {
      case 'phone': {
        const phone = I.normalizePhone(digits);
        if (!phone) return go('phone', 'bad_phone');
        L.phone = phone; return go('confirm_phone', 'confirm_phone', phone);
      }
      case 'confirm_phone': {
        const again = I.normalizePhone(digits);
        if (again && again !== L.phone) { L.phone = again; return go('confirm_phone', 'confirm_phone', again); }
        const yn = I.yesNo(text);
        if (yn === 'yes') return checkPhone();
        if (yn === 'no') return go('phone', 'ask_phone');
        return go('confirm_phone', 'yes_no_hint');
      }
      case 'new_account': {
        const yn = I.yesNo(text);
        if (yn === 'yes') return go('choose_pin', 'choose_pin');
        if (yn === 'no') return cancelFlow();
        return go('new_account', 'yes_no_hint');
      }
      case 'pin': return digits.length === 4 ? login(digits) : go('pin', 'ask_pin');
      case 'name': return saveName({ text });
      case 'choose_pin': return digits.length === 4 ? choosePin(digits) : go('choose_pin', 'choose_pin');
      case 'repeat_pin': return digits.length === 4 ? repeatPin(digits) : go('repeat_pin', 'repeat_pin');
      default: return null;
    }
  }

  const WEAK = new Set(['0000', '1111', '2222', '3333', '4444', '5555', '6666', '7777', '8888', '9999', '1234', '4321', '0123', '9876', '1212', '2580']);
  function choosePin(p) { if (WEAK.has(p)) return go('choose_pin', 'weak_pin'); L.pin1 = p; return go('repeat_pin', 'repeat_pin'); }
  function repeatPin(p) { if (p !== L.pin1) { L.pin1 = null; return go('choose_pin', 'pin_mismatch'); } return register(p); }

  async function checkPhone() {
    let r;
    try { r = await postJSON('/api/auth/check', { phone: L.phone }); } catch (e) { return go('confirm_phone', 'net_error'); }
    if (r.status !== 200) return go('phone', 'bad_phone');
    if (r.body.locked) { L.step = 'idle'; renderStep(); return say('locked'); }
    return r.body.exists ? go('pin', 'ask_pin') : go('new_account', 'new_account');
  }

  async function login(pin) {
    let r;
    try { r = await postJSON('/api/auth/login', { phone: L.phone, pin }); } catch (e) { return go('pin', 'net_error'); }
    if (r.status === 200) return done(r.body.token, r.body.lang);
    if (r.status === 423) { L.step = 'idle'; renderStep(); $('lgForgotHelp').hidden = false; return say('locked'); }
    if (r.status === 404) return go('new_account', 'new_account');
    return go('pin', 'wrong_pin');
  }

  async function saveName(body) {
    interrupt();
    try {
      const r = await fetchT('/api/me/name', { method: 'POST', headers: { 'content-type': 'application/json', 'x-device-token': localStorage.getItem('saathi.token') }, body: JSON.stringify(body) }, 15000);
      if (!r.ok) return go('name', 'ask_name_login');
    } catch (e) { /* the name can also be set later in Settings */ }
    return done(localStorage.getItem('saathi.token'), L.lang);
  }

  async function register(pin) {
    const legacy = localStorage.getItem('saathi.token');
    let r;
    try { r = await postJSON('/api/auth/register', { phone: L.phone, pin, lang: L.lang, langChosen: L.langChosen, accessCode: localStorage.getItem('saathi.access') || undefined }, legacy ? { 'x-device-token': legacy } : {}); }
    catch (e) { return go('repeat_pin', 'net_error'); }
    if (r.status === 200) {
      localStorage.setItem('saathi.token', r.body.token);
      await say('account_created');
      return go('name', 'ask_name_login'); // one quick question, then the dashboard
    }
    if (r.status === 409) return go('pin', 'ask_pin');
    if (r.body.error === 'weak_pin') return go('choose_pin', 'weak_pin');
    if (r.status === 403) {
      const code = window.prompt('Family: enter the access code for this Saathi server');
      if (code) { localStorage.setItem('saathi.access', code.trim()); return register(pin); }
    }
    return go('choose_pin', 'choose_pin');
  }

  function done(token, lang) {
    L.gen++; player.stop(); stopListening(); capture.release();
    localStorage.setItem('saathi.token', token);
    if (lang) { L.lang = lang; localStorage.setItem('saathi.lang', lang); }
    L.step = 'idle'; renderStep();
    window.SaathiApp.begin();
  }

  // ------------------------------------------------------------ keypad & buttons (tapping, never typing)
  const isPinStep = () => ['pin', 'choose_pin', 'repeat_pin'].includes(L.step);
  const isPadStep = () => L.step === 'phone' || isPinStep();
  function interrupt() { L.gen++; player.stop(); stopListening(); $('lgOrb').classList.remove('active', 'talking'); }

  function setBuf(v) {
    if (!isPadStep()) return;
    const was = L.buf;
    L.buf = String(v).replace(/\D/g, '').slice(0, isPinStep() ? 4 : 13);
    if (L.buf !== was) interrupt();
    renderStep();
    if (isPinStep() && L.buf.length === 4) submitBuf(); // PINs go through as soon as 4 digits are in
  }
  function submitBuf() {
    const v = L.buf;
    interrupt();
    if (L.step === 'phone') {
      const phone = I.normalizePhone(v);
      if (!phone) return go('phone', 'bad_phone');
      L.phone = phone; return checkPhone(); // they can see the number on screen; no need to read it back
    }
    if (v.length !== 4) return null;
    if (L.step === 'pin') return login(v);
    if (L.step === 'choose_pin') return choosePin(v);
    if (L.step === 'repeat_pin') return repeatPin(v);
    return null;
  }
  $('lgPad').addEventListener('click', (ev) => {
    const b = ev.target.closest('button'); if (!b) return;
    const k = b.dataset.k;
    if (k === 'del') setBuf(L.buf.slice(0, -1));
    else if (k === 'ok') submitBuf();
    else setBuf(L.buf + k);
  });
  // Typing: on-screen phone keyboard or a computer keyboard
  $('lgInput').addEventListener('input', () => { if (L.step === 'name') { interrupt(); return; } setBuf($('lgInput').value); });
  const submitAny = () => (L.step === 'name' ? ($('lgInput').value.trim() && saveName({ name: $('lgInput').value.trim() })) : submitBuf());
  $('lgInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); submitAny(); } });
  $('lgGo').onclick = () => submitAny();
  document.addEventListener('keydown', (e) => {
    if ($('landing').hidden || e.target === $('lgInput') || /^(SELECT|INPUT|TEXTAREA)$/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey || L.step === 'name') return;
    // Enter anywhere starts (a focused button on this screen already handles Enter itself)
    if (L.step === 'idle' && e.key === 'Enter' && !(e.target.closest && e.target.closest('#landing button, #landing a'))) { e.preventDefault(); $('lgBtn').click(); return; }
    if (isPadStep()) {
      if (/^\d$/.test(e.key)) { e.preventDefault(); setBuf(L.buf + e.key); $('lgInput').focus({ preventScroll: true }); }
      else if (e.key === 'Backspace') { e.preventDefault(); setBuf(L.buf.slice(0, -1)); }
      else if (e.key === 'Enter') { e.preventDefault(); submitBuf(); }
    } else if (L.step === 'confirm_phone' || L.step === 'new_account') {
      if (/^[yY]$/.test(e.key)) $('lgYes').click(); else if (/^[nN]$/.test(e.key)) $('lgNo').click();
    } else if (e.key === 'Escape' && L.step !== 'idle') cancelFlow();
  });
  $('lgYes').onclick = () => { interrupt(); handle(I.ui(L.lang, 'yes')); };
  $('lgNo').onclick = () => { interrupt(); handle(I.ui(L.lang, 'no')); };
  $('lgCancel').onclick = cancelFlow;
  $('lgSpeak').onclick = () => { L.gen++; player.stop(); listen(); };
  $('lgForgot').onclick = () => { $('lgForgotHelp').hidden = !$('lgForgotHelp').hidden; };
  $('lgBtn').onclick = () => (L.mode === 'returning' ? (stopPassive(), window.SaathiApp.begin()) : startFlow());
  $('lgOrb').onclick = () => $('lgBtn').click();
  $('lgSwitch').onclick = () => { localStorage.removeItem('saathi.token'); L.mode = 'login'; L.me = null; render(); };
  $('langSel').onchange = () => { L.lang = $('langSel').value; L.langChosen = true; localStorage.setItem('saathi.lang', L.lang); render(); };

  // ------------------------------------------------------------ "Say 'Log in'" (only if the mic is already allowed)
  async function startPassive() {
    if (L.mode !== 'login' || L.step !== 'idle') return;
    L.passiveUntil = Date.now() + 2 * 60 * 1000; // listen for two minutes, then rely on the button
    const again = () => { if (Date.now() < L.passiveUntil && L.step === 'idle' && L.mode === 'login') startPassive(); else setListening(false); };
    const check = (text) => { if (text && I.hasAny(text, I.WORDS.login)) startFlow(); else again(); };
    if (L.caps.stt === 'server') {
      try { await capture.init(); setMicPill('ok'); } catch (e) { return; }
      setListening(true);
      capture.start('listen', { timeoutMs: 120000, onUtterance: async (wav) => check(await hear(wav)), onDiscard: again, onTimeout: () => setListening(false) });
    } else if (recog.supported) {
      setListening(true);
      recog.listen(bcp(L.lang), { timeoutMs: 120000, onResult: (t) => check(t), onError: () => setListening(false) });
    }
  }
  function stopPassive() { L.passiveUntil = 0; stopListening(); }

  // ------------------------------------------------------------ start-up
  async function show() {
    $('landing').hidden = false;
    if ($('shell')) $('shell').hidden = true;
    L.step = 'idle';
    try { L.caps = (await (await fetchT('/api/health', {}, 8000)).json()).capabilities; } catch (e) { L.caps = { stt: 'browser' }; }
    const token = localStorage.getItem('saathi.token');
    L.mode = 'login'; L.me = null;
    if (token) {
      try {
        const r = await fetchT('/api/me', { headers: { 'x-device-token': token } }, 8000);
        if (r.ok) { L.me = await r.json(); L.mode = L.me.phone ? 'returning' : 'login'; if (L.me.settings && L.me.settings.lang) L.lang = L.me.settings.lang; }
        else if (r.status === 401) localStorage.removeItem('saathi.token');
      } catch (e) { if (token) { L.mode = 'returning'; L.me = { name: '' }; } } // offline: the app will explain
    }
    render();
    let perm = 'prompt';
    try { const p = await navigator.permissions.query({ name: 'microphone' }); perm = p.state; p.onchange = () => setMicPill(p.state === 'granted' ? 'ok' : p.state === 'denied' ? 'blocked' : 'off'); } catch (e) { /* Safari */ }
    setMicPill(perm === 'granted' ? 'ok' : perm === 'denied' ? 'blocked' : 'off');
    if (perm === 'granted') startPassive();
  }
  window.SaathiLogin = { show };
  show();
})();
