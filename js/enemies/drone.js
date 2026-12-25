/* SKYSTRIKE — enemies/drone.js: kamikaze drones. They come in a swarm, home in and blow up on contact. */
import * as THREE from '../../vendor/three.module.min.js';
import { lerp, TWO_PI } from '../core.js';
import { rand } from '../random.js';
import { player, run } from '../state.js';
import { dirToQuat, fwdQ, q1, t1, t2, t3, t4, t5, UPV } from '../vec.js';
import { t } from '../i18n.js';
import { audio } from '../audio.js';
import { terrainH } from '../engine.js';
import { explode } from '../effects.js';
import { damagePlayer } from '../combat.js';
import { showBanner } from '../ui-hud.js';
import { airPoint, faceAlong, isScrambled, leaveTrail, moveEnemy, removeEnemy, tickHitFlash } from './common.js';
import { createEnemy } from './index.js';

const LIFETIME = 16;   // seconds, then it blows itself up, so drones can never keep a wave from ending
const HIT_DAMAGE = 16;

/** @returns {KindSpec} */
export function droneKind() {
  return {
    model: 'drone', trail: { color: 0xff5a3a, opacity: 0.5, every: 0.04 },
    hp: wave => 16 + wave * 2.2,   // steep growth keeps late swarms from being one-tapped
    speed: [150, 190], turnRate: [1.55, 2.05],
    gunRadius: 16, missileRadius: 50, missileKills: true,
    points: 250, rp: 12, loot: 0.12, wingWeight: 0.8,
    color: 'danger', blip: 3, bracket: 'diamond',
    setup(e) {
      e.wob = rand(0, TWO_PI);
      e.droneLife = LIFETIME;
      faceAlong(e, t1.copy(player.group.position).sub(e.group.position).normalize());
    },
    spawn({ n = 4, origin = null } = {}) {
      const base = origin ? origin.clone() : airPoint(2200, 3600, -200, 500, 350, 4300);
      for (let i = 0; i < n; i++) createEnemy('drone', base.clone().add(new THREE.Vector3(rand(-220, 220), rand(-130, 130), rand(-220, 220))));
      showBanner(t('banner.droneSwarm'));
      audio.warn(); audio.blip(360, 0.18, 'sawtooth', 0.12, 140);
    },
    update: homeIn,
  };
}

/* Cloak and EMP break its tracking. */
/** @param {Enemy} e */
function homeIn(e, dt) {
  const toP = t1.copy(player.group.position).sub(e.group.position);
  const dist = toP.length(); toP.multiplyScalar(1 / Math.max(dist, 0.001));
  const u = e.group.userData;

  const canSee = !player.stealth && !isScrambled(e);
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

  leaveTrail(e, dt);
  if (u.shell) u.shell.rotation.y += dt * 5;
  const pulse = Math.sin(run.time * 20 + (e.wob || 0));   // core + glow throb in phase
  if (u.core) u.core.material.emissiveIntensity = 1.2 + 0.6 * pulse;
  if (u.glow) u.glow.material.opacity = 0.6 + 0.35 * pulse;
  tickHitFlash(e, dt, 0.2);

  const contact = canSee && player.invuln <= 0 && dist < 36;
  if (contact) damagePlayer(HIT_DAMAGE, e.group.position);
  e.droneLife -= dt;
  if (contact || e.droneLife <= 0) { explode(e.group.position, false); removeEnemy(e); }
}
