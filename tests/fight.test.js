// The fight by its rules alone, without a browser: the jet does what `pilot` asks for, and a seed always gives the same fight.
import assert from 'node:assert/strict';
import { damagePlayer, nearestEnemyInFront } from '../js/combat.js';
import { terrainH } from '../js/core.js';
import { listen, listener } from '../js/cues.js';
import { startFight, STEP, stepFlight } from '../js/fight.js';
import { settings } from '../js/prefs.js';
import { game, enemies, missiles, pilot, player, run, wingmen } from '../js/state.js';
import { dirToQuat, fwdOf, UPV } from '../js/vec.js';

const said = [];
listen(listener({ gameOver() { said.push('gameOver'); }, openShop() { said.push('openShop'); } }));
const AT_REST = { pitch: 0, roll: 0, yaw: 0, stick: { pitch: 0, roll: 0 }, pointing: false, accelerate: false, brake: false, fire: false, barrelRoll: false };
const steps = seconds => Math.round(seconds / STEP);
/* A new jet, flown for some seconds with these hands on the controls. */
function fly(asks, seconds = 0.5) {
  startFight(0, 'endless', 1);
  Object.assign(pilot, AT_REST, asks);
  for (let i = 0; i < steps(seconds); i++) stepFlight();
  return fwdOf(player.group);   // the nose: it starts along -z, so +x is right
}

/* ---------------- the hands ---------------- */

const DEVICES = {
  keys: (up, right) => ({ pitch: up, yaw: -right }),
  'keys in mouse flight': (up, right) => ({ pitch: up, yaw: -right, pointing: true }),
  'touch, mouse or tilt': (up, right) => ({ stick: { pitch: -up, roll: right }, pointing: true }),
};
settings.aimAssist = false;
for (const [device, ask] of Object.entries(DEVICES)) {
  assert.ok(fly(ask(1, 0)).y > 0.2, device + ': up climbs');
  assert.ok(!player.highG);
  assert.ok(fly(ask(-1, 0)).y < -0.2, device + ': down dives');
  assert.ok(fly(ask(0, 1)).x > 0.05 && fly(ask(0, -1)).x < -0.05, device + ': right is right and left is left');
  fly({ ...ask(1, 0), brake: true });
  assert.ok(player.highG, device + ': brake and pull up is a high-G turn');
  fly({ ...ask(-1, 0), brake: true });
  assert.ok(!player.highG, device + ': brake and push down is not');
}
fly({ accelerate: true }, 3);
const fast = player.speed;
fly({ brake: true }, 3);
assert.ok(fast > player.speed * 1.5 && player.throttle === 0, 'throttle and brake change the speed');

// A barrel roll ends exactly as it began, and nothing can hurt the jet until then.
fly({ pitch: 0.4 });
const before = player.group.quaternion.clone();
Object.assign(pilot, AT_REST, { barrelRoll: true });
let rolling = 0;
do { stepFlight(); rolling++; assert.ok(!game.barrelRollAnim || game.barrelRollAnim <= 0 || player.invuln > 0, 'safe while rolling'); } while (player.barrelRoll);
assert.ok(Math.abs(rolling * STEP - 0.65) < 0.05 && player.group.quaternion.angleTo(before) < 1e-6, 'a full turn in 0.65 s, back to the same attitude');
assert.ok(!pilot.barrelRoll && game.barrelRollCooldown > 5, 'asked for once, flown once');

fly({ fire: true }, 2);
assert.ok(run.shots > 20 && player.gunHeat > 0.1, 'the trigger fires and heats the gun');
fly({ pitch: -1 }, 20);
assert.ok(player.group.position.y >= terrainH(player.group.position.x, player.group.position.z) + 21.9, 'a dive ends above the ground');

// Hands off at full throttle, in an empty sky: the edge of the map turns the jet around.
for (const heading of [0, 1, 2.4, 4]) {
  startFight(0, 'lessons', 1);
  const at = player.group.position, was = at.clone();
  player.group.quaternion.setFromAxisAngle(UPV, heading);
  Object.assign(pilot, AT_REST, { accelerate: true });
  for (let time = 0; time < 120; time += 5) {
    was.copy(at);
    for (let i = 0; i < steps(5); i++) stepFlight();
    assert.ok(at.distanceTo(was) > 600, `heading ${heading}, after ${time} s: moved only ${at.distanceTo(was)} m in 5 s`);
    assert.ok(Math.max(Math.abs(at.x), Math.abs(at.z)) <= 12000);
  }
}

/* ---------------- the fight ---------------- */

/* Flies the seed for a minute, turning toward the nearest enemy and shooting. One line per second. */
function duel(seed) {
  startFight(1, 'daily', seed);
  Object.assign(pilot, AT_REST, { fire: true });
  const log = [];
  for (let i = 1; i <= steps(60); i++) {
    player.hp = player.maxHp;
    const near = nearestEnemyInFront(-1);
    if (near && i % 30 === 0) dirToQuat(near.group.position.clone().sub(player.group.position).normalize(), player.group.quaternion);
    stepFlight();
    if (i % 60 === 0) log.push([player, ...enemies, ...wingmen].map(o => [...o.group.position.toArray(), o.hp].join()).join(' ') + missiles.length);
  }
  return { log, wave: game.wave, kills: run.kills, hits: run.hits };
}
const first = duel(5);
assert.ok(first.wave >= 2 && first.kills >= 3 && first.hits > 20, `a real fight: wave ${first.wave}, ${first.kills} kills, ${first.hits} hits`);
duel(6);
assert.deepEqual(duel(5).log, first.log, 'the same seed gives the same fight');
assert.notDeepEqual(duel(6).log, first.log, 'another seed another one');

said.length = 0;
startFight(0, 'endless', 1);
player.invuln = 0;
damagePlayer(1e6);
assert.deepEqual(said, ['gameOver'], 'the rules only announce the end');
console.log('ok - steering on every device, barrel roll, gun, ground and a repeatable fight, all without a browser');
