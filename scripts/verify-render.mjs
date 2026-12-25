/* The one gate that draws for real (the others skip draw calls, see lib/boot.mjs). At each graphics
   quality it boots, flies, reads the frame back and fails on a blank picture, a shader error or a GL error. */
import { launchGame, bootToHangar } from './lib/boot.mjs';

const TIERS = process.argv[2] ? [process.argv[2]] : ['low', 'medium', 'high'];
const failures = [];

async function checkTier(tier) {
  const { page, port, close } = await launchGame({
    draw: true, viewport: { width: 480, height: 270 },
    initScript: `localStorage.setItem('skystrike_settings', JSON.stringify({ gfxQuality: '${tier}' }))`,
  });
  const fail = message => failures.push(tier + ': ' + message);
  page.on('pageerror', e => fail('page error: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' || /GL_INVALID/.test(m.text())) fail(m.text().slice(0, 400)); });
  try {
    await bootToHangar(page, { port, returnToHangar: true });
    // Read back in the same task as the draw: the browser clears the buffer afterwards.
    const look = () => page.evaluate(() => {
      renderFrame();
      const gl = renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
      const pixels = new Uint8Array(w * h * 4);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      const colors = new Set();
      for (let i = 0; i < pixels.length; i += 4 * 37) colors.add((pixels[i] >> 4) << 8 | (pixels[i + 1] >> 4) << 4 | pixels[i + 2] >> 4);
      return { tier: gfxTier, state, colors: colors.size, glError: gl.getError() };
    });
    const hangar = await look();
    await page.evaluate(() => {
      startGame(selectedJet);
      for (let i = 0; i < 90; i++) { player.invuln = 9; stepFlight(1 / 60); }
      fireMissile();
      explode(player.group.position.clone().add(new THREE.Vector3(25, 8, -70)), true);
    });
    const flight = await look();
    for (const [name, shot, state] of [['hangar', hangar, 'hangar'], ['flight', flight, 'playing']]) {
      if (shot.tier !== tier || shot.state !== state) fail(`${name}: expected ${tier}/${state}, got ${shot.tier}/${shot.state}`);
      if (shot.colors < 12) fail(`${name}: picture is blank or nearly flat (${shot.colors} colours)`);
      if (shot.glError) fail(`${name}: GL error ${shot.glError}`);
      console.log(`  ${tier} ${name}: ${shot.colors} distinct colours`);
    }
  } finally { await close(); }
}

for (const tier of TIERS) await checkTier(tier);
if (failures.length) { console.error('verify-render: FAILED\n  ' + failures.join('\n  ')); process.exit(1); }
console.log('verify-render: PASS');
