/* SKYSTRIKE — view.js: how the things of the fight look in each picture. It only reads them; what they do is in the rules. */
import * as THREE from '../vendor/three.module.min.js';
import { clamp, TWO_PI } from './core.js';
import { vary } from './random.js';
import { player } from './state.js';
import { fwdOf, rightOf } from './vec.js';
import { feedback } from './feedback.js';
import { playerRibbons, ribbonEmit } from './trails.js';
import { animEngines } from './models.js';

const back = new THREE.Vector3(), right = new THREE.Vector3(), from = new THREE.Vector3();

/** One shot: every one lights up in another size and angle. */
export function flashMuzzle() {
  const { muzzle } = player.group.userData;
  muzzle.scale.setScalar(vary(11, 18)); muzzle.material.rotation = vary(0, TWO_PI);
  feedback.muzzle = 0.045;
}
export function drawPlayer(dt) {
  const { group, throttle, stats } = player, boost = player.overdrive > 0;
  const { span, engines, muzzle } = group.userData;
  const pos = group.position;
  fwdOf(group, back).negate(); rightOf(group, right);

  // vapour from the wingtips while pulling hard; it eases in and out
  const rb = playerRibbons();
  rb.tipK += ((player.pulling ? 1 : 0) - rb.tipK) * Math.min(1, dt * 6);
  ribbonEmit(rb.tipL, from.copy(pos).addScaledVector(right, -span), rb.tipK);
  ribbonEmit(rb.tipR, from.copy(pos).addScaledVector(right, span), rb.tipK);
  // contrails: at full burner, and always in the cold air up high
  const hot = boost ? 1 : (throttle > 0.95 && player.speed > stats.maxSpeed * 0.92) ? 0.55 : 0;
  const high = clamp((pos.y - 3000) / 900, 0, 1) * 0.8;
  rb.conK += (Math.max(hot, high) - rb.conK) * Math.min(1, dt * 3);
  ribbonEmit(rb.conL, from.copy(pos).addScaledVector(right, -3).addScaledVector(back, 10), rb.conK);
  ribbonEmit(rb.conR, from.copy(pos).addScaledVector(right, 3).addScaledVector(back, 10), rb.conK);

  for (const { glow, flame } of engines || []) {
    // the glow is only the hot nozzle mouth; the faded flame cone carries the plume
    glow.scale.set(1, 1, (0.75 + throttle * 0.24 + (boost ? 0.27 : 0)) * vary(0.9, 1.1));
    glow.material.opacity = 0.1 + throttle * 0.16;
    flame.scale.set(1, 1, (0.5 + throttle * 1.5 + (boost ? 2.4 : 0)) * vary(0.82, 1.18));
    flame.material.opacity = 0.32 + throttle * 0.45;
    flame.material.color.setHex(boost ? 0xff7a2a : player.jet.accent);
  }
  animEngines(group, throttle);
  muzzle.visible = feedback.muzzle > 0;
}
