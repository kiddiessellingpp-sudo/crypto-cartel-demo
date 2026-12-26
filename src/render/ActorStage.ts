import Phaser from 'phaser';
import * as THREE from 'three';
import { CharacterRig, type Look } from '../art/character';
import { VIEW } from '../config/view';
import { COS, SIN } from '../core/iso';
import type { Motion } from '../core/player';

/** Area drawn around an actor's feet, in projection-plane metres. */
export const CELL = { left: -0.85, top: -1.85, w: 1.7, h: 2.5 } as const;

export interface StageSlot {
  readonly rig: CharacterRig;
  /** Current cell in texture coordinates: x, y, w, h. The normal map sits half a texture to the right. */
  readonly frame: { x: number; y: number; z: number; w: number };
}

const VERTEX = `
varying vec3 vNormalW; varying vec3 vObject; varying vec3 vTint;
attribute vec3 color;
void main() {
  vNormalW = mat3(modelMatrix) * normal;
  vObject = position;
  vTint = color;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const ALBEDO = `
varying vec3 vNormalW; varying vec3 vObject; varying vec3 vTint;
float h3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z);
}
void main() {
  vec3 n = normalize(vNormalW);
  float wear = 1.0 + 0.16 * (noise(vObject * 21.0) - 0.5) + 0.10 * (noise(vObject * 75.0) - 0.5);
  gl_FragColor = vec4(sqrt(clamp(vTint * wear * (0.80 + 0.20 * n.y), 0.0, 1.0)), 1.0);
}`;

const NORMAL = `
varying vec3 vNormalW;
void main() { gl_FragColor = vec4(normalize(vNormalW) * 0.5 + 0.5, 1.0); }`;

/**
 * Renders character rigs every frame at exactly the size they appear on
 * screen, into a small canvas that Phaser samples. Movement, turning and gait
 * are therefore continuous. Slots stack vertically, so NPCs can share it.
 */
export class ActorStage {
  static readonly key = 'actor-stage';
  private readonly renderer: THREE.WebGLRenderer;
  private readonly camera = new THREE.OrthographicCamera(CELL.left, CELL.left + CELL.w, -CELL.top, -(CELL.top + CELL.h), 1, 100);
  private readonly albedo = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: ALBEDO });
  private readonly normal = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: NORMAL });
  private readonly slots: { slot: StageSlot; scene: THREE.Scene }[] = [];
  private readonly texture: Phaser.Textures.Texture;
  private readonly width: number;
  private readonly height: number;
  private readonly cellW: number;
  private readonly cellH: number;

  constructor(phaser: Phaser.Scene, private readonly capacity: number, maxPpm: number) {
    // Odd sizes keep Phaser from generating mipmaps for a per-frame texture.
    this.cellW = Math.ceil(CELL.w * maxPpm);
    this.cellH = Math.ceil(CELL.h * maxPpm);
    this.width = this.cellW * 2 + (this.cellW % 2 === 0 ? 2 : 4);
    this.height = this.cellH * capacity + 1;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(this.width, this.height, false);
    this.renderer.autoClear = false;
    this.renderer.setScissorTest(true);
    this.camera.position.set(COS * Math.SQRT1_2 * 40, SIN * 40, COS * Math.SQRT1_2 * 40);
    this.camera.lookAt(0, 0, 0);
    this.camera.updateMatrixWorld(true);
    if (phaser.textures.exists(ActorStage.key)) phaser.textures.remove(ActorStage.key);
    this.texture = phaser.textures.create(ActorStage.key, this.renderer.domElement as unknown as HTMLImageElement, this.width, this.height)!;
    this.texture.add('__BASE', 0, 0, 0, this.width, this.height);
  }

  add(look: Look): StageSlot {
    if (this.slots.length >= this.capacity) throw new Error('ActorStage is full');
    const rig = new CharacterRig(look);
    const scene = new THREE.Scene();
    scene.matrixWorldAutoUpdate = false; // the rig updates its own matrices
    scene.add(rig.root);
    const slot: StageSlot = { rig, frame: { x: 0, y: 0, z: 1, w: 1 } };
    this.slots.push({ slot, scene });
    return slot;
  }

  pose(slot: StageSlot, motion: Motion, facing: number): void {
    slot.rig.pose(motion, facing);
  }

  /** Draws every rig. `zoom` is the camera zoom, so one texel matches one screen pixel. */
  render(zoom: number): void {
    const { renderer } = this;
    const w = Math.min(this.cellW, Math.max(16, Math.ceil(CELL.w * VIEW.ppm * zoom)));
    const h = Math.min(this.cellH, Math.max(16, Math.ceil(CELL.h * VIEW.ppm * zoom)));
    this.slots.forEach(({ slot, scene }, i) => {
      const top = i * this.cellH;
      const y = this.height - top - h;
      for (const pass of [0, 1]) {
        const x = (pass * this.width) / 2;
        renderer.setViewport(x, y, w, h);
        renderer.setScissor(x, y, w, h);
        if (pass) renderer.setClearColor(0x8080ff, 1);
        else renderer.setClearColor(0x000000, 0);
        renderer.clear();
        scene.overrideMaterial = pass ? this.normal : this.albedo;
        renderer.render(scene, this.camera);
      }
      Object.assign(slot.frame, { x: 0, y: top / this.height, z: w / this.width, w: h / this.height });
    });
    this.texture.source[0].update();
  }

  dispose(): void {
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
