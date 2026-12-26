/* SKYSTRIKE — player.js: the player's jet: what it starts a run with, and how it flies by what `pilot` asks for. */
import * as THREE from '../vendor/three.module.min.js';
import { aimAssistCfg, aimAssistStep, clamp, damp, floorH, heatStep, lerp, STEER, steerCommand, terrainH, TWO_PI, weeklyEffectsFor } from './core.js';
import { dice } from './random.js';
import { JETS, jetStats } from './roster.js';
import { DIFFS, settings } from './prefs.js';
import { packRuntime } from './content-packs.js';
import { game, missiles, mission, pilot, player, run, setPlayer } from './state.js';
import { fwdOf, placeAt, q1, q2, rightOf, t1, t2, t3, t4, tLead, upOf, UPV, ZAX } from './vec.js';
import { cue, sound } from './cues.js';
import { inCloud } from './weather.js';
import { blastEnemies, fireGun, interceptPoint, pickGunTarget, updateLockOn } from './combat.js';
import { coolSpecial, SPECIALS, specialSlot } from './specials.js';

export function createPlayer(idx) {
  const j = JETS[idx], st = jetStats(j);
  const maxHp = Math.round(st.maxHp * DIFFS[run.rules.difficulty].hp);
  const maxShield = Math.round(36 + j.armor * 3);
  setPlayer({
    jet: j, stats: st, group: placeAt(new THREE.Vector3(0, terrainH(0, 3200) + 950, 3200)),
    vel: new THREE.Vector3(0, 0, -1), speed: st.minSpeed * 1.5, throttle: 0.6,
    pitchRate: 0, yawRate: 0, rollRate: 0,
    hp: maxHp, maxHp: maxHp, shield: maxShield, maxShield: maxShield, shieldT: 0,
    flares: 10, missiles: st.missiles, bullets: 800,
    maxFlares: 10, maxMissiles: Math.max(40, st.missiles), maxBullets: 800,
    lockedTarget: null, lockTarget: null, lockProgress: 0,
    gunCd: 0, missileCd: 0, flareCd: 0, gunHeat: 0, gunLocked: false,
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
    special2: specialSlot(null),                      // slot 2: startFight fills it with the one the pilot chose

    incoming: false, acquiring: false, barrelRoll: null,
  });
  SPECIALS[j.id]?.passive(player);
  if (player.hpMul) player.hp = player.maxHp = Math.round(player.maxHp * player.hpMul);
}

/* The Weekly's modifiers: fixed weapon stocks, slower turns, more aces. */
/** @param {Player} p */
export function applyWeekly(p, { mods, wavePlan }) {
  const fx = weeklyEffectsFor(mods, packRuntime.modPool);
  p._weeklyMods = mods;
  p._weeklyEffects = fx;
  p._weeklyAces = fx.extraAces || 0;
  p._weeklyWavePlan = wavePlan;
  capWeeklyAmmo(p, true);
  p.turnMul *= fx.turnMul ?? 1;
}
// Tech purchases reapply caps without replenishing spent ammunition.
/** @param {Player} p */
export function capWeeklyAmmo(p, refill = false) {
  const fx = p._weeklyEffects;
  if (!fx) return;
  for (const [stock, max] of [['flares', 'maxFlares'], ['missiles', 'maxMissiles']]) {
    if (fx[stock] == null) continue;
    p[max] = fx[stock];
    p[stock] = refill ? p[max] : Math.min(p[stock], p[max]);
  }
}

/* ---------------- one step of the flight ---------------- */

const TIMERS = ['overdrive', 'empBurst', 'stealthField', 'invuln', 'jammer', 'slow', 'vectorSurge', 'firingT'];
const ROLL = { time: 0.65, cooldown: 6, invuln: 0.4 };   // the barrel roll, in seconds
const BORDER = 12000, CEILING = 5200, EDGE_TURN = 0.9;   // metres, and radians per second
const aimT1 = new THREE.Vector3(), aimT2 = new THREE.Vector3(), aimT3 = new THREE.Vector3();
const turn = new THREE.Euler();

/* Everything the player's jet does in one step, by what `pilot` asks for. */
export function updatePlayer(dt) {
  coolDown(dt);
  const agility = player.stats.turnRate * settings.controlSensitivity * player.turnMul * (player.vectorSurge > 0 ? 1.85 : 1);   // radians per second
  steer(agility, dt);
  if (settings.aimAssist && !player.noCannon && game.barrelRollAnim <= 0) leanToTarget(dt);
  moveOn(dt);
  stayInside(agility, dt);
  player.stealth = player.stealthField > 0 || inCloud(player.group.position);
  player.pulling = (player.highG || Math.abs(player.pitchRate) > agility * 0.8) && player.speed > 240;
  holdTrigger(dt);
  updateLockOn(dt);
  if (player.vectorSurge > 0) {   // VECTOR SURGE: the plasma wake guts anything it cuts close past, and missiles keep losing their lock
    for (const m of missiles) if (m.enemy && dice() < 0.6) m.decoyed = true;
    blastEnemies(player.group.position, 38000, 110 * dt, null, true);
  }
  player.incoming = missiles.some(m => m.enemy);
}

