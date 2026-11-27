// Sound: one small vocabulary, synthesised with Web Audio. Nothing is downloaded.
// Browsers only let a page make sound after a click, a tap or a key press (scrolling does not count), which is why the
// tour opens on PRESS START: that press is what unlocks the audio.
//   boot    the press on PRESS START            voice   the guide talking, one pip per few letters
//   whoosh  the camera leaving for a stop       note    arriving at a stop
//   thunk   the render starting                 pop     one piece of the room turning solid
//   done    the room finished                   down    the room cleared on the way back to the start
//   zap     a floating screen switching on      tock    a device powering up, a press
//   scribble the marker on the whiteboard       paper   a print coming into view
//   tick    the pointer over something to press
//   deal    a course card leaving the print     land    the card arriving in its place
let ctx = null, master = null, analyser = null, noiseBuf = null, toneGain = null, out = null;
const last = {};
export const sfx = { enabled: true, state: () => (ctx ? ctx.state : 'none') };

/** Create or wake the audio. Resolves once it is really running (a new context takes a moment, even inside a press). */
export function unlock() {
  if (ctx) return ctx.state === 'suspended' ? ctx.resume().catch(() => {}) : Promise.resolve();
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return Promise.resolve();
  try { ctx = new AC(); } catch { return Promise.resolve(); }
  master = ctx.createGain(); master.gain.value = 0.9;
  const comp = ctx.createDynamicsCompressor(); // keeps a burst of pops from clipping
  comp.threshold.value = -12; comp.knee.value = 10; comp.ratio.value = 6; comp.attack.value = 0.003; comp.release.value = 0.14;
  analyser = ctx.createAnalyser(); analyser.fftSize = 2048;
  master.connect(comp); comp.connect(ctx.destination); comp.connect(analyser);
  out = comp;
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return ctx.state === 'suspended' ? ctx.resume().catch(() => {}) : Promise.resolve();
}
/** For measuring: keep everything running but send nothing to the speakers. */
export function silent(on) { if (out) { try { out.disconnect(ctx.destination); } catch { /* already off */ } if (!on) out.connect(ctx.destination); } }
/** The loudest sample going to the speakers right now, 0..1 (for checking that sound really comes out). */
export function level() {
  if (!analyser) return 0;
  const buf = new Float32Array(analyser.fftSize);
  analyser.getFloatTimeDomainData(buf);
  let m = 0;
  for (let i = 0; i < buf.length; i++) m = Math.max(m, Math.abs(buf[i]));
  return m;
}
const ok = (name, gap = 0) => {
  if (!ctx || !sfx.enabled || ctx.state !== 'running') return false;
  const now = ctx.currentTime;
  if (gap && last[name] && now - last[name] < gap) return false;
  last[name] = now;
  return true;
};
function tone(type, f0, f1, dur, peak, at = 0, attack = 0.006) {
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.02);
}
function hiss(dur, peak, type, f0, f1 = f0, q = 1, at = 0) {
  const t = ctx.currentTime + at, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; s.loop = true;
  f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + Math.min(0.02, dur * 0.3)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(master); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
}

