/* SKYSTRIKE — enemies/boss.js: the wave boss with its three special attacks, and the phases every boss goes through. */
import * as THREE from '../../vendor/three.module.min.js';
import { clamp, nextBossPhase, rand, resolveBossPhase } from '../core.js';
import { game, player, run, wingmen } from '../state.js';
import { fwdQ, t1, t3, UPV } from '../vec.js';
import { t } from '../i18n.js';
import { audio } from '../audio.js';
import { applyWeather, ASSET, camera, particles, scene } from '../engine.js';
import { damagePlayer, spawnMissile, spawnSmoke } from '../combat.js';
import { radioKey, shakeCam, showBanner } from '../ui-hud.js';
import { haptic } from '../controls.js';
import { damageWingman } from '../wingmen.js';
import { dogfight, dogfightNumbers, fighterKind } from './fighter.js';
import { createEnemy, spawnEnemy } from './index.js';

/** @returns {KindSpec} */
export function bossKind() {
  return {
    ...fighterKind(),
    model: 'boss', shapes: undefined, boss: true, major: true, bigBlast: true, wingPriority: true,
    paint: { emissive: 0x550033, intensity: 0.7 }, marker: 0xff39c8, markerScale: 1.7, trail: { color: 0xff9adf, opacity: 0.4, every: 0.06 },
    hp: wave => 1000 + wave * 70, turnRate: 0.82, bulletAmmo: 600, missileAmmo: 24, flareAmmo: 10, flares: 0, roundDmg: 6,
    dogfight: dogfightNumbers({
      range: 1700, near: 1150, cruise: 178, gunRunSpeed: 200,
      gunRange: 2200, rounds: 3, fireEvery: [0.24, 0.5], gunRunFireEvery: [0.24, 0.5],
      missileRange: 3000, missileEvery: [3.5, 6], missileCap: 8, salvo: e => 1 + e.phase,
    }),
    gunRadius: 72, missileRadius: 130, missileKills: false,
    points: 6000, rp: 380, loot: 1, counts: ['boss', 'kills'],
    color: 'boss', blip: 5, hudSize: 1.7, label: () => t('hud.boss'), quietLabel: false,
    setup(e) { e.phase = 1; },
    spawn() {
      const p = player.group.position;
      return createEnemy('boss', new THREE.Vector3(p.x + rand(-1200, 1200), p.y + 450, p.z - 4200));
    },
    update(e, dt) {
      const dist = dogfight(e, dt);
      e.group.userData.ring.rotation.z += dt * 2;
      if (!(e.stun > 0)) tickSpecial(e, dt, dist);
    },
    damaged: advancePhase,
    killed() { showBanner(t('banner.bossDestroyed')); game.empFlash = 0.5; },
  };
}

/* ---------------- phases ---------------- */

/* nextBossPhase only advances, so each change happens once even if HP goes up and down; a big hit may skip one. */
/** @param {Enemy} e */
export function advancePhase(e) {
  const phase = nextBossPhase(e.phase, e.hp / e.maxHp);
  while (e.phase < phase) enterPhase(e, e.phase + 1);
}
/** @param {Enemy} e */
function enterPhase(e, ph) {
  e.phase = ph;
  applyPhase(e, ph);
  game.empFlash = Math.max(game.empFlash, ph >= 3 ? 0.6 : 0.45);
  if (e.group.userData.body) e.group.userData.body.emissiveIntensity = ph >= 3 ? 2.4 : 1.8;
  if (e.group.userData.core) e.group.userData.core.material.emissiveIntensity = ph >= 3 ? 5.5 : 3.5;
  if (ph >= 3) for (let i = 0; i < 6; i++) spawnSmoke(e.group.position, 0xff5a8a, 2.2);   // armor shed
  showBanner(t(ph >= 3 ? 'banner.bossPhase3' : 'banner.bossPhase2'));
  const say = e._phaseCfg?.[ph - 1]?.say;
  if (say) radioKey('boss', 'comms.' + say);
  audio.power(); audio.warn();
  haptic([40, 30, 60]);
  shakeCam(ph >= 3 ? 1.0 : 0.8);
}
/* The numbers of a phase, without the show. The first turnRate is kept in phaseState.baseTurnRate, so each phase
   multiplies the true base. */
