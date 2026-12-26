/** Projection and rendering constants. Ground is (x, y) in metres; h is height. */
export const VIEW = {
  /** Camera elevation above the horizon. */
  elevation: (34 * Math.PI) / 180,
  /** Phaser world pixels per metre on the projection plane. */
  ppm: 100,
  zoom: { min: 0.8, max: 2.6, initial: 1.35, step: 1.12, time: 0.16 },
  /** Spring response time in seconds, and how far ahead of the player to look. */
  camera: { time: 0.3, lookAhead: 0.34, windowTime: 0.75 },
  /** Device pixel ratio is honoured up to this value. */
  maxDpr: 2,
} as const;
