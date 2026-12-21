// Procedural Web Audio sound effects (no audio files).
let ctx = null, master = null, muted = false;
try { muted = localStorage.getItem('ss_muted') === '1'; } catch (e) {}

function ac() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.6;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}
export function unlockAudio() { ac(); }
export function isMuted() { return muted; }
export function setMuted(m) {
  muted = m;
  try { localStorage.setItem('ss_muted', m ? '1' : '0'); } catch (e) {}
  if (master) master.gain.setTargetAtTime(m ? 0 : 0.6, ctx.currentTime, 0.02);
}

function noiseBuffer(c, dur) {
  const len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

function noise(dur, { type = 'bandpass', f0 = 800, f1 = 300, q = 1, gain = 0.5, delay = 0 } = {}) {
  const c = ac(); if (!c) return;
  const t = c.currentTime + delay;
  const src = c.createBufferSource(); src.buffer = noiseBuffer(c, dur + 0.05);
  const flt = c.createBiquadFilter(); flt.type = type; flt.Q.value = q;
  flt.frequency.setValueAtTime(f0, t);
  flt.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(flt).connect(g).connect(master);
  src.start(t); src.stop(t + dur + 0.05);
}

function tone(freq, dur, { type = 'sine', gain = 0.3, delay = 0, f1 = null, attack = 0.005 } = {}) {
  const c = ac(); if (!c) return;
  const t = c.currentTime + delay;
  const o = c.createOscillator(); o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t); o.stop(t + dur + 0.02);
}

export const sfx = {
  throw(power = 0.7, spin = 0) {
    noise(0.22 + power * 0.1, { f0: 600, f1: 2400 + power * 1500, q: 0.8, gain: 0.35 + power * 0.25 });
    if (Math.abs(spin) > 0.25) {
      tone(900, 0.45, { type: 'sine', f1: 1800 + Math.abs(spin) * 600, gain: 0.08, delay: 0.03 });
      tone(905, 0.45, { type: 'triangle', f1: 1700, gain: 0.05, delay: 0.03 });
    }
  },
  splat(curve = false) {
    noise(0.16, { type: 'lowpass', f0: 1800, f1: 200, gain: 0.55 });
    tone(160, 0.12, { type: 'sine', f1: 70, gain: 0.35 });
    if (curve) { tone(1320, 0.25, { gain: 0.18, delay: 0.02 }); tone(1980, 0.3, { gain: 0.12, delay: 0.06 }); }
  },
  elfLaugh() {
    [480, 570, 425].forEach((f, i) => {
      tone(f, 0.115, { type: 'triangle', f1: f * 0.68, gain: 0.13, delay: i * 0.105 });
      noise(0.072, { f0: 1450, f1: 750, q: 1.5, gain: 0.07, delay: i * 0.105 });
    });
  },
  miss() { noise(0.12, { type: 'lowpass', f0: 900, f1: 150, gain: 0.2 }); },
  jingle(step = 0) {
    const base = [1568, 1760, 2093, 2349, 2637][Math.min(4, step)];
    [0, 1, 2].forEach((i) => tone(base * (i === 2 ? 1.5 : 1) * (i === 1 ? 1.25 : 1), 0.35, { type: 'triangle', gain: 0.18, delay: i * 0.06 }));
    tone(base * 2, 0.2, { gain: 0.08 });
  },
  gift() { [1046, 1318, 1568, 2093].forEach((f, i) => tone(f, 0.4, { type: 'triangle', gain: 0.2, delay: i * 0.07 })); },
  powerup() { tone(523, 0.5, { type: 'sawtooth', f1: 1568, gain: 0.08 }); [1568, 2093, 2637].forEach((f, i) => tone(f, 0.3, { gain: 0.15, delay: 0.25 + i * 0.08 })); },
  bell() {
    [784, 988, 1175, 1568].forEach((f, i) => { tone(f, 0.9, { type: 'triangle', gain: 0.2, delay: i * 0.11 }); tone(f * 2.76, 0.5, { gain: 0.05, delay: i * 0.11 }); });
  },
  levelup() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.6, { type: 'triangle', gain: 0.2, delay: i * 0.09 })); },
  buy() { tone(880, 0.1, { type: 'square', gain: 0.08 }); tone(1320, 0.18, { type: 'square', gain: 0.08, delay: 0.08 }); },
  deny() { tone(220, 0.2, { type: 'square', f1: 150, gain: 0.1 }); },
  click() { tone(660, 0.06, { type: 'triangle', gain: 0.12 }); },
  wind() { noise(1.6, { type: 'bandpass', f0: 300, f1: 900, q: 2, gain: 0.18 }); },
  empty() { tone(330, 0.12, { type: 'triangle', gain: 0.12 }); tone(262, 0.2, { type: 'triangle', gain: 0.12, delay: 0.1 }); },
};
