/* SKYSTRIKE — ui-settings.js: the settings screen, language and size of the interface, and the saved best score. */
import { store } from './storage.js';
import { DIFFS, saveSettings, settings, SETTINGS } from './prefs.js';
import { game, player } from './state.js';
import { activeSkin, applyPalette, applySkin } from './theme.js';
import { t } from './i18n.js';
import { audio } from './audio.js';
import { applyGfxQuality, applyTimeOfDay, refreshGfxTier } from './engine.js';
import { spBalance } from './meta.js';
import { el, g, isShown, putText, replayClass } from './ui-hud.js';
import { renderTutorial, tutorial } from './tutorial.js';
import { renderArmory, renderDraftBar, renderTechTree, techTab } from './ui-tech.js';
import { previewJet, refreshLaunchSub, renderJetCard, renderKillBoard, renderMetaScreen, selectJet } from './ui-hangar.js';
import { refreshBossRushEntry, refreshDailyEntry, refreshWeeklyEntry } from './ui-flow.js';
import { applyButtonStyle, haptic, recenterMotion, requestMotionPermission, stopMotion } from './controls.js';

export function updateBest() {
  const a = g('go_best'); if (a) a.textContent = game.bestScore.toLocaleString();
  const b = g('hangarBest'); if (b) { b.style.display = game.bestScore > 0 ? 'block' : 'none'; const v = g('hangarBestVal'); if (v) v.textContent = game.bestScore.toLocaleString(); }
}
export function updateSpHud() { const v = g('hangarSpVal'); if (v) v.textContent = spBalance().toLocaleString(); }
export function loadBest() { game.bestScore = parseInt(store.get('skystrike_best'), 10) || 0; }
export function saveBest() { store.set('skystrike_best', String(game.bestScore)); }
export function setTxt(id, str) { const e = g(id); if (e) e.textContent = str; }
export function applyUnitLabels() {
  setTxt('lblSpd', t(settings.unitSystem === 'metric' ? 'hud.kph' : 'hud.mph'));
  setTxt('lblAlt', t(settings.unitSystem === 'metric' ? 'hud.metres' : 'hud.ft'));
}
export function applyLang() {
  for (const label of document.querySelectorAll('[data-i18n]')) label.textContent = t(label.dataset.i18n);
  // Only the bundled manual entries contain trusted markup.
  for (const body of document.querySelectorAll('#manual [data-manual]')) body.innerHTML = t(body.dataset.manual);
  if (tutorial.active && !tutorial.done) renderTutorial();
  setTxt('modeBack', '◀ ' + t('common.back'));
  setTxt('endlessBack', '◀ ' + t('common.back'));
  setTxt('endlessStart', '▶ ' + t('mode.start'));
  refreshLaunchSub();
  refreshDailyEntry();
  refreshWeeklyEntry();
  refreshBossRushEntry();
  const ci = g('callsignInput'); if (ci) ci.placeholder = t('pilot.placeholder');
  showDifficulty();
  document.querySelectorAll('.tech-tab').forEach(b => { b.textContent = b.dataset.tab === 'armory' ? t('tech.tabArmory') : t('tech.tabTech'); });
  setTxt('techhint', techTab === 'armory' ? t('tech.hintArmory') : t('tech.hintTree'));
  renderDraftBar();
  if (el.abIndicator) el.abIndicator.textContent = t('hud.ab');
  { const lw = g('lblWave'); if (lw) putText(lw, t('hud.wave')); }
  applyUnitLabels();
  refreshSkinGallery(activeSkin);
  { const wl = g('w_lock'); if (wl) putText(wl, t('hud.targetLocked')); }   // updateDom's guarded-write cache owns this node
  if (player && game.choosingUpgrade) { techTab === 'armory' ? renderArmory() : renderTechTree(false); }
  renderJetCard(settings.selectedJet);
  renderKillBoard();
  updateSpHud();
  if (isShown('meta')) renderMetaScreen();
}

