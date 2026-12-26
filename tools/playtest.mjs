// Plays the running game in a real browser and checks behaviour end to end.
// Usage: npm run dev, then npm run playtest. Screenshots land in .playtest/.
import { openGame } from './browser.mjs';

const results = [];
const check = (name, ok, detail = '') => { results.push(ok); console.log(`${ok ? 'pass' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`); };
const near = (a, b, e) => Math.abs(a - b) <= e;

async function hold(page, keys, ms) {
  for (const k of keys) await page.keyboard.down(k);
  await page.waitForTimeout(ms);
  const during = await page.evaluate(() => ({ clip: window.__world.player.gait, speed: window.__world.player.speed }));
  for (const k of keys) await page.keyboard.up(k);
  return during;
}

async function movement() {
  const g = await openGame();
  const { page, state, put } = g;
  for (const [key, sx, sy] of [['w', 0, -1], ['s', 0, 1], ['a', -1, 0], ['d', 1, 0]]) {
    await put(4.4, 2.3);
    const a = await state();
    const d = await hold(page, [key], 350);
    const b = await state();
    const dx = b.x - b.y - (a.x - a.y), dy = b.x + b.y - (a.x + a.y);
    check(`${key.toUpperCase()} moves the right way on screen`, Math.sign(Math.round(dx * 20)) === sx && Math.sign(Math.round(dy * 20)) === sy && d.clip === 'walk', `${dx.toFixed(2)}, ${dy.toFixed(2)}, ${d.clip}`);
  }
  await put(1.2, 2.6);
  const run = await hold(page, ['Shift', 'd', 's'], 500);
  check('Shift sprints', run.clip === 'run' && run.speed > 3.3, `${run.speed.toFixed(2)} m/s`);
  await page.waitForTimeout(500);
  check('stops when keys are released', (await state()).clip === 'idle');

  await put(6.1, 2.0);
  await hold(page, ['Shift', 'w', 'd'], 900);
  const desk = await state();
  check('desk and chair block movement', desk.y > 0.95, `y ${desk.y.toFixed(2)}`);
  await put(5.0, 5.3);
  await hold(page, ['s', 'd'], 900);
  check('walks through the bathroom doorway', (await state()).x > 6.2, `x ${(await state()).x.toFixed(2)}`);
  await g.shot('bathroom');

  const zoom = () => page.evaluate(() => window.__world.camZoom.value);
  const z0 = await zoom();
  await page.mouse.move(800, 450);
  await page.mouse.wheel(0, -120); await page.waitForTimeout(60); await page.mouse.wheel(0, -120);
  await page.waitForTimeout(700);
  const z1 = await zoom();
  for (let i = 0; i < 14; i++) await page.keyboard.press('-');
  await page.waitForTimeout(900);
  const z2 = await zoom();
  await page.keyboard.press('='); await page.keyboard.press('=');
  await page.waitForTimeout(500);
  const z3 = await zoom();
  for (let i = 0; i < 12; i++) await page.mouse.wheel(0, -2);
  await page.waitForTimeout(500);
  check('small trackpad scrolls zoom gently', (await zoom()) / z3 < 1.08, `x${((await zoom()) / z3).toFixed(3)}`);
  check('zooms with wheel and keys, within limits', z1 > z0 && near(z2, 0.8, 0.02), `${z0.toFixed(2)} ${z1.toFixed(2)} ${z2.toFixed(2)}`);

  await put(7.1, 1.25);
  await hold(page, ['w'], 700);
  check('cannot walk into the PC tower', (await state()).y > 0.75, `y ${(await state()).y.toFixed(2)}`);
  await put(3.4, 2.3);
  await page.keyboard.down('d');
  await page.waitForTimeout(150);
  await page.keyboard.press('Escape'); await page.waitForTimeout(100); await page.keyboard.press('Escape');
  await page.waitForTimeout(250);
  check('held keys survive a pause', (await state()).clip === 'walk');
  await page.keyboard.up('d');

  await page.setViewportSize({ width: 1100, height: 1000 });
  await page.waitForTimeout(400);
  const box = await page.evaluate(() => { const r = document.querySelector('#game canvas').getBoundingClientRect(); return [r.width, r.height]; });
  check('canvas follows window size', near(box[0], 1100, 1) && near(box[1], 1000, 1), box.join('x'));
  await page.keyboard.down('d');
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await page.waitForTimeout(500);
  check('losing focus never leaves a key stuck', (await state()).clip === 'idle');
  await page.keyboard.up('d');
  check('no console errors (movement)', g.problems.length === 0, g.problems.join(' | '));
  await g.browser.close();
}

