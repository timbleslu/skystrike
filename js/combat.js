/* SKYSTRIKE — combat.js: guns, missiles, flares, pickups, damage and what the player aims at. */
import * as THREE from '../vendor/three.module.min.js';
import {
  advanceLock, AWACS_COOLDOWNS, AWACS_JAM_TIME, AWACS_USES_MAX, awacsResolve, awardHit, awardKill, clamp, EVADE, resolveDamage, streakStep, sweepHit,
  TERRAIN_MAX_H, terrainH, TWO_PI
} from './core.js';
import { dice, ownDice, rand } from './random.js';
import { DIFFS, settings } from './prefs.js';
import { bullets, decoys, enemies, flares, game, loots, missiles, mission, player, run, sortie, weather, wingmen } from './state.js';
import { dirToQuat, fwdOf, placeAt, rightOf, t1, t2, t3, t4, tA, upOf, UPV } from './vec.js';
import { refillAmmo } from './upgrades.js';
import { cue, sound } from './cues.js';
import { removeEnemy } from './enemies/common.js';
import { missionKill, onStealthKill } from './missions.js';
import { rangeRun } from './range.js';
import { lessonRun } from './lessons.js';
import { damageWingman } from './wingmen.js';

const LOCK_TIME = 1.3;                 // seconds
// Research points come only from damage, kills and assists the player deals in person, never from wingmen or drones.
// Per point of damage, and the share of a kill's points for an assist. What a kill is worth is kind.rp.
const RP_PER_DAMAGE = 0.5, RP_ASSIST_SHARE = 0.4;

/* ---------------- bullets ---------------- */
/** @type {Bullet[]} */
const spentBullets = [];               // reused, so firing makes no garbage
/** @returns {Bullet} */
export function spawnBullet(enemy, dmg, life, pos, forward, offset, direction, speed) {
  /** @type {any} */
  const b = spentBullets.pop() || { mesh: new THREE.Object3D(), vel: new THREE.Vector3() };
  // Pooled AP rounds must forget both their victims and the previous shooter's kill credit.
  b.ai = b.byCCA = b.oriented = false;
  b.pierce = 0; b.passed = null;
  b.enemy = enemy; b.dmg = dmg; b.life = life;
  b.mesh.position.copy(pos).addScaledVector(forward, offset);
  b.vel.copy(direction).multiplyScalar(speed);
  bullets.push(b);
  return b;
}
function hitsTerrain(pos, margin = 0) {
  return pos.y < TERRAIN_MAX_H && pos.y < terrainH(pos.x, pos.z) + margin;
}
/** @param {Bullet} b */
export function recycleBullet(b) { spentBullets.push(b); }

// ADRENALINE: 1.0 at full HP, grows as HP is lost
function berserkMul() { return player.berserk ? 1 + player.berserk * (1 - clamp(player.hp / player.maxHp, 0, 1)) : 1; }
function frenzyAmt() { return player.frenzyMax ? clamp(player.frenzy / player.frenzyMax, 0, 1) : 0; }
const GUN_OFFS = [-2.6, 2.6], GUN_OFFS_OD = [-3.6, -1.2, 1.2, 3.6];   // barrel lateral offsets; overdrive fires a 4-round burst
export function fireGun() {
  if (player.noCannon) { player.gunCd = 0.3; return; }
  if (player.gunCd > 0) return;
  if (player.bullets <= 0) { player.gunCd = 0.25; sound.empty(); return; }
  const od = player.overdrive > 0;
  const fz = frenzyAmt();
  player.gunCd = (od ? 0.05 : 0.07) * player.fireRateMul * (1 - 0.4 * fz);
  const fwd = fwdOf(player.group, t1), rgt = rightOf(player.group, t2);
  const dmg = player.stats.gunDmg * player.gunDmgMul * (od ? 1.5 : 1) * berserkMul() * (1 + 0.3 * fz);
  const offs = od ? GUN_OFFS_OD : GUN_OFFS;
  for (const off of offs) {
    const b = spawnBullet(false, dmg, 2, player.group.position, rgt, off, fwd, 1400 * player.bulletSpeedMul);
    b.pierce = player.pierce;
    b.mesh.position.addScaledVector(fwd, 12);
    b.vel.addScaledVector(player.vel, 0.9);
    if (od) b.vel.addScaledVector(rgt, off * 1.4);
  }
  player.bullets = Math.max(0, player.bullets - offs.length);
  player.firingT = 0.12;   // stealth detection tell (missions.js)
  sound.gun(); cue.gunFired();
  run.shots += offs.length;
}

