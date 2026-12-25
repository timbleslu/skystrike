/* SKYSTRIKE — player.js: builds the player for a run: jet, starting numbers and the jet's passive. */
import * as THREE from '../vendor/three.module.min.js';
import { JETS, jetStats } from './roster.js';
import { DIFFS, settings } from './prefs.js';
import { player, setPlayer } from './state.js';
import { glowTex, scene, terrainH } from './engine.js';
import { SHAPES } from './airframes.js';
import { buildJetOrGLTF } from './models.js';
import { jetPaint } from './meta.js';
import { SPECIAL_CD } from './combat.js';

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
