import { minuteOfDay } from './clock';

export type Rgb = [number, number, number];

export interface SkyState {
  /** Soft light filling the room. */
  fill: Rgb;
  /** Directional light entering through the window. */
  beam: Rgb;
  /** 0 = night city, 1 = daytime city. */
  day: number;
}

interface Key extends SkyState { hour: number }

const KEYS: Key[] = [
  { hour: 0, fill: [0.030, 0.040, 0.062], beam: [0.10, 0.16, 0.30], day: 0 },
  { hour: 5, fill: [0.032, 0.043, 0.066], beam: [0.11, 0.17, 0.31], day: 0 },
  { hour: 6.5, fill: [0.10, 0.105, 0.135], beam: [0.55, 0.42, 0.40], day: 0.35 },
  { hour: 8, fill: [0.40, 0.385, 0.38], beam: [2.9, 2.1, 1.35], day: 0.9 },
  { hour: 12, fill: [0.58, 0.585, 0.585], beam: [3.6, 3.25, 2.75], day: 1 },
  { hour: 16, fill: [0.47, 0.44, 0.40], beam: [3.3, 2.35, 1.4], day: 0.95 },
  { hour: 18, fill: [0.14, 0.115, 0.125], beam: [1.5, 0.68, 0.32], day: 0.5 },
  { hour: 19.5, fill: [0.046, 0.052, 0.08], beam: [0.17, 0.18, 0.31], day: 0.08 },
  { hour: 24, fill: [0.030, 0.040, 0.062], beam: [0.10, 0.16, 0.30], day: 0 },
];

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Sky at a game time. Rain (0..1) flattens and greys the light. */
export function skyAt(time: number, rain: number): SkyState {
  const hour = minuteOfDay(time) / 60;
  const i = KEYS.findIndex((k) => k.hour > hour);
  const b = KEYS[i];
  const a = KEYS[i - 1];
  const t = (hour - a.hour) / (b.hour - a.hour);
  const rgb = (p: Rgb, q: Rgb): Rgb => [mix(p[0], q[0], t), mix(p[1], q[1], t), mix(p[2], q[2], t)];
  const beam = rgb(a.beam, b.beam);
  const grey = (beam[0] + beam[1] + beam[2]) / 3;
  const day = mix(a.day, b.day, t);
  const overcast = rain * day;
  return {
    fill: rgb(a.fill, b.fill).map((c) => c * (1 - 0.25 * overcast)) as Rgb,
    beam: beam.map((c) => mix(c, grey * 0.35, overcast * 0.9)) as Rgb,
    day,
  };
}
