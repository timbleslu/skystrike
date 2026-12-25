/* SKYSTRIKE — enemies/bomber.js: big, slow and passing through: the bomber, the courier to chase, the bomber on a raid. */
import * as THREE from '../../vendor/three.module.min.js';
import { clamp, damp } from '../core.js';
import { rand } from '../random.js';
import { DIFFS } from '../prefs.js';
import { player, run } from '../state.js';
import { dirToQuat, fwdOf, fwdQ, q1, q2, t1, t2, t3, t4, t5, ZAX } from '../vec.js';
import { t, tf } from '../i18n.js';
import { terrainH } from '../engine.js';
import { dropBombs, pickRaidTarget } from '../missions.js';
import { radioKey, showBanner } from '../ui-hud.js';
import {
  activeEnemyMissiles, airPoint, enemyFireGun, enemyFireMissile, enemyFlares, faceAlong, leaveTrail, moveEnemy, nearestMissileSq, raidPoint,
  removeEnemy, tickHitFlash, updateMarker
} from './common.js';
import { createEnemy } from './index.js';

/** Crosses the sky along e.escapeDir and is gone 12 km from where it appeared. `target`: the mission asks for it. @returns {KindSpec} */
export function bomberKind() {
  return {
    model: 'bomber', bigBlast: true, wingPriority: true, holdsWave: false,
    marker: 0xffb060, trail: { color: 0xffd0a0, opacity: 0.45, every: 0.05 },
    hp: wave => 240 + wave * 8, speed: 150, turnRate: 0.5, fireCd: [0.6, 2], missileCd: [3, 7], bulletAmmo: 90, missileAmmo: 2, flareAmmo: 4,
    gunRadius: 22, missileRadius: 95,
    points: 3000, rp: 150, loot: 1,
    color: '255,176,96', blip: 5, label: () => t('hud.bomber'),
    setup(e, { target = false } = {}) {
      e._missionTarget = target;
      e.spawnPos = e.group.position.clone();
      e.escapeDir = new THREE.Vector3().copy(player.group.position).sub(e.spawnPos); e.escapeDir.y *= 0.2; e.escapeDir.normalize();
      faceAlong(e, e.escapeDir);
    },
    spawn(opts) { const e = createEnemy('bomber', airPoint(5500, 5500, -150, 500, 700, 4200), opts); showBanner(t('banner.bomberDetected')); return e; },
    update: crossSky,
    killed() { showBanner(t('banner.bomberDown')); },
  };
}

/** CHASE: one fast, flaring target that appears ahead and runs AWAY; the 12 km rule is the border.
   Credited as an intercept target. @returns {KindSpec} */
export function courierKind() {
  const bomber = bomberKind();
  return {
    ...bomber, marker: 0xff6a3a,
    hp: wave => Math.round(bomber.hp(wave) * 1.3), speed: 215, flareAmmo: 5,
    label: e => e.callsign,
    setup(e) { bomber.setup(e, { target: true }); e.callsign = t('callsign.courier'); },
    spawn() {
      const p = player.group.position, fwd = fwdOf(player.group, t1), fl = Math.hypot(fwd.x, fwd.z) || 1;
      const fx = fwd.x / fl, fz = fwd.z / fl;
      const x = p.x + fx * 2300 + rand(-500, 500), z = p.z + fz * 2300 + rand(-500, 500);
      const e = createEnemy('courier', new THREE.Vector3(x, clamp(p.y + rand(0, 400), terrainH(x, z) + 700, 4000), z));
      e.escapeDir.set(fx + rand(-0.3, 0.3), 0, fz + rand(-0.3, 0.3)).normalize();
      faceAlong(e, e.escapeDir);
      showBanner(t('banner.courier'));
      return e;
    },
  };
}

