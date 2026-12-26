import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Builder, mat, metricUv, rumple } from '../kit';
import { books, cardboard, fabric, panel, rug as rugTexture, wood } from '../textures';

export function rug() {
  const b = new Builder();
  const geo = new THREE.PlaneGeometry(2.3, 1.7, 40, 30);
  geo.rotateX(-Math.PI / 2);
  rumple(geo, 0.004, 4, 3);
  const map = rugTexture();
  map.repeat.set(1, 1);
  b.add(geo, mat('#ffffff', { rough: 1, map }), 0, 0.012, 0);
  return b.group;
}

export function coffeeTable() {
  const b = new Builder();
  const w = mat('#ffffff', { rough: 0.6, map: wood(22, 36, 20, 101) });
  b.box(1.0, 0.04, 0.56, w, 0, 0.36, 0, 0.012);
  b.box(0.9, 0.018, 0.46, w, 0, 0.13, 0);
  for (const x of [-0.45, 0.45]) for (const z of [-0.23, 0.23]) b.box(0.045, 0.36, 0.045, w, x, 0, z);
  b.box(0.22, 0.05, 0.29, mat('#5c4b45'), -0.2, 0.15, 0.03).rotation.y = 0.2;
  b.box(0.21, 0.03, 0.27, mat('#2f3f4a'), -0.19, 0.2, 0.03).rotation.y = -0.1;
  return b.group;
}

export function takeout() {
  const b = new Builder();
  const card = mat('#ffffff', { rough: 0.95, map: cardboard() });
  const box = new Builder();
  box.box(0.36, 0.035, 0.36, card, 0, 0, 0, 0.003);
  box.add(new THREE.CircleGeometry(0.15, 30, 0.6, 4.4), mat('#a8692c', { rough: 0.8 }), 0, 0.037, 0).rotation.x = -Math.PI / 2;
  for (const [x, z] of [[-0.05, 0.05], [0.04, 0.08], [-0.08, -0.03], [0.02, -0.08]]) box.cyl(0.02, 0.02, 0.003, mat('#6c2019', { rough: 0.6 }), x, 0.037, z);
  const lid = box.box(0.36, 0.006, 0.36, card, 0, 0, 0, 0.002);
  lid.position.set(0, 0.2, -0.235);
  lid.rotation.x = 1.25;
  box.group.position.set(-0.2, 0, 0.02);
  box.group.rotation.y = 0.18;
  b.group.add(box.group);
  const carton = mat('#b7ae9a', { rough: 0.8 });
  const noodle = b.add(new THREE.CylinderGeometry(0.075, 0.052, 0.1, 4), carton, 0.17, 0.05, -0.1);
  noodle.rotation.y = 0.5;
  b.bar([0.16, 0.08, -0.1], [0.25, 0.2, -0.05], 0.003, mat('#8c5b30'));
  b.bar([0.18, 0.08, -0.1], [0.28, 0.19, -0.07], 0.003, mat('#8c5b30'));
  const can = mat('#7b2f26', { rough: 0.3, metal: 0.6 });
  b.cyl(0.032, 0.032, 0.115, can, 0.32, 0, 0.12);
  b.cyl(0.032, 0.032, 0.115, can, 0.4, 0, 0.05);
  b.cyl(0.055, 0.06, 0.025, mat('#58606a', { rough: 0.2 }), 0.12, 0, 0.14);
  return b.group;
}

