/* SKYSTRIKE — enemies/patrol.js: the fighter that searches for the player on a stealth mission (ADR-0006). */
import * as THREE from '../../vendor/three.module.min.js';
import { clamp, TWO_PI } from '../core.js';
import { rand } from '../random.js';
import { game, player } from '../state.js';
import { fwdQ, t3, UPV } from '../vec.js';
import { blowStealthCover } from '../missions.js';
import { dogfight, fighterKind, fighterSetup } from './fighter.js';

const CONE_HALF = 0.62;            // rad (~36°), half the angle of its scan cone
const SUSPICION_RISE = 0.9;        // per second with the player in the cone
const SUSPICION_DECAY = 0.4;       // per second out of sight
const SUSPICION_THRESHOLD = 1.0;
const INVESTIGATE_TIMEOUT = 4.0;   // seconds
const INVESTIGATE_SPEED_MUL = 1.5;

/** @returns {KindSpec} */
export function patrolKind() {
  const fighter = fighterKind();
  return {
    ...fighter, marker: 0xffa23a, cone: CONE_HALF,
    trails: e => game.stealthBlown && fighter.trails(e),
    thrust: e => game.stealthBlown ? fighter.thrust(e) : e.investigating ? 0.85 : 0.55,
    setup(e, { side = 1, radius = 800 } = {}) {
      fighterSetup(e);
      e.aggressive = false; e.stealthThreat = true; e.detectR = radius; e.orbitSign = side;
      e.patrolAlt = e.group.position.y; e.patrolSpeed = rand(260, 340);
    },
    update(e, dt) { if (game.stealthBlown) dogfight(e, dt); else search(e, dt); },
  };
}

/* Sweeps a forward vision cone on its orbit and never fires. What the cone sees (e.coneLOS, 0..1) feeds the
   detection meter and raises e.suspicion; past the threshold it hunts e.lastSeen. Seeing the player again there
   blows the cover (go loud), a timeout returns it to its route. */
/** @param {Enemy} e */
function search(e, dt) {
  e.aimingPlayer = false;
  if (e.suspicion == null) e.suspicion = 0;

  const los = coneSight(e);
  e.coneLOS = los;   // missions.js meter reads the max across live patrols
  if (los > 0) {
    e.suspicion = Math.min(2, e.suspicion + SUSPICION_RISE * dt);
    const ls = e.lastSeen || (e.lastSeen = { x: 0, y: 0, z: 0 });
    ls.x = player.group.position.x; ls.y = player.group.position.y; ls.z = player.group.position.z;
  } else {
    e.suspicion = Math.max(0, e.suspicion - SUSPICION_DECAY * dt);
  }

  if (!e.investigating && e.suspicion >= SUSPICION_THRESHOLD && e.lastSeen) {
    e.investigating = true; e.investigateT = INVESTIGATE_TIMEOUT;
  }
  if (e.investigating) {
    if (los > 0.15) { blowStealthCover(); return; }
    e.investigateT -= dt;
    if (e.investigateT <= 0 || e.suspicion <= 0.05) e.investigating = false;
  }

  // investigate: yaw toward the last-seen point at boosted speed; else lazy orbit of the post
  if (e.investigating && e.lastSeen) {
    const tx = e.lastSeen.x - e.group.position.x, tz = e.lastSeen.z - e.group.position.z;
    const desired = Math.atan2(tx, tz);
    const fwd = fwdQ(e.logicQuat, t3); const cur = Math.atan2(fwd.x, fwd.z);
    let dA = desired - cur; while (dA > Math.PI) dA -= TWO_PI; while (dA < -Math.PI) dA += TWO_PI;
    turnLevel(e, clamp(dA, -1.4 * dt, 1.4 * dt));
  } else {
    turnLevel(e, e.orbitSign * 0.16 * dt);
  }
  const spd = e.patrolSpeed * (e.investigating ? INVESTIGATE_SPEED_MUL : 1);
  const fwd = fwdQ(e.logicQuat, t3);
  e.group.position.addScaledVector(fwd, spd * dt);
  const ay = e.patrolAlt - e.group.position.y;
  e.group.position.y += clamp(ay, -120, 120) * dt;
}
const _turn = new THREE.Quaternion();
/** @param {Enemy} e */
function turnLevel(e, angle) {
  _turn.setFromAxisAngle(UPV, angle);
  e.group.quaternion.premultiply(_turn); e.logicQuat.premultiply(_turn);
}
/* How well it sees the player, 0..1: planar angle from its heading within the cone and range, centred × close. */
/** @param {Enemy} e */
function coneSight(e) {
  const dx = player.group.position.x - e.group.position.x;
  const dz = player.group.position.z - e.group.position.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 1 || dist > e.detectR) return 0;
  const fwd = fwdQ(e.logicQuat, t3);
  const fl = Math.hypot(fwd.x, fwd.z); if (fl < 1e-4) return 0;
  const ang = Math.acos(clamp((fwd.x * dx + fwd.z * dz) / (fl * dist), -1, 1));
  if (ang > CONE_HALF) return 0;
  const centred = 1 - ang / CONE_HALF;
  const close = 1 - dist / e.detectR;
  return clamp(centred * (0.4 + 0.6 * close), 0, 1);
}
