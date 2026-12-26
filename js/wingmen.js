/* SKYSTRIKE — wingmen.js: wingmen and drones: orders, flying and weapons. */
import * as THREE from '../vendor/three.module.min.js';
import { clamp, damp, lerp, terrainH, WINGMAN_ORDERS, wingmanOrder } from './core.js';
import { rand, randInt } from './random.js';
import { jetNameForShape } from './roster.js';
import { enemies, game, missiles, player, wingmen } from './state.js';
import { dirToQuat, fwdOf, fwdQ, placeAt, q1, q2, rightOf, t1, t2, t3, t4, t5, tA, tLead, UPV, ZAX, ZERO } from './vec.js';
import { cue, sound } from './cues.js';
import { damageEnemy, friendlyFlares, interceptPoint, nearestEnemyInFront, spawnBullet, spawnMissile } from './combat.js';
import { wingmanSpecial } from './specials.js';

const WING_NAMES = ['VIPER', 'GHOST', 'RAZOR', 'TALON', 'JESTER', 'COBRA', 'MAVERICK'];
export function permWingmen() {
  let count = 0;
  for (const w of wingmen) if (!w.cca) count++;
  return count;
}
export function buffFlight(extra) {
  for (const w of wingmen) {
    w.maxHp += extra;
    if (w.alive) w.hp = w.maxHp;
    else w.rtb = Math.min(w.rtb, 1.5);
  }
}
export function firstAliveWingman() { for (let i = 0; i < wingmen.length; i++) if (wingmen[i].alive) return wingmen[i]; return null; }
/* What wingmen and CCA drones have in common, flying the way the player flies. `own` is the rest. */
function newWingman(pos, speed, own) {
  const place = placeAt(pos);
  place.quaternion.copy(player.group.quaternion);
  /** @type {Wingman} */
  const w = {
    group: place, vel: fwdOf(player.group, new THREE.Vector3()).multiplyScalar(player.speed || speed),
    logicQuat: place.quaternion.clone(), bank: 0, _spd: speed, alive: true,
    target: null, retargetCd: 0, rtb: 0, sprintT: 0, priorityCd: 0, flareCd: 0, forced: null, defend: 0,
    side: wingmen.length % 2 === 0 ? 1 : -1, ...own,
  };
  wingmen.push(w);
  return w;
}
/* A drone that fights for 16 seconds. */
export function spawnCCA(pos) {
  if (!player) return null;
  const w = newWingman(pos, 340, {
    name: 'CCA-' + randInt(0, 98), cca: true, shape: 'CCAJET', jetName: 'CCAJET',
    hp: 100, maxHp: 100, fireCd: 0.08, missileCd: rand(1.2, 2.5), expire: 16, flares: 2,
  });
  w.target = nearestEnemyForWingman(w);
  return w;
}
function wingmanSlot(side, out) {
  const r = rightOf(player.group, t3), f = fwdOf(player.group, tA);
  return out.copy(player.group.position).addScaledVector(r, 95 * side).addScaledVector(f, -70).addScaledVector(UPV, 16);
}
export function spawnWingman(shape = 'STD') {
  if (!player) return;
  const w = newWingman(player.group.position, 320, {
    name: WING_NAMES[randInt(0, WING_NAMES.length - 1)], cca: false, shape, jetName: jetNameForShape(shape),
    hp: 130, maxHp: 130, fireCd: rand(0.2, 0.8), missileCd: rand(2, 5), expire: 0, flares: 3, specialCd: rand(25, 40),
  });
  wingmanSlot(w.side, w.group.position);
  cue.banner('banner.onStation', { name: w.name }); sound.radio();
}
/** @param {Wingman} w */
export function damageWingman(w, amt) {
  if (!w.alive) return;
  w.hp -= amt;
  if (w.hp <= 0) {
    w.alive = false; cue.explode(w.group.position, true);
    w.rtb = 13;
    cue.banner('banner.down', { name: w.name }); sound.warn();
  }
}
/** @param {Wingman} w */
function reviveWingman(w) {
  if (!player) return;
  wingmanSlot(w.side, w.group.position).addScaledVector(fwdOf(player.group, t4), -90);
  w.group.quaternion.copy(player.group.quaternion); w.logicQuat.copy(player.group.quaternion);
  w.hp = w.maxHp; w.alive = true; w.target = null; w.retargetCd = 0;
  w.fireCd = rand(0.4, 1); w.missileCd = rand(3, 6); w._spd = player.speed || 320;
  w.vel = fwdOf(player.group, new THREE.Vector3()).multiplyScalar(player.speed || 320);
  w.flares = 3; w.sprintT = 0; w.priorityCd = 0; w.flareCd = 0; w.forced = null; w.defend = 0;
  cue.banner('banner.onStation', { name: w.name }); sound.radio();
}
/** @param {Wingman} w */
function nearestEnemyForWingman(w, cover = false) {
  let best = null, bestScore = Infinity, threat = null, nearestThreat = Infinity;
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i]; if (!e.alive) continue;
    const d2 = w.group.position.distanceToSquared(e.group.position);
    // COVER prioritizes the closest active threat, even outside normal acquisition range.
    if (cover && e.aimingPlayer && d2 < nearestThreat) { threat = e; nearestThreat = d2; }
    if (d2 > 4500 * 4500) continue;
    const s = d2 * e.kind.wingWeight;
    if (s < bestScore) { bestScore = s; best = e; }
  }
  return threat || best;
}
export function wingCommand(kind) {
  if (!firstAliveWingman()) { sound.ui('deny'); cue.banner('banner.wingNone'); return; }
  if (kind === 'focus') {
    const tgt = wingPlayerLock() || nearestEnemyInFront(0.4);
    if (!tgt) { sound.ui('deny'); cue.banner('banner.wingNoTarget'); return; }
    for (let i = 0; i < wingmen.length; i++) { const w = wingmen[i]; if (!w.alive) continue; w.forced = tgt; w.target = tgt; w.defend = 0; w.retargetCd = 1.2; }
    cue.banner('banner.wingFocus'); sound.command('ENGAGE');
  } else {
    for (let i = 0; i < wingmen.length; i++) { const w = wingmen[i]; if (!w.alive) continue; w.forced = null; w.target = null; w.defend = 6; }
    cue.banner('banner.wingRegroup'); sound.command('REGROUP');
  }
}
/** @param {Wingman} w */
function wingHoldStation(w, desired, dt) {
  wingmanSlot(w.side, t1);
  const toS = t5.copy(t1).sub(w.group.position); const sd = toS.length();
  if (sd > 14) desired.copy(toS).normalize(); else desired.copy(fwdOf(player.group, t4));
  w._spd = lerp(w._spd, clamp((player.speed || 300) * (sd > 240 ? 1.45 : 1.0), 230, 920), 2 * dt);
}
/** @param {Wingman} w */
function flyWingman(w, desired, turnRate, dt) {
  const agl = w.group.position.y - terrainH(w.group.position.x, w.group.position.z);
  if (agl < 180) desired.y = Math.max(desired.y, 0.35);
  desired.normalize();

  dirToQuat(desired, q1);
  const pf = fwdQ(w.logicQuat, tA);   // heading BEFORE the turn — bank follows the turn rate
  w.logicQuat.rotateTowards(q1, turnRate * dt);
  const nf = fwdQ(w.logicQuat, t4);
  const cross = t5.copy(pf).cross(nf);
  w.bank = damp(w.bank, clamp(-cross.y / Math.max(dt, 1e-3) * 0.25, -0.7, 0.7), 3, dt);
  q2.setFromAxisAngle(ZAX, w.bank);
  w.group.quaternion.copy(w.logicQuat).multiply(q2);
  w.vel.copy(nf).multiplyScalar(w._spd);
  w.group.position.addScaledVector(w.vel, dt);
}
/** @param {Wingman} w */
function updateWingTarget(w, dt) {
  w.retargetCd -= dt;
  if (!w.cca && w.defend > 0) w.defend -= dt;
  const order = player.wingOrder || 'FREE';
  if (order !== 'FREE') {
    w.forced = null;
    if (order === 'REGROUP') w.target = null;
    else if (order === 'ENGAGE' && player.wingTarget && player.wingTarget.alive) w.target = player.wingTarget;
    else w.target = nearestEnemyForWingman(w, order === 'COVER');
    return;
  }
  if (w.forced && !w.forced.alive) w.forced = null;
  if (w.forced) w.target = w.forced;
  else if (!w.target || !w.target.alive || w.retargetCd <= 0) {
    w.target = !w.cca && w.defend > 0 ? null : nearestEnemyForWingman(w);
    w.retargetCd = w.cca ? 0.4 : 0.5;
  }
}
/** @param {Wingman} w */
function updateCCA(w, dt) {
  updateWingTarget(w, dt);
  const terminal = w.expire <= 1.5 || w.hp <= 10;
  let desired = t2, engaging = false;
  if (w.target && w.target.alive) {
    const tp = w.target.group.position;
    const td = w.group.position.distanceTo(tp);
    if (td < 4400) {
      engaging = true;
      if (terminal) {
        desired.copy(tp).sub(w.group.position).normalize();
        if (td < 28) {
          damageEnemy(w.target, 80, w.group.position, false, true);
          w.alive = false; cue.explode(w.group.position, false); return;
        }
      } else {
        const lead = interceptPoint(w.group.position, tp, w.target.vel || ZERO, 1400, tLead);
        desired.copy(lead || tp).sub(w.group.position).normalize();
      }
    } else { w.target = null; }
  }
  if (!engaging) {
    wingHoldStation(w, desired, dt);
  } else {
    w._spd = lerp(w._spd, 420, 2 * dt);
  }
  flyWingman(w, desired, 3.5, dt);

  w.fireCd -= dt; w.missileCd -= dt;
  if (engaging && !terminal && w.fireCd <= 0) {
    const nf0 = fwdQ(w.logicQuat, t4), tp = w.target.group.position;
    const aimGood = w.target.alive && w.group.position.distanceTo(tp) < 2600 && nf0.angleTo(t5.copy(tp).sub(w.group.position).normalize()) < 0.13;
    if (aimGood) { wingmanFireGun(w); w.fireCd = rand(0.06, 0.1); }
    else w.fireCd = 0.06;
  }
  if (engaging && !terminal && w.missileCd <= 0 && w.target && w.target.alive) {
    const td2 = w.group.position.distanceTo(w.target.group.position);
    if (td2 < 3000 && td2 > 280) { wingmanFireMissile(w); w.missileCd = rand(4, 7); }
  }
}

