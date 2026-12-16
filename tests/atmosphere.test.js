'use strict';
// Physical sky model (core.js) that bakes the sky texture and derives the DAY/DUSK palettes.
const assert = require('assert');
const { atmoScatter, atmoTransmittance, skyPalette } = require('../js/core.js');

const norm = v => { const l = Math.hypot(...v); return v.map(x => x / l); };
const noon = norm([0.3, 1, 0.2]), dusk = norm([1, 0.07, 0]);

const zen = atmoScatter([0, 1, 0], noon, 500);
assert.ok(zen.every(Number.isFinite) && zen.every(x => x > 0), 'zenith radiance positive and finite');
assert.ok(zen[2] > zen[1] && zen[1] > zen[0], 'noon zenith is blue (Rayleigh): B > G > R');

const down = atmoScatter([0, -1, 0], noon, 500);
assert.ok(down[2] > 0 && down[2] < zen[2] * 0.5, 'looking down from 500 m: only the thin air layer below scatters');

const tNoon = atmoTransmittance(noon, 0), tDusk = atmoTransmittance(dusk, 0);
assert.ok(tNoon.every(x => x > 0 && x <= 1), 'transmittance in (0,1]');
assert.ok(tDusk[0] > tDusk[2], 'low sun reddens: red survives the long path better than blue');
assert.ok(tDusk[2] < tNoon[2], 'low sun is dimmer in blue than high sun');

const P = skyPalette(dusk);
['zenith', 'horizon', 'horizonSun', 'horizonAnti', 'mid', 'sun'].forEach(k => assert.strictEqual(P[k].length, 3, k + ' is rgb'));
const lum = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
assert.ok(lum(P.horizonSun) > lum(P.horizonAnti), 'dusk: horizon toward the sun is brighter than away from it');
assert.ok(P.horizonSun[0] / P.horizonSun[2] > P.zenith[0] / P.zenith[2], 'dusk: sunward horizon warmer than zenith');
console.log('ok - atmosphere: Rayleigh blue zenith, reddened low sun, sunward dusk glow');
