import Phaser from 'phaser';
import { mulberry32 } from '../core/random';

/** Drawing units; the texture itself is square and power-of-two, for mipmaps. */
const W = 512, H = 308, SIZE = 512, FPS = 12;
const KEY = 'computer-screen';

/** Draws what is on the in-world monitor: a boot log, then a live market ticker. */
export class ScreenFeed {
  static readonly key = KEY;
  private readonly texture: Phaser.Textures.CanvasTexture;
  private readonly rnd = mulberry32(99);
  private readonly prices: number[] = [];
  private booted = 100;
  private sinceDraw = 1;
  private sinceTick = 0;
  private wasOn = false;

  constructor(scene: Phaser.Scene) {
    if (scene.textures.exists(KEY)) scene.textures.remove(KEY);
    this.texture = scene.textures.createCanvas(KEY, SIZE, SIZE)!;
    this.texture.context.scale(SIZE / W, SIZE / H);
    let p = 60;
    for (let i = 0; i < 70; i++) this.prices.push((p = this.step(p)));
  }

  private step(p: number): number {
    return Math.max(12, Math.min(108, p + (this.rnd() - 0.505) * 13 + (60 - p) * 0.03));
  }

  update(dt: number, on: boolean): void {
    if (on && !this.wasOn) this.booted = 0;
    this.wasOn = on;
    if (!on) return;
    this.booted += dt;
    this.sinceTick += dt;
    this.sinceDraw += dt;
    if (this.sinceTick > 0.6) {
      this.sinceTick = 0;
      this.prices.push(this.step(this.prices[this.prices.length - 1]));
      this.prices.shift();
    }
    if (this.sinceDraw < 1 / FPS) return;
    this.sinceDraw = 0;
    if (this.booted < 2.6) this.drawBoot();
    else this.drawMarket();
    this.texture.refresh();
  }

  private drawBoot(): void {
    const g = this.texture.context;
    g.fillStyle = '#04070a';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#9fc4b4';
    g.font = "500 22px 'IBM Plex Mono', monospace";
    const lines = ['HARROW BIOS 2.14', 'MEM 4096 MB .... OK', 'FAN ............ LOUD', 'WIFI ........... NEIGHBOUR', 'CONSCIENCE ..... NOT FOUND'];
    lines.slice(0, Math.floor(this.booted / 0.42) + 1).forEach((l, i) => g.fillText(l, 24, 48 + i * 38));
  }

  private drawMarket(): void {
    const g = this.texture.context;
    g.fillStyle = '#0a1016';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#141e28';
    g.fillRect(0, 0, W, 30);
    g.fillRect(380, 40, 122, 258);
    g.font = "600 17px 'IBM Plex Mono', monospace";
    g.fillStyle = '#d8d3c4';
    g.fillText('GRFT/USD', 12, 21);
    const last = this.prices[this.prices.length - 1];
    const up = last >= this.prices[this.prices.length - 6];
    g.fillStyle = up ? '#77b58c' : '#cf6a53';
    g.fillText((last / 1000).toFixed(5), 118, 21);
    g.strokeStyle = '#1b2833';
    g.lineWidth = 1;
    for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(10, 60 + i * 34); g.lineTo(370, 60 + i * 34); g.stroke(); }
    for (let i = 1; i < this.prices.length; i++) {
      const a = this.prices[i - 1], b = this.prices[i];
      const x = 10 + i * 5.1;
      const y = (v: number) => 240 - v * 1.7;
      g.fillStyle = b >= a ? '#6fae85' : '#c4604a';
      g.fillRect(x + 1.2, Math.min(y(a), y(b)) - 5, 1, Math.abs(y(a) - y(b)) + 10);
      g.fillRect(x, Math.min(y(a), y(b)), 3.6, Math.max(2, Math.abs(y(a) - y(b))));
      g.fillRect(x, 298 - Math.abs(a - b) * 3.2 - 3, 3.6, Math.abs(a - b) * 3.2 + 3);
    }
    g.font = "500 13px 'IBM Plex Mono', monospace";
    for (let i = 0; i < 13; i++) {
      const v = last + (6 - i) * 0.7;
      const w = 18 + ((Math.sin(i * 12.9 + Math.floor(this.booted * 2) * 1.7) + 1) * 38);
      g.fillStyle = i < 6 ? 'rgba(196,96,74,.28)' : 'rgba(111,174,133,.28)';
      g.fillRect(502 - w, 46 + i * 19, w, 16);
      g.fillStyle = i < 6 ? '#d58a77' : '#94c4a3';
      g.fillText((v / 1000).toFixed(5), 388, 58 + i * 19);
    }
  }
}
