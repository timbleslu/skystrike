/* SKYSTRIKE — enemies/ground.js: what stands or drives on the ground: SAM launcher, flak gun, radar, supply truck. */
import * as THREE from '../../vendor/three.module.min.js';
import { rand } from '../core.js';
import { enemies, game, missiles, player } from '../state.js';
import { t1, t2 } from '../vec.js';
import { t, tf } from '../i18n.js';
import { audio } from '../audio.js';
import { glowTex, particles, particleSprite, scene, surfaceH, terrainH } from '../engine.js';
import { flipReady } from '../fx-flip.js';
import { damagePlayer, explode, spawnFlip } from '../combat.js';
import { showBanner } from '../ui-hud.js';
import { activeEnemyMissiles, enemyFireMissile, removeEnemy, tickHitFlash, updateMarker } from './common.js';
import { createEnemy } from './index.js';

/* What all four share. `act` is what the unit does each frame; it gets the distance to the player. */
/** @param {(e: Enemy, dt: number, dist: number) => void} act @returns {Omit<KindSpec, 'hp'>} */
function groundUnit(act) {
  return {
    ground: true, marker: 0xffa033,
    gunRadius: 17, points: 450, rp: 28, loot: 1, wingWeight: 2.4,
    counts: ['ground'], holdsWave: 'strike',
    color: '255,165,55',
    setup(e) { const p = e.group.position; p.y = Math.max(p.y, surfaceH(p.x, p.z)); },   // never below the visible surface
    update(e, dt) {
      faceTurret(e);
      act(e, dt, e.group.position.distanceTo(player.group.position));
      if (!e.alive) return;
      tickHitFlash(e, dt, 0.1);
      updateMarker(e);
    },
    killed: strikeWavePay,
  };
}
/** @param {KindId} id @param {any} [opts] */
export function groundAt(id, x, z, opts) { return createEnemy(id, new THREE.Vector3(x, terrainH(x, z), z), opts); }

/* yaw-only traverse to face the player (Blender units turn the turret; box units the whole group) */
/** @param {Enemy} e */
function faceTurret(e) {
  const tur = e.group.userData.turret;
  if (!tur) return;
  const pp = player.group.position, gp = e.group.position, a = Math.atan2(pp.x - gp.x, pp.z - gp.z);
  if (e.group.userData.unitGLB) tur.rotation.y = a + Math.PI - e.group.rotation.y;   // model forward is -Z
  else e.group.rotation.set(0, a, 0);
}
/* Endless strike waves pay once the whole site is down. A campaign strike pays for its core (siteFlattened). */
function strikeWavePay() {
  if (!game.strikeWaveActive || enemies.some(o => o.alive && o.kind.ground)) return;
  const pay = Math.round((60 + game.wave * 6) * player.rpMul);
  player.tp += pay; player.score += Math.round(1500 * player.scoreMul);
  showBanner(tf('banner.siteFlattened', { rp: pay })); audio.power(); game.empFlash = Math.max(game.empFlash, 0.4);
}

/** Fires missiles; a radar station in the area makes it reach further and fire faster. @returns {KindSpec} */
export function samKind() {
  return {
    ...groundUnit((e, dt, d) => {
      const boosted = enemies.some(o => o.alive && o.kind.id === 'radar');
      e.missileCd -= dt;
      if (d < (boosted ? 4800 : 3200) && !player.stealth && player.empBurst <= 0 && player.jammer <= 0 && !(e.stun > 0) && e.missileCd <= 0 && e.missileAmmo > 0 && activeEnemyMissiles() < 5) {
        const dir = t1.copy(player.group.position).sub(e.group.position).normalize(); dir.y = Math.max(dir.y, 0.35); dir.normalize();
        enemyFireMissile(e, dir, t2.copy(e.group.position).setY(e.group.position.y + 9));
        missiles[missiles.length - 1].fromGround = true;
        e.missileCd = rand(5, 9) * (boosted ? 0.7 : 1);
      }
    }),
    model: 'sam', hp: () => 75, missileCd: [3, 7], missileAmmo: 4,
  };
}

/** Bursts flak round the player's path. @returns {KindSpec} */
export function aaaKind() {
  return {
    ...groundUnit((e, dt, d) => {
      e.missileCd -= dt;          // reused as the flak timer
      if (d < 1500 && player.group.position.y - e.group.position.y < 1100 && e.missileCd <= 0) {
        e.missileCd = rand(1.1, 1.8);
        flakBurst();
      }
    }),
    model: 'aaa', hp: () => 90, missileCd: [3, 7],
  };
}
function flakBurst() {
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

/** Harmless itself; boosts every SAM launcher while it stands. @returns {KindSpec} */
export function radarKind() {
  return {
    ...groundUnit((e, dt) => { if (e.group.userData.dish) e.group.userData.dish.rotation.y += dt * 1.2; }),
    model: 'radar', hp: () => 110,
    killed() { showBanner(t('banner.radarDown')); strikeWavePay(); },
  };
}

/* Drives off along `dir` and is gone 7.8 km from the player. It need not die for a wave or a strike to be won. */
/** @returns {KindSpec} */
export function truckKind() {
  const unit = groundUnit((e, dt, d) => {
    const p = e.group.position;
    p.addScaledVector(e.truckDir, dt * e.speed);
    p.y = Math.max(terrainH(p.x, p.z), surfaceH(p.x, p.z));
    if (d > 7800) { removeEnemy(e); showBanner(t('banner.convoyEscaped')); }
  });
  return {
    ...unit, model: 'truck', hp: () => 45, holdsWave: false,
    setup(e, { dir = new THREE.Vector3(rand(-1, 1), 0, rand(-1, 1)).normalize(), speed = 46 } = {}) {
      unit.setup(e, null);
      e.truckDir = dir; e.speed = speed;
    },
  };
}
