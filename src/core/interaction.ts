import type { Vec2 } from './iso';
import { heading } from './iso';

export interface InteractionPoint { id: string; x: number; y: number; radius: number }

/** Closest reachable interaction, preferring what the player is facing. */
export function pickInteraction<T extends InteractionPoint>(
  player: Vec2, facing: number, points: readonly T[], currentId: string | null,
): T | null {
  let best: T | null = null;
  let bestScore = Infinity;
  for (const p of points) {
    const dx = p.x - player.x;
    const dy = p.y - player.y;
    const d = Math.hypot(dx, dy);
    if (d > p.radius) continue;
    const off = d < 0.05 ? 0 : 1 - Math.cos(heading(dx, dy) - facing);
    // Hysteresis keeps the prompt from flickering between two close objects.
    const score = d / p.radius + off * 0.55 - (p.id === currentId ? 0.15 : 0);
    if (score < bestScore) { best = p; bestScore = score; }
  }
  return best;
}
