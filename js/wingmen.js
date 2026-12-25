/* SKYSTRIKE — wingmen.js: wingmen and drones: orders, flying and weapons. */
import * as THREE from '../vendor/three.module.min.js';
import { clamp, damp, lerp, rand, WINGMAN_ORDERS, wingmanOrder } from './core.js';
import { jetNameForShape, JETS } from './roster.js';
import { enemies, game, missiles, player, wingmen } from './state.js';
import { dirToQuat, fwdOf, fwdQ, q1, q2, rightOf, t1, t2, t3, t4, t5, tA, tLead, UPV, ZAX, ZERO } from './vec.js';
import { t, tf } from './i18n.js';
import { audio } from './audio.js';
import { despawnObject, inCloud, scene, spawnShockwave, spawnTrail, terrainH } from './engine.js';
import { SHAPES } from './airframes.js';
import { animEngines, buildJet } from './models.js';
import {
  blastEnemies, damageEnemy, explode, friendlyFlares, interceptPoint, missileBarrage, nearestEnemyInFront, spawnBullet, spawnDecoys, spawnMissile
} from './combat.js';
import { showBanner } from './ui-hud.js';

const WING_NAMES = ['VIPER', 'GHOST', 'RAZOR', 'TALON', 'JESTER', 'COBRA', 'MAVERICK'];
const WING_TEAL = 0x2dffb0;
function wingShape(temp, explicit) { return explicit || (temp ? 'CCAJET' : 'STD'); }
export function permWingmen() {
  let count = 0;
  for (const w of wingmen) if (!w.temp) count++;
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
function buildWingman(cca, shape) {
  const body = cca ? 0x2a4c7a : 0x1f7d68, accent = cca ? 0x49b6ff : WING_TEAL, emis = cca ? 0x0a2347 : 0x05322a;
  const g = buildJet(body, accent, SHAPES[shape] || SHAPES.ENEMY);
  g.scale.setScalar(cca ? 0.78 : 0.95);
  if (g.userData.body) { g.userData.body.emissive = new THREE.Color(emis); g.userData.body.emissiveIntensity = cca ? 0.9 : 0.7; }
  return g;
}
// shared escort state (wingmen + CCAs); `o` holds the per-kind fields
function wingmanState(mesh, spd, o) {
  return Object.assign({
    group: mesh, vel: fwdOf(player.group, new THREE.Vector3()).multiplyScalar(player.speed || spd),
    logicQuat: mesh.quaternion.clone(), bank: 0, baseScale: mesh.scale.x, _spd: spd, alive: true,
    target: null, retargetCd: 0, rtb: 0, hitFlash: 0, trailT: 0, sprintT: 0, priorityCd: 0, flareCd: 0, forced: null, defend: 0,
  }, o);
}
export function spawnCCA(spawnPos) {
  if (!player) return null;
  const ccaShape = 'CCAJET';
  const mesh = buildJet(0x0d9cd4, 0x00ffee, SHAPES[ccaShape]);
  mesh.scale.setScalar(0.82);
  if (mesh.userData.body) { mesh.userData.body.emissive = new THREE.Color(0x003a6e); mesh.userData.body.emissiveIntensity = 1.5; }
  const engs = mesh.userData.engines || [];
  for (let i = 0; i < engs.length; i++) { engs[i].glow.material.color.setHex(0x00ffee); engs[i].flame.material.color.setHex(0x00ddff); }
  mesh.position.copy(spawnPos);
  mesh.quaternion.copy(player.group.quaternion);
  scene.add(mesh);
  const nm = 'CCA-' + (Math.random() * 99 | 0);
  const w = wingmanState(mesh, 340, {
    hp: 100, maxHp: 100, side: wingmen.length % 2 === 0 ? 1 : -1, fireCd: 0.08, missileCd: rand(1.2, 2.5),
    name: nm, temp: true, expire: 16, cca: true, shape: ccaShape, jetName: ccaShape, flares: 2,
  });
  wingmen.push(w);
  w.target = nearestEnemyForWingman(w);
  return w;
}
function wingmanSlot(side, out) {
  const r = rightOf(player.group, t3), f = fwdOf(player.group, tA);
  return out.copy(player.group.position).addScaledVector(r, 95 * side).addScaledVector(f, -70).addScaledVector(UPV, 16);
}
export function spawnWingman(temp, explicit) {
  if (!player) return;
  const side = wingmen.length % 2 === 0 ? 1 : -1;
  const wShape = wingShape(temp, explicit);
  const mesh = buildWingman(temp, wShape);
  wingmanSlot(side, t1); mesh.position.copy(t1).addScaledVector(rightOf(player.group, t4), side * (temp ? rand(20, 60) : 0));
  mesh.quaternion.copy(player.group.quaternion);
  scene.add(mesh);
  const nm = temp ? ('CCA-' + (1 + ((Math.random() * 9) | 0))) : WING_NAMES[(Math.random() * WING_NAMES.length) | 0];
  wingmen.push(wingmanState(mesh, 320, {
    hp: temp ? 80 : 130, maxHp: temp ? 80 : 130, side, fireCd: rand(0.2, 0.8), missileCd: rand(2, 5),
    name: nm, temp: !!temp, expire: temp ? 15 : 0, cca: !!temp,
    shape: wShape, jetName: jetNameForShape(wShape), flares: 3, specialCd: rand(25, 40),
  }));
  if (!temp) { showBanner(tf('banner.onStation', { name: wingmen[wingmen.length - 1].name })); audio.radio(); }
}
/** @param {Wingman} w */
export function damageWingman(w, amt) {
  if (!w.alive) return;
  w.hp -= amt; w.hitFlash = 0.1;
  if (w.hp <= 0) {
    w.alive = false; explode(w.group.position, true); despawnObject(w.group);
    w.rtb = 13;
    showBanner(tf('banner.down', { name: w.name })); audio.warn();
  }
}
/** @param {Wingman} w */
function reviveWingman(w) {
  if (!player) return;
  const mesh = buildWingman(false, w.shape);
  wingmanSlot(w.side, t1); mesh.position.copy(t1).addScaledVector(fwdOf(player.group, t4), -90);
  mesh.quaternion.copy(player.group.quaternion); scene.add(mesh);
  w.group = mesh; w.logicQuat = mesh.quaternion.clone(); w.baseScale = mesh.scale.x;
  w.hp = w.maxHp; w.alive = true; w.target = null; w.retargetCd = 0;
  w.fireCd = rand(0.4, 1); w.missileCd = rand(3, 6); w._spd = player.speed || 320;
  w.vel = fwdOf(player.group, new THREE.Vector3()).multiplyScalar(player.speed || 320);
  w.flares = 3; w.sprintT = 0; w.priorityCd = 0; w.flareCd = 0; w.forced = null; w.defend = 0;
  showBanner(tf('banner.onStation', { name: w.name })); audio.radio();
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
    const s = e.type === 'ground' ? d2 * 2.4 : (e.type === 'drone' ? d2 * 0.8 : d2);
    if (s < bestScore) { bestScore = s; best = e; }
  }
  return threat || best;
}
export function wingCommand(kind) {
  if (!firstAliveWingman()) { audio.ui('deny'); showBanner(t('banner.wingNone')); return; }
  if (kind === 'focus') {
    const tgt = wingPlayerLock() || nearestEnemyInFront(0.4);
    if (!tgt) { audio.ui('deny'); showBanner(t('banner.wingNoTarget')); return; }
    for (let i = 0; i < wingmen.length; i++) { const w = wingmen[i]; if (!w.alive) continue; w.forced = tgt; w.target = tgt; w.defend = 0; w.retargetCd = 1.2; }
    showBanner(t('banner.wingFocus')); audio.command('ENGAGE');
  } else {
    for (let i = 0; i < wingmen.length; i++) { const w = wingmen[i]; if (!w.alive) continue; w.forced = null; w.target = null; w.defend = 6; }
    showBanner(t('banner.wingRegroup')); audio.command('REGROUP');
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

  const u = w.group.userData;
  if (u.engines) for (let k = 0; k < u.engines.length; k++) u.engines[k].flame.material.opacity = 0.45 + Math.random() * 0.25;
  w.trailT -= dt;
  if (w.trailT <= 0 && !inCloud(w.group.position)) { spawnTrail(w.group.position, w.cca ? 0x49b6ff : WING_TEAL, 0.3); w.trailT = 0.06; }
  if (w.hitFlash > 0) { w.hitFlash -= dt; w.group.scale.setScalar(w.baseScale * (1 + (w.hitFlash > 0 ? 0.12 : 0))); }
  else w.group.scale.setScalar(w.baseScale);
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
          w.alive = false; explode(w.group.position, false); despawnObject(w.group); return;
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
    if (w.alive && w.group) animEngines(w.group, 0.85);
    if (w.temp) {
      w.expire -= dt;
      if (!w.alive || w.expire <= 0) {
        if (w.alive && w.group) { explode(w.group.position, false); despawnObject(w.group); }
        wingmen.splice(i, 1);
        continue;
      }
      if (w.cca) updateCCA(w, dt); else updateWingman(w, dt);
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
    const tt = w.target.type;
    if ((tt === 'boss' || tt === 'bomber') && w.group.position.distanceTo(w.target.group.position) < 2500) {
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
  b.ai = true; b.byCCA = !!w.cca;
  b.vel.addScaledVector(w.vel, 0.4);
  if (Math.random() < 0.5) audio.blip(900, 0.035, 'square', 0.04, 560);
}
/** @param {Wingman} w */
function wingmanFireMissile(w) {
  const dir = fwdQ(w.logicQuat, t1);
  const m = spawnMissile(w.group.position, dir, (w.target && w.target.alive) ? w.target : null, false, 0.9 * player.wingDmgMul);
  if (m) { m.ai = true; m.byCCA = !!w.cca; m.trailColor = 0xdfe2e6; }
  audio.blip(320, 0.4, 'sawtooth', 0.06, 80);
}
/** @param {Wingman} w */
export function wingmanDeployFlares(w) {
  if (w.flares <= 0) return;
  w.flares--; w.flareCd = 1.2;
  friendlyFlares(w.group.position, fwdQ(w.logicQuat, t1).negate(), UPV, 3, 3.2);
  audio.flare(w.group.position);
}
const WING_BURST = { 'F-35': 3, EFT: 4, 'J-36': 6, 'J-50': 3, 'F-22': 3 };
/** @param {Wingman} w */
export function wingmanSpecial(w) {
  if (!w.target || !w.target.alive) return;
  const pos = w.group.position;
  const jet = JETS.find(j => j.shape === w.shape);
  const id = jet ? jet.id : null;

  let count = WING_BURST[id] || 2;
  if (id === 'SU-57') {
    count = 0;
    spawnShockwave(pos); explode(pos, true);
    blastEnemies(pos, 340 * 340, 90, null, true);
    for (let i = 0; i < missiles.length; i++) {
      const m = missiles[i];
      if (m.enemy && pos.distanceToSquared(m.mesh.position) < 420 * 420) { m.decoyed = true; if (Math.random() < 0.7) m.life = 0.05; }
    }
  } else if (id === 'J-20') {
    game.empFlash = Math.max(game.empFlash || 0, 0.55);
    for (let i = 0; i < missiles.length; i++) {
      const m = missiles[i];
      if (m.enemy && !m.decoyed && pos.distanceToSquared(m.mesh.position) < 650 * 650) {
        explode(m.mesh.position, false); m.life = 0;
      }
    }
  } else if (id === 'RAFALE') {
    for (let i = 0; i < missiles.length; i++) {
      const m = missiles[i];
      if (m.enemy && !m.decoyed && pos.distanceToSquared(m.mesh.position) < 550 * 550) m.decoyed = true;
    }
    count = 3;
  } else if (id === 'TEJAS') {
    spawnDecoys(2);
    count = 1;
  } else if (id === 'F-47') {
    const pt = pos.clone().addScaledVector(fwdQ(w.logicQuat, t1), 200);
    spawnCCA(pt);
  }
  if (count) missileBarrage(w, count, 0.4, -0.08, 0.15, 0.9 * player.wingDmgMul);
  if (jet?.ability) audio.special(id, pos);
  else audio.missile(false, pos);
  w.specialCd = rand(30, 45);
}

export function clearWingmen() {
  for (let i = 0; i < wingmen.length; i++) despawnObject(wingmen[i].group);
  wingmen.length = 0;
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
    showBanner(t(res.banner));
    if (cmd === 'targetLost' || cmd === 'lockLost') audio.warn();
    else audio.command(res.order);
  }
  else if (WINGMAN_ORDERS.indexOf(cmd) >= 0) audio.ui();
}
