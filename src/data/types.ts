import type { ModelName } from '../art/models';
import type { EffectId } from '../audio/synth';

/** Light groups are baked separately so each can be dimmed or tinted live. */
export type LightId = 'ceiling' | 'desk' | 'bedside' | 'kitchen' | 'monitor';

export interface LightDef {
  id: LightId;
  x: number; y: number; h: number;
  /** Candela-like strength, shared by the bake and the live character lighting. */
  intensity: number;
  /** Emitter half-size in metres [x, y, h]; larger means softer shadows. */
  size: [number, number, number];
  color: [number, number, number];
  on: boolean;
  /** Strength of the visible halo. */
  glow: number;
}

export interface Placement {
  model: ModelName;
  x: number; y: number;
  /** Height above the floor. */
  h?: number;
  /** Rotation in degrees; 0 faces +y (toward the lower left of the screen). */
  rot?: number;
  /** Links the object to an interaction, for highlighting. */
  interaction?: string;
  /** Overrides the catalogue collider. */
  collide?: boolean;
}

export type Effect =
  | { type: 'toggleLight'; light: LightId }
  | { type: 'computer' }
  | { type: 'sleep' }
  | { type: 'look'; x: number; y: number; h: number; zoom: number }
  | { type: 'passTime'; minutes: number }
  | { type: 'none' };

export interface InteractionDef {
  id: string;
  x: number; y: number; radius: number;
  name: string;
  /** Prompt verb; `verbOn` is used while its effect is active. */
  verb: string;
  verbOn?: string;
  effect: Effect;
  /** Lights and the computer have built-in sounds. */
  sound?: EffectId;
  lines: string[];
  linesOn?: string[];
}

export interface WallDef { x0: number; y0: number; x1: number; y1: number; height: number; finish: 'plaster' | 'tile' }
export interface FloorZone { x0: number; y0: number; x1: number; y1: number; finish: 'planks' | 'lino' | 'tile' }
export interface WindowDef { x0: number; x1: number; h0: number; h1: number }

export interface MapDef {
  id: string;
  name: string;
  width: number; depth: number; wallHeight: number;
  spawn: { x: number; y: number; facing: number };
  /** Opening in the y = 0 wall. */
  window: WindowDef;
  /** Direction toward the outdoor light source (x, y, h); y must be negative. */
  beamDir: [number, number, number];
  floors: FloorZone[];
  /** Interior partitions. The two rear outer walls are implicit. */
  walls: WallDef[];
  lights: LightDef[];
  objects: Placement[];
  interactions: InteractionDef[];
}
