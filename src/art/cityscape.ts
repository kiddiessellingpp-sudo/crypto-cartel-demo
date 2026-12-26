import { mulberry32 } from '../core/random';

/** Paints the view from the window: top half by day, bottom half by night. */
export function paintCity(): HTMLCanvasElement {
  const W = 1024, H = 640;
  const c = document.createElement('canvas');
  c.width = c.height = 2048; // power of two, for mipmaps
  const g = c.getContext('2d')!;
  g.scale(c.width / W, c.height / (H * 2));
  for (const night of [false, true]) {
    const oy = night ? H : 0;
    g.save();
    g.beginPath(); g.rect(0, oy, W, H); g.clip();
    g.translate(0, oy);
    const sky = g.createLinearGradient(0, 0, 0, H);
    if (night) { sky.addColorStop(0, '#06080e'); sky.addColorStop(0.55, '#141726'); sky.addColorStop(0.85, '#3a2a28'); }
    else { sky.addColorStop(0, '#8e9ba6'); sky.addColorStop(0.7, '#c9c6bb'); }
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);
    const rnd = mulberry32(404);
    const layers = [
      { base: 0.30, vary: 0.24, w: 56, day: '#a2a7a9', dark: '#131622', lit: 0.13, cell: 7 },
      { base: 0.46, vary: 0.24, w: 84, day: '#7c8182', dark: '#0c0e16', lit: 0.2, cell: 10 },
      { base: 0.72, vary: 0.16, w: 160, day: '#4f514e', dark: '#07080c', lit: 0.24, cell: 17 },
    ];
    for (const l of layers) {
      for (let x = -40; x < W;) {
        const w = l.w * (0.7 + rnd() * 0.8);
        const top = H * (l.base - l.vary * (rnd() * 1.2 - 0.3));
        const shade = rnd();
        g.fillStyle = night ? l.dark : l.day;
        g.fillRect(x, top, w, H);
        g.fillStyle = `rgba(0,0,0,${shade * 0.18})`;
        g.fillRect(x, top, w, H);
        g.fillStyle = `rgba(0,0,0,.16)`;
        g.fillRect(x + w * 0.78, top, w * 0.22, H);
        const kind = rnd();
        if (kind < 0.25) { g.fillStyle = night ? l.dark : l.day; g.fillRect(x + w * 0.45, top - 38, 3, 38); if (night) { g.fillStyle = '#c23c2c'; g.fillRect(x + w * 0.45 - 1, top - 40, 5, 5); } }
        else if (kind < 0.5) { g.fillStyle = night ? l.dark : l.day; g.fillRect(x + w * 0.2, top - 14, w * 0.3, 15); }
        const cw = l.cell, ch = l.cell * 1.35;
        for (let yy = top + ch; yy < H; yy += ch) for (let xx = x + cw * 0.6; xx < x + w - cw * 0.7; xx += cw) {
          const r = rnd(), tone = rnd();
          if (night) {
            if (r > l.lit) continue;
            g.fillStyle = tone < 0.62 ? `rgba(236,178,104,${0.35 + tone})` : tone < 0.9 ? `rgba(196,206,204,${0.25 + tone * 0.4})` : 'rgba(110,140,170,.6)';
          } else g.fillStyle = `rgba(${r < 0.2 ? '205,210,208' : '35,42,48'},${0.16 + tone * 0.22})`;
          g.fillRect(xx, yy, cw * 0.55, ch * 0.55);
        }
        x += w + (rnd() < 0.3 ? 10 : 0);
      }
      // Atmospheric haze between layers.
      const haze = g.createLinearGradient(0, H * 0.2, 0, H);
      haze.addColorStop(0, night ? 'rgba(24,24,38,0)' : 'rgba(190,190,182,0)');
      haze.addColorStop(1, night ? 'rgba(78,50,38,.30)' : 'rgba(190,190,182,.35)');
      g.fillStyle = haze;
      g.fillRect(0, 0, W, H);
    }
    // One tired sign on the roof opposite.
    g.save();
    g.translate(706, 452);
    g.fillStyle = night ? '#0a0b0f' : '#454743';
    g.fillRect(-6, -36, 216, 50);
    g.fillRect(20, 10, 5, 40); g.fillRect(180, 10, 5, 40);
    g.font = "700 38px 'IBM Plex Sans Condensed', sans-serif";
    g.fillStyle = night ? '#d6573d' : '#8b8478';
    g.fillText('LOANS', 6, 4);
    g.globalAlpha = night ? 0.25 : 1;
    g.fillText('EZ', 140, 4);
    g.restore();
    g.restore();
  }
  return c;
}