export function updateWingmen(dt) {
  wingOrderTick();
  for (let i = wingmen.length - 1; i >= 0; i--) {
    const w = wingmen[i];
    if (w.cca) {
      w.expire -= dt;
      if (w.alive && w.expire > 0) { updateCCA(w, dt); continue; }
      if (w.alive) cue.explode(w.group.position, false);
      wingmen.splice(i, 1);
      continue;
    }
    if (!w.alive) { w.rtb -= dt; if (w.rtb <= 0 && game.state === 'playing' && player) reviveWingman(w); continue; }
    updateWingman(w, dt);
  }
}
/** @param {Wingman} w */
function updateWingman(w, dt) {
  updateWingTarget(w, dt);
  let desired = t2, engaging = false, aimGood = false, td = Infinity;
  if (w.target && w.target.alive) {
    const tp = w.target.group.position;
    td = w.group.position.distanceTo(tp);
    if (td < 4400) {
      engaging = true;
      const lead = interceptPoint(w.group.position, tp, w.target.vel || ZERO, 1400, tLead);
      desired.copy(lead || tp).sub(w.group.position).normalize();
      const nf0 = fwdQ(w.logicQuat, t4);
      aimGood = td < 2600 && nf0.angleTo(t5.copy(tp).sub(w.group.position).normalize()) < 0.13;
    } else { w.target = null; }
  }
  if (!engaging) {
    wingHoldStation(w, desired, dt);
  } else {
    w._spd = lerp(w._spd, 365, 2 * dt);
    w.sprintT -= dt;
    if (td > 2200 && w.sprintT <= 0) {
      w._spd = clamp(w._spd * 1.4, 320, 700);
      w.sprintT = 9.5;
    }
  }

  flyWingman(w, desired, 2.5, dt);

  w.fireCd -= dt; w.missileCd -= dt;
  if (engaging && aimGood && w.fireCd <= 0) { wingmanFireGun(w); w.fireCd = rand(0.09, 0.14); }
  if (engaging && w.missileCd <= 0 && w.target && w.target.alive) {
    const td2 = w.group.position.distanceTo(w.target.group.position);
    if (td2 < 3000 && td2 > 280) { wingmanFireMissile(w); w.missileCd = rand(6, 10); }
  }

  w.priorityCd -= dt;
  if (engaging && w.priorityCd <= 0 && w.target && w.target.alive) {
    if (w.target.kind.wingPriority && w.group.position.distanceTo(w.target.group.position) < 2500) {
      wingmanFireMissile(w); w.priorityCd = 3;
    }
  }

  w.specialCd -= dt;
  if (w.specialCd <= 0 && engaging && w.target && w.target.alive) wingmanSpecial(w);

  w.flareCd -= dt;
  if (w.flares > 0 && w.flareCd <= 0) {
    for (let k = 0; k < missiles.length; k++) {
      const m = missiles[k];
      if (!m.enemy || m.decoyed) continue;
      if (m.mesh.position.distanceToSquared(w.group.position) < 1000000) { wingmanDeployFlares(w); break; }
    }
  }
}
/** @param {Wingman} w */
function wingmanFireGun(w) {
  const fwd = fwdQ(w.logicQuat, t1);
  let dir;
  if (w.target && w.target.alive) {
    const lead = interceptPoint(w.group.position, w.target.group.position, w.target.vel || ZERO, 1500, tLead);
    dir = t2.copy(lead || w.target.group.position).sub(w.group.position).normalize();
  } else dir = t2.copy(fwd);
  dir.x += rand(-0.012, 0.012); dir.y += rand(-0.012, 0.012); dir.normalize();
  const b = spawnBullet(false, 5.5 * player.wingDmgMul, 1.6, w.group.position, fwd, 14, dir, 1500);
  b.ai = true; b.byCCA = w.cca;
  b.vel.addScaledVector(w.vel, 0.4);
  sound.wingGun();
}
/** @param {Wingman} w */
function wingmanFireMissile(w) {
  const dir = fwdQ(w.logicQuat, t1);
  const m = spawnMissile(w.group.position, dir, (w.target && w.target.alive) ? w.target : null, false, 0.9 * player.wingDmgMul);
  m.ai = true; m.byCCA = w.cca;
  sound.wingMissile();
}
/** @param {Wingman} w */
export function wingmanDeployFlares(w) {
  if (w.flares <= 0) return;
  w.flares--; w.flareCd = 1.2;
  friendlyFlares(w.group.position, fwdQ(w.logicQuat, t1).negate(), UPV, 3, 3.2);
  sound.flare(w.group.position);
}

