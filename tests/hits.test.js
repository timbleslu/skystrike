'use strict';
// A round hits or misses the same way at any frame rate, and one-hit effects spare every kind of boss.
const assert = require('assert');
const { isBoss, sweepHit, resolveDamage } = require('../js/core.js');

const SPEED = 1670, target = { x: 0, y: 0, z: -900 }, radius = 22;
// Flies one round straight past the target at `side` units from its centre, `fps` steps a second.
function shot(side, fps, start = 0) {
  const pos = { x: side, y: 0, z: start }, step = { x: 0, y: 0, z: -SPEED / fps };
  for (let i = 0; i < fps; i++) {
    const t = sweepHit(pos, step, target, radius);
    if (t >= 0) return pos.z + step.z * t;
    pos.z += step.z;
  }
  return null;
}
for (const fps of [240, 120, 60, 30, 20, 10]) {
  for (let start = 0; start < 90; start += 7) {
    for (const side of [0, 12, 21.9]) {
      const edge = target.z + Math.sqrt(radius * radius - side * side);
      assert.ok(Math.abs(shot(side, fps, start) - edge) < 1e-6, `${side} from the centre hits its near edge at ${fps} fps`);
    }
    assert.strictEqual(shot(22.1, fps, start), null, `a near miss stays a miss at ${fps} fps`);
  }
}
const still = { x: 0, y: 0, z: 0 }, away = { x: 0, y: 0, z: 30 };
assert.strictEqual(sweepHit({ x: 0, y: 0, z: -880 }, still, target, radius), 0, 'a round already inside hits at once');
assert.strictEqual(sweepHit({ x: 0, y: 0, z: -800 }, still, target, radius), -1, 'a round that does not move cannot arrive');
assert.strictEqual(sweepHit({ x: 0, y: 0, z: -800 }, away, target, radius), -1, 'a round flying away never hits');
assert.strictEqual(sweepHit({ x: 0, y: 0, z: -800 }, { x: 0, y: 0, z: -70 }, target, radius), -1, 'a round that stops short waits for the next step');

const waveBoss = { type: 'boss' }, campaignBoss = { type: 'fighter', campaignBoss: true, finalCap: true };
assert.deepStrictEqual([waveBoss, campaignBoss, { type: 'fighter', elite: true }, { type: 'bomber' }].map(isBoss), [true, true, false, false]);
for (const boss of [waveBoss, campaignBoss]) {
  const r = resolveDamage({ ...boss, hp: 120, maxHp: 1000 }, { amt: 20, execThresh: 0.18 });
  assert.deepStrictEqual([r.executed, r.hp], [false, 100], 'EXECUTIONER leaves bosses alone');
}
console.log('ok - rounds hit alike at any frame rate; bosses survive one-hit effects');
