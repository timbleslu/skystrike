'use strict';
// Destroy-site ("STRIKE") completion. The pure predicate strikeSiteResolves decides when flattening
const assert = require('assert');
const { strikeSiteResolves } = require('../js/core.js');

assert.strictEqual(strikeSiteResolves(true, null), true, 'endless strike-wave resolves the site');
assert.strictEqual(strikeSiteResolves(true, 'strike'), true, 'strike-wave + strike mission resolves');
assert.strictEqual(strikeSiteResolves(false, 'strike'), true, 'active strike mission resolves even with the flag off (the fix)');
assert.strictEqual(strikeSiteResolves(false, 'recon'), false, 'a non-strike mission never resolves a site');
assert.strictEqual(strikeSiteResolves(false, null), false, 'no strike-wave and no strike mission -> no resolve');
assert.strictEqual(strikeSiteResolves(undefined, undefined), false, 'undefined inputs -> no resolve');

console.log('ok - a strike site resolves on strike waves and for strike missions');
