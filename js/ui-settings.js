/* SKYSTRIKE — ui-settings.js: the settings screen, language and size of the interface, and the saved best score. */
import { store } from './storage.js';
import { DIFFS, saveSettings, settings, SETTINGS } from './prefs.js';
import { game, player } from './state.js';
import { applyPalette } from './theme.js';
import { t } from './i18n.js';
import { audio } from './audio.js';
import { applyGfxQuality, refreshGfxTier } from './engine.js';
import { refreshBackdrop } from './backdrop.js';
import { spBalance } from './meta.js';
import { g, isShown, putText } from './ui-hud.js';
import { showLesson } from './tutorial.js';
import { renderArmory, renderDraftBar, renderTechTree, techTab } from './ui-tech.js';
import { previewJet, refreshLaunchSub, renderJetCard, renderMetaScreen, selectJet } from './ui-hangar.js';
import { renderQuick } from './ui-flow.js';
import { refreshCampaign } from './ui-campaign.js';
import { refreshBar } from './ui-shell.js';
import { renderSquadron } from './ui-squadron.js';
import { applyButtonStyle, haptic, recenterMotion, requestMotionPermission, stopMotion } from './controls.js';

export function updateSpHud() { const v = g('hangarSpVal'); if (v) v.textContent = spBalance().toLocaleString(); }
export function loadBest() { game.bestScore = parseInt(store.get('skystrike_best'), 10) || 0; }
export function saveBest() { store.set('skystrike_best', String(game.bestScore)); }
export function setTxt(id, str) { const e = g(id); if (e) e.textContent = str; }
export function applyUnitLabels() {
  setTxt('lblSpd', t(settings.unitSystem === 'metric' ? 'hud.kph' : 'hud.mph'));
  setTxt('lblAlt', t(settings.unitSystem === 'metric' ? 'hud.metres' : 'hud.ft'));
}
export function applyLang() {
  document.documentElement.lang = settings.lang.toLowerCase();
  for (const label of document.querySelectorAll('[data-i18n]')) label.textContent = t(label.dataset.i18n);
  for (const node of document.querySelectorAll('[data-i18n-label]')) node.setAttribute('aria-label', t(node.dataset.i18nLabel));
  // Only the bundled manual entries contain trusted markup.
  for (const body of document.querySelectorAll('#manual [data-manual]')) body.innerHTML = t(body.dataset.manual);
  showLesson();
  showDifficulty();
  document.querySelectorAll('.tech-tab').forEach(b => { b.textContent = b.dataset.tab === 'armory' ? t('tech.tabArmory') : t('tech.tabTech'); });
  renderDraftBar();
  putText(g('lblWave'), t('hud.wave'));             // updateDom's guarded-write cache owns these two
  putText(g('w_lock'), t('hud.targetLocked'));
  applyUnitLabels();
  if (player && game.choosingUpgrade) { techTab === 'armory' ? renderArmory() : renderTechTree(false); }
  renderJetCard(settings.selectedJet);
  refreshLaunchSub();
  renderQuick();
  refreshCampaign();
  renderSquadron();
  refreshBar();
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
    else { if (dpd) dpd.hidden = false; audio.ui('deny'); }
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
  hudDetail: applyHudDetail,
  palette() { applyPalette(settings.palette); },
  gfxQuality() { refreshGfxTier(); applyGfxQuality(); refreshBackdrop(); if (previewJet) selectJet(settings.selectedJet); },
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
  devUnlockAll() { renderJetCard(settings.selectedJet); refreshLaunchSub(); },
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
  settingControls().forEach(bindSetting);
  showSettings();
  applyHudScale();
  applyUiScale();
  bindDeveloperPanel();
  applyHudDetail();
  applyPalette(settings.palette);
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
/* Everything in the menus is in rem, so one factor on the root scales them (css/base.css). */
function applyUiScale() { document.documentElement.style.setProperty('--menu-size', String(settings.uiScale)); refreshBackdrop(); }
function applyHudDetail() { document.documentElement.dataset.detail = settings.hudDetail; }