const _roundStep = new THREE.Vector3(), _roundHit = new THREE.Vector3();
export function updateBullets(dt, ts) {
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i]; const sdt = b.enemy ? dt * ts : dt;
    if (!b.oriented) { b.oriented = true; dirToQuat(t3.copy(b.vel).normalize(), b.mesh.quaternion); }
    b.life -= sdt;
    const step = _roundStep.copy(b.vel).multiplyScalar(sdt);
    let dead = b.life <= 0 || (b.enemy ? hostileRoundHits(b, step) : friendlyRoundHits(b, step));
    b.mesh.position.add(step);
    if (!dead && hitsTerrain(b.mesh.position)) dead = true;
    if (dead) { recycleBullet(b); bullets.splice(i, 1); }
  }
}
/** @param {Bullet} b */
function hostileRoundHits(b, step) {
  const from = b.mesh.position;
  if (player.invuln <= 0 && sweepHit(from, step, player.group.position, 24) >= 0) { damagePlayer(b.dmg, from); return true; }
  const w = wingmen.find(w => w.alive && sweepHit(from, step, w.group.position, 30) >= 0);
  if (w) damageWingman(w, b.dmg);
  return !!w;
}
// Nearest target first. An AP round carries on to the next one until its pierces run out.
/** @param {Bullet} b */
function friendlyRoundHits(b, step) {
  for (;;) {
    /** @type {Enemy | null} */
    let e = null;
    let at = 2;
    for (const o of enemies) {
      if (!o.alive || (b.passed && b.passed.includes(o))) continue;
      const t = sweepHit(b.mesh.position, step, o.group.position, o.kind.gunRadius);
      if (t >= 0 && t < at) { at = t; e = o; }
    }
    if (!e) return false;
    const pos = _roundHit.copy(b.mesh.position).addScaledVector(step, at);
    let dmg = b.dmg;
    if (!b.ai) { e._lastPlayerWp = 'gun'; if (e.kind.ground && player.rktMul) dmg *= player.rktMul; }
    damageEnemy(e, dmg, pos, !b.ai, b.byCCA);
    if (b.ai) return true;
    cue.hitMarker(); run.hits++;
    if (lastCrit && player.critChain) critBlast(pos);
    if (player.burnDps && e.alive) { e.burnT = player.burnTime; e.burnDps = player.burnDps; }
    if (!(b.pierce > 0)) return true;
    b.pierce--; (b.passed || (b.passed = [])).push(e);
  }
}

