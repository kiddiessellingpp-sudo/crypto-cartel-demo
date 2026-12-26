import * as THREE from 'three';
import { mulberry32 } from '../core/random';

type Ctx = CanvasRenderingContext2D;
type Rnd = () => number;

/** Paints a tiling texture covering `metres` of surface. */
function paint(size: number, metres: number, seed: number, draw: (g: Ctx, s: number, rnd: Rnd) => void, density = 1): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = size * density;
  const g = c.getContext('2d')!;
  g.scale(density, density);
  draw(g, size, mulberry32(seed));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.setScalar(1 / metres);
  t.anisotropy = 8;
  return t;
}

function speckle(g: Ctx, s: number, rnd: Rnd, count: number, alpha: number, max = 2) {
  for (let i = 0; i < count; i++) {
    g.fillStyle = rnd() < 0.5 ? `rgba(0,0,0,${rnd() * alpha})` : `rgba(255,240,220,${rnd() * alpha * 0.7})`;
    const r = 0.5 + rnd() * max;
    g.fillRect(rnd() * s, rnd() * s, r, r);
  }
}

function stain(g: Ctx, x: number, y: number, r: number, color: string, alpha: number) {
  const grad = g.createRadialGradient(x, y, r * 0.1, x, y, r);
  grad.addColorStop(0, `rgba(${color},${alpha})`);
  grad.addColorStop(0.7, `rgba(${color},${alpha * 0.6})`);
  grad.addColorStop(1, `rgba(${color},0)`);
  g.fillStyle = grad;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}

export const planks = () => paint(1024, 2.4, 11, (g, s, rnd) => {
  const rows = 16;
  const h = s / rows;
  for (let r = 0; r < rows; r++) {
    let x = -rnd() * s * 0.5;
    const first = x;
    while (x < s + first + s * 0.5) {
      const w = s * (0.35 + rnd() * 0.3);
      const l = 25 + rnd() * 11;
      g.fillStyle = `hsl(${24 + rnd() * 7} ${27 + rnd() * 10}% ${l}%)`;
      g.fillRect(x, r * h, w, h);
      for (let k = 0; k < 16; k++) {
        g.strokeStyle = `rgba(${rnd() < 0.6 ? '20,10,4' : '190,150,105'},${0.04 + rnd() * 0.1})`;
        g.lineWidth = 0.6 + rnd() * 1.4;
        const y = r * h + rnd() * h;
        g.beginPath();
        g.moveTo(x, y);
        g.bezierCurveTo(x + w * 0.3, y + (rnd() - 0.5) * 8, x + w * 0.7, y + (rnd() - 0.5) * 8, x + w, y);
        g.stroke();
      }
      g.fillStyle = 'rgba(8,5,3,.75)';
      g.fillRect(x, r * h, 2.2, h);
      x += w;
    }
    g.fillStyle = 'rgba(8,5,3,.7)';
    g.fillRect(0, r * h, s, 2.2);
    g.fillStyle = 'rgba(255,220,170,.05)';
    g.fillRect(0, r * h + 2.2, s, 1.5);
  }
  for (let i = 0; i < 26; i++) {
    g.strokeStyle = `rgba(215,185,150,${0.05 + rnd() * 0.1})`;
    g.lineWidth = 0.8;
    const x = rnd() * s, y = rnd() * s;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 160, y + (rnd() - 0.5) * 90); g.stroke();
  }
  speckle(g, s, rnd, 5000, 0.12);
}, 2);

