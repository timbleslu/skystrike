
function updateBest() {
  const a = g('go_best'); if (a) a.textContent = bestScore.toLocaleString();
  const b = g('hangarBest'); if (b) { b.style.display = bestScore > 0 ? 'block' : 'none'; const v = g('hangarBestVal'); if (v) v.textContent = bestScore.toLocaleString(); }
}
function updateSpHud() { const v = g('hangarSpVal'); if (v) v.textContent = spBalance().toLocaleString(); }
// NOT loadHealed: this is a bare scalar (parseInt + monotonic max-into-bestScore), not a JSON blob with
// default-filling — the loadHealed key-heal shape does not apply, so it stays hand-rolled by design.
function loadBest() {
  const v = parseInt(store.get('skystrike_best') || '0', 10);
  if (!isNaN(v) && v > bestScore) bestScore = v;
}
function saveBest() { store.set('skystrike_best', String(bestScore)); }
function loadSettings() {
  try {
    const s = JSON.parse(store.get('skystrike_settings') || '{}');
    loadSettingsFold(s);
    // --- bespoke rows kept hand-rolled (device reads / relocalize side effects — don't force the table) ---
    if (s.lang === 'EN' || s.lang === 'ZH' || s.lang === 'KO') LANG = s.lang;   // language picker: relocalize (applyLang) is caller-driven, not a plain apply chain
    const touch = 'ontouchstart' in window;   // touch devices default to denser HUD + menus
    if (typeof s.hudScale === 'number') hudScale = clamp(s.hudScale, 0.65, 1.6); else if (touch) hudScale = 0.8;
    if (typeof s.uiScale === 'number') uiScale = clamp(s.uiScale, 0.5, 1.6); else if (touch) uiScale = 0.65;
    if (typeof s.special2Id === 'string' || s.special2Id === null) special2Id = s.special2Id;
  } catch (e) {}
}
function setTxt(id, str) { const e = g(id); if (e) e.textContent = str; }
// updateDom; the unit abbreviations (MPH/KPH/FT/M) are intentionally latin in both languages.
function applyUnitLabels() {
  setTxt('lblSpd', t(unitSystem === 'metric' ? 'hud.kph' : 'hud.mph'));
  setTxt('lblAlt', t(unitSystem === 'metric' ? 'hud.metres' : 'hud.ft'));
}
function applyLang() {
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
  setTxt('diffdesc', t('diff.desc' + DIFFS[difficulty].key));
  document.querySelectorAll('.tech-tab').forEach(b => { b.textContent = b.dataset.tab === 'armory' ? t('tech.tabArmory') : t('tech.tabTech'); });
  setTxt('techhint', techTab === 'armory' ? t('tech.hintArmory') : t('tech.hintTree'));
  renderDraftBar();
  if (el.abIndicator) el.abIndicator.textContent = t('hud.ab');
  { const lw = g('lblWave'); if (lw) putText(lw, t('hud.wave')); }
  applyUnitLabels();
  refreshSkinGallery(activeSkin);
  const sizeKeys = ['set.hudXs', 'set.hudSmall', 'set.hudNormal', 'set.hudLarge', 'set.hudXl'];
  ['setHudScale', 'setUiScale'].forEach(id => { const sel = g(id); if (sel && sel.options.length >= 5) sizeKeys.forEach((k, i) => { sel.options[i].textContent = t(k); }); });
  document.querySelectorAll('.langbtn').forEach(b => b.classList.toggle('on', b.dataset.lang === LANG));
  { const wl = g('w_lock'); if (wl) putText(wl, t('hud.targetLocked')); }   // updateDom's guarded-write cache owns this node
  if (player && choosingUpgrade) { techTab === 'armory' ? renderArmory() : renderTechTree(false); }
  renderJetCard(selectedJet);
  renderKillBoard();
  updateSpHud();
  if (isShown('meta')) renderMetaScreen();
}

