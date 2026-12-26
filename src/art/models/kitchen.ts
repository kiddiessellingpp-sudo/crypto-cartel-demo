import * as THREE from 'three';
import { Builder, emitter, mat } from '../kit';
import { wood } from '../textures';

const cabinetMat = () => mat('#ffffff', { rough: 0.7, map: wood(75, 9, 33, 81) });
const steelMat = () => mat('#8c8e8c', { rough: 0.32, metal: 0.85 });

export function kitchenCounter() {
  const b = new Builder();
  const cab = cabinetMat();
  const steel = steelMat();
  const top = mat('#4d4a44', { rough: 0.45 });
  b.box(1.5, 0.08, 0.52, mat('#151413'), 0, 0, -0.03);
  b.box(1.5, 0.78, 0.58, cab, 0, 0.08, -0.02);
  for (let i = 0; i < 3; i++) {
    const x = -0.5 + i * 0.5;
    const door = b.box(0.47, 0.72, 0.018, cab, x, 0.11, 0.278);
    if (i === 2) door.rotation.z = 0.018; // sagging hinge
    b.box(0.09, 0.012, 0.02, steel, x + (i === 1 ? -0.15 : 0.15), 0.76, 0.295);
  }
  // Worktop built around the sink opening.
  b.box(0.16, 0.04, 0.62, top, -0.67, 0.86, 0);
  b.box(0.84, 0.04, 0.62, top, 0.33, 0.86, 0);
  b.box(0.5, 0.04, 0.12, top, -0.34, 0.86, -0.25);
  b.box(0.5, 0.04, 0.1, top, -0.34, 0.86, 0.26);
  b.box(0.48, 0.012, 0.4, steel, -0.34, 0.74, 0.005);
  for (const [w, d, x, z] of [[0.5, 0.012, -0.34, -0.19], [0.5, 0.012, -0.34, 0.208], [0.012, 0.4, -0.585, 0.008], [0.012, 0.4, -0.095, 0.008]]) b.box(w, 0.155, d, steel, x, 0.75, z, 0.003);
  b.tube([[-0.34, 0.9, -0.25], [-0.34, 1.12, -0.25], [-0.34, 1.17, -0.18], [-0.34, 1.12, -0.1]], 0.011, steel);
  b.box(0.06, 0.014, 0.014, steel, -0.28, 0.93, -0.25);
  const plate = mat('#a7a498', { rough: 0.3 });
  for (let i = 0; i < 6; i++) b.cyl(0.07, 0.105, 0.014, plate, -0.38 + Math.sin(i * 9) * 0.015, 0.755 + i * 0.019, 0.02 + Math.cos(i * 7) * 0.012).rotation.z = Math.sin(i * 4) * 0.05;
  b.cyl(0.045, 0.05, 0.06, mat('#38535c', { rough: 0.35 }), -0.2, 0.755, 0.1);
  // Two-ring hot plate and an overworked pan.
  b.box(0.5, 0.035, 0.32, mat('#c0bbad', { rough: 0.4 }), 0.12, 0.9, 0.03);
  const ring = mat('#121212', { rough: 0.5, metal: 0.4 });
  b.cyl(0.085, 0.085, 0.01, ring, 0.0, 0.935, 0.02);
  b.cyl(0.075, 0.075, 0.01, ring, 0.23, 0.935, 0.02);
  const pan = mat('#1b1b1c', { rough: 0.45, metal: 0.5, side: THREE.DoubleSide });
  b.add(new THREE.CylinderGeometry(0.115, 0.095, 0.045, 28, 1, true), pan, 0.0, 0.968, 0.02);
  b.cyl(0.095, 0.095, 0.006, mat('#3b2a17', { rough: 0.35 }), 0.0, 0.948, 0.02);
  b.bar([0.0, 0.98, 0.13], [-0.03, 1.0, 0.32], 0.01, ring);
  // Tiled splashback.
  b.box(1.5, 0.55, 0.012, mat('#7f867c', { rough: 0.3 }), 0, 0.9, -0.322, 0);
  const grout = mat('#4d524a');
  for (let i = 1; i < 10; i++) b.box(0.005, 0.55, 0.002, grout, -0.75 + i * 0.15, 0.9, -0.315, 0);
  for (let i = 1; i < 4; i++) b.box(1.5, 0.005, 0.002, grout, 0, 0.9 + i * 0.15, -0.315, 0);
  return b.group;
}

export function wallCabinet() {
  const b = new Builder();
  const cab = cabinetMat();
  b.box(1.5, 0.62, 0.32, cab, 0, 0, 0);
  for (let i = 0; i < 3; i++) {
    b.box(0.47, 0.58, 0.016, cab, -0.5 + i * 0.5, 0.02, 0.166);
    b.box(0.012, 0.09, 0.02, steelMat(), -0.5 + i * 0.5 + (i === 1 ? -0.19 : 0.19), 0.05, 0.182);
  }
  const strip = b.box(1.1, 0.02, 0.045, emitter('kitchen', '#dcffe0', 9), 0, -0.022, 0.05);
  strip.castShadow = false;
  b.box(0.34, 0.2, 0.24, mat('#7a5c3c'), 0.45, 0.62, 0);
  b.cyl(0.08, 0.08, 0.17, mat('#5a2a24', { rough: 0.5 }), -0.35, 0.62, 0.02);
  return b.group;
}

