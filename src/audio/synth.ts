import { mulberry32 } from '../core/random';

/**
 * Every sound in the game is synthesised here, so all audio is original.
 * Pure functions from a sample rate to mono samples; no Web Audio involved.
 */
type Samples = Float32Array;
type Rnd = () => number;

const TAU = Math.PI * 2;
const silence = (rate: number, seconds: number): Samples => new Float32Array(Math.ceil(rate * seconds));

function noise(rate: number, seconds: number, rnd: Rnd): Samples {
  return silence(rate, seconds).map(() => rnd() * 2 - 1);
}

/** Standard second-order filter (RBJ cookbook). */
function filter(x: Samples, rate: number, type: 'low' | 'high' | 'band', freq: number, q = 0.7): Samples {
  const w = (TAU * Math.min(freq, rate * 0.45)) / rate;
  const c = Math.cos(w), a = Math.sin(w) / (2 * q), n = 1 + a;
  const b0 = (type === 'low' ? (1 - c) / 2 : type === 'high' ? (1 + c) / 2 : a) / n;
  const b1 = (type === 'low' ? 1 - c : type === 'high' ? -(1 + c) : 0) / n;
  const b2 = type === 'band' ? -b0 : b0;
  const a1 = (-2 * c) / n, a2 = (1 - a) / n;
  const y = new Float32Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x[i]; y2 = y1; y1 = v;
    y[i] = v;
  }
  return y;
}

function mix(into: Samples, add: Samples, gain = 1, at = 0): void {
  for (let i = 0; i < add.length && at + i < into.length; i++) into[at + i] += add[i] * gain;
}

/** Fast attack, exponential decay. */
function burst(x: Samples, rate: number, attack: number, decay: number): Samples {
  return x.map((v, i) => { const t = i / rate; return v * Math.min(1, t / attack) * Math.exp(-t / decay); });
}

/** A struck object: damped resonances as [frequency, gain, decay]. */
function strike(rate: number, seconds: number, modes: [number, number, number][]): Samples {
  const out = silence(rate, seconds);
  for (const [f, g, d] of modes) for (let i = 0; i < out.length; i++) {
    const t = i / rate;
    out[i] += Math.sin(TAU * f * t) * g * Math.exp(-t / d) * Math.min(1, t / 0.0007);
  }
  return out;
}

/** Scales to a peak level and removes clicks at both ends. */
function finish(x: Samples, rate: number, peak: number): Samples {
  const y = filter(x, rate, 'high', 25);
  const top = y.reduce((m, v) => Math.max(m, Math.abs(v)), 1e-9);
  const fade = Math.min(y.length / 2, rate * 0.012);
  return y.map((v, i) => (v / top) * peak * Math.min(1, i / (rate * 0.0004), (y.length - 1 - i) / fade));
}

/** Turns x (length n + f) into a seamless loop of length n. */
function loop(x: Samples, f: number): Samples {
  const n = x.length - f;
  const out = x.slice(0, n);
  for (let i = 0; i < f; i++) {
    const t = i / f;
    out[i] = x[i] * Math.sqrt(t) + x[n + i] * Math.sqrt(1 - t);
  }
  return out;
}

function level(x: Samples, rms: number): Samples {
  const r = Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length) || 1;
  return x.map((v) => Math.max(-0.98, Math.min(0.98, (v / r) * rms)));
}

export type Surface = 'planks' | 'lino' | 'tile' | 'rug';

function footstep(rate: number, surface: Surface, seed: number): Samples {
  const rnd = mulberry32(seed * 977 + 5);
  const vary = () => 0.9 + rnd() * 0.2;
  const spec = {
    planks: { thump: 0.9, scuff: 0.22, cut: 1500, toe: 0.4, modes: [[118, 0.7, 0.035], [205, 0.45, 0.028], [342, 0.2, 0.016]] },
    lino: { thump: 0.7, scuff: 0.34, cut: 1900, toe: 0.42, modes: [[96, 0.5, 0.022], [410, 0.1, 0.01]] },
    tile: { thump: 0.5, scuff: 0.3, cut: 3400, toe: 0.45, modes: [[150, 0.4, 0.016], [1240, 0.12, 0.011], [2210, 0.06, 0.007]] },
    rug: { thump: 0.75, scuff: 0.3, cut: 480, toe: 0.3, modes: [[82, 0.55, 0.026]] },
  }[surface];
  const out = silence(rate, 0.3);
  const hit = (at: number, gain: number) => {
    const s = Math.floor(at * rate);
    mix(out, strike(rate, 0.16, spec.modes.map(([f, g, d]) => [f * vary(), g * spec.thump, d])), gain, s);
    mix(out, burst(filter(noise(rate, 0.11, rnd), rate, 'low', spec.cut * vary()), rate, 0.0015, 0.016), spec.scuff * gain * 1.6, s);
  };
  hit(0, 1);
  hit(0.062 + rnd() * 0.02, spec.toe);
  // Now and then an old board complains.
  if (surface === 'planks' && seed % 4 === 3) mix(out, creak(rate, 0.2, 330 * vary(), rnd), 0.1, Math.floor(rate * 0.04));
  return finish(out, rate, 0.8);
}