/* ---------------- missiles ---------------- */
// spawnMissile copies its launch direction before either salvo reuses it.
const barrageDir = new THREE.Vector3();
export function fireMissile() {
  if (player.missileCd > 0) return;
  if (player.missiles <= 0) { sound.empty(); return; }
  let tgt = (player.lockedTarget && player.lockedTarget.alive && player.lockProgress >= 1) ? player.lockedTarget : null;
  let ambush = false;
  if (player.stealthField > 0) {   // cloaked fire-and-forget: auto-home the nearest enemy in front for an ambush kill
    const near = nearestEnemyInFront(0.72);
    if (near) { tgt = near; ambush = true; }
  }
  const dm = player.missileDmgMul * (player.overdrive > 0 ? 1.4 : 1) * berserkMul() * (1 + 0.3 * frenzyAmt());
  player.missileCd = 0.55;
  player.firingT = 0.12;
  const salvo = 1 + player.mslSwarm;   // SWARM RACK birds are free: only one leaves the rack
  for (let s = 0; s < salvo; s++) {
    const dir = fwdOf(player.group, barrageDir);
    if (salvo > 1) dir.applyAxisAngle(UPV, (s - (salvo - 1) / 2) * 0.16).normalize();
    const m = spawnMissile(player.group.position, dir, tgt, false, dm);
    if (ambush) { m.ambush = true; m.hardHome = true; }
    if ((player.mslHard || salvo > 1) && tgt) m.hardHome = true;
    if (player.splashRadius) { m.splash = player.splashRadius; m.splashDmg = player.splashDmg; }
  }
  player.missiles -= 1; run.missiles += salvo; run.pMissiles += salvo;
  sound.missile(true);
  cue.haptic(25);
}
export function spawnMissile(pos, dir, target, enemy, dmgMul) {
  const mesh = placeAt(pos);
  mesh.position.addScaledVector(dir, 11);
  /** @type {Missile} */
  const obj = {
    mesh, vel: dir.clone().multiplyScalar(enemy ? 500 : 600), speed: enemy ? 500 : 600,
    maxSpeed: enemy ? 880 : 1050, target, enemy, life: 7, dmg: (enemy ? 16 : 34) * dmgMul,
    armed: 0.22, decoy: null, decoyed: false, hardHome: false, ambush: false,
  };
  missiles.push(obj);
  return obj;
}
// Each decoy or flare gets one chance to fool a given missile: the first moment it is within reach.
/** @param {Missile} m */
export function lureFor(m, lures, reachSq, chance, owner = undefined) {
  for (const lure of lures) {
    if (lure.owner !== owner || lure.life <= 0 || (m.resisted && m.resisted.includes(lure)) || m.mesh.position.distanceToSquared(lure.mesh.position) >= reachSq) continue;
    if (dice() < chance) return lure;
    (m.resisted || (m.resisted = [])).push(lure);
  }
  return null;
}
export function updateMissiles(dt, ts) {
  for (let i = missiles.length - 1; i >= 0; i--) {
    const m = missiles[i];
    const sdt = m.enemy ? dt * ts : dt;        // bullet-time slows enemy ordnance, not yours
    m.life -= sdt; m.armed -= sdt;
    let tgtPos = null;
    if (m.enemy) {
      const ev = player.mslEvade;
      if (player.jammer > 0) { m.decoyed = true; if (m.maxSpeed > 600) m.maxSpeed = 600; }
      if (!m.decoyed && !m.holo && (m.holo = lureFor(m, decoys, 250000, 0.9))) m.decoyed = true;
      if (!m.decoyed && !m.decoy) {
        m.decoy = lureFor(m, flares, 144400, clamp(0.82 + ev * 0.4 + (player.flarePro ? 0.12 : 0), 0, 0.99), 'player');
        if (m.decoy) m.decoyed = true;
      }
      if (m.holo && m.holo.life > 0) tgtPos = m.holo.mesh.position;
      else if (m.decoy && m.decoy.life > 0) tgtPos = m.decoy.mesh.position;
      else if (m.decoyed) tgtPos = null;        // spoofed/jammed: fly ballistic, never reacquire
      else if (!player.stealth) tgtPos = player.group.position;
    } else {
      if (!m.decoy) m.decoy = lureFor(m, flares, 67600, EVADE.flareSpoofChance, 'enemy');
      if (m.decoy && m.decoy.life > 0) tgtPos = m.decoy.mesh.position;
      else if (m.target && m.target.alive && !m.target.isInCloud) tgtPos = m.target.group.position;
    }
    const cur = t2.copy(m.vel).normalize();
    if (tgtPos) {
      const rate = m.enemy ? 2.6 * (1 - 0.5 * player.mslEvade) : (m.hardHome ? 5.5 : 3.4);
      const des = t1.copy(tgtPos).sub(m.mesh.position).normalize();
      cur.lerp(des, clamp(rate * sdt, 0, 1)).normalize();
    }
    m.speed = Math.min(m.maxSpeed, m.speed + 850 * sdt);
    m.vel.copy(cur).multiplyScalar(m.speed);
    m.mesh.position.addScaledVector(m.vel, sdt);
    dirToQuat(cur, m.mesh.quaternion);

    let hit = false;
    if (m.enemy) {
      // POINT-DEFENSE LASER
      if (player.pointDefense && m.armed <= 0 && m.mesh.position.distanceToSquared(player.group.position) < 810000 && dice() < player.pointDefense * sdt * 3.2) {
        cue.pdBeam(player.group.position, m.mesh.position, 0x9ff0ff);
        cue.explode(m.mesh.position, false); sound.pointDefense(); hit = true;
      }
      // GUARDIAN ESCORTS: wingmen run their own point-defense
      if (!hit && player.escortPD && m.armed <= 0) {
        for (let wi = 0; wi < wingmen.length; wi++) {
          const w = wingmen[wi]; if (!w.alive) continue;
          if (m.mesh.position.distanceToSquared(w.group.position) < 422500 && dice() < 0.55 * sdt * 3.2) {
            cue.pdBeam(w.group.position, m.mesh.position, w.cca ? 0x49b6ff : 0x2dffb0);
            cue.explode(m.mesh.position, false); sound.pointDefense(true); hit = true; break;
          }
        }
      }
      if (!hit && m.armed <= 0 && player.invuln <= 0 && m.mesh.position.distanceToSquared(player.group.position) < 3600) {
        let mDmg = m.dmg;
        if (m.fromGround && player.bellyArmor) mDmg *= player.bellyArmor;
        damagePlayer(mDmg, m.mesh.position); cue.explode(m.mesh.position, true); hit = true;
      }
    } else {
      for (let k = 0; k < enemies.length; k++) {
        const e = enemies[k]; if (!e.alive) continue;
        const kind = e.kind, r = kind.missileRadius;
        if (m.mesh.position.distanceToSquared(e.group.position) < r * r) {
          if (!m.ai) e._lastPlayerWp = 'missile';
          if (m.ambush && !kind.boss) killEnemy(e, !m.ai, m.byCCA);
          else if (kind.missileKills) {
            if (!m.ai) { player.combo++; player.comboTimer = 2.2; player.score += Math.round(60 * player.scoreMul); }
            killEnemy(e, !m.ai, m.byCCA);
          } else {
            const groundMul = kind.ground && !m.ai && player.agmMul ? player.agmMul : 1;
            damageEnemy(e, m.dmg * 1.6 * groundMul, m.mesh.position, !m.ai, m.byCCA);
          }
          if (!m.ai) cue.hitMarker();
          cue.explode(m.mesh.position, true);
          if (!m.ai && m.splash) missileSplash(m.mesh.position, m.splashDmg, m.splash, e);
          hit = true; break;
        }
      }
    }
    if (!hit && m.holo && m.holo.life > 0 && m.mesh.position.distanceToSquared(m.holo.mesh.position) < 2500) { cue.explode(m.mesh.position, false); m.holo.life -= 1.2; hit = true; }
    if (!hit && m.decoy && m.decoy.life > 0 && m.mesh.position.distanceToSquared(m.decoy.mesh.position) < 1600) { cue.explode(m.mesh.position, false); hit = true; }
    if (!hit && hitsTerrain(m.mesh.position, 4)) { cue.explode(m.mesh.position, true); hit = true; }
    if (hit || m.life <= 0) missiles.splice(i, 1);
  }
}

