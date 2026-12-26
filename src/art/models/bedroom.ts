import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Builder, emitter, mat, metricUv, rumple } from '../kit';
import { fabric, wood } from '../textures';

const soft = (w: number, h: number, d: number, r: number, amount: number, seed: number) =>
  metricUv(rumple(new RoundedBoxGeometry(w, h, d, 14, r), amount, 5.5, seed));

export function bed() {
  const b = new Builder();
  const iron = mat('#26221f', { rough: 0.55, metal: 0.5 });
  const sheet = mat('#ffffff', { rough: 0.95, map: fabric('#a39c8b', 31) });
  const blanket = mat('#ffffff', { rough: 1, map: fabric('#39424a', 32, 'rgba(120,58,46,.55)') });
  const pillow = mat('#ffffff', { rough: 0.95, map: fabric('#b3ab98', 33) });
  for (const x of [-0.58, 0.58]) {
    b.cyl(0.022, 0.022, 0.98, iron, x, 0, -0.98);
    b.cyl(0.022, 0.022, 0.55, iron, x, 0, 0.98);
    b.sphere(0.032, iron, x, 1.0, -0.98);
    b.sphere(0.032, iron, x, 0.57, 0.98);
    b.bar([x, 0.28, -0.98], [x, 0.28, 0.98], 0.018, iron);
  }
  b.bar([-0.58, 0.92, -0.98], [0.58, 0.92, -0.98], 0.018, iron);
  b.bar([-0.58, 0.5, 0.98], [0.58, 0.5, 0.98], 0.018, iron);
  for (let i = -3; i <= 3; i++) {
    b.bar([i * 0.145, 0.3, -0.98], [i * 0.145, 0.92, -0.98], 0.009, iron);
    b.bar([i * 0.145, 0.28, 0.98], [i * 0.145, 0.5, 0.98], 0.009, iron);
  }
  b.add(soft(1.14, 0.2, 1.92, 0.06, 0.004, 1), sheet, 0, 0.39, 0);
  b.add(soft(1.24, 0.17, 1.28, 0.075, 0.026, 4), blanket, 0.02, 0.47, 0.34).rotation.y = 0.035;
  b.add(soft(0.92, 0.12, 0.3, 0.055, 0.02, 9), sheet, -0.03, 0.53, -0.34).rotation.y = -0.06;
  const p = b.add(soft(0.62, 0.15, 0.38, 0.07, 0.014, 6), pillow, -0.08, 0.565, -0.73);
  p.rotation.set(0.12, 0.13, 0.02);
  return b.group;
}

export function nightstand() {
  const b = new Builder();
  const w = mat('#ffffff', { rough: 0.7, map: wood(24, 32, 22, 41) });
  const knob = mat('#8d7440', { rough: 0.4, metal: 0.8 });
  b.box(0.44, 0.44, 0.4, w, 0, 0.05, 0);
  b.box(0.38, 0.17, 0.012, w, 0, 0.29, 0.203);
  b.box(0.38, 0.17, 0.012, w, 0, 0.09, 0.203);
  b.sphere(0.013, knob, 0, 0.375, 0.216);
  b.sphere(0.013, knob, 0, 0.175, 0.216);
  for (const x of [-0.18, 0.18]) for (const z of [-0.16, 0.16]) b.box(0.035, 0.05, 0.035, w, x, 0, z);
  b.cyl(0.03, 0.034, 0.1, mat('#6f8a8c', { rough: 0.15 }), 0.14, 0.49, 0.1);
  b.box(0.11, 0.012, 0.16, mat('#141518', { rough: 0.25 }), -0.13, 0.49, 0.1).rotation.y = 0.4;
  return b.group;
}

export function tableLamp() {
  const b = new Builder();
  const base = mat('#6b4a33', { rough: 0.35 });
  const profile = [[0, 0], [0.075, 0], [0.078, 0.015], [0.04, 0.03], [0.06, 0.09], [0.055, 0.14], [0.018, 0.19], [0.012, 0.24]];
  b.add(new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), 28), base);
  const shade = emitter('bedside', '#ff9a4d', 2.6, '#b59b74');
  shade.side = THREE.DoubleSide;
  const s = b.add(new THREE.CylinderGeometry(0.085, 0.145, 0.19, 32, 1, true), shade, 0, 0.35, 0);
  s.castShadow = false;
  const top = b.add(new THREE.CircleGeometry(0.084, 28), emitter('bedside', '#ffc27a', 5), 0, 0.40, 0);
  top.rotation.x = -Math.PI / 2;
  top.castShadow = false;
  return b.group;
}

export function clothes() {
  const b = new Builder();
  const m1 = mat('#ffffff', { rough: 1, map: fabric('#3d4537', 51) });
  const m2 = mat('#ffffff', { rough: 1, map: fabric('#6d675d', 52) });
  const m3 = mat('#ffffff', { rough: 1, map: fabric('#27303d', 53) });
  const lump = (w: number, h: number, d: number, m: THREE.Material, x: number, z: number, turn: number, seed: number) => {
    const geo = rumple(new THREE.SphereGeometry(0.5, 40, 24), 0.075, 6, seed);
    geo.scale(w, h, d);
    b.add(metricUv(geo), m, x, 0.02, z).rotation.y = turn;
  };
  lump(0.42, 0.13, 0.3, m1, 0, 0, 0.3, 2);
  lump(0.3, 0.17, 0.24, m2, 0.1, -0.06, 1.1, 5);
  lump(0.27, 0.09, 0.4, m3, -0.16, 0.12, 0.8, 8);
  return b.group;
}

export function sneakers() {
  const b = new Builder();
  const upper = mat('#8a8376', { rough: 0.9 });
  const sole = mat('#cfc8b8', { rough: 0.8 });
  for (const [x, z, r] of [[-0.075, 0, 0.12], [0.085, 0.05, -0.35]]) {
    const g = new Builder();
    g.box(0.095, 0.03, 0.28, sole, 0, 0, 0, 0.014);
    g.box(0.085, 0.055, 0.25, upper, 0, 0.025, 0, 0.026);
    g.box(0.08, 0.075, 0.12, upper, 0, 0.045, -0.06, 0.03);
    g.group.position.set(x, 0, z);
    g.group.rotation.y = r;
    b.group.add(g.group);
  }
  return b.group;
}
