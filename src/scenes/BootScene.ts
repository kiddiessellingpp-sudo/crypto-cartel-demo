import Phaser from 'phaser';
import { Baker } from '../art/Baker';
import { AudioDirector } from '../audio/AudioDirector';
import { paintCity } from '../art/cityscape';
import type { RoomAssets } from '../render/RoomView';
import type { WorldData } from './WorldScene';
import { useGame } from '../state/store';

/** Bakes all art, then hands over to the world. */
export class BootScene extends Phaser.Scene {
  constructor() { super('boot'); }

  create(): void {
    this.bake().catch((e: unknown) => {
      console.error(e);
      useGame.getState().fail(e instanceof Error ? e.message : String(e));
    });
  }

  private async bake(): Promise<void> {
    const { setLoading, map } = useGame.getState();
    setLoading(0.02, 'Forging the paperwork');
    // Fonts are drawn into textures, so they must be ready first.
    await Promise.all(["700 20px 'IBM Plex Sans Condensed'", "400 20px 'IBM Plex Sans Condensed'", "500 20px 'IBM Plex Mono'", "600 20px 'IBM Plex Mono'"].map((f) => document.fonts.load(f)));
    const started = performance.now();
    const baker = new Baker();
    try {
      const room = await baker.bakeRoom(map, (p) => setLoading(0.04 + p * 0.82, p < 0.35 ? 'Subletting the apartment' : p < 0.6 ? 'Paying the electric bill' : 'Changing the bulbs'));
      const add = (key: string, c: HTMLCanvasElement) => sharpen(this, this.textures.addCanvas(key, c)!);
      for (const [id, c] of Object.entries(room.passes)) add(`room:${id}`, c);
      // Holds ids and packed depth: any filtering would invent false values.
      this.textures.addCanvas('room:geometry', room.geometry)!.setFilter(Phaser.Textures.FilterMode.NEAREST);
      add('city', paintCity());
      const assets: RoomAssets = { rect: room.rect, screen: room.screen, bounds: room.bounds, width: room.geometry.width, height: room.geometry.height };
      const audio = await AudioDirector.create((p) => setLoading(0.86 + p * 0.13, 'Tuning the rain'));
      setLoading(1, 'Ready');
      console.info(`Art baked in ${Math.round(performance.now() - started)} ms`);
      this.scene.start('world', { room: assets, audio } satisfies WorldData);
    } finally {
      baker.dispose();
    }
  }
}

/** Anisotropic filtering keeps the non-square room texels crisp at every zoom. */
function sharpen(scene: Phaser.Scene, texture: Phaser.Textures.CanvasTexture): Phaser.Textures.CanvasTexture {
  const { gl } = scene.game.renderer as Phaser.Renderer.WebGL.WebGLRenderer;
  const ext = gl.getExtension('EXT_texture_filter_anisotropic');
  const wrapper = texture.source[0].glTexture as unknown as { webGLTexture: WebGLTexture } | null;
  if (ext && wrapper) {
    const bound = gl.getParameter(gl.TEXTURE_BINDING_2D) as WebGLTexture | null;
    gl.bindTexture(gl.TEXTURE_2D, wrapper.webGLTexture);
    gl.texParameterf(gl.TEXTURE_2D, ext.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT) as number));
    gl.bindTexture(gl.TEXTURE_2D, bound);
  }
  return texture;
}
