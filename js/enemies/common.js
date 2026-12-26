/* SKYSTRIKE — enemies/common.js: what several enemies share: where they appear, how they fly, their weapons. */
import * as THREE from '../../vendor/three.module.min.js';
import { clamp, clearLockIf, damp, EVADE, evadeDecision, floorH, lerp, levelGround, terrainH, TWO_PI } from '../core.js';
import { dice, makeRng, rand, randInt } from '../random.js';
import { decoys, flares, missiles, player, run } from '../state.js';
import { dirToQuat, fwdQ, placeAt, q1, q2, t1, t2, t4, t5, tLead, ZAX } from '../vec.js';
import { sound } from '../cues.js';
import { inCloud } from '../weather.js';
import { interceptPoint, spawnBullet, spawnMissile } from '../combat.js';

/* ---------------- describing one ---------------- */

/** A number, or one drawn from a [low, high] pair. @param {Draw} range */
export function roll(range) { return Array.isArray(range) ? rand(range[0], range[1]) : range; }

/* A jet's colours: hull, hull light and its strength, engine glow (its light in the sky too) and engine flame. */
export function livery(body, emissive, intensity, glow, flame = glow) {
  return { paint: { body, emissive, intensity, glow, flame }, marker: glow };
}

const CALLSIGNS = ['BANDIT', 'BOGEY', 'TANGO', 'VENOM', 'GHOST', 'REAPER', 'TALON', 'VIPER', 'RAVEN', 'SPECTRE'];
export function genCallsign(name = CALLSIGNS[randInt(0, CALLSIGNS.length - 1)]) { return name + '-' + randInt(1, 99).toString().padStart(2, '0'); }

/* ---------------- where it appears ---------------- */

/* A point on a ring round the player, at the player's height give or take, at least minAGL above the ground. */
export function airPoint(rMin, rMax, dyMin, dyMax, minAGL, maxY) {
  const ang = rand(0, TWO_PI), r = rand(rMin, rMax), p = player.group.position;
  const x = p.x + Math.cos(ang) * r, z = p.z + Math.sin(ang) * r;
  return new THREE.Vector3(x, clamp(p.y + rand(dyMin, dyMax), terrainH(x, z) + minAGL, maxY), z);
}
/* The number of tries to find a place must not shift what is rolled after it, so they have dice of their own. */
export const placeDice = () => makeRng(randInt(0, 0x7fffffff));
export const launcherSite = (x, z) => levelGround(x, z, 14);
/* A place that fits, rMin to rMax from (x, z). Where there is none, the ring widens until there is. */
export function placeNear(x, z, rMin, rMax, fits = launcherSite, roll = placeDice()) {
  for (let far = rMax; far < 30000; far += 250) for (let i = 0; i < 24; i++) {
    const ang = roll() * TWO_PI, r = lerp(rMin, far, roll()), at = { x: x + Math.cos(ang) * r, z: z + Math.sin(ang) * r };
    if (fits(at.x, at.z)) return at;
  }
  return { x, z };
}
/* Where a raid comes from: 3.4 to 4.4 km from the unit it is after. */
/** @param {Ally | null} target */
export function raidPoint(target) {
  const c = target ? target.group.position : player.group.position;
  const ang = rand(0, TWO_PI), r = rand(3400, 4400);
  const x = c.x + Math.cos(ang) * r, z = c.z + Math.sin(ang) * r;
  const gy = floorH(x, z);
  return new THREE.Vector3(x, clamp(Math.max(c.y, gy) + rand(500, 1000), gy + 500, 4200), z);
}
/** @param {Enemy} e */
export function faceAlong(e, dir) { dirToQuat(dir, e.logicQuat); e.group.quaternion.copy(e.logicQuat); }

/* Takes it out of the game without a kill. */
/** @param {Enemy} e */
export function removeEnemy(e) { e.alive = false; clearLocks(e); }

/* ---------------- flying ---------------- */

/* All air contacts integrate velocity in world space. Callers choose the heading and bank. */
/** @param {Enemy} e */
export function moveEnemy(e, heading, dt) {
  e.vel.copy(heading).multiplyScalar(e.speed);
  e.group.position.addScaledVector(e.vel, dt);
  e.isInCloud = inCloud(e.group.position);
}

/* One turn-limited step of a jet that banks into its turn. The heading it returns lives in t4. */
/** @param {Enemy} e */
export function flyFighter(e, desired, fwd, turnMul, dt) {
  dirToQuat(desired, q1);
  e.logicQuat.rotateTowards(q1, e.turnRate * turnMul * dt * (e.stun > 0 ? 0.35 : 1));
  const nf = fwdQ(e.logicQuat, t4);
  const cross = t5.copy(fwd).cross(nf);
  e.bank = damp(e.bank, clamp(-cross.y * 6, -1, 1), 6, dt);
  q2.setFromAxisAngle(ZAX, e.bank);
  e.group.quaternion.copy(e.logicQuat).multiply(q2);
  moveEnemy(e, nf, dt);
  return nf;
}