/** Stick-slip friction: a train of tiny pulses exciting a resonance. */
function creak(rate: number, seconds: number, freq: number, rnd: Rnd): Samples {
  const x = silence(rate, seconds);
  for (let t = 0; t < seconds;) {
    const env = Math.sin((Math.PI * t) / seconds);
    x[Math.floor(t * rate)] = env * (0.6 + rnd() * 0.4);
    t += 0.007 + 0.006 * Math.abs(Math.sin(t * 9)) + rnd() * 0.0015;
  }
  const a = filter(x, rate, 'band', freq, 14);
  mix(a, filter(x, rate, 'band', freq * 2.63, 18), 0.6);
  return level(a, 0.2);
}

const click = (rate: number, f: number) => strike(rate, 0.05, [[f, 0.6, 0.003], [f * 1.57, 0.4, 0.002], [f * 0.24, 0.5, 0.006]]);

function lightSwitch(rate: number): Samples {
  const out = silence(rate, 0.14);
  mix(out, click(rate, 2100), 0.5);
  mix(out, click(rate, 2750), 1, Math.floor(rate * 0.028));
  return finish(out, rate, 0.6);
}

function computerOn(rate: number): Samples {
  const rnd = mulberry32(31);
  const out = silence(rate, 1.7);
  mix(out, click(rate, 1500), 1);
  // Drive seeking.
  for (let i = 0; i < 15; i++) mix(out, click(rate, 850 + rnd() * 300), 0.12 + rnd() * 0.12, Math.floor(rate * (0.3 + i * 0.055 + rnd() * 0.03)));
  const at = Math.floor(rate * 1.15), len = Math.floor(rate * 0.13);
  for (let i = 0; i < len; i++) {
    const e = Math.min(1, i / (rate * 0.003), (len - i) / (rate * 0.006));
    out[at + i] += (Math.sin((TAU * 988 * i) / rate) + 0.25 * Math.sin((TAU * 2964 * i) / rate)) * 0.17 * e;
  }
  return finish(out, rate, 0.5);
}

function computerOff(rate: number): Samples {
  const out = silence(rate, 0.6);
  mix(out, click(rate, 1300), 1);
  let p = 0;
  for (let i = 0; i < out.length; i++) { const t = i / rate; p += (TAU * 210 * Math.exp(-t * 3.4)) / rate; out[i] += Math.sin(p) * 0.16 * Math.exp(-t * 6); }
  return finish(out, rate, 0.5);
}

function fridge(rate: number): Samples {
  const rnd = mulberry32(12);
  const out = silence(rate, 1.5);
  const seal = burst(filter(noise(rate, 0.25, rnd), rate, 'band', 520, 0.8), rate, 0.03, 0.06);
  mix(out, seal, 3.2);
  for (const [t, f] of [[0.17, 2350], [0.215, 2890], [0.29, 2510], [1.12, 2430]]) mix(out, strike(rate, 0.25, [[f, 0.2, 0.05], [f * 1.51, 0.1, 0.03]]), 1, Math.floor(t * rate));
  mix(out, strike(rate, 0.3, [[74, 1, 0.05], [131, 0.6, 0.035], [260, 0.2, 0.02]]), 1, Math.floor(1.05 * rate));
  return finish(out, rate, 0.6);
}

