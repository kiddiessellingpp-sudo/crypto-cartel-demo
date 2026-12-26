import type * as THREE from 'three';
import * as bathroom from './bathroom';
import * as bedroom from './bedroom';
import * as fixtures from './fixtures';
import * as kitchen from './kitchen';
import * as living from './living';
import * as workspace from './workspace';

/**
 * Model registry. Each builder returns a group whose origin is the centre of
 * its footprint at floor (or mounting) height, facing +z.
 * To add furniture: write a builder, then place it from map data.
 */
export const MODELS = {
  ...bathroom, ...bedroom, ...fixtures, ...kitchen, ...living, ...workspace,
} satisfies Record<string, () => THREE.Group>;

export type ModelName = keyof typeof MODELS;
