import * as THREE from 'three';
import { Builder, emitter, mat, metricUv, rumple } from '../kit';
import { fabric, wood } from '../textures';

/** Matches the window opening in the apartment's rear wall (2.0 x 1.25 m, sill at 0.95 m). */
export function windowFrame() {
  const b = new Builder();
  const paint = mat('#8b8573', { rough: 0.6 });
  const W = 2.0, H = 1.25, Y = 0.95;
  b.box(W + 0.16, 0.05, 0.2, paint, 0, Y - 0.044, 0.02, 0.012);
  b.box(W + 0.12, 0.07, 0.045, paint, 0, Y + H, 0, 0.01);
  for (const x of [-W / 2 - 0.025, W / 2 + 0.025]) b.box(0.07, H, 0.07, paint, x, Y, 0, 0.01);
  for (const x of [-W / 6, W / 6]) b.box(0.035, H, 0.045, paint, x, Y, -0.06, 0.006);
  b.box(W, 0.035, 0.045, paint, 0, Y + H * 0.66, -0.06, 0.006);
  const glass = b.plane(W, H, mat('#0a0d12', { rough: 0.1 }), 0, Y, -0.08);
  glass.userData.surface = 'glass';
  glass.castShadow = false;
  b.cyl(0.05, 0.06, 0.1, mat('#6f4936', { rough: 0.9 }), 0.78, Y, 0.04);
  for (let i = 0; i < 7; i++) b.bar([0.78, Y + 0.1, 0.04], [0.78 + Math.sin(i * 2) * 0.05, Y + 0.2 + (i % 3) * 0.02, 0.04 + Math.cos(i * 2) * 0.04], 0.007, mat('#51603a'));
  return b.group;
}

export function curtains() {
  const b = new Builder();
  const m = mat('#ffffff', { rough: 1, map: fabric('#4a3a34', 131), side: THREE.DoubleSide });
  const rail = mat('#4b3a22', { rough: 0.4, metal: 0.6 });
  b.bar([-1.32, 2.37, 0.02], [1.32, 2.37, 0.02], 0.014, rail);
  for (const s of [-1, 1]) {
    b.sphere(0.028, rail, s * 1.33, 2.37, 0.02);
    const geo = new THREE.PlaneGeometry(0.36, 1.62, 72, 24);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i);
      const pinch = 0.82 + 0.18 * Math.abs(y / 0.81 - 0.1);
      p.setX(i, x * pinch);
      p.setZ(i, Math.sin(x * 78) * 0.026 + Math.sin(x * 31 + y * 2) * 0.014);
    }
    geo.computeVertexNormals();
    b.add(metricUv(geo), m, s * 1.15, 1.56, 0.02);
  }
  return b.group;
}

export function radiator() {
  const b = new Builder();
  const m = mat('#8f8a7a', { rough: 0.5, metal: 0.2 });
  for (let i = 0; i < 16; i++) b.box(0.052, 0.56, 0.09, m, -0.5 + i * 0.0667, 0.12, 0, 0.024);
  b.bar([-0.56, 0.2, 0], [0.56, 0.2, 0], 0.016, m);
  b.bar([-0.62, 0, 0], [-0.62, 0.2, 0], 0.014, m);
  b.bar([-0.62, 0.2, 0], [-0.5, 0.2, 0], 0.014, m);
  b.cyl(0.024, 0.024, 0.05, mat('#3a2c20'), 0.6, 0.18, 0).rotation.z = Math.PI / 2;
  return b.group;
}