/** Full-wall artwork (not tiling), so stains and cracks land where intended. */
export const plaster = (seed: number) => {
  const t = paint(1024, 8.6, seed, (g, s, rnd) => {
    g.fillStyle = '#857d6b';
    g.fillRect(0, 0, s, s);
    // Faded vertical wallpaper stripe.
    for (let x = 0; x < s; x += 26) {
      g.fillStyle = 'rgba(56,52,40,.10)';
      g.fillRect(x, 0, 13, s);
      g.fillStyle = 'rgba(235,220,180,.05)';
      g.fillRect(x + 13, 0, 1, s);
    }
    for (let i = 0; i < 90; i++) stain(g, rnd() * s, rnd() * s, 40 + rnd() * 130, rnd() < 0.5 ? '30,26,18' : '190,175,140', 0.03);
    // Damp creeping down from the ceiling: overlapping blots, no hard rims.
    for (let i = 0; i < 6; i++) {
      const cx = rnd() * s;
      for (let k = 0; k < 14; k++) {
        const r = 8 + rnd() * 26;
        const x = cx + (rnd() - 0.5) * 90, y = s - 316 + rnd() * 34;
        const d = g.createRadialGradient(x, y, 0, x, y, r);
        d.addColorStop(0, 'rgba(58,40,18,.10)');
        d.addColorStop(1, 'rgba(58,40,18,0)');
        g.fillStyle = d;
        g.fillRect(x - r, y - r, r * 2, r * 2);
      }
    }
    // Hairline cracks: short jagged runs that fork and thin out.
    const crack = (x: number, y: number, a: number, len: number, w: number) => {
      for (let k = 0; k < len; k++) {
        const nx = x + Math.cos(a) * (2 + rnd() * 4), ny = y + Math.sin(a) * (2 + rnd() * 4);
        g.strokeStyle = `rgba(24,18,10,${0.34 * (1 - k / len)})`;
        g.lineWidth = w * (1 - (k / len) * 0.7);
        g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke();
        if (len > 6 && rnd() < 0.13) crack(nx, ny, a + (rnd() < 0.5 ? -0.8 : 0.8), len * 0.4, w * 0.6);
        x = nx; y = ny; a += (rnd() - 0.5) * 1.1;
      }
    };
    for (let i = 0; i < 6; i++) crack(rnd() * s, s - 314, Math.PI / 2 + (rnd() - 0.5) * 0.9, 10 + rnd() * 16, 0.9);
    speckle(g, s, rnd, 14000, 0.07, 1.2);
  }, 4);
  return t;
};

const tiles = (n: number, metres: number, seed: number, color: (rnd: Rnd, i: number, j: number) => string, grout: string) =>
  paint(512, metres, seed, (g, s, rnd) => {
    g.fillStyle = grout;
    g.fillRect(0, 0, s, s);
    const c = s / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      g.fillStyle = color(rnd, i, j);
      g.fillRect(i * c + 1.5, j * c + 1.5, c - 3, c - 3);
      if (rnd() < 0.14) {
        g.strokeStyle = 'rgba(20,18,14,.45)';
        g.lineWidth = 1;
        g.beginPath(); g.moveTo(i * c + rnd() * c, j * c + 2); g.lineTo(i * c + rnd() * c, j * c + c - 2); g.stroke();
      }
    }
    for (let i = 0; i < 14; i++) stain(g, rnd() * s, rnd() * s, 20 + rnd() * 80, '50,40,22', 0.09);
    speckle(g, s, rnd, 2500, 0.1);
  });

export const lino = () => tiles(4, 1.3, 3, (r, i, j) => ((i + j) % 2 ? `hsl(42 13% ${50 + r() * 6}%)` : `hsl(155 9% ${23 + r() * 5}%)`), '#191713');
export const wallTile = () => tiles(6, 0.75, 4, (r) => `hsl(${160 + r() * 18} 9% ${58 + r() * 7}%)`, '#3a3c36');
export const floorTile = () => tiles(10, 1.0, 5, (r) => `hsl(${190 + r() * 20} 8% ${33 + r() * 11}%)`, '#15181a');

export const wood = (hue: number, sat: number, light: number, seed: number) => paint(512, 0.9, seed, (g, s, rnd) => {
  g.fillStyle = `hsl(${hue} ${sat}% ${light}%)`;
  g.fillRect(0, 0, s, s);
  for (let i = 0; i < 190; i++) {
    const y = rnd() * s;
    g.strokeStyle = `hsla(${hue} ${sat}% ${light * (rnd() < 0.65 ? 0.55 : 1.4)}% / ${0.08 + rnd() * 0.17})`;
    g.lineWidth = 0.6 + rnd() * 2.4;
    g.beginPath(); g.moveTo(0, y);
    g.bezierCurveTo(s * 0.3, y + (rnd() - 0.5) * 24, s * 0.7, y + (rnd() - 0.5) * 24, s, y);
    g.stroke();
  }
  speckle(g, s, rnd, 1800, 0.13);
});

