import { mulberry32 } from './random';

const SPELL = 180; // minutes per weather spell

function spell(i: number): number {
  if (i <= 9) return 0.9; // the opening night is wet until dawn
  const r = mulberry32(i * 7919 + 13)();
  return r < 0.45 ? 0 : 0.35 + r * 0.65;
}

/** Rain intensity 0..1; deterministic from game time, so saves need no extra state. */
export function rainAt(time: number): number {
  const p = time / SPELL;
  const i = Math.floor(p);
  const t = Math.max(0, (p - i - 0.8) / 0.2);
  return spell(i) + (spell(i + 1) - spell(i)) * t * t * (3 - 2 * t);
}
