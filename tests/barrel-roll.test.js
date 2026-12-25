'use strict';
const assert = require('assert');
const { rollDetect, rollCooldownGate } = require('../js/core.js');

const BARREL_ROLL_THRESHOLD = 0.35;

assert.strictEqual(rollDetect(0.30, 0.00, BARREL_ROLL_THRESHOLD), true,  'gap 0.30s <= 0.35s threshold => detect');
assert.strictEqual(rollDetect(0.35, 0.00, BARREL_ROLL_THRESHOLD), true,  'gap exactly at threshold => detect');
assert.strictEqual(rollDetect(0.36, 0.00, BARREL_ROLL_THRESHOLD), false, 'gap 0.36s > 0.35s => no detect');
assert.strictEqual(rollDetect(1.00, 0.00, BARREL_ROLL_THRESHOLD), false, 'gap 1.0s >> threshold => no detect');
assert.strictEqual(rollDetect(0.00, 0.00, BARREL_ROLL_THRESHOLD), false, 'same timestamp (gap=0) => no detect');
assert.strictEqual(rollDetect(0.10, 0.05, BARREL_ROLL_THRESHOLD), true,  'gap 0.05s <= 0.35s => detect');

assert.strictEqual(rollCooldownGate(0),   true,  'cooldown exactly 0 => allowed');
assert.strictEqual(rollCooldownGate(-1),  true,  'cooldown negative (past) => allowed');
assert.strictEqual(rollCooldownGate(0.1), false, 'cooldown 0.1s remaining => blocked');
assert.strictEqual(rollCooldownGate(6),   false, 'cooldown at full 6s => blocked');

console.log('ok - barrel roll double-tap window and cooldown');
