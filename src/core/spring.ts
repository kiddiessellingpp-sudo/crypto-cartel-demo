/**
 * Critically damped spring: eases in and out with no overshoot, and gives the
 * same motion at any frame rate (it is solved exactly, not stepped).
 */
export class Spring {
  velocity = 0;
  constructor(public value: number) {}

  /** `time` is roughly how long the value takes to catch up, in seconds. */
  update(target: number, time: number, dt: number): number {
    const w = 2 / Math.max(1e-4, time);
    const offset = this.value - target;
    const k = (this.velocity + w * offset) * dt;
    const e = Math.exp(-w * dt);
    this.value = target + (offset + k) * e;
    this.velocity = (this.velocity - w * k) * e;
    return this.value;
  }

  snap(value: number): void {
    this.value = value;
    this.velocity = 0;
  }
}