function updateAimStrengthVis() { const r = g('rowAimStrength'); if (r) r.style.display = aimAssist ? '' : 'none'; }
function syncDevPanel() {
  const lock = g('devLock'), panel = g('devPanel');
  if (lock) lock.hidden = !!devUnlocked;
  if (panel) panel.hidden = !devUnlocked;
}
function bindDeveloperPanel() {
  syncDevPanel();
  const dpb = g('devUnlockBtn'), dpf = g('devPass'), dpd = g('devDeny');
  const tryDevUnlock = () => {
    if (!dpf) return;
    if (dpf.value === 'timbles') { devUnlocked = true; saveSettings(); if (dpd) dpd.hidden = true; dpf.value = ''; syncDevPanel(); audio.ui('on'); }
    else { if (dpd) dpd.hidden = false; audio.ui('deny'); const dl = g('devLock'); if (dl) replayClass(dl, 'deny-shake'); }
  };
  if (dpb) dpb.addEventListener('click', tryDevUnlock);
  if (dpf) dpf.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); tryDevUnlock(); } });
}
function bindToggle(id, key, value, after) {
  const input = g(id);
  input.checked = value;
  input.addEventListener('change', () => {
    applySetting(key, input.checked);
    after?.();
    const enabled = key === 'muted' ? !input.checked : input.checked;
    audio.ui(enabled ? 'on' : 'off');
  });
}
function bindRange(id, key, value, scale = 100, after) {
  const input = g(id);
  input.value = Math.round(value * scale);
  input.addEventListener('change', () => audio.ui('adjust'));
  input.addEventListener('input', () => {
    applySetting(key, input.valueAsNumber / scale);
    after?.();
  });
}
function bindSettings() {
  const updateVolume = () => audio.setMaster(muted ? 0 : volume);
  bindRange('setVol', 'volume', volume, 100, updateVolume);
  bindRange('setMusicVol', 'musicVolume', musicVolume);
  bindToggle('setMute', 'muted', muted, updateVolume);
  bindToggle('setInvert', 'invertY', invertY);
  bindToggle('setAutoLock', 'autoLock', autoLock);
  bindToggle('setWingman', 'startWingman', startWingman);
  bindToggle('setDevUnlock', 'devUnlockAll', devUnlockAll, () => renderJetCard(selectedJet));
  bindToggle('setDevUnlockLevels', 'devUnlockLevels', devUnlockLevels);
  bindDeveloperPanel();
  bindToggle('setRival', 'rivalEnabled', rivalEnabled);
  bindToggle('setGroundWar', 'groundWar', groundWar);
  bindToggle('setGunLead', 'gunLead', gunLead);
  bindToggle('setAimAssist', 'aimAssist', aimAssist, updateAimStrengthVis);
  bindRange('setAimStrength', 'aimStrength', aimStrength, 1);
  updateAimStrengthVis();
  bindToggle('setMouseFlight', 'mouseFlight', mouseFlight);
  bindToggle('setHaptics', 'haptics', haptics, () => { if (haptics) haptic(20); });
  bindRange('setSens', 'controlSensitivity', controlSensitivity);
  bindRange('setBtnOpacity', 'buttonOpacity', buttonOpacity);
  bindSegmentedSettings();
  bindScale('setHudScale', hudScale, 0.6, v => { hudScale = v; }, applyHudScale);
  bindScale('setUiScale', uiScale, 0.5, v => { uiScale = v; }, applyUiScale);
  const storedSkin = store.get('skystrike_skin') || 'standard';
  const storedPalette = store.get('skystrike_palette') || 'amber';
  applySkin(storedSkin);
  applyPalette(storedPalette);
  buildSkinGallery(storedSkin);
  const spal = g('setPalette');
  if (spal) { spal.value = storedPalette; spal.addEventListener('change', () => { applyPalette(spal.value); audio.ui('paint'); }); }
  const sem = g('setEnableMotion'); if (sem) sem.addEventListener('click', () => { mobileControl = 'motion'; enableMotionFlow(); audio.ui('on'); });
  const srec = g('setRecenter'); if (srec) srec.addEventListener('click', () => { recenterMotion(); audio.ui('adjust'); });
  installMotionStatus();
  syncControlSettingsUI();
  document.querySelectorAll('.langbtn').forEach(b => b.addEventListener('click', () => { if (LANG === b.dataset.lang) return; LANG = b.dataset.lang; saveSettings(); applyLang(); audio.ui('select'); }));
}
function bindScale(id, value, min, set, apply) {
  const select = g(id);
  if (select) {
    if (id === 'setUiScale' && 'ontouchstart' in window) {
      ['0.5', '0.65', '0.8', '1', '1.15'].forEach((v, i) => { if (select.options[i]) select.options[i].value = v; });
    }
    select.value = String(value);
    select.addEventListener('change', () => {
      set(clamp(parseFloat(select.value) || 1, min, 1.6));
      apply(); audio.ui('adjust'); saveSettings();
    });
  }
  apply();
}
/** @type {[id: string, attribute: string, setting: string, read: () => string][]} */
const SEGMENTS = [
  ['controlSchemeTog', 'cs', 'controlScheme', () => controlScheme],
  ['mobileControlTog', 'mc', 'mobileControl', () => mobileControl],
  ['aggressionTog', 'ag', 'motionAggression', () => motionAggression],
  ['btnLayoutTog', 'bl', 'buttonLayout', () => buttonLayout],
  ['gfxQualityTog', 'gq', 'gfx', () => gfxQuality],
  ['unitsTog', 'un', 'unitSystem', () => unitSystem],
];
function bindSegmentedSettings() {
  for (const [id, attr, key, read] of SEGMENTS) {
    const box = g(id); if (!box) continue;
    box.querySelectorAll('.segbtn[data-' + attr + ']').forEach(b => b.addEventListener('click', () => {
      const value = b.dataset[attr];
      if (value === read()) return;
      applySetting(key, value);
      if (key === 'mobileControl' && value === 'motion') enableMotionFlow();
      syncControlSettingsUI(); audio.ui('select');
    }));
  }
}
function syncControlSettingsUI() {
  for (const [id, attr, , read] of SEGMENTS) {
    const box = g(id);
    if (box) box.querySelectorAll('.segbtn').forEach(b => b.classList.toggle('on', b.dataset[attr] === read()));
  }
  const sh = g('setHaptics'); if (sh) sh.checked = haptics;
  const sbo = g('setBtnOpacity'); if (sbo) sbo.value = Math.round(buttonOpacity * 100);
  g('setMouseFlight').checked = mouseFlight;
}
function enableMotionFlow() {
  const note = g('motionNote'), txt = g('motionNoteTxt');
  if (!motionSupported()) {
    mobileControl = 'touch';
    if (note && txt) { txt.textContent = t('set.motionUnsupported'); note.style.display = ''; }
    syncControlSettingsUI(); saveSettings();
    return;
  }
  requestMotionPermission().then(ok => {
    if (ok) {
      mobileControl = 'motion';
      if (note) note.style.display = 'none';
    } else {
      mobileControl = 'touch';
      if (note && txt) { txt.textContent = t('set.motionDenied'); note.style.display = ''; }
    }
    syncControlSettingsUI(); saveSettings();
  });
}
// Motion status seam: controls.js (Slice C) calls window.onMotionStatus(status, msg) on every
// motion state change. Renders #motionNote (show/hide + state class + text). Installed once at UI init.
function installMotionStatus() {
  const MOTION_STATUS = {
    requesting:  { cls: 'ms-info', msg: t('set.msRequesting') },
    denied:      { cls: 'ms-err',  msg: t('set.msDenied') },
    unsupported: { cls: 'ms-err',  msg: t('set.msUnsupported') },
    'no-data':   { cls: 'ms-warn', msg: t('set.msNoData') },
    live:        { cls: 'ms-ok',   msg: t('set.msLive') },
    off:         { cls: '',        msg: '' }
  };
  let hideTimer = null;
  window.onMotionStatus = (status, msg) => {
    const note = g('motionNote'), txt = g('motionNoteTxt');
    if (!note) return;
    if (hideTimer) { clearTimeout(hideTimer); hideTimer = null; }
    const cfg = MOTION_STATUS[status];
    note.classList.remove('ms-info', 'ms-ok', 'ms-warn', 'ms-err');
    if (!cfg || status === 'off') { note.style.display = 'none'; return; }
    if (cfg.cls) note.classList.add(cfg.cls);
    if (txt) txt.textContent = msg || cfg.msg;
    note.style.display = '';
    if (status === 'live') hideTimer = setTimeout(() => { note.style.display = 'none'; hideTimer = null; }, 2000);
  };
}
function applyHudScale() {
  const h = g('hud');
  if (h) h.style.setProperty('--hud-scale', String(hudScale));
  applyButtonStyle();
}
// UI size: publishes the --ui-content scale factor (root custom prop). Menu BOXES keep their fixed
// footprint; only the CONTENT inside (text, map nodes, jet preview…) scales, via CSS that consumes
// var(--ui-content) on `.ui-dense` cores. Lower = denser = more content visible per same-size box.
// (NOT whole-screen zoom — that just shrank the box too and showed the same amount of content.)
function applyUiScale() {
  document.documentElement.style.setProperty('--ui-content', String(uiScale));
}
function saveSettings() {
  store.set('skystrike_settings', JSON.stringify({
    volume, musicVolume, muted, invertY, autoLock, startWingman, devUnlockAll, devUnlockLevels, devUnlocked, mouseFlight, gunLead, aimAssist, aimStrength, difficulty, timeOfDay, selectedJet, special2Id, rivalEnabled, groundWar, opMode,
    lang: LANG, controlSensitivity, hudScale, uiScale, controlScheme,
    mobileControl, motionAggression, haptics, buttonOpacity, buttonLayout, gfxQuality, unitSystem
  }));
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
