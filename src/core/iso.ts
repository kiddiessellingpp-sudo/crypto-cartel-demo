import { VIEW } from '../config/view';

/**
 * Orthographic isometric projection shared by the art baker, shaders and game.
 *
 * Projection-plane coordinates (sx, sy) are in metres, with sy pointing down.
 * "Nearness" n grows toward the camera; (sx, sy, n) maps 1:1 to world space.
 */
export interface Vec2 { x: number; y: number }
export interface Vec3 { x: number; y: number; h: number }

export const SIN = Math.sin(VIEW.elevation);
export const COS = Math.cos(VIEW.elevation);
const R = Math.SQRT1_2;

export function project(x: number, y: number, h = 0): Vec2 {
  return { x: (x - y) * R, y: (x + y) * R * SIN - h * COS };
}

export function nearness(x: number, y: number, h = 0): number {
  return (x + y) * R * COS + h * SIN;
}

export function unproject(sx: number, sy: number, n: number): Vec3 {
  const a = sy * SIN + n * COS;
  return { x: (a + sx) * R, y: (a - sx) * R, h: n * SIN - sy * COS };
}

/** Screen-relative input (right, down) to a ground-plane direction, unit length. */
export function inputToGround(right: number, down: number): Vec2 {
  const x = right + down;
  const y = down - right;
  const len = Math.hypot(x, y);
  return len === 0 ? { x: 0, y: 0 } : { x: x / len, y: y / len };
}

/** Heading for a ground direction; 0 faces +y, growing toward +x. */
export function heading(dx: number, dy: number): number {
  return Math.atan2(dx, dy);
}
