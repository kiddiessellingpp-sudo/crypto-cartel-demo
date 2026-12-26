import { describe, expect, it } from 'vitest';
import { PLAYER } from '../src/config/player';
import { DAY, formatDate, formatTime, minutesUntil } from '../src/core/clock';
import { moveCircle, overlaps } from '../src/core/collision';
import { skyAt } from '../src/core/daylight';
import { pickInteraction } from '../src/core/interaction';
import { inputToGround, nearness, project, unproject } from '../src/core/iso';
import { PlayerBody } from '../src/core/player';
import { mulberry32 } from '../src/core/random';
import { rainAt } from '../src/core/weather';
import { buildColliders, mapBounds } from '../src/core/world';
import { APARTMENT } from '../src/data/maps/apartment';

describe('iso', () => {
  it('unproject inverts project', () => {
    const s = project(3.2, 5.1, 1.4);
    const p = unproject(s.x, s.y, nearness(3.2, 5.1, 1.4));
    expect(p.x).toBeCloseTo(3.2);
    expect(p.y).toBeCloseTo(5.1);
    expect(p.h).toBeCloseTo(1.4);
  });
  it('maps screen-relative input onto the screen', () => {
    for (const [r, d] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
      const g = inputToGround(r, d);
      const s = project(g.x, g.y);
      expect(Math.sign(Math.round(s.x * 1e6))).toBe(r);
      expect(Math.sign(Math.round(s.y * 1e6))).toBe(d);
      expect(Math.hypot(g.x, g.y)).toBeCloseTo(1);
    }
  });
});

describe('collision', () => {
  const bounds = { x0: 0, y0: 0, x1: 10, y1: 10 };
  const wall = [{ kind: 'rect', x0: 4, y0: 0, x1: 4.1, y1: 10 }] as const;
  it('does not tunnel through thin walls', () => {
    expect(moveCircle({ x: 2, y: 5 }, 6, 0, 0.2, wall, bounds).x).toBeCloseTo(3.8);
  });
  it('slides along walls', () => {
    const p = moveCircle({ x: 3.8, y: 5 }, 0.5, 0.5, 0.2, wall, bounds);
    expect(p.x).toBeCloseTo(3.8);
    expect(p.y).toBeCloseTo(5.5);
  });
});

describe('apartment', () => {
  const colliders = buildColliders(APARTMENT);
  const bounds = mapBounds(APARTMENT);
  const r = PLAYER.radius;

  it('never lets a random walker into a wall or furniture', () => {
    const rnd = mulberry32(5);
    let p = { x: APARTMENT.spawn.x, y: APARTMENT.spawn.y };
    let a = 0;
    for (let i = 0; i < 40000; i++) {
      if (i % 25 === 0) a = rnd() * Math.PI * 2;
      p = moveCircle(p, Math.cos(a) * 0.08, Math.sin(a) * 0.08, r, colliders, bounds);
      if (overlaps(p, r, colliders, bounds)) throw new Error(`stuck at ${p.x},${p.y}`);
    }
  });

  it('has a clear spawn and every interaction reachable on foot', () => {
    const step = 0.05;
    const key = (i: number, j: number) => i * 1000 + j;
    const free = (i: number, j: number) => !overlaps({ x: i * step, y: j * step }, r, colliders, bounds);
    const start: [number, number] = [Math.round(APARTMENT.spawn.x / step), Math.round(APARTMENT.spawn.y / step)];
    expect(free(...start)).toBe(true);
    const seen = new Set([key(...start)]);
    const queue = [start];
    while (queue.length) {
      const [i, j] = queue.pop()!;
      for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]] as [number, number][]) {
        if (!seen.has(key(a, b)) && free(a, b)) { seen.add(key(a, b)); queue.push([a, b]); }
      }
    }
    const cells = [...seen].map((k) => ({ x: Math.floor(k / 1000) * step, y: (k % 1000) * step }));
    for (const it of APARTMENT.interactions) {
      const wins = cells.some((c) => {
        for (let f = 0; f < 16; f++) if (pickInteraction(c, (f * Math.PI) / 8, APARTMENT.interactions, null)?.id === it.id) return true;
        return false;
      });
      expect(wins, it.id).toBe(true);
    }
  });

  it('links every interactive object to a defined interaction', () => {
    const ids = new Set(APARTMENT.interactions.map((i) => i.id));
    for (const o of APARTMENT.objects) if (o.interaction) expect(ids.has(o.interaction), o.interaction).toBe(true);
    for (const id of ids) expect(APARTMENT.objects.some((o) => o.interaction === id), id).toBe(true);
  });
});

