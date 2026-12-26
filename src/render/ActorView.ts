import Phaser from 'phaser';
import type { Look } from '../art/character';
import { VIEW } from '../config/view';
import { project } from '../core/iso';
import type { Motion } from '../core/player';
import { ActorStage, CELL, type StageSlot } from './ActorStage';
import type { RoomAssets } from './RoomView';
import { ACTOR_FRAGMENT, VERTEX } from './glsl';
import type { Lighting } from './lighting';

/** Draws one live character, lit and depth-tested against the room. Reusable for NPCs. */
export class ActorView {
  private readonly shader: Phaser.GameObjects.Shader;
  private readonly slot: StageSlot;

  constructor(scene: Phaser.Scene, private readonly stage: ActorStage, private readonly lighting: Lighting, private readonly index: number, room: RoomAssets, look: Look) {
    this.slot = stage.add(look);
    const base = new Phaser.Display.BaseShader(`actor-${index}`, ACTOR_FRAGMENT, VERTEX, {
      ...lighting.uniforms(),
      uActor: { type: 'sampler2D', value: null },
      uGeometry: { type: 'sampler2D', value: null },
      uFrame: { type: '4f', value: { x: 0, y: 0, z: 1, w: 1 } },
      uQuad: { type: '4f', value: { x: CELL.left, y: CELL.top, z: CELL.w, w: CELL.h } },
      uGround: { type: '2f', value: { x: 0, y: 0 } },
      uRect: { type: '4f', value: { x: room.rect.x, y: room.rect.y, z: room.rect.w, w: room.rect.h } },
      uGeoSize: { type: '2f', value: { x: room.width, y: room.height } },
      uFade: { type: '1f', value: 1 },
    });
    this.shader = scene.add.shader(base, 0, 0, CELL.w * VIEW.ppm, CELL.h * VIEW.ppm).setOrigin(-CELL.left / CELL.w, -CELL.top / CELL.h);
    this.shader.setSampler2D('uActor', ActorStage.key, 0);
    this.shader.setSampler2D('uGeometry', 'room:geometry', 1);
  }

  /** Poses the rig and reports its ground contacts to the lighting. */
  pose(x: number, y: number, facing: number, motion: Motion, height: number): void {
    this.stage.pose(this.slot, motion, facing);
    this.lighting.setActor(this.index, x, y, height, this.slot.rig.feet);
  }

  draw(seconds: number, x: number, y: number, fade: number): void {
    const s = project(x, y);
    this.shader.setPosition(s.x * VIEW.ppm, s.y * VIEW.ppm).setDepth(10 + x + y).setVisible(fade > 0.004);
    const u = this.shader.uniforms;
    u.uFrame.value = this.slot.frame;
    u.uGround.value.x = x;
    u.uGround.value.y = y;
    u.uFade.value = fade;
    this.lighting.apply(this.shader, seconds);
  }
}