export function tick() { if (ok('tick', 0.03)) tone('sine', 2100, 1650, 0.035, 0.07); }
export function tock() { if (ok('tock', 0.04)) { tone('triangle', 660, 420, 0.085, 0.2); tone('sine', 1320, 990, 0.05, 0.05); hiss(0.016, 0.06, 'highpass', 2400); } }
// size in metres: small things land high and light, large things low and heavy
export function pop(size = 0.3) {
  if (!ok('pop', 0.03)) return;
  const f = Math.min(1040, Math.max(240, 960 - size * 330));
  tone('sine', f * 0.7, f, 0.07, 0.13 + Math.min(0.1, size * 0.04));
  tone('triangle', f * 1.5, f * 2, 0.04, 0.035);
  hiss(0.024, 0.05, 'bandpass', f * 2.2, f * 2.2, 2);
}
export function thunk() { if (ok('thunk', 0.05)) { tone('sine', 160, 52, 0.22, 0.5); tone('triangle', 80, 40, 0.3, 0.2); hiss(0.07, 0.12, 'lowpass', 360); } }
// a floating screen striking: a short electric snap, then the tube settling
export function zap() { if (ok('zap', 0.05)) { hiss(0.012, 0.22, 'highpass', 3000); tone('square', 1900, 240, 0.09, 0.06); tone('sine', 190, 380, 0.16, 0.09, 0.02); hiss(0.12, 0.035, 'bandpass', 5200, 2600, 3, 0.02); } }
const SCALE = [392, 440, 523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5];
export function note(i = 0) { if (ok('note')) { const f = SCALE[i % SCALE.length]; tone('sine', f, f, 0.32, 0.13); tone('triangle', f * 2, f * 2, 0.16, 0.035); tone('sine', f * 1.5, f * 1.5, 0.22, 0.04, 0.05); } }
export function whoosh(up = true) { if (ok('whoosh', 0.1)) { hiss(0.38, 0.28, 'bandpass', up ? 340 : 2400, up ? 2600 : 300, 0.8); tone('sine', up ? 140 : 320, up ? 320 : 120, 0.3, 0.07); } }
// PRESS START: four quick notes going up, on a low thump
export function boot() {
  if (!ok('boot')) return;
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => { tone('square', f, f, 0.11, 0.07, i * 0.075); tone('triangle', f / 2, f / 2, 0.13, 0.07, i * 0.075); });
  tone('sine', 150, 55, 0.3, 0.4);
  hiss(0.5, 0.05, 'bandpass', 600, 5000, 1.2, 0.05);
}
// the room finished: a held chord that opens out, and a little sparkle
export function done() {
  if (!ok('done', 0.5)) return;
  [261.63, 392, 523.25, 659.25, 783.99].forEach((f, i) => { tone('sine', f, f, 1.5, 0.085, i * 0.045, 0.05); tone('triangle', f * 2, f * 2, 0.9, 0.022, i * 0.045, 0.05); });
  [1568, 2093, 2637].forEach((f, i) => tone('sine', f, f, 0.22, 0.045, 0.28 + i * 0.07));
  hiss(0.9, 0.04, 'highpass', 5200, 9000, 0.7);
}
// the room cleared: everything winding down
export function down() { if (ok('down', 0.4)) { tone('sawtooth', 420, 55, 0.6, 0.07); tone('sine', 210, 40, 0.7, 0.2); hiss(0.6, 0.09, 'bandpass', 2600, 240, 0.9); } }
// a marker on the whiteboard: three short strokes
export function scribble() { if (ok('scribble', 0.3)) [0, 0.09, 0.2].forEach((at, i) => hiss(0.08, 0.34, 'bandpass', 2300 + i * 500, 3300 - i * 300, 4, at)); }
// a course card dealt from the print: a flick of paper and a plucked note, one step up the scale for each card
export function deal(i = 0) { if (ok('deal', 0.04)) { const f = SCALE[(i + 2) % SCALE.length]; hiss(0.07, 0.18, 'bandpass', 2400, 5400, 1.4); tone('triangle', f, f * 1.01, 0.18, 0.13); tone('square', f * 2, f * 2, 0.05, 0.03); } }
export function land(i = 0) { if (ok('land', 0.04)) { const f = SCALE[(i + 2) % SCALE.length]; tone('sine', 230, 120, 0.09, 0.22); hiss(0.03, 0.09, 'lowpass', 900); tone('sine', f * 2, f * 2, 0.14, 0.05, 0.01); } }
export function paper() { if (ok('paper', 0.3)) { hiss(0.16, 0.1, 'highpass', 1500, 5200, 0.8); hiss(0.05, 0.07, 'bandpass', 900, 600, 2, 0.12); } }

// The guide talking: a short pip every few letters, pitched by the letter so a line has a tune of its own.
const VOICE = [0, 2, 4, 7, 9, 12, 7, 4, 2, 5];
export function voice(ch = 'a', pitch = 1) {
  if (!ok('voice', 0.05)) return;
  const f = 500 * pitch * 2 ** (VOICE[(ch.toLowerCase().charCodeAt(0) || 97) % VOICE.length] / 12);
  tone('square', f, f * 0.97, 0.055, 0.065);
  tone('triangle', f * 2, f * 1.96, 0.045, 0.08);
}
export const blip = voice;

// a quiet bed of room tone while the room is rendered
export function roomTone(on) {
  if (!ctx) return;
  if (on && !toneGain && sfx.enabled) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter();
    toneGain = ctx.createGain();
    s.buffer = noiseBuf; s.loop = true; f.type = 'lowpass'; f.frequency.value = 200;
    toneGain.gain.setValueAtTime(0.0001, ctx.currentTime); toneGain.gain.exponentialRampToValueAtTime(0.05, ctx.currentTime + 2);
    s.connect(f).connect(toneGain).connect(master); s.start();
    toneGain.source = s;
  } else if (!on && toneGain) {
    const g = toneGain; toneGain = null;
    g.gain.cancelScheduledValues(ctx.currentTime); g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.4);
    g.source.stop(ctx.currentTime + 0.45);
  }
}

// The scan: a buzz while the room is being rendered, climbing as it goes (k: progress 0..1).
let scanNode = null;
export function scanHum(on, k = 0) {
  if (!ctx) return;
  if (on && !scanNode && sfx.enabled && ctx.state === 'running') {
    const o = ctx.createOscillator(), o2 = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.value = 110; o2.type = 'square'; o2.frequency.value = 221;
    f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = 2.5;
    lfo.frequency.value = 9; lg.gain.value = 220; lfo.connect(lg).connect(f.frequency);
    g.gain.setValueAtTime(0.0001, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.075, ctx.currentTime + 0.25);
    o.connect(f); o2.connect(f); f.connect(g).connect(master);
    o.start(); o2.start(); lfo.start();
    scanNode = { g, f, o, o2, stop: [o, o2, lfo] };
  } else if (!on && scanNode) {
    const n = scanNode; scanNode = null;
    n.g.gain.cancelScheduledValues(ctx.currentTime); n.g.gain.setValueAtTime(Math.max(0.0001, n.g.gain.value), ctx.currentTime);
    n.g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.3);
    for (const o of n.stop) o.stop(ctx.currentTime + 0.35);
  }
  if (scanNode) { // the pitch climbs with the render
    const t = ctx.currentTime;
    scanNode.f.frequency.setTargetAtTime(700 + k * 1500, t, 0.15);
    scanNode.o.frequency.setTargetAtTime(110 * (1 + k * 0.5), t, 0.15); scanNode.o2.frequency.setTargetAtTime(221 * (1 + k * 0.5), t, 0.15);
  }
}