export function door() {
  const b = new Builder();
  const w = mat('#ffffff', { rough: 0.6, map: wood(20, 34, 19, 141) });
  const trim = mat('#5a4b38', { rough: 0.7 });
  const brass = mat('#a08344', { rough: 0.3, metal: 0.85 });
  b.box(0.9, 2.06, 0.035, w, 0, 0, 0.02);
  for (const [y, h] of [[0.16, 0.72], [1.02, 0.86]]) for (const x of [-0.2, 0.2]) {
    b.box(0.3, h, 0.012, w, x, y, 0.042, 0.005);
    b.box(0.22, h - 0.08, 0.014, w, x, y + 0.04, 0.05, 0.006);
  }
  b.box(0.08, 2.12, 0.07, trim, -0.49, 0, 0.02);
  b.box(0.08, 2.12, 0.07, trim, 0.49, 0, 0.02);
  b.box(1.06, 0.09, 0.07, trim, 0, 2.06, 0.02);
  b.sphere(0.028, brass, 0.38, 1.0, 0.085);
  b.cyl(0.012, 0.012, 0.012, brass, 0, 1.55, 0.06).rotation.x = Math.PI / 2;
  // Three locks. None of them inspire confidence.
  for (const y of [1.18, 1.34, 1.76]) b.box(0.075, 0.05, 0.03, brass, 0.38, y, 0.05);
  b.tube([[0.4, 1.6, 0.06], [0.44, 1.52, 0.08], [0.49, 1.58, 0.06]], 0.005, brass);
  b.plane(0.12, 0.17, mat('#bdb59f', { rough: 1 }), -0.02, 1.22, 0.062).rotation.z = -0.06;
  return b.group;
}

export function doormat() {
  const b = new Builder();
  b.box(0.7, 0.014, 0.42, mat('#ffffff', { rough: 1, map: fabric('#4b3d29', 151) }));
  return b.group;
}

export function lightSwitch() {
  const b = new Builder();
  b.box(0.08, 0.12, 0.012, mat('#a9a28d', { rough: 0.4 }), 0, 0, 0.006);
  b.box(0.022, 0.04, 0.02, mat('#c7c0aa', { rough: 0.4 }), 0, 0.04, 0.014).rotation.x = 0.3;
  return b.group;
}

export function coatHooks() {
  const b = new Builder();
  const w = mat('#ffffff', { rough: 0.7, map: wood(24, 30, 22, 161) });
  b.box(0.6, 0.08, 0.02, w, 0, 0, 0.01);
  for (const x of [-0.22, 0, 0.22]) b.bar([x, 0.04, 0.02], [x, 0.03, 0.08], 0.007, mat('#8d7440', { metal: 0.7, rough: 0.4 }));
  // An overcoat hanging by its loop: narrow collar, sloping shoulders, flared hem.
  const cloth = mat('#ffffff', { rough: 1, map: fabric('#3a3630', 162) });
  const hang = (pts: number[][], fold: number, seed: number) =>
    metricUv(rumple(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 56), fold, 15, seed));
  const coat = b.add(hang([[0.13, -1.0], [0.185, -1.0], [0.175, -0.7], [0.155, -0.4], [0.16, -0.18], [0.12, -0.07], [0.045, -0.01], [0.03, 0.04]], 0.016, 4), cloth, 0.02, 0.03, 0.085);
  coat.scale.z = 0.4;
  for (const s of [-1, 1]) {
    const sleeve = b.add(hang([[0.02, -0.66], [0.048, -0.65], [0.05, -0.3], [0.062, -0.05], [0.02, 0.01]], 0.007, 7 + s), cloth, 0.02 + s * 0.135, -0.06, 0.11);
    sleeve.rotation.z = s * 0.1;
  }
  return b.group;
}

export function ceilingBulb() {
  const b = new Builder();
  const cable = mat('#15130f');
  b.bar([0, 0.09, 0], [0, 0.55, 0], 0.005, cable);
  b.cyl(0.02, 0.018, 0.06, cable, 0, 0.045, 0);
  const bulb = b.sphere(0.042, emitter('ceiling', '#ffc27d', 14, '#9c9484'), 0, 0, 0);
  bulb.castShadow = false;
  for (const m of b.group.children) m.castShadow = false;
  return b.group;
}
