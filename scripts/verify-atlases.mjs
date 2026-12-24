// Verify both sides of atlas sharing. A skipped model also makes fewer requests.
import { launchGame, bootToHangar } from './lib/boot.mjs';
import assert from 'node:assert/strict';

const { page, port, close } = await launchGame({ directory: process.argv[2] });
const requests = [], errors = [];
page.on('pageerror', err => errors.push(err.message));
page.on('request', req => {
  if (/models\/(units|veg)\/.*\.webp$/.test(req.url())) requests.push(req.url());
});
try {
  await bootToHangar(page, { port });
  await page.waitForFunction(() => PROPS.veg && UNIT_NAMES.every(name => UNIT_MODELS[name]));
  const stats = await page.evaluate(() => {
    const units = new Set(), plants = new Set();
    for (const name of UNIT_NAMES) UNIT_MODELS[name].traverse(o => {
      if (o.isMesh) units.add(o.material.map);
    });
    for (const { mat } of Object.values(PROPS.veg)) plants.add(mat.map);
    return {
      plants: Object.keys(PROPS.veg).length, unitMaps: units.size, plantMaps: plants.size,
      loaded: [...units, ...plants].every(map => map?.image?.width > 0)
    };
  });
  assert.deepEqual(errors, []);
  assert.deepEqual(stats, { plants: 6, unitMaps: 1, plantMaps: 1, loaded: true });
  assert.equal(requests.length, 7);
  assert.equal(new Set(requests).size, requests.length);
  console.log('Shared textures decoded and fetched once', stats);
} finally { await close(); }
