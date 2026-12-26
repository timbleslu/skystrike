// composeWave (core.js): what an Endless wave is made of, decided up front.
import assert from 'node:assert';
import { composeWave } from '../js/core.js';

function rngQueue(vals) {
  let i = 0;
  return function () {
    if (i >= vals.length) throw new Error('rng overdrawn: call #' + (i + 1) + ' but only ' + vals.length + ' supplied');
    return vals[i++];
  };
}

(function testEndlessBossSeedAndReschedule() {
  const m = composeWave({
    wave: 5, strike: false, difficulty: 0, weatherSeed: 1,
    lockWeather: null, weeklyAces: 0, weeklyWavePlan: null,
    countDelta: 0, groundAllowed: false, bossWaveNext: 0, rivalDue: false,
    rng: rngQueue([0, 0, 0]),
  });
  assert.strictEqual(m.boss, true, 'wave 5 reaches the seeded mark (3)');
  assert.strictEqual(m.bossWaveActive, true);
  assert.strictEqual(m.bossWaveNext, 8, 'rescheduled to wave 5 + offset 3');
  assert.strictEqual(m.fighters, 8, 'waveCount(5, 0, 16) = 8');
  assert.strictEqual(m.aces, 0, 'no aces on a boss wave');
  assert.strictEqual(m.bomber, false);
  assert.strictEqual(m.droneSwarm, 0);
  assert.strictEqual(m.banner, 'boss');
  console.log('ok - endless boss seed + reschedule');
})();

(function testEndlessSeedThreadsOutNonBoss() {
  const m = composeWave({
    wave: 3, strike: false, difficulty: 0, weatherSeed: 1,
    lockWeather: null, weeklyAces: 0, weeklyWavePlan: null,
    countDelta: 0, groundAllowed: false, bossWaveNext: 0, rivalDue: false,
    rng: rngQueue([0.99, 0.99, 0.99, 0.99]),
  });
  assert.strictEqual(m.bossWaveNext, 5, 'seed (3 + floor(0.99*3)=5) threaded out on a non-boss wave');
  assert.strictEqual(m.boss, false, 'wave 3 has not reached the seeded mark (5)');
  assert.strictEqual(m.bossWaveActive, false);
  assert.strictEqual(m.fighters, 6, 'waveCount(3, 0, 16) = 6');
  assert.strictEqual(m.aces, 0);
  assert.strictEqual(m.banner, 'wave');
  console.log('ok - endless seed threads out (non-boss)');
})();

(function testEndlessWildcardAndCap() {
  const m = composeWave({
    wave: 14, strike: false, difficulty: 0, weatherSeed: 1,
    lockWeather: null, weeklyAces: 0, weeklyWavePlan: null,
    countDelta: 0, groundAllowed: true, bossWaveNext: 100, rivalDue: false,
    rng: rngQueue([0.1, 0.5, 0.9, 0.9, 0.9, 0.9]),
  });
  assert.strictEqual(m.wildcard, true);
  assert.strictEqual(m.fighters, 16, 'density cap: waveCount hits 16 and the wildcard bump cannot exceed it');
  assert.strictEqual(m.aces, 1, 'wildcard always adds one ace (base roll failed)');
  assert.strictEqual(m.bomber, false);
  assert.strictEqual(m.droneSwarm, 0);
  assert.strictEqual(m.ground, 2, 'randInt(1,2) with rng 0.9 -> 2');
  assert.strictEqual(m.boss, false);
  assert.strictEqual(m.bossWaveNext, 100, 'no boss -> schedule unchanged');
  assert.strictEqual(m.banner, 'wildcard');
  console.log('ok - endless wildcard + density cap');
})();

