/* SKYSTRIKE — player.js: builds the player for a run: jet, starting numbers and the jet's passive. */
import * as THREE from '../vendor/three.module.min.js';
import { JETS, jetStats } from './roster.js';
import { DIFFS, settings } from './prefs.js';
import { player, setPlayer } from './state.js';
import { glowTex, scene, terrainH } from './engine.js';
import { SHAPES } from './airframes.js';
import { buildJetOrGLTF } from './models.js';
import { jetPaint } from './meta.js';
import { SPECIALS, specialSlot } from './specials.js';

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
    special: specialSlot(j.id),                       // slot 1: the jet's own (empty on FT-1)
    special2: specialSlot(null),                      // slot 2: startGame fills from the saved equip

    damageFlash: 0, shake: 0, hurtDir: null, hurtT: 0,
    incoming: false, _gpwsT: 0, _missT: 0, _lockT: 0, _trailT: 0, _look: null, _lbPrev: false, _wakeT: 0,
  });
  SPECIALS[j.id]?.passive(player);
  if (player.hpMul) player.hp = player.maxHp = Math.round(player.maxHp * player.hpMul);
  mesh.position.set(0, terrainH(0, 3200) + 950, 3200);
  mesh.quaternion.identity();
}
