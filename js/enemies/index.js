/* SKYSTRIKE — enemies/index.js: the list of enemies, and how any of them is created and moved.
   Each enemy is one file that says everything about it: numbers, looks, reward, how it arrives, how it fights.
   To add one: write its <name>Kind function, add a line to KINDS, then queue it by that name in waves.js or missions.js. */
import * as THREE from '../../vendor/three.module.min.js';
import { dice, randInt } from '../random.js';
import { enemies, game, run } from '../state.js';
import { makeMarker, scene } from '../engine.js';
import { spawnSmoke, spawnTrail } from '../effects.js';
import { buildEnemy } from '../models.js';
import { damageEnemy } from '../combat.js';
import { rangeTargetKind } from '../range.js';
import { aceKind, hostileAceKind, squadronAceKind, turncoatKind } from './aces.js';
import { bomberKind, courierKind, raidBomberKind } from './bomber.js';
import { bossKind } from './boss.js';
import { campaignBossKind } from './campaign-boss.js';
import { airPoint, groundPoint, roll } from './common.js';
import { droneKind } from './drone.js';
import { fighterKind } from './fighter.js';
import { aaaKind, radarKind, samKind, truckKind } from './ground.js';
import { patrolKind } from './patrol.js';
import { raiderKind } from './raider.js';
import { rivalKind } from './rival.js';

export const KINDS = {
  // jets that dogfight
  fighter: fighterKind,
  raider: raiderKind,            // goes for the friendly units first
  patrol: patrolKind,            // searches with a cone until the cover is blown
  ace: aceKind,
  hostileAce: hostileAceKind,
  squadronAce: squadronAceKind,
  turncoat: turncoatKind,
  rival: rivalKind,
  boss: bossKind,
  campaignBoss: campaignBossKind,
  // the rest of the air
  bomber: bomberKind,
  courier: courierKind,
  raidBomber: raidBomberKind,
  drone: droneKind,
  rangeTarget: rangeTargetKind,
  // the ground
  sam: samKind,
  aaa: aaaKind,
  radar: radarKind,
  truck: truckKind,
};
/** @typedef {keyof typeof KINDS} KindId */

/** What a file may leave out because most enemies share it. @type {Pick<EnemyKind, UsualField>} */
const USUAL = {
  paint: { emissive: 0x3a0606, intensity: 0.7 },
  speed: 0, turnRate: 0, fireCd: 0, missileCd: 0, gunRunCd: 0,
  bulletAmmo: 0, missileAmmo: 0, flareAmmo: 0, flares: 0, roundDmg: 4,
  missileRadius: 60, counts: ['kills'], holdsWave: true, wingWeight: 1, blip: 4,
};

/** @type {Partial<Record<KindId, EnemyKind>>} */
const made = {};
/** Everything that is the same for all enemies of one kind. @param {KindId} id @returns {EnemyKind} */
export function enemyKind(id) { return made[id] ??= { ...USUAL, ...KINDS[id](), id }; }

/* Puts one enemy at a place, ready to fight. `opts` go to its setup; `shape` picks the airframe.
   The order of the random draws in here decides every fight that follows from a seed, so keep it. */
/** @param {KindId} id @param {import('../../vendor/three.module.min.js').Vector3} pos @param {any} [opts] */
export function createEnemy(id, pos, opts) {
  const kind = enemyKind(id);
  const shapes = opts?.shape ? [opts.shape] : kind.shapes?.();
  const shapeKey = !shapes ? null : shapes.length > 1 ? shapes[randInt(0, shapes.length - 1)] : shapes[0];
  const group = buildEnemy(kind, shapeKey), hp = kind.hp(game.wave);
  scene.add(group); group.position.copy(pos);
  /** @type {Enemy} */
  const e = {
    kind, group, hp, maxHp: hp, aggressive: false, aimingPlayer: false,
    vel: new THREE.Vector3(), speed: roll(kind.speed), turnRate: roll(kind.turnRate),
    logicQuat: group.quaternion.clone(), bank: 0, baseScale: group.scale.x,
    fireCd: roll(kind.fireCd), missileCd: roll(kind.missileCd), flareCd: 0, trailT: 0,
    gunRun: 0, gunRunCd: roll(kind.gunRunCd),
    orbitSign: dice() < 0.5 ? -1 : 1,
    archetype: 'duelist', jinkCd: 0, pincerPartner: null,
    state: 'engage', alive: true, isInCloud: false, hitFlash: 0,
    marker: kind.marker == null ? null : makeMarker(kind.marker),
    callsign: null, shapeKey,
    bulletAmmo: kind.bulletAmmo, missileAmmo: kind.missileAmmo, flareAmmo: kind.flareAmmo,
    flares: Array.isArray(kind.flares) ? randInt(kind.flares[0], kind.flares[1]) : kind.flares,
  };
  if (e.marker) scene.add(e.marker);
  run.spawned = (run.spawned || 0) + 1;   // kill-efficiency star denominator
  enemies.push(e);
  kind.setup?.(e, opts);
  return e;
}

/* Brings an enemy in its own way: place, heading and announcement. Without a `spawn` it just appears round the player. */
/** @param {KindId} id @param {any} [opts] */
export function spawnEnemy(id, opts) {
  const kind = enemyKind(id);
  if (kind.spawn) return kind.spawn(opts);
  return createEnemy(id, kind.ground ? groundPoint(1600, 4200) : airPoint(2600, 4600, -400, 650, 400, 4200), opts);
}

/* Moves every enemy by dt. Stun and fire come first, so a burn can finish one off before it acts. */
export function updateEnemies(dt) {
  for (const e of enemies) {
    if (e.alive) tickStatus(e, dt);
    if (e.alive) e.kind.update(e, dt);
  }
}
/** @param {Enemy} e */
function tickStatus(e, dt) {
  if (e.stun > 0) {
    e.stun -= dt;
    e.stunSparkT = (e.stunSparkT || 0) - dt;
    if (e.stunSparkT <= 0) { e.stunSparkT = 0.08; spawnTrail(e.group.position, 0x6cc8ff, 0.7); }
  }
  if (e.burnT > 0) {
    e.burnT -= dt;
    e.burnTickT = (e.burnTickT || 0) - dt;
    if (e.burnTickT <= 0) {
      e.burnTickT = 0.4;
      damageEnemy(e, e.burnDps * 0.4, e.group.position, true);   // DoT counts as player damage
      if (e.alive) spawnSmoke(e.group.position, 0xff7a2a, 0.6);
    }
  }
}