export const fabric = (color: string, seed: number, stripe?: string) => paint(256, 0.4, seed, (g, s, rnd) => {
  g.fillStyle = color;
  g.fillRect(0, 0, s, s);
  if (stripe) {
    g.fillStyle = stripe;
    for (let i = 0; i < s; i += 64) { g.fillRect(i, 0, 20, s); g.globalAlpha = 0.5; g.fillRect(0, i, s, 20); g.globalAlpha = 1; }
  }
  for (let i = 0; i < s; i += 3) {
    g.fillStyle = `rgba(0,0,0,${0.05 + rnd() * 0.07})`;
    g.fillRect(i, 0, 1, s);
    g.fillRect(0, i, s, 1);
  }
  speckle(g, s, rnd, 2600, 0.12);
});

export const rug = () => paint(512, 1, 8, (g, s, rnd) => {
  g.fillStyle = '#4b2622';
  g.fillRect(0, 0, s, s);
  const frame = (inset: number, w: number, c: string) => { g.strokeStyle = c; g.lineWidth = w; g.strokeRect(inset, inset, s - inset * 2, s - inset * 2); };
  frame(16, 14, '#241614'); frame(38, 6, '#94784e'); frame(62, 26, '#2c2c38'); frame(84, 4, '#94784e');
  g.save();
  g.translate(s / 2, s / 2);
  for (let r = 150; r > 10; r -= 28) {
    g.fillStyle = ['#2c2c38', '#94784e', '#5d2f28', '#241614'][Math.floor(r / 28) % 4];
    g.beginPath(); g.moveTo(0, -r); g.lineTo(r, 0); g.lineTo(0, r); g.lineTo(-r, 0); g.fill();
  }
  g.restore();
  for (let i = 0; i < 40; i++) stain(g, rnd() * s, rnd() * s, 20 + rnd() * 60, rnd() < 0.5 ? '15,10,8' : '150,120,90', 0.07);
  for (let i = 0; i < s; i += 2) { g.fillStyle = `rgba(0,0,0,${rnd() * 0.18})`; g.fillRect(0, i, s, 1); }
  speckle(g, s, rnd, 7000, 0.16);
});

export const cardboard = () => paint(256, 0.6, 9, (g, s, rnd) => {
  g.fillStyle = '#94734c';
  g.fillRect(0, 0, s, s);
  for (let i = 0; i < s; i += 4) { g.fillStyle = `rgba(60,35,10,${0.04 + rnd() * 0.06})`; g.fillRect(0, i, s, 1.5); }
  for (let i = 0; i < 6; i++) stain(g, rnd() * s, rnd() * s, 20 + rnd() * 40, '50,30,12', 0.1);
  speckle(g, s, rnd, 900, 0.1);
});

export const books = () => paint(512, 0.6, 21, (g, s, rnd) => {
  g.fillStyle = '#0c0a09';
  g.fillRect(0, 0, s, s);
  for (let x = 0; x < s;) {
    const w = 14 + rnd() * 26;
    const top = rnd() * s * 0.12;
    g.fillStyle = `hsl(${[8, 24, 40, 150, 210, 225][Math.floor(rnd() * 6)]} ${12 + rnd() * 30}% ${20 + rnd() * 26}%)`;
    g.fillRect(x + 1, top, w - 2, s);
    g.fillStyle = 'rgba(230,215,180,.45)';
    g.fillRect(x + 4, s * 0.3, w - 8, 5);
    g.fillRect(x + 4, s * 0.36, w - 8, 3);
    x += w;
  }
});

/** One-off artwork mapped 0..1 onto a flat panel. */
export function panel(w: number, h: number, draw: (g: Ctx, rnd: Rnd) => void, seed = 1): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!, mulberry32(seed));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
