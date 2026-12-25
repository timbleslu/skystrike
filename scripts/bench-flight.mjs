// Seeded render stress test. Fixed formations isolate submission from AI and HUD work.
import { launchGame, bootToHangar } from './lib/boot.mjs';

const tier = process.argv[2] || 'medium';
const paired = process.argv.includes('--paired');
const { page, port, close } = await launchGame({
  draw: true,
  viewport: { width: 960, height: 540 },
  initScript: () => {
    window.seedScene = seed => {
      Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    };
    seedScene(42);
    const raf = requestAnimationFrame.bind(window);
    window.requestAnimationFrame = fn => fn.name === 'animate' ? 0 : raf(fn);
  }
});
const errors = [];
page.on('console', msg => {
  if (msg.type() === 'error' && /WebGL|shader/i.test(msg.text())) errors.push(msg.text());
});
page.on('pageerror', e => errors.push(e.message));
page.on('response', r => { if (!r.ok() && r.url().includes('/assets/')) errors.push(r.url()); });
try {
  await page.goto(`http://127.0.0.1:${port}/`);
  await page.evaluate(gfxQuality => store.set('skystrike_settings', JSON.stringify({ gfxQuality })), tier);
  await bootToHangar(page, { port });
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => {
    seedScene(123);
    opMode = false;
    startGame(selectedJet);
    renderer.info.autoReset = false;
  });
  await page.waitForLoadState('networkidle');
  // ABBA order limits warm-up bias. Both paths share the same loaded assets.
  if (paired) await page.evaluate(() => { window.savedBatch = batchJetHull; });
  const modes = paired ? [false, true, true, false] : [true, true];
  for (const [index, batch] of modes.entries()) {
    if (paired) await page.evaluate(on => { batchJetHull = on ? window.savedBatch : () => {}; }, batch);
    const result = await page.evaluate(async () => {
      clearArenaEntities();
      seedScene(789);
      const V = THREE.Vector3;
      player.group.position.set(0, 2000, 0);
      for (let i = 0; i < 24; i++) {
        seedScene(98765 + 3333 * i);
        createEnemy('fighter', new V((i % 6 - 2.5) * 65, 1950 + Math.floor(i / 6) * 42, rand(-480, -330)));
      }
      seedScene(321);
      const point = () => new V(rand(-160, 160), rand(1920, 2080), rand(-300, -120));
      for (let i = 0; i < 400; i++) spawnTrail(point(), 0xff9540);
      for (let i = 0; i < 120; i++) spawnMissileTrail(point());
      const dir = new V(0, 0, -1);
      for (let i = 0; i < 180; i++) spawnBullet(i % 3 === 0, 1, 2, point(), dir, 0, dir, 1400);
      if (particles.length !== 520 || enemies.length !== 24) throw Error('Unexpected load');
      const samples = { bulletsUs: [], submitMs: [], intervalMs: [], calls: [], triangles: [] };
      let previous;
      for (let i = -20; i < 100; i++) {
        await new Promise(requestAnimationFrame);
        const now = performance.now();
        camera.position.set(25 * Math.sin(i / 20), 2020, 65 - i * 0.4);
        camera.lookAt(0, 2000, -360);
        renderer.info.reset();
        const start = performance.now();
        renderFrame();
        const end = performance.now();
        if (i >= 0) {
          samples.submitMs.push(end - start);
          samples.intervalMs.push(now - previous);
          samples.calls.push(renderer.info.render.calls);
          samples.triangles.push(renderer.info.render.triangles);
        }
        previous = now;
      }
      // Isolate miss checks from frame timings, with zero dt to keep positions fixed.
      for (let i = -20; i < 100; i++) {
        const start = performance.now();
        for (let j = 0; j < 100; j++) updateBullets(0, 1);
        if (i >= 0) samples.bulletsUs.push((performance.now() - start) * 10);
      }
      for (const [key, values] of Object.entries(samples)) {
        values.sort((a, b) => a - b);
        samples[key] = [49, 94].map(i => +values[i].toFixed(3));
      }
      return { gfxTier, samples, memory: renderer.info.memory, glError: renderer.getContext().getError() };
    });
    if (paired) result.pixelDiff = await page.evaluate(() => {
      // Read back outside the timed frames. Compare RGB against the first unbatched view.
      renderFrame();
      const gl = renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
      const pixels = new Uint8Array(w * h * 4);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      if (gl.getError()) throw Error('Could not read frame');
      const reference = window.referenceFrame ||= pixels;
      let changed = 0, max = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        let delta = 0;
        for (let j = i; j < i + 3; j++) delta = Math.max(delta, Math.abs(reference[j] - pixels[j]));
        if (delta) changed++;
        max = Math.max(max, delta);
      }
      return { changed, max, total: w * h };
    });
    console.log(JSON.stringify({ trial: index + 1, batch, ...result }));
    if (result.gfxTier !== tier || result.glError || errors.length) throw Error(JSON.stringify(errors));
  }
} finally { await close(); }
