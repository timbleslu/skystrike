/* SKYSTRIKE — specials.js: what sets each jet apart: its special ability, the version a wingman in that jet uses,
   and the passive strength and weakness. To add one: an entry in SPECIALS and the jet's `ability` texts. */
import * as THREE from '../vendor/three.module.min.js';
import { rand } from './core.js';
import { JETS } from './roster.js';
import { decoys, enemies, game, missiles, player, run } from './state.js';
import { fwdOf, fwdQ, rightOf, t1, UPV } from './vec.js';
import { jetText, t, tf } from './i18n.js';
import { audio } from './audio.js';
import { spawnShockwave } from './engine.js';
import { blastEnemies, explode, nearestEnemyInFront, spawnDecoys, spawnMissile } from './combat.js';
import { showBanner } from './ui-hud.js';
import { spawnCCA } from './wingmen.js';

/** By jet id. Distances in game units, times in seconds. @type {Record<string, JetSpecial>} */
export const SPECIALS = {
  'F-22': {   // OVERDRIVE: +speed, +gun damage, 4-round spread cannon (fireGun)
    cooldown: 15, sound: { clip: 'plasma', rate: 0.87, from: 90, to: 680, duration: 0.49 },
    use() { player.overdrive = 6; game.empFlash = 0.3; },
    wing: () => 3,
    passive(p) { p.gunDmgMul = 1.2; p.critChance = 0.1; },   // PRECISION GUNS
  },
  'SU-57': {   // COBRA: post-stall reversal + close-range shockwave
    cooldown: 15, sound: { clip: 'roll', rate: 1.45, gain: 0.35, from: 440, to: 55, duration: 0.21 },
    use() {
      const pos = player.group.position;
      player.speed *= 0.2; player.pitchRate = player.stats.turnRate * 3.6; player.invuln = 1.5;
      spawnShockwave(pos); explode(pos, true);
      blastEnemies(pos, 320 * 320, 120, null, true);
      for (const m of enemyMissiles(pos, 700)) { m.decoyed = true; if (Math.random() < 0.85) m.life = 0.05; }
    },
    wing(w) {
      const pos = w.group.position;
      spawnShockwave(pos); explode(pos, true);
      blastEnemies(pos, 340 * 340, 90, null, true);
      for (const m of enemyMissiles(pos, 420)) { m.decoyed = true; if (Math.random() < 0.7) m.life = 0.05; }
      return 0;
    },
    passive(p) { p.turnMul = 1.12; p.berserk = Math.max(p.berserk, 0.2); p.lockSpeedMul = 0.85; p.hpMul = 0.95; },   // SUPERMANEUVER
  },
  'J-20': {   // EMP PULSE: kills nearby missiles + free instant lock (no gun)
    cooldown: 18, sound: { clip: 'discharge', rate: 0.92, gain: 0.23, from: 1660, to: 65, duration: 0.38 },
    use() {
      const pos = player.group.position;
      player.empBurst = 6; game.empFlash = 0.85;
      for (const m of enemyMissiles(pos, 1700)) { explode(m.mesh.position, false); m.life = 0; }
      const near = nearestEnemyInFront(0.4) || enemiesByDistance(pos)[0];
      if (near) { player.lockTarget = near; player.lockProgress = 1; player.lockedTarget = near; }
    },
    wing(w) {
      game.empFlash = Math.max(game.empFlash, 0.55);
      for (const m of enemyMissiles(w.group.position, 650)) if (!m.decoyed) { explode(m.mesh.position, false); m.life = 0; }
      return 2;
    },
    passive(p) {   // PL-15 SNIPER
      p.noCannon = true; p.bullets = 0; p.maxBullets = 0;
      p.missileDmgMul = 1.5; p.lockSpeedMul = 0.55; p.mslEvade = 0.25;
      p.splashRadius = 220; p.splashDmg = 14;
      p.missiles += 10; p.maxMissiles += 10;
    },
  },
  'F-35': {   // STEALTH FIELD: missiles fired while cloaked are ambush kills (fireMissile)
    cooldown: 18, sound: { clip: 'phase', rate: 0.84, from: 940, to: 140, duration: 0.66 },
    use() { player.stealthField = 7; return t('banner.cloakAmbush'); },
    wing: () => 3,
    passive(p) { p.mslEvade = 0.45; p.lockSpeedMul = 0.85; p.gunDmgMul = 0.9; p.mslHard = true; },   // SENSOR FUSION
  },
  EFT: {   // MISSILE SALVO; SWARM RACK / HYDRA multiply it like a normal launch
    cooldown: 15, sound: { clip: 'launch', rate: 1.17, from: 740, to: 310, duration: 0.08, pulses: 3 },
    use() { missileBarrage(player, 6 * (1 + player.mslSwarm), 0.4, -0.1, 0.18, 1.4 * player.missileDmgMul); },
    wing: () => 4,
    passive(p) {   // ENERGY FIGHTER
      p.gunDmgMul = 1.15; p.turnMul = 1.1; p.lockSpeedMul = 0.85;
      p.flares = Math.max(2, p.flares - 4); p.maxFlares = Math.max(2, p.maxFlares - 4);
    },
  },
  RAFALE: {   // SPECTRA JAMMER: incoming go blind, enemies can't launch
    cooldown: 18, sound: { clip: 'discharge', rate: 1.55, from: 510, to: 1280, duration: 0.06, pulses: 5 },
    use() {
      player.jammer = 6; game.empFlash = 0.4;
      for (const m of enemyMissiles()) { m.decoyed = true; m.maxSpeed = Math.min(m.maxSpeed, 600); }
    },
    wing(w) {
      for (const m of enemyMissiles(w.group.position, 550)) m.decoyed = true;
      return 3;
    },
    passive(p) { p.flares += 6; p.maxFlares += 6; p.flarePro = 1; p.pointDefense = 0.25; p.lockSpeedMul = 0.9; },   // SPECTRA SUITE
  },
  TEJAS: {   // HOLO-DECOYS draw fire and pull current missiles off you
    cooldown: 15, sound: { clip: 'phase', rate: 1.43, gain: 0.33, from: 1140, to: 2020, duration: 0.13, pulses: 3 },
    use() {
      spawnDecoys(3);
      for (const m of enemyMissiles()) if (!m.decoyed) { m.holo = decoys[(Math.random() * decoys.length) | 0]; m.decoyed = true; }
      game.empFlash = 0.25;
    },
    wing() { spawnDecoys(2); return 1; },
    passive(p) { p.shieldRegenMul = 2.2; p.turnMul = 1.14; p.hpMul = 0.7; },   // FEATHERWEIGHT
  },
  FA18: {   // COMBAT TRANCE: the world drops to 40% speed, you don't
    cooldown: 18, sound: { clip: 'burner', rate: 0.68, gain: 0.15, from: 310, to: 50, duration: 0.83 },
    use() { player.slow = 4; game.empFlash = 0.3; },
    wing: () => 2,
    passive(p) { p.missiles += 6; p.maxMissiles += 6; p.bullets += 400; p.maxBullets += 400; p.lifesteal += 6; p.hpMul = 1.15; },   // ORDNANCE TRUCK
  },
  'J-36': {   // ORDNANCE STORM: saturation barrage + ablative over-shield
    cooldown: 20, sound: { clip: 'launch', rate: 0.73, gain: 0.24, from: 230, to: 72, duration: 0.12, pulses: 4 },
    use() {
      missileBarrage(player, 10 * (1 + player.mslSwarm), 0.55, -0.12, 0.22, 1.55 * player.missileDmgMul);
      player.shield = Math.max(player.shield, player.maxShield) + 90; player.shieldT = 6;
      game.empFlash = 0.4;
    },
    wing: () => 6,
    passive(p) {   // SATURATION PLATFORM
      p.missiles += 16; p.maxMissiles += 20; p.bullets += 300; p.maxBullets += 300;
      p.gunDmgMul = 1.1; p.lockSpeedMul = 0.85; p.splashRadius = 300; p.splashDmg = 18; p.turnMul = 0.9; p.hpMul = 1.22;
    },
  },
  'F-47': {   // CCA SWARM far ahead; SWARM RACK / HYDRA add ranks (3 / 6 / 9)
    cooldown: 22, sound: { clip: 'servo', rate: 0.74, gain: 0.37, from: 260, to: 790, duration: 0.15, pulses: 3 },
    use() {
      const pos = player.group.position, fwd = fwdOf(player.group, new THREE.Vector3()), right = rightOf(player.group, new THREE.Vector3());
      const rank = [{ ahead: 320, side: 0, up: 10 }, { ahead: 240, side: -185, up: 30 }, { ahead: 240, side: 185, up: 30 }];
      const ranks = 1 + player.mslSwarm;
      let launched = 0;
      for (let r = 0; r < ranks; r++) {
        const spread = (r - (ranks - 1) / 2) * 95;   // fan extra ranks sideways so they don't overlap
        for (const { ahead, side, up } of rank) {
          const at = pos.clone().addScaledVector(fwd, ahead - r * 45).addScaledVector(right, side + spread).addScaledVector(UPV, up + r * 6);
          if (spawnCCA(at)) launched++;
        }
      }
      spawnShockwave(pos); explode(pos, false);
      game.empFlash = Math.max(game.empFlash, 0.5);
      return tf('banner.ccaSwarm', { n: launched });
    },
    wing(w) { spawnCCA(w.group.position.clone().addScaledVector(fwdQ(w.logicQuat, t1), 200)); return 2; },
    passive(p) { p.gunDmgMul = 1.1; p.missileDmgMul = 1.1; p.lockSpeedMul = 0.7; p.mslEvade = 0.2; p.wingDmgMul = 1.25; },   // WING QUARTERBACK
  },
  'J-50': {   // VECTOR SURGE: agility + thrust, missiles lose lock, plasma wake (updatePlayer)
    cooldown: 16, sound: { clip: 'plasma', rate: 1.29, from: 350, to: 1680, duration: 0.21, pulses: 2 },
    use() {
      player.vectorSurge = 6; player.invuln = 0.4; game.empFlash = 0.3;
      for (const m of enemyMissiles()) { m.decoyed = true; m.maxSpeed = Math.min(m.maxSpeed, 640); }
    },
    wing: () => 3,
    passive(p) { p.mslEvade = 0.38; p.lockSpeedMul = 0.8; p.turnMul = 1.15; p.critChance = 0.1; p.hpMul = 0.9; },   // PHANTOM AGILITY
  },
};

