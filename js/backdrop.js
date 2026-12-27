/* SKYSTRIKE — backdrop.js: the live world behind the menus: which land, which light, and from where it is seen. */
import { settings } from './prefs.js';
import { game, weather } from './state.js';
import { prefersReducedMotion } from './theme.js';
import { camera, dressWorld, gfxTier, scene, showWeather } from './engine.js';
import { cutCamera } from './camera.js';
import { opById } from './opmap.js';
import { campaignLevelState } from './meta.js';

/* One sky per act. `at` is what the camera at `pos` looks at; `key` and `hemi` light the jet in front to match. */
export const SKIES = {
  sarai:      { tod: 1, pos: [0, 1500, 0], at: [3200, 1560, -1700], fov: 42, key: [0xffc48a, 5.2, -60, 26, 30],  hemi: [0x8fb4e6, 0x3d5a78, 1.6] },
  kessel:     { tod: 1, pos: [0, 1500, 0], at: [-2400, 1330, 2600], fov: 46, key: [0xffb878, 5, 60, 24, 30],     hemi: [0xa9a4c0, 0x7a5a44, 1.7] },
  harrow:     { tod: 0, pos: [0, 1500, 0], at: [-2600, 1250, -2600], fov: 46, key: [0xfff4e4, 5, -40, 60, 40],   hemi: [0xb9d4f2, 0x8a9aa8, 2] },
  northreach: { tod: 2, pos: [0, 1300, 0], at: [2600, 1210, -2200], fov: 46, key: [0xb8ccff, 3.4, -50, 40, 30], hemi: [0x6f8cc8, 0x1a2740, 1.5] },
};
const SQUADRON_VIEW = { ...SKIES.sarai, pos: [900, 1350, -600], at: [3600, 1330, 900] };
const MAP_VIEW = { pos: [-300, 4300, 4700], at: [0, 0, -250], fov: 48 };

/* A sky opens once its act is won. The first is there from the start. */
export function skyOpen(id) {
  const op = opById(id);
  return id === 'sarai' || settings.devUnlockAll || campaignLevelState(id, op.levels.length - 1) === 'cleared';
}
export function homeSky() { return skyOpen(settings.homeSky) ? settings.homeSky : 'sarai'; }

/** @type {{ sky: string, view: { pos: number[], at: number[], fov: number } } | null} */
let shown = null;
let due = 0, time = 0;
function show(sky, view, map = false) {
  const { tod } = SKIES[sky], light = map && tod === 2 ? 0 : tod;   // a map has to be readable
  if (weather.type !== 'clear') { weather.type = 'clear'; weather.blend = 1; }
  dressWorld(opById(sky).biome, light);
  showWeather();
  if (map) scene.fog.density *= 0.22;
  aim(sky, view);
}
function aim(sky, view) {
  shown = { sky, view };
  camera.fov = innerWidth < innerHeight ? view.fov * 1.25 : view.fov;
  camera.updateProjectionMatrix();
  time = 0;
  due = 6;                                   // some pictures at once, so that shaders and textures get in
  place();
}
export function showHome() { show(homeSky(), SKIES[homeSky()]); }
export function showSquadronSky() { show(homeSky(), homeSky() === 'sarai' ? SQUADRON_VIEW : SKIES[homeSky()]); }
export function showMap(opId) { show(opId, MAP_VIEW, true); }
/* After a fight the camera leaves the jet and looks over the land that was fought for, in its own light and weather. */
export function showAfterFight() {
  const sky = game.campaignOpId || 'sarai';
  aim(sky, { ...SKIES[sky], pos: [0, 900, 0] });
}
export function hideBackdrop() {
  if (!shown) return;
  shown = null;
  cutCamera();
  showWeather();                             // the fog the map had thinned out
}
export function skyLight() { return SKIES[shown?.sky] || SKIES[homeSky()]; }

/* The camera drifts slowly to and fro. */
function place() {
  const { pos, at } = shown.view, sway = Math.sin(time * 0.05) * 0.03;
  const dx = at[0] - pos[0], dz = at[2] - pos[2], c = Math.cos(sway), s = Math.sin(sway);
  camera.position.set(pos[0], pos[1], pos[2]);
  camera.up.set(0, 1, 0);
  camera.lookAt(pos[0] + dx * c - dz * s, at[1], pos[2] + dx * s + dz * c);
  camera.updateMatrixWorld();
}
/* Is a new picture of the world due? Weak devices, and people who want calm, get a still one; the others half of the pictures. */
let odd = false;
export function moveBackdrop(dt) {
  if (!shown) return true;
  if (due > 0) { due--; return true; }
  if (gfxTier === 'low' || prefersReducedMotion()) return false;
  time += dt;
  odd = !odd;
  if (odd) place();
  return odd;
}
/* Something arrived or changed size: a still picture has to be drawn again. */
export function refreshBackdrop() {
  if (!shown) return;
  aim(shown.sky, shown.view);
}