/** Bores in on a friendly unit, drops a stick of bombs over it, then leaves. @returns {KindSpec} */
export function raidBomberKind() {
  const raiding = e => !!e.raid && !e.bombed;
  return {
    ...bomberKind(), speed: 165, raiding,
    label: e => raiding(e) ? '⚠ ' + tf('hud.bombRun', { d: (Math.max(0, e.raidDist || 0) / 1000).toFixed(1) }) : t('hud.bomber'),
    spawn() {
      const target = pickRaidTarget(player.group.position);
      const pos = raidPoint(target); pos.y = clamp(pos.y + 300, 900, 4200);
      const e = createEnemy('raidBomber', pos);
      e.raid = target;
      e.escapeDir.copy(target ? target.group.position : player.group.position).sub(pos).setY(0).normalize();
      faceAlong(e, e.escapeDir);
      showBanner(t('banner.bomberRun'));
      radioKey('ovl', 'comms.gen.bomberRun');
      return e;
    },
    update(e, dt) {
      if (e.raid) {
        const target = (e.raid.alive && !e.raid.delivered) ? e.raid : pickRaidTarget(e.group.position);
        e.raid = target || null;
        if (target && !e.bombed) {
          const dx = target.group.position.x - e.group.position.x, dz = target.group.position.z - e.group.position.z;
          const dh = Math.hypot(dx, dz);
          e.escapeDir.set(dx / (dh || 1), 0, dz / (dh || 1));
          e.raidDist = dh;
          if (dh < 230 + e.speed * 0.9) { e.bombed = true; dropBombs(e, target); }   // lead the release by ~0.9s of travel
        }
      }
      crossSky(e, dt);
    },
  };
}
/** @param {Enemy} e */
function crossSky(e, dt) {
  const desired = t2.copy(e.escapeDir);
  const agl = e.group.position.y - terrainH(e.group.position.x, e.group.position.z);
  if (agl < 320) desired.y = Math.max(desired.y, 0.18);
  desired.normalize();
  dirToQuat(desired, q1);
  const pf = fwdQ(e.logicQuat, t4);   // heading BEFORE the turn — bank follows the turn rate
  e.logicQuat.rotateTowards(q1, e.turnRate * dt * (e.stun > 0 ? 0.35 : 1));
  const nf = fwdQ(e.logicQuat, t3);
  const cross = t5.copy(pf).cross(nf);
  e.bank = damp(e.bank, clamp(-cross.y / Math.max(dt, 1e-3) * 0.9, -0.5, 0.5), 3, dt);   // ~0.45 rad at the 0.5 rad/s max turn
  q2.setFromAxisAngle(ZAX, e.bank);
  e.group.quaternion.copy(e.logicQuat).multiply(q2);
  moveEnemy(e, nf, dt);
  leaveTrail(e, dt);
  updateMarker(e);
  tickHitFlash(e, dt, 0.08);
  const d = e.group.position.distanceTo(player.group.position);
  const canShoot = !player.stealth && player.empBurst <= 0 && !(e.stun > 0);
  if (d < 1500 && canShoot && e.bulletAmmo > 0) { e.fireCd -= dt; if (e.fireCd <= 0) { enemyFireGun(e); e.fireCd = rand(0.5, 1.0) * DIFFS[run.rules.difficulty].fire; } }
  e.missileCd -= dt;
  if (d < 2600 && canShoot && player.jammer <= 0 && e.missileAmmo > 0 && e.missileCd <= 0 && activeEnemyMissiles() < 6) {
    enemyFireMissile(e, t1.copy(player.group.position).sub(e.group.position).normalize());
    e.missileCd = rand(4, 7) * DIFFS[run.rules.difficulty].missile;
  }
  if (nearestMissileSq(e) < 640000) { e.flareCd -= dt; if (e.flareCd <= 0 && e.flareAmmo > 0) { enemyFlares(e); e.flareCd = 2.2; } }
  if (e.group.position.distanceToSquared(e.spawnPos) > 144000000) {
    removeEnemy(e);
    if (!e.bombed) showBanner(t('banner.bomberEscaped'));
  }
}
