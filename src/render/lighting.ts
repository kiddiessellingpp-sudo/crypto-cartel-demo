import { skyAt } from '../core/daylight';
import { rainAt } from '../core/weather';
import type { LightId, MapDef } from '../data/types';
import { LIGHT_COUNT, MAX_ACTORS } from './glsl';

type Uniforms = Record<string, { type: string; value: unknown }>;

/** Owns every live lighting value and feeds both shaders. */
export class Lighting {
  readonly fill = { x: 0, y: 0, z: 0 };
  readonly beam = { x: 0, y: 0, z: 0 };
  readonly lightPos = new Float32Array(LIGHT_COUNT * 4);
  readonly lightColor = new Float32Array(LIGHT_COUNT * 4);
  readonly actors = new Float32Array(MAX_ACTORS * 4);
  readonly feet = new Float32Array(MAX_ACTORS * 4);
  day = 0;
  rain = 0;
  exposure = 1;
  private readonly level: number[];
  private flicker = 1;
  private flickerUntil = 0;
  private nextFlicker = 9;

  constructor(private readonly map: MapDef, lights: Record<LightId, boolean>) {
    if (map.lights.length !== LIGHT_COUNT) throw new Error(`Map ${map.id} must define ${LIGHT_COUNT} lights`);
    this.level = map.lights.map((l) => (lights[l.id] ? 1 : 0));
    map.lights.forEach((l, i) => {
      this.lightPos.set([l.x, l.y, l.h, 0], i * 4);
      this.lightColor.set([...l.color.map((c) => c * l.intensity), l.glow], i * 4);
    });
  }

  update(dt: number, seconds: number, time: number, lights: Record<LightId, boolean>): void {
    this.rain = rainAt(time);
    const sky = skyAt(time, this.rain);
    this.day = sky.day;
    [this.fill.x, this.fill.y, this.fill.z] = sky.fill;
    [this.beam.x, this.beam.y, this.beam.z] = sky.beam;

    // The old bulb dips now and then; a gentle sag, never a strobe.
    if (seconds > this.nextFlicker) {
      this.flickerUntil = seconds + 0.35;
      this.nextFlicker = seconds + 14 + ((seconds * 7919) % 20);
    }
    const target = seconds < this.flickerUntil ? 0.62 : 1;
    this.flicker += (target - this.flicker) * (1 - Math.exp(-dt * 14));

    let lamps = 0;
    this.map.lights.forEach((l, i) => {
      const on = lights[l.id] ? 1 : 0;
      this.level[i] += (on - this.level[i]) * (1 - Math.exp(-dt * (on ? 16 : 11)));
      let v = this.level[i];
      if (l.id === 'ceiling') v *= this.flicker;
      if (l.id === 'monitor') v *= 0.93 + 0.07 * Math.sin(seconds * 1.9) * Math.sin(seconds * 0.73);
      this.lightPos[i * 4 + 3] = v < 0.002 ? 0 : v;
      lamps += v * l.intensity;
    });
    // Eyes adjust: open up in the dark, close down in bright scenes.
    const brightness = sky.fill[1] * 2.1 + lamps * 0.05;
    const wanted = 2.7 / (0.62 + brightness);
    this.exposure += (Math.min(3.6, wanted) - this.exposure) * (1 - Math.exp(-dt * 2.5));
  }

  /** `feet` holds both foot positions relative to the actor. */
  setActor(i: number, x: number, y: number, height: number, feet: Float32Array): void {
    const k = i * 4;
    this.actors[k] = x;
    this.actors[k + 1] = y;
    this.actors[k + 2] = height;
    this.actors[k + 3] = 1;
    for (let j = 0; j < 4; j++) this.feet[k + j] = feet[j] + (j % 2 ? y : x);
  }

  /** Uniform declarations shared by the room and actor shaders. */
  uniforms(): Uniforms {
    const { window: w, beamDir } = this.map;
    const len = Math.hypot(...beamDir);
    return {
      uFill: { type: '3f', value: { ...this.fill } },
      uBeam: { type: '3f', value: { ...this.beam } },
      uBeamDir: { type: '3f', value: { x: beamDir[0] / len, y: beamDir[1] / len, z: beamDir[2] / len } },
      uWindow: { type: '4f', value: { x: w.x0, y: w.x1, z: w.h0, w: w.h1 } },
      uLightPos: { type: '4fv', value: null },
      uLightColor: { type: '4fv', value: null },
      uActors: { type: '4fv', value: null },
      uFeet: { type: '4fv', value: null },
      uTime: { type: '1f', value: 0 },
      uExposure: { type: '1f', value: 1 },
    };
  }

  apply(shader: Phaser.GameObjects.Shader, seconds: number): void {
    const u = shader.uniforms as Uniforms;
    u.uFill.value = this.fill;
    u.uBeam.value = this.beam;
    u.uLightPos.value = this.lightPos;
    u.uLightColor.value = this.lightColor;
    u.uActors.value = this.actors;
    if (u.uFeet) u.uFeet.value = this.feet;
    // Wrapped so shader noise keeps its precision in long sessions.
    u.uTime.value = seconds % 600;
    u.uExposure.value = this.exposure;
  }
}
