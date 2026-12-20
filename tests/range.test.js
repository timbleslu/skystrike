const assert = require('node:assert/strict');
const { RANGE_PASS_SECONDS, RANGE_PASSES, RANGE_SECONDS, rangeStage, rangeScore } = require('../js/core');
assert.equal(RANGE_SECONDS, 60);
assert.equal(RANGE_PASS_SECONDS * RANGE_PASSES, RANGE_SECONDS);
assert.deepEqual(Array.from({ length: RANGE_PASSES }, (_, i) => rangeStage(i + 1)),
  [1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3]);
assert.equal(rangeScore(0, 0), 0);
assert.equal(rangeScore(3, 0), 300);
assert.equal(rangeScore(3, 1), 400);
assert.equal(rangeScore(36, 12), 4800);
console.log('ok - range duration, stages, sweep bonuses and perfect score');
