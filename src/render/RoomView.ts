import Phaser from 'phaser';
import type { Bounds, Quad, Rect } from '../art/Baker';
import { windowQuad } from '../art/Baker';
import { interactionSurfaceId, SURFACE } from '../art/room';
import { VIEW } from '../config/view';
import type { MapDef } from '../data/types';
import { ROOM_FRAGMENT, VERTEX } from './glsl';
import type { Lighting } from './lighting';
import { ScreenFeed } from './ScreenFeed';

export interface RoomAssets { rect: Rect; screen: Quad; bounds: Record<number, Bounds>; width: number; height: number }

const inverse = (q: Quad) => {
  const d = q.u[0] * q.v[1] - q.v[0] * q.u[1];
  return { x: q.v[1] / d, y: -q.v[0] / d, z: -q.u[1] / d, w: q.u[0] / d };
};

/** Composites the baked room with live lights, screen, city view and highlight. */
export class RoomView {
  private readonly shader: Phaser.GameObjects.Shader;
  private readonly feed: ScreenFeed;
  private amount = 0;
  private highlighted: string | null = null;
  private screenPower: number;

  constructor(scene: Phaser.Scene, private readonly map: MapDef, private readonly lighting: Lighting, private readonly assets: RoomAssets, computerOn: boolean) {
    this.feed = new ScreenFeed(scene);
    this.screenPower = computerOn ? 1 : 0;
    const { rect, screen } = assets;
    const city = windowQuad(map);
    const names = ['uGeometry', 'uPassFill', 'uPassBeam', 'uPass0', 'uPass1', 'uPass2', 'uPass3', 'uPass4', 'uScreen', 'uCity'];
    const keys = ['room:geometry', 'room:fill', 'room:beam', ...map.lights.map((l) => `room:${l.id}`), ScreenFeed.key, 'city'];
    const base = new Phaser.Display.BaseShader('room', ROOM_FRAGMENT, VERTEX, {
      ...lighting.uniforms(),
      ...Object.fromEntries(names.map((n) => [n, { type: 'sampler2D', value: null }])),
      uRect: { type: '4f', value: { x: rect.x, y: rect.y, z: rect.w, w: rect.h } },
      uTexel: { type: '2f', value: { x: 1 / assets.width, y: 1 / assets.height } },
      uScreenInv: { type: '4f', value: inverse(screen) },
      uScreenOrigin: { type: '2f', value: { x: screen.origin[0], y: screen.origin[1] } },
      uCityInv: { type: '4f', value: inverse(city) },
      uCityOrigin: { type: '2f', value: { x: city.origin[0], y: city.origin[1] } },
      uScreenPower: { type: '1f', value: 0 },
      uDay: { type: '1f', value: 0 },
      uRain: { type: '1f', value: 0 },
      uHighlight: { type: '1f', value: 0 },
      uHighlightAlso: { type: '1f', value: -1 },
      uHighlightBox: { type: '4f', value: { x: 0, y: 0, z: 0, w: 0 } },
      uHighlightAmount: { type: '1f', value: 0 },
      uOutline: { type: '1f', value: 0.01 },
    });
    this.shader = scene.add.shader(base, rect.x * VIEW.ppm, rect.y * VIEW.ppm, rect.w * VIEW.ppm, rect.h * VIEW.ppm).setOrigin(0, 0);
    names.forEach((n, i) => this.shader.setSampler2D(n, keys[i], i));
  }

  update(dt: number, seconds: number, focus: string | null, computerOn: boolean, zoom: number): void {
    this.feed.update(dt, computerOn);
    this.screenPower += ((computerOn ? 1 : 0) - this.screenPower) * (1 - Math.exp(-dt * 12));
    if (focus && focus !== this.highlighted) this.setHighlight(focus);
    this.amount += ((focus ? 1 : 0) - this.amount) * (1 - Math.exp(-dt * 11));
    const u = this.shader.uniforms;
    this.lighting.apply(this.shader, seconds);
    u.uScreenPower.value = this.screenPower;
    u.uDay.value = this.lighting.day;
    u.uRain.value = this.lighting.rain;
    u.uHighlightAmount.value = this.amount * (0.82 + 0.18 * Math.sin(seconds * 3.2));
    // Constant on-screen thickness at any zoom.
    u.uOutline.value = 2 / (VIEW.ppm * zoom);
  }

  private setHighlight(id: string): void {
    this.highlighted = id;
    this.amount = 0;
    const surface = interactionSurfaceId(this.map, id);
    const { bounds, width, height } = this.assets;
    const b = bounds[surface] ?? { x0: 0, y0: 0, x1: 0, y1: 0 };
    const pad = 16;
    const u = this.shader.uniforms;
    u.uHighlight.value = surface;
    u.uHighlightBox.value = { x: (b.x0 - pad) / width, y: (b.y0 - pad) / height, z: (b.x1 + pad) / width, w: (b.y1 + pad) / height };
    // Live surfaces have their own id but belong to the object around them.
    const models = this.map.objects.filter((o) => o.interaction === id).map((o) => o.model);
    u.uHighlightAlso.value = models.includes('monitor') ? SURFACE.screen : models.includes('windowFrame') ? SURFACE.glass : -1;
  }
}
