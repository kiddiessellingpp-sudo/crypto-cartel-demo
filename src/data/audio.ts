import type { EffectId, LoopId } from '../audio/synth';

/** Mix levels, 0..1. Ambience should sit well under the effects. */
export const EFFECT_GAIN: Record<EffectId, number> = {
  stepPlanks: 0.34, stepLino: 0.3, stepTile: 0.3, stepRug: 0.26,
  switch: 0.5, computerOn: 0.55, computerOff: 0.55, fridge: 0.6, coffee: 0.6, tap: 0.55,
  bed: 0.55, paper: 0.6, door: 0.6, curtain: 0.5, tick: 0.45, car: 0.22, pipe: 0.16,
};

export const LOOP_GAIN: Record<LoopId, number> = { rain: 0.5, city: 0.3, fan: 0.1, fridgeHum: 0.12 };

/** Random background sounds: seconds between plays, and which object they come from. */
export const STRAY_SOUNDS: { sound: EffectId; from: 'windowFrame' | 'radiator'; every: [number, number] }[] = [
  { sound: 'car', from: 'windowFrame', every: [14, 38] },
  { sound: 'pipe', from: 'radiator', every: [45, 120] },
];
