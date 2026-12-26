// The first flight: each lesson waits for what it teaches, there is always a drone to shoot at, and nobody gets stuck or hurt.
import assert from 'node:assert/strict';
import { awacsAction, cycleLock, fireMissile } from '../js/combat.js';
import { listen, listener } from '../js/cues.js';
import { clearSky, startFight, STEP, stepFlight } from '../js/fight.js';
import { goToLesson, lessonRun, LESSONS } from '../js/lessons.js';
import { enemies, game, pilot, player, run, weather, wingmen } from '../js/state.js';
import { fwdOf, UPV } from '../js/vec.js';

let heard = [];
listen(listener({
  lesson() { heard.push(lessonRun.step); },
  lessonsOver() { heard.push('over'); clearSky(); },
}));
const HANDS_OFF = { pitch: 0, roll: 0, yaw: 0, stick: { pitch: 0, roll: 0 }, accelerate: false, brake: false, fire: false, barrelRoll: false };
const drones = () => enemies.filter(e => e.alive);
const now = () => LESSONS[lessonRun?.step]?.id;
const climb = () => fwdOf(player.group).y;

/* What a hand on each device does in each lesson. */
const HANDS = {
  touch: {
    pointing: true,
    steer: () => { pilot.stick.pitch = lessonRun.steered < 1 ? -0.5 : Math.sign(climb()) * 0.5; },
    throttle: () => { pilot.accelerate = true; },
  },
  keys: {
    pointing: false,
    steer: () => { pilot.pitch = lessonRun.steered < 1 ? 0.5 : -Math.sign(climb()); },
    throttle: () => { pilot.accelerate = true; },
  },
};
const COMMON = {
  gun: () => { pilot.fire = true; },
  lock: () => { if (!player.lockTarget && drones().length) cycleLock(); },
  missile: () => { if (!lessonRun.fired) { lessonRun.fired = true; fireMissile(); } },
  roll: () => { if (!game.barrelRollAnim) pilot.barrelRoll = true; },
};
function step(act) {
  Object.assign(pilot, HANDS_OFF, { stick: { pitch: 0, roll: 0 } });
  act?.();
  stepFlight();
}
/* Flies until `until` holds. Returns the seconds it took, or fails. */
function fly(act, until, atMost, what) {
  for (let i = 0; i <= atMost / STEP; i++) { if (until()) return i * STEP; step(act); }
  assert.fail(`${what}: not after ${atMost} s, lesson ${now()}`);
}
const never = () => false;
function idle(seconds) { for (let i = 0; i < seconds / STEP; i++) step(); }
function begin(device) {
  heard = [];
  startFight(0, 'lessons', 1);
  pilot.pointing = HANDS[device].pointing;
  goToLesson(0);
  return { ...COMMON, ...HANDS[device] };
}

/* The title waits as long as it has to. */
startFight(0, 'lessons', 1);
pilot.pointing = true;
const wait = [];
for (let i = 0; i < 300 / STEP; i++) {
  step(() => { pilot.stick.roll = 0.3; });
  if (i % 600 === 0) wait.push(player.group.position.length());
}
assert.ok(Math.max(...wait) < 9000 && player.hp === player.maxHp && !enemies.length && heard.length === 0, 'five minutes at the title: near the middle, unhurt, alone');

for (const device of Object.keys(HANDS)) {
  const hands = begin(device);
  for (const [i, { id, drone }] of LESSONS.entries()) {
    assert.equal(now(), id);
    idle(0.1);
    const [target] = drones();
    idle(6);
    assert.equal(drones()[0], target, `${device}: rounds still in the air must not hit the drone of ${id}`);
    assert.equal(now(), id, `${device}: ${id} waits for the pilot`);
    assert.equal(drones().length, drone ? 1 : 0, `${device}: drones in ${id}`);
    const took = fly(hands[id], () => lessonRun.step > i, 20, `${device}: ${id}`);
    assert.ok(took < 12, `${device}: ${id} took ${took} s`);
  }
  assert.ok(!drones().length && weather.type === 'clear' && !wingmen.length && game.wave <= 1);
  assert.deepEqual([player.hp, run.kills], [player.maxHp, 0], 'nothing hurts and nothing counts');
  assert.equal(awacsAction('strike'), false);
  fly(null, () => !lessonRun, 6, 'the end');
  assert.deepEqual(heard, [0, 1, 2, 3, 4, 5, 6, 'over'], device + ': every lesson once, then the end');
}

/* From here on: what else a newcomer may do. */
let hands = begin('touch');
const to = id => fly(() => now() !== id && hands[now()](), () => now() === id && (!LESSONS[lessonRun.step].drone || drones().length), 60, 'on the way to ' + id);

to('gun');
for (let turn = 0; turn < 4; turn++) {
  player.group.quaternion.setFromAxisAngle(UPV, turn * 2);
  idle(2.5);
  const [drone] = drones(), way = drone.group.position.clone().sub(player.group.position);
  assert.ok(way.length() < 1500 && way.normalize().dot(fwdOf(player.group)) > 0.9, 'look away, and the next drone is ahead again');
  assert.equal(drones().length, 1);
}
player.bullets = 0;
to('lock');
assert.ok(player.bullets > 0, 'the gun never runs dry');

to('missile');
player.group.quaternion.setFromAxisAngle(UPV, 2);
fly(null, () => now() === 'lock', 5, 'a lost lock');
to('missile');
fly(() => { pilot.fire = true; }, () => now() === 'lock', 30, 'a drone shot down with the gun instead');
to('missile');
for (let i = 0; i < 40; i++) { fireMissile(); step(); if (now() !== 'missile') break; }
to('roll');
assert.ok(player.missiles > 0, 'and there is always a missile');

/* Straight ahead for five minutes, past one drone after the other. */
hands = begin('touch');
to('gun');
let alone = 0;
for (let i = 0; i < 300 / STEP; i++) { step(() => { pilot.accelerate = true; }); if (!drones().length) alone += STEP; }
assert.ok(now() === 'gun' && player.hp === player.maxHp && alone < 30, `still in the gun lesson, unhurt, ${alone} s without a drone`);
clearSky();
assert.equal(lessonRun, null);
console.log('ok - the first flight: six lessons by touch and by keys, a drone always ahead, no way to get stuck or hurt');
