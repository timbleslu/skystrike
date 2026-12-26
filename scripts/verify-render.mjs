/* The one gate that draws for real (the others skip draw calls, see lib/boot.mjs). At each graphics
   quality it renders the hangar, a busy flight frame and one on a device that is too slow, reads the pixels
   back, and fails on a blank picture, a shader error or a GL error. Pass a quality to check only that one. */
import { launchGame, report } from './lib/boot.mjs';

async function checkQuality(quality) {
  const { page, boot, close } = await launchGame({
    draw: true, viewport: { width: 480, height: 270 },
    initScript: `localStorage.setItem('skystrike_settings', JSON.stringify({ lang: 'EN', gfxQuality: '${quality}' }))`,
  });
  const warnings = [];
  page.on('console', m => { if (/GL_INVALID/.test(m.text())) warnings.push(m.text()); });
  await boot();
  // Read back in the same task as the draw: the browser clears the buffer afterwards.
  const look = () => page.evaluate(() => {
    renderFrame();
    const gl = renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
    const pixels = new Uint8Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    const colors = new Set();
    for (let i = 0; i < pixels.length; i += 4 * 37) colors.add((pixels[i] >> 4) << 8 | (pixels[i + 1] >> 4) << 4 | pixels[i + 2] >> 4);
    return { tier: gfxTier, state: game.state, colors: colors.size, glError: gl.getError(), width: w, effects: _pfxSize.x };
  });
  const hangar = await look();
  await page.evaluate(() => {
    startGame(settings.selectedJet, 'endless', { seed: 7 });   // clear weather: fog has few colours
    for (let i = 0; i < 90; i++) { player.invuln = 9; stepFlight(1 / 60); }
    fireMissile();
    explode(player.group.position.clone().add(new THREE.Vector3(25, 8, -70)), true);
  });
  const flight = await look();
  await page.evaluate(() => stepFrames(41, 0.1));   // four seconds with ten pictures each
  const slow = await look();
  if (quality === 'auto') await page.evaluate(() => { changeSetting('gfxQuality', 'high'); stepFrames(41, 0.1); });
  const chosen = quality === 'auto' && await look();
  await close();
  const tierNow = quality === 'auto' ? 'high' : quality, share = slow.width / flight.width;
  return [
    ...[['hangar', hangar, 'hangar'], ['flight', flight, 'playing'], ['slow flight', slow, 'playing']].map(([name, shot, state]) =>
      [`${quality} ${name}: a real picture (${shot.colors} colours), no GL error`,
        shot.tier === tierNow && shot.state === state && shot.colors >= 12 && !shot.glError]),
    [`${quality}: a slow device draws ${Math.round(share * 100)}% of the width, and so do the effects`,
      share === (quality === 'high' ? 1 : 0.8) && slow.effects === (tierNow === 'high' ? slow.width : 0)],
    ...chosen ? [['choosing High brings every pixel back, however slow the device', chosen.width === flight.width && chosen.effects === chosen.width && !chosen.glError]] : [],
    [`${quality}: no invalid GL calls`, !warnings.length],
  ];
}

const qualities = process.argv[2] ? [process.argv[2]] : ['low', 'medium', 'auto'];
report('render', (await Promise.all(qualities.map(checkQuality))).flat());
