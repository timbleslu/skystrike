// Special abilities: what each one does for the player and for a wingman, and which ones fit the second slot.
import './lib/blank-page.js';
import assert from 'node:assert';
import * as THREE from '../vendor/three.module.min.js';
import { equippableSpecials, isEquippableSpecial, makeRng } from '../js/core.js';
import { JETS } from '../js/roster.js';
import { decoys, enemies, missiles, player, startRun, wingmen } from '../js/state.js';
import { buildAssets } from '../js/engine.js';
import { createEnemy } from '../js/enemies/index.js';
import { spawnMissile } from '../js/combat.js';
import { createPlayer } from '../js/player.js';
import { SPECIALS, specialSlot, useSpecial, wingmanSpecial } from '../js/specials.js';
import { cacheEl } from '../js/ui-hud.js';
import { spawnWingman } from '../js/wingmen.js';

const ROSTER = [
  { id: 'FT-1', ability: null },
  { id: 'F-22', ability: 'OVERDRIVE' },
  { id: 'SU-57', ability: 'COBRA' },
  { id: 'J-20', ability: 'EMP PULSE' },
  { id: 'F-35', ability: 'STEALTH FIELD' },
];

(() => {
  const unlocked = ['FT-1', 'F-22', 'SU-57', 'J-20', 'F-35'];
  const pool = equippableSpecials(unlocked, ROSTER, 'F-22');
  const ids = pool.map(p => p.id);
  assert.deepStrictEqual(ids, ['SU-57', 'J-20', 'F-35'], 'pool = unlocked others with a real ability');
  assert.ok(!ids.includes('FT-1'), 'FT-1 null ability is never equippable');
  assert.ok(!ids.includes('F-22'), 'the current jet (slot 1) is excluded from slot 2');
  assert.strictEqual(pool[0].name, 'COBRA', 'pool entries carry the ability name');
})();

(() => {
  const unlocked = ['FT-1', 'F-22', 'SU-57'];
  const ids = equippableSpecials(unlocked, ROSTER, 'F-22').map(p => p.id);
  assert.deepStrictEqual(ids, ['SU-57'], 'only unlocked others appear');
  assert.ok(!ids.includes('J-20') && !ids.includes('F-35'), 'locked jets excluded');
})();

(() => {
  const unlocked = ['FT-1', 'F-22', 'SU-57'];
  const ids = equippableSpecials(unlocked, ROSTER, 'FT-1').map(p => p.id);
  assert.deepStrictEqual(ids, ['F-22', 'SU-57'], 'FT-1 has no slot-1 ability to exclude');
})();

(() => {
  const map = { 'F-22': true, 'SU-57': true };
  const ids = equippableSpecials(map, ROSTER, 'F-22').map(p => p.id);
  assert.deepStrictEqual(ids, ['SU-57'], 'map form yields the same pool as the array form');
})();

(() => {
  const unlocked = ['F-22', 'SU-57', 'J-20'];
  assert.strictEqual(isEquippableSpecial('SU-57', unlocked, ROSTER, 'F-22'), true, 'unlocked other ability = equippable');
  assert.strictEqual(isEquippableSpecial('F-22', unlocked, ROSTER, 'F-22'), false, 'current jet not equippable');
  assert.strictEqual(isEquippableSpecial('F-35', unlocked, ROSTER, 'F-22'), false, 'locked jet not equippable');
  assert.strictEqual(isEquippableSpecial('FT-1', unlocked, ROSTER, 'F-22'), false, 'null-ability jet not equippable');
  assert.strictEqual(isEquippableSpecial(null, unlocked, ROSTER, 'F-22'), false, 'null id (empty slot) not equippable');
  assert.strictEqual(isEquippableSpecial('', unlocked, ROSTER, 'F-22'), false, 'empty-string id not equippable');
})();

const abilities = JETS.filter(j => j.ability).map(j => j.id).sort();
assert.deepStrictEqual(Object.keys(SPECIALS).sort(), abilities, 'every ability in the roster has its special, and no other jet has one');
assert.deepStrictEqual(specialSlot('J-20'), { id: 'J-20', cd: 0, max: 18 }, 'a slot starts ready with its own cooldown');
assert.strictEqual(specialSlot('FT-1').id, null, 'a jet without an ability leaves the slot empty');
assert.strictEqual(specialSlot(null).id, null, 'nothing equipped leaves the slot empty');

// One enemy 300 m ahead, one of its missiles beside it.
Math.random = makeRng(7);
buildAssets();
cacheEl();
startRun('endless', 1);
function scene() {
  createPlayer(0);
  enemies.length = missiles.length = decoys.length = wingmen.length = 0;
  const at = (x, y, z) => player.group.position.clone().add(new THREE.Vector3(x, y, z));
  const enemy = createEnemy('fighter', at(0, 0, -300)), incoming = spawnMissile(at(0, 50, -350), new THREE.Vector3(0, 0, 1), null, true, 1);
  return { enemy, incoming, fired: () => missiles.filter(m => !m.enemy).length };
}
const gone = m => m.life === 0, fooled = m => m.decoyed;
const PILOT = {
  'F-22': () => player.overdrive === 6,
  'SU-57': s => !s.enemy.alive && fooled(s.incoming) && player.invuln > 0,
  'J-20': s => gone(s.incoming) && player.lockedTarget === s.enemy && player.empBurst === 6,
  'F-35': () => player.stealthField === 7,
  EFT: s => s.fired() === 6,
  RAFALE: s => fooled(s.incoming) && player.jammer === 6,
  TEJAS: s => decoys.length === 3 && decoys.includes(s.incoming.holo),
  FA18: () => player.slow === 4,
  'J-36': s => s.fired() === 10 && player.shield === player.maxShield + 90,
  'F-47': () => wingmen.filter(w => w.cca).length === 3,
  'J-50': s => fooled(s.incoming) && player.vectorSurge === 6,
};
const WINGMAN = {
  'F-22': s => s.fired() === 3,
  'SU-57': s => s.enemy.hp <= 0 && fooled(s.incoming) && s.fired() === 0,
  'J-20': s => gone(s.incoming) && s.fired() === 2,
  'F-35': s => s.fired() === 3,
  EFT: s => s.fired() === 4,
  RAFALE: s => fooled(s.incoming) && s.fired() === 3,
  TEJAS: s => decoys.length === 2 && s.fired() === 1,
  FA18: s => s.fired() === 2,
  'J-36': s => s.fired() === 6,
  'F-47': s => wingmen.filter(w => w.cca).length === 1 && s.fired() === 2,
  'J-50': s => s.fired() === 3,
};
for (const { id, shape } of JETS.filter(j => j.ability)) {
  let s = scene();
  player.special = specialSlot(id);
  useSpecial();
  assert.ok(PILOT[id](s), id + ' does what it promises');
  assert.strictEqual(player.special.cd, SPECIALS[id].cooldown, id + ' starts its cooldown');
  const shots = missiles.length;
  useSpecial();
  assert.strictEqual(missiles.length, shots, id + ' waits for its cooldown');

  s = scene();
  spawnWingman(false, shape);
  const w = wingmen[0];
  w.group.position.copy(s.enemy.group.position).x += 100; w.target = s.enemy;
  wingmanSpecial(w);
  assert.ok(WINGMAN[id](s), id + ' as a wingman does what it promises');
  assert.ok(w.specialCd >= 30, id + ' as a wingman waits before the next one');
}

console.log('ok - eleven abilities for the pilot and the wingmen, and the second slot');
