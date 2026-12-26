/* SKYSTRIKE — lessons.js: the first flight. Six lessons, each over once the pilot has done it, against a drone that does not shoot.
   What the pilot sees and reads is in tutorial.js. */
import * as THREE from '../vendor/three.module.min.js';
import { clamp, floorH } from './core.js';
import { enemies, game, missiles, pilot, player } from './state.js';
import { fwdOf, UPV } from './vec.js';
import { cue } from './cues.js';
import { removeEnemy } from './enemies/common.js';
import { createEnemy } from './enemies/index.js';
import { rangeTargetKind } from './range.js';

/** The first flight, or null in every other mode. `step` is the lesson now, an index into LESSONS: -1 before the first, LESSONS.length
    after the last. Then what the pilot has done in this lesson. `wait`: seconds until the next drone or, after the last lesson, the hangar.
    @type {{ step: number, steered: number, rolled: boolean, downedBy: string | null, wait: number } | null} */
export let lessonRun = null;

const DRONE_WAIT = 1, REST = 4;
const LEVEL = 0.35;                        // up to this much climb counts as level flight (sine of 20 degrees)
const EDGE = 6000, TURN_BACK = 0.12;       // this far from the middle of the map a drone turns back, in radians per second
const nose = new THREE.Vector3(), way = new THREE.Vector3();

const steering = () => pilot.pitch || pilot.roll || pilot.yaw || Math.hypot(pilot.stick.pitch, pilot.stick.roll) > 0.25;
/* `drone`: the lesson needs one, this many metres ahead. `aside`: so many radians off the nose, clear of rounds still in the air and
   of the smoke of the last one. */
/** @type {{ id: string, drone?: number, aside?: number, done: () => unknown }[]} */
export const LESSONS = [
  { id: 'steer', done: () => lessonRun.steered > 1 && Math.abs(fwdOf(player.group, nose).y) < LEVEL },   // level, so the drones appear ahead
  { id: 'throttle', done: () => player.afterburning },
  { id: 'gun', drone: 700, done: () => !!lessonRun.downedBy },
  { id: 'lock', drone: 1800, aside: 0.2, done: () => !!player.lockedTarget },
  { id: 'missile', drone: 1800, aside: 0.2, done: () => lessonRun.downedBy === 'missile' },
  { id: 'roll', done: () => lessonRun.rolled && game.barrelRollAnim <= 0 },
];

/* Ready to go: the pilot looks at the title. */
export function beginLessons() { lessonRun = freshLesson(-1); }
export function endLessons() { lessonRun = null; }
export function goToLesson(step) {
  lessonRun = freshLesson(step);
  cue.lesson();
}
const freshLesson = step => ({ step, steered: 0, rolled: false, downedBy: null, wait: step < LESSONS.length ? 0 : REST });

export function tickLessons(dt) {
  const r = lessonRun, lesson = LESSONS[r.step];
  if (r.step < 0) return;
  if (!lesson) {
    r.wait -= dt;
    if (r.wait <= 0) cue.lessonsOver();
    return;
  }
  player.bullets ||= player.maxBullets;          // nobody is left without the weapon the lesson asks for
  player.missiles ||= player.maxMissiles;
  if (steering()) r.steered += dt;
  if (game.barrelRollAnim > 0) r.rolled = true;
  if (lesson.done()) return goToLesson(r.step + 1);
  if (lesson.id === 'missile' && !player.lockedTarget && !missiles.length) return goToLesson(r.step - 1);   // lost the lock: lock again
  if (lesson.drone) keepDrone(lesson, dt);
}

/** There is always a drone ahead. One that was shot down, passed or lost from view is replaced.
 * @param {{ drone?: number, aside?: number }} lesson */
function keepDrone({ drone: ahead, aside = 0 }, dt) {
  const r = lessonRun, drone = enemies.find(e => e.alive), from = player.group.position;
  fwdOf(player.group, nose);
  if (drone) {
    way.copy(drone.group.position).sub(from);
    const gap = way.length();
    if (gap < 4000 && nose.dot(way) > 0.7 * gap) { r.wait = DRONE_WAIT; return; }
  }
  r.wait -= dt;
  if (r.wait > 0) return;
  if (drone) removeEnemy(drone);
  nose.y = clamp(nose.y, -LEVEL, LEVEL);
  nose.applyAxisAngle(UPV, aside);
  const at = from.clone().addScaledVector(nose.normalize(), ahead);
  at.y = Math.min(at.y, 4900);
  createEnemy('trainingDrone', at, nose.clone());
}

/* A target of the training range that flies ahead of the pilot. */
/** @returns {KindSpec} */
export function trainingDroneKind() {
  return {
    ...rangeTargetKind(),
    setup(e, heading) { e.escapeDir = heading; leadOn(e, 0); },
    update: leadOn,
    scoreKill(e) { lessonRun.downedBy = e._lastPlayerWp || 'other'; removeEnemy(e); },
  };
}
/* A little slower than the pilot, so it comes closer, but never ends up behind. */
/** @param {Enemy} e */
function leadOn(e, dt) {
  const { position } = e.group, heading = e.escapeDir;
  if (Math.hypot(position.x, position.z) > EDGE) {
    const side = Math.sign(heading.x * position.z - heading.z * position.x) || 1;
    heading.applyAxisAngle(UPV, side * TURN_BACK * dt);
  }
  const gap = position.distanceTo(player.group.position);
  e.vel.copy(heading).multiplyScalar(Math.max(120, player.speed * (gap > 500 ? 0.88 : 1)));
  position.addScaledVector(e.vel, dt);
  position.y = Math.max(position.y, floorH(position.x, position.z) + 200);
}
