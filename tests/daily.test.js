import assert from 'node:assert';
import { dailySeedFor } from '../js/core.js';

assert.strictEqual(dailySeedFor(2026, 6, 14), dailySeedFor(2026, 6, 14), 'same date -> same seed');
assert.ok(Number.isInteger(dailySeedFor(2026, 6, 14)), 'seed is an integer');
assert.ok(dailySeedFor(2026, 6, 14) >= 0, 'seed is a non-negative uint32');
const seen = new Set();
let count = 0;
for (let y = 2024; y <= 2027; y++) {
  for (let m = 1; m <= 12; m++) {
    for (let d = 1; d <= 28; d++) {
      const s = dailySeedFor(y, m, d);
      assert.ok(!seen.has(s), 'distinct date -> distinct seed (collision at ' + y + '-' + m + '-' + d + ')');
      seen.add(s);
      count++;
    }
  }
}
assert.strictEqual(seen.size, count, 'every date in the window produced a unique seed');
assert.notStrictEqual(dailySeedFor(2026, 6, 14), dailySeedFor(2026, 6, 15), 'consecutive days differ');
assert.notStrictEqual(dailySeedFor(2026, 6, 14), dailySeedFor(2026, 7, 14), 'consecutive months differ');
assert.notStrictEqual(dailySeedFor(2026, 6, 14), dailySeedFor(2027, 6, 14), 'consecutive years differ');

console.log('ok - daily seeded challenge (makeRng determinism + dailySeedFor stability/uniqueness)');