export function kettle() {
  const b = new Builder();
  const steel = steelMat();
  const profile = [[0, 0], [0.085, 0], [0.09, 0.03], [0.075, 0.13], [0.045, 0.175], [0, 0.18]];
  b.add(new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), 30), steel);
  b.sphere(0.014, mat('#111111'), 0, 0.192, 0);
  b.bar([0.06, 0.1, 0.03], [0.125, 0.15, 0.065], 0.012, steel);
  const handle = b.add(new THREE.TorusGeometry(0.07, 0.009, 8, 24, Math.PI), mat('#141414', { rough: 0.5 }), 0, 0.15, 0);
  handle.rotation.y = -0.5;
  b.cyl(0.036, 0.04, 0.09, mat('#96432f', { rough: 0.4 }), 0.05, 0, 0.19);
  b.cyl(0.045, 0.045, 0.13, mat('#3f2a1b', { rough: 0.35 }), -0.13, 0, 0.12);
  b.cyl(0.047, 0.047, 0.025, mat('#8f7a3d', { rough: 0.4 }), -0.13, 0.13, 0.12);
  return b.group;
}

export function fridge() {
  const b = new Builder();
  const white = mat('#a8a698', { rough: 0.38 });
  const steel = steelMat();
  b.box(0.64, 1.62, 0.6, white, 0, 0.04, -0.03, 0.035);
  b.box(0.625, 1.08, 0.05, white, 0, 0.06, 0.29, 0.022);
  b.box(0.625, 0.49, 0.05, white, 0, 1.16, 0.29, 0.022);
  b.box(0.022, 0.36, 0.03, steel, -0.26, 0.74, 0.33, 0.009);
  b.box(0.022, 0.22, 0.03, steel, -0.26, 1.2, 0.33, 0.009);
  const note = (w: number, h: number, c: string, x: number, y: number, r: number) => { b.plane(w, h, mat(c, { rough: 0.95 }), x, y, 0.317).rotation.z = r; };
  note(0.15, 0.2, '#c2bba6', 0.05, 0.82, 0.05);
  note(0.1, 0.1, '#bd9f45', 0.2, 0.93, -0.09);
  note(0.17, 0.1, '#9e4536', 0.08, 1.32, 0.04);
  b.box(0.4, 0.1, 0.3, mat('#7a5c3c'), 0.05, 1.66, 0);
  b.cyl(0.05, 0.05, 0.22, mat('#2f3b2c', { rough: 0.3 }), -0.22, 1.66, 0.1);
  return b.group;
}

export function bar() {
  const b = new Builder();
  const top = mat('#ffffff', { rough: 0.5, map: wood(27, 38, 26, 91) });
  const side = mat('#6a6d62', { rough: 0.8 });
  b.box(1.5, 0.045, 0.46, top, 0, 0.975, 0);
  b.box(1.42, 0.975, 0.3, side, 0, 0, -0.04);
  for (let i = 0; i < 5; i++) for (const z of [0.112, -0.192]) b.box(0.25, 0.8, 0.012, side, -0.57 + i * 0.285, 0.1, z);
  b.box(1.42, 0.09, 0.32, mat('#1c1a17'), 0, 0, -0.04);
  return b.group;
}

export function barClutter() {
  const b = new Builder();
  const glass = mat('#324a2e', { rough: 0.12 });
  const bottle = (x: number, z: number) => { b.cyl(0.034, 0.034, 0.17, glass, x, 0, z); b.cyl(0.034, 0.012, 0.04, glass, x, 0.17, z); b.cyl(0.012, 0.012, 0.07, glass, x, 0.21, z); };
  bottle(-0.55, -0.05); bottle(-0.45, 0.04); bottle(-0.6, 0.08);
  b.cyl(0.075, 0.115, 0.05, mat('#97907c', { rough: 0.4 }), 0.05, 0, 0.03);
  b.box(0.21, 0.006, 0.3, mat('#b8b09c', { rough: 0.95 }), 0.42, 0, 0, 0).rotation.y = 0.3;
  b.box(0.22, 0.006, 0.11, mat('#a43c2f', { rough: 0.95 }), 0.4, 0.007, 0.05, 0).rotation.y = -0.2;
  b.cyl(0.032, 0.03, 0.1, mat('#7e8e90', { rough: 0.1 }), 0.2, 0, -0.08);
  return b.group;
}

export function stool() {
  const b = new Builder();
  const steel = mat('#2a2a2b', { rough: 0.45, metal: 0.7 });
  b.cyl(0.165, 0.17, 0.05, mat('#4b2a22', { rough: 0.55 }), 0, 0.68, 0);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    b.bar([Math.sin(a) * 0.09, 0.68, Math.cos(a) * 0.09], [Math.sin(a) * 0.19, 0, Math.cos(a) * 0.19], 0.012, steel);
  }
  b.add(new THREE.TorusGeometry(0.155, 0.009, 8, 32), steel, 0, 0.24, 0).rotation.x = Math.PI / 2;
  return b.group;
}
