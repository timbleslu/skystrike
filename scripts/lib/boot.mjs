/* Shared harness for the browser gates (scripts/verify-*.mjs) and the picture scripts.

     const { page, boot, shoot, close } = await launchGame({ viewport: { width: 1280, height: 800 } });
     await boot();                                              // a returning player's hangar, in English
     await page.evaluate(() => { startGame(settings.selectedJet); stepFrames(60); });
     ...assertions...
     await shoot('my-check.png');                               // only saved with GATE_SHOTS=1, to .scratch/gates/
     await close();                                             // reports page errors and fails the gate on any

   Three things make gates fast and repeatable. Each has an option that turns it off:
   - The game loop is stopped. It moves only through stepFrames(n), which runs the real loop function n times
     at 1/60 s and renders the last frame. Never sleep to let the game run. { live: true } runs it in real time.
   - Draw calls are skipped, because software drawing is slow and gates assert on game state. Shaders still
     compile, so their errors still surface. { draw: true } or GATE_SHOTS=1 draws. verify-render checks pixels.
   - The save belongs to a returning player, so no language or tutorial screens. { firstRun: true } shows them.

   boot() navigates, so attach any page listeners of your own before calling it. */
import { chromium } from 'playwright';
import http from 'node:http';
import { mkdirSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gameHandler } from './serve.mjs';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const SHOTS = path.join(ROOT, '.scratch/gates');

function skipDrawing() {
  for (const context of [WebGLRenderingContext, WebGL2RenderingContext]) {
    for (const draw of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
      context.prototype[draw] = () => {};
    }
  }
}

/* The game keeps its functions and state inside modules. This gives page.evaluate every exported name, always at
   its current value. Change state the way the game does (game.wave = 5, setPlayer(null)); assigning to a bare
   name throws, because it would only change this copy. */
async function exposeModules(files) {
  const modules = await Promise.all(files.map(file => import('/js/' + file)));
  for (const module of modules) for (const name of Object.keys(module)) {
    Object.defineProperty(window, name, {
      configurable: true,
      get: () => module[name],
      set() { throw new Error(`${name} belongs to its module and cannot be replaced from a gate`); },
    });
  }
  window.THREE = await import('/vendor/three.module.min.js');
}

function returningPlayer() {
  if (localStorage.getItem('skystrike_onboarded')) return;
  localStorage.setItem('skystrike_onboarded', '1');
  localStorage.setItem('skystrike_settings', JSON.stringify({ lang: 'EN' }));
}

function stopLoop() {
  const raf = window.requestAnimationFrame.bind(window);
  let frame;
  window.requestAnimationFrame = fn => fn.name === 'animate' ? (frame = fn, 0) : raf(fn);
  window.stepFrames = (count = 1, dt = 1 / 60) => {
    clock.getDelta = () => { clock.elapsedTime += dt; return dt; };
    const render = renderer.render;
    renderer.render = () => {};
    try { for (let i = 1; i < count; i++) frame(); } finally { renderer.render = render; }
    frame();
  };
}

export async function launchGame(opts = {}) {
  const { viewport = { width: 1280, height: 720 }, initScript } = opts;
  const saveShots = process.env.GATE_SHOTS === '1';
  const directory = opts.directory || ROOT;
  const server = http.createServer(gameHandler(directory, opts.compress));
  await new Promise(done => server.listen(0, '127.0.0.1', done));
  const port = server.address().port;
  const browser = await chromium.launch().catch(err => { server.close(); throw err; });
  const page = await browser.newPage({ viewport, ...opts.device });
  page.setDefaultNavigationTimeout(180000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  if (!opts.draw && !saveShots) await page.addInitScript(skipDrawing);
  if (!opts.firstRun) await page.addInitScript(returningPlayer);
  if (!opts.live) await page.addInitScript(stopLoop);
  if (initScript) await page.addInitScript(initScript);

  const boot = async () => {
    await page.goto(`http://127.0.0.1:${port}/`);
    await page.evaluate(exposeModules, readdirSync(path.join(directory, 'js'), { recursive: true }).filter(file => file.endsWith('.js')));
    await page.evaluate(() => document.fonts.ready.then(() => {}));
  };
  const shoot = async (name, target = page) => {
    if (!saveShots) return;
    await settleScreen(page);
    mkdirSync(SHOTS, { recursive: true });
    await target.screenshot({ path: path.join(SHOTS, name) });
    console.log('saved .scratch/gates/' + name);
  };
  const close = async () => {
    await browser.close();
    await new Promise(done => server.close(done));
    if (!errors.length) return;
    console.error('PAGE ERRORS\n  ' + errors.slice(0, 10).join('\n  '));
    process.exitCode = 1;
  };
  return { browser, page, server, port, root: ROOT, errors, boot, shoot, close };
}

/* For pictures: waits until fades and slides between screens have finished. */
export const settleScreen = page => page.evaluate(() => Promise.all(document.getAnimations()
  .filter(a => a.effect.getComputedTiming().endTime !== Infinity)
  .map(a => a.finished.catch(() => {}))));

/* Two flights recorded as a list of lines per second: where the second one first differs, or '' if it never does. */
export function parting(first, second) {
  for (let i = 0; i < Math.max(first.length, second.length); i++) {
    const was = [...first[i] ?? [], '-'], is = [...second[i] ?? [], '-'];
    const line = was.findIndex((text, n) => text !== is[n]);
    if (line >= 0) return `second ${i + 1}: ${was[line]} / ${is[line] ?? '-'}`;
  }
  return '';
}

/* Prints one line per check and fails the gate if any did not hold. Each check is [name, passed]. */
export function report(gate, checks) {
  const failed = checks.filter(([, pass]) => !pass);
  for (const [name, pass] of checks) console.log((pass ? 'ok   - ' : 'FAIL - ') + name);
  if (failed.length) process.exitCode = 1;
  console.log(`\n${gate}: ${failed.length ? failed.length + ' FAILED' : 'all ' + checks.length + ' checks passed'}`);
}
