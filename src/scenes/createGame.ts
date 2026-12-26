import Phaser from 'phaser';
import { VIEW } from '../config/view';
import { BootScene } from './BootScene';
import { WorldScene } from './WorldScene';

/** Phaser ignores device pixel ratio, so the canvas is sized in physical pixels here. */
export function createGame(parent: HTMLElement): Phaser.Game {
  const dpr = () => Math.min(window.devicePixelRatio || 1, VIEW.maxDpr);
  const size = () => ({ w: Math.max(1, Math.round(window.innerWidth * dpr())), h: Math.max(1, Math.round(window.innerHeight * dpr())) });
  const { w, h } = size();
  const game = new Phaser.Game({
    type: Phaser.WEBGL,
    parent,
    backgroundColor: '#08080a',
    banner: false,
    scale: { mode: Phaser.Scale.NONE, width: w, height: h, zoom: 1 / dpr() },
    render: { antialias: true, mipmapFilter: 'LINEAR_MIPMAP_LINEAR', powerPreference: 'high-performance' },
    audio: { noAudio: true },
    input: { keyboard: false },
    disableContextMenu: true,
    scene: [BootScene, WorldScene],
  });
  window.addEventListener('resize', () => {
    const s = size();
    // Order matters: setZoom rewrites the CSS size from the current game size.
    game.scale.resize(s.w, s.h);
    game.scale.setZoom(1 / dpr());
  });
  return game;
}
