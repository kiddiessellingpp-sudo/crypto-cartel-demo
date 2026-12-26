import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Motion } from '../core/player';
import { mulberry32 } from '../core/random';
import { rumple } from './kit';

export interface Look {
  skin: string; hair: string; top: string; topDark: string; cord: string;
  trousers: string; shoes: string; soles: string;
}

export const PLAYER_LOOK: Look = {
  skin: '#b98a68', hair: '#241a14', top: '#5d747a', topDark: '#475d63', cord: '#b8b09e',
  trousers: '#3b4459', shoes: '#5f594e', soles: '#8f8879',
};

const THIGH = 0.43, SHIN = 0.42, SOLE = 0.085;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Collects shapes for one joint and merges them into a single vertex-coloured mesh. */
class Part {
  private readonly geos: THREE.BufferGeometry[] = [];

  add(geo: THREE.BufferGeometry, color: string, place: { at?: number[]; scale?: number[]; turn?: number[] } = {}, shade?: (x: number, y: number, z: number) => number): void {
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(...((place.at ?? [0, 0, 0]) as [number, number, number])),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...((place.turn ?? [0, 0, 0]) as [number, number, number]))),
      new THREE.Vector3(...((place.scale ?? [1, 1, 1]) as [number, number, number])),
    );
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.applyMatrix4(m);
    for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
    const c = new THREE.Color(color);
    const p = g.attributes.position;
    const rgb = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const s = shade ? shade(p.getX(i), p.getY(i), p.getZ(i)) : 1;
      rgb.set([c.r * s, c.g * s, c.b * s], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
    this.geos.push(g);
  }

  build(parent: THREE.Object3D): void {
    parent.add(new THREE.Mesh(mergeGeometries(this.geos)));
  }
}

const lathe = (pts: number[][], seg = 48, from = 0, arc = Math.PI * 2) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg, from, arc);
const ball = (r: number) => new THREE.SphereGeometry(r, 28, 20);

/** Tapered limb hanging from its pivot, with rounded ends and cloth folds. */
function limb(r0: number, r1: number, len: number, fold: number, seed: number): THREE.BufferGeometry {
  const pts: number[][] = [];
  for (let i = 0; i <= 8; i++) { const a = ((i / 8) * Math.PI) / 2; pts.push([Math.max(1e-4, Math.sin(a) * r0), Math.cos(a) * r0]); }
  for (let i = 1; i <= 22; i++) { const t = i / 22; pts.push([mix(r0, r1, t), -len * t]); }
  for (let i = 1; i <= 8; i++) { const a = ((i / 8) * Math.PI) / 2; pts.push([Math.max(1e-4, Math.cos(a) * r1), -len - Math.sin(a) * r1]); }
  return rumple(lathe(pts.reverse(), 32), fold, 26, seed);
}

/**
 * Articulated figure, 1.76 m tall, facing +z. Posed from continuous motion
 * values every frame, so there are no animation frames or fixed directions.
 */
export class CharacterRig {
  readonly root = new THREE.Group();
  /** Foot positions relative to the actor: x, y, x, y on the ground plane. */
  readonly feet = new Float32Array(4);
  private readonly body = new THREE.Group();
  private readonly pelvis = new THREE.Group();
  private readonly torso = new THREE.Group();
  private readonly head = new THREE.Group();
  private readonly legs: { hip: THREE.Group; knee: THREE.Group; ankle: THREE.Group; probes: THREE.Object3D[] }[] = [];
  private readonly arms: { shoulder: THREE.Group; elbow: THREE.Group }[] = [];
  private readonly v = new THREE.Vector3();