/* ---------------- the player's two slots ---------------- */

/** Slot 1 holds the jet's own ability, slot 2 one borrowed from another jet. Both start ready. @returns {SpecialSlot} */
export function specialSlot(jetId) { const special = SPECIALS[jetId]; return { id: special ? jetId : null, cd: 0, max: special?.cooldown || 15 }; }
export function useSpecial(slot = 1) {
  const st = slot === 2 ? player.special2 : player.special;
  if (!st.id || st.cd > 0) { audio.ui('deny'); return; }
  st.cd = st.max;
  audio.special(st.id);
  showBanner(SPECIALS[st.id].use() || jetText(JETS.find(j => j.id === st.id), 'ability'));
}
/** @param {SpecialSlot} st */
export function coolSpecial(st, slot, dt) {
  if (st.cd <= 0) return;
  st.cd -= dt;
  if (st.cd <= 0) audio.specialReady(slot);
}

/* ---------------- a wingman's ---------------- */

/** @param {Wingman} w */
export function wingmanSpecial(w) {
  if (!w.target?.alive) return;
  const pos = w.group.position, id = JETS.find(j => j.shape === w.shape)?.id, special = SPECIALS[id];
  const burst = special ? special.wing(w) : 2;
  if (burst) missileBarrage(w, burst, 0.4, -0.08, 0.15, 0.9 * player.wingDmgMul);
  if (special) audio.special(id, pos);
  else audio.missile(false, pos);
  w.specialCd = rand(30, 45);
}

