'use strict';
const assert = require('assert');
const { decayShake } = require('../js/core.js');

let shake = 1;
for (let i = 0; i < 600; i++) {
  const next = decayShake(shake, 1 / 60);
  assert.ok(next <= shake && next >= 0, 'shake only falls and never goes negative');
  shake = next;
}
assert.strictEqual(shake, 0, 'shake settles at exactly 0');
assert.strictEqual(decayShake(0, 100), 0, 'no shake stays at 0 after a long frame');
assert.strictEqual(decayShake(-1, 0.1), 0, 'negative input clamps to 0');
assert.ok(Math.abs(decayShake(1, 0.1) - 0.4) < 1e-10, 'full shake falls to 0.4 in 0.1 s');

console.log('ok - camera shake decay');
