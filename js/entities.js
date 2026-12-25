/* SKYSTRIKE — entities.js: creates the player and the enemies, and flies the enemies. */
import * as THREE from '../vendor/three.module.min.js';
import {
  clamp, clearLockIf, damp, enemyIsAimingPlayer, enemyTacticalState, EVADE, evadeDecision, formationBreak, FORMATIONS, gunRunCadence, lerp, pickArchetype,
  pincerSign, raidMode, rand, randInt, shouldJink, TWO_PI
} from './core.js';
import { JETS, jetStats } from './roster.js';
import { DIFFS, settings } from './prefs.js';
import { decoys, enemies, flares, game, missiles, player, run, setPlayer, wingmen } from './state.js';
import { dirToQuat, fwdOf, fwdQ, q1, q2, t1, t2, t3, t4, t5, tA, tLead, UPV, ZAX } from './vec.js';
import { t, tf } from './i18n.js';
import { audio } from './audio.js';
import { ASSET, despawnEnemy, glowTex, inCloud, makeMarker, particles, particleSprite, scene, SEA_LEVEL_Y, spawnTrail, surfaceH, terrainH } from './engine.js';
import { flipReady } from './fx-flip.js';
import { FIGHTER_SHAPES, SHAPES } from './airframes.js';
import { animEngines, buildAAA, buildBoss, buildDrone, buildGround, buildJetOrGLTF, buildRadar, buildTruck } from './models.js';
import { rivalEscaped, rivalSpecialFor } from './rival.js';
import { jetPaint } from './meta.js';
import { blowStealthCover, damageAlly, dropBombs, pickRaidTarget } from './missions.js';
import { bossApplyPhase, damageEnemy, damagePlayer, explode, interceptPoint, spawnBullet, spawnFlip, spawnMissile, spawnSmoke, SPECIAL_CD } from './combat.js';
import { updateBossSpecials } from './waves.js';
import { showBanner } from './ui-hud.js';
import { moveRangeTarget } from './range.js';
import { firstAliveWingman } from './wingmen.js';

export function createPlayer(idx) {
  const j = JETS[idx], st = jetStats(j);
  const paint = jetPaint(j);   // OWNED skin only — an unowned hangar preview must never reach gameplay
  const mesh = buildJetOrGLTF(paint.color, paint.accent, SHAPES[j.shape], true, { skin: paint }); scene.add(mesh);
  // muzzle flash: one persistent sprite, blinked on by fireGun
  const muzzle = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xffd76a, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.95, depthWrite: false, fog: false }));
  muzzle.position.set(0, 0, -14); muzzle.scale.setScalar(14); muzzle.visible = false; mesh.add(muzzle);
  mesh.userData.muzzle = muzzle;
  const maxHp = Math.round(st.maxHp * DIFFS[settings.difficulty].hp);
  const maxShield = Math.round(36 + j.armor * 3);
  setPlayer({
    jet: j, stats: st, group: mesh,
    vel: new THREE.Vector3(0, 0, -1), speed: st.minSpeed * 1.5, throttle: 0.6,
    pitchRate: 0, yawRate: 0, rollRate: 0,
    hp: maxHp, maxHp: maxHp, shield: maxShield, maxShield: maxShield, shieldT: 0,
    flares: 10, missiles: st.missiles, bullets: 800,
    maxFlares: 10, maxMissiles: Math.max(40, st.missiles), maxBullets: 800,
    lockedTarget: null, lockTarget: null, lockProgress: 0,
    gunCd: 0, missileCd: 0, flareCd: 0,
    highG: false, stealth: false, gpws: false,
    combo: 0, comboTimer: 0, score: 0, killStreak: 0,
    overdrive: 0, empBurst: 0, stealthField: 0, invuln: 0, jammer: 0, slow: 0,
    vectorSurge: 0,
    noCannon: false, gunDmgMul: 1, missileDmgMul: 1, mslEvade: 0, lockSpeedMul: 1, shieldRegenMul: 1, flarePro: 0,
    fireRateMul: 1, bulletSpeedMul: 1, scoreMul: 1, lifesteal: 0, mslRefund: 0, lootMagnet: 0, dmgReduce: 0,
    mslHard: false, upgrades: [],
    // tech-tree / passive modifiers
    critChance: 0, critMul: 1.7, critChain: false,
    pierce: 0,                                        // extra targets a round punches through
    splashRadius: 0, splashDmg: 0,
    mslSwarm: 0,                                      // extra missiles per launch
    chainRadius: 0, chainDmg: 0, chainProp: false,    // kill detonations (chainProp: cascade)
    shieldOnKill: 0, overshieldCap: 0, vampShield: 0,
    reactive: 0,                                      // shield-break pulse damage
    pointDefense: 0,                                  // chance/s to swat an incoming missile
    burnDps: 0, burnTime: 0, burnSpread: false,
    empKill: 0,                                       // kill shock radius
    escortPD: false,                                  // wingmen run their own point-defense
    frenzyOnKill: 0, frenzy: 0, frenzyMax: 0,
    speedMul: 1, turnMul: 1,
    alphaMul: 1,                                      // damage vs undamaged targets
    berserk: 0,                                       // bonus damage as HP falls
    execThresh: 0,                                    // finish low-HP non-boss foes
    rpPerKill: 0,
    comboDmg: 0,                                      // damage per combo point (capped)
    gunScavenge: 0,                                   // rounds recovered per kill
    slowOnKill: 0,                                    // seconds of bullet-time per kill
    flakFlares: 0,                                    // flare burnout damage
    execBlast: 0,                                     // execution detonation damage
    cheatDeath: false, _cheatUsed: false,             // survive one lethal blow per run
    wingDmgMul: 1,                                    // the flight's damage
    tp: 0, tech: ['core'], techRepeat: {}, rpMul: 1,
    special: { id: j.ability ? j.id : null, cd: 0, max: SPECIAL_CD[j.id] || 15 },   // slot 1: native special (null on FT-1)
    special2: { id: null, cd: 0, max: 15 },            // slot 2: startGame fills from the saved equip

    damageFlash: 0, shake: 0, hurtDir: null, hurtT: 0,
    incoming: false, _gpwsT: 0, _missT: 0, _lockT: 0, _trailT: 0, _look: null, _lbPrev: false, _wakeT: 0,
  });
  applyJetPassives(player, j);
  mesh.position.set(0, terrainH(0, 3200) + 950, 3200);
  mesh.quaternion.identity();
}
/* per-jet passive: one strength + a matching weakness (hpMul folds into current + max HP) */
/** @param {Player} p @param {Jet} j */
function applyJetPassives(p, j) {
  switch (j.id) {
    case 'F-22': // PRECISION GUNS
      p.gunDmgMul = 1.2; p.critChance = 0.1; break;
    case 'SU-57': // SUPERMANEUVER
      p.turnMul = 1.12; p.berserk = Math.max(p.berserk, 0.2); p.lockSpeedMul = 0.85; p.hpMul = 0.95; break;
    case 'J-20': // PL-15 SNIPER
      p.noCannon = true; p.bullets = 0; p.maxBullets = 0;
      p.missileDmgMul = 1.5; p.lockSpeedMul = 0.55; p.mslEvade = 0.25;
      p.splashRadius = 220; p.splashDmg = 14;
      p.missiles += 10; p.maxMissiles += 10; break;
    case 'F-35': // SENSOR FUSION
      p.mslEvade = 0.45; p.lockSpeedMul = 0.85; p.gunDmgMul = 0.9; p.mslHard = true; break;
    case 'EFT': // ENERGY FIGHTER
      p.gunDmgMul = 1.15; p.turnMul = 1.1; p.lockSpeedMul = 0.85;
      p.flares = Math.max(2, p.flares - 4); p.maxFlares = Math.max(2, p.maxFlares - 4); break;
    case 'RAFALE': // SPECTRA SUITE
      p.flares += 6; p.maxFlares += 6; p.flarePro = 1; p.pointDefense = 0.25; p.lockSpeedMul = 0.9; break;
    case 'TEJAS': // FEATHERWEIGHT
      p.shieldRegenMul = 2.2; p.turnMul = 1.14; p.hpMul = 0.7; break;
    case 'FA18': // ORDNANCE TRUCK
      p.missiles += 6; p.maxMissiles += 6; p.bullets += 400; p.maxBullets += 400; p.lifesteal += 6; p.hpMul = 1.15; break;
    case 'J-36': // SATURATION PLATFORM
      p.missiles += 16; p.maxMissiles += 20; p.bullets += 300; p.maxBullets += 300;
      p.gunDmgMul = 1.1; p.lockSpeedMul = 0.85; p.splashRadius = 300; p.splashDmg = 18; p.turnMul = 0.9; p.hpMul = 1.22; break;
    case 'F-47': // WING QUARTERBACK
      p.gunDmgMul = 1.1; p.missileDmgMul = 1.1; p.lockSpeedMul = 0.7; p.mslEvade = 0.2;
      p.wingDmgMul = 1.25; break;
    case 'J-50': // PHANTOM AGILITY
      p.mslEvade = 0.38; p.lockSpeedMul = 0.8; p.turnMul = 1.15; p.critChance = 0.1; p.hpMul = 0.9; break;
  }
  if (p.hpMul) { p.maxHp = Math.round(p.maxHp * p.hpMul); p.hp = p.maxHp; }
}

