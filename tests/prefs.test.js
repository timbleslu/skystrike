// The settings table and the repair of damaged or older saves.
import assert from 'node:assert/strict';
import { saved } from './lib/browser-storage.js';
import { loadSettings, saveSettings, SETTINGS, settings } from '../js/prefs.js';
import { loadHealed } from '../js/storage.js';

for (const [id, row] of Object.entries(SETTINGS)) {
  assert.ok(row.accept(row.def), id + ' accepts its own default');
  assert.equal(row.clean(row.def), row.def, id + ' keeps its default unchanged');
  for (const wrong of [undefined, {}, []]) assert.equal(row.accept(wrong), false, id + ' rejects a wrong type');
  assert.equal(settings[id], row.def, id + ' starts at its default');
}

const load = blob => { Object.assign(settings, Object.fromEntries(Object.entries(SETTINGS).map(([id, row]) => [id, row.def]))); saved.skystrike_settings = blob; loadSettings(); return settings; };
const defaults = { ...settings };
for (const damaged of ['{ not json', 'null', '[]', '7']) assert.deepEqual({ ...load(damaged) }, defaults, 'defaults for ' + damaged);
load(JSON.stringify({ volume: 7, aimStrength: 2.9, difficulty: -1, gfxQuality: 'ultra', muted: 1, lang: 'KO', selectedJet: 999, unknown: true }));
assert.deepEqual([settings.volume, settings.aimStrength, settings.difficulty], [1, 2, 0], 'numbers are clamped and whole where they must be');
assert.deepEqual([settings.gfxQuality, settings.muted, settings.lang], ['auto', false, 'KO'], 'unknown choices and wrong types fall back');
assert.equal(settings.selectedJet, SETTINGS.selectedJet.clean(999), 'a jet that no longer exists falls back to the last one');
assert.ok(!('unknown' in settings));
saveSettings();
assert.deepEqual(JSON.parse(saved.skystrike_settings), { ...settings }, 'the save holds every setting');
console.log('ok - settings: defaults, clamping, damaged saves, round trip');

const fresh = () => ({ a: 0, b: 'x', c: false, d: {} });
const heal = (value, options) => { saved.k = value; return loadHealed('k', fresh, options); };
delete saved.k;
assert.deepEqual(loadHealed('k', fresh), fresh(), 'nothing saved yet');
assert.deepEqual(heal('{"a":7,"b":"hi"}'), { a: 7, b: 'hi', c: false, d: {} }, 'missing keys are filled in');
assert.deepEqual(heal('{"a":"oops","b":null,"c":true,"d":{}}'), { a: 0, b: 'x', c: true, d: {} }, 'wrong types are replaced');
assert.deepEqual(heal('{ not json'), fresh());
assert.deepEqual(heal('null'), fresh());
assert.deepEqual(heal('{"a":1,"extra":99}').extra, 99, 'keys this version does not know stay in the save');
assert.deepEqual(heal('{"a":1,"extra":99}', { valid: o => o?.a === 2 }), fresh(), 'a save the check rejects starts over');
console.log('ok - loadHealed: missing, damaged and partial saves');