describe('time', () => {
  it('formats and rolls over days', () => {
    expect(formatTime(DAY + 61.9)).toBe('01:01');
    expect(formatDate(0)).toBe('Mon 3 Nov');
    expect(minutesUntil(22 * 60, 420)).toBe(540);
    expect(minutesUntil(420, 420)).toBe(DAY);
  });
  it('gives finite sky and rain values all day', () => {
    for (let t = 0; t < DAY * 5; t += 7) {
      const s = skyAt(t, rainAt(t));
      for (const v of [...s.fill, ...s.beam, s.day, rainAt(t)]) expect(v >= 0 && Number.isFinite(v)).toBe(true);
    }
    expect(skyAt(720, 0).day).toBeGreaterThan(skyAt(0, 0).day);
  });
});

describe('player motion', () => {
  const bounds = { x0: 0, y0: 0, x1: 100, y1: 100 };
  const run = (fps: number, colliders: Parameters<PlayerBody['update']>[3] = []) => {
    const p = new PlayerBody({ x: 5, y: 5, facing: 0 });
    const track: number[] = [];
    for (let i = 0; i < fps * 2; i++) {
      const t = i / fps;
      p.update(1 / fps, t < 1 ? { x: Math.SQRT1_2, y: Math.SQRT1_2 } : { x: 0, y: 0 }, false, colliders, bounds);
      track.push(p.speed);
    }
    return { p, track };
  };
  it('covers the same ground at any frame rate', () => {
    const a = run(30).p, b = run(240).p;
    expect(Math.abs(a.x - b.x)).toBeLessThan(0.02);
  });
  it('changes speed without steps', () => {
    const { track } = run(240);
    for (let i = 1; i < track.length; i++) expect(Math.abs(track[i] - track[i - 1])).toBeLessThan(0.08);
    expect(track[track.length - 1]).toBeLessThan(0.01);
  });
  it('glides along a wall at a steady speed', () => {
    const wall = [{ kind: 'rect', x0: 5.21, y0: 0, x1: 6, y1: 50 }] as const;
    const { p, track } = run(240, wall);
    expect(p.y).toBeGreaterThan(6);
    const cruise = track.slice(150, 235);
    expect(Math.max(...cruise) - Math.min(...cruise)).toBeLessThan(0.02);
  });
  it('turns the short way round', () => {
    const p = new PlayerBody({ x: 5, y: 5, facing: 3 });
    const d = { x: Math.sin(-3), y: Math.cos(-3) };
    for (let i = 0; i < 60; i++) { p.update(1 / 60, d, false, [], bounds); expect(p.facing).toBeGreaterThan(2.9); }
  });
});

describe('footfalls', () => {
  it('lands two feet per stride, and none while standing', () => {
    const p = new PlayerBody({ x: 5, y: 50, facing: 0 });
    const b = { x0: 0, y0: 0, x1: 100, y1: 100 };
    const start = p.x;
    for (let i = 0; i < 600; i++) p.update(1 / 60, { x: 1, y: 0 }, false, [], b);
    expect(Math.abs(p.steps - ((p.x - start) / PLAYER.walkStride) * 2)).toBeLessThan(2.5);
    for (let i = 0; i < 60; i++) p.update(1 / 60, { x: 0, y: 0 }, false, [], b);
    const rest = p.steps;
    for (let i = 0; i < 300; i++) p.update(1 / 60, { x: 0, y: 0 }, false, [], b);
    expect(p.steps).toBe(rest);
  });
});
