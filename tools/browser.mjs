import { existsSync, mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';

export const URL = process.env.GAME_URL ?? 'http://127.0.0.1:5173/';
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';

/** Opens the game in the locally installed Edge and waits until it is playable. */
export async function openGame({ width = 1600, height = 900, dpr = 1 } = {}) {
  mkdirSync('.playtest', { recursive: true });
  const browser = await chromium.launch({
    ...(existsSync(EDGE) ? { executablePath: EDGE } : { channel: 'msedge' }),
    headless: true,
    args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=d3d11'],
  });
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: dpr });
  const problems = [];
  const info = [];
  page.on('console', (m) => (['error', 'warning'].includes(m.type()) ? problems : info).push(m.text().slice(0, 1500)));
  page.on('pageerror', (e) => problems.push(String(e.stack ?? e).slice(0, 1500)));
  await page.goto(URL);
  try {
    // Fail fast instead of waiting out the timeout.
    await page.waitForFunction(() => ['playing', 'error'].includes(window.__game?.getState().phase), null, { timeout: 45000 });
    if (await page.evaluate(() => window.__game.getState().phase === 'error')) throw new Error(`Game failed to start: ${problems.join(' | ')}`);
  } catch (e) { await browser.close(); throw e; }
  const state = () => page.evaluate(() => { const s = window.__game.getState(); const p = window.__world.player; return { phase: s.phase, time: s.time, lights: s.lights, prompt: s.prompt, thought: s.thought?.text ?? null, x: p.x, y: p.y, clip: p.gait, facing: p.facing }; });
  const shot = (name) => page.screenshot({ path: `.playtest/${name}.png` });
  const put = (x, y, facing = 0) => page.evaluate(([a, b, c]) => window.__world.player.place(a, b, c), [x, y, facing]);
  return { browser, page, problems, info, state, shot, put };
}
