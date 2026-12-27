/* SKYSTRIKE — camera.js: where the pilot looks from: behind the jet, close behind it, or out of the cockpit.
   Two ways of flying it (Settings > Flight feel): steady, or cinematic: low and near, wider with speed, leaning into turns. */
import * as THREE from '../vendor/three.module.min.js';
import { CAMSHAKE_K, clamp, lerp, terrainH } from './core.js';
import { vary } from './random.js';
import { settings } from './prefs.js';
import { game, player } from './state.js';
import { fwdOf, q1, t1, t2, t3 } from './vec.js';
import { feedback } from './feedback.js';
import { audio } from './audio.js';
import { t, tf } from './i18n.js';
import { camera } from './engine.js';
import { showBanner } from './ui-hud.js';
import { down, mouseRight } from './controls.js';

const NAMES = ['CHASE', 'CLOSE', 'COCKPIT'], COCKPIT = 2;
/* Metres above and behind the jet, the angle of view at rest and at full speed, how fast it follows, how far it leans with the wings. */
const STYLES = {
  steady: [{ up: 7.5, back: 27, fov: 72, fast: 72, follow: 9, lean: 0 }, { up: 4.6, back: 15, fov: 72, fast: 72, follow: 9, lean: 0 }],
  cinematic: [{ up: 4.4, back: 20, fov: 62, fast: 88, follow: 6.5, lean: 0.35 }, { up: 2.8, back: 12.5, fov: 62, fast: 88, follow: 6.5, lean: 0.35 }],
};
const COCKPIT_FOV = 72;
const lookingAt = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), wingsUp = new THREE.Vector3();
let flownBy = null, lookedBack = false;                // whose flight `lookingAt` belongs to; was the last picture a look back?

/** The next picture starts behind the jet instead of flying there. */
export function cutCamera() { flownBy = null; }
export function updateCamera(dt) {
  const p = player.group, fwd = fwdOf(p, t1);
  const trackCam = mouseRight && player.lockedTarget && player.lockedTarget.alive;
  const lookBack = down('KeyV') && !trackCam;
  const cut = lookBack || lookedBack || flownBy !== player;   // don't sweep through the jet, nor in from the hangar
  lookedBack = lookBack;
  flownBy = player;

  let fov = COCKPIT_FOV;
  p.visible = game.camMode !== COCKPIT;
  if (game.camMode === COCKPIT) {
    camera.position.copy(t2.set(0, 1.3, -3.8).applyQuaternion(p.quaternion).add(p.position));
    camera.up.set(0, 1, 0);
    if (lookBack) camera.lookAt(t3.copy(p.position).addScaledVector(fwd, -60));
    else if (trackCam) camera.lookAt(player.lockedTarget.group.position);
    else camera.quaternion.slerp(q1.copy(p.quaternion), 1 - Math.exp(-24 * dt));
  } else {
    const style = STYLES[settings.cameraStyle][game.camMode], pace = clamp(player.speed / player.stats.maxSpeed, 0, 1.2);
    fov = lerp(style.fov, style.fast, pace * pace);
    const off = t2.set(0, style.up, style.back);
    if (lookBack) { off.z *= -0.82; off.y *= 0.8; }
    const desired = off.applyQuaternion(p.quaternion).add(p.position);
    desired.y = Math.max(desired.y, terrainH(desired.x, desired.z) + 8);
    const look = trackCam ? t3.copy(player.lockedTarget.group.position) : t3.copy(p.position).addScaledVector(fwd, lookBack ? -90 : 90);
    if (cut) { lookingAt.copy(look); camera.position.copy(desired); } else {
      lookingAt.lerp(look, 1 - Math.exp(-13 * dt));
      camera.position.lerp(desired, 1 - Math.exp(-style.follow * dt));
    }
    camera.up.copy(up);
    if (style.lean) camera.up.lerp(wingsUp.copy(up).applyQuaternion(p.quaternion), style.lean).normalize();
    camera.lookAt(lookingAt);
  }
  fov = cut ? fov : lerp(camera.fov, fov, 1 - Math.exp(-3 * dt));
  if (Math.abs(fov - camera.fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }

  const { recoil, shake } = feedback, jolt = recoil * 3 + shake * CAMSHAKE_K;
  if (jolt > 0) {
    camera.position.x += vary(-1, 1) * jolt;
    camera.position.y += vary(-1, 1) * jolt;
    camera.position.z += vary(-1, 1) * recoil * 2;
  }
  camera.updateMatrixWorld();   // Camera.updateMatrixWorld also refreshes matrixWorldInverse
}
export function cycleCamera() {
  game.camMode = (game.camMode + 1) % NAMES.length;
  flownBy = null;
  audio.ui('tab');
  showBanner(tf('banner.cam', { name: t('cam.' + NAMES[game.camMode]) }));
}