/* ---------------- flares ---------------- */
// Wingmen share the player's flak bloom, but only a pilot burst redirects incoming missiles.
export function friendlyFlares(pos, back, up, count, life) {
  for (let i = 0; i < count; i++) {
    const mesh = placeAt(pos);
    mesh.position.addScaledVector(up, rand(-6, 6));
    const vel = back.clone().multiplyScalar(rand(60, 150));
    vel.x += rand(-60, 60);
    vel.y += rand(-90, -30);
    vel.z += rand(-60, 60);
    flares.push({ mesh, vel, life, owner: 'player' });
  }
}
export function deployFlares() {
  if (player.flareCd > 0) return;
  if (player.flares <= 0) { sound.empty(); return; }
  player.flareCd = 0.45; player.flares--;
  run.pFlares++;
  const first = flares.length, count = player.flarePro ? 5 : 3;
  friendlyFlares(player.group.position, fwdOf(player.group, t1).negate(), upOf(player.group, t2), count, player.flarePro ? 4 : 3.2);
  // actively seduce missiles already tracking the player so popping flares feels decisive
  const grab = clamp(0.85 + player.mslEvade * 0.3 + (player.flarePro ? 0.1 : 0), 0, 0.99);
  for (let i = 0; i < missiles.length; i++) {
    const m = missiles[i];
    if (!m.enemy || m.decoyed) continue;
    if (m.mesh.position.distanceToSquared(player.group.position) < 1440000 && dice() < grab) {
      m.decoy = flares[first + Math.floor(dice() * count)]; m.decoyed = true;
    }
  }
  sound.flare();
}
export function updateFlares(dt) {
  for (let i = flares.length - 1; i >= 0; i--) {
    const f = flares[i]; f.life -= dt; f.vel.y -= 120 * dt; f.vel.multiplyScalar(1 - 0.5 * dt);
    f.mesh.position.addScaledVector(f.vel, dt);
    if (f.life <= 0) {
      if (f.owner === 'player' && player.flakFlares) missileSplash(f.mesh.position, player.flakFlares, 260, null);   // FLAK BLOOM
      flares.splice(i, 1);
    }
  }
}

/* ---------------- holographic decoys (Tejas) ---------------- */
export function spawnDecoys(n) {
  for (let i = 0; i < n; i++) {
    const mesh = placeAt(player.group.position), ang = (i / n) * TWO_PI + rand(-0.4, 0.4);
    mesh.position.add(new THREE.Vector3(Math.cos(ang) * rand(45, 95), rand(-25, 25), Math.sin(ang) * rand(45, 95)));
    mesh.quaternion.copy(player.group.quaternion);
    const vel = fwdOf(player.group, new THREE.Vector3()).multiplyScalar(Math.max(160, player.speed * rand(0.7, 1.0)));
    vel.x += rand(-50, 50); vel.z += rand(-50, 50);
    decoys.push({ mesh, vel, life: 6, spin: rand(-0.5, 0.5), bobT: rand(0, 6) });
  }
}
export function updateDecoys(dt) {
  for (let i = decoys.length - 1; i >= 0; i--) {
    const d = decoys[i]; d.life -= dt;
    d.mesh.position.addScaledVector(d.vel, dt);
    d.vel.multiplyScalar(1 - 0.25 * dt);
    d.bobT += dt; d.mesh.position.y += Math.sin(d.bobT * 3) * 6 * dt;
    if (d.life <= 0) decoys.splice(i, 1);
  }
}

