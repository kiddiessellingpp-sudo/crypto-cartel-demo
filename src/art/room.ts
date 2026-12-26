import * as THREE from 'three';
import type { MapDef } from '../data/types';
import { mat, metricUv } from './kit';
import { MODELS } from './models';
import { floorTile, lino, planks, plaster, wallTile } from './textures';

/** Ids written to the geometry buffer, read by the room shader. */
export const SURFACE = { none: 0, structure: 1, glass: 2, screen: 3, prop: 4, firstInteraction: 16 } as const;

export function interactionSurfaceId(map: MapDef, id: string): number {
  return SURFACE.firstInteraction + map.interactions.findIndex((i) => i.id === id);
}

const T = 0.12; // outer wall thickness

/** Assembles the full 3D scene for a map: shell, partitions and furniture. */
export function buildRoom(map: MapDef): { root: THREE.Group; beamBlockers: THREE.Group } {
  const root = new THREE.Group();
  const { width: W, depth: D, wallHeight: H, window: win } = map;

  /** World-aligned block; UVs stay continuous between neighbours. */
  const block = (x0: number, x1: number, h0: number, h1: number, y0: number, y1: number, m: THREE.Material, parent = root) => {
    const geo = new THREE.BoxGeometry(x1 - x0, h1 - h0, y1 - y0);
    geo.translate((x0 + x1) / 2, (h0 + h1) / 2, (y0 + y1) / 2);
    const mesh = new THREE.Mesh(metricUv(geo), m);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.userData.id = SURFACE.structure;
    parent.add(mesh);
    return mesh;
  };

  const floors = { planks, lino, tile: floorTile };
  map.floors.forEach((f, i) => {
    const top = i * 0.003;
    block(f.x0, f.x1, top - 0.02, top, f.y0, f.y1, mat('#ffffff', { rough: f.finish === 'planks' ? 0.5 : 0.34, bump: 2, map: floors[f.finish]() }));
  });
  const slab = mat('#1b1815', { rough: 1 });
  block(-T, W + 0.05, -0.24, -0.021, -T, D + 0.05, slab);

  const back = mat('#ffffff', { rough: 0.95, map: plaster(17) });
  const left = mat('#ffffff', { rough: 0.95, map: plaster(29) });
  block(-T, win.x0, 0, H, -T, 0, back);
  block(win.x1, W, 0, H, -T, 0, back);
  block(win.x0, win.x1, 0, win.h0, -T, 0, back);
  block(win.x0, win.x1, win.h1, H, -T, 0, back);
  block(-T, 0, 0, H, 0, D, left);
  const cap = mat('#0f0d0b', { rough: 1 });
  block(-T, W, H, H + 0.02, -T, 0, cap);
  block(-T, 0, H, H + 0.02, 0, D, cap);

  const skirting = mat('#4c4334', { rough: 0.6 });
  const door = map.objects.find((o) => o.model === 'door');
  block(0, W, 0, 0.11, 0, 0.018, skirting);
  if (door && door.x === 0) {
    block(0, 0.018, 0, 0.11, 0, door.y - 0.5, skirting);
    block(0, 0.018, 0, 0.11, door.y + 0.5, D, skirting);
  } else block(0, 0.018, 0, 0.11, 0, D, skirting);

  for (const w of map.walls) {
    const tile = w.finish === 'tile';
    block(w.x0, w.x1, 0, w.height, w.y0, w.y1, tile ? mat('#ffffff', { rough: 0.3, map: wallTile() }) : back);
    block(w.x0 - 0.012, w.x1 + 0.012, w.height, w.height + 0.03, w.y0 - 0.012, w.y1 + 0.012, mat('#5b4c3a', { rough: 0.6 }));
  }

  for (const o of map.objects) {
    const model = MODELS[o.model]();
    model.position.set(o.x, o.h ?? 0, o.y);
    model.rotation.y = ((o.rot ?? 0) * Math.PI) / 180;
    const id = o.interaction ? interactionSurfaceId(map, o.interaction) : SURFACE.prop;
    model.traverse((c) => {
      const s = c.userData.surface as 'glass' | 'screen' | undefined;
      c.userData.id = s ? SURFACE[s] : id;
    });
    root.add(model);
  }

  // The room has no ceiling or front walls, so the window beam needs masking.
  const beamBlockers = new THREE.Group();
  const hidden = mat('#000000');
  block(-9, W + 9, H, 12, -T, 0, hidden, beamBlockers);
  block(-9, -T, -1, H, -T, 0, hidden, beamBlockers);
  block(W, W + 9, -1, H, -T, 0, hidden, beamBlockers);
  block(-T, 0, H, 12, 0, D, hidden, beamBlockers);
  return { root, beamBlockers };
}
