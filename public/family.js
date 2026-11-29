(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  let token = localStorage.getItem('saathi.family');
  let overview = null;

  const PASSAGES = {
    en: 'Good morning! I hope you slept well. The weather is pleasant today, so maybe sit in the balcony with a cup of filter coffee. Did you water the tulsi plant? I still remember the stories you told us about walking to school with your friends. Please eat on time and take your medicines. We will talk again this evening. Take care.',
    hi: 'सुप्रभात! आशा है आपको अच्छी नींद आई होगी। आज मौसम बहुत सुहाना है, बालकनी में बैठकर एक कप चाय पीजिए। क्या आपने तुलसी को पानी दिया? मुझे आज भी याद है, आप हमें अपने स्कूल के दिनों की कहानियाँ सुनाया करते थे। समय पर खाना खाइए और दवाई लेना मत भूलिए। शाम को फिर बात करेंगे। अपना ख़याल रखिए।',
    kn: 'ಶುಭೋದಯ! ಚೆನ್ನಾಗಿ ನಿದ್ದೆ ಬಂತಾ? ಇವತ್ತು ಹವಾಮಾನ ತುಂಬಾ ಚೆನ್ನಾಗಿದೆ, ಬಾಲ್ಕನಿಯಲ್ಲಿ ಕೂತು ಒಂದು ಲೋಟ ಫಿಲ್ಟರ್ ಕಾಫಿ ಕುಡಿಯಿರಿ. ತುಳಸಿ ಗಿಡಕ್ಕೆ ನೀರು ಹಾಕಿದ್ರಾ? ನೀವು ನಿಮ್ಮ ಶಾಲೆಯ ದಿನಗಳ ಕಥೆಗಳನ್ನು ಹೇಳುತ್ತಿದ್ದದ್ದು ನನಗೆ ಇನ್ನೂ ನೆನಪಿದೆ. ಸಮಯಕ್ಕೆ ಸರಿಯಾಗಿ ಊಟ ಮಾಡಿ, ಮಾತ್ರೆ ತೆಗೆದುಕೊಳ್ಳಿ. ಸಂಜೆ ಮತ್ತೆ ಮಾತಾಡೋಣ. ಆರೋಗ್ಯ ನೋಡಿಕೊಳ್ಳಿ.',
    ta: 'காலை வணக்கம்! நன்றாகத் தூங்கினீர்களா? இன்று வானிலை மிகவும் இனிமையாக இருக்கிறது, பால்கனியில் உட்கார்ந்து ஒரு டம்ளர் ஃபில்டர் காபி குடியுங்கள். துளசிச் செடிக்குத் தண்ணீர் ஊற்றினீர்களா? நீங்கள் உங்கள் பள்ளி நாட்களின் கதைகளைச் சொன்னது எனக்கு இன்னும் நினைவிருக்கிறது. நேரத்துக்குச் சாப்பிடுங்கள், மாத்திரைகளை மறக்காமல் எடுத்துக்கொள்ளுங்கள். மாலையில் மீண்டும் பேசலாம். உடம்பைப் பார்த்துக்கொள்ளுங்கள்.',
    te: 'శుభోదయం! బాగా నిద్రపట్టిందా? ఈ రోజు వాతావరణం చాలా బాగుంది, బాల్కనీలో కూర్చుని ఒక గ్లాసు ఫిల్టర్ కాఫీ తాగండి. తులసి మొక్కకి నీళ్ళు పోశారా? మీరు మీ స్కూల్ రోజుల కథలు చెప్పేవారు, అవి నాకు ఇంకా గుర్తున్నాయి. సమయానికి భోజనం చేయండి, మందులు మర్చిపోకండి. సాయంత్రం మళ్ళీ మాట్లాడుకుందాం. ఆరోగ్యం జాగ్రత్త.',
  };

  async function api(path, { method = 'GET', body, form } = {}) {
    const headers = { 'x-family-token': token || '' };
    if (body) headers['content-type'] = 'application/json';
    const r = await fetch(path, { method, headers, body: form || (body ? JSON.stringify(body) : undefined) });
    const ct = r.headers.get('content-type') || '';
    const data = ct.includes('json') ? await r.json() : await r.arrayBuffer();
    if (!r.ok) { const e = new Error((data && data.message) || (data && data.error) || 'Request failed'); e.data = data; e.status = r.status; throw e; }
    return data;
  }
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const when = (t) => (t ? new Date(t).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : 'never');

  // ------------------------------------------------ pairing
  $('pairBtn').onclick = async () => {
    try {
      const r = await fetch('/api/family/pair', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code: $('code').value }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error === 'wrong_code' ? 'That code did not match. Check the code on their phone.' : 'Could not connect.');
      token = j.familyToken; localStorage.setItem('saathi.family', token); load();
    } catch (e) { $('pairMsg').innerHTML = `<span class="err">${esc(e.message)}</span>`; }
  };

  async function load() {
    try { overview = await api('/api/family/overview'); } catch (e) {
      if (e.status === 401) { localStorage.removeItem('saathi.family'); token = null; }
      $('pairBox').hidden = false; $('app').hidden = true; return;
    }
    $('pairBox').hidden = true; $('app').hidden = false;
    const el = overview.elder;
    $('elderTitle').textContent = el.callName || el.name ? `${el.callName || el.name}'s Saathi` : 'Your family member\'s Saathi';
    $('elderInfo').textContent = `Language: ${(window.SAATHI_I18N.LANGS[el.lang] || {}).name || el.lang} · Companion: ${el.companionName || 'Saathi'} · Last talked: ${when(el.lastSeen)}${el.onboarded ? '' : ' · Setup not finished yet'}`;
    const real = overview.safety.filter((s) => !s.level.endsWith('_possible'));
    $('alerts').innerHTML = real.length ? `<p class="err">Safety alerts: ${real.slice(0, 5).map((s) => `${esc(s.level.replace('_', ' '))} on ${when(s.at)}${s.alerted ? ' (family messaged)' : ''}`).join('; ')}</p>` : '';
    $('pinSec').hidden = !el.hasLogin;
    renderContacts(); renderVoices(); renderShared(); updateStatement();
  }

  // ------------------------------------------------ contacts & notes
  function renderContacts() {
    const ul = $('contacts'); ul.innerHTML = '';
    if (!overview.contacts.length) ul.innerHTML = '<li class="muted">No contacts yet.</li>';
    for (const c of overview.contacts) {
      const li = document.createElement('li');
      li.innerHTML = `<span><b>${esc(c.name)}</b> ${c.relation ? '(' + esc(c.relation) + ')' : ''} · ${esc(c.phone)}${c.is_primary ? ' · main' : ''}${c.alert_on_emergency ? ' · alerts on' : ''}</span>`;
      const b = document.createElement('button'); b.className = 'danger'; b.textContent = 'Remove';
      b.onclick = async () => { await api('/api/family/contacts/' + c.id, { method: 'DELETE' }); load(); };
      li.appendChild(b); ul.appendChild(li);
    }
  }
  $('addContact').onclick = async () => {
    try {
      await api('/api/family/contacts', { method: 'POST', body: { name: $('cName').value, relation: $('cRel').value, phone: $('cPhone').value, isPrimary: $('cPrimary').checked, alertOnEmergency: $('cAlert').checked } });
      ['cName', 'cRel', 'cPhone'].forEach((id) => { $(id).value = ''; });
      $('contactMsg').innerHTML = '<span class="ok">Saved</span>'; load();
    } catch (e) { $('contactMsg').innerHTML = `<span class="err">Please enter a name and a valid phone number.</span>`; }
  };
  $('resetPin').onclick = async () => {
    try {
      await api('/api/family/reset-pin', { method: 'POST', body: { pin: $('newPin').value.trim() } });
      $('newPin').value = ''; $('pinMsg').innerHTML = '<span class="ok">New PIN saved. Logins are unlocked.</span>';
    } catch (e) {
      const msg = { weak_pin: 'That PIN is too easy to guess.', bad_pin: 'Please enter exactly 4 digits.', no_login_yet: 'They have not created a login yet.' }[e.data && e.data.error] || 'Could not save.';
      $('pinMsg').innerHTML = `<span class="err">${msg}</span>`;
    }
  };
  $('addFact').onclick = async () => {
    const v = $('factText').value.trim(); if (!v) return;
    await api('/api/family/facts', { method: 'POST', body: { value: v } });
    $('factText').value = ''; $('factMsg').innerHTML = '<span class="ok">Saathi will remember this.</span>';
  };

  function renderShared() {
    $('sharedSec').hidden = !overview.shared; $('privacyNote').hidden = overview.shared;
    if (!overview.shared) return;
    $('facts').innerHTML = (overview.facts || []).map((f) => `<li><span>${esc(f.value)}</span></li>`).join('') || '<li class="muted">Nothing yet.</li>';
    $('summaries').innerHTML = (overview.summaries || []).map((s) => `<li><span>${when(s.created_at)} — ${esc(s.summary)}</span></li>`).join('') || '<li class="muted">No conversations yet.</li>';
  }

  // ------------------------------------------------ familiar voice
  let vinfo = null; let phraseIdx = 0;
  async function renderVoices() {
    try { vinfo = await api('/api/family/personal-voice/info?lang=' + (overview.elder.lang || 'en')); } catch (e) { vinfo = { available: false, message: 'Could not check the voice service.' }; }
    const ok = !!vinfo.available;
    $('voiceDisabled').hidden = false;
    $('voiceDisabled').innerHTML = ok ? `Voice service: <b>${vinfo.engine === 'openai' ? 'OpenAI custom voices' : 'ElevenLabs'}</b>.` : esc(vinfo.message || 'Personal voices are not switched on for this server.');
    $('voiceFlow').querySelectorAll('button, input, select').forEach((x) => { x.disabled = !ok; });
    updateStatement();
    const ul = $('voices'); ul.innerHTML = '';
    for (const v of overview.voices.filter((x) => x.status === 'active')) {
      const status = (v.provider === 'openai' ? 'OpenAI · ' : 'ElevenLabs · ') + (v.elderAccepted === 1 ? 'in use' : v.elderAccepted === 0 ? 'they chose the standard voice' : 'waiting for them to say yes');
      const li = document.createElement('li');
      li.innerHTML = `<span><b>${esc(v.ownerName)}</b>'s voice · ${status} · created ${when(v.createdAt)}</span>`;
      const p = document.createElement('button'); p.className = 'secondary'; p.textContent = '▶ Preview';
      p.onclick = async () => { const ab = await api(`/api/family/voice/${v.id}/preview`, { method: 'POST' }); new Audio(URL.createObjectURL(new Blob([ab], { type: 'audio/mpeg' }))).play(); };
      const d = document.createElement('button'); d.className = 'danger'; d.textContent = 'Withdraw & delete';
      d.onclick = async () => { if (!confirm('Delete this voice permanently? Saathi will go back to a standard voice.')) return; await api(`/api/family/voice/${v.id}`, { method: 'DELETE' }); load(); };
      li.append(p, d); ul.appendChild(li);
    }
  }

  // OpenAI needs one of its own consent sentences read exactly; ElevenLabs uses Saathi's statement.
  function consentChoice() {
    if (!vinfo || !vinfo.consent) return null;
    const c = vinfo.consent; const o = c.options[phraseIdx] || c.selected;
    const owner = $('vOwner').value.trim() || '[your name]';
    return { language: o.language, text: c.kind === 'statement' ? o.text.split('{owner}').join(owner) : o.text, kind: c.kind };
  }
  async function updateStatement() {
    const ch = consentChoice();
    if (!ch) { try { const r = await api('/api/family/consent-statement?owner=' + encodeURIComponent($('vOwner').value.trim() || '[your name]')); $('statement').textContent = r.statement; } catch (e) { /* ignore */ } return; }
    $('statement').textContent = ch.text;
    $('readNote').textContent = ch.kind === 'phrase' ? 'Read this aloud exactly as written. OpenAI checks the words, and checks that it is the same person as your voice recording.' : 'Read this aloud. The recording is kept as a record of your consent.';
    const opts = vinfo.consent.options;
    $('phraseLangs').innerHTML = opts.length > 1 ? opts.map((o, i) => `<button class="secondary" data-pi="${i}" ${i === phraseIdx ? 'disabled' : ''}>${esc(((window.SAATHI_I18N.LANGS[o.language.slice(0, 2)] || {}).name) || o.language)}</button>`).join(' ') : '';
    $('phraseLangs').querySelectorAll('[data-pi]').forEach((b) => { b.onclick = () => { phraseIdx = Number(b.dataset.pi); updateStatement(); }; });
  }
  $('vOwner').addEventListener('input', () => { clearTimeout(updateStatement.t); updateStatement.t = setTimeout(updateStatement, 300); });
  $('passLang').onchange = () => { $('passage').textContent = PASSAGES[$('passLang').value]; };

  // Recording helper: MediaRecorder → WAV (22.05 kHz mono) so the cloning service accepts it everywhere.
  function recorder(button, info, onDone) {
    let rec = null; let chunks = []; let started = 0; let tick = null;
    button.onclick = async () => {
      if (rec) { rec.stop(); return; }
      let stream;
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true } }); }
      catch (e) { info.innerHTML = '<span class="err">Microphone permission is needed.</span>'; return; }
      chunks = []; rec = new MediaRecorder(stream);
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      rec.onstop = async () => {
        clearInterval(tick); stream.getTracks().forEach((t) => t.stop());
        const secs = (Date.now() - started) / 1000; rec = null;
        button.textContent = '● Record again'; button.classList.add('rec');
        try { onDone(await toWav(new Blob(chunks, { type: chunks[0] && chunks[0].type })), secs); }
        catch (e) { info.innerHTML = '<span class="err">Could not read the recording. Try again.</span>'; }
      };
      rec.start(); started = Date.now();
      button.textContent = '■ Stop'; button.classList.remove('rec');
      tick = setInterval(() => { info.textContent = `Recording… ${Math.round((Date.now() - started) / 1000)} s`; }, 500);
    };
  }
  async function toWav(blob) {
    const ab = await blob.arrayBuffer();
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const decoded = await ctx.decodeAudioData(ab); ctx.close();
    const rate = 22050;
    const off = new OfflineAudioContext(1, Math.ceil(decoded.duration * rate), rate);
    const src = off.createBufferSource(); src.buffer = decoded; src.connect(off.destination); src.start();
    const out = await off.startRendering();
    return window.SaathiAudio.encodeWAV([out.getChannelData(0)], rate);
  }

  let consentBlob = null; let consentSecs = 0; const samples = [];
  recorder($('recConsent'), $('consentInfo'), (wav, secs) => {
    consentBlob = wav; consentSecs = secs;
    $('consentInfo').innerHTML = secs < 6 ? '<span class="err">Too short — please read the whole statement.</span>' : `<span class="ok">Recorded ${Math.round(secs)} s</span>`;
    $('consentPlay').src = URL.createObjectURL(wav); $('consentPlay').hidden = false;
  });
  recorder($('recSample'), $('sampleInfo'), (wav, secs) => { samples.push({ blob: wav, secs, name: `sample-${samples.length + 1}.wav` }); renderSamples(); });
  $('upload').onchange = async () => {
    for (const f of $('upload').files) {
      let secs = 0;
      try { const a = new Audio(URL.createObjectURL(f)); await new Promise((r) => { a.onloadedmetadata = r; a.onerror = r; }); secs = a.duration || 0; } catch (e) { /* ignore */ }
      samples.push({ blob: f, secs, name: f.name });
    }
    renderSamples();
  };
  function renderSamples() {
    const total = samples.reduce((a, s) => a + s.secs, 0);
    $('sampleInfo').innerHTML = total < 30 ? `${Math.round(total)} s so far — at least 30 s needed, 2–3 minutes is best.` : `<span class="ok">${Math.round(total)} s recorded</span>`;
    $('samples').innerHTML = '';
    samples.forEach((s, i) => {
      const li = document.createElement('li'); li.innerHTML = `<span>${esc(s.name)} · ${Math.round(s.secs)} s</span>`;
      const b = document.createElement('button'); b.className = 'danger'; b.textContent = 'Remove'; b.onclick = () => { samples.splice(i, 1); renderSamples(); };
      li.appendChild(b); $('samples').appendChild(li);
    });
  }

  $('createVoice').onclick = async () => {
    const checks = {}; document.querySelectorAll('[data-c]').forEach((c) => { checks[c.dataset.c] = c.checked; });
    const problems = [];
    if (!$('vOwner').value.trim()) problems.push('enter your name');
    if (Object.values(checks).some((v) => !v)) problems.push('tick all five permission boxes');
    if (!consentBlob || consentSecs < 6) problems.push('record yourself reading the permission statement');
    const total = samples.reduce((a, s) => a + s.secs, 0);
    if (total < 30) problems.push('record at least 30 seconds of your voice');
    if (problems.length) { $('voiceMsg').innerHTML = `<span class="err">Please ${problems.join(', ')}.</span>`; return; }
    $('createVoice').disabled = true; $('voiceMsg').textContent = 'Checking the recordings…';
    let prepared;
    try { prepared = await window.SaathiAudio.prepareVoiceAudio(samples.map((s) => s.blob), { maxSeconds: (vinfo && vinfo.limits && vinfo.limits.maxSeconds) || 225 }); }
    catch (e) { $('voiceMsg').innerHTML = '<span class="err">One of the files could not be read. Remove it and try again.</span>'; $('createVoice').disabled = false; return; }
    const ch = consentChoice() || { language: 'en', text: $('statement').textContent };
    const form = new FormData();
    form.append('ownerName', $('vOwner').value.trim()); form.append('ownerRelation', $('vRel').value.trim());
    form.append('checkboxes', JSON.stringify(checks)); form.append('samplesSeconds', String(Math.round(prepared.speechSeconds)));
    form.append('consentLanguage', ch.language); form.append('consentText', ch.text);
    form.append('consent', consentBlob, 'consent.wav');
    form.append('sample', prepared.wav, 'sample.wav');
    $('voiceMsg').textContent = 'Creating the voice… this can take up to a minute.';
    try { const r = await api('/api/family/voice', { method: 'POST', form }); $('voiceMsg').innerHTML = `<span class="ok">${esc(r.message)}</span>`; load(); }
    catch (e) { $('voiceMsg').innerHTML = `<span class="err">${esc(e.message)}</span>`; }
    finally { $('createVoice').disabled = false; }
  };

  $('passage').textContent = PASSAGES.kn;
  if (token) load();
})();