function syncDevPanel() {
  const lock = g('devLock'), panel = g('devPanel');
  if (lock) lock.hidden = !!settings.devUnlocked;
  if (panel) panel.hidden = !settings.devUnlocked;
}
function bindDeveloperPanel() {
  syncDevPanel();
  const dpb = g('devUnlockBtn'), dpf = g('devPass'), dpd = g('devDeny');
  const tryDevUnlock = () => {
    if (!dpf) return;
    if (dpf.value === 'timbles') { changeSetting('devUnlocked', true); if (dpd) dpd.hidden = true; dpf.value = ''; syncDevPanel(); audio.ui('on'); }
    else { if (dpd) dpd.hidden = false; audio.ui('deny'); const dl = g('devLock'); if (dl) replayClass(dl, 'deny-shake'); }
  };
  if (dpb) dpb.addEventListener('click', tryDevUnlock);
  if (dpf) dpf.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); tryDevUnlock(); } });
}
/* What must be redrawn or reapplied when a setting changes. Everything else reads `settings` when it needs a value. */
const AFTER_CHANGE = {
  volume: applyVolume,
  muted: applyVolume,
  lang: applyLang,
  unitSystem: applyUnitLabels,
  hudScale: applyHudScale,
  uiScale: applyUiScale,
  gfxQuality() { refreshGfxTier(); applyGfxQuality(); if (previewJet) selectJet(settings.selectedJet); },
  buttonOpacity: applyButtonStyle,
  buttonLayout: applyButtonStyle,
  async mobileControl() {
    if (settings.mobileControl !== 'motion') return stopMotion();
    if (await requestMotionPermission()) return;
    settings.mobileControl = 'touch';
    saveSettings();
    showSettings();
  },
  haptics() { if (settings.haptics) haptic(20); },
  difficulty: showDifficulty,
  timeOfDay() { applyTimeOfDay(settings.timeOfDay); },
  devUnlockAll() { renderJetCard(settings.selectedJet); },
};
function applyVolume() { audio.setMaster(settings.muted ? 0 : settings.volume); }
function showDifficulty() { setTxt('diffdesc', t('diff.desc' + DIFFS[settings.difficulty].key)); }

export function changeSetting(id, value) {
  if (typeof settings[id] === 'number') value = +value;   // selects and buttons hold text
  settings[id] = SETTINGS[id].clean(value);
  saveSettings();
  AFTER_CHANGE[id]?.();
  showSettings();
}
/* Any element in index.html with data-setting="<id>" shows that setting and changes it. It can be a checkbox,
   a slider, a select, or a group of buttons with a data-value each. */
