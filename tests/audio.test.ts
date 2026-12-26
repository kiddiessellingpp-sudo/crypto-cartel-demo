import { describe, expect, it } from 'vitest';
import { EFFECTS, LOOPS } from '../src/audio/synth';
import { surfaceAt } from '../src/core/world';
import { APARTMENT } from '../src/data/maps/apartment';

const RATE = 24000;
const peak = (x: Float32Array) => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
const mean = (x: Float32Array) => x.reduce((s, v) => s + v, 0) / x.length;

describe('synthesised sound', () => {
  it.each(Object.entries(EFFECTS))('%s is audible, unclipped and click-free', (_id, make) => {
    for (const x of make(RATE)) {
      expect(x.every(Number.isFinite)).toBe(true);
      expect(peak(x)).toBeGreaterThan(0.2);
      expect(peak(x)).toBeLessThanOrEqual(1);
      expect(Math.abs(mean(x))).toBeLessThan(0.01);
      expect(Math.abs(x[0])).toBeLessThan(0.02);
      expect(Math.abs(x[x.length - 1])).toBeLessThan(0.02);
    }
  });
  it.each(Object.entries(LOOPS))('%s loops without a seam', (_id, make) => {
    for (const x of make(RATE)) {
      expect(x.every(Number.isFinite)).toBe(true);
      let step = 0;
      for (let i = 1; i < x.length; i++) step = Math.max(step, Math.abs(x[i] - x[i - 1]));
      expect(Math.abs(x[0] - x[x.length - 1])).toBeLessThanOrEqual(step);
    }
  });
});

it('knows the floor underfoot', () => {
  expect(surfaceAt(APARTMENT, 1.2, 5.3)).toBe('lino');
  expect(surfaceAt(APARTMENT, 7, 5.5)).toBe('tile');
  expect(surfaceAt(APARTMENT, 3.5, 3.2)).toBe('rug');
  expect(surfaceAt(APARTMENT, 6.5, 2)).toBe('planks');
});