  constructor(look: Look) {
    this.root.add(this.body);
    this.body.add(this.pelvis, this.torso);
    const hips = new Part();
    hips.add(ball(0.13), look.trousers, { at: [0, -0.03, 0], scale: [1.08, 0.8, 0.78] }, () => 0.75);
    hips.build(this.pelvis);

    const torso = new Part();
    const coat = [[0.02, -0.09], [0.172, -0.09], [0.18, -0.07], [0.182, -0.03], [0.182, 0.02], [0.176, 0.07], [0.172, 0.12], [0.17, 0.18], [0.172, 0.24], [0.176, 0.3], [0.178, 0.35], [0.171, 0.4], [0.15, 0.442], [0.12, 0.472], [0.088, 0.495], [0.058, 0.53]];
    const flat = { scale: [1.05, 1, 0.76] };
    // Darker under the arms, where the sleeves shade the body.
    const underArm = (x: number, y: number) => 1 - 0.32 * Math.max(0, Math.min(1, (Math.abs(x) - 0.12) / 0.05)) * Math.max(0, Math.min(1, y / 0.1));
    torso.add(rumple(lathe(coat, 72), 0.006, 17, 3), look.top, flat, underArm);
    torso.add(lathe([[0.18, -0.105], [0.187, -0.1], [0.189, -0.075], [0.187, -0.05], [0.18, -0.045]], 72), look.topDark, flat);
    // Front pocket, following the body.
    torso.add(lathe([[0.17, -0.035], [0.19, -0.03], [0.188, 0.03], [0.182, 0.1], [0.17, 0.108]], 24, -0.62, 1.24), look.top, flat, () => 0.88);
    torso.add(new THREE.TorusGeometry(0.083, 0.03, 18, 48), look.topDark, { at: [0, 0.485, -0.012], scale: [1.12, 1, 1.1], turn: [Math.PI / 2 - 0.42, 0, 0] });
    torso.add(rumple(ball(0.12), 0.008, 14, 6), look.topDark, { at: [0, 0.425, -0.092], scale: [1.02, 0.86, 0.5], turn: [0.16, 0, 0] });
    for (const x of [-0.037, 0.043]) torso.add(new THREE.CapsuleGeometry(0.0042, x < 0 ? 0.13 : 0.105, 4, 8), look.cord, { at: [x, x < 0 ? 0.372 : 0.384, 0.131], turn: [-0.1, 0, x < 0 ? 0.06 : -0.03] });
    torso.build(this.torso);

    this.head.position.set(0, 0.52, 0.012);
    this.torso.add(this.head);
    const head = new Part();
    const jaw = (_x: number, y: number) => (y < 0.07 ? 0.6 : 1);
    head.add(new THREE.CylinderGeometry(0.05, 0.058, 0.12, 24), look.skin, { at: [0, 0.03, 0] }, jaw);
    head.add(ball(0.103), look.skin, { at: [0, 0.17, 0.008], scale: [0.9, 1.13, 1] });
    head.add(ball(0.066), look.skin, { at: [0, 0.098, 0.03], scale: [1, 0.8, 0.98] });
    head.add(new THREE.CapsuleGeometry(0.0125, 0.03, 6, 12), look.skin, { at: [0, 0.158, 0.108], turn: [-0.32, 0, 0] });
    head.add(ball(0.0155), look.skin, { at: [0, 0.14, 0.115], scale: [1.15, 0.8, 1] });
    head.add(ball(0.07), '#3a2a20', { at: [0, 0.09, 0.034], scale: [1, 0.72, 0.99] });
    head.add(new THREE.CapsuleGeometry(0.0055, 0.03, 4, 8), '#8a5544', { at: [0, 0.108, 0.1], turn: [0, 0, Math.PI / 2] });
    head.add(new THREE.CapsuleGeometry(0.0065, 0.036, 4, 8), '#3a2a20', { at: [0, 0.122, 0.104], turn: [0, 0, Math.PI / 2] });
    for (const s of [-1, 1]) {
      head.add(ball(0.023), look.skin, { at: [s * 0.093, 0.155, 0], scale: [0.5, 1.15, 0.8] }, () => 0.9);
      head.add(ball(0.0135), '#bdb3a4', { at: [s * 0.034, 0.171, 0.092], scale: [1.15, 0.72, 0.8] });
      head.add(ball(0.0078), '#17110d', { at: [s * 0.033, 0.171, 0.1], scale: [1, 1, 0.7] });
      head.add(new THREE.CapsuleGeometry(0.0055, 0.027, 4, 8), look.hair, { at: [s * 0.035, 0.193, 0.1], turn: [0, 0, Math.PI / 2 - s * 0.1] });
    }
    head.add(new THREE.SphereGeometry(0.111, 36, 24, 0, Math.PI * 2, 0, Math.PI * 0.56), look.hair, { at: [0, 0.183, -0.012], turn: [-0.36, 0, 0] });
    const rnd = mulberry32(12);
    for (let i = 0; i < 90; i++) {
      const a = rnd() * Math.PI * 2, e = 0.2 + rnd() * 1.2;
      const tone = 0.75 + rnd() * 0.6;
      if (Math.sin(a) > 0.35 && e < 0.62) continue; // keep the forehead clear
      head.add(new THREE.SphereGeometry(0.019 + rnd() * 0.012, 10, 8), look.hair, {
        at: [Math.cos(a) * Math.cos(e) * 0.1, 0.192 + Math.sin(e) * 0.105, -0.02 + Math.sin(a) * Math.cos(e) * 0.1],
        scale: [1, 0.72, 1], turn: [rnd() * 2, rnd() * 3, 0],
      }, () => tone);
    }
    head.build(this.head);

    for (const s of [-1, 1]) {
      const hip = new THREE.Group(), knee = new THREE.Group(), ankle = new THREE.Group();
      hip.position.set(s * 0.086, -0.03, 0);
      knee.position.y = -THIGH;
      ankle.position.y = -SHIN;
      this.pelvis.add(hip); hip.add(knee); knee.add(ankle);
      const crotch = (x: number, y: number) => 1 - 0.4 * Math.max(0, Math.min(1, (y + 0.2) / 0.2)) * (x * s < 0 ? 1 : 0.5);
      const thigh = new Part();
      thigh.add(limb(0.08, 0.063, THIGH, 0.005, 2 + s), look.trousers, {}, crotch);
      thigh.build(hip);
      const shin = new Part();
      shin.add(limb(0.064, 0.057, SHIN - 0.045, 0.0065, 5 + s), look.trousers);
      shin.add(lathe([[0.05, -0.4], [0.063, -0.4], [0.065, -0.385], [0.062, -0.365]], 32), look.trousers, {}, () => 0.8);
      shin.build(knee);
      const shoe = new Part();
      shoe.add(ball(0.05), look.shoes, { at: [0, -0.035, 0], scale: [0.95, 0.95, 1.15] });
      shoe.add(ball(0.05), look.shoes, { at: [0, -0.05, 0.085], scale: [0.92, 0.66, 1.7] });
      shoe.add(new THREE.CylinderGeometry(0.05, 0.05, 0.022, 32), look.soles, { at: [0, -SOLE + 0.012, 0.052], scale: [0.92, 1, 2.55] });
      for (let i = 0; i < 4; i++) shoe.add(new THREE.CapsuleGeometry(0.0032, 0.034, 3, 6), look.cord, { at: [0, -0.014 - i * 0.0065, 0.052 + i * 0.021], turn: [0, i % 2 ? 0.25 : -0.25, Math.PI / 2] });
      shoe.build(ankle);
      const probes = [-0.072, 0.175].map((z) => { const o = new THREE.Object3D(); o.position.set(0, -SOLE, z); ankle.add(o); return o; });
      this.legs.push({ hip, knee, ankle, probes });

      const shoulder = new THREE.Group(), elbow = new THREE.Group();
      shoulder.position.set(s * 0.17, 0.396, 0);
      elbow.position.y = -0.265;
      this.torso.add(shoulder); shoulder.add(elbow);
      const upper = new Part();
      upper.add(limb(0.062, 0.049, 0.265, 0.005, 8 + s), look.top, {}, (x, y) => (x * s < 0 && y < 0 ? 0.78 : 1));
      upper.build(shoulder);
      const fore = new Part();
      fore.add(limb(0.049, 0.042, 0.185, 0.0065, 11 + s), look.top);
      fore.add(lathe([[0.03, -0.246], [0.036, -0.243], [0.0385, -0.225], [0.037, -0.205], [0.03, -0.2]], 28), look.topDark);
      // Relaxed hand: palm, curled fingers, thumb.
      fore.add(ball(0.034), look.skin, { at: [0, -0.268, 0.002], scale: [0.55, 1.05, 0.95] });
      for (let i = 0; i < 4; i++) {
        const z = 0.024 - i * 0.0155;
        fore.add(new THREE.CapsuleGeometry(0.0078, 0.024, 4, 8), look.skin, { at: [-s * 0.003, -0.31 + Math.abs(i - 1.3) * 0.004, z], turn: [0, 0, -s * 0.18] });
        fore.add(new THREE.CapsuleGeometry(0.0072, 0.018, 4, 8), look.skin, { at: [-s * 0.012, -0.331 + Math.abs(i - 1.3) * 0.004, z], turn: [0, 0, -s * 0.75] }, () => 0.9);
      }
      fore.add(new THREE.CapsuleGeometry(0.0085, 0.034, 4, 8), look.skin, { at: [-s * 0.008, -0.279, 0.034], turn: [-0.45, 0, -s * 0.2] });
      fore.build(elbow);
      this.arms.push({ shoulder, elbow });
    }
  }

