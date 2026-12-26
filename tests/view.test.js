// view.js gives everything in the fight a model, and frees that model when the thing is gone.
import './lib/blank-page.js';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import { bullets, decoys, enemies, flares, loots, missiles, player, setPlayer, startRun, wingmen } from '../js/state.js';
import { placeAt } from '../js/vec.js';
import { buildAssets, scene } from '../js/engine.js';
import { particles } from '../js/effects.js';
import { createEnemy } from '../js/enemies/index.js';
import { allies, barrageShells, bombs } from '../js/missions.js';
import { damageEnemy, deployFlares, spawnDecoys, spawnMissile } from '../js/combat.js';
import { createPlayer } from '../js/player.js';
import { spawnCCA, spawnWingman } from '../js/wingmen.js';
import { drawThings, lookOf } from '../js/view.js';

buildAssets();
startRun('endless', 1);
createPlayer(0);
const at = new THREE.Vector3(0, 2000, 0), forward = new THREE.Vector3(0, 0, -1);
const mesh = () => placeAt(at);

for (const id of ['fighter', 'ace', 'bomber', 'boss', 'drone', 'sam', 'aaa', 'radar', 'truck']) createEnemy(id, at);
spawnWingman(); spawnCCA(at);
for (const kind of ['truck', 'transport', 'outpost', 'ship']) allies.push({ kind, group: placeAt(at), hp: 100, maxHp: 100, air: kind === 'transport', alive: true });
spawnMissile(at, forward, null, false, 1); spawnMissile(at, forward, null, true, 1);
deployFlares(); spawnDecoys(1);
bombs.push({ mesh: mesh() }); barrageShells.push({ mesh: mesh(), t: 1, radius: 90 });
for (const kind of ['drop', 'crate']) loots.push({ kind, mesh: mesh(), life: 20 });
const lists = { enemies, wingmen, allies, missiles, flares, decoys, bombs, barrageShells, loots }, things = [player, ...Object.values(lists).flat()];

drawThings(1 / 60, 1 / 60);
for (const [name, list] of Object.entries(lists)) assert.ok(list.length && list.every(lookOf), `all ${name} are shown`);
const places = things.map(thing => lookOf(thing).place);
assert.ok(places.every(place => place.parent === scene && place.children.length), 'every place is in the scene and has a model');

// Whatever belongs to one model alone is freed with it. What several models share stays for the next one.
const parts = new Map();
for (const place of places) place.traverse(o => {
  if (!o.material) return;
  for (const part of [o.material, !o.isSprite && o.geometry].flat()) if (part && !parts.has(part)) {
    parts.set(part, false);
    part.addEventListener('dispose', () => parts.set(part, true));
  }
});
enemies[0].alive = false;
drawThings(1 / 60, 1 / 60);
assert.equal(lookOf(enemies[0]), undefined, 'what was shot down is no longer shown, even while it is still in the list');
for (const list of Object.values(lists)) list.length = 0;
setPlayer(null);
drawThings(0, 0);
assert.ok(places.every(place => !place.parent && !place.children.length), 'an empty fight leaves nothing in the scene');
for (const [part, freed] of parts) assert.equal(freed, !part.userData.shared, `${part.type} of ${part.userData.shared ? 'several models is kept' : 'one model is freed'}`);
assert.ok([...parts].filter(([part]) => part.userData.shared).length > 5, 'models do share parts');

// A hit makes an enemy swell for a moment.
createPlayer(0);
const enemy = createEnemy('fighter', at), size = () => lookOf(enemy).model.scale.x;
drawThings(1 / 60, 1 / 60);
const usual = size();
damageEnemy(enemy, 1, at);
drawThings(1 / 60, 1 / 60);
assert.ok(size() > usual, 'it swells when hit');
for (let i = 0; i < 10; i++) drawThings(1 / 60, 1 / 60);
assert.equal(size(), usual, 'and is back to its size after a moment');

// A trail has as many puffs on a slow screen as on a fast one.
const puffs = fps => {
  enemies.length = missiles.length = particles.length = 0;
  spawnMissile(at, forward, null, false, 1);
  for (let i = 0; i < fps; i++) drawThings(1 / fps, 1 / fps);
  return particles.length;
};
const [slow, fast] = [20, 144].map(puffs);
assert.ok(slow > 25 && Math.abs(slow - fast) <= 1, `${slow} puffs in a second at 20 pictures, ${fast} at 144`);

console.log('ok - everything in the fight is shown, freed when it is gone, swells when hit and leaves an even trail');
