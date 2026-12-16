'use strict';
const assert = require('assert');
const { WEATHER, NIGHT_RADAR_MUL, resolveWeather, rollWeather } = require('../js/core.js');

assert.deepStrictEqual(WEATHER.clear, { radarMul: 1.0, lockRangeMul: 1.0, lockSpeedMul: 1.0, fogMul: 1.0 }, 'clear is fully neutral');
assert.ok(WEATHER.fog.fogMul > WEATHER.storm.fogMul, 'fog density > storm density');
assert.ok(WEATHER.storm.fogMul > WEATHER.clear.fogMul, 'storm density > clear density');
['clear', 'fog', 'storm'].forEach(function (k) {
  const w = WEATHER[k];
  assert.ok(w.radarMul > 0 && w.radarMul <= 1, k + ' radarMul in (0,1]');
  assert.ok(w.lockRangeMul > 0 && w.lockRangeMul <= 1, k + ' lockRangeMul in (0,1]');
  assert.ok(w.lockSpeedMul >= 1, k + ' lockSpeedMul >= 1 (>=1 = slower lock)');
  assert.ok(w.fogMul >= 1, k + ' fogMul >= 1 (denser than neutral)');
});

assert.deepStrictEqual(resolveWeather('storm', 0), { type: 'storm', radarMul: 0.7, lockRangeMul: 0.6, lockSpeedMul: 1.35, fogMul: 5.7 }, 'storm row (day) copied verbatim (fogMul raised 1.6→5.7 for Track B dramatic fog)');
assert.strictEqual(resolveWeather('storm', 0).radarMul, 0.7, 'storm cuts enemy detection ~20%');
assert.strictEqual(resolveWeather('fog', 0).radarMul, 0.6, 'fog cuts enemy detection ~40% (weather-FX pass)');
assert.strictEqual(resolveWeather('nope', 0).type, 'clear', 'unknown type falls back to clear');

assert.ok(Math.abs(resolveWeather('storm', 2).radarMul - 0.7 * NIGHT_RADAR_MUL) < 1e-9, 'night multiplies storm radarMul');
assert.strictEqual(resolveWeather('clear', 2).radarMul, NIGHT_RADAR_MUL, 'night cuts radar even in clear');
assert.strictEqual(resolveWeather('storm', 0).radarMul, 0.7, 'day leaves radarMul un-nighted');
assert.strictEqual(resolveWeather('storm', 1).radarMul, 0.7, 'dusk is not night');
assert.strictEqual(resolveWeather('fog', 2).lockRangeMul, 0.65, 'night does NOT touch lockRangeMul');

assert.strictEqual(rollWeather(42), rollWeather(42), 'same seed -> same condition');
assert.ok(['clear', 'fog', 'storm'].includes(rollWeather(7)), 'rolls a known condition');
const tally = { clear: 0, fog: 0, storm: 0 };
for (let s = 0; s < 6000; s++) tally[rollWeather(s * 2654435761)]++;
assert.ok(tally.clear > tally.fog && tally.clear > tally.storm, 'clear is the most common roll');
assert.ok(tally.clear / 6000 > 0.45, 'clear is well-represented (>45%)');
assert.ok(tally.fog > 0 && tally.storm > 0, 'fog and storm both occur');

console.log('ok - weather + TOD gameplay (modifiers, night factor, rolls)');

// ---- weather 2.0 (2026-12): precipitation by biome, the fog deck, gusts, lightning scramble
{
  const { precipFor, fogDeckMul, weatherLockRangeAt, gustStrength, lightningScrambleChance, FOG_DECK, WEATHER } = require('../js/core.js');
  const A = require('assert');
  A.strictEqual(precipFor('storm', 'tropical'), 'rain', 'tropical storm rains');
  A.strictEqual(precipFor('storm', 'desert'), 'sand', 'desert storm is a sandstorm');
  A.strictEqual(precipFor('storm', 'arctic'), 'snow', 'arctic storm is a blizzard');
  A.strictEqual(precipFor('fog', 'arctic'), 'snow', 'arctic fog carries light snow');
  A.strictEqual(precipFor('clear', 'arctic'), null, 'clear has no precipitation');
  A.strictEqual(fogDeckMul('fog', 500), 1, 'inside the deck: full fog');
  A.strictEqual(fogDeckMul('fog', FOG_DECK.top + 1000), FOG_DECK.floor, 'above the deck: thin');
  A.ok(fogDeckMul('fog', 2500) < 1 && fogDeckMul('fog', 2500) > FOG_DECK.floor, 'thins through the deck');
  A.strictEqual(fogDeckMul('storm', 9000), 1, 'storms have no deck');
  A.strictEqual(weatherLockRangeAt('fog', WEATHER.fog.lockRangeMul, 300), WEATHER.fog.lockRangeMul, 'in the deck the lock penalty holds');
  A.ok(Math.abs(weatherLockRangeAt('fog', WEATHER.fog.lockRangeMul, 8000) - 1) < 1e-9, 'above the deck locks recover fully');
  A.strictEqual(weatherLockRangeAt('storm', 0.6, 8000), 0.6, 'storm lock penalty ignores altitude');
  A.strictEqual(gustStrength('clear', 100), 0, 'no gusts in clear air');
  A.ok(gustStrength('storm', 100) > gustStrength('storm', 3000), 'storm gusts are worse near the ground');
  A.strictEqual(lightningScrambleChance(0.3), 0, 'weak flash: no scramble');
  A.ok(lightningScrambleChance(0.8) > 0 && lightningScrambleChance(5) <= 0.6, 'strong flash: capped scramble chance');
  console.log('ok - weather 2.0: biome precipitation, fog deck, gusts, lightning scramble');
}
