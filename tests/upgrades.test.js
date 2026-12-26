// Exercise the authored tree and its real effects without booting the renderer.
import assert from 'node:assert/strict';
import { MAX_WINGMEN, TECH_TREE, TECH_BY_ID } from '../js/upgrades.js';
import { I18N } from '../js/lang/messages.js';

assert.equal(TECH_TREE.length, Object.keys(TECH_BY_ID).length);
for (const node of TECH_TREE) {
  assert.equal(TECH_BY_ID[node.id], node);
  assert.equal(typeof node.apply, 'function');
  const parents = [node.req, node.reqAll].flat().filter(Boolean);
  for (const id of parents) assert.ok(TECH_BY_ID[id], node.id + ' has an unknown prerequisite ' + id);
  for (const lang of ['ZH', 'KO']) assert.ok(I18N[lang].tech[node.id]?.name, node.id + ' missing in ' + lang);
}
for (const lang of ['ZH', 'KO']) assert.ok(I18N[lang].tech.reserve.desc.includes(String(MAX_WINGMEN)), lang + ' states the current flight size');

const pilot = { gunDmgMul: 1, missileDmgMul: 2, scoreMul: 1, bullets: 0, missiles: 0, flares: 0,
  maxBullets: 200, maxMissiles: 5, maxFlares: 3 };
TECH_BY_ID.wpn.apply(pilot);
assert.equal(pilot.gunDmgMul, 1.12);
assert.equal(pilot.missileDmgMul, 2.24);
TECH_BY_ID.fa1.apply(pilot);
assert.deepEqual([pilot.bullets, pilot.missiles, pilot.flares], [800, 25, 0]);
TECH_BY_ID.fa4.apply(pilot);
assert.deepEqual([pilot.bullets, pilot.missiles, pilot.flares], [1200, 35, 9]);
console.log('ok - upgrade IDs, prerequisites, translations, weapon damage and partial/full resupply');
