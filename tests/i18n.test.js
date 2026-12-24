'use strict';
// Localization gate: EN/ZH/KO key parity, {placeholder} parity, and every literal t('…') / tf('…') /
const assert = require('assert'), fs = require('fs'), path = require('path');
const I = require('./lib/i18n.js').loadI18N();
const strKeys = L => Object.keys(I[L]).filter(k => typeof I[L][k] === 'string');
const tokens = s => (String(s).match(/\{[a-zA-Z]+\}/g) || []).sort().join(',');

for (const L of ['ZH', 'KO']) {
  for (const [group, source] of [['tech', I.ZH], ['meta', I.EN]]) {
    assert.deepStrictEqual(Object.keys(I[L][group]).sort(), Object.keys(source[group]).sort());
    for (const [id, row] of Object.entries(I[L][group])) {
      assert.ok(row.name, L + ' missing name for ' + id);
      if (!id.startsWith('skin.')) assert.ok(row.desc, L + ' missing description for ' + id);
    }
  }
  const miss = strKeys('EN').filter(k => I[L][k] == null);
  assert.deepStrictEqual(miss, [], L + ' is missing keys: ' + miss.join(' '));
  const extra = strKeys(L).filter(k => I.EN[k] == null);
  assert.deepStrictEqual(extra, [], L + ' has keys EN lacks: ' + extra.join(' '));
  const ph = strKeys('EN').filter(k => tokens(I[L][k]) !== tokens(I.EN[k]));
  assert.deepStrictEqual(ph, [], L + ' {placeholder} mismatch vs EN: ' + ph.join(' '));
}

const JS = path.join(__dirname, '..', 'js');
const src = fs.readdirSync(JS).filter(f => f.endsWith('.js')).map(f => fs.readFileSync(path.join(JS, f), 'utf8')).join('\n');
const used = new Set();
const markup = fs.readFileSync(path.join(JS, '..', 'index.html'), 'utf8');
for (const [, attr, key] of markup.matchAll(/data-(i18n|manual)="([^"]+)"/g)) {
  assert.equal(typeof I.EN[key], 'string', key);
  assert.equal(attr === 'manual', key.startsWith('manBody.'), key);
  used.add(key);
}
for (const key of strKeys('EN').filter(k => k.startsWith('manBody.'))) {
  assert.ok(used.has(key), 'Missing manual section ' + key);
}
for (const m of src.matchAll(/\bt[f]?\(\s*'([A-Za-z0-9_.\-]+)'\s*[,)]/g)) used.add(m[1]);
for (const m of src.matchAll(/\bradioKey(?:Safe)?\([^,()]+,\s*'([A-Za-z0-9_.\-]+)'\s*[,)]/g)) used.add(m[1]);
const unresolved = [...used].filter(k => I.EN[k] == null);
assert.deepStrictEqual(unresolved, [], 'keys used in code but missing from EN: ' + unresolved.join(' '));

console.log('ok - i18n: ' + strKeys('EN').length + ' keys in EN/ZH/KO parity, placeholders match, ' + used.size + ' literal keys resolve');