function coolDown(dt) {
  player.gunCd -= dt; player.missileCd -= dt; player.flareCd -= dt;
  for (const timer of TIMERS) if (player[timer] > 0) player[timer] -= dt;
  if (game.barrelRollCooldown > 0) game.barrelRollCooldown -= dt;
  if (game.barrelRollAnim > 0) game.barrelRollAnim -= dt;
  if (player.frenzy > 0) player.frenzy = Math.max(0, player.frenzy - dt);
  coolSpecial(player.special, 1, dt);
  coolSpecial(player.special2, 2, dt);
  if (player.comboTimer > 0) { player.comboTimer -= dt; if (player.comboTimer <= 0) player.combo = 0; }
  if (player.shieldT > 0) player.shieldT -= dt;
  else if (player.shield < player.maxShield) player.shield = Math.min(player.maxShield, player.shield + 16 * player.shieldRegenMul * dt);
}

/* ---------------- steering ---------------- */

function steer(agility, dt) {
  const { quaternion } = player.group, right = rightOf(player.group, t1), up = upOf(player.group, t2);
  const bank = Math.atan2(-right.y, up.y);   // + = banked right, like the stick
  const stick = steerCommand(settings.controlScheme, pilot.stick, bank, STEER);
  const pitch = clamp(pilot.pitch - stick.pitchCmd, -1, 1), roll = clamp(pilot.roll - stick.rollCmd, -1, 1);
  if (pilot.barrelRoll) startBarrelRoll(roll < 0 ? -1 : 1);
  player.highG = pilot.brake && pitch > 0.5;

  player.pitchRate = damp(player.pitchRate, pitch * agility * (player.highG ? 2 : 1), player.vectorSurge > 0 ? 6.5 : 4.5, dt);
  player.rollRate = damp(player.rollRate, roll * agility * 1.6, 5.5, dt);
  player.yawRate = damp(player.yawRate, pilot.pointing ? 0 : pilot.yaw * agility * 0.5, 4.5, dt);
  if (game.barrelRollAnim > 0) return barrelRoll();
  if (player.barrelRoll) {   // it has just ended: exactly the attitude it began with, and nothing else in this step
    quaternion.copy(player.barrelRoll.from);
    player.barrelRoll = null;
    player.rollRate = player.pitchRate = player.yawRate = 0;
    return;
  }
  if (pilot.pointing) return flyToward(clamp(pilot.stick.roll - pilot.yaw, -1, 1), pitch, bank, agility, dt);
  quaternion.multiply(q1.setFromEuler(turn.set(player.pitchRate * dt, player.yawRate * dt, player.rollRate * dt, 'XYZ')));
  // 'auto' scheme: world-up yaw ∝ bank, decoupled from pitch so diagonals work
  const yaw = settings.controlScheme === 'auto' ? -STEER.autoYawGain * Math.sin(bank) * agility * dt : 0;
  if (yaw) quaternion.premultiply(q2.setFromAxisAngle(UPV, yaw));
}

/* Touch stick, mouse and tilt: `right` and `up`, -1 to 1, say where the pilot points. Pitch turns about the horizon and yaw about
   the world's axis, so steering is the same at any bank and never flips upside down. The wings bank into the turn and level again. */
function flyToward(right, up, bank, agility, dt) {
  const { quaternion } = player.group;
  player.yawRate = damp(player.yawRate, right * agility * 1.15, 6, dt);
  player.pitchRate = damp(player.pitchRate, up * agility, 5.5, dt);
  const horizon = t4.copy(fwdOf(player.group, t3)).cross(UPV);
  if (horizon.lengthSq() < 1e-5) rightOf(player.group, horizon);   // straight up or down there is no horizon
  quaternion.premultiply(q1.setFromAxisAngle(horizon.normalize(), player.pitchRate * dt));
  quaternion.premultiply(q2.setFromAxisAngle(UPV, -player.yawRate * dt));
  const level = clamp((right * STEER.autoMaxBank - bank) * STEER.bankGain, -8, 8) * dt;
  quaternion.multiply(q1.setFromAxisAngle(ZAX, -level));
  player.rollRate = -level / Math.max(dt, 1e-4);
}