/* ---------------- loot & supply crates ---------------- */
const MAX_CRATES = 3;

function spawnLoot(pos) {
  loots.push({ mesh: placeAt(pos), kind: 'drop', life: 20, t: rand(0, TWO_PI), radius: 70,
    give: { bullets: 120, missiles: 4, flares: 4, hp: 14 } });
}

function spawnCrate(pos) {
  loots.push({ mesh: placeAt(pos), kind: 'crate', life: 34, t: rand(0, TWO_PI), radius: 95,
    give: { bullets: 260, missiles: 6, flares: 6, hp: 18 } });
}

export function maybeSpawnCrate(dt) {
  if (game.campaignMode && sortie.noSupport) return;
  game.crateTimer -= dt;
  if (game.crateTimer <= 0) ownDice('crate ' + run.crates++, dropCrate);
}
function dropCrate() {
  // gap stretches from ~11-17s to ~18-28s by wave 14 so late-game resource pressure returns
  const lateF = clamp((game.wave - 4) / 10, 0, 1);
  game.crateTimer = rand(11 + 7 * lateF, 17 + 11 * lateF);
  let count = 0; for (let i = 0; i < loots.length; i++) if (loots[i].kind === 'crate') count++;
  if (count >= MAX_CRATES) return;
  const ang = rand(0, TWO_PI), r = rand(900, 1900);
  const px = player.group.position.x + Math.cos(ang) * r;
  const pz = player.group.position.z + Math.sin(ang) * r;
  const py = clamp(player.group.position.y + rand(-250, 250), terrainH(px, pz) + 300, 4200);
  spawnCrate(new THREE.Vector3(px, py, pz));
}

function collectLoot(l) {
  const give = l.give;
  if (give.bullets)  player.bullets  = Math.min(player.maxBullets,  player.bullets  + give.bullets);
  if (give.missiles) player.missiles = Math.min(player.maxMissiles, player.missiles + give.missiles);
  if (give.flares)   player.flares   = Math.min(player.maxFlares,   player.flares   + give.flares);
  if (give.hp)       player.hp       = Math.min(player.maxHp,       player.hp       + give.hp);
  sound.pickup(l.kind === 'crate'); cue.flash(0.4);
  if (l.kind === 'crate') cue.banner('banner.supplyCrate');
}

export function updateLoot(dt) {
  for (let i = loots.length - 1; i >= 0; i--) {
    const l = loots[i]; l.life -= dt; l.t += dt;
    l.mesh.position.y += l.kind === 'crate' ? Math.sin(run.time * 2 + l.t) * 8 * dt : Math.sin(run.time * 3 + l.t) * 6 * dt;
    // TRACTOR FIELD: draw small pickups toward the player
    if (player.lootMagnet && l.kind === 'drop') {
      const dx = player.group.position.x - l.mesh.position.x;
      const dy = player.group.position.y - l.mesh.position.y;
      const dz = player.group.position.z - l.mesh.position.z;
      const dd = Math.hypot(dx, dy, dz);
      if (dd < player.lootMagnet && dd > 1) {
        const pull = (260 + (1 - dd / player.lootMagnet) * 520) * dt;
        l.mesh.position.x += dx / dd * pull;
        l.mesh.position.y += dy / dd * pull;
        l.mesh.position.z += dz / dd * pull;
      }
    }
    if (l.mesh.position.distanceToSquared(player.group.position) < l.radius * l.radius) {
      collectLoot(l); loots.splice(i, 1);
    } else if (l.life <= 0) loots.splice(i, 1);
  }
}

