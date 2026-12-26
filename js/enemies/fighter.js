/* SKYSTRIKE — enemies/fighter.js: the plain fighter, and the dogfight every enemy jet flies. */
import { clamp, enemyIsAimingPlayer, enemyTacticalState, gunRunCadence, lerp, pickArchetype, pincerSign, shouldJink, terrainH } from '../core.js';
import { dice, rand } from '../random.js';
import { DIFFS } from '../prefs.js';
import { enemies, game, player, run, wingmen } from '../state.js';
import { fwdQ, t1, t2, t3, t4, t5, tA, tLead, UPV } from '../vec.js';
import { FIGHTER_SHAPES } from '../airframes.js';
import { interceptPoint } from '../combat.js';
import { firstAliveWingman } from '../wingmen.js';
import {
  activeEnemyMissiles, applyEvade, enemyFireGun, enemyFireMissile, enemyFlares, flyFighter, genCallsign, isScrambled, nearestMissileSq, roll
} from './common.js';
import { holdFormation } from './formation.js';

/** Every enemy that dogfights starts from these numbers and changes some. @returns {KindSpec} */
export function fighterKind() {
  return {
    shapes: () => FIGHTER_SHAPES, marker: 0xff4040, trail: { color: 0xffb4b4, opacity: 0.4, every: 0.06 },
    trails: e => !e.formation && e.speed > 160,
    thrust: e => e.formation ? 0.7 : clamp(e.speed / 700, 0.35, 1),
    hp: wave => 46 + wave * 4, speed: [150, 205], turnRate: [0.85, 1.15],
    fireCd: [0.6, 2], missileCd: [3, 7], gunRunCd: [2.5, 5.5], bulletAmmo: 42, missileAmmo: 1, flares: 1,
    dogfight: dogfightNumbers(),
    gunRadius: 22, missileKills: true,
    points: 1000, rp: 55, loot: 0.5,
    color: 'danger', label: e => e.callsign, quietLabel: true,
    setup: fighterSetup,
    update(e, dt) { if (!holdFormation(e, dt)) dogfight(e, dt); },
  };
}

/** Distances in game units, times in seconds. @param {Partial<Dogfight>} changes @returns {Dogfight} */
export function dogfightNumbers(changes = {}) {
  return {
    range: 1250, near: 760,                  // the distance it likes to fight at, and the one where it breaks away
    wary: 800,                               // drops everything to dodge a missile this close
    cruise: 198, gunRunSpeed: 226,
    gunRange: 1750, rounds: 1, fireEvery: [0.4, 0.75], gunRunFireEvery: [0.14, 0.26],
    missileRange: [360, 2600], missileEvery: [5, 9], salvo: () => 1,
    missileCap: 6,                           // holds fire while this many enemy missiles are flying
    ...changes,
  };
}
/* Character: some are aggressive, and the archetype decides the habits (pickArchetype in core.js). */
/** @param {Enemy} e @param {boolean} exotic */
export function temper(e, exotic = false) {
  e.aggressive = dice() < 0.4;
  if (e.aggressive) e.fireCd = rand(0.45, 1.1);
  e.archetype = pickArchetype(dice, game.wave, { elite: exotic });
}
/** @param {Enemy} e */
export function fighterSetup(e) {
  temper(e);
  if (e.aggressive) e.turnRate = rand(1.18, 1.5);
  e.callsign = genCallsign();
}

