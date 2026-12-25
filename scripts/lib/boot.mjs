/* Shared headless-boot glue for the scripts/verify-*.mjs acceptance gates (and shot.mjs).
   Every headless harness needs the same three things: a static file server rooted at the repo,
   a Chromium page, and a walk past the first-run language/onboarding gate into the hangar.
   This module owns that boilerplate so each verify script keeps ONLY its assertions.

   scripts/ are .mjs ES modules — import/export is fine HERE. (The no-ESM rule, ADR-0001, applies to
   the js/ game code only; these dev tools have always been ESM.)

   Usage:
     import { launchGame, bootToHangar } from './lib/boot.mjs';
     const { page, port, shoot, close } = await launchGame({ viewport: { width: 1280, height: 720 } });
     page.on('pageerror', ...);                 // attach your own listeners BEFORE nav
     await bootToHangar(page, { port, continueWait: 600 });
     ...assertions...
     await shoot('my-check.png');               // only saved with GATE_SHOTS=1, to .scratch/gates/
     await close();

   Draw calls are skipped unless the script passes { draw: true } or runs with GATE_SHOTS=1. Software
   drawing slowed a flight from ~57 to ~2.5 fps, and gates assert on game state, not pixels. Shaders still
   compile, so their errors still surface. verify-render.mjs is the gate that checks real pixels.

   launchGame does NOT navigate, so callers attach error listeners (and any addInitScript state) on the
   returned page before the first goto — preserving each script's exact error-capture timing. */
import { chromium } from 'playwright';
import http from 'node:http';
import { mkdirSync } from 'node:fs';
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

export async function launchGame(opts = {}) {
  const { viewport = { width: 1280, height: 720 }, initScript } = opts;
  const saveShots = process.env.GATE_SHOTS === '1';
  const server = http.createServer(gameHandler(opts.directory || ROOT, opts.compress));
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  const browser = await chromium.launch().catch(err => { server.close(); throw err; });
  const page = await browser.newPage({ viewport });
  page.setDefaultNavigationTimeout(180000);
  if (!opts.draw && !saveShots) await page.addInitScript(skipDrawing);
  if (initScript) await page.addInitScript(initScript);
  const shoot = async (name, target = page) => {
    if (!saveShots) return;
    mkdirSync(SHOTS, { recursive: true });
    await target.screenshot({ path: path.join(SHOTS, name) });
    console.log('saved .scratch/gates/' + name);
  };
  const close = async () => { await browser.close(); await new Promise(r => server.close(r)); };
  return { browser, page, server, port, root: ROOT, shoot, close };
}

export async function dismissLanguageGate(page, opts = {}) {
  const mode = opts.mode || 'continue';

  if (mode === 'hide') {
    const ids = opts.hideIds || ['langSelect', 'onboard', 'manual', 'touchControls'];
    await page.evaluate((ids) => {
      const dd = document.getElementById('langDropdown');
      if (dd) { dd.value = 'EN'; dd.dispatchEvent(new Event('change', { bubbles: true })); }
      ids.forEach(id => { const e = document.getElementById(id); if (e) { e.classList.remove('show'); e.classList.add('hide'); e.style.display = 'none'; } });
    }, ids);
    await page.waitForTimeout(opts.wait ?? 400);
    return;
  }

  if (mode === 'langOnly') {
    const sel = opts.langSelector || null;
    await page.evaluate((sel) => {
      const en = sel ? document.querySelector(sel)
        : (document.querySelector('[data-lang="en"]') || document.querySelector('.ob-lang[data-lang="EN"]') || document.querySelector('[data-lang="EN"]'));
      if (en) en.click();
    }, sel);
    await page.waitForTimeout(opts.wait ?? 200);
    return;
  }

  await page.evaluate(() => {
    const dd = document.getElementById('langDropdown');
    if (dd) { dd.value = 'EN'; dd.dispatchEvent(new Event('change', { bubbles: true })); }
    const en = document.querySelector('.ob-lang[data-lang="EN"]') || document.querySelector('[data-lang="EN"]');
    if (en) en.click();
  });
  await page.waitForTimeout(opts.langWait ?? 250);
  await page.evaluate(() => { const c = document.getElementById('obContinue'); if (c) c.click(); });
  await page.waitForTimeout(opts.continueWait ?? 600);
  if (opts.returnToHangar) {
    await page.evaluate(() => { if (typeof state !== 'undefined' && state !== 'hangar' && typeof returnToHangar === 'function') returnToHangar(); });
    await page.waitForTimeout(opts.returnWait ?? 500);
  }
}

export async function bootToHangar(page, opts = {}) {
  await page.goto(`http://127.0.0.1:${opts.port}/`, { timeout: opts.gotoTimeout ?? 180000 });
  await page.waitForTimeout(opts.gotoWait ?? 1200);
  await dismissLanguageGate(page, opts);
}
