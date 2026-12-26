import { PLAYER } from '../config/player';
import type { Bounds, Collider } from './collision';
import { moveCircle } from './collision';
import { heading, type Vec2 } from './iso';
import { Spring } from './spring';

/** Everything a character rig needs to pose itself, as continuous values. */
export interface Motion {
  /** Seconds, for breathing and idle sway. */
  time: number;
  /** Position in the gait cycle, 0..1. */
  phase: number;
  /** 0 standing, 1 full walk. */
  walk: number;
  /** 0 walking, 1 full run. */
  run: number;
  /** Forward lean from speeding up (+) or braking (-), about -1..1. */
  lean: number;
  /** Turn rate, for banking into curves, rad/s. */
  turn: number;
  /** Where the head looks relative to the body, rad. */
  look: number;
}

const ramp = (a: number, b: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Movement simulation, independent of rendering. */
export class PlayerBody {
  x: number;
  y: number;
  /** Footfalls so far; increases as each foot lands. */
  steps = 0;
  readonly motion: Motion = { time: 0, phase: 0, walk: 0, run: 0, lean: 0, turn: 0, look: 0 };
  private readonly velX = new Spring(0);
  private readonly velY = new Spring(0);
  private readonly angle: Spring;
  private readonly pace = new Spring(0);
  private readonly lean = new Spring(0);
  private readonly bank = new Spring(0);
  private readonly head = new Spring(0);

  constructor(spawn: { x: number; y: number; facing: number }) {
    this.x = spawn.x;
    this.y = spawn.y;
    this.angle = new Spring(spawn.facing);
  }

  get vx(): number { return this.velX.value; }
  get vy(): number { return this.velY.value; }
  get speed(): number { return Math.hypot(this.vx, this.vy); }
  get facing(): number { return this.angle.value; }
  get gait(): 'idle' | 'walk' | 'run' { return this.motion.walk < 0.15 ? 'idle' : this.motion.run > 0.5 ? 'run' : 'walk'; }

  /** Teleport, standing still. */
  place(x: number, y: number, facing: number): void {
    this.x = x;
    this.y = y;
    this.angle.snap(facing);
    this.halt();
  }

  halt(): void {
    this.velX.snap(0);
    this.velY.snap(0);
  }

  /** `dir` is a unit ground-plane vector, or zero to stop. */
  update(dt: number, dir: Vec2, sprint: boolean, colliders: readonly Collider[], bounds: Bounds): void {
    if (dt <= 0) return;
    const moving = dir.x !== 0 || dir.y !== 0;
    const target = moving ? (sprint ? PLAYER.sprintSpeed : PLAYER.walkSpeed) : 0;
    const time = moving ? PLAYER.startTime : PLAYER.stopTime;
    const ox = this.vx, oy = this.vy;
    this.velX.update(dir.x * target, time, dt);
    this.velY.update(dir.y * target, time, dt);

    // Trapezoidal step: the path is the same at 60 and 240 fps.
    const dx = ((ox + this.vx) / 2) * dt;
    const dy = ((oy + this.vy) / 2) * dt;
    const to = moveCircle(this, dx, dy, PLAYER.radius, colliders, bounds);
    const mx = to.x - this.x, my = to.y - this.y;
    this.x = to.x;
    this.y = to.y;
    // Cancel only the motion going into the obstacle; keep gliding along it.
    const bx = dx - mx, by = dy - my;
    const blocked = Math.hypot(bx, by);
    if (blocked > 1e-7) {
      const nx = bx / blocked, ny = by / blocked;
      const into = this.vx * nx + this.vy * ny;
      if (into > 0) { this.velX.value -= into * nx; this.velY.value -= into * ny; }
      const push = this.velX.velocity * nx + this.velY.velocity * ny;
      if (push > 0) { this.velX.velocity -= push * nx; this.velY.velocity -= push * ny; }
    }

    const want = moving ? heading(dir.x, dir.y) : this.facing;
    const off = wrap(want - this.facing);
    this.angle.update(this.facing + off, PLAYER.turnTime, dt);

    const m = this.motion;
    const travelled = Math.hypot(mx, my);
    const speed = this.pace.update(travelled / dt, 0.07, dt);
    m.time += dt;
    m.walk = ramp(0.05, 1.5, speed);
    m.run = ramp(2.3, 3.6, speed);
    const stride = PLAYER.walkStride * (0.45 + 0.55 * m.walk);
    const next = m.phase + travelled / (stride + (PLAYER.runStride - stride) * m.run);
    // Each foot lands just after its furthest reach, half a cycle apart.
    const landed = (p: number) => Math.floor((p - 0.3) * 2);
    if (landed(next) !== landed(m.phase) && m.walk > 0.25) this.steps++;
    m.phase = next % 1;
    const accel = (this.speed - Math.hypot(ox, oy)) / dt;
    m.lean = this.lean.update(Math.max(-1, Math.min(1, accel / 24)), 0.14, dt);
    m.turn = this.bank.update(Math.max(-9, Math.min(9, this.angle.velocity)), 0.12, dt);
    // The head leads the body into a turn.
    m.look = this.head.update(Math.max(-0.7, Math.min(0.7, off)), 0.07, dt);
  }
}