async function interactions() {
  const g = await openGame();
  const { page, state, put } = g;
  const list = await page.evaluate(() => window.__game.getState().map.interactions);
  const settle = () => page.waitForFunction(() => !window.__world.busy && !window.__game.getState().blackout, null, { timeout: 6000 });
  for (const it of list) {
    // Stand at the closest free spot, facing the object, and press E.
    await page.evaluate(async (t) => {
      const { overlaps } = await import('/src/core/collision.ts');
      const w = window.__world;
      let best = null, d = 9;
      for (let a = 0; a < 48; a++) for (const r of [0.02, 0.1, 0.2, 0.3, 0.4, 0.5]) {
        const p = { x: t.x + Math.cos(a / 7.64) * r, y: t.y + Math.sin(a / 7.64) * r };
        if (r < d && !overlaps(p, 0.215, w.colliders, w.bounds)) { best = p; d = r; }
      }
      w.player.place(best.x, best.y, Math.atan2(t.x - best.x, t.y - best.y));
    }, it);
    await page.waitForTimeout(250);
    const before = await state();
    await page.keyboard.press('e');
    await page.waitForTimeout(120);
    await settle();
    const after = await state();
    const e = it.effect;
    const id = e.type === 'computer' ? 'monitor' : e.light;
    let ok = before.prompt?.id === it.id;
    if (id) ok &&= before.lights[id] !== after.lights[id] && after.prompt.verb !== before.prompt.verb;
    if (e.type === 'sleep') ok &&= near(after.time % 1440, 420, 3) && after.time > before.time;
    if (e.type === 'passTime') ok &&= after.time - before.time >= e.minutes;
    if (e.type === 'look') { ok &&= await page.evaluate(() => window.__world.look !== null); await page.waitForTimeout(900); await g.shot('window'); await hold(page, ['s'], 150); ok &&= await page.evaluate(() => window.__world.look === null); }
    if (!id) ok &&= it.lines.includes(after.thought);
    check(`E: ${it.name}`, ok, `prompt ${before.prompt?.id ?? 'none'}, thought ${after.thought ?? 'none'}`);
  }

  await put(4.4, 2.3);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);
  const p0 = await state();
  await hold(page, ['d'], 900);
  const p1 = await state();
  check('Esc pauses the clock and movement', p1.phase === 'paused' && p0.x === p1.x && p0.time === p1.time);
  await g.shot('pause');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(100);
  check('Esc resumes', (await state()).phase === 'playing');
  // Sleep, pause mid-fade, then restart: nothing may leak into the new evening.
  await page.evaluate(() => { window.__world.wokeAt = -Infinity; });
  await put(1.45, 1.75, Math.PI);
  await page.waitForTimeout(150);
  await page.keyboard.press('e'); await page.waitForTimeout(200);
  await page.keyboard.press('Escape');
  const t0 = (await state()).time;
  await page.waitForTimeout(1500);
  check('sleep waits while paused', (await state()).time === t0);
  await page.getByRole('button', { name: 'Restart evening' }).click();
  await page.getByRole('button', { name: /confirm/ }).click();
  await page.waitForTimeout(1300);
  const r = await state();
  check('restart returns to the opening evening', r.phase === 'playing' && near(r.time, 1300, 3) && r.lights.desk && near(r.x, 4.4, 0.01));
  await put(1.45, 1.75, Math.PI);
  await page.waitForTimeout(150);
  for (let i = 0; i < 45; i++) { await page.keyboard.press('e'); await page.waitForTimeout(90); }
  const woke = (await state()).time;
  check('mashing E sleeps one night only', woke >= 1860 && woke < 1900, `minute ${woke}`);
  check('no console errors (interactions)', g.problems.length === 0, g.problems.join(' | '));
  await g.browser.close();
}