  pose(m: Motion, facing: number): void {
    const { walk: w, run: r, time: t } = m;
    const p = m.phase * Math.PI * 2;
    const sin = Math.sin(p), cos = Math.cos(p);
    // Standing: breathing, and slow layered sways that never visibly repeat.
    const breath = Math.sin(t * 1.75);
    const shift = Math.sin(t * 0.43) * 0.6 + Math.sin(t * 0.27 + 1.3) * 0.4;
    const glance = Math.sin(t * 0.31) * Math.max(0, Math.sin(t * 0.19 + 0.7)) * 0.38;

    this.root.rotation.y = facing;
    this.body.rotation.set(m.lean * 0.13, 0, -m.turn * (0.012 + 0.014 * r) * w);
    this.pelvis.rotation.set(0, mix(0, sin * mix(0.1, 0.17, r), w), mix(shift * 0.018, cos * 0.035, w));
    this.torso.rotation.set(
      mix(0.045 + breath * 0.007, mix(0.055, 0.23, r) + Math.cos(p * 2) * 0.018, w),
      mix(glance * 0.18, -sin * mix(0.1, 0.19, r), w),
      mix(-shift * 0.024, -cos * mix(0.022, 0.03, r), w),
    );
    this.torso.scale.set(1 + breath * 0.006, 1 + breath * 0.004, 1 + breath * 0.013);
    this.head.rotation.set(
      mix(0.03 - breath * 0.01, mix(0.0, -0.15, r) - Math.cos(p * 2) * 0.014, w) - m.lean * 0.08,
      mix(glance * 0.8, sin * mix(0.07, 0.14, r), w) + m.look * 0.75,
      mix(shift * 0.02, cos * 0.015, w),
    );

    const swing = mix(0.37, 0.62, r), bend = mix(0.7, 1.22, r), rest = mix(0.09, 0.27, r);
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1;
      const q = p + (i ? Math.PI : 0);
      const fs = Math.sin(q);
      const forward = fs * swing + mix(0.04, 0.18, r);
      const pass = Math.max(0, Math.cos(q + mix(0.28, 0.5, r)));
      const knee = rest + bend * Math.pow(pass, 1.4) + 0.1 * Math.max(0, -Math.cos(q)) * Math.max(0, fs + 0.4);
      // Keep the sole near level; push off behind, heel strike in front.
      const ankle = (forward - knee) * 0.75 - Math.max(0, fs) * 0.16 + Math.max(0, -fs) * 0.3;
      const l = this.legs[i];
      l.hip.rotation.set(mix(-0.04 - s * shift * 0.012, -forward, w), mix(s * 0.14, 0, w), mix(s * 0.055 - shift * 0.018, s * 0.012, w));
      l.knee.rotation.x = mix(0.09 + Math.max(0, s * shift) * 0.05, knee, w);
      l.ankle.rotation.x = mix(-0.05 - Math.max(0, s * shift) * 0.04, ankle, w);

      const aq = Math.sin(q + Math.PI - 0.18);
      const a = this.arms[i];
      a.shoulder.rotation.set(
        mix(-0.02 + breath * 0.006, -aq * mix(0.36, 0.78, r) + r * 0.12, w) + m.lean * 0.1, 0,
        mix(s * (0.13 + breath * 0.008), s * mix(0.1, 0.17, r), w) + m.turn * 0.008,
      );
      a.elbow.rotation.set(mix(-0.3 - breath * 0.015, mix(-0.3 - Math.max(0, aq) * 0.28, -1.4 - aq * 0.15, r), w), 0, mix(-s * 0.05, -s * mix(0.04, 0.3, r), w));
    }

    // Plant the lowest foot, then add the flight phase of a run.
    this.body.position.y = 0;
    this.root.updateMatrixWorld(true);
    let low = Infinity;
    for (let i = 0; i < 2; i++) {
      for (const o of this.legs[i].probes) low = Math.min(low, this.v.setFromMatrixPosition(o.matrixWorld).y);
      const e = this.legs[i].ankle.matrixWorld.elements;
      this.feet[i * 2] = e[12] + e[8] * 0.05;
      this.feet[i * 2 + 1] = e[14] + e[10] * 0.05;
    }
    this.body.position.y = -low + 0.05 * r * w * sin * sin;
    this.root.updateMatrixWorld(true);
  }
}
