import * as THREE from 'three';
import { Builder, emitter, mat } from '../kit';
import { SCREEN } from '../screen';
import { fabric, panel, wood } from '../textures';


export function desk() {
  const b = new Builder();
  const top = mat('#ffffff', { rough: 0.6, map: wood(27, 38, 31, 61) });
  const steel = mat('#1f2022', { rough: 0.5, metal: 0.6 });
  b.box(1.6, 0.035, 0.72, top, 0, 0.705, 0);
  b.box(1.5, 0.05, 0.02, steel, 0, 0.655, -0.3);
  for (const x of [-0.74, 0.74]) {
    b.box(0.035, 0.7, 0.035, steel, x, 0, -0.31);
    b.box(0.035, 0.7, 0.035, steel, x, 0, 0.31);
    b.box(0.035, 0.035, 0.6, steel, x, 0.12, 0);
    b.box(0.035, 0.035, 0.6, steel, x, 0.665, 0);
  }
  // Drawer unit propping up one end, with one drawer that never closes.
  const drawer = mat('#4d5149', { rough: 0.5, metal: 0.35 });
  b.box(0.36, 0.56, 0.54, drawer, -0.5, 0.02, -0.02);
  for (let i = 0; i < 3; i++) {
    b.box(0.33, 0.165, i === 1 ? 0.07 : 0.018, drawer, -0.5, 0.04 + i * 0.18, 0.258);
    b.box(0.1, 0.014, 0.02, steel, -0.5, 0.14 + i * 0.18, i === 1 ? 0.3 : 0.275);
  }
  b.tube([[0.1, 0.7, -0.3], [0.2, 0.35, -0.33], [0.5, 0.1, -0.3], [0.8, 0.04, -0.28]], 0.007, mat('#0e0e0f'));
  b.tube([[-0.1, 0.7, -0.3], [0.05, 0.28, -0.32], [0.4, 0.03, -0.32], [0.62, 0.02, -0.34]], 0.006, mat('#1c1c20'));
  return b.group;
}

export function monitor() {
  const b = new Builder();
  const shell = mat('#1b1b1c', { rough: 0.45 });
  b.box(0.26, 0.016, 0.18, shell, 0, 0, -0.02);
  b.box(0.05, 0.2, 0.03, shell, 0, 0.01, -0.06);
  const head = new Builder();
  head.box(SCREEN.w + 0.045, SCREEN.h + 0.055, 0.035, shell, 0, -0.03, 0, 0.01);
  head.box(0.36, 0.22, 0.05, shell, 0, 0.03, -0.035, 0.02);
  const screen = head.plane(SCREEN.w, SCREEN.h, emitter('monitor', '#000000', 0, '#05070a'), 0, 0, 0.0185);
  screen.userData.surface = 'screen';
  head.box(0.012, 0.004, 0.004, emitter('monitor', '#8effa8', 5), 0.24, -0.018, 0.017, 0);
  // A yellowing sticky note on the bezel.
  head.plane(0.055, 0.055, mat('#c9ad52', { rough: 0.95, side: THREE.DoubleSide }), -0.27, 0.23, 0.022).rotation.z = 0.1;
  head.group.position.set(0, SCREEN.y, 0);
  head.group.rotation.x = SCREEN.tilt;
  b.group.add(head.group);
  return b.group;
}

export function keyboard() {
  const b = new Builder();
  const shell = mat('#8c8674', { rough: 0.7 });
  const key = mat('#b7b09b', { rough: 0.75 });
  const key2 = mat('#6d6858', { rough: 0.75 });
  b.box(0.43, 0.018, 0.15, shell);
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 15; c++) {
      if (r === 4 && c > 3 && c < 9) continue;
      b.box(0.022, 0.011, 0.021, c > 11 || c === 0 ? key2 : key, -0.193 + c * 0.0275, 0.016, -0.055 + r * 0.0268, 0.003);
    }
  }
  b.box(0.13, 0.011, 0.021, key, -0.028, 0.016, 0.052, 0.003);
  b.box(0.24, 0.004, 0.2, mat('#1d1d20', { rough: 1 }), 0.37, 0, 0);
  b.box(0.06, 0.032, 0.1, shell, 0.36, 0.004, 0, 0.015);
  b.tube([[0.36, 0.015, -0.05], [0.34, 0.01, -0.14], [0.2, 0.01, -0.2]], 0.003, mat('#222222'));
  return b.group;
}

