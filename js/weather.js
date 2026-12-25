/* SKYSTRIKE — weather.js: the weather as the fight feels it: locks, clouds to hide in, gusts and lightning. How it looks is in engine.js. */
import * as THREE from '../vendor/three.module.min.js';
import { gustStrength, lightningScrambleChance, resolveWeather, TWO_PI, WEATHER_BLEND_SECS, weatherLockRangeAt } from './core.js';
import { dice, makeRng, ownDice, rand } from './random.js';
import { missiles, player, weather } from './state.js';
import { t } from './i18n.js';
import { SEA_LEVEL_Y, showLightning, showWeather, terrainH } from './engine.js';
import { showBanner } from './ui-hud.js';

/* ---------------- clouds ---------------- */

/* Both sides hide in them. Their sizes never change; each run's seed places them anew. */
const sizes = makeRng(34);
export const clouds = Array.from({ length: 34 }, () => {
  const size = 300 + sizes() * 340;
  return { position: new THREE.Vector3(), size, radius: size * 1.55 };
});
export let cloudLayout = 0;              // counts the placings, so that what is drawn from the layout can follow
function placeClouds() {
  ownDice('clouds', () => { for (const c of clouds) c.position.set(rand(-10000, 10000), rand(680, 2500), rand(-10000, 10000)); });
  cloudLayout++;
}
placeClouds();
export function inCloud(pos) {
  for (const c of clouds) if (pos.distanceToSquared(c.position) < c.radius * c.radius) return true;
  return false;
}

/* ---------------- what the weather is ---------------- */

/* Counts for locks at once. Its look, gusts and lightning build up over WEATHER_BLEND_SECS when `smooth`. */
export function setWeather(type, smooth = false) {
  const w = resolveWeather(type);
  weather.type = w.type;
  weather.fullLockRangeMul = weather.lockRangeMul = w.lockRangeMul;
  weather.lockSpeedMul = w.lockSpeedMul;
  weather.blend = smooth ? 0 : 1;
  showWeather(smooth);
}

const gust = { x: 0, z: 0, toX: 0, toZ: 0, t: 0 };   // the push now, the one it turns into, seconds until the next turn
let strikeT = 5;                                     // seconds until the next lightning
/* How every run starts. */
export function resetWeather() {
  placeClouds();
  Object.assign(gust, { x: 0, z: 0, toX: 0, toZ: 0, t: 0 });
  strikeT = 5;
  setWeather('clear');
}

/* How hard a storm shakes the player: hardest close to the ground. */
export function gustAtPlayer() {
  const p = player.group.position;
  return gustStrength(weather.type, p.y - Math.max(terrainH(p.x, p.z), SEA_LEVEL_Y)) * weather.blend;
}
export function stepWeather(dt) {
  for (const c of clouds) { c.position.x += 14 * dt; if (c.position.x > 13000) c.position.x = -13000; }
  if (weather.blend < 1) weather.blend = Math.min(1, weather.blend + dt / WEATHER_BLEND_SECS);
  if (!player) return;
  const p = player.group.position;
  weather.lockRangeMul = weatherLockRangeAt(weather.type, weather.fullLockRangeMul, p.y);   // locks reach further above the fog
  const push = gustAtPlayer();
  if (push > 0) {
    gust.t -= dt;
    if (gust.t <= 0) {
      const a = rand(0, TWO_PI), m = rand(10, 36);
      gust.toX = Math.cos(a) * m; gust.toZ = Math.sin(a) * m; gust.t = rand(1.5, 4.5);
    }
    const k = Math.min(1, dt * 1.2);
    gust.x += (gust.toX - gust.x) * k; gust.z += (gust.toZ - gust.z) * k;
    p.x += gust.x * push * dt; p.z += gust.z * push * dt;
  } else gust.x = gust.z = 0;
  if (weather.type !== 'storm') return;
  strikeT -= dt;
  if (strikeT > 0) return;
  strikeT = rand(4, 15);
  const strength = rand(0.18, 0.8);
  showLightning(strength);
  const chance = lightningScrambleChance(strength);
  if (chance > 0) scrambleSeekers(chance);
}
/* A close strike: every missile near the player, of either side, may lose its target. A lock in progress starts over. */
function scrambleSeekers(chance) {
  let hit = player.lockProgress > 0;
  player.lockProgress = 0;
  for (const m of missiles) {
    if (m.mesh.position.distanceToSquared(player.group.position) > 2500 * 2500 || dice() >= chance) continue;
    if (m.enemy) m.decoyed = true; else m.target = null;
    hit = true;
  }
  if (hit) showBanner(t('banner.lightningScramble'));
}