function startBarrelRoll(side) {
  pilot.barrelRoll = false;
  player.barrelRoll = { from: player.group.quaternion.clone(), side };
  game.barrelRollAnim = ROLL.time;
  game.barrelRollCooldown = ROLL.cooldown;
  player.invuln = Math.max(player.invuln, ROLL.invuln);
  sound.roll();
  cue.haptic(80);
  cue.banner('banner.evade');
}
/* One full turn, measured from where it began: heading and pitch come out unchanged. Nothing can hurt the jet until it is over. */
function barrelRoll() {
  const { from, side } = player.barrelRoll, done = clamp(1 - game.barrelRollAnim / ROLL.time, 0, 1);
  player.group.quaternion.copy(from).multiply(q1.setFromAxisAngle(ZAX, side * done * TWO_PI));
  player.rollRate = side * (TWO_PI / ROLL.time);
  player.invuln = Math.max(player.invuln, game.barrelRollAnim);
}

/* AIM ASSIST: a gentle, limited turn toward the point the gun sight shows. */
function leanToTarget(dt) {
  const target = pickGunTarget(), pos = player.group.position;
  if (!target) return;
  const busy = pilot.pitch || pilot.roll || pilot.yaw || Math.hypot(pilot.stick.pitch, pilot.stick.roll) > 0.12;
  const drift = aimT1.copy(target.vel).addScaledVector(player.vel, -0.9);   // rounds inherit 0.9 of the jet's speed
  const lead = interceptPoint(pos, target.group.position, drift, 1400 * player.bulletSpeedMul, tLead);
  if (!lead) return;
  const toLead = aimT2.copy(lead).sub(pos), dist = toLead.length();
  if (dist <= 1) return;
  toLead.multiplyScalar(1 / dist);
  const nose = fwdOf(player.group, aimT3), off = Math.acos(clamp(nose.dot(toLead), -1, 1));
  const step = aimAssistStep(off, dist, dt, aimAssistCfg(settings.aimStrength, busy)), axis = aimT1.crossVectors(nose, toLead);
  if (step > 0 && axis.lengthSq() > 1e-9) player.group.quaternion.premultiply(q2.setFromAxisAngle(axis.normalize(), step));
}

/* ---------------- moving ---------------- */

function moveOn(dt) {
  const { stats } = player;
  let throttle = player.throttle;
  if (pilot.accelerate) throttle += dt * (0.35 + stats.accel * 0.22);
  if (pilot.brake) throttle -= dt * (0.5 + stats.accel * 0.3);
  player.throttle = clamp(throttle, 0, 1);
  const burning = player.throttle > 0.85 || player.overdrive > 0;
  if (burning && !player.afterburning) sound.boost();
  player.afterburning = burning;
  let top = stats.maxSpeed * player.speedMul * (player.overdrive > 0 ? 1.75 : player.vectorSurge > 0 ? 1.4 : 1);
  if (player.highG) top *= 0.42;
  player.speed = damp(player.speed, lerp(stats.minSpeed, top, player.throttle), (player.highG ? 3 : 0.9) * stats.accel, dt);
  player.vel.lerp(fwdOf(player.group, t1).multiplyScalar(player.speed), 1 - Math.exp(-3.5 * dt));
  player.group.position.addScaledVector(player.vel, dt);
}

/* Pulls up before the ground and never lets the jet through it or out of the arena. */
function stayInside(agility, dt) {
  const pos = player.group.position, lowRoute = mission?.status === 'active' && mission.type === 'penetrate';
  const ground = lowRoute ? floorH(pos.x, pos.z) : terrainH(pos.x, pos.z), height = pos.y - ground;
  // On low routes warn for close terrain or a dive, not steady flight at waypoint height.
  player.gpws = height < (lowRoute ? Math.min(270, 135 + Math.max(0, -player.vel.y) * 2) : 270) && fwdOf(player.group, t1).y < 0.06;
  if (height < 130) player.pitchRate = Math.max(player.pitchRate, agility * 1.7);
  if (height < 22) { pos.y = ground + 22; player.vel.y = Math.max(player.vel.y, 30); }
  pos.set(clamp(pos.x, -BORDER, BORDER), Math.min(pos.y, CEILING), clamp(pos.z, -BORDER, BORDER));
  const out = fwdOf(player.group, t1);
  if ([[pos.x, out.x], [pos.z, out.z]].some(([at, nose]) => Math.abs(at) === BORDER && nose * Math.sign(at) > -0.35)) {   // the edge turns the jet around
    const side = Math.sign(out.x * pos.z - out.z * pos.x) || 1;
    player.group.quaternion.premultiply(q2.setFromAxisAngle(UPV, side * EDGE_TURN * dt));
  }
}

/* Firing heats the gun. At full heat it locks until it has cooled down. */
function holdTrigger(dt) {
  const gun = heatStep({ heat: player.gunHeat, locked: player.gunLocked }, pilot.fire && !player.noCannon, dt);
  player.gunHeat = gun.heat; player.gunLocked = gun.locked;
  if (gun.justLocked) { sound.overheat(); cue.banner('banner.gunsOverheat'); cue.haptic([40, 60, 40]); }
  if (gun.justArmed) sound.rearm();
  if (pilot.fire && !gun.locked) fireGun();
}
