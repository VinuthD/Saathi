'use strict';
// Small WAV toolkit for personal voices (16-bit PCM, mono or stereo in, mono out).
// The browser always uploads WAV, so the server can measure real speech time and,
// for OpenAI (samples must be 60 s or less), pick the clearest stretch of speech.

function parseWav(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 44 || buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WAVE') return null;
  let off = 12; let fmt = null; let data = null;
  while (off + 8 <= buf.length) {
    const id = buf.toString('ascii', off, off + 4); const size = buf.readUInt32LE(off + 4);
    const body = off + 8;
    if (id === 'fmt ') fmt = { format: buf.readUInt16LE(body), channels: buf.readUInt16LE(body + 2), rate: buf.readUInt32LE(body + 4), bits: buf.readUInt16LE(body + 14) };
    if (id === 'data') { data = buf.subarray(body, Math.min(buf.length, body + size)); break; }
    off = body + size + (size % 2);
  }
  if (!fmt || !data || fmt.format !== 1 || fmt.bits !== 16 || !fmt.channels) return null;
  const frames = Math.floor(data.length / (2 * fmt.channels));
  const samples = new Int16Array(frames);
  for (let i = 0; i < frames; i++) {
    let s = 0;
    for (let c = 0; c < fmt.channels; c++) s += data.readInt16LE((i * fmt.channels + c) * 2);
    samples[i] = Math.round(s / fmt.channels);
  }
  return { rate: fmt.rate, samples, seconds: frames / fmt.rate };
}

function writeWav(samples, rate) {
  const buf = Buffer.alloc(44 + samples.length * 2);
  buf.write('RIFF', 0, 'ascii'); buf.writeUInt32LE(36 + samples.length * 2, 4); buf.write('WAVE', 8, 'ascii');
  buf.write('fmt ', 12, 'ascii'); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(rate, 24); buf.writeUInt32LE(rate * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36, 'ascii'); buf.writeUInt32LE(samples.length * 2, 40);
  for (let i = 0; i < samples.length; i++) buf.writeInt16LE(samples[i], 44 + i * 2);
  return buf;
}

/** 30 ms frames → loudness and a speech/silence flag using an adaptive threshold. */
function analyse({ samples, rate }) {
  const n = Math.max(1, Math.round(rate * 0.03));
  const rms = [];
  for (let i = 0; i + n <= samples.length; i += n) {
    let e = 0; for (let j = i; j < i + n; j++) e += samples[j] * samples[j];
    rms.push(Math.sqrt(e / n) / 32768);
  }
  const sorted = [...rms].sort((a, b) => a - b);
  const floor = sorted[Math.floor(sorted.length * 0.1)] || 0;
  const thr = Math.max(0.008, floor * 3);
  return { frame: n, rms, speech: rms.map((r) => r > thr), thr };
}

/** Seconds of actual speech (silence is not counted). */
function speechSeconds(wav) {
  const a = analyse(wav);
  return (a.speech.filter(Boolean).length * a.frame) / wav.rate;
}

/** Shorten silences longer than maxGap seconds down to keepGap (keeps speech natural). */
function squeezeSilence(wav, maxGap = 0.7, keepGap = 0.35) {
  const a = analyse(wav); const out = []; let run = 0;
  const maxF = Math.round(maxGap / 0.03); const keepF = Math.round(keepGap / 0.03);
  for (let f = 0; f < a.speech.length; f++) {
    run = a.speech[f] ? 0 : run + 1;
    if (run > maxF && run > keepF) continue; // drop the middle of a long pause
    out.push(f);
  }
  const res = new Int16Array(out.length * a.frame);
  out.forEach((f, k) => res.set(wav.samples.subarray(f * a.frame, (f + 1) * a.frame), k * a.frame));
  return { rate: wav.rate, samples: res, seconds: res.length / wav.rate };
}

/** The window (≤ maxSeconds) with the most speech, starting and ending on a pause where possible. */
function bestWindow(wav, maxSeconds) {
  if (wav.seconds <= maxSeconds) return wav;
  const a = analyse(wav);
  const win = Math.floor((maxSeconds * wav.rate) / a.frame);
  let score = 0; for (let f = 0; f < win; f++) score += a.speech[f] ? a.rms[f] > a.thr * 2 ? 1.2 : 1 : 0;
  let best = score; let bestAt = 0;
  for (let f = win; f < a.speech.length; f++) {
    const add = a.speech[f] ? a.rms[f] > a.thr * 2 ? 1.2 : 1 : 0;
    const drop = a.speech[f - win] ? a.rms[f - win] > a.thr * 2 ? 1.2 : 1 : 0;
    score += add - drop;
    if (score > best) { best = score; bestAt = f - win + 1; }
  }
  // nudge the start back to the nearest pause so we don't cut a word in half
  let start = bestAt; for (let k = 0; k < 20 && start > 0 && a.speech[start]; k++) start--;
  let end = Math.min(a.speech.length, start + win); for (let k = 0; k < 20 && end > start + 1 && a.speech[end - 1]; k++) end--;
  const samples = wav.samples.slice(start * a.frame, end * a.frame);
  return { rate: wav.rate, samples, seconds: samples.length / wav.rate };
}

module.exports = { parseWav, writeWav, speechSeconds, squeezeSilence, bestWindow };
