/* SKYSTRIKE — prefs.js: player-settings registry + generic save-heal. Require-safe: the setting globals
   (globals.js), apply fns, clamp and store are only referenced inside functions, resolved at call time. */

// Loading a save only parses and assigns. Changes from the UI also run the
// ordered hooks (graphics tier before quality) and persist the resulting state.
function boolSetting(id, def, set) {
  return { id, key: id, def, set, accept: v => typeof v === 'boolean', parse: Boolean, apply: null };
}
function numberSetting(id, def, parse, set, apply = null) {
  return { id, key: id, def, set, parse, accept: v => typeof v === 'number', apply };
}
function choiceSetting(id, choices, set, apply = null, key = id) {
  return { id, key, def: choices[0], set, accept: v => choices.includes(v), parse: v => v, apply };
}

// First choice is the default. Language, device scales and slot two load in ui-settings.js.
const SETTINGS = [
  boolSetting('muted', false, v => muted = v),
  boolSetting('invertY', false, v => invertY = v),
  boolSetting('autoLock', false, v => autoLock = v),
  boolSetting('startWingman', true, v => startWingman = v),
  boolSetting('devUnlockAll', false, v => devUnlockAll = v),
  boolSetting('devUnlockLevels', false, v => devUnlockLevels = v),
  boolSetting('devUnlocked', false, v => devUnlocked = v),
  boolSetting('mouseFlight', false, v => mouseFlight = v),
  boolSetting('rivalEnabled', true, v => rivalEnabled = v),
  boolSetting('groundWar', true, v => groundWar = v),
  boolSetting('opMode', false, v => opMode = v),
  boolSetting('gunLead', true, v => gunLead = v),
  boolSetting('aimAssist', true, v => aimAssist = v),
  boolSetting('haptics', true, v => haptics = v),
  numberSetting('volume', 0.55, v => clamp(v, 0, 1), v => volume = v),
  numberSetting('musicVolume', 0.6, v => clamp(v, 0, 1), v => musicVolume = v),
  numberSetting('aimStrength', 3, v => clamp(v | 0, 1, 5), v => aimStrength = v),
  numberSetting('controlSensitivity', 1.0, v => clamp(v, 0.5, 2.0), v => controlSensitivity = v),
  numberSetting('buttonOpacity', 0.8, v => clamp(v, 0.4, 1.0), v => buttonOpacity = v, ['applyButtonStyle']),
  numberSetting('difficulty', 1, v => clamp(v | 0, 0, 2), v => difficulty = v),
  numberSetting('timeOfDay', 0, v => clamp(v | 0, 0, 2), v => timeOfDay = v),
  numberSetting('selectedJet', 0, v => clamp(v | 0, 0, JETS.length - 1), v => selectedJet = v),
  choiceSetting('controlScheme', ['auto', 'pointer', 'rate'], v => controlScheme = v),
  choiceSetting('mobileControl', ['touch', 'motion'], v => mobileControl = v),
  choiceSetting('motionAggression', ['balanced', 'casual', 'direct'], v => motionAggression = v),
  choiceSetting('buttonLayout', ['right', 'left', 'compact'], v => buttonLayout = v, ['applyButtonStyle']),
  choiceSetting('unitSystem', ['imperial', 'metric'], v => unitSystem = v, ['applyUnitLabels']),
  choiceSetting('gfx', ['auto', 'low', 'medium', 'high'], v => gfxQuality = v, ['refreshGfxTier', 'applyGfxQuality'], 'gfxQuality'),
];

function settingById(id) {
  return SETTINGS.find(row => row.id === id) || null;
}
function runSettingApply(id) {
  for (const name of settingById(id)?.apply || []) globalThis[name]?.();
}
function applySetting(id, value) {
  const row = settingById(id);
  if (!row) return;
  row.set(row.parse(value));
  runSettingApply(id);
  if (typeof saveSettings === 'function') saveSettings();
}
function loadSettingsFold(saved) {
  for (const row of SETTINGS) {
    const raw = saved?.[row.key];
    if (row.accept(raw)) row.set(row.parse(raw));
  }
}

/* Read a flat JSON blob; if it passes opts.valid (default: any object), fill every top-level key that is
   null or typeof-mismatched vs freshFn(), else return fresh wholesale. Never wipes un-modeled keys. */
function loadHealed(key, freshFn, opts) {
  opts = opts || {};
  var fresh = freshFn();
  var parsed;
  try { parsed = JSON.parse(store.get(key) || 'null'); } catch (e) { parsed = null; }
  var valid = opts.valid || function (o) { return !!(o && typeof o === 'object'); };
  if (!valid(parsed)) return fresh;
  for (var k in fresh) {
    if (parsed[k] == null || typeof parsed[k] !== typeof fresh[k]) parsed[k] = fresh[k];
  }
  return parsed;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { SETTINGS, settingById, loadHealed };
}
