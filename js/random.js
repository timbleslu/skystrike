/* SKYSTRIKE — random.js: everything left to chance. The fight rolls dice(), rand() and randInt(), which follow the seed
   of the run: the same seed and the same flying give the same fight. What only looks or sounds rolls vary() and varyInt(). */

/* mulberry32: the same seed gives the same row of numbers in [0, 1). */
export function makeRng(seed) {
  let a = (seed | 0) >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let runSeed = 0;
let next = makeRng(0);
export function seedDice(seed) { runSeed = seed; next = makeRng(seed); }
/* Dice that always fall as told, for tests and gates. */
export function loadDice(roll) { next = roll; }

/* Everything `fn` rolls comes from a row of its own, given by the run's seed and this name alone. For what must be the
   same for everyone who flies the seed (what a wave is made of, where an enemy appears), because by then the flying of
   each player has used up a different number of rolls. */
export function ownDice(name, fn) {
  const before = next;
  let h = runSeed;
  for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 0x01000193) ^ (h >>> 15);
  next = makeRng(h);
  try { return fn(); } finally { next = before; }
}

export const dice = () => next();
export const rand = (a, b) => a + next() * (b - a);
export const randInt = (a, b) => Math.floor(rand(a, b + 1));

export const vary = (a = 0, b = 1) => a + Math.random() * (b - a);
export const varyInt = (a, b) => Math.floor(vary(a, b + 1));
/* For a run whose seed nobody has chosen. */
export const anySeed = () => varyInt(0, 0x7ffffffe);