function pouring(rate: number, seconds: number, rnd: Rnd, from: number, to: number): Samples {
  const out = silence(rate, seconds);
  mix(out, filter(noise(rate, seconds, rnd), rate, 'band', 1900, 0.5), 0.35);
  // Bubbles: short chirps whose pitch climbs as the cup fills.
  for (let t = 0; t < seconds - 0.06; t += 0.004 + rnd() * 0.012) {
    const f = (from + (to - from) * (t / seconds)) * (0.7 + rnd() * 0.8);
    const g = 0.05 + rnd() * 0.12, d = 0.006 + rnd() * 0.012, s = Math.floor(t * rate);
    for (let i = 0; i < rate * 0.05; i++) { const u = i / rate; out[s + i] += Math.sin(TAU * f * u * (1 + u * 5)) * g * Math.exp(-u / d); }
  }
  return out.map((v, i) => { const t = i / rate; return v * Math.min(1, t / 0.08, (seconds - t) / 0.12); });
}

function coffee(rate: number): Samples {
  const out = silence(rate, 1.75);
  mix(out, pouring(rate, 1.05, mulberry32(7), 420, 1100), 1);
  for (const t of [1.16, 1.29, 1.4, 1.52]) mix(out, strike(rate, 0.2, [[3150, 0.16, 0.035], [4720, 0.08, 0.022], [1480, 0.08, 0.018]]), 1, Math.floor(t * rate));
  return finish(out, rate, 0.5);
}

const tap = (rate: number) => finish(pouring(rate, 1.2, mulberry32(8), 700, 760), rate, 0.45);

/** Cloth or paper: noise with an irregular envelope. */
function rustle(rate: number, seconds: number, freq: number, grain: number, rnd: Rnd): Samples {
  const x = filter(noise(rate, seconds, rnd), rate, 'band', freq, 0.6);
  let e = 0, target = 0;
  return x.map((v, i) => {
    if (i % Math.floor(rate / grain) === 0) target = Math.pow(rnd(), 2.5);
    e += (target - e) * (120 / rate) * 4;
    return v * e * Math.sin((Math.PI * i) / x.length);
  });
}

function bed(rate: number): Samples {
  const rnd = mulberry32(15);
  const out = silence(rate, 1.3);
  mix(out, rustle(rate, 1.2, 900, 14, rnd), 1.3);
  mix(out, creak(rate, 0.34, 540, rnd), 0.22, Math.floor(rate * 0.16));
  mix(out, creak(rate, 0.26, 460, rnd), 0.16, Math.floor(rate * 0.68));
  return finish(out, rate, 0.5);
}

const paper = (rate: number) => finish(rustle(rate, 0.6, 3300, 60, mulberry32(16)), rate, 0.35);

function door(rate: number): Samples {
  const rnd = mulberry32(18);
  const out = silence(rate, 0.85);
  mix(out, creak(rate, 0.42, 260, rnd), 0.5);
  mix(out, click(rate, 1700), 0.5, Math.floor(rate * 0.5));
  mix(out, strike(rate, 0.2, [[105, 0.5, 0.04], [188, 0.3, 0.03]]), 0.6, Math.floor(rate * 0.51));
  return finish(out, rate, 0.45);
}

function curtain(rate: number): Samples {
  const rnd = mulberry32(19);
  const out = rustle(rate, 0.55, 1500, 24, rnd);
  for (let i = 0; i < 6; i++) mix(out, click(rate, 2900 + rnd() * 700), 0.05, Math.floor(rate * (0.05 + i * 0.06)));
  return finish(out, rate, 0.4);
}

const tick = (rate: number) => finish(strike(rate, 0.08, [[620, 0.6, 0.01], [930, 0.3, 0.007]]), rate, 0.3);

/** A car on wet tarmac, four floors down. */
function car(rate: number): Samples {
  const rnd = mulberry32(23);
  const s = 6;
  const hiss = filter(filter(noise(rate, s, rnd), rate, 'low', 850), rate, 'high', 160);
  const body = filter(noise(rate, s, rnd), rate, 'low', 110);
  return finish(hiss.map((v, i) => { const u = (i / rate - 2.7) / 1.15; return (v * 0.8 + body[i] * 1.4) * Math.exp(-u * u); }), rate, 0.5);
}

/** The heating pipes, thinking about it. */
function pipe(rate: number): Samples {
  const out = silence(rate, 1.3);
  for (const [t, g] of [[0, 1], [0.31, 0.55], [0.86, 0.35]]) mix(out, strike(rate, 0.4, [[388, 0.5, 0.07], [861, 0.25, 0.05], [1490, 0.12, 0.03]]), g, Math.floor(t * rate));
  return finish(filter(out, rate, 'low', 1300), rate, 0.4);
}

