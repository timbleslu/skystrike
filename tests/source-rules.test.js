'use strict';
// Rules about the source that the type checker cannot enforce.
const assert = require('assert'), fs = require('fs'), path = require('path');
const JS = path.join(__dirname, '..', 'js');
const files = fs.readdirSync(JS).filter(f => f.endsWith('.js'));
const uses = (pattern, among = files) => among.filter(f => pattern.test(fs.readFileSync(path.join(JS, f), 'utf8')));

assert.deepStrictEqual(uses(/localStorage/), ['storage.js'], 'only storage.js may touch localStorage; use store.get and store.set');

// The real clock keeps running while the game is paused. In-flight rules read simTime.
const RULES = ['core.js', 'combat.js', 'entities.js', 'missions.js', 'range.js', 'rival.js', 'wingmen.js'];
assert.deepStrictEqual(uses(/performance\.now|Date\.now|new Date/, RULES), [], 'read simTime, not the real clock');

assert.deepStrictEqual(uses(/showBanner\(\s*['"`]/), [], 'banner text comes from t() or tf(), in all three languages');

console.log('ok - storage, clock and banner rules');