const CALLPFX = ['BANDIT','BOGEY','TANGO','VENOM','GHOST','REAPER','TALON','VIPER','RAVEN','SPECTRE'];
export function genCallsign(pfx) { return (pfx || CALLPFX[randInt(0, CALLPFX.length - 1)]) + '-' + randInt(1, 99).toString().padStart(2, '0'); }

const roll = r => Array.isArray(r) ? rand(r[0], r[1]) : r || 0;
const NUMBERS = {
  fighter: { speed: [150, 205], turnRate: [0.85, 1.15], fireCd: [0.6, 2], missileCd: [3, 7], gunRunCd: [2.5, 5.5] },
  boss: { speed: [150, 205], turnRate: 0.82, fireCd: [0.6, 2], missileCd: [3, 7], gunRunCd: [2.5, 5.5] },
  bomber: { speed: 150, turnRate: 0.5, fireCd: [0.6, 2], missileCd: [3, 7] },
  drone: { speed: [150, 190], turnRate: [1.55, 2.05] },
  sam: { missileCd: [3, 7] }, aaa: { missileCd: [3, 7] },
};
export function createEnemy(type, pos, opts) {
  opts = opts || {};
  let mesh, hp, shapeKey;
  if (type === 'boss') { mesh = buildBoss(); hp = 1000 + game.wave * 70; }
  else if (type === 'ground') {
    const gk = opts.gkind || 'sam';
    mesh = gk === 'aaa' ? buildAAA() : gk === 'radar' ? buildRadar() : gk === 'truck' ? buildTruck() : buildGround();
    hp = gk === 'radar' ? 110 : gk === 'truck' ? 45 : gk === 'aaa' ? 90 : 75;
  }
  else if (type === 'drone') { mesh = buildDrone(); hp = 16 + game.wave * 2.2; }   // steep growth keeps late swarms from being one-tapped
  else if (type === 'bomber') {
    mesh = buildJetOrGLTF(0x8a9468, 0xffb060, SHAPES.BOMBER, true, { enemy: true });
    if (!mesh.userData.gltf) mesh.scale.setScalar(1.7);   // glTF is pre-scaled
    hp = 240 + game.wave * 8;
  }
  else {
    const pool = opts.shapePool || FIGHTER_SHAPES;
    shapeKey = pool.length > 1 ? pool[randInt(0, pool.length - 1)] : pool[0];
    mesh = buildJetOrGLTF(0xff5a5a, 0xff2a2a, SHAPES[shapeKey] || SHAPES.ENEMY, !!opts.useGLTF, { enemy: true });   // only aces/rivals set useGLTF
    hp = 46 + game.wave * 4;
  }
  scene.add(mesh); mesh.position.copy(pos);
  if (type === 'ground') mesh.position.y = Math.max(pos.y, surfaceH(pos.x, pos.z));   // never below the visible surface
  if (mesh.userData.body) { mesh.userData.body.emissive = new THREE.Color(type === 'boss' ? 0x550033 : 0x3a0606); mesh.userData.body.emissiveIntensity = 0.7; }
  const num = { ...NUMBERS[type === 'ground' ? opts.gkind || 'sam' : type], ...opts.stats };
  /** @type {Enemy} */
  const e = {
    group: mesh, type, hp, maxHp: hp, aggressive: false, aimingPlayer: false,
    vel: new THREE.Vector3(), speed: roll(num.speed), turnRate: roll(num.turnRate),
    logicQuat: mesh.quaternion.clone(), bank: 0, baseScale: mesh.scale.x,
    fireCd: roll(num.fireCd), missileCd: roll(num.missileCd), flareCd: 0, trailT: 0,
    gunRun: 0, gunRunCd: roll(num.gunRunCd),
    orbitSign: Math.random() < 0.5 ? -1 : 1,
    // duelist / baiter (jukes off locks) / decoy (proactive flares) / pincer (pairs up to flank)
    archetype: 'duelist',
    jinkCd: 0, pincerPartner: null,
    state: 'engage', alive: true, isInCloud: false, hitFlash: 0,
    marker: type === 'drone' ? null : makeMarker(type),
    callsign: null,
    shapeKey: shapeKey || null,
    gkind: type === 'ground' ? (opts.gkind || 'sam') : null,
  };
  if (type === 'boss')        { e.bulletAmmo = 600; e.missileAmmo = 24; e.flareAmmo = 10; e.phase = 1; }
  else if (type === 'bomber') { e.bulletAmmo = 90;  e.missileAmmo = 2;  e.flareAmmo = 4;  }
  else if (type === 'ground') { e.bulletAmmo = 0; e.missileAmmo = e.gkind === 'sam' ? 4 : 0; e.flareAmmo = 0; }
  else if (type === 'drone')  { e.bulletAmmo = 0;   e.missileAmmo = 0;  e.flareAmmo = 0;  }
  else                        { e.bulletAmmo = 42;  e.missileAmmo = 1;  e.flareAmmo = 0;  }
  e.flares = type === 'fighter' ? (opts.useGLTF ? (opts.elite ? 4 : randInt(2, 3)) : 1) : 0;   // applyEvade's pool, separate from flareAmmo
  if (type === 'fighter') {
    e.aggressive = Math.random() < 0.4;
    if (e.aggressive) e.fireCd = rand(0.45, 1.1);
    e.archetype = pickArchetype(Math.random, game.wave, { elite: !!opts.elite });
    if (!opts.useGLTF) { if (e.aggressive) e.turnRate = rand(1.18, 1.5); e.callsign = genCallsign(); }
  }
  if (e.marker) scene.add(e.marker);
  run.spawned = (run.spawned || 0) + 1;   // kill-efficiency star denominator
  enemies.push(e); return e;
}
/** @param {Enemy} e */
function updateMarker(e) {
  e.marker.position.copy(e.group.position);
  const md = e.group.position.distanceTo(player.group.position);
  let ms = clamp(md * 0.055, 26, 300); if (e.type === 'boss') ms *= 1.7;
  const locked = player.lockedTarget === e;
  if (locked) ms *= 1 + 0.22 * Math.sin(run.time * 12);
  e.marker.scale.setScalar(ms);
  e.marker.material.opacity = e.isInCloud ? 0.22 : (locked ? 1.0 : 0.8);
}

