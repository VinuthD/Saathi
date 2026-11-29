/* Saathi audio layer: microphone capture with voice-activity detection (VAD), barge-in,
 * WAV encoding, and an interruptible playback queue. No external libraries. */
(function () {
  'use strict';

  let ctx = null;
  function audioContext() {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    return ctx;
  }
  async function unlock() { // must be called from a tap (browser autoplay rules)
    const c = audioContext();
    if (c.state === 'suspended') await c.resume();
    const b = c.createBuffer(1, 1, 22050); const s = c.createBufferSource(); s.buffer = b; s.connect(c.destination); s.start(0);
  }

  // AudioWorklet: band-limits, measures energy per 20 ms frame, and down-samples to 16 kHz PCM.
  const WORKLET = `
  class Tap extends AudioWorkletProcessor {
    constructor() { super(); this.ratio = sampleRate / 16000; this.acc = []; this.pos = 0; this.frame = new Float32Array(320); this.n = 0; this.sum = 0; }
    process(inputs) {
      const ch = inputs[0] && inputs[0][0];
      if (!ch) return true;
      for (let i = 0; i < ch.length; i++) {
        this.pos += 1;
        if (this.pos >= this.ratio) { this.pos -= this.ratio; const v = ch[i]; this.frame[this.n++] = v; this.sum += v * v;
          if (this.n === 320) { this.port.postMessage({ rms: Math.sqrt(this.sum / 320), pcm: this.frame.slice(0) }); this.n = 0; this.sum = 0; } }
      }
      return true;
    }
  }
  registerProcessor('saathi-tap', Tap);`;

  class Capture {
    constructor(opts = {}) {
      this.opts = Object.assign({ endSilenceMs: 1700, minSpeechMs: 350, maxUtteranceMs: 25000, prerollMs: 400 }, opts);
      this.stream = null; this.node = null; this.active = false; this.mode = 'off';
      this.noise = 0.004; this.frames = []; this.preroll = []; this.inSpeech = false;
      this.speechFrames = 0; this.silenceFrames = 0; this.voicedFrames = 0; this.onLevel = null;
    }
    get ready() { return !!this.stream && this.stream.getAudioTracks().some((t) => t.readyState === 'live'); }

    async init() {
      if (this.ready) return;
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { const e = new Error('no mediaDevices'); e.name = 'NotSupportedError'; throw e; }
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
      });
      const c = audioContext();
      const src = c.createMediaStreamSource(this.stream);
      // Speech band only: removes fan rumble / traffic hum below 120 Hz and hiss above 4 kHz.
      const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 120;
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 4000;
      src.connect(hp); hp.connect(lp);
      const handle = (rms, pcm) => this._frame(rms, pcm);
      if (c.audioWorklet) {
        if (!Capture._loaded) {
          const url = URL.createObjectURL(new Blob([WORKLET], { type: 'application/javascript' }));
          await c.audioWorklet.addModule(url); Capture._loaded = true;
        }
        this.node = new AudioWorkletNode(c, 'saathi-tap');
        this.node.port.onmessage = (e) => handle(e.data.rms, e.data.pcm);
        lp.connect(this.node);
        const mute = c.createGain(); mute.gain.value = 0; this.node.connect(mute); mute.connect(c.destination);
      } else { // older Safari
        const sp = c.createScriptProcessor(4096, 1, 1); const ratio = c.sampleRate / 16000; let pos = 0; let buf = [];
        sp.onaudioprocess = (ev) => {
          const ch = ev.inputBuffer.getChannelData(0);
          for (let i = 0; i < ch.length; i++) { pos += 1; if (pos >= ratio) { pos -= ratio; buf.push(ch[i]); if (buf.length === 320) { const f = Float32Array.from(buf); let s = 0; for (const v of f) s += v * v; handle(Math.sqrt(s / 320), f); buf = []; } } }
        };
        lp.connect(sp); const mute = c.createGain(); mute.gain.value = 0; sp.connect(mute); mute.connect(c.destination);
        this.node = sp;
      }
      // Learn the room's background level for the first half second.
      this.calibrating = 25; this.noise = 0.004;
    }

    release() { // turn the mic off completely (privacy + battery while idle)
      this.stop();
      if (this.stream) this.stream.getTracks().forEach((t) => t.stop());
      try { this.node && this.node.disconnect(); } catch (e) { /* ignore */ }
      this.stream = null; this.node = null;
    }

    /** mode: 'listen' (normal) or 'barge' (while the companion is speaking: stricter, to ignore echo). */
    start(mode, handlers) {
      this.mode = mode; this.h = handlers || {}; this.active = true;
      this.frames = []; this.inSpeech = false; this.speechFrames = 0; this.silenceFrames = 0; this.voicedFrames = 0;
      this.startedAt = performance.now();
    }
    stop() { this.active = false; this.mode = 'off'; }
    /** Switch from barge-in detection to recording without losing the words already spoken. */
    promote(handlers) { this.mode = 'listen'; this.h = handlers || this.h; }

    _frame(rms, pcm) {
      if (this.onLevel) this.onLevel(Math.min(1, rms / Math.max(0.02, this.noise * 12)));
      this.preroll.push(pcm); if (this.preroll.length > this.opts.prerollMs / 20) this.preroll.shift();
      if (this.calibrating > 0) { this.calibrating--; this.noise = this.noise * 0.8 + rms * 0.2; return; }
      if (!this.active) { this.noise = this.noise * 0.98 + Math.min(rms, this.noise * 3) * 0.02; return; }

      const barge = this.mode === 'barge';
      const ratio = barge ? 4.5 : 2.6; // how far above the room noise counts as voice
      const floor = barge ? 0.03 : 0.010;
      const thr = Math.max(floor, this.noise * ratio);
      const voiced = rms > thr;

      if (!this.inSpeech) {
        // slowly track background noise (TV, fan) while nobody is talking
        if (!voiced) this.noise = this.noise * 0.97 + rms * 0.03;
        this.speechFrames = voiced ? this.speechFrames + 1 : Math.max(0, this.speechFrames - 1);
        const need = barge ? 15 : 8; // 300 ms of voice while we talk, 160 ms otherwise
        if (this.speechFrames >= need) {
          this.inSpeech = true; this.frames = this.preroll.slice(); this.voicedFrames = this.speechFrames; this.silenceFrames = 0;
          this.speechStartedAt = performance.now();
          this.h.onSpeechStart && this.h.onSpeechStart();
        } else if (this.mode === 'listen' && this.h.timeoutMs && performance.now() - this.startedAt > this.h.timeoutMs) {
          this.active = false; this.h.onTimeout && this.h.onTimeout();
        }
        return;
      }
      if (this.mode === 'barge') return; // wait for promote()
      this.frames.push(pcm);
      if (voiced) { this.voicedFrames++; this.silenceFrames = 0; } else this.silenceFrames++;
      const dur = this.frames.length * 20;
      if (this.silenceFrames * 20 >= this.opts.endSilenceMs || dur >= this.opts.maxUtteranceMs) this._finalize();
    }

    /** Called when the user taps "I'm done" while talking. */
    finish() { if (this.active && this.inSpeech && this.mode === 'listen') { this._finalize(); return true; } return false; }

    _finalize() {
      this.active = false;
      const speechMs = this.voicedFrames * 20;
      const frames = this.frames; this.frames = [];
      if (speechMs < this.opts.minSpeechMs) { this.h.onDiscard && this.h.onDiscard(); return; }
      // trim trailing silence but keep ~300 ms
      const keep = frames.length - Math.max(0, this.silenceFrames - 15);
      this.h.onUtterance && this.h.onUtterance(encodeWAV(frames.slice(0, keep), 16000), speechMs);
    }
  }

  function encodeWAV(frames, rate) {
    const len = frames.reduce((a, f) => a + f.length, 0);
    const buf = new ArrayBuffer(44 + len * 2); const v = new DataView(buf);
    const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    w(0, 'RIFF'); v.setUint32(4, 36 + len * 2, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true);
    v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true);
    v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, len * 2, true);
    let o = 44;
    // light peak normalisation so quiet, slow speakers are still transcribed well
    let peak = 0; for (const f of frames) for (const s of f) peak = Math.max(peak, Math.abs(s));
    const gain = peak > 0 && peak < 0.5 ? Math.min(4, 0.7 / peak) : 1;
    for (const f of frames) for (let i = 0; i < f.length; i++) { const s = Math.max(-1, Math.min(1, f[i] * gain)); v.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true); o += 2; }
    return new Blob([buf], { type: 'audio/wav' });
  }

  // ---------------------------------------------------------------- playback
  class Player {
    constructor() { this.gen = 0; this.source = null; this.gain = null; this.volume = 1; this.utter = null; }
    setVolume(v) { this.volume = v; if (this.gain) this.gain.gain.value = v; }
    get speaking() { return !!this.source || (window.speechSynthesis && speechSynthesis.speaking); }
    stop() {
      this.gen++;
      try { this.source && this.source.stop(); } catch (e) { /* ignore */ }
      this.source = null;
      if (window.speechSynthesis) speechSynthesis.cancel();
    }
    /** items: array of Promise<ArrayBuffer|null> or {text, lang, rate} for the phone's own voice. */
    async playQueue(items, onStart) {
      const my = ++this.gen; let started = false;
      for (const item of items) {
        if (my !== this.gen) return false;
        const data = await item;
        if (my !== this.gen) return false;
        if (!started) { started = true; onStart && onStart(); }
        if (data instanceof ArrayBuffer) await this._playBuffer(data, my);
        else if (data && data.text) await this._speakLocal(data, my);
      }
      return my === this.gen;
    }
    async _playBuffer(ab, my) {
      const c = audioContext();
      // Before the first tap, browsers may keep audio suspended: skip sound rather than hang.
      if (c.state !== 'running') { await Promise.race([c.resume().catch(() => {}), new Promise((r) => setTimeout(r, 300))]); if (c.state !== 'running') return; }
      const buf = await c.decodeAudioData(ab.slice(0));
      if (my !== this.gen) return;
      await new Promise((resolve) => {
        const s = c.createBufferSource(); s.buffer = buf;
        this.gain = c.createGain(); this.gain.gain.value = this.volume;
        const an = c.createAnalyser(); an.fftSize = 512;
        s.connect(this.gain); this.gain.connect(an); an.connect(c.destination);
        // Report how loud the voice is right now, so the orb and waves can move with it.
        const data = new Float32Array(an.fftSize); let raf = 0;
        const tick = () => {
          if (this.source !== s) return;
          an.getFloatTimeDomainData(data); let sum = 0; for (const v of data) sum += v * v;
          if (this.onLevel) this.onLevel(Math.min(1, Math.sqrt(sum / data.length) * 6));
          raf = requestAnimationFrame(tick);
        };
        s.onended = () => { cancelAnimationFrame(raf); if (this.onLevel) this.onLevel(0); if (this.source === s) this.source = null; resolve(); };
        this.source = s; s.start(); raf = requestAnimationFrame(tick);
      });
    }
    _speakLocal({ text, lang, rate }, my) {
      return new Promise((resolve) => {
        if (!window.speechSynthesis || my !== this.gen) return resolve();
        const u = new SpeechSynthesisUtterance(text);
        const v = pickVoice(lang, this.preferFemale); if (v) u.voice = v;
        u.lang = lang; u.rate = rate || 0.9; u.volume = Math.min(1, this.volume); if (this.pitch) u.pitch = this.pitch;
        // The phone voice gives no audio level, so animate a gentle "speaking" rhythm instead.
        const t0 = performance.now();
        const iv = this.onLevel ? setInterval(() => this.onLevel(0.25 + 0.2 * Math.abs(Math.sin((performance.now() - t0) / 160))), 60) : null;
        const end = () => { clearInterval(iv); if (this.onLevel) this.onLevel(0); resolve(); };
        u.onend = u.onerror = end;
        this.utter = u; speechSynthesis.speak(u);
        // Some Android builds never fire onend; guard with a generous timer.
        setTimeout(end, 2000 + text.length * 120);
      });
    }
  }
  // Names of common female system voices (Google, Microsoft, Apple) used to prefer a softer voice.
  const FEMALE = /female|woman|heera|kalpana|swara|neerja|sapna|lekha|veena|pallavi|shruti|mohini|aditi|raveena|priya|kajal|google (हिन्दी|हिंदी)|samantha|zira|susan|karen|moira|tessa|veena/i;
  const MALE = /\bmale\b|hemant|madhur|prabhat|ravi|valluvar|mohan|rishi|david|mark|daniel/i;
  function pickVoice(bcp47, preferFemale) {
    if (!window.speechSynthesis) return null;
    const vs = speechSynthesis.getVoices(); const base = bcp47.split('-')[0];
    let list = vs.filter((v) => v.lang === bcp47);
    if (!list.length) list = vs.filter((v) => v.lang.replace('_', '-').startsWith(base));
    if (preferFemale) return list.find((v) => FEMALE.test(v.name)) || list.find((v) => !MALE.test(v.name)) || list[0] || null;
    return list[0] || null;
  }
  function hasLocalVoice(bcp47) { return !!pickVoice(bcp47); }

  // ---------------------------------------------------------------- browser speech recognition (fallback STT)
  class BrowserRecognizer {
    constructor() { this.R = window.SpeechRecognition || window.webkitSpeechRecognition; this.rec = null; }
    get supported() { return !!this.R; }
    listen(lang, { onResult, onError, onSpeechStart, timeoutMs = 30000, endSilenceMs = 1800 }) {
      this.stop();
      const rec = new this.R(); this.rec = rec;
      rec.lang = lang; rec.continuous = true; rec.interimResults = true; rec.maxAlternatives = 1;
      let finalText = ''; let interim = ''; let conf = 1; let timer = null; let done = false; let heard = false;
      const finish = () => { if (done) return; done = true; clearTimeout(timer); clearTimeout(idle); try { rec.stop(); } catch (e) { /* ignore */ } onResult((finalText + ' ' + interim).trim(), conf); };
      const idle = setTimeout(() => { if (!heard) { done = true; try { rec.stop(); } catch (e) { /* ignore */ } onResult(null, 0); } }, timeoutMs);
      rec.onresult = (ev) => {
        if (!heard) { heard = true; onSpeechStart && onSpeechStart(); }
        interim = '';
        for (let i = ev.resultIndex; i < ev.results.length; i++) {
          const r = ev.results[i];
          if (r.isFinal) { finalText += ' ' + r[0].transcript; conf = Math.min(conf, r[0].confidence || 1); } else interim += r[0].transcript;
        }
        clearTimeout(timer); timer = setTimeout(finish, endSilenceMs); // natural pauses are allowed
      };
      rec.onerror = (e) => { if (done) return; if (e.error === 'no-speech' || e.error === 'aborted') return; done = true; clearTimeout(idle); onError && onError(e.error); };
      rec.onend = () => { if (!done) { if (heard) finish(); else try { rec.start(); } catch (e) { /* restart after Chrome's own timeout */ } } };
      rec.start();
    }
    stop() { if (this.rec) { try { this.rec.onend = null; this.rec.abort(); } catch (e) { /* ignore */ } this.rec = null; } }
  }

  // ---------------------------------------------------------------- personal-voice recordings
  // Long recordings (permission sentence, 2–3 minute voice sample) via MediaRecorder, with a live level.
  class LongRecorder {
    constructor({ onLevel } = {}) { this.onLevel = onLevel; this.rec = null; }
    get recording() { return !!this.rec; }
    async start() {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
      this.chunks = []; this.started = Date.now();
      this.rec = new MediaRecorder(this.stream);
      this.rec.ondataavailable = (e) => { if (e.data && e.data.size) this.chunks.push(e.data); };
      this.rec.start(1000);
      try {
        const ctx = audioContext(); const src = ctx.createMediaStreamSource(this.stream); const an = ctx.createAnalyser();
        an.fftSize = 1024; src.connect(an); const buf = new Float32Array(an.fftSize);
        const loop = () => { if (!this.rec) return; an.getFloatTimeDomainData(buf); let e = 0; for (const x of buf) e += x * x; this.onLevel && this.onLevel(Math.sqrt(e / buf.length)); this.raf = requestAnimationFrame(loop); };
        this._src = src; loop();
      } catch (e) { /* level meter is optional */ }
    }
    elapsed() { return this.rec ? (Date.now() - this.started) / 1000 : 0; }
    stop() {
      return new Promise((resolve) => {
        if (!this.rec) return resolve(null);
        const rec = this.rec; this.rec = null; cancelAnimationFrame(this.raf);
        rec.onstop = () => { this.stream.getTracks().forEach((t) => t.stop()); try { this._src && this._src.disconnect(); } catch (e) { /* ignore */ } resolve(new Blob(this.chunks, { type: (this.chunks[0] && this.chunks[0].type) || rec.mimeType || 'audio/webm' })); };
        rec.stop();
      });
    }
    cancel() { if (this.rec) { this.rec.onstop = null; try { this.rec.stop(); } catch (e) { /* ignore */ } this.rec = null; this.stream.getTracks().forEach((t) => t.stop()); } }
  }

  /**
   * Decode one or more recordings / uploaded files (mp3, m4a, wav, ogg/opus voice notes, webm…),
   * mix to mono at `rate`, join them, shorten long pauses and measure real speech.
   * → { wav: Blob, seconds, speechSeconds, peak, clipped }
   */
  async function prepareVoiceAudio(blobs, { rate = 22050, maxSeconds = 240, squeeze = true } = {}) {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const parts = [];
    try {
      for (const b of blobs) {
        const decoded = await ctx.decodeAudioData(await b.arrayBuffer());
        const off = new OfflineAudioContext(1, Math.max(1, Math.ceil(decoded.duration * rate)), rate);
        const src = off.createBufferSource(); src.buffer = decoded; src.connect(off.destination); src.start();
        parts.push((await off.startRendering()).getChannelData(0));
      }
    } finally { ctx.close(); }
    const gap = new Float32Array(Math.round(rate * 0.4));
    let joined = new Float32Array(parts.reduce((a, p) => a + p.length, 0) + gap.length * Math.max(0, parts.length - 1));
    let o = 0; parts.forEach((p, i) => { if (i) { joined.set(gap, o); o += gap.length; } joined.set(p, o); o += p.length; });
    // 30 ms frames: find speech with an adaptive threshold
    const n = Math.round(rate * 0.03); const rms = [];
    for (let i = 0; i + n <= joined.length; i += n) { let e = 0; for (let j = i; j < i + n; j++) e += joined[j] * joined[j]; rms.push(Math.sqrt(e / n)); }
    const sorted = [...rms].sort((a, b) => a - b); const thr = Math.max(0.008, (sorted[Math.floor(sorted.length * 0.1)] || 0) * 3);
    const speechFrames = rms.filter((r) => r > thr).length;
    if (squeeze) {
      const keep = []; let run = 0;
      for (let f = 0; f < rms.length; f++) { run = rms[f] > thr ? 0 : run + 1; if (run > 23) continue; keep.push(f); } // pauses → max 0.7 s
      const out = new Float32Array(keep.length * n); keep.forEach((f, k) => out.set(joined.subarray(f * n, (f + 1) * n), k * n));
      joined = out;
    }
    if (joined.length > maxSeconds * rate) joined = joined.subarray(0, maxSeconds * rate);
    let peak = 0; let clip = 0; for (const x of joined) { const a = Math.abs(x); if (a > peak) peak = a; if (a > 0.98) clip++; }
    return { wav: encodeWAV([joined], rate), seconds: joined.length / rate, speechSeconds: Math.min(maxSeconds, (speechFrames * n) / rate), peak, clipped: clip / Math.max(1, joined.length) };
  }

  window.SaathiAudio = { unlock, audioContext, Capture, Player, BrowserRecognizer, encodeWAV, hasLocalVoice, LongRecorder, prepareVoiceAudio };
})();