const settingControls = () => document.querySelectorAll('[data-setting]');
function showSettings() {
  for (const control of settingControls()) {
    const value = settings[control.dataset.setting];
    if (control.type === 'checkbox') control.checked = value;
    else if (control.tagName !== 'DIV') control.value = value;
    else for (const button of control.querySelectorAll('[data-value]')) button.classList.toggle('on', button.dataset.value === String(value));
  }
  g('rowAimStrength').style.display = settings.aimAssist ? '' : 'none';
}
function bindSetting(control) {
  const id = control.dataset.setting;
  if (control.type === 'checkbox') {
    control.addEventListener('change', () => {
      changeSetting(id, control.checked);
      audio.ui(control.checked === (id !== 'muted') ? 'on' : 'off');
    });
  } else if (control.tagName !== 'DIV') {
    control.addEventListener('input', () => changeSetting(id, control.value));
    control.addEventListener('change', () => audio.ui('adjust'));
  } else {
    control.addEventListener('click', e => {
      const value = e.target.closest('[data-value]')?.dataset.value;
      if (value == null || value === String(settings[id])) return;
      changeSetting(id, value);
      audio.ui('select');
    });
  }
}
export function bindSettings() {
  // Touch screens start denser, so their five menu sizes begin smaller.
  if ('ontouchstart' in window) ['0.5', '0.65', '0.8', '1', '1.15'].forEach((v, i) => { g('setUiScale').options[i].value = v; });
  settingControls().forEach(bindSetting);
  showSettings();
  applyHudScale();
  applyUiScale();
  bindDeveloperPanel();
  const skin = store.get('skystrike_skin') || 'standard', palette = store.get('skystrike_palette') || 'amber';
  applySkin(skin);
  applyPalette(palette);
  buildSkinGallery(skin);
  g('setPalette').value = palette;
  g('setPalette').addEventListener('change', e => { applyPalette(e.target.value); audio.ui('paint'); });
  g('setEnableMotion').addEventListener('click', () => { changeSetting('mobileControl', 'motion'); audio.ui('on'); });
  g('setRecenter').addEventListener('click', () => { recenterMotion(); audio.ui('adjust'); });
}
const MOTION_STATUS = {   // status → [CSS class, text]
  requesting: ['ms-info', 'set.msRequesting'],
  denied: ['ms-err', 'set.motionDenied'],
  unsupported: ['ms-err', 'set.motionUnsupported'],
  'no-data': ['ms-warn', 'set.msNoData'],
  live: ['ms-ok', 'set.msLive'],
};
let motionNoteTimer = 0;
/* controls.js reports the tilt sensor here. Any other status, such as 'off', hides the note. */
export function showMotionStatus(status) {
  const note = g('motionNote'), [cls, key] = MOTION_STATUS[status] || [];
  clearTimeout(motionNoteTimer);
  note.classList.remove('ms-info', 'ms-ok', 'ms-warn', 'ms-err');
  note.style.display = key ? '' : 'none';
  if (!key) return;
  note.classList.add(cls);
  setTxt('motionNoteTxt', t(key));
  if (status === 'live') motionNoteTimer = setTimeout(() => { note.style.display = 'none'; }, 2000);
}
function applyHudScale() {
  const h = g('hud');
  if (h) h.style.setProperty('--hud-scale', String(settings.hudScale));
  applyButtonStyle();
}
// UI size: publishes the --ui-content scale factor (root custom prop). Menu BOXES keep their fixed
// footprint; only the CONTENT inside (text, map nodes, jet preview…) scales, via CSS that consumes
// var(--ui-content) on `.ui-dense` cores. Lower = denser = more content visible per same-size box.
// (NOT whole-screen zoom — that just shrank the box too and showed the same amount of content.)
export function applyUiScale() {
  document.documentElement.style.setProperty('--ui-content', String(settings.uiScale));
}
const SKIN_IDS = ['standard', 'futuristic', 'analog', 'manual', 'flat', 'blueprint'];
function buildSkinGallery(current) {
  const gal = g('skinGallery');
  if (!gal) return;
  if (!gal._built) {
    gal._built = true;
    SKIN_IDS.forEach(id => {
      const card = document.createElement('button');
      card.type = 'button'; card.className = 'skin-card'; card.dataset.skin = id; card.dataset.id = id;
      card.setAttribute('role', 'radio');
      card.innerHTML =
        '<span class="sc-name"></span>' +
        '<span class="sc-prev" aria-hidden="true">' +
          '<span class="pv pv-spd"><i class="pv-dial"></i><i class="pv-needle"></i><b class="pv-val">340</b></span>' +
          '<span class="pv pv-alt"><i class="pv-dial"></i><i class="pv-needle"></i><b class="pv-val">12.4k</b></span>' +
          '<span class="pv pv-thr"><i class="pv-bar"></i><i class="pv-dial"></i><i class="pv-needle"></i></span>' +
        '</span>' +
        '<span class="sc-desc"></span>';
      card.addEventListener('click', () => selectSkinCard(id));
      gal.appendChild(card);
    });
    gal.addEventListener('keydown', (e) => {
      const cur = SKIN_IDS.indexOf(activeSkin);
      let ni = -1;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') ni = (cur + 1) % SKIN_IDS.length;
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') ni = (cur - 1 + SKIN_IDS.length) % SKIN_IDS.length;
      if (ni < 0) return;
      e.preventDefault();
      selectSkinCard(SKIN_IDS[ni]);
      gal.querySelectorAll('.skin-card')[ni]?.focus();
    });
  }
  refreshSkinGallery(current || activeSkin);
}
function selectSkinCard(id) {
  applySkin(id);
  refreshSkinGallery(id);
  audio.ui('paint');
}
function refreshSkinGallery(current) {
  const gal = g('skinGallery');
  if (!gal) return;
  Array.prototype.forEach.call(gal.children, (card) => {
    const id = card.dataset.id, on = id === current;
    card.classList.toggle('sel', on);
    card.setAttribute('aria-checked', on ? 'true' : 'false');
    card.tabIndex = on ? 0 : -1;
    const nm = card.querySelector('.sc-name'); if (nm) nm.textContent = t('skin.' + id);
    const ds = card.querySelector('.sc-desc'); if (ds) ds.textContent = t('skin.' + id + '.d');
  });
}