/* ---------------- combat resolution ---------------- */
export function lowHull() { return player.hp / player.maxHp < 0.3; }
export function damagePlayer(amt, src) {
  if (player.invuln > 0) return;
  amt *= DIFFS[run.rules.difficulty].dmg;
  if (player.dmgReduce) amt *= (1 - player.dmgReduce);
  run.damageTaken += amt;
  game.noDamageWave = false;
  player.shieldT = 4.0;
  const hadShield = player.shield > 0;
  if (player.shield > 0) { const s = Math.min(player.shield, amt); player.shield -= s; amt -= s; }
  const wasLow = lowHull();
  player.hp -= amt;
  sound.hurt(hadShield, player.shield); cue.hurt(src);
  if (!wasLow && lowHull() && player.hp > 0) sound.critical();
  if (player.reactive && hadShield && player.shield <= 0) reactivePulse();
  if (player.hp <= 0) {
    if (player.cheatDeath && !player._cheatUsed) {   // once per RUN: _cheatUsed resets only in startGame
      player._cheatUsed = true; player.hp = player.maxHp * 0.4; player.shield = player.maxShield;
      player.invuln = 2.5;
      cue.survived(); sound.power(); return;
    }
    player.hp = 0; player.streak = streakStep(player.streak, 'death', 0); cue.gameOver();
  }
}
// player-credited damage to every live enemy within sqrt(r2) of pos, sparing `skip` (and bosses when spareBoss)
export function blastEnemies(pos, r2, dmg, skip, spareBoss) {
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (e.alive && e !== skip && !(spareBoss && e.kind.boss) && pos.distanceToSquared(e.group.position) < r2) damageEnemy(e, dmg, e.group.position, true);
  }
}
let chaining = false;
function critBlast(pos) {
  cue.explode(pos, false);
  blastEnemies(pos, 155 * 155, player.stats.gunDmg * player.gunDmgMul * 1.3);
}
function chainBlast(origin) {
  cue.shockwave(origin);
  blastEnemies(origin, player.chainRadius * player.chainRadius, player.chainDmg);
}
function missileSplash(pos, dmg, radius, primary) {
  if (!dmg || !radius) return;
  cue.shockwave(pos);
  blastEnemies(pos, radius * radius, dmg, primary);
}
export function reactivePulse() {   // a broken shield concusses nearby foes and blinds incoming missiles
  cue.flash(0.45); cue.shockwave(player.group.position);
  const pp = player.group.position, r2 = 640 * 640;
  blastEnemies(pp, r2, player.reactive, null, true);
  for (let i = 0; i < missiles.length; i++) { const m = missiles[i]; if (m.enemy && pp.distanceToSquared(m.mesh.position) < r2) m.decoyed = true; }
  cue.banner('banner.reactivePulse'); sound.power();
}
let lastCrit = false;   // set per hit by damageEnemy so the cannon can spawn an exploding-crit blast
/** @param {Enemy} e */
export function damageEnemy(e, amt, wp, byPlayer = true, byCCA = false) {
  const dr = resolveDamage(
    { hp: e.hp, maxHp: e.maxHp, boss: e.kind.boss, playerDmg: e.playerDmg },
    { amt, byPlayer, rand: dice(),
      alphaMul: player.alphaMul, comboDmg: player.comboDmg, combo: player.combo,
      critChance: player.critChance, critMul: player.critMul,
      execThresh: player.execThresh, rpMul: player.rpMul, tpDmg: RP_PER_DAMAGE }
  );
  amt = dr.amt; lastCrit = dr.crit;
  e.hp = dr.hp;
  cue.damageNumber(wp || e.group.position, Math.round(amt), lastCrit);
  const hr = awardHit({ combo: player.combo }, { amt, scoreMul: player.scoreMul });
  player.combo = hr.combo; player.comboTimer = hr.comboTimer; player.score += hr.score;
  if (byPlayer) { e.playerDmg = dr.playerDmg; player.tp += dr.rp; e.lastHitT = run.time; }   // lastHitT: a raider you hit turns to fight
  sound.hit();
  if (lastCrit) sound.crit();
  if (dr.executed) {
    cue.executed(e.group.position);
    if (player.execBlast) missileSplash(e.group.position, player.execBlast, 320, e);
  }
  if (e.hp > 0) e.kind.damaged?.(e);
  if (e.hp <= 0) killEnemy(e, byPlayer, byCCA);
  else if (byPlayer) cue.haptic(6);
}
/** @param {Enemy} e */
export function killEnemy(e, byPlayer = true, byCCA = false) {
  const kind = e.kind, big = kind.bigBlast;
  missionKill(mission, e);   // credit objectives before the entity is torn down
  if (byPlayer && mission && mission.type === 'stealth') onStealthKill();
  e.alive = false; cue.explode(e.group.position, big);
  if (byPlayer) { cue.kill(big); sound.killSfx(); }
  if (kind.scoreKill) return kind.scoreKill(e);
  player.streak = streakStep(player.streak, 'kill', run.time);
  const kr = awardKill(
    { combo: player.combo, killStreak: player.killStreak },
    { pts: kind.points, scoreMul: player.scoreMul, byPlayer, byCCA,
      tpBase: kind.rp, rpPerKill: player.rpPerKill, rpMul: player.rpMul,
      assistFrac: RP_ASSIST_SHARE, playerDmg: e.playerDmg || 0 }
  );
  player.score += Math.round(kr.score * player.streak.mult); player.tp += kr.rp;
  if (player.streak.tierUp) { cue.banner('banner.streak', { mult: player.streak.mult }); cue.haptic([30, 40, 30]); }
  if (byPlayer) { if (e._lastPlayerWp === 'gun') run.pGunKills++; }
  else if (byCCA) { run.escortKills++; }
  const shieldCap = player.maxShield + player.overshieldCap;
  if (player.lifesteal) {
    const room = player.maxHp - player.hp;
    player.hp = Math.min(player.maxHp, player.hp + player.lifesteal);
    if (player.vampShield && player.lifesteal > room) player.shield = Math.min(shieldCap, player.shield + (player.lifesteal - room) * player.vampShield);   // overheal banks as overshield
  }
  if (player.shieldOnKill) player.shield = Math.min(shieldCap, player.shield + player.shieldOnKill);
  if (player.gunScavenge) player.bullets = Math.min(player.maxBullets, player.bullets + player.gunScavenge);
  if (byPlayer && player.slowOnKill) player.slow = Math.max(player.slow, player.slowOnKill);
  if (player.mslRefund && dice() < player.mslRefund) player.missiles = Math.min(player.maxMissiles, player.missiles + 1);
  if (player.chainDmg && !chaining) { chaining = true; chainBlast(e.group.position); if (player.chainProp) chainBlast(e.group.position); chaining = false; }
  if (byPlayer && player.empKill) {   // EMP SUBMUNITIONS: stun nearby foes
    cue.shockwave(e.group.position);
    const er2 = player.empKill * player.empKill;
    for (let i = 0; i < enemies.length; i++) { const o = enemies[i]; if (!o.alive || o === e) continue; if (e.group.position.distanceToSquared(o.group.position) < er2) o.stun = Math.max(o.stun || 0, 2.0); }
    cue.flash(0.3);
  }
  if (player.burnSpread && e.burnT > 0) {   // INFERNO CASCADE: a burning death spreads fire
    const br2 = 240 * 240;
    for (let i = 0; i < enemies.length; i++) { const o = enemies[i]; if (!o.alive || o === e) continue; if (e.group.position.distanceToSquared(o.group.position) < br2) { o.burnT = player.burnTime; o.burnDps = player.burnDps; } }
  }
  if (byPlayer && player.frenzyOnKill) player.frenzy = Math.min(player.frenzyMax, player.frenzy + player.frenzyOnKill);
  for (const counter of kind.counts) run[counter]++;
  kind.killed?.(e);
  if (kind.loot === 1 || dice() < kind.loot) spawnLoot(e.group.position);
  removeEnemy(e);

  player.killStreak = kr.killStreak;
  if (kr.streakReward) killStreakReward();
}
function killStreakReward() {
  const n = player.killStreak;
  player.flares = player.maxFlares;
  player.missiles = Math.min(player.maxMissiles, player.missiles + 4 + Math.floor(n / 5));
  player.bullets = Math.min(player.maxBullets, player.bullets + 150);
  if (n >= 10) { player.hp = Math.min(player.maxHp, player.hp + 25); player.shield = player.maxShield; }
  cue.killStreak(n); cue.flash(0.35); sound.power();
}

