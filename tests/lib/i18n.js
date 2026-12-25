'use strict';
// Shared Node loader for the localization tables: evaluates js/i18n.js + js/lang/messages.js in a VM
const vm = require('vm'), fs = require('fs'), path = require('path');
const JS = path.join(__dirname, '..', '..', 'js');
const LANG_FILES = ['i18n.js', 'lang/messages.js'];
function loadI18N() {
  const { MAX_WINGMEN } = require('../../js/upgrades.js');
  const ctx = { MAX_WINGMEN };
  vm.createContext(ctx);
  vm.runInContext(LANG_FILES.map(f => fs.readFileSync(path.join(JS, f), 'utf8')).join('\n;\n') + '\n;this.__I18N = I18N;', ctx);
  return JSON.parse(JSON.stringify(ctx.__I18N));
}
module.exports = { loadI18N, LANG_FILES };