// All air contacts integrate velocity in world space. Callers choose the heading and bank.
/** @param {Enemy} e */
function moveEnemy(e, heading, dt) {
  e.vel.copy(heading).multiplyScalar(e.speed);
  e.group.position.addScaledVector(e.vel, dt);
  e.isInCloud = inCloud(e.group.position);
}

// Raiders and dogfighters use the same turn and EMP response. Returned heading lives in t4.
/** @param {Enemy} e */
function flyFighter(e, desired, fwd, turnMul, dt) {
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

/* hit feedback: brief scale "pop" while hitFlash counts down */
/** @param {Enemy} e */
function tickHitFlash(e, dt, pop) { if (e.hitFlash > 0) { e.hitFlash -= dt; e.group.scale.setScalar(e.baseScale * (1 + (e.hitFlash > 0 ? pop : 0))); } }

function activeEnemyMissiles() { let n = 0; for (let i = 0; i < missiles.length; i++) if (missiles[i].enemy) n++; return n; }
// One scan serves tactical steering, elite countermeasures and evasion.
/** @param {Enemy} e */
export function nearestMissileSq(e) {
  let nearest = Infinity;
  for (const m of missiles) {
    if (!m.enemy && m.target === e) nearest = Math.min(nearest, m.mesh.position.distanceToSquared(e.group.position));
  }
  return nearest;
}

/* enemy death/despawn: the pure clearLockIf decides the player's new lock (lockTarget = candidate,
   lockedTarget = promoted lock) */
/** @param {Enemy} e */
export function clearLocks(e) {
  const next = clearLockIf({ target: player.lockedTarget, candidate: player.lockTarget, progress: player.lockProgress }, e);
  player.lockedTarget = next.target;
  player.lockTarget = next.candidate;
  player.lockProgress = next.progress;
}

/** @param {Enemy} e */
function fireRivalSpecial(e) {
  const kind = rivalSpecialFor(e.shapeKey);
  if (e.group.userData.body) { e.group.userData.body.emissiveIntensity = 2.2; setTimeout(() => { if (e.group.userData.body) e.group.userData.body.emissiveIntensity = 1.0; }, 500); }
  if (kind === 'OVERDRIVE') { e.sprintTimer = 4; audio.special('F-22', e.group.position); }
  else if (kind === 'VOLLEY') { e._volley = 3; e._volleyT = 0; }
  else if (kind === 'FLARESTORM') { enemyFlares(e); enemyFlares(e); enemyFlares(e); }
  else if (kind === 'GHOST') { e._ghostT = 3; clearLocks(e); audio.special('F-35', e.group.position); }
}

const RIVAL_FLEE_SPEED = 625;
/* rival escape run: burn away from the player, flare against missiles, vanish past 5000u.
   It is all the rival does until it is gone or dead. */
/** @param {Enemy} e */
function updateRivalFlee(e, dt) {
  const away = t2.copy(e.group.position).sub(player.group.position);
  const dist = away.length();
  away.multiplyScalar(1 / Math.max(dist, 0.001)); away.y = Math.max(away.y, 0.05);
  if (e.group.position.y - terrainH(e.group.position.x, e.group.position.z) < 220) away.y = Math.max(away.y, 0.45);
  away.normalize();
  e.aimingPlayer = false;
  e.speed = lerp(e.speed, RIVAL_FLEE_SPEED, dt * 2);
  flyFighter(e, away, fwdQ(e.logicQuat, t3), 1.4, dt);
  animEngines(e.group, 1);
  e.trailT -= dt;
  if (e.trailT <= 0 && !e.isInCloud) { spawnTrail(e.group.position, 0xffb4b4, 0.4); e.trailT = 0.06; }
  e.flareCd -= dt;
  if (e.flareCd <= 0 && e.flareAmmo > 0 && nearestMissileSq(e) < Infinity) { enemyFlares(e); e.flareCd = 1.6; }
  updateMarker(e);
  tickHitFlash(e, dt, 0.14);
  if (dist > 5000) {
    e.alive = false;
    despawnEnemy(e);
    clearLocks(e);
    rivalEscaped({ missiles: run.pMissiles, gunKills: run.pGunKills, flares: run.pFlares, wingmen: wingmen.length });
    showBanner(tf('banner.rivalWithdraws', { name: e.callsign }));
  }
}

/* status effects for every enemy type (ticked before the per-type AI so a burn can finish a foe) */
/** @param {Enemy} e */
export function tickEnemyStatus(e, dt) {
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
const _patrolQ = new THREE.Quaternion();
export const STEALTH_CONE_HALF = 0.62;          // rad (~36°), half the angle of a patrol's scan cone
const STEALTH_SUSPICION_RISE = 0.9;      // per second with the player in the cone
const STEALTH_SUSPICION_DECAY = 0.4;     // per second out of sight
const STEALTH_SUSPICION_THRESHOLD = 1.0;
const STEALTH_INVESTIGATE_TIMEOUT = 4.0; // seconds
const STEALTH_INVESTIGATE_SPEED_MUL = 1.5;
/* STEALTH patrol (ADR-0006): sweeps a forward vision cone on its orbit and never fires. Cone LOS
   (e.coneLOS, 0..1) feeds the detection meter and raises e.suspicion; past the threshold it hunts
   e.lastSeen — re-acquiring LOS there blows cover (go loud), a timeout returns it to route.
   stealthConeLOS: planar angle from facing to player within cone + ring range → centred × close. */
/** @param {Enemy} e */
function stealthConeLOS(e) {
  const dx = player.group.position.x - e.group.position.x;
  const dz = player.group.position.z - e.group.position.z;
  const dist = Math.hypot(dx, dz);
  const range = e.detectR || 800;
  if (dist < 1 || dist > range) return 0;
  const fwd = fwdQ(e.logicQuat, t3);
  const fl = Math.hypot(fwd.x, fwd.z); if (fl < 1e-4) return 0;
  const ang = Math.acos(clamp((fwd.x * dx + fwd.z * dz) / (fl * dist), -1, 1));
  if (ang > STEALTH_CONE_HALF) return 0;
  const centred = 1 - ang / STEALTH_CONE_HALF;
  const close = 1 - dist / range;
  return clamp(centred * (0.4 + 0.6 * close), 0, 1);
}
/* RAIDER: a fighter with e.raid (an ally) flies inbound → strafe → extend runs on it; the pure raidMode
   drops it to 'engage' when the player threatens it. Returns true while raiding (normal AI skipped). */
const RAID_DMG = { truck: 2.3, transport: 1.45, outpost: 0.75, ship: 0.85 };   // per 0.2s strafe tick
/** @param {Enemy} e */
function updateRaider(e, dt) {
  let tg = e.raid;
  if (!tg || !tg.alive || tg.delivered) tg = e.raid = pickRaidTarget(e.group.position);
  if (!tg) { e.raid = null; e.raidMode = null; return false; }
  const tp = tg.group.position, ep = e.group.position;
  const dx = tp.x - ep.x, dz = tp.z - ep.z, dT = Math.hypot(dx, dz);
  const dP = ep.distanceTo(player.group.position);
  const hitAgo = e.lastHitT == null ? 99 : run.time - e.lastHitT;
  const pf = fwdOf(player.group, t4);   // player's nose on this raider? (~22° cone)
  const threatened = dP > 1 && ((ep.x - player.group.position.x) * pf.x + (ep.y - player.group.position.y) * pf.y + (ep.z - player.group.position.z) * pf.z) / dP > 0.93;
  const r = raidMode(e.raidMode || 'inbound', { dTarget: dT, dPlayer: dP, hitAgo: hitAgo, threatened: threatened, extendT: e.raidExtendT, dt: dt });
  e.raidMode = r.mode; e.raidExtendT = r.extendT;
  if (r.mode === 'engage') return false;
  e.aimingPlayer = false;
  const groundY = tg.air ? tp.y - 30 : Math.max(terrainH(tp.x, tp.z), SEA_LEVEL_Y);
  const desired = t2;
  if (r.mode === 'extend') {                       // pull off + climb
    desired.set(-dx / (dT || 1), 0.45, -dz / (dT || 1));
    e.speed = lerp(e.speed, 250, dt);
  } else if (r.mode === 'strafe') {                // shallow dive at the target
    desired.set(dx, (groundY + 30) - ep.y, dz).normalize();
    e.speed = lerp(e.speed, 235, dt);
  } else {                                          // inbound: toward a point above the target
    desired.set(dx, (groundY + 380) - ep.y, dz).normalize();
    e.speed = lerp(e.speed, 245, dt);
  }
  const agl = ep.y - terrainH(ep.x, ep.z);
  if (agl < 160) desired.y = Math.max(desired.y, 0.5);
  desired.normalize();
  const nf = flyFighter(e, desired, fwdQ(e.logicQuat, t3), 1.15, dt);
  animEngines(e.group, 0.85);
  e.trailT -= dt;
  if (e.trailT <= 0 && !e.isInCloud) { spawnTrail(ep, 0xffb4b4, 0.4); e.trailT = 0.06; }
  // strafe: tracers are visual; damage is deterministic while lined up and in range
  if (r.mode === 'strafe' && dT < 950) {
    const toT = t5.set(dx, groundY + 4 - ep.y, dz).normalize();
    if (nf.dot(toT) > 0.93) {
      e.raidFireCd = (e.raidFireCd || 0) - dt;
      if (e.raidFireCd <= 0) {
        e.raidFireCd = 0.2;
        spawnBullet(true, 4, 1.1, ep, nf, 12, toT, 1150);
        damageAlly(tg, (RAID_DMG[tg.kind] || 2) * DIFFS[settings.difficulty].dmg);
        if (Math.random() < 0.35) spawnSmoke(t1.set(tp.x + rand(-14, 14), tp.y + 4, tp.z + rand(-14, 14)), 0x3a3a3a, 0.8);
        audio.enemyGun(e.group.position);
      }
    }
  }
  updateMarker(e);
  tickHitFlash(e, dt, 0.14);
  return true;
}
/** @param {Enemy} e */
function updateStealthPatrol(e, dt) {
  e.aimingPlayer = false;
  if (e.suspicion == null) e.suspicion = 0;

  const los = stealthConeLOS(e);
  e.coneLOS = los;   // missions.js meter reads the max across live patrols
  if (los > 0) {
    e.suspicion = Math.min(2, e.suspicion + STEALTH_SUSPICION_RISE * dt);
    const ls = e.lastSeen || (e.lastSeen = { x: 0, y: 0, z: 0 });
    ls.x = player.group.position.x; ls.y = player.group.position.y; ls.z = player.group.position.z;
  } else {
    e.suspicion = Math.max(0, e.suspicion - STEALTH_SUSPICION_DECAY * dt);
  }

  if (!e.investigating && e.suspicion >= STEALTH_SUSPICION_THRESHOLD && e.lastSeen) {
    e.investigating = true; e.investigateT = STEALTH_INVESTIGATE_TIMEOUT;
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
    _patrolQ.setFromAxisAngle(UPV, clamp(dA, -1.4 * dt, 1.4 * dt));
    e.group.quaternion.premultiply(_patrolQ); e.logicQuat.premultiply(_patrolQ);
  } else {
    _patrolQ.setFromAxisAngle(UPV, (e.orbitSign || 1) * 0.16 * dt);
    e.group.quaternion.premultiply(_patrolQ); e.logicQuat.premultiply(_patrolQ);
  }
  const spd = (e.patrolSpeed || 300) * (e.investigating ? STEALTH_INVESTIGATE_SPEED_MUL : 1);
  const fwd = fwdQ(e.logicQuat, t3);
  e.group.position.addScaledVector(fwd, spd * dt);
  const ay = (e.patrolAlt || 1100) - e.group.position.y;
  e.group.position.y += clamp(ay, -120, 120) * dt;
  animEngines(e.group, e.investigating ? 0.85 : 0.55);
  updateMarker(e);
}
/* reused inputs for the pure per-frame deciders (none retain their input) */
const _tacIn = { dist: 0, incoming: false, archetype: 'duelist', lockedByPlayer: false, prefRange: 0, nearRange: 0 };
const _jinkIn = { lockedByPlayer: false, jinkCd: 0 };
const _aimIn = { ang: 0, dist: 0, gunCone: 0, gunRange: 0, engaged: true, canSee: false };
const _evadeState = { lastEvade: undefined, flares: 0 }, _evadeThreat = { lockProgress: 0, missileDist: Infinity };
/** @param {Enemy} e */
export function updateEnemy(e, dt) {
  if (e.track) return moveRangeTarget(e, dt);
  if (e.type === 'ground') { updateGround(e, dt); return; }
  if (e.type === 'drone') { updateDrone(e, dt); return; }
  if (e.type === 'bomber') { updateBomber(e, dt); return; }
  if (e.patrol && !game.stealthBlown) { updateStealthPatrol(e, dt); return; }
  if (e.raid && updateRaider(e, dt)) return;
  if (applyFormationSteer(e, dt)) return;
  if (e.rival) {
    if (!e.fleeing && e.hp / e.maxHp < 0.2) { e.fleeing = true; showBanner(tf('banner.rivalBreaksOff', { name: e.callsign })); }
    if (e._ghostT > 0) e._ghostT -= dt;
    e.marker.visible = !(e._ghostT > 0);
    if (e.fleeing) return updateRivalFlee(e, dt);
    e.rivalSpCd -= dt;
    if (e.rivalSpCd <= 0) { e.rivalSpCd = 12; fireRivalSpecial(e); }
    if (e._volley > 0) {
      e._volleyT -= dt;
      if (e._volleyT <= 0 && e.missileAmmo > 0) {
        const dir = t1.copy(player.group.position).sub(e.group.position).normalize();
        spawnMissile(t2.copy(e.group.position), dir, null, true, 1);
        e._volley--; e._volleyT = 0.3; audio.missile(false, e.group.position);
      }
    }
  }
  const toP = t1.copy(player.group.position).sub(e.group.position);
  const dist = toP.length();
  toP.multiplyScalar(1 / Math.max(dist, 0.001));
  const fwd = fwdQ(e.logicQuat, t3);
  animEngines(e.group, clamp((e.speed || 480) / 700, 0.35, 1));

  const prev = e.state;
  const missileSq = nearestMissileSq(e);
  const incoming = missileSq < 640000;
  if (e.elite && !e.desprintUsed && e.hp / e.maxHp < 0.3) { e.desprintUsed = true; e.sprintTimer = 2.5; e.orbitSign *= -1; }
  if (e.elite && e.flareCd <= 0 && e.flareAmmo > 0 && missileSq < (e.flareWall ? 1800 * 1800 : 1200 * 1200)) { enemyFlares(e); e.flareCd = 2.0; }
  applyEvade(e, dt, missileSq);
  e.jinkCd -= dt;
  const lockedByPlayer = (player.lockTarget === e) || (player.lockedTarget === e);
  if (e.archetype === 'pincer') {
    // lazy pairing (enemies spawn one at a time): link with a partnerless pincer, bracket via opposite orbit sign
    if (!e.pincerPartner || !e.pincerPartner.alive) {
      e.pincerPartner = null;
      for (let i = 0; i < enemies.length; i++) { const o = enemies[i]; if (o !== e && o.alive && o.type === 'fighter' && o.archetype === 'pincer' && (!o.pincerPartner || !o.pincerPartner.alive)) { e.pincerPartner = o; o.pincerPartner = e; break; } }
    }
    if (e.pincerPartner && e.pincerPartner.alive) e.orbitSign = pincerSign(e.pincerPartner.orbitSign);
  } else if (e.archetype === 'decoy' && lockedByPlayer && e.flareCd <= 0 && e.flareAmmo > 0) {
    // decoy pops chaff the moment it's locked, not only when a missile is inbound
    enemyFlares(e); e.flareCd = 2.3;
  }
  const PREF = e.type === 'boss' ? 1700 : 1250;
  const NEAR = e.type === 'boss' ? 1150 : 760;
  const ti = _tacIn; ti.dist = dist; ti.incoming = incoming; ti.archetype = e.archetype; ti.lockedByPlayer = lockedByPlayer; ti.prefRange = PREF; ti.nearRange = NEAR;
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
    const rangeErr = clamp((dist - PREF) / PREF, -1, 1);
    t4.copy(toP).multiplyScalar(tracking ? Math.max(rangeErr, -0.15) : rangeErr);
    t5.copy(toP).cross(UPV).multiplyScalar(e.orbitSign * (tracking ? 0.3 : 1));
    desired.copy(t4).add(t5).normalize();
    const lead = interceptPoint(e.group.position, player.group.position, player.vel, 1400, tLead);
    if (lead) { tA.copy(lead).sub(e.group.position).normalize(); desired.lerp(tA, tracking ? 0.8 : 0.25).normalize(); }
    e.speed = lerp(e.speed, tracking ? (e.type === 'boss' ? 200 : 226) : (e.type === 'boss' ? 178 : 198), dt);
  }
  const agl = e.group.position.y - terrainH(e.group.position.x, e.group.position.z);
  if (agl < 220) desired.y = Math.max(desired.y, 0.45);
  // campaign boss: phase 1 is applied lazily here (bossEnterPhase only fires on crossing 2/3)
  if (e._phaseCfg) {
    if (e.phase === 1 && !e.phaseState) bossApplyPhase(e, 1);
    bossPatternSteer(e, dt, desired, toP, dist, lockedByPlayer);
  }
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
  if (e.elite && e.sprintTimer > 0) { e.sprintTimer -= dt; e.speed = lerp(e.speed, 340, dt * 2.5); }

  const nf = flyFighter(e, desired, fwd, turnMul, dt);
  e.trailT -= dt;
  if (e.trailT <= 0 && !e.isInCloud && e.speed > 160) { spawnTrail(e.group.position, e.type === 'boss' ? 0xff9adf : 0xffb4b4, 0.4); e.trailT = 0.06; }
  updateMarker(e);

  if (e.group.userData.ring) e.group.userData.ring.rotation.z += dt * 2;
  tickHitFlash(e, dt, 0.14);

  const scrambled = (player.empBurst > 0 && e.group.position.distanceToSquared(player.group.position) < 1960000) || (e.stun > 0);
  if (scrambled) { e.fireCd = Math.max(e.fireCd, 1.4); e.missileCd = Math.max(e.missileCd, 3); }
  const jammed = player.jammer > 0;

  const visible = !player.stealth;
  e.aimingPlayer = false;
  if (e.state === 'engage' && visible && !scrambled) {
    const ang = nf.angleTo(toP);
    const df = DIFFS[settings.difficulty].fire, dms = DIFFS[settings.difficulty].missile;
    const enr = e.phase >= 3 ? 0.42 : e.phase >= 2 ? 0.55 : 1;   // boss phases tighten fire cadence
    e.fireCd -= dt;
    const gunCone = e.gunRun > 0 ? 0.34 : 0.24;
    const gunRange = e.type === 'boss' ? 2200 : 1750;
    const ai = _aimIn; ai.ang = ang; ai.dist = dist; ai.gunCone = gunCone; ai.gunRange = gunRange; ai.canSee = visible;
    e.aimingPlayer = enemyIsAimingPlayer(ai);
    if (ang < gunCone && dist < gunRange && e.fireCd <= 0 && e.bulletAmmo > 0) {
      const wm = (wingmen.length && Math.random() < (e.headhunter ? 0.75 : 0.34)) ? firstAliveWingman() : null;
      enemyFireGun(e, wm);
      if (e.type === 'boss') { enemyFireGun(e); enemyFireGun(e); }
      else if (e.elite && e.gunRun > 0 && dist < 900) { enemyFireGun(e); }
      e.fireCd = (e.type === 'boss' ? rand(0.24, 0.5) : (e.gunRun > 0 ? rand(0.14, 0.26) : rand(0.4, 0.75))) * df * enr * (e.aggressive ? 0.78 : 1);
    }
    // jamming shuts down launches
    e.missileCd -= dt;
    const cap = e.type === 'boss' ? 8 : 6;
    const mslRange = e.type === 'boss' ? 3000 : 2600;
    if (!jammed && dist < mslRange && dist > 360 && ang < 0.6 && e.missileCd <= 0 && e.missileAmmo > 0 && activeEnemyMissiles() < cap) {
      enemyFireMissile(e);
      if (e.type === 'boss') { enemyFireMissile(e); if (e.phase >= 2) enemyFireMissile(e); if (e.phase >= 3) enemyFireMissile(e); }
      else if (e.campaignBoss) { if (e.phase >= 2) enemyFireMissile(e); for (let k = 0; k < ((e.phaseState && e.phaseState.extraMissiles) || 0) / 2; k++) enemyFireMissile(e); }
      e.missileCd = (e.type === 'boss' ? rand(3.5, 6) : rand(5, 9)) * dms * enr;
    }
  }
  if (e.type === 'boss' && !(e.stun > 0)) updateBossSpecials(e, dt, dist);
}

/* campaign boss: e.phaseState.pattern/flags bias the already-computed `desired`. Only touches scratch
   tA, which updateEnemy no longer reads after this call. */
/** @param {Enemy} e */
function bossPatternSteer(e, dt, desired, toP, dist, lockedByPlayer) {
  const pat = e.phaseState ? e.phaseState.pattern : null;
  if (pat === 'standoff') {
    // BVR: refuse the gun merge
    if (dist < 2400) { desired.copy(e.group.position).sub(player.group.position).normalize(); desired.y += 0.05; desired.normalize(); }
  } else if (pat === 'headOn') {
    const lead = interceptPoint(e.group.position, player.group.position, player.vel, 1400, tLead);
    if (lead) { tA.copy(lead).sub(e.group.position).normalize(); desired.lerp(tA, 0.85).normalize(); }
    else { desired.lerp(toP, 0.85).normalize(); }
    e.speed = lerp(e.speed, 300, dt);
  } else if (pat === 'dive') {
    // climb to a perch, then dive (hysteresis so it commits)
    const agl = e.group.position.y - terrainH(e.group.position.x, e.group.position.z);
    if (!e._diving && agl > 2000) e._diving = true;
    else if (e._diving && agl < 700) e._diving = false;
    if (e._diving) { desired.copy(toP); desired.y = Math.min(desired.y, -0.55); desired.normalize(); e.speed = lerp(e.speed, 320, dt); }
    else { desired.y = Math.max(desired.y, 0.6); desired.normalize(); e.speed = lerp(e.speed, 230, dt); }
  }
  const flags = e.phaseState ? e.phaseState.flags : null;
  if (flags && flags.length) {
    if (flags.indexOf('chaff') >= 0) {
      e._chaffCd = (e._chaffCd || 0) - dt;
      if (e._chaffCd <= 0 && e.flareAmmo > 0) { enemyFlares(e); e._chaffCd = 1.8; }
    }
    // mirror: on lock, cycle 3 canned reactions, each also flipping into a _jinkT break
    if (flags.indexOf('mirror') >= 0) {
      e._mirrorCd = (e._mirrorCd || 0) - dt;
      if (lockedByPlayer && e._mirrorCd <= 0) {
        e._mirrorCd = 2.4;
        e._mirrorMove = ((e._mirrorMove || 0) + 1) % 3;   // 0=break left/right, 1=hard break + dump chaff, 2=extend
        e.orbitSign = -e.orbitSign;
        e._jinkT = 0.5;
        if (e._mirrorMove === 1 && e.flareAmmo > 0) enemyFlares(e);
        else if (e._mirrorMove === 2) { desired.copy(e.group.position).sub(player.group.position).normalize(); desired.y += 0.04; desired.normalize(); }
      }
    }
  }
}

/** @param {Enemy} e */
function updateBomber(e, dt) {
  if (e.raid) {   // raiding bomber: bore in on the ally, release a stick over it, then egress
    const tg = (e.raid.alive && !e.raid.delivered) ? e.raid : pickRaidTarget(e.group.position);
    e.raid = tg || null;
    if (tg && !e.bombed) {
      const dx = tg.group.position.x - e.group.position.x, dz = tg.group.position.z - e.group.position.z;
      const dh = Math.hypot(dx, dz);
      e.escapeDir.set(dx / (dh || 1), 0, dz / (dh || 1));
      e.raidDist = dh;
      if (dh < 230 + e.speed * 0.9) { e.bombed = true; dropBombs(e, tg); }   // lead the release by ~0.9s of travel
    }
  }
  const desired = t2.copy(e.escapeDir);
  const agl = e.group.position.y - terrainH(e.group.position.x, e.group.position.z);
  if (agl < 320) desired.y = Math.max(desired.y, 0.18);
  desired.normalize();
  dirToQuat(desired, q1);
  const pf = fwdQ(e.logicQuat, t4);   // heading BEFORE the turn — bank follows the turn rate
  e.logicQuat.rotateTowards(q1, 0.5 * dt * (e.stun > 0 ? 0.35 : 1));
  const nf = fwdQ(e.logicQuat, t3);
  const cross = t5.copy(pf).cross(nf);
  e.bank = damp(e.bank, clamp(-cross.y / Math.max(dt, 1e-3) * 0.9, -0.5, 0.5), 3, dt);   // ~0.45 rad at the 0.5 rad/s max turn
  q2.setFromAxisAngle(ZAX, e.bank);
  e.group.quaternion.copy(e.logicQuat).multiply(q2);
  moveEnemy(e, nf, dt);
  e.trailT -= dt;
  if (e.trailT <= 0 && !e.isInCloud) { spawnTrail(e.group.position, 0xffd0a0, 0.45); e.trailT = 0.05; }
  updateMarker(e);
  tickHitFlash(e, dt, 0.08);
  const d = e.group.position.distanceTo(player.group.position);
  const canShoot = !player.stealth && player.empBurst <= 0 && !(e.stun > 0);
  if (d < 1500 && canShoot && e.bulletAmmo > 0) { e.fireCd -= dt; if (e.fireCd <= 0) { enemyFireGun(e); e.fireCd = rand(0.5, 1.0) * DIFFS[settings.difficulty].fire; } }
  e.missileCd -= dt;
  if (d < 2600 && canShoot && player.jammer <= 0 && e.missileAmmo > 0 && e.missileCd <= 0 && activeEnemyMissiles() < 6) {
    const dir = t1.copy(player.group.position).sub(e.group.position).normalize();
    spawnMissile(e.group.position, dir, null, true, 1); e.missileAmmo--; audio.missile(false, e.group.position);
    e.missileCd = rand(4, 7) * DIFFS[settings.difficulty].missile;
  }
  if (nearestMissileSq(e) < 640000) { e.flareCd -= dt; if (e.flareCd <= 0 && e.flareAmmo > 0) { enemyFlares(e); e.flareCd = 2.2; } }
  if (e.group.position.distanceToSquared(e.spawnPos) > 144000000) {
    e.alive = false; despawnEnemy(e);
    clearLocks(e);
    if (!e.bombed) showBanner(t('banner.bomberEscaped'));
  }
}
function radarUp() { for (let i = 0; i < enemies.length; i++) { const e = enemies[i]; if (e.alive && e.type === 'ground' && e.gkind === 'radar') return true; } return false; }
/** @param {Enemy} e */
function updateGround(e, dt) {
  const tur = e.group.userData.turret;
  if (tur) {   // yaw-only traverse to face the player (Blender units turn the turret; box units the whole group)
    const pp = player.group.position, gp = e.group.position, a = Math.atan2(pp.x - gp.x, pp.z - gp.z);
    if (e.group.userData.unitGLB) tur.rotation.y = a + Math.PI - e.group.rotation.y;   // model forward is -Z
    else e.group.rotation.set(0, a, 0);
  }
  const d = e.group.position.distanceTo(player.group.position);
  if (e.gkind === 'radar') {
    if (e.group.userData.dish) e.group.userData.dish.rotation.y += dt * 1.2;
  } else if (e.gkind === 'truck') {
    if (!e.truckDir) e.truckDir = new THREE.Vector3(rand(-1, 1), 0, rand(-1, 1)).normalize();
    e.group.position.addScaledVector(e.truckDir, dt * (e.convoy ? (e.convoySpeed || 46) : 28));
    e.group.position.y = Math.max(terrainH(e.group.position.x, e.group.position.z), surfaceH(e.group.position.x, e.group.position.z));
    if (e.convoy && d > 7800) {   // escaped
      e.alive = false; despawnEnemy(e);
      clearLocks(e);
      showBanner(t('banner.convoyEscaped'));
      return;
    }
  } else if (e.gkind === 'aaa') {
    e.missileCd -= dt;          // reused as the flak timer
    if (d < 1500 && player.group.position.y - e.group.position.y < 1100 && e.missileCd <= 0) {
      e.missileCd = rand(1.1, 1.8);
      flakBurst(e);
    }
  } else {   // 'sam' — radar-boosted when a radar station is alive
    const boosted = radarUp();
    const range = boosted ? 4800 : 3200;
    e.missileCd -= dt;
    if (d < range && !player.stealth && player.empBurst <= 0 && player.jammer <= 0 && !(e.stun > 0) && e.missileCd <= 0 && e.missileAmmo > 0 && activeEnemyMissiles() < 5) {
      const dir = t1.copy(player.group.position).sub(e.group.position).normalize(); dir.y = Math.max(dir.y, 0.35); dir.normalize();
      spawnMissile(t2.copy(e.group.position).setY(e.group.position.y + 9), dir, null, true, 1);
      missiles[missiles.length - 1].fromGround = true;
      e.missileAmmo--; e.missileCd = rand(5, 9) * (boosted ? 0.7 : 1); audio.missile(false, e.group.position);
    }
  }
  tickHitFlash(e, dt, 0.1);
  updateMarker(e);
}
/** @param {Enemy} e */
function flakBurst(e) {
  // proximity burst near the player's predicted position
  const aim = t1.copy(player.group.position).addScaledVector(player.vel, rand(0.4, 0.9));
  aim.x += rand(-90, 90); aim.y += rand(-70, 70); aim.z += rand(-90, 90);
  if (flipReady('flak')) {   // dark airburst, not a full fireball
    audio.explode(false, aim);
    spawnFlip('flak', aim, rand(90, 120), 0.6, null, null, 40);
    const f = particleSprite(glowTex(), true, false, 0xffc070, 0.8);
    f.position.copy(aim); f.scale.setScalar(40); scene.add(f);
    particles.push({ mesh: f, life: 0.12, max: 0.12, type: 'flash', grow: 160 });
  } else explode(aim, false);
  const d2 = aim.distanceToSquared(player.group.position);
  if (d2 < 120 * 120) damagePlayer(rand(5, 9) * (1 - Math.sqrt(d2) / 120), aim);
}

/* kamikaze drone: homes in and detonates on contact; cloak / EMP break its tracking */
/** @param {Enemy} e */
function updateDrone(e, dt) {
  const toP = t1.copy(player.group.position).sub(e.group.position);
  const dist = toP.length(); toP.multiplyScalar(1 / Math.max(dist, 0.001));
  const u = e.group.userData;

  const scrambled = (player.empBurst > 0 && e.group.position.distanceToSquared(player.group.position) < 1960000) || (e.stun > 0);
  const canSee = !player.stealth && !scrambled;
  e.speed = lerp(e.speed, canSee ? 320 : 70, dt * (canSee ? 0.9 : 1.6));

  let desired = t2;
  if (canSee) {
    desired.copy(toP);
    const wob = Math.sin(run.time * 4 + (e.wob || 0)) * 0.14;   // light weave so a swarm fans out
    t5.copy(toP).cross(UPV).multiplyScalar(wob); desired.add(t5).normalize();
  } else {
    desired.copy(fwdQ(e.logicQuat, t3)); desired.y += 0.02;
  }
  const agl = e.group.position.y - terrainH(e.group.position.x, e.group.position.z);
  if (agl < 120) desired.y = Math.max(desired.y, 0.4);
  desired.normalize();

  dirToQuat(desired, q1);
  e.logicQuat.rotateTowards(q1, e.turnRate * dt);
  const nf = fwdQ(e.logicQuat, t4);
  e.group.quaternion.copy(e.logicQuat);
  moveEnemy(e, nf, dt);

  e.trailT -= dt;
  if (e.trailT <= 0 && !e.isInCloud) { spawnTrail(e.group.position, 0xff5a3a, 0.5); e.trailT = 0.04; }
  if (u.shell) u.shell.rotation.y += dt * 5;
  const pulse = Math.sin(run.time * 20 + (e.wob || 0));   // core + glow throb in phase
  if (u.core) u.core.material.emissiveIntensity = 1.2 + 0.6 * pulse;
  if (u.glow) u.glow.material.opacity = 0.6 + 0.35 * pulse;
  tickHitFlash(e, dt, 0.2);

  if (canSee && player.invuln <= 0 && dist < 36) {
    damagePlayer(16, e.group.position);
    e.alive = false; explode(e.group.position, false);
    clearLocks(e);
    return;
  }
  // lifetime self-destruct so drones can never soft-lock a wave
  e.droneLife -= dt;
  if (e.droneLife <= 0) {
    e.alive = false; explode(e.group.position, false);
    clearLocks(e);
  }
}
/** @param {Enemy} e */
function enemyFireGun(e, aimObj = null) {
  if (e.bulletAmmo <= 0) return;
  e.bulletAmmo--;
  let aimPos;
  if (aimObj && aimObj.alive) { aimPos = interceptPoint(e.group.position, aimObj.group.position, aimObj.vel, 1100, tLead) || aimObj.group.position; }
  else if (decoys.length && Math.random() < 0.6) { aimPos = decoys[(Math.random() * decoys.length) | 0].mesh.position; }
  else { aimPos = interceptPoint(e.group.position, player.group.position, player.vel, 1100, tLead) || player.group.position; }
  const dir = t1.copy(aimPos).sub(e.group.position).normalize();
  dir.x += rand(-0.03, 0.03); dir.y += rand(-0.03, 0.03); dir.normalize();
  spawnBullet(true, e.type === 'boss' ? 6 : aimObj && e.headhunter ? 6 : 4, 2.2, e.group.position, fwdQ(e.logicQuat, t2), 12, dir, 1150);
  audio.enemyGun(e.group.position);
}
/** @param {Enemy} e */
function enemyFireMissile(e) { if (e.missileAmmo <= 0) return; e.missileAmmo--; spawnMissile(e.group.position, fwdQ(e.logicQuat, t1), null, true, 1); audio.missile(false, e.group.position); }
/** @param {Enemy} e */
function enemyFlares(e) {
  if (e.flareAmmo <= 0) return;
  const n = Math.min(2, e.flareAmmo); e.flareAmmo -= n;
  spawnEnemyFlares(e, n, 50);
}
/** @param {Enemy} e */
function spawnEnemyFlares(e, n, spread) {
  audio.flare(e.group.position);
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(ASSET.flareGeo, ASSET.flareMat); m.position.copy(e.group.position); scene.add(m);
    flares.push({ mesh: m, vel: new THREE.Vector3(rand(-spread, spread), rand(-30, -90), rand(-spread, spread)), life: 3, owner: 'enemy' });
  }
}

/* reaction to being locked or shot at (fighters + boss): the pure evadeDecision picks a break-turn —
   via _jinkT, so no turnRate write fights the boss-phase ramp — or a flare from the finite e.flares pool */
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
const FORMATION_LEAD = 320;
/* formation FOLLOWER (e.formation; leaders have none) holds a leader-relative slot until formationBreak,
   then flies normal AI for good. Returns true while holding — it then runs updateEnemy's post-movement
   housekeeping (marker/ring/hit-flash) itself. */
/** @param {Enemy} e */
function applyFormationSteer(e, dt) {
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
  if (e.group.userData.ring) e.group.userData.ring.rotation.z += dt * 2;
  tickHitFlash(e, dt, 0.14);
  animEngines(e.group, 0.7);
  updateMarker(e);
  e.aimingPlayer = false;
  return true;
}