/* ---------------- targeting ---------------- */
export function nearestEnemyInFront(coneDot) {
  const fwd = fwdOf(player.group, t3); let best = null, bd = Infinity;
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i]; if (!e.alive) continue;
    const to = t4.copy(e.group.position).sub(player.group.position); const d = to.length();
    if (d > 7000) continue; to.multiplyScalar(1 / d);
    if (fwd.dot(to) < coneDot) continue;
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}
// AWACS strike target, in any direction
function nearestNonBossEnemy() {
  let best = null, bd = Infinity;
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i]; if (!e.alive || e.kind.boss) continue;
    const d = e.group.position.distanceToSquared(player.group.position);
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}

/* ---------------- AWACS support calls ---------------- */
// Free, but each call has a cooldown and a limit per sector. The decision is awacsResolve in core.js.
export let awacsUses, awacsLast;              // calls spent this sector, and the run time of each key's last call
export function resetAwacs() {
  awacsUses = { strike: 0, resupply: 0, jam: 0 };
  awacsLast = { strike: 0, resupply: 0, jam: 0 };
}
resetAwacs();
export function awacsAction(key) {
  if (!player || rangeRun || lessonRun) return false;
  if (game.campaignMode && sortie.noSupport) { cue.banner('banner.noSupport'); sound.warn(); return false; }
  const res = awacsResolve({ uses: awacsUses, last: awacsLast }, AWACS_COOLDOWNS, AWACS_USES_MAX, key, run.time);
  if (!res.ok) {
    if (res.banner) { cue.banner(res.banner); sound.warn(); }   // cooldown / empty
    else sound.ui();                                               // unknown key
    return false;
  }
  const tgt = res.effect === 'strike' ? nearestNonBossEnemy() : null;
  if (res.effect === 'strike' && !tgt) { cue.banner('awacs.noTarget'); sound.warn(); return false; }   // the call is not spent
  awacsUses = res.uses; awacsLast = res.last;
  if (tgt) {
    cue.explode(tgt.group.position, true); killEnemy(tgt, true);
    cue.flash(0.45);
  } else if (res.effect === 'resupply') {
    refillAmmo(player);
  } else if (res.effect === 'jam') {
    player.jammer = Math.max(player.jammer, AWACS_JAM_TIME);   // reuses the SPECTRA jam path in updateMissiles
  }
  cue.banner(res.banner); sound.command(res.effect);
  return true;
}
export function cycleLock() {
  const fwd = fwdOf(player.group, t3);
  const cand = [];
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i]; if (!e.alive) continue;
    if (e._ghostT > 0) continue;   // cloaked rival
    const to = t4.copy(e.group.position).sub(player.group.position); const d = to.length();
    if (d > 6500) continue; to.multiplyScalar(1 / d);
    const ang = Math.acos(clamp(fwd.dot(to), -1, 1));
    if (ang < 1.05) cand.push({ e, ang });
  }
  cand.sort((a, b) => a.ang - b.ang);
  const idx = cand.findIndex(o => o.e === player.lockTarget);
  selectLock(cand.length ? cand[(idx + 1) % cand.length].e : null);
  sound.ui(cand.length ? 'select' : 'deny');
}
/** @param {Enemy | null} target */
function selectLock(target) {
  player.lockTarget = target;
  player.lockProgress = 0;
  player.lockedTarget = null;
}
export function updateLockOn(dt) {
  player.acquiring = false;
  if (!player.lockTarget?.alive) selectLock(settings.autoLock ? nearestEnemyInFront(0.94) : player.lockTarget);
  const tgt = player.lockTarget;
  if (!tgt?.alive) return;
  if (tgt._ghostT > 0) return selectLock(null);   // cloaked rival drops lock
  const fwd = fwdOf(player.group, t3);
  const to = t4.copy(tgt.group.position).sub(player.group.position);
  const dist = to.length(); to.multiplyScalar(1 / Math.max(dist, 0.001));
  const aligned = fwd.dot(to);
  const acquiring = player.acquiring = aligned > 0.92 && dist < 5200 * (weather.lockRangeMul || 1) && !tgt.isInCloud;
  const adv = advanceLock(
    { progress: player.lockProgress, target: player.lockedTarget },
    { acquiring: acquiring,
      dt: dt,
      rate: LOCK_TIME * player.lockSpeedMul * (weather.lockSpeedMul || 1),
      decayRate: LOCK_TIME * 0.5 }
  );
  player.lockProgress = adv.progress;
  if (acquiring) {
    if (adv.justLocked) { player.lockedTarget = tgt; sound.lockTone(); cue.locked(); }
  } else {
    if (!adv.locked) player.lockedTarget = null;
    if (aligned < 0.55 || dist > 6500) player.lockTarget = null;
  }
}
/* The enemy the gun sight leads: the nearest, but one straight ahead before one at the side. */
export function pickGunTarget() {
  const fwd = fwdOf(player.group, t3), pp = player.group.position;
  let best = null, bestScore = Infinity;
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i]; if (!e.alive) continue;
    const to = t4.copy(e.group.position).sub(pp);
    const dist = to.length();
    if (dist < 1 || dist > 2600) continue;
    const ang = fwd.dot(to) / dist;
    if (ang < 0.5) continue;
    const score = dist * (1.7 - ang);
    if (score < bestScore) { bestScore = score; best = e; }
  }
  return best;
}
// Writes the lead point into `out` (never tA, used internally); null when there is no solution within 6 s.
export function interceptPoint(shooter, tp, tv, bs, out) {
  const D = tA.copy(tp).sub(shooter);
  const a = tv.dot(tv) - bs * bs, b = 2 * D.dot(tv), c = D.dot(D);
  let t;
  if (Math.abs(a) < 1e-3) { if (Math.abs(b) < 1e-6) return null; t = -c / b; }
  else { const disc = b * b - 4 * a * c; if (disc < 0) return null; const sq = Math.sqrt(disc); const r1 = (-b - sq) / (2 * a), r2 = (-b + sq) / (2 * a); t = Math.min(r1, r2); if (t < 0) t = Math.max(r1, r2); }
  if (!(t > 0) || t > 6) return null;
  return out.copy(tp).addScaledVector(tv, t);
}
