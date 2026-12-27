/* SKYSTRIKE — feedback.js: short reactions of the screen: flashes, shaking, the arc that points to where a hit came from.
   stage.js starts them; the HUD, the camera and view.js show them; they fade with every picture. */
import * as THREE from '../vendor/three.module.min.js';
import { decayShake } from './core.js';
import { settings } from './prefs.js';

export const feedback = {
  flash: 0,                            // how white the screen is, 0..1
  // seconds left
  kill: 0,                             // glow at the edge after a kill
  damage: 0,                           // red border after a hit
  hit: 0,                              // arc that points along `hitFrom`
  lock: 0,                             // box that snaps onto a locked target
  muzzle: 0,                           // fire at the gun
  // how strongly the camera shakes, in two ways
  recoil: 0, shake: 0,
};
export const hitFrom = new THREE.Vector3();   // direction in the world

const IMPACT = { light: 0.35, standard: 1, heavy: 1.7 };   // Settings > Impact
const FELT = new Set(['shake', 'recoil', 'flash']);
/** Starts `name`, unless it is already going on more strongly: reactions never add up. */
export function react(name, amount) { feedback[name] = Math.max(feedback[name], FELT.has(name) ? amount * IMPACT[settings.impact] : amount); }
export function fadeFeedback(dt) {
  for (const name in feedback) feedback[name] = name === 'shake' ? decayShake(feedback.shake, dt) : Math.max(0, feedback[name] - dt);
}
export function clearFeedback() { for (const name in feedback) feedback[name] = 0; }
