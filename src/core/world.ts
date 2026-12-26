import { FOOTPRINTS } from '../data/furniture';
import type { MapDef } from '../data/types';
import type { Bounds, Collider } from './collision';

/** Derives static colliders from map data. */
export function buildColliders(map: MapDef): Collider[] {
  const out: Collider[] = map.walls.map((w) => ({ kind: 'rect', x0: w.x0, y0: w.y0, x1: w.x1, y1: w.y1 }));
  for (const o of map.objects) {
    const f = FOOTPRINTS[o.model];
    if (!f || o.collide === false) continue;
    if ('r' in f) {
      out.push({ kind: 'circle', x: o.x, y: o.y, r: f.r });
      continue;
    }
    // Rotated footprints use their axis-aligned bounds.
    const a = ((o.rot ?? 0) * Math.PI) / 180;
    const c = Math.abs(Math.cos(a));
    const s = Math.abs(Math.sin(a));
    const skew = Math.min(c, s) > 0.02 ? 0.92 : 1;
    const hw = ((f.w * c + f.d * s) / 2) * skew;
    const hd = ((f.w * s + f.d * c) / 2) * skew;
    out.push({ kind: 'rect', x0: o.x - hw, y0: o.y - hd, x1: o.x + hw, y1: o.y + hd });
  }
  return out;
}

export function mapBounds(map: MapDef): Bounds {
  return { x0: 0, y0: 0, x1: map.width, y1: map.depth };
}
