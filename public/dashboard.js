/* Saathi dashboard (after login): Home with voice companions, Conversations, Voice Profiles
 * (profiles + preloaded voice library), Memories and Settings. Everything works by tapping
 * AND by speaking ("Talk to Meghana", "Show my previous conversations", "Change my language"…). */
(function () {
  'use strict';
  const I = window.SAATHI_I18N; const A = window.SaathiAudio;
  const $ = (id) => document.getElementById(id);
  const esc = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const bcp = (l) => (I.LANGS[l] || I.LANGS.en).bcp47;

  const D = { data: null, page: 'home', selected: null, lang: 'en', listening: false, gen: 0, libFilter: 'all', pfFilter: 'all', edit: null, pfVoice: null, pfPhoto: undefined, convFilter: null, pending: null };
  const player = new A.Player();
  const capture = new A.Capture({ endSilenceMs: 1500 });
  const recog = new A.BrowserRecognizer();
  const ui = (k, vars) => { let s = I.ui(D.lang, k); for (const [a, b] of Object.entries(vars || {})) s = s.split(`{${a}}`).join(b); return s; };
  const token = () => localStorage.getItem('saathi.token');

  async function api(path, { method = 'GET', body, timeout = 20000 } = {}) {
    const c = new AbortController(); const t = setTimeout(() => c.abort(), timeout);
    try {
      const headers = { 'x-device-token': token() || '' };
      if (body) headers['content-type'] = 'application/json';
      const r = await fetch(path, { method, headers, body: body ? JSON.stringify(body) : undefined, signal: c.signal });
      if (r.status === 401) { window.SaathiApp.logout(); throw new Error('logged out'); }
      if (r.status === 204) return null;
      const ct = r.headers.get('content-type') || '';
      const data = ct.includes('json') ? await r.json() : await r.arrayBuffer();
      if (!r.ok) { const e = new Error(data.error || 'failed'); e.data = data; e.status = r.status; throw e; }
      return data;
    } finally { clearTimeout(t); }
  }

  // ------------------------------------------------------------ shell & navigation
  async function enter() {
    $('landing').hidden = true; $('shell').hidden = false;
    await load();
    go('home');
    greet();
  }
  function hide() { stopListening(); player.stop(); $('shell').hidden = true; closeModal(); }

  async function load() {
    try { D.data = await api('/api/dashboard'); } catch (e) { if (!D.data) return; }
    D.lang = D.data.me.lang || 'en';
    if (!D.selected || !D.data.profiles.some((p) => p.id === D.selected)) D.selected = D.data.currentProfileId;
    renderAll();
  }

  function renderAll() {
    if (!D.data) return;
    document.documentElement.lang = D.lang;
    document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = ui(el.dataset.i18n); });
    $('dLang').value = D.lang;
    $('avatarBtn').textContent = (D.data.me.name || ui('you'))[0].toUpperCase();
    $('demo').hidden = !D.data.demoMode;
    renderHome(); renderManage(); renderLibrary(); renderSettings();
    if (D.page === 'conversations') renderConversations();
    if (D.page === 'memories') renderMemories();
  }

  function go(page, opts = {}) {
    if (page !== 'talk' && window.SaathiApp.active) window.SaathiApp.stopTalk();
    D.page = page;
    for (const s of document.querySelectorAll('.page')) s.hidden = s.id !== `page-${page}`;
    for (const b of document.querySelectorAll('[data-page]')) b.classList.toggle('active', b.dataset.page === page);
    $('backHome').hidden = page === 'home';
    document.querySelector('.main').scrollTop = 0;
    if (page !== 'home') stopListening();
    if (page === 'conversations') renderConversations();
    if (page === 'memories') renderMemories();
    if (page === 'voices') { if (opts.chooseVoiceFor) { $('libFor').value = String(opts.chooseVoiceFor); renderLibrary(); } }
    if (opts.addVoice) openModal(null);
  }
  function showTalk() { go('talk'); }
  document.querySelectorAll('[data-page]').forEach((b) => { b.onclick = () => go(b.dataset.page); });
  $('backHome').onclick = () => { go('home'); load(); };
  $('avatarBtn').onclick = () => go('settings');

  // ------------------------------------------------------------ Home
  function avatar(p, cls = '') {
    return p.photo ? `<img class="av ${cls}" src="${p.photo}" alt="">` : `<span class="av ini ${cls} ${p.kind === 'ai' ? 'ai' : ''}">${p.kind === 'ai' ? '' : esc((p.name || '?')[0])}</span>`;
  }
  function relLabel(p) { return p.kind === 'ai' ? ui('ai_friend') : (p.relation || ''); }

  function renderHome() {
    const d = D.data; const name = d.me.name;
    const hi = { en: 'Namaskara', hi: 'नमस्ते', kn: 'ನಮಸ್ಕಾರ', ta: 'வணக்கம்', te: 'నమస్కారం' }[D.lang] || 'Namaskara';
    $('homeHello').textContent = name ? `${hi}, ${name}!` : `${hi}!`;
    const grid = $('profileGrid'); grid.innerHTML = '';
    for (const p of d.profiles) {
      const card = document.createElement('div');
      card.className = 'pcard' + (p.id === D.selected ? ' selected' : '');
      card.setAttribute('role', 'radio'); card.setAttribute('aria-checked', p.id === D.selected); card.tabIndex = 0;
      card.innerHTML = `<button class="pv" aria-label="${esc(ui('preview'))}" title="${esc(ui('preview'))}">${waveIcon()}</button>
        ${avatar(p)}<b>${esc(p.name)}</b><small>${esc(relLabel(p))}</small>
        <span class="tag ${p.voiceType}">${esc(p.voiceType === 'personal' ? ui('personal_voice') : ui('standard_voice'))}</span>
        <span class="radio" aria-hidden="true"></span>`;
      card.onclick = (e) => { if (e.target.closest('.pv')) return; D.selected = p.id; renderHome(); };
      card.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); D.selected = p.id; renderHome(); } };
      card.querySelector('.pv').onclick = (e) => { e.stopPropagation(); previewVoice(p.voiceId, card.querySelector('.pv')); };
      grid.appendChild(card);
    }
    // A friendly "add" card so the grid never looks empty.
    if (d.profiles.length < 12) {
      const add = document.createElement('button'); add.className = 'pcard add-card';
      add.innerHTML = `<span class="av ini add">＋</span><b>${esc(ui('add_voice'))}</b><small>${esc(ui('relation'))} · ${esc(ui('photo'))} · ${esc(ui('choose_voice'))}</small>`;
      add.onclick = () => openModal(null); grid.appendChild(add);
    }
    const sel = d.profiles.find((p) => p.id === D.selected) || d.profiles[0];
    $('talkBtnText').textContent = ui('talk_with', { name: sel.name });
    const others = d.profiles.filter((p) => p.id !== sel.id).slice(0, 3);
    $('sayHint').innerHTML = others.length ? `${esc(ui('or_say'))} ${others.map((p) => `<b>“${esc(ui('say_talk_to', { name: p.name }))}”</b>`).join(' / ')}` : '';
  }
  const waveIcon = () => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/></svg>';

  $('talkBtn').onclick = () => { stopListening(); player.stop(); window.SaathiApp.talk(D.selected); };
  $('addVoiceBtn').onclick = () => openModal(null);
  $('addVoiceBtn2').onclick = () => openModal(null);
  $('personalBtn').onclick = () => openPersonal({});

  // ------------------------------------------------------------ personal voice (a loved one's own voice)
  function openPersonal(prefill) {
    stopListening(); player.stop();
    window.SaathiPersonalVoice.open({
      lang: D.lang, elderName: D.data.me.name || '', prefill,
      onRecordStart: () => { stopListening(); player.stop(); },
      onPreview: (voiceId, btn) => previewVoice(voiceId, btn),
      onCreated: async (r) => { D.selected = r.profileId; await load(); },
      onTalk: (pid) => { D.selected = pid; window.SaathiApp.talk(pid); },
      onStandard: () => openModal(null),
    });
  }
  $('pfPersonalBtn').onclick = () => {
    const p = D.edit && D.edit.kind !== 'ai' ? D.edit : null;
    const prefill = { name: $('pfName').value.trim(), relation: $('pfRel').value.trim(), profileId: p ? p.id : null };
    if (D.pfPhoto !== undefined) prefill.photo = D.pfPhoto; else if (p && p.photo) prefill.photo = p.photo;
    closeModal(); openPersonal(prefill);
  };
  $('homeOrb').onclick = () => { player.stop(); listenCommand(); };
  $('helpBtn').onclick = () => openHelp();

  // ------------------------------------------------------------ speaking & listening on the dashboard
  function aiProfile() { return D.data.profiles.find((p) => p.kind === 'ai') || D.data.profiles[0]; }
  async function say(text) {
    const my = ++D.gen; stopListening();
    $('homePrompt').textContent = text; $('homePrompt').classList.remove('pop'); void $('homePrompt').offsetWidth; $('homePrompt').classList.add('pop');
    const p = aiProfile(); const v = p.voice || {};
    let item = { text, lang: bcp(D.lang), rate: (D.data.settings.pace || 0.9) * (v.rate ? v.rate / 0.92 : 1) };
    player.pitch = v.pitch || 1.08; player.preferFemale = v.gender !== 'male'; player.setVolume(D.data.settings.volume || 1);
    if (v.provider !== 'browser') {
      try { const ab = await api('/api/tts', { method: 'POST', body: { text, lang: D.lang, profileId: p.id } }); if (ab) item = ab; } catch (e) { /* phone voice */ }
    }
    if (my !== D.gen) return false;
    $('homeOrb').classList.add('talking');
    await player.playQueue([Promise.resolve(item)]);
    $('homeOrb').classList.remove('talking'); $('homeOrb').style.removeProperty('--talk');
    return my === D.gen;
  }
  player.onLevel = (l) => { $('homeOrb').style.setProperty('--talk', l.toFixed(2)); wave(l); };
  capture.onLevel = (l) => { if (D.listening) wave(l); };
  function wave(l) {
    const bars = $('homeWave').children; const base = [12, 22, 34, 50, 34, 22, 12];
    $('homeWave').classList.add('live');
    for (let i = 0; i < bars.length; i++) bars[i].style.height = `${Math.max(6, base[i] * (0.35 + l * (1.1 + ((i * 37) % 7) / 10)))}px`;
    clearTimeout(wave.t); wave.t = setTimeout(() => { if (!D.listening) { $('homeWave').classList.remove('live'); for (const b of bars) b.style.height = ''; } }, 250);
  }
  function setListening(on) { D.listening = on; $('homeOrb').classList.toggle('active', on); $('orbHint').textContent = on ? ui('listening') : ui('tap_orb'); }
  function stopListening() { capture.stop(); recog.stop(); if (D.listening) setListening(false); }

  async function greet() {
    const name = D.data.me.name;
    const text = name ? I.phrase(D.lang, 'dash_greet', { name }) : I.phrase(D.lang, 'dash_greet_noname');
    if (await say(text)) listenCommand();
  }

  async function listenCommand() {
    if (D.page !== 'home') return;
    const my = D.gen;
    const caps = D.data.capabilities;
    const done = (text) => { setListening(false); if (my === D.gen && text) runCommand(text); };
    if (caps.stt === 'server') {
      try { await capture.init(); micPill('ok'); } catch (e) { micPill('blocked'); return; }
      if (my !== D.gen) return;
      setListening(true);
      capture.start('listen', {
        timeoutMs: 20000,
        onUtterance: async (wav) => { setListening(false); done(await hear(wav)); },
        onDiscard: () => { if (my === D.gen) listenCommand(); },
        onTimeout: () => setListening(false),
      });
    } else if (recog.supported) {
      setListening(true);
      recog.listen(bcp(D.lang), { timeoutMs: 20000, onResult: (t) => done(t), onError: (e) => { setListening(false); if (e === 'not-allowed') micPill('blocked'); } });
    }
  }
  async function hear(wav) {
    const form = new FormData(); form.append('audio', wav, 'speech.wav'); form.append('lang', D.lang);
    try { const r = await fetch('/api/auth/hear', { method: 'POST', body: form }); return r.ok ? (await r.json()).text : ''; } catch (e) { return ''; }
  }

  // Answer to a question we asked ("Shall I change the language to Tamil?")
  async function runCommand(text) {
    if (D.pending) return handlePending(text);
    let r;
    try { r = await api('/api/command', { method: 'POST', body: { text } }); } catch (e) { return say(I.phrase(D.lang, 'net_error')); }
    await execCommand(r);
  }
  async function execCommand(r) {
    switch (r.intent) {
      case 'talk': D.selected = r.profileId; renderHome(); await say(r.reply); return window.SaathiApp.talk(r.profileId);
      case 'open_page': await say(r.reply); return go(r.page);
      case 'add_voice': go('voices'); openModal(null); return say(r.reply);
      case 'change_voice': go('voices', { chooseVoiceFor: r.profileId || D.selected }); return say(r.reply);
      case 'confirm_language': D.pending = { type: 'lang', lang: r.lang }; showHomeChoices('yesno'); if (await say(r.reply)) listenCommand(); return null;
      case 'ask_language': D.pending = { type: 'pick_lang' }; showHomeChoices('lang'); if (await say(r.reply)) listenCommand(); return null;
      case 'ask_profile': if (await say(r.reply)) listenCommand(); return null;
      case 'slower': case 'faster': await saveSettings({ pace: (D.data.settings.pace || 0.9) + (r.intent === 'slower' ? -0.1 : 0.1) }); return say(r.reply);
      case 'louder': case 'softer': await saveSettings({ volume: (D.data.settings.volume || 1) + (r.intent === 'louder' ? 0.3 : -0.3) }); return say(r.reply);
      default: if (await say(r.reply)) listenCommand(); return null;
    }
  }
  async function handlePending(text) {
    const p = D.pending;
    if (p.type === 'pick_lang') {
      const code = I.detectLanguageName(text);
      if (!code) { if (await say(I.phrase(D.lang, 'ask_language'))) listenCommand(); return; }
      D.pending = { type: 'lang', lang: code }; showHomeChoices('yesno');
      if (await say(I.phrase(D.lang, 'confirm_lang', { lang: I.LANGS[code].native }))) listenCommand();
      return;
    }
    if (p.type === 'lang') {
      const yn = I.yesNo(text);
      if (!yn) { if (await say(I.phrase(D.lang, 'yes_no_hint'))) listenCommand(); return; }
      D.pending = null; showHomeChoices(null);
      if (yn === 'yes') { await saveSettings({ lang: p.lang }); return say(I.phrase(p.lang, 'lang_set')); }
      return say(I.phrase(D.lang, 'login_later'));
    }
  }
  function showHomeChoices(kind) {
    const box = $('homeChoices'); box.innerHTML = ''; box.hidden = !kind;
    const add = (label, send) => { const b = document.createElement('button'); b.textContent = label; b.onclick = () => { stopListening(); player.stop(); runCommand(send); }; box.appendChild(b); };
    if (kind === 'yesno') { add(ui('yes'), I.ui(D.lang, 'yes')); add(ui('no'), I.ui(D.lang, 'no')); }
    if (kind === 'lang') for (const c of ['kn', 'hi', 'ta', 'te', 'en']) add(I.LANGS[c].native, I.LANGS[c].name);
  }

  // ------------------------------------------------------------ voice previews
  let previewing = null;
  async function previewVoice(voiceId, btn) {
    stopListening(); player.stop(); D.gen++;
    if (previewing) previewing.classList.remove('playing');
    previewing = btn; if (btn) btn.classList.add('playing');
    try {
      const r = await fetch(`/api/voices/preview?voiceId=${encodeURIComponent(voiceId)}&lang=${D.lang}`, { headers: { 'x-device-token': token() } });
      if (!r.ok) throw new Error('preview');
      if ((r.headers.get('content-type') || '').includes('json')) {
        const j = await r.json();
        player.pitch = j.pitch; player.preferFemale = j.gender !== 'male';
        await player.playQueue([Promise.resolve({ text: j.text, lang: bcp(D.lang), rate: j.rate })]);
      } else await player.playQueue([r.arrayBuffer()]);
    } catch (e) { /* ignore */ }
    if (btn) btn.classList.remove('playing');
  }

  // ------------------------------------------------------------ Voice Profiles page
  function renderManage() {
    const grid = $('manageGrid'); grid.innerHTML = '';
    for (const p of D.data.profiles) {
      const card = document.createElement('div'); card.className = 'pcard manage';
      card.innerHTML = `${avatar(p)}<b>${esc(p.name)}</b><small>${esc(relLabel(p))}</small>
        <span class="tag ${p.voiceType}">${esc(p.voiceName || '')}</span>
        <span class="row-btns"><button class="mini pv">${waveIcon()}</button><button class="mini edit">${esc(ui('edit'))}</button></span>`;
      card.querySelector('.pv').onclick = (e) => previewVoice(p.voiceId, e.currentTarget);
      card.querySelector('.edit').onclick = () => openModal(p);
      grid.appendChild(card);
    }
    const sel = $('libFor'); const keep = sel.value || String(D.selected);
    sel.innerHTML = D.data.profiles.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join('');
    sel.value = D.data.profiles.some((p) => String(p.id) === keep) ? keep : String(D.data.profiles[0].id);
  }
  $('libFor').onchange = () => renderLibrary();

  function filterChips(box, current, onPick) {
    box.innerHTML = '';
    for (const [k, label] of [['all', ui('all')], ['female', ui('female')], ['male', ui('male')], ['personal', ui('personal_voice')]]) {
      const b = document.createElement('button'); b.textContent = label; b.className = 'chip' + (current === k ? ' on' : '');
      b.onclick = () => onPick(k); box.appendChild(b);
    }
  }
  function voiceCard(v, selected, onUse) {
    const el = document.createElement('div');
    el.className = 'vcard' + (selected ? ' selected' : '') + (v.type === 'personal' ? ' personal' : '');
    const icon = v.type === 'personal' ? '💗' : v.gender === 'male' ? '👨' : '👩';
    const unusable = v.type === 'personal' && !v.usable;
    el.innerHTML = `<span class="vicon" aria-hidden="true">${icon}</span>
      <span class="vtext"><b>${esc(v.name)}${v.recommended ? ' ⭐' : ''}</b><small>${esc(v.style)}</small>
      <span class="vmeta"><span class="tag ${v.type}">${esc(v.type === 'personal' ? ui('personal_voice') : ui('standard_voice'))}</span> ${v.langs.map((l) => I.LANGS[l].native).join(' · ')}</span></span>
      <span class="vbtns"><button class="mini pv" aria-label="${esc(ui('preview'))}">▶</button>
      <button class="mini use" ${unusable ? 'disabled' : ''}>${esc(selected ? ui('in_use') : ui('use_voice_btn'))}</button></span>`;
    el.querySelector('.pv').onclick = (e) => previewVoice(v.id, e.currentTarget);
    el.querySelector('.use').onclick = () => onUse(v);
    return el;
  }
  function visibleVoices(filter) {
    return D.data.catalog.filter((v) => filter === 'all' || (filter === 'personal' ? v.type === 'personal' : v.gender === filter && v.type !== 'personal'));
  }
  function renderLibrary() {
    filterChips($('libFilter'), D.libFilter, (k) => { D.libFilter = k; renderLibrary(); });
    const pid = Number($('libFor').value) || D.selected;
    const prof = D.data.profiles.find((p) => p.id === pid) || D.data.profiles[0];
    const grid = $('libGrid'); grid.innerHTML = '';
    for (const v of visibleVoices(D.libFilter)) {
      grid.appendChild(voiceCard(v, v.id === prof.voiceId, async () => {
        await api(`/api/profiles/${prof.id}`, { method: 'PATCH', body: { voiceId: v.id } });
        await load(); say(I.phrase(D.lang, 'voice_set', { name: prof.name }));
      }));
    }
    const caps = D.data.capabilities;
    $('libNote').textContent = (caps.tts === 'browser' ? `${ui('needs_key', { key: 'OPENAI_API_KEY / SARVAM_API_KEY' })} — natural AI voices. ` : '') + ui('personal_hint');
  }

  // ------------------------------------------------------------ Add / edit companion (photo, name, relation, voice)
  function openModal(p) {
    stopListening();
    D.edit = p; D.pfPhoto = undefined; D.pfVoice = p ? p.voiceId : (D.data.catalog.find((v) => v.recommended) || D.data.catalog[0]).id;
    $('modalTitle').textContent = p ? `${ui('edit')} · ${p.name}` : ui('new_profile');
    $('pfName').value = p ? p.name : ''; $('pfRel').value = p ? (p.kind === 'ai' ? ui('ai_friend') : p.relation || '') : '';
    $('pfPhotoImg').hidden = !(p && p.photo); $('pfPhotoPh').hidden = !!(p && p.photo); if (p && p.photo) $('pfPhotoImg').src = p.photo;
    $('pfDelete').hidden = !p || D.data.profiles.length <= 1; $('pfDelete').textContent = ui('delete');
    $('pfSave').textContent = ui('save'); $('pfMsg').textContent = '';
    $('pfPersonalHint').textContent = ui('personal_hint');
    $('pfPersonalBtn').hidden = !!(p && p.kind === 'ai');
    renderPfVoices();
    $('modal').hidden = false;
    setTimeout(() => $('pfName').focus({ preventScroll: true }), 50);
  }
  function renderPfVoices() {
    filterChips($('pfFilter'), D.pfFilter, (k) => { D.pfFilter = k; renderPfVoices(); });
    const grid = $('pfVoices'); grid.innerHTML = '';
    for (const v of visibleVoices(D.pfFilter)) grid.appendChild(voiceCard(v, v.id === D.pfVoice, () => { D.pfVoice = v.id; renderPfVoices(); }));
  }
  function closeModal() { $('modal').hidden = true; $('helpModal').hidden = true; }
  $('modalClose').onclick = closeModal;
  document.querySelectorAll('[data-close]').forEach((b) => { b.onclick = closeModal; });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });

  // Photo: resized on the phone to 256×256 so it stays small and private.
  $('pfPhoto').onchange = async () => {
    const f = $('pfPhoto').files[0]; if (!f) return;
    try {
      const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(f); });
      const c = document.createElement('canvas'); c.width = c.height = 256;
      const s = Math.min(img.width, img.height);
      c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 256, 256);
      D.pfPhoto = c.toDataURL('image/jpeg', 0.82);
      $('pfPhotoImg').src = D.pfPhoto; $('pfPhotoImg').hidden = false; $('pfPhotoPh').hidden = true;
    } catch (e) { $('pfMsg').textContent = 'Could not read that photo.'; }
  };
  // 🎤 next to a field: say it instead of typing
  document.querySelectorAll('.mini-mic').forEach((b) => {
    b.onclick = async () => {
      b.classList.add('playing');
      const text = await listenOnce();
      b.classList.remove('playing');
      if (text) $(b.dataset.fill).value = text.replace(/[.।!?]+$/, '').trim().slice(0, 40);
    };
  });
  function listenOnce() {
    return new Promise(async (resolve) => {
      if (D.data.capabilities.stt === 'server') {
        try { await capture.init(); } catch (e) { return resolve(''); }
        capture.start('listen', { timeoutMs: 12000, onUtterance: async (wav) => resolve(await hear(wav)), onDiscard: () => resolve(''), onTimeout: () => resolve('') });
      } else if (recog.supported) recog.listen(bcp(D.lang), { timeoutMs: 12000, onResult: (t) => resolve(t || ''), onError: () => resolve('') });
      else resolve('');
    });
  }
  $('pfSave').onclick = async () => {
    const name = $('pfName').value.trim(); const rel = $('pfRel').value.trim();
    if (!name) { $('pfMsg').textContent = `${ui('name')}?`; $('pfName').focus(); return; }
    const isAI = rel.toLowerCase() === 'ai friend' || rel === ui('ai_friend');
    const body = { name, relation: isAI ? 'AI friend' : rel, kind: isAI ? 'ai' : 'family', voiceId: D.pfVoice };
    if (D.pfPhoto !== undefined) body.photo = D.pfPhoto;
    try {
      const r = D.edit ? await api(`/api/profiles/${D.edit.id}`, { method: 'PATCH', body }) : await api('/api/profiles', { method: 'POST', body });
      D.selected = r.profile.id; closeModal(); await load();
      say(I.phrase(D.lang, 'voice_set', { name }));
    } catch (e) { $('pfMsg').textContent = e.data && e.data.error === 'photo_too_large' ? 'Photo is too large.' : 'Could not save. Please try again.'; }
  };
  let delArmed = 0;
  $('pfDelete').onclick = async () => {
    const personal = D.edit && String(D.edit.voiceId).startsWith('clone:');
    if (Date.now() - delArmed > 4000) { delArmed = Date.now(); $('pfDelete').textContent = ui('tap_again'); $('pfMsg').textContent = personal ? ui('del_voice_warn') : ''; return; }
    await api(`/api/profiles/${D.edit.id}`, { method: 'DELETE' }).catch(() => {});
    closeModal(); load();
  };

  // ------------------------------------------------------------ Conversations
  async function renderConversations() {
    const chips = $('convChips'); chips.innerHTML = '';
    const add = (label, pid) => { const b = document.createElement('button'); b.className = 'chip' + (D.convFilter === pid ? ' on' : ''); b.textContent = label; b.onclick = () => { D.convFilter = pid; renderConversations(); }; chips.appendChild(b); };
    add(ui('all'), null);
    for (const p of D.data.profiles) add(p.name, p.id);
    $('convDetail').hidden = true;
    let r; try { r = await api(`/api/conversations${D.convFilter ? `?profileId=${D.convFilter}` : ''}`); } catch (e) { return; }
    const list = $('convList'); list.innerHTML = '';
    if (!r.sessions.length) { list.innerHTML = `<p class="small">${esc(ui('no_conversations'))}</p>`; return; }
    for (const s of r.sessions) {
      const p = D.data.profiles.find((x) => x.id === s.profileId) || { name: 'Saathi', kind: 'ai' };
      const row = document.createElement('button'); row.className = 'conv';
      row.innerHTML = `${avatar(p, 'sm')}<span><b>${esc(p.name)}</b> <small>${new Date(s.startedAt).toLocaleString(bcp(D.lang), { dateStyle: 'medium', timeStyle: 'short' })} · ${esc(ui('messages_n', { n: s.messages }))}</small>
        <em>${esc(s.summary || s.firstLine || '')}</em></span>`;
      row.onclick = () => openConversation(s.id, p);
      list.appendChild(row);
    }
  }
  async function openConversation(sid, p) {
    const r = await api(`/api/conversations/${sid}`).catch(() => null); if (!r) return;
    const box = $('convDetail'); box.hidden = false;
    box.innerHTML = `<h3>${esc(p.name)} · ${new Date(r.session.startedAt).toLocaleString(bcp(D.lang), { dateStyle: 'medium', timeStyle: 'short' })}</h3>` +
      r.messages.map((m) => `<p class="msg ${m.role}"><span>${esc(m.role === 'user' ? ui('you') : p.name)}</span>${esc(m.text)}</p>`).join('');
    box.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // ------------------------------------------------------------ Memories
  async function renderMemories() {
    let r; try { r = await api('/api/memory'); } catch (e) { return; }
    const item = (text, del) => { const li = document.createElement('li'); li.innerHTML = `<span>${esc(text)}</span>`; const b = document.createElement('button'); b.textContent = '✕'; b.setAttribute('aria-label', ui('delete')); b.onclick = async () => { await api(del, { method: 'DELETE' }).catch(() => {}); li.remove(); }; li.appendChild(b); return li; };
    $('factList').innerHTML = ''; $('sumList').innerHTML = '';
    if (!r.facts.length) $('factList').innerHTML = '<li><span>—</span></li>';
    for (const f of r.facts) $('factList').appendChild(item(f.value, `/api/memory/fact/${f.id}`));
    for (const s of r.summaries) $('sumList').appendChild(item(`${new Date(s.created_at).toLocaleDateString(bcp(D.lang))} — ${s.summary}`, `/api/memory/summary/${s.id}`));
  }
  let forgetArmed = 0;
  $('forgetAllBtn').onclick = async () => {
    if (Date.now() - forgetArmed > 5000) { forgetArmed = Date.now(); $('forgetAllBtn').textContent = ui('tap_again'); return; }
    await api('/api/memory', { method: 'DELETE' }).catch(() => {});
    forgetArmed = 0; $('forgetAllBtn').textContent = ui('forget_all'); renderMemories();
  };

  // ------------------------------------------------------------ Settings
  function renderSettings() {
    const s = D.data.settings;
    $('nameInput').value = D.data.me.name || '';
    const langs = $('setLangs'); langs.innerHTML = '';
    for (const c of ['kn', 'hi', 'ta', 'te', 'en']) { const b = document.createElement('button'); b.textContent = I.LANGS[c].native; b.className = D.lang === c ? 'on' : ''; b.onclick = () => saveSettings({ lang: c }); langs.appendChild(b); }
    $('paceOut').textContent = `${Math.round((s.pace || 0.9) * 100)}%`;
    $('volOut').textContent = `${Math.round((s.volume || 1) * 100)}%`;
    document.querySelectorAll('[data-act="listen"]').forEach((b) => b.classList.toggle('on', b.dataset.v === s.listenMode));
    document.querySelector('[data-act="patience"]').classList.toggle('on', localStorage.getItem('saathi.patience') === 'long');
    const typing = localStorage.getItem('saathi.type') === '1';
    $('typeSetBtn').textContent = typing ? ui('use_voice') : ui('type_instead'); $('typeSetBtn').classList.toggle('on', typing);
    $('famHint').textContent = ui('family_hint', { url: `${location.origin}/family` });
    $('famCode').textContent = D.data.me.pairingCode;
    $('shareSetBtn').textContent = D.data.me.shareWithFamily ? `✅ ${ui('share_on')}` : `🔒 ${ui('share_off')}`;
    $('logoutBtn2').textContent = ui('logout');
    $('versionNote').textContent = `Saathi v${D.data.version}${D.data.me.phone ? ` · ${D.data.me.phone}` : ''}`;
  }
  async function saveSettings(body) {
    try {
      await api('/api/settings', { method: 'POST', body });
      await load();
      micPill(D.mic);
    } catch (e) { /* offline */ }
  }
  document.querySelector('#page-settings').addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const s = D.data.settings; const v = b.dataset.v;
    switch (b.dataset.act) {
      case 'pace': return saveSettings({ pace: Math.round(((s.pace || 0.9) + Number(v)) * 100) / 100 });
      case 'volume': return saveSettings({ volume: Math.round(((s.volume || 1) + Number(v)) * 100) / 100 });
      case 'listen': return saveSettings({ listenMode: v });
      case 'patience': localStorage.setItem('saathi.patience', localStorage.getItem('saathi.patience') === 'long' ? 'normal' : 'long'); return renderSettings();
      case 'type': localStorage.setItem('saathi.type', localStorage.getItem('saathi.type') === '1' ? '0' : '1'); return renderSettings();
      case 'share': return saveSettings({ shareWithFamily: !D.data.me.shareWithFamily });
      default: return null;
    }
  });
  $('nameForm').onsubmit = async (e) => { e.preventDefault(); const n = $('nameInput').value.trim(); if (!n) return; await api('/api/me/name', { method: 'POST', body: { name: n } }).catch(() => {}); load(); };
  $('logoutBtn2').onclick = () => window.SaathiApp.logout();
  $('dLang').onchange = () => saveSettings({ lang: $('dLang').value });

  // ------------------------------------------------------------ help & mic status
  function openHelp() {
    const box = $('helpContacts'); box.innerHTML = '';
    for (const c of D.data.contacts) { const a = document.createElement('a'); a.className = 'em em-green'; a.href = `tel:${c.phone}`; a.textContent = `📞 ${c.name}${c.relation ? ` (${c.relation})` : ''}`; box.appendChild(a); }
    $('helpModal').hidden = false;
  }
  function micPill(state) {
    D.mic = state || 'off';
    $('dMicPill').className = `pill mic-pill ${D.mic}`;
    $('dMicText').textContent = ui(D.mic === 'ok' ? 'mic_ok' : D.mic === 'blocked' ? 'mic_blocked' : 'mic_off');
  }
  (async () => {
    try { const p = await navigator.permissions.query({ name: 'microphone' }); micPill(p.state === 'granted' ? 'ok' : p.state === 'denied' ? 'blocked' : 'off'); p.onchange = () => micPill(p.state === 'granted' ? 'ok' : p.state === 'denied' ? 'blocked' : 'off'); } catch (e) { micPill('off'); }
  })();

  window.SaathiDash = { enter, hide, go, showTalk, reload: load };
})();
