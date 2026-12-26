// Cold browser load of the packaged game (npm run build:www first): the code must arrive in half its size.
// Resource Timing reports encoded response bodies without HTTP headers.
// Optional argument: a clean prior checkout served with its original identity encoding.
import { launchGame } from './lib/boot.mjs';
import assert from 'node:assert/strict';

async function measure(directory, compress) {
  const { page, boot, close } = await launchGame({ draw: true, live: true, directory, compress });
  const errors = [], encodings = new Set();
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', r => {
    if (!r.ok()) errors.push(r.url());
    if (/\.(js|css)$/.test(r.url())) encodings.add(r.headers()['content-encoding'] || 'identity');
  });
  try {
    await boot();
    await page.waitForLoadState('networkidle');
    const stats = await page.evaluate(() => {
      if (game.state !== 'hangar') throw Error('Hangar did not load');
      const entries = [...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')];
      const own = entries.filter(e => e.name.startsWith(location.origin + '/'));
      const code = own.filter(e => e.entryType === 'navigation' || /\.(js|css|wasm)$/.test(e.name));
      const ours = code.filter(e => !e.name.includes('/vendor/'));
      const sum = list => list.reduce((total, e) => total + e.encodedBodySize, 0);
      return { game: sum(ours), code: sum(code), total: sum(own), requests: code.length };
    });
    assert.deepEqual(errors, []);
    assert.ok(stats.game && stats.code > stats.game);
    console.log(directory, [...encodings], stats);
    return stats;
  } finally { await close(); }
}
const before = await measure(process.argv[2] || 'www', false);
const after = await measure('www', true);
for (const key of ['game', 'code']) assert.ok(after[key] <= before[key] / 2, key + ' exceeds 50% budget');