async function audio() {
  const g = await openGame();
  const { page, put } = g;
  const running = () => page.evaluate(() => window.__world.audio?.context.state);
  await page.keyboard.press('Shift');
  await page.waitForTimeout(500);
  check('sound starts on the first key press', (await running()) === 'running', await running());
  await page.evaluate(() => {
    const a = window.__world.audio, n = a.context.createAnalyser();
    n.fftSize = 2048;
    a.output.connect(n);
    window.__played = [];
    const play = a.play.bind(a);
    a.play = (id, o) => { window.__played.push(id); play(id, o); };
    // Loudest short-term level (dBFS) over a period.
    window.__level = (ms) => new Promise((done) => {
      const x = new Float32Array(n.fftSize); let top = 0, sum = 0, count = 0; const end = performance.now() + ms;
      const f = () => { n.getFloatTimeDomainData(x); const r = x.reduce((s, v) => s + v * v, 0) / x.length; top = Math.max(top, r); sum += r; count++; if (performance.now() < end) setTimeout(f, 20); else done({ top: 10 * Math.log10(top + 1e-12), avg: 10 * Math.log10(sum / count + 1e-12) }); };
      f();
    });
  });
  const level = (ms) => page.evaluate((t) => window.__level(t), ms);
  const played = () => page.evaluate(() => window.__played.splice(0));

  await put(4.4, 2.3);
  await page.waitForTimeout(500);
  const quiet = await level(700);
  check('rain and room are audible but quiet', quiet.avg > -50 && quiet.avg < -20, `${quiet.avg.toFixed(1)} dB`);
  for (const [name, x, y, key, want] of [['boards', 2.4, 2.5, 'd', 'stepPlanks'], ['tiles', 6.6, 5.3, 'd', 'stepTile'], ['lino', 1.2, 5.0, 's', 'stepLino'], ['rug', 3.5, 2.7, 's', 'stepRug']]) {
    await put(x, y);
    await played();
    const [, l] = await Promise.all([hold(page, [key], 700), level(700)]);
    const got = await played();
    check(`footsteps on ${name}`, got.length >= 1 && got.includes(want) && l.top > quiet.avg + 3 && l.top < -6, `${got.join(' ')}; peak ${l.top.toFixed(1)} dB`);
  }
  const objects = await page.evaluate(() => window.__game.getState().map.interactions.map((i) => [i.id, i.x, i.y]));
  for (const [id] of objects) {
    await page.waitForFunction(() => !window.__world.busy, null, { timeout: 6000 });
    await page.evaluate((i) => { const w = window.__world; w.focus = window.__game.getState().map.interactions.find((k) => k.id === i); w.look = null; w.player.place(w.focus.x, w.focus.y, 0); }, id);
    // Let the listener reach the new spot before making a noise.
    await page.waitForTimeout(150);
    await played();
    const [l] = await Promise.all([level(350), page.evaluate(() => window.__world.interact())]);
    const got = await played();
    check(`sound: ${id}`, got.length > 0 && l.top > quiet.avg + 1 && l.top < -6, `${got.join(' ')}; ${l.top.toFixed(1)} dB`);
  }
  await page.waitForFunction(() => !window.__world.busy);
  await page.keyboard.press('m');
  await page.waitForTimeout(400);
  const muted = await level(200);
  check('M mutes everything', muted.top < -70, `${muted.top.toFixed(1)} dB`);
  await page.keyboard.press('m');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
  await g.shot('pause');
  await page.getByLabel('Ambience').fill('10');
  await page.waitForTimeout(500);
  const low = await level(500);
  check('ambience slider works', low.avg < quiet.avg - 12, `${low.avg.toFixed(1)} dB`);
  await page.reload();
  await page.waitForFunction(() => window.__game?.getState().phase === 'playing', null, { timeout: 45000 });
  await page.keyboard.press('Escape');
  check('sound settings are remembered', (await page.getByLabel('Ambience').inputValue()) === '10');
  check('no console errors (audio)', g.problems.length === 0, g.problems.join(' | '));
  await g.browser.close();
}

async function performanceCheck() {
  const g = await openGame({ width: 1920, height: 1080 });
  const { page, put } = g;
  await put(4.4, 2.3);
  await page.waitForTimeout(2200);
  await g.shot('start');
  await page.keyboard.down('d');
  const s = await page.evaluate(() => new Promise((done) => {
    const t = []; let last = performance.now();
    const f = (n) => { t.push(n - last); last = n; if (t.length < 240) requestAnimationFrame(f); else { t.shift(); t.sort((a, b) => a - b); done({ median: t[t.length >> 1], p95: t[Math.floor(t.length * 0.95)] }); } };
    requestAnimationFrame(f);
  }));
  await page.keyboard.up('d');
  // Read the transforms the GPU receives while walking, turning and sprinting in the open.
  await put(3.4, 2.5, 0.8);
  await page.waitForTimeout(700);
  const rec = page.evaluate(() => new Promise((done) => {
    const w = window.__world, step = w.step.bind(w), out = [];
    w.step = (dt) => {
      step(dt);
      const a = w.actor.shader.viewMatrix, r = w.room.shader.viewMatrix;
      out.push([a[8], a[9], r[8], r[9]]);
      if (out.length === 170) { w.step = step; done(out); }
    };
  }));
  await page.keyboard.down('d'); await page.waitForTimeout(300); await page.keyboard.up('d');
  await rec.then((out) => {
    const jump = (k) => Math.max(...out.slice(2).map((o, i) => Math.abs(o[k] - 2 * out[i + 1][k] + out[i][k])));
    const worst = [0, 1, 2, 3].map(jump);
    const moved = Math.max(...out.map((o) => o[2])) - Math.min(...out.map((o) => o[2]));
    check('motion has no visible steps', moved > 5 && Math.max(...worst) < 0.6, `character ${Math.max(worst[0], worst[1]).toFixed(2)} px, room ${Math.max(worst[2], worst[3]).toFixed(2)} px`);
  });
  check('holds 60 fps at 1080p', s.median < 17.5 && s.p95 < 25, `median ${s.median.toFixed(1)} ms, p95 ${s.p95.toFixed(1)} ms; ${g.info.find((i) => i.includes('baked'))}`);
  check('no console errors (performance)', g.problems.length === 0, g.problems.join(' | '));
  await g.browser.close();
}

const suites = { movement, interactions, audio, performance: performanceCheck };
const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(suites);
// Behaviour suites run together; frame timing runs alone so it stays honest.
await Promise.all(names.filter((n) => n !== 'performance').map((n) => suites[n]()));
if (names.includes('performance')) await suites.performance();
console.log(`${results.filter(Boolean).length}/${results.length} passed`);
process.exit(results.every(Boolean) ? 0 : 1);