export function pcTower() {
  const b = new Builder();
  const beige = mat('#8f8873', { rough: 0.65 });
  const dark = mat('#1a1a1a', { rough: 0.6 });
  b.box(0.19, 0.43, 0.44, beige, 0, 0.015, 0, 0.01);
  b.box(0.15, 0.04, 0.01, mat('#a39b84'), 0, 0.365, 0.221);
  b.box(0.15, 0.04, 0.01, mat('#a39b84'), 0, 0.315, 0.221);
  b.box(0.12, 0.004, 0.012, dark, 0, 0.383, 0.224, 0);
  b.cyl(0.014, 0.014, 0.01, dark, 0, 0.23, 0.222).rotation.x = Math.PI / 2;
  for (let i = 0; i < 6; i++) b.box(0.12, 0.005, 0.006, dark, 0, 0.05 + i * 0.018, 0.221, 0);
  const led = b.box(0.01, 0.01, 0.006, emitter('monitor', '#7dffa0', 14), 0.055, 0.255, 0.222, 0);
  led.castShadow = false;
  b.box(0.05, 0.05, 0.002, mat('#7a2f28'), -0.05, 0.25, 0.221, 0);
  return b.group;
}

export function deskLamp() {
  const b = new Builder();
  const m = mat('#5d1f1a', { rough: 0.35, metal: 0.3 });
  const steel = mat('#8b8b88', { rough: 0.3, metal: 0.9 });
  b.cyl(0.085, 0.075, 0.025, m);
  b.bar([0, 0.02, 0], [0, 0.24, -0.09], 0.008, steel);
  b.bar([0, 0.24, -0.09], [0, 0.43, 0.09], 0.008, steel);
  b.sphere(0.015, m, 0, 0.24, -0.09);
  const head = new Builder();
  const shade = mat('#5d1f1a', { rough: 0.35, metal: 0.3, side: THREE.DoubleSide });
  head.add(new THREE.CylinderGeometry(0.032, 0.09, 0.11, 32, 1, true), shade);
  head.cyl(0.032, 0.028, 0.03, m, 0, 0.055, 0);
  const bulb = head.sphere(0.034, emitter('desk', '#ffc070', 16), 0, -0.03, 0);
  bulb.castShadow = false;
  head.group.position.set(0, 0.42, 0.15);
  head.group.rotation.x = -0.28;
  b.group.add(head.group);
  return b.group;
}

export function deskClutter() {
  const b = new Builder();
  const mug = mat('#70766f', { rough: 0.4 });
  b.cyl(0.036, 0.04, 0.09, mug, 0, 0, 0.06);
  b.add(new THREE.CircleGeometry(0.035, 20), mat('#150c07', { rough: 0.2 }), 0, 0.0915, 0.06).rotation.x = -Math.PI / 2;
  b.add(new THREE.TorusGeometry(0.024, 0.006, 8, 18), mug, 0.045, 0.045, 0.06);
  const paper = mat('#b9b19c', { rough: 0.95 });
  for (let i = 0; i < 7; i++) b.box(0.2, 0.003, 0.28, paper, -0.02 + Math.sin(i * 7) * 0.012, i * 0.003, -0.17, 0).rotation.y = Math.sin(i * 5) * 0.12;
  b.box(0.13, 0.016, 0.075, mat('#24282c', { rough: 0.6 }), -0.01, 0.022, -0.17).rotation.y = 0.3;
  const can = mat('#374f63', { rough: 0.3, metal: 0.7 });
  b.cyl(0.032, 0.032, 0.115, can, 0.15, 0, -0.1);
  b.cyl(0.032, 0.032, 0.115, can, 0.155, 0, -0.02);
  const fallen = b.cyl(0.032, 0.032, 0.115, can, -0.16, -0.025, 0.2);
  fallen.rotation.set(Math.PI / 2, 0, 0.6);
  return b.group;
}

export function officeChair() {
  const b = new Builder();
  const plastic = mat('#19191b', { rough: 0.6 });
  const steel = mat('#5b5b5a', { rough: 0.35, metal: 0.8 });
  const cloth = mat('#ffffff', { rough: 1, map: fabric('#33373d', 71) });
  const tape = mat('#8d8d88', { rough: 0.45, metal: 0.4 });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    const x = Math.sin(a) * 0.27, z = Math.cos(a) * 0.27;
    b.bar([0, 0.1, 0], [x, 0.065, z], 0.018, plastic);
    b.cyl(0.027, 0.027, 0.035, plastic, x, 0.012, z).rotation.z = Math.PI / 2;
  }
  b.cyl(0.03, 0.022, 0.34, steel, 0, 0.09, 0);
  b.box(0.46, 0.075, 0.45, cloth, 0, 0.42, 0, 0.034);
  b.box(0.16, 0.079, 0.1, tape, 0.12, 0.419, 0.15, 0.03);
  b.box(0.05, 0.36, 0.022, plastic, 0, 0.46, -0.245).rotation.x = -0.1;
  const back = b.box(0.42, 0.46, 0.065, cloth, 0, 0.62, -0.25, 0.031);
  back.rotation.x = -0.12;
  for (const x of [-0.25, 0.25]) {
    b.box(0.022, 0.2, 0.03, plastic, x, 0.46, -0.03);
    b.box(0.045, 0.024, 0.24, plastic, x, 0.65, 0.01, 0.011);
  }
  return b.group;
}