export function armchair() {
  const b = new Builder();
  const cloth = mat('#ffffff', { rough: 1, map: fabric('#5d4a2c', 111) });
  const worn = mat('#ffffff', { rough: 1, map: fabric('#766038', 112) });
  const pad = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, seed: number, r = 0.07) =>
    b.add(metricUv(rumple(new RoundedBoxGeometry(w, h, d, 10, r), 0.007, 7, seed)), m, x, y, z);
  pad(0.82, 0.26, 0.76, cloth, 0, 0.21, 0, 1);
  pad(0.54, 0.16, 0.6, worn, 0, 0.4, 0.06, 2);
  pad(0.17, 0.36, 0.76, cloth, -0.35, 0.42, 0.01, 3);
  pad(0.17, 0.36, 0.76, cloth, 0.35, 0.42, 0.01, 4);
  pad(0.8, 0.62, 0.2, cloth, 0, 0.6, -0.3, 5, 0.09).rotation.x = -0.12;
  pad(0.5, 0.42, 0.14, worn, 0, 0.66, -0.2, 6, 0.06).rotation.x = -0.14;
  const throwM = mat('#ffffff', { rough: 1, map: fabric('#51302c', 113, 'rgba(170,150,110,.4)') });
  pad(0.24, 0.05, 0.6, throwM, 0.35, 0.612, 0.0, 8, 0.024).rotation.y = 0.1;
  for (const x of [-0.33, 0.33]) for (const z of [-0.3, 0.3]) b.cyl(0.02, 0.028, 0.09, mat('#1c130d'), x, 0, z);
  return b.group;
}

export function bookshelf() {
  const b = new Builder();
  const w = mat('#ffffff', { rough: 0.75, map: wood(25, 30, 21, 121) });
  const W = 0.95, H = 1.65, D = 0.3;
  b.box(0.025, H, D, w, -W / 2 + 0.0125, 0, 0);
  b.box(0.025, H, D, w, W / 2 - 0.0125, 0, 0);
  b.box(W, H, 0.012, mat('#1d1510'), 0, 0, -D / 2 + 0.006, 0);
  const spines = books();
  for (let i = 0; i < 5; i++) {
    const y = 0.05 + i * 0.395;
    b.box(W - 0.04, 0.022, D, w, 0, y, 0);
    if (i === 4) break;
    const span = [0.62, 0.36, 0.8, 0.5][i];
    const row = b.box(span, 0.25 + (i % 2) * 0.03, 0.17, mat('#ffffff', { map: spines, rough: 0.8 }), -W / 2 + 0.04 + span / 2, y + 0.022, -0.03, 0);
    const uv = row.geometry.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) + i * 0.17, (row.geometry.attributes.position.getY(k) / 0.28 + 0.5) * 0.6);
  }
  const trophy = mat('#a5853f', { rough: 0.3, metal: 0.8 });
  b.box(0.08, 0.03, 0.08, mat('#17120e'), 0.3, 0.467, 0.02);
  b.cyl(0.012, 0.04, 0.11, trophy, 0.3, 0.497, 0.02);
  b.box(0.24, 0.17, 0.18, mat('#3b3631'), 0.28, 1.257, 0);
  b.box(0.3, 0.12, 0.22, mat('#6d5537'), -0.2, 1.652, 0).rotation.y = 0.12;
  const globe = b.sphere(0.09, mat('#3d565c', { rough: 0.4 }), 0.24, 1.77, 0);
  globe.rotation.x = 0.4;
  b.cyl(0.055, 0.012, 0.035, mat('#8d7440', { metal: 0.7, rough: 0.4 }), 0.24, 1.652, 0);
  return b.group;
}

