import type { ModelName } from '../art/models';

/** Footprints before rotation: w along x, d along y, or a radius r. Absent = walk-through. */
export const FOOTPRINTS: Partial<Record<ModelName, { w: number; d: number } | { r: number }>> = {
  bed: { w: 1.25, d: 2.05 },
  nightstand: { w: 0.45, d: 0.42 },
  desk: { w: 1.6, d: 0.72 },
  pcTower: { w: 0.19, d: 0.44 },
  officeChair: { r: 0.27 },
  radiator: { w: 1.1, d: 0.16 },
  kitchenCounter: { w: 1.5, d: 0.62 },
  fridge: { w: 0.66, d: 0.66 },
  bar: { w: 1.5, d: 0.42 },
  stool: { r: 0.18 },
  coffeeTable: { w: 1.0, d: 0.56 },
  armchair: { w: 0.86, d: 0.82 },
  bookshelf: { w: 0.95, d: 0.32 },
  boxes: { w: 0.85, d: 0.7 },
  trashBin: { r: 0.15 },
  toilet: { w: 0.42, d: 0.66 },
  washbasin: { w: 0.52, d: 0.42 },
  shower: { w: 0.85, d: 0.85 },
  plant: { r: 0.17 },
};