/* reused inputs for the pure per-frame deciders (none retain their input) */
const _tacIn = { dist: 0, incoming: false, archetype: 'duelist', lockedByPlayer: false, prefRange: 0, nearRange: 0 };
const _jinkIn = { lockedByPlayer: false, jinkCd: 0 };
const _aimIn = { ang: 0, dist: 0, gunCone: 0, gunRange: 0, engaged: true, canSee: false };
/* One frame of the fight: circle, attack, break away, dodge, shoot. Returns the distance to the player. */
/** @param {Enemy} e */
export function dogfight(e, dt) {
  const d = e.kind.dogfight, elite = e.kind.elite;
  const toP = t1.copy(player.group.position).sub(e.group.position);
  const dist = toP.length();
  toP.multiplyScalar(1 / Math.max(dist, 0.001));
  const fwd = fwdQ(e.logicQuat, t3);

  const prev = e.state;
  const missileSq = nearestMissileSq(e);
  const incoming = missileSq < d.wary * d.wary;
  if (elite && !e.desprintUsed && e.hp / e.maxHp < 0.3) { e.desprintUsed = true; e.sprintTimer = 2.5; e.orbitSign *= -1; }
  if (elite && e.flareCd <= 0 && e.flareAmmo > 0 && missileSq < (e.flareWall ? 1800 * 1800 : 1200 * 1200)) { enemyFlares(e); e.flareCd = 2.0; }
  applyEvade(e, dt, missileSq);
  e.jinkCd -= dt;
  const lockedByPlayer = (player.lockTarget === e) || (player.lockedTarget === e);
  if (e.archetype === 'pincer') {
    // lazy pairing (enemies spawn one at a time): link with a partnerless pincer, bracket via opposite orbit sign
    if (!e.pincerPartner || !e.pincerPartner.alive) {
      e.pincerPartner = null;
      for (let i = 0; i < enemies.length; i++) { const o = enemies[i]; if (o !== e && o.alive && o.archetype === 'pincer' && (!o.pincerPartner || !o.pincerPartner.alive)) { e.pincerPartner = o; o.pincerPartner = e; break; } }
    }
    if (e.pincerPartner && e.pincerPartner.alive) e.orbitSign = pincerSign(e.pincerPartner.orbitSign);
  } else if (e.archetype === 'decoy' && lockedByPlayer && e.flareCd <= 0 && e.flareAmmo > 0) {
    // decoy pops chaff the moment it's locked, not only when a missile is inbound
    enemyFlares(e); e.flareCd = 2.3;
  }
  const ti = _tacIn; ti.dist = dist; ti.incoming = incoming; ti.archetype = e.archetype; ti.lockedByPlayer = lockedByPlayer; ti.prefRange = d.range; ti.nearRange = d.near;
  e.state = enemyTacticalState(prev, ti);

  let desired = t2;
  if (e.state === 'evade') {
    desired.copy(e.group.position).sub(player.group.position).setLength(1); desired.y += 0.22;
    t5.copy(toP).cross(UPV).multiplyScalar(e.orbitSign * 0.5); desired.add(t5).normalize();
    e.flareCd -= dt; if (e.flareCd <= 0 && e.flareAmmo > 0) { enemyFlares(e); e.flareCd = 2.6; }
    e.speed = lerp(e.speed, 252, dt);
  } else if (e.state === 'extend') {
    desired.copy(e.group.position).sub(player.group.position).normalize();
    t5.copy(toP).cross(UPV).multiplyScalar(e.orbitSign * 0.6); desired.add(t5).normalize(); desired.y += 0.04;
    e.speed = lerp(e.speed, 242, dt);
  } else {
    const cad = gunRunCadence(e, dt);
    e.gunRun = cad.gunRun; e.gunRunCd = cad.gunRunCd;
    const tracking = cad.tracking;
    const rangeErr = clamp((dist - d.range) / d.range, -1, 1);
    t4.copy(toP).multiplyScalar(tracking ? Math.max(rangeErr, -0.15) : rangeErr);
    t5.copy(toP).cross(UPV).multiplyScalar(e.orbitSign * (tracking ? 0.3 : 1));
    desired.copy(t4).add(t5).normalize();
    const lead = interceptPoint(e.group.position, player.group.position, player.vel, 1400, tLead);
    if (lead) { tA.copy(lead).sub(e.group.position).normalize(); desired.lerp(tA, tracking ? 0.8 : 0.25).normalize(); }
    e.speed = lerp(e.speed, tracking ? d.gunRunSpeed : d.cruise, dt);
  }
  const agl = e.group.position.y - terrainH(e.group.position.x, e.group.position.z);
  if (agl < 220) desired.y = Math.max(desired.y, 0.45);
  e.kind.steer?.(e, dt, desired, toP, dist, lockedByPlayer);
  // _jinkT = hard lateral break + turn boost (baiter jukes, boss mirror, evade break-turns)
  let turnMul = 1;
  _jinkIn.lockedByPlayer = lockedByPlayer; _jinkIn.jinkCd = e.jinkCd;
  if (e.archetype === 'baiter' && shouldJink(_jinkIn)) {
    e.jinkCd = rand(1.4, 2.2);
    e.orbitSign = -e.orbitSign;
    e._jinkT = 0.5;
  }
  if (e._jinkT > 0) {
    e._jinkT -= dt;
    t5.copy(toP).cross(UPV).multiplyScalar(e.orbitSign * 1.1); desired.add(t5);
    turnMul = 1.6;
  }
  desired.normalize();
  if (elite && e.sprintTimer > 0) { e.sprintTimer -= dt; e.speed = lerp(e.speed, 340, dt * 2.5); }

  const nf = flyFighter(e, desired, fwd, turnMul, dt);

  const scrambled = isScrambled(e);
  if (scrambled) { e.fireCd = Math.max(e.fireCd, 1.4); e.missileCd = Math.max(e.missileCd, 3); }
  const jammed = player.jammer > 0;

  const visible = !player.stealth;
  e.aimingPlayer = false;
  if (e.state === 'engage' && visible && !scrambled) {
    const ang = nf.angleTo(toP);
    const df = DIFFS[run.rules.difficulty].fire, dms = DIFFS[run.rules.difficulty].missile;
    const enr = (e.phase >= 3 ? 0.42 : e.phase >= 2 ? 0.55 : 1) / (e.phaseState?.fireMul || 1);   // a boss shoots faster in each phase
    e.fireCd -= dt;
    const gunCone = e.gunRun > 0 ? 0.34 : 0.24;
    const ai = _aimIn; ai.ang = ang; ai.dist = dist; ai.gunCone = gunCone; ai.gunRange = d.gunRange; ai.canSee = visible;
    e.aimingPlayer = enemyIsAimingPlayer(ai);
    if (ang < gunCone && dist < d.gunRange && e.fireCd <= 0 && e.bulletAmmo > 0) {
      const wm = (wingmen.length && dice() < (e.headhunter ? 0.75 : 0.34)) ? firstAliveWingman() : null;
      enemyFireGun(e, wm);
      for (let i = 1; i < d.rounds; i++) enemyFireGun(e);
      if (elite && e.gunRun > 0 && dist < 900) enemyFireGun(e);
      e.fireCd = roll(e.gunRun > 0 ? d.gunRunFireEvery : d.fireEvery) * df * enr * (e.aggressive ? 0.78 : 1);
    }
    // jamming shuts down launches
    e.missileCd -= dt;
    if (!jammed && dist > d.missileRange[0] && dist < d.missileRange[1] && ang < 0.6 && e.missileCd <= 0 && e.missileAmmo > 0 && activeEnemyMissiles() < d.missileCap) {
      for (let n = d.salvo(e); n > 0; n--) enemyFireMissile(e);
      e.missileCd = roll(d.missileEvery) * dms * enr;
    }
  }
  return dist;
}
