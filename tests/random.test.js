// The dice of the fight: the same seed must give the same rolls, whatever else the game does in between.
import assert from 'node:assert/strict';
import { dice, loadDice, makeRng, ownDice, rand, randInt, seedDice, vary } from '../js/random.js';

const row = (seed, n) => { const next = makeRng(seed); return Array.from({ length: n }, next); };
const many = row(2024, 20000);
assert.deepEqual(row(2024, 20000), many, 'the same seed gives the same row');
assert.notEqual(row(1, 1)[0], row(2, 1)[0], 'another seed gives another one');
assert.ok(many.every(x => x >= 0 && x < 1) && new Set(many).size > 19900, 'numbers from 0 up to 1, hardly ever the same');
assert.ok(Math.abs(many.reduce((a, b) => a + b) / many.length - 0.5) < 0.02, 'spread evenly');

const roll = (n = 5) => Array.from({ length: n }, () => dice());
const seeded = (seed, fn) => { seedDice(seed); return fn(); };
const first = seeded(7, roll);
assert.deepEqual(seeded(7, roll), first, 'the same seed gives the same rolls');
assert.notDeepEqual(seeded(8, roll), first, 'another seed gives others');
assert.deepEqual(seeded(7, () => { const a = roll(2); vary(3, 4); return [...a, ...roll(3)]; }), first, 'looks and sounds use up no rolls');

// Two players fly the same seed. One of them has rolled more often by the time the wave comes.
const wave = () => ownDice('wave 5', roll);
const early = seeded(7, wave);
assert.deepEqual(seeded(7, () => { roll(100); return wave(); }), early, 'dice of their own do not depend on what was rolled before');
assert.notDeepEqual(seeded(7, () => ownDice('wave 6', roll)), early, 'another name gives other rolls');
assert.notDeepEqual(seeded(8, wave), early, 'and so does another seed');
assert.deepEqual(seeded(7, () => { const a = roll(2); wave(); return [...a, ...roll(3)]; }), first, 'afterwards the fight rolls on as if nothing had happened');
assert.deepEqual(seeded(7, () => { try { ownDice('x', () => { throw Error(); }); } catch { /* as told */ } return roll(); }), first, 'even when a spawn fails');
assert.equal(new Set(Array.from({ length: 500 }, (_, i) => seeded(7, () => ownDice('spawn ' + i, dice)))).size, 500, '500 spawns, 500 places');

const throws = seeded(3, () => Array.from({ length: 500 }, () => randInt(2, 4)));
assert.deepEqual([...new Set(throws)].toSorted(), [2, 3, 4], 'randInt gives both ends and nothing outside');
loadDice(() => 0.25);
assert.deepEqual([dice(), rand(-4, 4), randInt(1, 4)], [0.25, -2, 2], 'loaded dice fall as told');
console.log('ok - seeded dice');
