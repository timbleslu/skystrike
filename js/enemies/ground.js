/* SKYSTRIKE — enemies/ground.js: what stands or drives on the ground: SAM launcher, flak gun, radar, supply truck. */
import * as THREE from '../../vendor/three.module.min.js';
import { clamp, dryHeading, terrainH, TWO_PI } from '../core.js';
import { rand } from '../random.js';
import { enemies, game, missiles, player } from '../state.js';
import { t1, t2 } from '../vec.js';
import { cue, sound } from '../cues.js';
import { damagePlayer } from '../combat.js';
import { activeEnemyMissiles, enemyFireMissile, faceAlong, removeEnemy } from './common.js';
import { createEnemy } from './index.js';

/* What all four share. `act` is what the unit does each frame; it gets the distance to the player. */
/** @param {(e: Enemy, dt: number, dist: number) => void} act @returns {Omit<KindSpec, 'hp'>} */
function groundUnit(act) {
  return {
    ground: true, marker: 0xffa033,
    gunRadius: 17, points: 450, rp: 28, loot: 1, wingWeight: 2.4,
    counts: ['ground'], holdsWave: 'strike',
    color: '255,165,55',
    pop: 0.1, draw: turnToPlayer,
    update(e, dt) { act(e, dt, e.group.position.distanceTo(player.group.position)); },
    killed: strikeWavePay,
  };
}
/** @param {KindId} id @param {any} [opts] */
export function groundAt(id, x, z, opts) { return createEnemy(id, new THREE.Vector3(x, terrainH(x, z), z), opts); }

/* Launcher and gun face the player: a Blender model turns its turret (its front is -Z), a box model as a whole. A dish goes round. */
/** @param {Enemy} e */
function turnToPlayer(e, model, dt) {
  const { turret, dish, unitGLB } = model.userData, to = player.group.position, at = e.group.position;
  const angle = Math.atan2(to.x - at.x, to.z - at.z);
  if (dish) dish.rotation.y += dt * 1.2;
  if (turret && unitGLB) turret.rotation.y = angle + Math.PI;
  else if (turret) model.rotation.y = angle;
}
/* Endless strike waves pay once the whole site is down. A campaign strike pays for its core (siteFlattened). */
function strikeWavePay() {
  if (!game.strikeWaveActive || enemies.some(o => o.alive && o.kind.ground)) return;
  const pay = Math.round((60 + game.wave * 6) * player.rpMul);
  player.tp += pay; player.score += Math.round(1500 * player.scoreMul);
  cue.banner('banner.siteFlattened', { rp: pay }); sound.power(); cue.flash(0.4);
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
  cue.flakPuff(aim);
  const d2 = aim.distanceToSquared(player.group.position);
  if (d2 < 120 * 120) damagePlayer(rand(5, 9) * (1 - Math.sqrt(d2) / 120), aim);
}

/** Harmless itself; boosts every SAM launcher while it stands. @returns {KindSpec} */
export function radarKind() {
  return {
    ...groundUnit(() => {}),
    model: 'radar', hp: () => 110,
    killed() { cue.banner('banner.radarDown'); strikeWavePay(); },
  };
}

/* Drives off over land and is gone 7.8 km from the player. It need not die for a wave or a strike to be won. */
/** @returns {KindSpec} */
export function truckKind() {
  const unit = groundUnit((e, dt, d) => {
    const p = e.group.position, turn = dryHeading(p.x, p.z, e.heading) - e.heading;
    e.heading += clamp(turn, -2 * dt, 2 * dt);
    faceAlong(e, t1.set(Math.sin(e.heading), 0, Math.cos(e.heading)));
    p.addScaledVector(t1, dt * e.speed);
    p.y = terrainH(p.x, p.z);
    if (d > 7800) { removeEnemy(e); cue.banner('banner.convoyEscaped'); }
  });
  return {
    ...unit, model: 'truck', hp: () => 45, holdsWave: false,
    setup(e, { heading = rand(0, TWO_PI), speed = 46 } = {}) { e.heading = heading; e.speed = speed; },
  };
}