/** @param {Enemy} e */
export function applyPhase(e, ph) {
  const base = e.phaseState?.baseTurnRate ?? e.turnRate;
  e.phaseState = resolveBossPhase(e._phaseCfg || null, ph, base);
  e.turnRate = e.phaseState.turnRate;
  const weather = e._phaseCfg?.[ph - 1]?.weather;
  if (weather) applyWeather(weather, true);
}

/* ---------------- special attacks: shockwave, missile barrage, drones ---------------- */

/** @param {Enemy} e */
function tickSpecial(e, dt, dist) {
  if (e.specialCd == null) { e.specialCd = rand(5, 8); e.attack = null; e.tele = 0; e.teleMax = 1; }
  const u = e.group.userData;

  if (e.attack) {
    e.tele -= dt;
    const f = 1 - clamp(e.tele / e.teleMax, 0, 1);
    if (u.core) u.core.material.emissiveIntensity = 1.2 + f * 4.8 + Math.sin(run.time * 30) * 0.6;
    if (u.ring) u.ring.scale.setScalar(1 + f * 0.55);
    if (e.tele <= 0) {
      fireSpecial(e);
      e.attack = null;
      if (u.core) u.core.material.emissiveIntensity = 1.2;
      if (u.ring) u.ring.scale.setScalar(1);
      e.specialCd = (e.phase >= 3 ? rand(2.6, 4.2) : e.phase >= 2 ? rand(3.5, 5.5) : rand(6, 9)) / (e.phaseState?.fireMul || 1);
    }
    return;
  }

  if (dist > 3400) { e.specialCd = Math.min(e.specialCd, 1.5); return; }
  e.specialCd -= dt;
  if (e.specialCd <= 0) {
    const roll = Math.random();
    e.attack = dist < 1000 && roll < 0.4 ? 'pulse' : roll < 0.7 ? 'barrage' : 'drones';
    e.tele = e.teleMax = e.attack === 'pulse' ? 0.9 : 1.2;
    showBanner(e.attack === 'pulse' ? t('banner.shockwavePulse') : e.attack === 'barrage' ? t('banner.missileBarrage') : t('banner.droneDeploy'));
    audio.warn(); audio.blip(300, 0.2, 'sawtooth', 0.13, 90);
  }
}
/** @param {Enemy} e */
function fireSpecial(e) {
  const pp = e.group.position;
  const enr = e.phase >= 2;
  const p3 = e.phase >= 3;
  if (e.attack === 'barrage') {
    const count = (p3 ? 16 : enr ? 12 : 8) + (e.phaseState?.extraMissiles || 0);
    const fwd = fwdQ(e.logicQuat, t3);
    const spread = p3 ? 3.1 : enr ? 2.6 : 1.9;
    for (let i = 0; i < count; i++) {
      const a = (count > 1 ? (i / (count - 1) - 0.5) : 0) * spread;
      const dir = t1.copy(fwd).applyAxisAngle(UPV, a);
      dir.y += rand(-0.05, 0.13); dir.normalize();
      spawnMissile(pp, dir, null, true, 0.8);
    }
    audio.missile(false, pp); audio.blip(220, 0.3, 'sawtooth', 0.12, 70);
  } else if (e.attack === 'drones') {
    spawnEnemy('drone', { n: p3 ? 6 : enr ? 5 : 3, origin: pp });
  } else if (e.attack === 'pulse') {
    spawnPulseRing(pp);
    game.empFlash = 0.5;
    audio.explode(true, pp); audio.blip(120, 0.5, 'sine', 0.16, 40);
    if (player.invuln <= 0 && pp.distanceTo(player.group.position) < 900) {
      damagePlayer(p3 ? 46 : enr ? 38 : 26, pp);
    }
    for (let i = 0; i < wingmen.length; i++) { const w = wingmen[i]; if (w.alive && pp.distanceToSquared(w.group.position) < 810000) damageWingman(w, p3 ? 85 : enr ? 70 : 50); }
  }
}
function spawnPulseRing(pos) {
  const ring = new THREE.Mesh(ASSET.bigRingGeo,
    new THREE.MeshBasicMaterial({ color: 0xff39c8, transparent: true, opacity: 0.9, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  ring.position.copy(pos); if (camera) ring.lookAt(camera.position); scene.add(ring);
  particles.push({ mesh: ring, vel: null, life: 0.9, max: 0.9, type: 'ring', ringK: 150 });
}