(function testEndlessWeeklyPatternAndAces() {
  const m = composeWave({
    wave: 1, strike: false, difficulty: 1, weatherSeed: 1,
    lockWeather: null, weeklyAces: 3,
    weeklyWavePlan: { pattern: [{ n: 5, formation: 'wall' }, { n: 7 }] },
    countDelta: 1, groundAllowed: false, bossWaveNext: 100, rivalDue: false,
    rng: rngQueue([0.1]),
  });
  assert.strictEqual(m.fighters, 5, 'weekly pattern row 0 pins fighter count to 5');
  assert.strictEqual(m.formation, 'wall', 'weekly pattern row 0 pins the formation');
  assert.strictEqual(m.aces, 3, 'weekly extraAces count applied on a non-boss wave');
  assert.strictEqual(m.boss, false);
  assert.strictEqual(m.banner, 'wave');
  console.log('ok - endless weekly pattern + ace override');
})();

(function testEndlessWeeklyPatternNoFormation() {
  const m = composeWave({
    wave: 2, strike: false, difficulty: 1, weatherSeed: 1,
    lockWeather: null, weeklyAces: 0,
    weeklyWavePlan: { pattern: [{ n: 5, formation: 'wall' }, { n: 7 }] },
    countDelta: 1, groundAllowed: false, bossWaveNext: 100, rivalDue: false,
    rng: rngQueue([0.1]),
  });
  assert.strictEqual(m.fighters, 7, 'weekly pattern row 1 pins fighter count to 7');
  assert.strictEqual(m.formation, null, 'row without a formation -> null (unpinned)');
  console.log('ok - endless weekly pattern (no formation)');
})();

(function testEndlessStrikeNoRng() {
  const m = composeWave({
    wave: 5, strike: true, difficulty: 2, weatherSeed: 1,
    lockWeather: null, weeklyAces: 0, weeklyWavePlan: null,
    countDelta: 0, groundAllowed: true, bossWaveNext: 42, rivalDue: true,
    rng: function () { throw new Error('strike wave must not draw rng'); },
  });
  assert.strictEqual(m.strike, true);
  assert.strictEqual(m.fighters, 3);
  assert.strictEqual(m.boss, false);
  assert.strictEqual(m.banner, 'strike');
  assert.strictEqual(m.strikeSite, true);
  assert.strictEqual(m.bossWaveNext, 42, 'strike leaves the boss schedule alone');
  assert.strictEqual(m.bossWaveActive, false);
  console.log('ok - endless strike (no rng)');
})();

(function testEndlessWeather() {
  const locked = composeWave({
    wave: 5, strike: false, difficulty: 0, weatherSeed: 1,
    lockWeather: 'fog', weeklyAces: 0, weeklyWavePlan: null,
    countDelta: 0, groundAllowed: false, bossWaveNext: 100, rivalDue: false,
    rng: function () { return 0.5; },
  });
  assert.strictEqual(locked.weather, 'fog', 'lockWeather overrides the roll');
  const rolled = composeWave({
    wave: 5, strike: false, difficulty: 0, weatherSeed: 1,
    lockWeather: null, weeklyAces: 0, weeklyWavePlan: null,
    countDelta: 0, groundAllowed: false, bossWaveNext: 100, rivalDue: false,
    rng: function () { return 0.5; },
  });
  assert.ok(['clear', 'fog', 'storm'].indexOf(rolled.weather) >= 0, 'rollWeather yields a known condition');
  console.log('ok - endless weather');
})();

(function testEndlessRivalPassThrough() {
  const m = composeWave({
    wave: 6, strike: false, difficulty: 0, weatherSeed: 1,
    lockWeather: null, weeklyAces: 0, weeklyWavePlan: null,
    countDelta: 0, groundAllowed: false, bossWaveNext: 100, rivalDue: true,
    rng: rngQueue([0.9, 0.9, 0.9, 0.9]),
  });
  assert.strictEqual(m.rival, true, 'rivalDue input surfaces on the manifest');
  assert.strictEqual(m.boss, false);
  console.log('ok - endless rival pass-through');
})();

console.log('ALL PASS');
