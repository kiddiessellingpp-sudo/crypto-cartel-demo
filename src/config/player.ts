export const PLAYER = {
  radius: 0.21,
  height: 1.76,
  walkSpeed: 2.15,
  sprintSpeed: 3.9,
  /** Spring response times in seconds; larger is heavier. */
  startTime: 0.1,
  stopTime: 0.12,
  turnTime: 0.085,
  /** Metres covered by one full gait cycle, so feet do not slide. */
  walkStride: 1.36,
  runStride: 2.35,
} as const;
