'use client';
// Every sound is synthesised with the Web Audio API — no audio files to load.
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let muted = false;
if (typeof window !== 'undefined') {
  try { muted = localStorage.getItem('zoom-mute') === '1'; } catch {}
}

export const isMuted = () => muted;
export function setMuted(v: boolean) {
  muted = v;
  try { localStorage.setItem('zoom-mute', v ? '1' : '0'); } catch {}
}

function ac(): AudioContext | null {
  if (muted || typeof window === 'undefined') return null;
  if (!ctx) {
    const C = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!C) return null;
    ctx = new C();
    const comp = ctx.createDynamicsCompressor();
    master = ctx.createGain();
    master.gain.value = 0.7;
    master.connect(comp).connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}
/** Call from a click so browsers allow sound later on. */
export const unlockAudio = () => { ac(); };

type ToneOpts = { type?: OscillatorType; gain?: number; slide?: number; attack?: number };
function tone(freq: number, at: number, dur: number, o: ToneOpts = {}) {
  const c = ac(); if (!c || !master) return;
  const t = c.currentTime + at, osc = c.createOscillator(), g = c.createGain();
  osc.type = o.type || 'sine';
  osc.frequency.setValueAtTime(freq, t);
  if (o.slide) osc.frequency.exponentialRampToValueAtTime(freq * o.slide, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(o.gain ?? 0.2, t + (o.attack ?? 0.012));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(master);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}
function noise(at: number, dur: number, gain: number, freq = 3000, type: BiquadFilterType = 'highpass') {
  const c = ac(); if (!c || !master) return;
  const t = c.currentTime + at, len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, len, c.sampleRate), data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  src.buffer = buf; f.type = type; f.frequency.value = freq; g.gain.value = gain;
  src.connect(f).connect(g).connect(master);
  src.start(t);
}
const N = (semi: number) => 523.25 * 2 ** (semi / 12); // semitones from C5

export const sfx = {
  tick(urgent: boolean) {
    tone(urgent ? 1400 : 950, 0, urgent ? 0.07 : 0.04, { type: 'square', gain: urgent ? 0.09 : 0.035, attack: 0.003 });
  },
  timeUp() {
    tone(180, 0, 0.35, { type: 'sawtooth', gain: 0.16, slide: 0.7 });
    tone(120, 0.05, 0.35, { type: 'square', gain: 0.08, slide: 0.8 });
  },
  lock() {
    tone(260, 0, 0.12, { type: 'triangle', gain: 0.28, slide: 0.55, attack: 0.004 });
    noise(0, 0.05, 0.12, 900, 'bandpass');
  },
  /** The closer the answer, the bigger the celebration. */
  result(p: number) {
    if (p >= 95) {
      [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => tone(N(s), i * 0.055, 0.32, { type: 'triangle', gain: 0.2 }));
      [0, 4, 7, 12].forEach((s) => tone(N(s), 0.42, 1.1, { type: 'sawtooth', gain: 0.06 }));
      [0, 4, 7, 12].forEach((s) => tone(N(s) * 1.005, 0.42, 1.1, { type: 'sine', gain: 0.12 }));
      tone(N(-24), 0.42, 0.6, { type: 'sine', gain: 0.35, slide: 0.5 });
      for (let i = 0; i < 9; i++) tone(N(24 + ((i * 5) % 12)), 0.5 + i * 0.07, 0.18, { type: 'sine', gain: 0.07 });
      noise(0.42, 0.5, 0.18, 5000);
    } else if (p >= 75) {
      [0, 4, 7, 12, 16].forEach((s, i) => tone(N(s), i * 0.07, 0.3, { type: 'triangle', gain: 0.18 }));
      tone(N(12), 0.38, 0.55, { type: 'sine', gain: 0.14 });
      noise(0.35, 0.25, 0.07, 6000);
    } else if (p >= 50) {
      [0, 4, 7].forEach((s, i) => tone(N(s), i * 0.09, 0.28, { type: 'triangle', gain: 0.15 }));
    } else if (p >= 20) {
      [0, 2].forEach((s, i) => tone(N(s - 5), i * 0.12, 0.26, { type: 'sine', gain: 0.13 }));
    } else {
      tone(N(-5), 0, 0.28, { type: 'triangle', gain: 0.14 });
      tone(N(-9), 0.25, 0.5, { type: 'triangle', gain: 0.13, slide: 0.94 });
    }
  },
  finish(ratio: number) {
    const steps = ratio >= 0.85 ? [0, 4, 7, 11, 12, 16, 19, 24] : ratio >= 0.5 ? [0, 4, 7, 12, 16] : [0, 3, 7];
    steps.forEach((s, i) => tone(N(s), i * 0.08, 0.4, { type: 'triangle', gain: 0.16 }));
    if (ratio >= 0.85) noise(0.6, 0.6, 0.12, 5000);
  },
  right() {
    [0, 7, 12, 19].forEach((s, i) => tone(N(s), i * 0.07, 0.35, { type: 'triangle', gain: 0.18 }));
    noise(0.25, 0.3, 0.08, 6000);
  },
  wrong() {
    tone(N(-12), 0, 0.22, { type: 'square', gain: 0.07 });
    tone(N(-13), 0.18, 0.4, { type: 'square', gain: 0.07, slide: 0.95 });
  },
  /** Race-start countdown: three short beeps, then a longer high one on "go". */
  count(n: number) {
    if (n > 0) tone(523.25, 0, 0.13, { type: 'triangle', gain: 0.26, attack: 0.004 });
    else { tone(1046.5, 0, 0.42, { type: 'triangle', gain: 0.24, attack: 0.004 }); tone(523.25, 0, 0.3, { type: 'sine', gain: 0.12, attack: 0.004 }); }
  },
  /** A sheet of paper sliding in or out. */
  paper(open: boolean) {
    noise(0, 0.16, 0.09, open ? 1500 : 1000, 'bandpass');
    noise(0.07, 0.14, 0.06, open ? 3200 : 2000, 'bandpass');
  },
  /** Any button: a soft, short tap, like a glass slide touching the stage. */
  tap() {
    noise(0, 0.018, 0.16, 2600, 'bandpass');
    tone(1180, 0, 0.05, { type: 'sine', gain: 0.045, slide: 0.72, attack: 0.002 });
    tone(320, 0, 0.045, { type: 'triangle', gain: 0.06, slide: 0.7, attack: 0.002 });
  },
  /** An objective lens clicking into place. Higher lenses ring higher. */
  lens(i: number, last: boolean) {
    noise(0, 0.03, 0.22, 1900, 'bandpass');
    tone(210, 0, 0.06, { type: 'square', gain: 0.05, slide: 0.6, attack: 0.002 });
    tone(N([-12, -8, -5, 0, 4, 7, 12][i] ?? 0), 0.01, last ? 0.5 : 0.16, { type: 'triangle', gain: last ? 0.15 : 0.09 });
  },
  pop() { tone(660, 0, 0.08, { type: 'sine', gain: 0.12, slide: 1.6 }); },
};

/** Shake an element: 'soft' for close answers, 'hard' for bullseyes. */
export function shake(el: Element | null, kind: 'soft' | 'hard') {
  if (!el || (typeof window !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
  el.classList.remove('shake-soft', 'shake-hard');
  void (el as HTMLElement).offsetWidth;
  el.classList.add(kind === 'hard' ? 'shake-hard' : 'shake-soft');
}
/** Fire confetti (handled by <Confetti/>). */
export function confetti(power = 1) {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('zoom:confetti', { detail: power }));
}