/* ---------------- shared ---------------- */

function enemyMissiles(pos = player.group.position, range = Infinity) {
  return missiles.filter(m => m.enemy && m.mesh.position.distanceToSquared(pos) < range * range);
}
function enemiesByDistance(pos) {
  return enemies.filter(e => e.alive).sort((a, b) => a.group.position.distanceToSquared(pos) - b.group.position.distanceToSquared(pos));
}
// Round-robin over the nearest live targets. Only the pilot can fire a blind salvo.
const barrageDir = new THREE.Vector3();
/** @param {Player | Wingman} shooter */
function missileBarrage(shooter, n, yaw, yLo, yHi, damage) {
  const ai = shooter !== player;
  const pos = shooter.group.position, targets = enemiesByDistance(pos);
  if (ai && !targets.length) return;
  const rotation = ai ? /** @type {Wingman} */ (shooter).logicQuat : shooter.group.quaternion;
  for (let k = 0; k < n; k++) {
    const target = targets.length ? targets[k % targets.length] : player.lockedTarget;
    const dir = fwdQ(rotation, barrageDir).applyAxisAngle(UPV, rand(-yaw, yaw));
    dir.y += rand(yLo, yHi);
    const m = spawnMissile(pos, dir.normalize(), target, false, damage);
    if (target) m.hardHome = true;
    if (ai) m.ai = true;
  }
  if (!ai) run.missiles += n;
}
