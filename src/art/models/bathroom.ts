import * as THREE from 'three';
import { Builder, mat } from '../kit';
import { panel } from '../textures';

const porcelain = () => mat('#b9b7aa', { rough: 0.22 });
const chrome = () => mat('#9a9c9b', { rough: 0.22, metal: 0.9 });

export function toilet() {
  const b = new Builder();
  const p = porcelain();
  b.box(0.38, 0.36, 0.17, p, 0, 0.4, -0.22, 0.03);
  b.box(0.41, 0.03, 0.2, p, 0, 0.76, -0.22, 0.012);
  const bowl = b.add(new THREE.CylinderGeometry(0.19, 0.12, 0.38, 32), p, 0, 0.19, 0.08);
  bowl.scale.z = 1.25;
  const seat = b.add(new THREE.TorusGeometry(0.155, 0.032, 10, 36), mat('#8f8c7d', { rough: 0.35 }), 0, 0.395, 0.09);
  seat.rotation.x = -Math.PI / 2;
  seat.scale.y = 1.2;
  const water = b.add(new THREE.CircleGeometry(0.14, 28), mat('#2c3634', { rough: 0.08 }), 0, 0.384, 0.09);
  water.rotation.x = -Math.PI / 2;
  water.scale.y = 1.2;
  b.box(0.05, 0.014, 0.03, chrome(), -0.12, 0.7, -0.125);
  const roll = b.cyl(0.05, 0.05, 0.1, mat('#c4c0b2', { rough: 1 }), 0.12, 0.79, -0.22);
  roll.rotation.z = Math.PI / 2;
  roll.position.y = 0.84;
  return b.group;
}

export function washbasin() {
  const b = new Builder();
  const p = porcelain();
  const c = chrome();
  b.cyl(0.09, 0.075, 0.72, p, 0, 0, -0.04);
  b.box(0.52, 0.13, 0.05, p, 0, 0.7, -0.185, 0.02);
  b.box(0.52, 0.13, 0.05, p, 0, 0.7, 0.185, 0.02);
  b.box(0.05, 0.13, 0.4, p, -0.235, 0.7, 0, 0.02);
  b.box(0.05, 0.13, 0.4, p, 0.235, 0.7, 0, 0.02);
  b.box(0.45, 0.03, 0.36, p, 0, 0.7, 0, 0.01);
  b.tube([[0, 0.83, -0.18], [0, 0.95, -0.17], [0, 0.96, -0.1], [0, 0.92, -0.06]], 0.01, c);
  b.cyl(0.016, 0.016, 0.03, c, -0.1, 0.83, -0.18);
  b.cyl(0.016, 0.016, 0.03, c, 0.1, 0.83, -0.18);
  // Shaving mirror standing on the ledge of the partition.
  b.box(0.34, 0.42, 0.02, mat('#5b4c3a'), 0, 1.0, -0.2);
  // Nothing is reflected in a bake, so the reflection is painted.
  const glass = panel(300, 380, (g) => {
    const base = g.createLinearGradient(0, 0, 300, 380);
    base.addColorStop(0, '#a3b0b1'); base.addColorStop(0.55, '#78878a'); base.addColorStop(1, '#4d5a5e');
    g.fillStyle = base; g.fillRect(0, 0, 300, 380);
    g.transform(1, 0, -0.55, 1, 0, 0);
    const streak = g.createLinearGradient(150, 0, 290, 0);
    streak.addColorStop(0, 'rgba(225,235,232,0)'); streak.addColorStop(0.5, 'rgba(225,235,232,.4)'); streak.addColorStop(1, 'rgba(225,235,232,0)');
    g.fillStyle = streak; g.fillRect(150, 0, 140, 380);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.strokeStyle = 'rgba(30,34,34,.35)'; g.lineWidth = 9; g.strokeRect(0, 0, 300, 380);
  });
  b.plane(0.3, 0.38, mat('#ffffff', { rough: 0.35, map: glass, bump: 0 }), 0, 1.02, -0.189);
  b.cyl(0.028, 0.03, 0.08, mat('#5e7a78', { rough: 0.3 }), 0.19, 0.83, -0.185);
  b.bar([0.19, 0.86, -0.185], [0.215, 0.99, -0.18], 0.004, mat('#a63c2e'));
  return b.group;
}

export function shower() {
  const b = new Builder();
  const p = porcelain();
  const c = chrome();
  b.box(0.85, 0.05, 0.85, p, 0, 0, 0, 0.02);
  for (const [w, d, x, z] of [[0.85, 0.05, 0, -0.4], [0.85, 0.05, 0, 0.4], [0.05, 0.85, -0.4, 0], [0.05, 0.85, 0.4, 0]]) b.box(w, 0.1, d, p, x, 0, z, 0.02);
  b.cyl(0.035, 0.035, 0.004, c, 0, 0.05, 0);
  b.bar([0.36, 0.08, -0.36], [0.36, 1.95, -0.36], 0.011, c);
  b.bar([0.36, 1.95, -0.36], [0.12, 1.98, -0.14], 0.011, c);
  b.cyl(0.07, 0.02, 0.035, c, 0.12, 1.93, -0.14);
  b.bar([-0.4, 1.86, -0.4], [0.4, 1.86, -0.4], 0.009, c);
  const geo = new THREE.PlaneGeometry(0.46, 1.62, 60, 6);
  const q = geo.attributes.position;
  for (let i = 0; i < q.count; i++) q.setZ(i, Math.sin(q.getX(i) * 62) * 0.028 + Math.sin(q.getX(i) * 23) * 0.012);
  geo.computeVertexNormals();
  b.add(geo, mat('#7d8279', { rough: 0.6, side: THREE.DoubleSide }), -0.17, 1.04, -0.4);
  b.box(0.05, 0.16, 0.05, mat('#3a5f66', { rough: 0.35 }), 0.3, 0.1, 0.32);
  b.box(0.045, 0.13, 0.045, mat('#9e7d3b', { rough: 0.35 }), 0.22, 0.1, 0.33);
  return b.group;
}
