import type { Vec2 } from './iso';

export type Collider =
  | { kind: 'rect'; x0: number; y0: number; x1: number; y1: number }
  | { kind: 'circle'; x: number; y: number; r: number };

export interface Bounds { x0: number; y0: number; x1: number; y1: number }

/** Push a circle out of one collider. Mutates p; returns whether it moved. */
function pushOut(p: Vec2, r: number, c: Collider): boolean {
  if (c.kind === 'circle') {
    const dx = p.x - c.x;
    const dy = p.y - c.y;
    const min = r + c.r;
    const d = Math.hypot(dx, dy);
    if (d >= min) return false;
    if (d < 1e-6) { p.x += min; return true; }
    p.x = c.x + (dx / d) * min;
    p.y = c.y + (dy / d) * min;
    return true;
  }
  const nx = Math.max(c.x0, Math.min(p.x, c.x1));
  const ny = Math.max(c.y0, Math.min(p.y, c.y1));
  const dx = p.x - nx;
  const dy = p.y - ny;
  const d = Math.hypot(dx, dy);
  if (d >= r) return false;
  if (d > 1e-6) {
    p.x = nx + (dx / d) * r;
    p.y = ny + (dy / d) * r;
    return true;
  }
  // Centre is inside the rectangle: leave through the closest side.
  const sides = [p.x - c.x0, c.x1 - p.x, p.y - c.y0, c.y1 - p.y];
  const side = sides.indexOf(Math.min(...sides));
  if (side === 0) p.x = c.x0 - r;
  else if (side === 1) p.x = c.x1 + r;
  else if (side === 2) p.y = c.y0 - r;
  else p.y = c.y1 + r;
  return true;
}

export function overlaps(p: Vec2, r: number, colliders: readonly Collider[], bounds: Bounds): boolean {
  const e = 1e-4;
  if (p.x < bounds.x0 + r - e || p.x > bounds.x1 - r + e || p.y < bounds.y0 + r - e || p.y > bounds.y1 - r + e) return true;
  return colliders.some((c) => pushOut({ x: p.x, y: p.y }, r - e, c));
}

/**
 * Move a circle, sliding along obstacles. Sub-steps stop it from tunnelling,
 * and a step that cannot be resolved (a wedge) is discarded.
 */
export function moveCircle(
  from: Vec2, dx: number, dy: number, r: number,
  colliders: readonly Collider[], bounds: Bounds,
): Vec2 {
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / (r * 0.5)));
  let p = { x: from.x, y: from.y };
  for (let i = 0; i < steps; i++) {
    const next = { x: p.x + dx / steps, y: p.y + dy / steps };
    for (let k = 0; k < 6; k++) {
      let moved = false;
      for (const c of colliders) moved = pushOut(next, r, c) || moved;
      next.x = Math.max(bounds.x0 + r, Math.min(next.x, bounds.x1 - r));
      next.y = Math.max(bounds.y0 + r, Math.min(next.y, bounds.y1 - r));
      if (!moved) break;
    }
    if (overlaps(next, r, colliders, bounds)) break;
    p = next;
  }
  return p;
}