export function trashBin() {
  const b = new Builder();
  b.add(new THREE.CylinderGeometry(0.14, 0.105, 0.3, 28, 1, true), mat('#3b3f3f', { rough: 0.5, metal: 0.5, side: THREE.DoubleSide }), 0, 0.15, 0);
  b.cyl(0.1, 0.12, 0.2, mat('#17171a'), 0, 0.01, 0);
  const paper = mat('#a9a28f', { rough: 1 });
  const ball = (x: number, y: number, z: number, r: number) => b.add(new THREE.IcosahedronGeometry(r, 1), paper, x, y, z).rotation.set(x * 40, y * 9, z * 30);
  ball(-0.03, 0.24, 0.02, 0.05); ball(0.05, 0.25, -0.02, 0.045); ball(0, 0.29, 0.05, 0.04); ball(0.21, 0.035, 0.12, 0.038); ball(-0.13, 0.035, 0.22, 0.036);
  return b.group;
}

export function corkboard() {
  const b = new Builder();
  const art = panel(1024, 640, (g, rnd) => {
    g.fillStyle = '#7c5a38'; g.fillRect(0, 0, 1024, 640);
    for (let i = 0; i < 9000; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(40,22,8,.3)' : 'rgba(200,160,110,.25)'; g.fillRect(rnd() * 1024, rnd() * 640, 3, 3); }
    const note = (x: number, y: number, w: number, h: number, a: number, c: string, text: string[], size: number, ink = '#1b1a18') => {
      g.save(); g.translate(x, y); g.rotate(a);
      g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 12; g.shadowOffsetY = 6;
      g.fillStyle = c; g.fillRect(-w / 2, -h / 2, w, h); g.shadowColor = 'transparent';
      g.fillStyle = ink; g.font = `700 ${size}px 'IBM Plex Sans Condensed', sans-serif`; g.textAlign = 'center';
      text.forEach((t, i) => g.fillText(t, 0, (i - (text.length - 1) / 2) * size * 1.05 + size * 0.34));
      g.fillStyle = '#8f2a22'; g.beginPath(); g.arc(0, -h / 2 + 14, 9, 0, 7); g.fill();
      g.restore();
    };
    note(180, 180, 250, 180, -0.05, '#c4bba3', ['1. COIN'], 62);
    note(500, 210, 210, 210, 0.04, '#c2a54c', ['2. ?'], 96);
    note(820, 180, 260, 180, 0.03, '#c4bba3', ['3. YACHT'], 58);
    note(230, 470, 270, 190, 0.05, '#b5ad98', ['RENT', 'DUE'], 72, '#7e211a');
    note(790, 470, 300, 190, -0.04, '#a5a89f', [], 40);
    g.strokeStyle = '#1b1a18'; g.lineWidth = 7; g.beginPath(); g.moveTo(665, 530); g.lineTo(720, 490); g.lineTo(765, 505); g.lineTo(820, 430); g.lineTo(850, 450); g.lineTo(915, 405); g.stroke();
    note(520, 490, 150, 130, 0.09, '#a3705d', ['TRUST', 'ME'], 40);
    g.strokeStyle = '#9c2b22'; g.lineWidth = 5;
    g.beginPath(); g.moveTo(180, 105); g.lineTo(500, 120); g.lineTo(820, 105); g.lineTo(790, 390); g.lineTo(520, 440); g.lineTo(230, 390); g.lineTo(500, 120); g.stroke();
  }, 77);
  const frame = mat('#ffffff', { rough: 0.7, map: wood(26, 34, 20, 78) });
  b.box(1.02, 0.66, 0.025, frame, 0, 0, 0.012);
  b.plane(0.96, 0.6, mat('#ffffff', { rough: 0.95, map: art }), 0, 0.03, 0.0265);
  return b.group;
}