function rain(rate: number, seed: number): Samples {
  const rnd = mulberry32(seed);
  const f = Math.floor(rate * 0.8), seconds = 9;
  const x = silence(rate, seconds + 0.8);
  mix(x, filter(filter(noise(rate, seconds + 0.8, rnd), rate, 'low', 2600, 0.5), rate, 'high', 350, 0.5), 0.5);
  mix(x, filter(noise(rate, seconds + 0.8, rnd), rate, 'band', 5200, 0.6), 0.1);
  // Individual drops on glass and sill.
  const drops = 950;
  for (let i = 0; i < drops; i++) {
    const at = Math.floor(rnd() * (x.length - rate * 0.03));
    const hz = 1100 + rnd() * rnd() * 4200, g = 0.05 + Math.pow(rnd(), 5) * 0.65, d = 0.0015 + rnd() * 0.004;
    for (let k = 0; k < rate * 0.024; k++) { const t = k / rate; x[at + k] += Math.sin(TAU * hz * t) * g * Math.exp(-t / d); }
  }
  return level(loop(x, f), 0.16);
}

function city(rate: number, seed: number): Samples {
  const rnd = mulberry32(seed);
  const seconds = 13;
  const low = filter(noise(rate, seconds + 1, rnd), rate, 'low', 140);
  const air = filter(noise(rate, seconds + 1, rnd), rate, 'band', 420, 0.5);
  const x = low.map((v, i) => { const t = i / rate; return v * (0.8 + 0.2 * Math.sin((TAU * 2 * t) / seconds)) + air[i] * 0.12; });
  return level(loop(x, rate), 0.16);
}

/** Steady machine hum. Whole cycles per second keep the loop seamless. */
function hum(rate: number, tones: [number, number][], air: number, airFreq: number, seed: number): Samples {
  const rnd = mulberry32(seed);
  const n = rate * 4;
  const hiss = loop(filter(noise(rate, 4.5, rnd), rate, 'band', airFreq, 0.7), Math.floor(rate * 0.5));
  const x = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / rate;
    let v = (hiss[i] ?? 0) * air;
    for (const [f, g] of tones) v += Math.sin(TAU * f * t) * g;
    x[i] = v * (1 + 0.05 * Math.sin(TAU * 0.5 * t));
  }
  return level(x, 0.16);
}

const steps = (surface: Surface) => (rate: number) => Array.from({ length: 8 }, (_, i) => footstep(rate, surface, i));
const one = (f: (rate: number) => Samples) => (rate: number) => [f(rate)];

/** Alternatives are chosen at random on each play. */
export const EFFECTS = {
  stepPlanks: steps('planks'), stepLino: steps('lino'), stepTile: steps('tile'), stepRug: steps('rug'),
  switch: one(lightSwitch), computerOn: one(computerOn), computerOff: one(computerOff),
  fridge: one(fridge), coffee: one(coffee), tap: one(tap), bed: one(bed), paper: one(paper),
  door: one(door), curtain: one(curtain), tick: one(tick), car: one(car), pipe: one(pipe),
} satisfies Record<string, (rate: number) => Samples[]>;

/** Seamless loops; two entries make a stereo pair. */
export const LOOPS = {
  rain: (rate: number) => [rain(rate, 1), rain(rate, 2)],
  city: (rate: number) => [city(rate, 3), city(rate, 4)],
  fan: (rate: number) => [hum(rate, [[118, 0.2], [236, 0.1], [354, 0.03]], 1.6, 520, 5)],
  fridgeHum: (rate: number) => [hum(rate, [[50, 0.5], [100, 0.7], [150, 0.18], [200, 0.12]], 0.25, 300, 6)],
} satisfies Record<string, (rate: number) => Samples[]>;

export type EffectId = keyof typeof EFFECTS;
export type LoopId = keyof typeof LOOPS;

/** Decaying noise used as the room's reverb. */
export function roomImpulse(rate: number, seed: number): Samples {
  const rnd = mulberry32(seed);
  const x = filter(noise(rate, 0.45, rnd), rate, 'low', 3800);
  return level(x.map((v, i) => { const t = i / rate; return t < 0.004 ? 0 : v * Math.exp(-t / 0.075); }), 0.03);
}