function wingPlayerLock() {
  if (!player) return null;
  if (player.lockedTarget && player.lockedTarget.alive) return player.lockedTarget;
  if (player.lockTarget && player.lockTarget.alive) return player.lockTarget;
  return null;
}
// Per-frame fallback: while ENGAGE, the latched bogey dying (targetLost) or the player's lock moving off it
// (lockLost) reverts the order to FREE via the pure state machine. No latched bogey ⇒ general engage, no revert.
function wingOrderTick() {
  if (!player || (player.wingOrder || 'FREE') !== 'ENGAGE') return;
  const wt = player.wingTarget;
  if (!wt) return;
  if (!wt.alive) issueWingOrder('targetLost');
  else if (wingPlayerLock() !== wt) issueWingOrder('lockLost');
}
export function issueWingOrder(cmd) {
  if (!player || game.state !== 'playing') return;
  const cur = player.wingOrder || 'FREE';
  const res = wingmanOrder(cur, cmd);
  player.wingOrder = res.order;
  player.wingTarget = res.order === 'ENGAGE' ? (cmd === 'ENGAGE' ? wingPlayerLock() : player.wingTarget) : null;
  if (res.banner) {
    cue.banner(res.banner);
    if (cmd === 'targetLost' || cmd === 'lockLost') sound.warn();
    else sound.command(res.order);
  }
  else if (WINGMAN_ORDERS.indexOf(cmd) >= 0) sound.ui();
}
