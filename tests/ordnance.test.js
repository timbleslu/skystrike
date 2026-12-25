// Exercise actual player and wingman weapons with repeatable spread and target order.
import './lib/blank-page.js';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import { deployFlares, lureFor, spawnMissile } from '../js/combat.js';
import { makeRng } from '../js/core.js';
import { buildAssets } from '../js/engine.js';
import { JETS } from '../js/roster.js';
import { specialSlot, useSpecial, wingmanSpecial } from '../js/specials.js';
import { enemies, flares, missiles, run, setPlayer } from '../js/state.js';
import { cacheEl } from '../js/ui-hud.js';
import { wingmanDeployFlares } from '../js/wingmen.js';

const V = THREE.Vector3;
const ship = x => ({ alive: true, group: new THREE.Group(), logicQuat: new THREE.Quaternion(), flares: 4, x });
const player = ship(0), ally = ship(1);
enemies.push(ship(200), ship(20), ship(80));
for (const e of enemies) e.group.position.x = e.x;
player.group.rotation.set(0.25, 0.1, 0.5);
ally.logicQuat.setFromEuler(new THREE.Euler(-0.5, 0.3, 0));
ally.target = enemies[0];
Object.assign(player, { mslEvade: 0, missileDmgMul: 1.3, wingDmgMul: 1.4, mslSwarm: 0, flarePro: true });
setPlayer(player);
buildAssets();
cacheEl();
Math.random = makeRng(183);

spawnMissile(new V(), new V(0, 0, -1), null, true, 1);
deployFlares();
wingmanDeployFlares(ally);
assert.deepEqual(flares.map(f => f.life), [4, 4, 4, 4, 4, 3.2, 3.2, 3.2]);
assert.equal(run.pFlares, 1);
assert.equal(ally.flares, 3);
assert.ok(flares.every(f => f.owner === 'player'));
if (missiles[0].decoyed) assert.ok(flares.slice(0, 5).includes(missiles[0].decoy));

const salvo = () => { player.special = specialSlot('EFT'); useSpecial(); };
salvo();
ally.shape = JETS.find(j => j.id === 'J-36').shape;
wingmanSpecial(ally);
assert.equal(run.missiles, 6);
assert.equal(missiles.length, 13);
for (const [i, m] of missiles.slice(1).entries()) {
  assert.equal(m.target.x, [20, 80, 200][i % 3]);
  assert.equal(!!m.ai, i >= 6);
  assert.equal(m.hardHome, true);
  assert.equal(m.dmg, 34 * (i >= 6 ? 0.9 * 1.4 : 1.4 * 1.3));
}

// A flare gets one chance to fool a missile, however many frames the missile spends near it.
const near = { mesh: new THREE.Group(), life: 3, owner: 'enemy' }, m = { mesh: new THREE.Group() };
Math.random = () => 0.99;
assert.equal(lureFor(m, [near], 100, 0.45, 'enemy'), null, 'the first chance is lost');
Math.random = () => 0;
assert.equal(lureFor(m, [near], 100, 0.45, 'enemy'), null, 'and never offered again');
assert.ok(lureFor(m, [near, { ...near }], 100, 0.45, 'enemy'), 'a new flare is a new chance');
assert.equal(lureFor({ mesh: m.mesh }, [near], 100, 0.45, 'player'), null, 'only flares of the named side count');

enemies.length = 0;
salvo();
assert.ok(missiles.slice(-6).every(m => !m.target && !m.hardHome));
console.log('ok - friendly flare patterns, missile fans, targets and credit');