export function boxes() {
  const b = new Builder();
  const card = mat('#ffffff', { rough: 0.95, map: cardboard() });
  const tape = mat('#a88d5b', { rough: 0.5 });
  const one = (w: number, h: number, d: number, x: number, y: number, z: number, r: number, label?: string) => {
    const g = new Builder();
    g.box(w, h, d, card, 0, 0, 0, 0.004);
    g.box(0.05, 0.002, d + 0.002, tape, 0, h, 0, 0);
    g.box(0.05, h * 0.3, 0.002, tape, 0, h * 0.7, d / 2, 0);
    if (label) {
      const art = panel(512, 160, (c) => {
        c.fillStyle = '#1a1510';
        c.font = "700 112px 'IBM Plex Sans Condensed', sans-serif";
        c.textAlign = 'center';
        c.fillText(label, 256, 118);
      });
      const m = new THREE.MeshStandardMaterial({ map: art, transparent: true, roughness: 1 });
      const p = g.plane(w * 0.86, w * 0.86 * (160 / 512), m, 0, h * 0.28, d / 2 + 0.003);
      p.castShadow = false;
      p.userData.overlay = true;
    }
    g.group.position.set(x, y, z);
    g.group.rotation.y = r;
    b.group.add(g.group);
  };
  one(0.52, 0.38, 0.44, -0.12, 0, 0.06, 0.08, 'TAXES?');
  one(0.44, 0.3, 0.4, -0.08, 0.382, 0.04, -0.14, 'MERCH');
  one(0.34, 0.26, 0.34, 0.25, 0, -0.14, 0.3);
  return b.group;
}

export function plant() {
  const b = new Builder();
  b.cyl(0.1, 0.14, 0.24, mat('#7d4a32', { rough: 0.9 }));
  b.cyl(0.128, 0.128, 0.01, mat('#1a120c', { rough: 1 }), 0, 0.23, 0);
  const alive = mat('#4a5632', { rough: 0.7, side: THREE.DoubleSide });
  const dead = mat('#7d6536', { rough: 0.9, side: THREE.DoubleSide });
  for (let i = 0; i < 15; i++) {
    const a = i * 2.4;
    const len = 0.3 + ((i * 37) % 10) * 0.03;
    const droop = 0.4 + ((i * 53) % 10) * 0.09;
    const geo = new THREE.PlaneGeometry(0.055, len, 3, 12);
    const p = geo.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const t = p.getY(k) / len + 0.5;
      const ang = 0.25 + t * droop * 2;
      p.setXYZ(k, p.getX(k) * Math.sin(Math.PI * Math.min(0.97, t + 0.1)), Math.cos(ang) * t * len + t * 0.12, Math.sin(ang) * t * len);
    }
    geo.computeVertexNormals();
    b.add(geo, i % 3 === 0 ? dead : alive, 0, 0.23, 0).rotation.y = a;
  }
  return b.group;
}

export function poster() {
  const b = new Builder();
  const art = panel(512, 720, (g, rnd) => {
    const grad = g.createLinearGradient(0, 0, 0, 720);
    grad.addColorStop(0, '#22313a'); grad.addColorStop(0.62, '#a5623a'); grad.addColorStop(1, '#1c1714');
    g.fillStyle = grad; g.fillRect(0, 0, 512, 720);
    g.fillStyle = '#d7b877'; g.beginPath(); g.arc(256, 300, 92, 0, 7); g.fill();
    g.fillStyle = '#17120f'; g.beginPath(); g.moveTo(0, 560); g.lineTo(150, 380); g.lineTo(240, 470); g.lineTo(330, 340); g.lineTo(512, 560); g.lineTo(512, 720); g.lineTo(0, 720); g.fill();
    g.fillStyle = '#ddd3ba'; g.textAlign = 'center';
    g.font = "700 92px 'IBM Plex Sans Condensed', sans-serif"; g.fillText('HUSTLE', 256, 630);
    g.font = "400 30px 'IBM Plex Sans Condensed', sans-serif"; g.fillText('SLEEP IS A LIABILITY', 256, 676);
    for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,240,210'},${rnd() * 0.12})`; g.fillRect(rnd() * 512, rnd() * 720, 2, 2); }
    g.strokeStyle = 'rgba(255,245,220,.18)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 240); g.lineTo(512, 236); g.moveTo(258, 0); g.lineTo(254, 720); g.stroke();
  }, 5);
  b.plane(0.5, 0.7, mat('#ffffff', { rough: 0.7, map: art }), 0, 0, 0).rotation.z = 0.025;
  return b.group;
}