/* ---------------- locks and missiles against it ---------------- */

/* On its death or departure: the pure clearLockIf decides the player's new lock (lockTarget = candidate,
   lockedTarget = promoted lock). */
/** @param {Enemy} e */
export function clearLocks(e) {
  const next = clearLockIf({ target: player.lockedTarget, candidate: player.lockTarget, progress: player.lockProgress }, e);
  player.lockedTarget = next.target;
  player.lockTarget = next.candidate;
  player.lockProgress = next.progress;
}
/* One scan serves tactical steering, elite countermeasures and evasion. */
/** @param {Enemy} e */
export function nearestMissileSq(e) {
  let nearest = Infinity;
  for (const m of missiles) {
    if (!m.enemy && m.target === e) nearest = Math.min(nearest, m.mesh.position.distanceToSquared(e.group.position));
  }
  return nearest;
}
/* Stunned, or close to the player's EMP burst: it cannot aim. */
/** @param {Enemy} e */
export function isScrambled(e) { return e.stun > 0 || (player.empBurst > 0 && e.group.position.distanceToSquared(player.group.position) < 1960000); }

const _evadeState = { lastEvade: undefined, flares: 0 }, _evadeThreat = { lockProgress: 0, missileDist: Infinity };
/* Reaction to being locked or shot at: the pure evadeDecision picks a break-turn (via _jinkT, so no turnRate
   write fights the boss-phase ramp) or a flare from the finite e.flares pool. */
/** @param {Enemy} e */
export function applyEvade(e, dt, missileSq = nearestMissileSq(e)) {
  if (e._evadeBreakT > 0) e._evadeBreakT -= dt;
  const lockProgress = (player.lockedTarget === e) ? 1 : (player.lockTarget === e ? (player.lockProgress || 0) : 0);
  _evadeState.lastEvade = e._evadeLast; _evadeState.flares = e.flares;
  _evadeThreat.lockProgress = lockProgress; _evadeThreat.missileDist = Math.sqrt(missileSq);
  const res = evadeDecision(_evadeState, _evadeThreat, run.time);
  e._evadeLast = res.state.lastEvade;
  e.flares = res.state.flares;
  if (res.action === 'break') {
    e._evadeBreakT = EVADE.breakDur;
    e.orbitSign = -e.orbitSign;
    e._jinkT = Math.max(e._jinkT || 0, EVADE.breakDur);
  } else if (res.action === 'flare') {
    spawnEnemyFlares(e, 3, 60);
  }
}

/* ---------------- weapons ---------------- */

export function activeEnemyMissiles() { let n = 0; for (let i = 0; i < missiles.length; i++) if (missiles[i].enemy) n++; return n; }

/* One round, led onto a wingman (`at`), one of the player's decoys, or the player. */
/** @param {Enemy} e @param {Wingman | null} at */
export function enemyFireGun(e, at = null) {
  if (e.bulletAmmo <= 0) return;
  e.bulletAmmo--;
  let aimPos;
  if (at && at.alive) { aimPos = interceptPoint(e.group.position, at.group.position, at.vel, 1100, tLead) || at.group.position; }
  else if (decoys.length && dice() < 0.6) { aimPos = decoys[randInt(0, decoys.length - 1)].mesh.position; }
  else { aimPos = interceptPoint(e.group.position, player.group.position, player.vel, 1100, tLead) || player.group.position; }
  const dir = t1.copy(aimPos).sub(e.group.position).normalize();
  dir.x += rand(-0.03, 0.03); dir.y += rand(-0.03, 0.03); dir.normalize();
  spawnBullet(true, e.kind.roundDmg * (at && e.headhunter ? 1.5 : 1), 2.2, e.group.position, fwdQ(e.logicQuat, t2), 12, dir, 1150);
  sound.enemyGun(e.group.position);
}
/** @param {Enemy} e */
export function enemyFireMissile(e, dir = fwdQ(e.logicQuat, t1), from = e.group.position) {
  if (e.missileAmmo <= 0) return;
  e.missileAmmo--;
  spawnMissile(from, dir, null, true, 1);
  sound.missile(false, e.group.position);
}
/** @param {Enemy} e */
export function enemyFlares(e) {
  if (e.flareAmmo <= 0) return;
  const n = Math.min(2, e.flareAmmo); e.flareAmmo -= n;
  spawnEnemyFlares(e, n, 50);
}
/** @param {Enemy} e */
export function spawnEnemyFlares(e, n, spread) {
  sound.flare(e.group.position);
  for (let i = 0; i < n; i++) {
    flares.push({ mesh: placeAt(e.group.position), vel: new THREE.Vector3(rand(-spread, spread), rand(-30, -90), rand(-spread, spread)), life: 3, owner: 'enemy' });
  }
}
