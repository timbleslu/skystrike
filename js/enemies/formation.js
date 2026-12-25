/* SKYSTRIKE — enemies/formation.js: fighters that arrive in formation and hold it until the fight starts. */
import * as THREE from '../../vendor/three.module.min.js';
import { clamp, damp, formationBreak, FORMATIONS, formationSlots, lerp } from '../core.js';
import { randInt } from '../random.js';
import { player } from '../state.js';
import { dirToQuat, fwdQ, q1, q2, t1, t2, t3, t4, t5, UPV, ZAX } from '../vec.js';
import { terrainH } from '../engine.js';
import { animEngines } from '../models.js';
import { airPoint, faceAlong, moveEnemy, tickHitFlash, updateMarker } from './common.js';
import { createEnemy } from './index.js';

export function spawnFighterFormation(n, forceType) {
  const types = Object.keys(FORMATIONS);
  const type = (forceType && FORMATIONS[forceType]) ? forceType : types[randInt(0, types.length - 1)];
  const cfg = FORMATIONS[type];
  const slots = formationSlots(type, n, cfg.spacing);
  const leaderPos = airPoint(2600, 4600, -400, 650, 400, 4200);
  // The leader bores in toward the player so the whole formation flies in together. createEnemy runs between the
  // placements and may use the shared scratch vectors, so heading and right are vectors of their own.
  const heading = new THREE.Vector3().copy(player.group.position).sub(leaderPos); heading.y *= 0.3;
  if (heading.lengthSq() < 1e-6) heading.set(0, 0, -1); else heading.normalize();
  const right = new THREE.Vector3().copy(heading).cross(UPV);
  if (right.lengthSq() < 1e-6) right.set(1, 0, 0); else right.normalize();
  const leader = createEnemy('fighter', leaderPos);
  faceAlong(leader, heading);
  for (let i = 1; i < slots.length; i++) {
    const off = slots[i];   // world slot = leaderPos + right*off.x - heading*off.z (off.z = behind the leader)
    const fx = leaderPos.x + right.x * off.x - heading.x * off.z;
    const fz = leaderPos.z + right.z * off.x - heading.z * off.z;
    const fy = clamp(leaderPos.y + right.y * off.x - heading.y * off.z, terrainH(fx, fz) + 400, 4200);
    const fol = createEnemy('fighter', new THREE.Vector3(fx, fy, fz));
    faceAlong(fol, heading);
    fol.formation = { type, leaderRef: leader, slot: i, offset: off };
  }
  return leader;
}

const FORMATION_LEAD = 320;
/* A follower (leaders have no e.formation) holds a leader-relative slot until formationBreak, then fights on its
   own for good. Returns true while holding, with its marker and hit flash already done. */
/** @param {Enemy} e */
export function holdFormation(e, dt) {
  const f = e.formation;
  if (!f) return false;
  const leader = f.leaderRef;
  const leaderAlive = !!(leader && leader.alive && leader.group);
  const distToPlayer = e.group.position.distanceTo(player.group.position);
  if (formationBreak(distToPlayer, leaderAlive, FORMATIONS[f.type])) {
    e.formation = null;
    return false;
  }
  // slot = leaderPos + right*offset.x - forward*offset.z (offset.z is "behind" the leader)
  const lf = fwdQ(leader.logicQuat, t3);
  const right = t5.copy(lf).cross(UPV);
  if (right.lengthSq() < 1e-6) right.set(1, 0, 0); else right.normalize();
  const off = f.offset;
  const slot = t4.copy(leader.group.position).addScaledVector(right, off.x).addScaledVector(lf, -off.z);
  const toSlot = t1.copy(slot).sub(e.group.position);
  const behind = toSlot.dot(lf);
  // Aim ahead of the slot along the leader's heading: aiming AT it made a follower that overtook its slot turn around.
  const desired = toSlot.addScaledVector(lf, FORMATION_LEAD).normalize();
  dirToQuat(desired, q1);
  e.logicQuat.rotateTowards(q1, e.turnRate * 1.5 * dt);     // a touch more agile to hold station
  const nf = fwdQ(e.logicQuat, t2);
  e.bank = damp(e.bank, 0, 4, dt);                          // wings level
  q2.setFromAxisAngle(ZAX, e.bank);
  e.group.quaternion.copy(e.logicQuat).multiply(q2);
  const cruise = leader.speed || 200;
  const tgt = clamp(cruise + behind * 0.9, 140, 420);       // close the gap, brake when ahead of the slot
  e.speed = lerp(e.speed, tgt, dt * 3);
  moveEnemy(e, nf, dt);
  tickHitFlash(e, dt, 0.14);
  animEngines(e.group, 0.7);
  updateMarker(e);
  e.aimingPlayer = false;
  return true;
}
