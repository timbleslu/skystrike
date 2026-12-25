/* SKYSTRIKE — ui-hangar.js: the hangar: aircraft, paint, perks, first-run screens and the flight manual. */
import * as THREE from '../vendor/three.module.min.js';
import { store } from './storage.js';
import { clamp, equippableSpecials, isEquippableSpecial, pad2, vetRank } from './core.js';
import { JETS } from './roster.js';
import { isReturningPlayer, saveSettings, settings } from './prefs.js';
import { game } from './state.js';
import { genText, jetText, metaText, t, tf } from './i18n.js';
import { audio } from './audio.js';
import { clock, disposeGroup } from './engine.js';
import { SHAPES } from './airframes.js';
import { buildHeroJet, loadJetModel } from './models.js';
import { rival } from './enemies/rival.js';
import {
  achEarned, ACHIEVEMENTS, buyJet, buyPatch, buyPerk, buySkin, buySlot2, EMBLEMS, emblemUnlocked, jetCost, jetPaint, jetUnlocked, meta, META_BY_ID,
  META_PERKS, perkCost, perkLevel, perkMaxed, perkUnlocked, resolveSkin, sanitizeCallsign, selectedSkin, setCallsign, setEmblem, setSkin, skinCost, skinOwned,
  SKINS, SLOT2_COST, slot2Unlocked, spBalance
} from './meta.js';
import { specialSlot } from './specials.js';
import { g, isShown, showBanner } from './ui-hud.js';
import { bindTechControls } from './ui-tech.js';
import { redeployRun, returnToHangar, startBossRush, startDaily, startGame, startWeekly } from './ui-flow.js';
import { openOperationsSelect } from './ui-campaign.js';
import { isTouchEnabled } from './controls.js';
import { tutorial } from './tutorial.js';
import { applyLang, bindSettings, changeSetting, setTxt, updateBest, updateSpHud } from './ui-settings.js';
import { startRange } from './range.js';

export function renderKillBoard() {
  const list = g('rbList'); if (!list || !rival) return;
  list.innerHTML = rival.board.length
    ? rival.board.slice().reverse().map(b => '<div class="rb-row"><span>☠ ' + b.name + '</span><span>' + b.jetName + '</span><span>' + tf('hud.killRow', { lv: b.level, wv: b.wave }) + '</span></div>').join('')
    : '<div class="rb-empty">' + t('hangar.noRivals') + '</div>';
}
export function buildHangar() {
  const dots = g('jetDots'); dots.innerHTML = '';
  JETS.forEach((j, i) => {
    const d = document.createElement('i'); d.title = jetText(j, 'name');
    d.addEventListener('click', () => chooseJet(i));
    dots.appendChild(d);
  });
  g('jetPrev').addEventListener('click', () => cycleJet(-1));
  g('jetNext').addEventListener('click', () => cycleJet(1));
  // double-click the aircraft PREVIEW = shortcut for the SELECT CTA (same gated path, opens mode choice).
  // Scoped to the preview host so double-clicking a skin chip / buy button / select never launches.
  g('jetCard').addEventListener('dblclick', (e) => { if (e.target.closest('#jetPreview3D') && !e.target.closest('input')) openModeChoice(); });

  g('launch').addEventListener('click', () => openModeChoice());
  g('manualBtn').addEventListener('click', openManual);
  g('manualClose').addEventListener('click', closeManual);
  g('manualAbort').addEventListener('click', abortMission);
  const mnav = g('manNav'); if (mnav) mnav.addEventListener('click', e => { const b = e.target.closest('.mnavbtn'); if (b) showManualTab(b.dataset.tab); });
  const ssn = g('ssetNav'); if (ssn) ssn.addEventListener('click', e => { const b = e.target.closest('.ssetbtn'); if (b) { showSettingsSubtab(b.dataset.sset); audio.ui('tab'); } });
  g('redeploy').addEventListener('click', redeployRun);
  const goH = g('goHangar'); if (goH) goH.addEventListener('click', () => { audio.ui('back'); returnToHangar(); });
  bindTechControls();
  g('modeRange').addEventListener('click', startRange);
  g('modeEndless').addEventListener('click', () => { settings.opMode = false; saveSettings(); openEndlessSetup(); });
  g('modeOperation').addEventListener('click', () => { settings.opMode = true; saveSettings(); g('modeChoice').classList.remove('show'); openOperationsSelect(); });
  g('modeBack').addEventListener('click', () => { g('modeChoice').classList.remove('show'); audio.ui('back'); });
  g('endlessBack').addEventListener('click', () => { g('endlessSetup').classList.remove('show'); openModeChoice('back'); });
  g('endlessStart').addEventListener('click', () => { settings.opMode = false; g('endlessSetup').classList.remove('show'); startGame(settings.selectedJet); });
  bindSettings();
  applyLang();
  audio.init();
  selectJet(settings.selectedJet);
  updateBest();
  // applyLang already refreshed the challenge cards, kill board and SP.
  g('dailyBtn').addEventListener('click', startDaily);
  g('weeklyBtn').addEventListener('click', startWeekly);
  g('bossRushBtn').addEventListener('click', startBossRush);
  g('metaBtn').addEventListener('click', openMetaScreen);
  g('metaClose').addEventListener('click', closeMetaScreen);
  const mn = g('metaNav'); if (mn) mn.addEventListener('click', e => { const b = e.target.closest('.mnavbtn'); if (b) showMetaTab(b.dataset.tab); });
  const mg = g('metaGrid'); if (mg) mg.addEventListener('click', onMetaGridClick);
  const js = g('jetStage'); if (js) { js.addEventListener('click', onJetMetaClick);
    js.addEventListener('mouseover', onJetMetaHover); js.addEventListener('focusin', onJetMetaHover); }
  renderPilotPanel();
}
export const EMBLEM_GLYPHS = { wings: '✈', skull: '☠', star: '★', dragon: 'ᚴ', ace: '◈' };
function renderPilotPanel() {
  const inp = g('callsignInput');
  if (inp) {
    inp.value = (meta && meta.callsign) || '';
    inp.placeholder = t('pilot.placeholder');
    inp.removeEventListener('input', _onCallsignInput);
    inp.addEventListener('input', _onCallsignInput);
    inp.removeEventListener('blur', _onCallsignBlur);
    inp.addEventListener('blur', _onCallsignBlur);
  }
  const grid = g('emblemGrid');
  if (!grid) return;
  grid.innerHTML = '';
  EMBLEMS.forEach(em => {
    const unlocked = emblemUnlocked(em.id, meta);
    const active = meta && meta.emblem === em.id;
    const btn = document.createElement('button');
    btn.className = 'emblembtn' + (active ? ' active' : '') + (unlocked ? '' : ' elocked');
    btn.title = em.id;
    btn.dataset.eid = em.id;
    btn.textContent = EMBLEM_GLYPHS[em.id] || '◆';
    if (!unlocked && em.gate === 'sp') {
      const cost = document.createElement('span');
      cost.className = 'emblemcost';
      cost.textContent = String(em.cost);
      btn.appendChild(cost);
    }
    btn.addEventListener('click', () => onEmblemClick(em.id));
    grid.appendChild(btn);
  });
  setTxt('lblCallsign', t('pilot.callsign'));
  setTxt('lblEmblem', t('pilot.emblem'));
}
function _onCallsignInput(e) { e.target.value = sanitizeCallsign(e.target.value); }
function _onCallsignBlur(e) {
  if (!meta) return;
  _onCallsignInput(e);
  setCallsign(e.target.value);
}
function onEmblemClick(id) {
  if (!meta) return;
  if (emblemUnlocked(id, meta)) {
    setEmblem(id);
    renderPilotPanel();
    audio.ui('equip');
  } else {
    const def = EMBLEMS.find(e => e.id === id);
    if (def && def.gate === 'sp') {
      if (buyPatch(id)) { setEmblem(id); updateSpHud(); renderPilotPanel(); audio.ui('buy'); }
      else { audio.ui('deny'); showBanner(t('meta.needSp')); }
    } else if (def && def.gate === 'ach') {
      audio.ui('deny'); showBanner(tf('pilot.needAch', { a: def.ach }));
    }
  }
}
export let onboarding = false;   // the first visit's language and controls screens are open
export function initOnboarding() {
  const langDd = g('langDropdown');
  const lv = g('langVersion'), vt = g('versionTag');
  if (lv && vt) { const m = vt.textContent.match(/[\d.]+/); lv.textContent = 'Version: ' + (m ? m[0] : ''); }
  if (langDd) langDd.addEventListener('change', () => {
    if (!langDd.value) return;
    changeSetting('lang', langDd.value); audio.ui('select');
    g('langSelect').classList.remove('show');
    g('onboard').classList.add('show');
  });
  const oc = g('obContinue');
  if (oc) oc.addEventListener('click', () => {
    g('onboard').classList.remove('show');
    onboarding = false;
    store.set('skystrike_onboarded', '1');
    startGame(0);
  });
  if (isReturningPlayer) {
    store.set('skystrike_onboarded', '1');
    return;
  }
  onboarding = true;
  g('langSelect').classList.add('show');
}
function chooseJet(i) { if (i !== settings.selectedJet) { selectJet(i); audio.ui('jet'); } }
export function cycleJet(dir) { chooseJet((settings.selectedJet + dir + JETS.length) % JETS.length); }

function unlockedJetIds() { return JETS.filter(j => jetUnlocked(j.id)).map(j => j.id); }
// OVERCLOCK and GHOST PROTOCOL only speed up slot 1.
export function equipSpecial2(p, id, currentJetId) {
  if (!p) return;
  p.special2 = specialSlot(isEquippableSpecial(id, unlockedJetIds(), JETS, currentJetId) ? id : null);
}
function setSpecial2(id) {
  settings.special2Id = id || null;
  saveSettings();
  renderJetCard(settings.selectedJet);
  audio.ui('equip');
}

export function renderJetCard(i) {
  const j = JETS[i];
  const vetKills = (meta && meta.veterancy && meta.veterancy[j.id]) || 0;
  const vetR = vetRank(vetKills);
  const vetChip = vetR > 0
    ? '<div class="cvet" title="' + t('vet.label') + ' · ' + vetKills + '"><span class="cvet-ch">' + '❯'.repeat(vetR) + '</span><span>' + t('vet.rank' + vetR) + '</span></div>'
    : '';
  g('jetCard').innerHTML =
    '<div id="jetPreview3D" class="jetpreview3d">' +
      '<div class="jpzoom">' +
        '<span class="jpzoomlbl">' + t('hangar.zoom') + '</span>' +
        '<input id="jetZoom" class="jpzoomrange" type="range" min="0.8" max="2.5" step="0.05" value="1" aria-label="' + t('hangar.zoom') + '">' +
      '</div>' +
    '</div>' +
    '<div class="cbgrid">' +
      '<div class="cbhead">' +
        '<div><div class="cname">' + jetText(j, 'name') + '</div><div class="crole">' + jetText(j, 'role') + '</div></div>' +
        '<div class="cbtags"><div class="cgen">' + genText(j.gen) + '</div><div class="cability">\u25C8 ' + (j.ability ? jetText(j, 'ability') : t('card.noSpecial')) + '</div>' + vetChip + '</div>' +
      '</div>' +
      '<div>' +
        '<div class="cstats">' +
          statBar(t('stat.SPD'), j.speed) + statBar(t('stat.AGI'), j.agility) + statBar(t('stat.ACC'), j.accel) +
          statBar(t('stat.ARM'), j.armor) + statBar(t('stat.STL'), j.stealth) + statBar(t('stat.FPW'), j.firepower) +
        '</div>' +
        '<div class="cspecs">' +
          '<div><span>' + t('card.topSpeed') + '</span><b>' + jetText(j, 'topSpeed') + '</b></div>' +
          '<div><span>' + t('card.ceiling') + '</span><b>' + jetText(j, 'ceiling') + '</b></div>' +
          '<div><span>' + t('card.cannon') + '</span><b>' + jetText(j, 'cannon') + '</b></div>' +
        '</div>' +
      '</div>' +
      '<div>' +
        (j.ability ? '<div class="cspeclbl">' + t('card.special') + ' \u2014 ' + jetText(j, 'ability') + '</div>' +
        '<div class="cabilitydesc">' + jetText(j, 'abilityDesc') + '</div>' : '<div class="cspeclbl">' + t('card.noSpecialAbility') + '</div>') +
        (j.passive ? '<div class="cpassivelbl">' + t('card.passive') + ' \u2014 ' + jetText(j, 'passive').split('\u2014')[0].trim() + '</div><div class="cpassivetext">' + jetText(j, 'passive') + '</div>' : '') +
      '</div>' +
      '<div id="special2Row" class="special2row"></div>' +
      '<div id="jetMeta" class="jetmeta"></div>' +
      '<div class="cblurb">' + jetText(j, 'desc') + '</div>' +
      '<div class="ccontext"><div class="cctlbl">' + t('card.realBrief') + '</div>' + jetText(j, 'context') + '</div>' +
    '</div>';
  mountPreviewCanvas();
  wireZoomSlider();
  renderSpecial2Picker(i);
  renderJetMeta(i);
}
function renderSpecial2Picker(i) {
  const wrap = g('special2Row'); if (!wrap) return;
  const head = '<div class="cspeclbl">' + t('card.special2') + '</div>';
  if (!slot2Unlocked()) {
    if (settings.special2Id) { settings.special2Id = null; saveSettings(); }
    wrap.innerHTML = head + '<div class="cabilitydesc">' + t('card.slot2Locked') + '</div>' +
                     '<button id="slot2Unlock" class="segbtn" style="margin-top:6px">' + tf('card.slot2Unlock', { n: SLOT2_COST }) + '</button>';
    const ub = g('slot2Unlock');
    if (ub) ub.addEventListener('click', () => {
      if (buySlot2()) { renderJetCard(settings.selectedJet); audio.ui('buy'); }
      else { ub.textContent = t('card.slot2NoSP'); audio.ui('deny'); }
    });
    return;
  }
  const pool = equippableSpecials(unlockedJetIds(), JETS, JETS[i].id);
  if (!pool.length) {
    wrap.innerHTML = head + '<div class="cabilitydesc">' + t('card.special2NoneAvail') + '</div>';
    return;
  }
  // drop a stale saved equip from the rendered selection (e.g. now-current jet / locked) without persisting
  const curId = isEquippableSpecial(settings.special2Id, unlockedJetIds(), JETS, JETS[i].id) ? settings.special2Id : '';
  let opts = '<option value=""' + (curId === '' ? ' selected' : '') + '>' + t('card.special2None') + '</option>';
  for (let k = 0; k < pool.length; k++) {
    const p = pool[k], jk = JETS.find(j => j.id === p.id);
    const nm = jk ? jetText(jk, 'ability') : p.name;
    opts += '<option value="' + p.id + '"' + (curId === p.id ? ' selected' : '') + '>' + nm + '</option>';
  }
  let html = head + '<select id="special2Sel" class="special2sel">' + opts + '</select>';
  const chosen = curId ? JETS.find(j => j.id === curId) : null;
  html += '<div class="cabilitydesc">' + (chosen ? jetText(chosen, 'abilityDesc') : t('card.special2Hint')) + '</div>';
  wrap.innerHTML = html;
  const sel = g('special2Sel');
  if (sel) sel.addEventListener('change', e => setSpecial2(e.target.value));
}
export function refreshLaunchSub() {
  const lb = g('launch'); if (lb) { const sub = g('launchSub'); lb.textContent = tf('hangar.selectJet', { n: jetText(JETS[settings.selectedJet], 'name') }); if (sub) { sub.textContent = ''; lb.appendChild(sub); } }
}
export function openModeChoice(action = 'open') {
  if (launchBlocked()) { showBanner(t('meta.buyNeeded')); audio.ui('deny'); return; }
  // #modeChoice / #endlessSetup are MODALS over the still-visible hangar (they do NOT hide it), tracked in
  // nav.js SCREENS as entry:'manual' so hideAllScreens() resets them, but entered here by hand — a router
  // showScreen would wrongly hide the hangar underneath. They toggle each other's .show directly. (nav.js)
  const ov = g('modeChoice'); if (!ov) return;
  g('endlessSetup') && g('endlessSetup').classList.remove('show');
  ov.classList.add('show');
  audio.ui(action);
}
function openEndlessSetup() {
  const ov = g('endlessSetup'); if (!ov) return;
  g('modeChoice') && g('modeChoice').classList.remove('show');
  ov.classList.add('show');
  audio.ui('open');
}
export function showManualTab(name, action = 'tab') {
  document.querySelectorAll('#manual .mtab').forEach(t => t.classList.toggle('show', t.dataset.tab === name));
  document.querySelectorAll('#manual .mnavbtn').forEach(b => b.classList.toggle('on', b.dataset.tab === name));
  if (name === 'settings') showSettingsSubtab(settingsSubtab);
  audio.ui(action);
}
let settingsSubtab = 'display';
export function showSettingsSubtab(name) {
  settingsSubtab = name;
  document.querySelectorAll('#manual .sset-group').forEach(gp => gp.classList.toggle('show', gp.dataset.sset === name));
  document.querySelectorAll('#manual .ssetbtn').forEach(b => b.classList.toggle('on', b.dataset.sset === name));
}
// Global persistent gear button (body-level #manualBtn). Visible on EVERY menu, hidden in flight/gameover and
// behind the pre-game language/onboard gates and the open manual panel. Called every frame from animate() so all
// screen transitions are covered without per-call-site hooks. (state === 'hangar' for all menu screens — only
// launch flips it to 'playing'.)
export function syncManualBtn() {
  const b = g('manualBtn'); if (!b) return;
  b.classList.toggle('mb-hide', game.state !== 'hangar' || isShown('langSelect') || isShown('onboard') || isShown('manual'));
  const v = g('versionTag');
  if (v) v.classList.toggle('mb-hide', game.state === 'playing' || game.state === 'dead');
}
export function openManual() { g('manual').classList.add('show'); showManualTab('guide', 'open'); game.paused = true; g('touchControls').classList.remove('show'); }
export function closeManual() { if (isShown('manual')) audio.ui('back'); g('manual').classList.remove('show'); game.paused = false; clock.getDelta(); if (isTouchEnabled && game.state === 'playing') g('touchControls').classList.add('show'); }
export function toggleManual() { if (isShown('manual')) closeManual(); else openManual(); }
export function abortMission() { closeManual(); if (game.state !== 'hangar') returnToHangar(); }
function statBar(lbl, v) {
  let s = '<div class="sb"><span>' + lbl + '</span><div class="bar">';
  for (let k = 1; k <= 10; k++) s += '<i class="' + (k <= v ? 'on' : '') + '"></i>';
  return s + '</div></div>';
}
/* hangar-preview paint: show the TRANSIENT hangarPreview.skin (owned OR not) on the live jet; fall back to the
   owned/equipped paint. UI-ONLY — never reaches createPlayer/gameplay (which uses jetPaint = owned only). */
function previewPaint(jet) {
  const s = previewSkinFor(jet.id);
  return s ? resolveSkin(jet, s) : jetPaint(jet);
}
// the transient preview skin, only when it belongs to the selected jet
function previewSkinFor(jetId) { return hangarPreview.skin && JETS[settings.selectedJet] && jetId === JETS[settings.selectedJet].id ? hangarPreview.skin : null; }

/* ---------------- TRACK C2: isolated hangar-preview renderer ----------------
   One singleton WebGLRenderer bound to a dedicated <canvas> that is REPARENTED into the live jet card's
   #jetPreview3D host on each card rebuild (the canvas persists; the card innerHTML is rebuilt per
   selection, so we MOVE the canvas in rather than recreate a WebGL context). Separate Scene + Camera +
   lights; matches the main renderer's colour pipeline (sRGB + ACES, exposure 1.0) so liveries read true.
   Own rAF loop, idle-cheap off the hangar. NO game entities / HUD ever enter this scene. */
export let previewRenderer = null, previewScene = null, previewCamera = null, previewCanvas = null, previewRO = null;
const PREVIEW_CAM_Z = 40, PREVIEW_CAM_Y = 14, PREVIEW_FOV = 38;
export const PREVIEW_PITCH_MAX = Math.PI / 3;
const PREVIEW_YAW0 = 2.45;    // resting yaw: nose toward the camera at a 3/4 angle (π = head-on)
// `skin` is only looked at here, owned or not. Gameplay uses owned paint (jetPaint), so a preview never flies.
export const hangarPreview = {
  skin: null,
  yaw: PREVIEW_YAW0, pitch: 0,
  zoom: 1,                    // 0.8 to 2.5
  dragging: false,
  spinResumeAt: 0,            // performance.now() after which it turns by itself again
  clear() { this.skin = null; this.yaw = PREVIEW_YAW0; this.pitch = 0; this.zoom = 1; this.dragging = false; this.spinResumeAt = 0; },
};
export let previewJet = null, previewJetIdx = -1;
export function dropPreviewJet() {
  if (!previewJet) return;
  previewScene?.remove(previewJet);
  disposeGroup(previewJet);   // its own painted and burner clones; shared geometry and materials stay
  previewJet = null;
}

function ensurePreviewRenderer() {
  if (previewRenderer) return previewRenderer;
  previewCanvas = document.createElement('canvas');
  previewCanvas.id = 'jetPreviewCanvas';
  previewCanvas.style.cssText = 'width:100%;height:100%;display:block;touch-action:none;cursor:grab';

  previewRenderer = new THREE.WebGLRenderer({ canvas: previewCanvas, antialias: true, alpha: true });
  previewRenderer.outputColorSpace = THREE.SRGBColorSpace;
  previewRenderer.toneMapping = THREE.ACESFilmicToneMapping;
  previewRenderer.toneMappingExposure = 1.0;
  previewRenderer.setPixelRatio(window.devicePixelRatio);
  previewRenderer.setSize(380, 320, false);

  previewScene = new THREE.Scene();
  previewCamera = new THREE.PerspectiveCamera(PREVIEW_FOV, 380 / 320, 1, 4000);
  previewCamera.position.set(0, PREVIEW_CAM_Y, PREVIEW_CAM_Z);
  previewCamera.lookAt(0, 0, 0);

  // own lighting (do NOT couple to the game's envmap): a studio environment gives the PBR glTF metals
  // something to reflect (without one they render near-black), plus key + cool rim + low fill.
  const pm = new THREE.PMREMGenerator(previewRenderer);
  previewScene.environment = pm.fromScene(buildStudioEnv(), 0.04).texture;
  pm.dispose();
  previewScene.add(new THREE.HemisphereLight(0xb8d0ff, 0x1a2430, 0.45));
  const key = new THREE.DirectionalLight(0xfff0d6, 1.9); key.position.set(40, 60, 50); previewScene.add(key);
  const rim = new THREE.DirectionalLight(0x9fc0ff, 1.6); rim.position.set(-50, 25, -45); previewScene.add(rim);
  previewScene.add(buildContactShadow());

  previewRO = new ResizeObserver(resizePreview);
  previewRO.observe(previewCanvas);

  return previewRenderer;
}
function buildStudioEnv() {
  const s = new THREE.Scene();
  const dome = new THREE.SphereGeometry(50, 32, 16), col = [], p = dome.attributes.position, c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / 50;
    c.setRGB(0.05, 0.06, 0.08).lerp(new THREE.Color(0.55, 0.6, 0.68), THREE.MathUtils.smoothstep(y, -0.3, 0.9));
    col.push(c.r, c.g, c.b);
  }
  dome.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  s.add(new THREE.Mesh(dome, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const box = (w, h, x, y, z, k) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  box(40, 14, 0, 45, 10, 5);
  box(16, 24, 42, 12, 20, 2.5);
  return s;
}
function buildContactShadow() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'), gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(46, 46), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = -7;
  return m;
}
function resizePreview() {
  if (!previewRenderer || !previewCanvas) return;
  const w = previewCanvas.clientWidth || 300, h = previewCanvas.clientHeight || 220;
  if (w === 0 || h === 0) return;
  previewRenderer.setSize(w, h, false);
  previewCamera.aspect = w / h; previewCamera.updateProjectionMatrix();
}
function mountPreviewCanvas() {
  ensurePreviewRenderer();
  const host = g('jetPreview3D');
  if (host && previewCanvas && previewCanvas.parentNode !== host) host.appendChild(previewCanvas);
  resizePreview();
}
function wireZoomSlider() {
  const z = g('jetZoom'); if (!z) return;
  z.value = hangarPreview.zoom;
  z.addEventListener('input', () => { hangarPreview.zoom = parseFloat(z.value) || 1.0; });
}
export function drawPreview() {
  if (!previewRenderer || !previewScene || !previewCamera) return;
  const z = 1 / (hangarPreview.zoom || 1);                                   // F2: dolly toward origin along the look dir (zoom in = closer); no FOV change → no distortion
  previewCamera.position.set(0, PREVIEW_CAM_Y * z, PREVIEW_CAM_Z * z);
  if (previewJet) {
    const pn = performance.now();
    if (!hangarPreview.dragging && pn > hangarPreview.spinResumeAt) hangarPreview.yaw += 0.012;
    previewJet.rotation.set(hangarPreview.pitch, hangarPreview.yaw, 0);
    previewJet.position.y = Math.sin(pn * 0.0012) * 0.6;
  }
  previewRenderer.render(previewScene, previewCamera);
}
export function launchBlocked() {
  return !!(hangarPreview.skin && JETS[settings.selectedJet] && !skinOwned(JETS[settings.selectedJet].id, hangarPreview.skin));
}
function refreshLaunchGate() {
  const lb = g('launch'); if (lb) { const b = launchBlocked(); lb.classList.toggle('gated', b); lb.disabled = b; }
}
export function selectJet(i) {
  if (i !== previewJetIdx) { hangarPreview.clear(); previewJetIdx = i; }
  settings.selectedJet = i;
  renderJetCard(i);
  const dots = g('jetDots'); if (dots) { const ch = dots.children; for (let k = 0; k < ch.length; k++) ch[k].classList.toggle('on', k === i); }
  const c = g('jetCounter'); if (c) c.textContent = pad2(i + 1) + ' / ' + pad2(JETS.length);
  ensurePreviewRenderer();
  dropPreviewJet();
  const paint = previewPaint(JETS[i]);
  previewJet = buildHeroJet(paint.color, paint.accent, SHAPES[JETS[i].shape], { skin: paint });
  if (isReturningPlayer || tutorial.done) for (const step of [1, JETS.length - 1]) loadJetModel(JETS[(i + step) % JETS.length].shape);   // likely the next one looked at
  previewJet.position.set(0, 0, 0);
  previewJet.rotation.set(hangarPreview.pitch, hangarPreview.yaw, 0);
  if (previewScene) previewScene.add(previewJet);   // → isolated preview scene, NEVER the shared game scene
  refreshLaunchSub();
  saveSettings();
}
function renderJetMeta(i) {
  const j = JETS[i];
  const wrap = g('jetMeta'); if (!wrap) return;
  let html = '';
  if (!jetUnlocked(j.id)) {
    html += '<div class="jmlock"><span class="jmlocklbl">' + t('meta.locked') + '</span>' +
            '<button class="jmbuy" data-buyjet="' + j.id + '">' + tf('meta.buyJet', { c: jetCost(j.id) }) + '</button></div>';
  } else {
    const skins = SKINS[j.id];
    if (skins && skins.length > 1) {
      // the skin currently being PREVIEWED but NOT owned (the only state that gates launch + shows the BUY CTA)
      const pv = previewSkinFor(j.id), pvUnowned = pv && !skinOwned(j.id, pv) ? pv : null;
      html += '<div class="jmskins"><span class="jmskinlbl">' + t('meta.skins') + '</span>';
      for (let s = 0; s < skins.length; s++) {
        const sk = skins[s], owned = skinOwned(j.id, sk.id), sel = selectedSkin(j.id) === sk.id;
        const previewing = sk.id === pvUnowned;
        const sw = (sk.color != null ? sk.color : j.color);
        html += '<button class="jmskin' + (sel && !pvUnowned ? ' on' : '') + (owned ? '' : ' locked') + (previewing ? ' preview' : '') + '" data-skin="' + sk.id + '" data-jet="' + j.id +
                '" style="--sw:#' + ('000000' + (sw >>> 0).toString(16)).slice(-6) + '" title="' + metaText({ id: 'skin.' + sk.id }, 'name') + '">' +
                (owned ? '' : '<span class="jmsklk">' + skinCost(j.id, sk.id) + '</span>') + '</button>';
      }
      html += '</div>';
      const curId = pv || selectedSkin(j.id);
      html += '<div id="jetSkinName" class="jmskinname">' + metaText({ id: 'skin.' + curId }, 'name') + '</div>';
      if (pvUnowned) html += '<button id="jetMetaBuy" class="jmpvbuy" data-buyskin="' + pvUnowned + '" data-jet="' + j.id + '">' + tf('meta.buyPaint', { c: skinCost(j.id, pvUnowned) }) + '</button>';
    }
  }
  wrap.innerHTML = html;
  refreshLaunchGate();
}
function onJetMetaClick(e) {
  const buy = e.target.closest('[data-buyjet]');
  if (buy) { if (buyJet(buy.dataset.buyjet)) { updateSpHud(); selectJet(settings.selectedJet); audio.ui('buy'); } else { audio.ui('deny'); showBanner(t('meta.needSp')); } return; }
  const buySk = e.target.closest('[data-buyskin]');
  if (buySk) {
    const jet = buySk.dataset.jet, id = buySk.dataset.buyskin;
    if (buySkin(jet, id)) { setSkin(jet, id); hangarPreview.skin = id; updateSpHud(); selectJet(settings.selectedJet); audio.ui('buy'); }
    else { audio.ui('deny'); showBanner(t('meta.needSp')); }
    return;
  }
  const sk = e.target.closest('.jmskin');
  if (sk) {
    const jet = sk.dataset.jet, id = sk.dataset.skin;
    hangarPreview.skin = id;
    if (skinOwned(jet, id)) setSkin(jet, id);  // owned → also equip (persist); unowned → preview only, NO meta/store write
    selectJet(settings.selectedJet);
    audio.ui('paint');
  }
}
function onJetMetaHover(e) {
  const sk = e.target.closest('.jmskin'); if (!sk) return;
  const lbl = g('jetSkinName'); if (lbl) lbl.textContent = metaText({ id: 'skin.' + sk.dataset.skin }, 'name');
}

let previewDragBound = false;
export function initPreviewDrag() {
  if (previewDragBound) return; previewDragBound = true;
  let lastX = 0, lastY = 0;
  addEventListener('pointerdown', (e) => {
    if (game.state !== 'hangar' || hangarPreview.dragging) return;
    if (!previewCanvas || e.target !== previewCanvas) return;
    hangarPreview.dragging = true; lastX = e.clientX; lastY = e.clientY;
    previewCanvas.style.cursor = 'grabbing'; e.preventDefault();
  });
  addEventListener('pointermove', (e) => {
    if (!hangarPreview.dragging) return;
    const dx = e.clientX - lastX, dy = e.clientY - lastY; lastX = e.clientX; lastY = e.clientY;
    hangarPreview.yaw += dx * 0.01;
    hangarPreview.pitch = clamp(hangarPreview.pitch + dy * 0.01, -PREVIEW_PITCH_MAX, PREVIEW_PITCH_MAX);
    if (previewJet) previewJet.rotation.set(hangarPreview.pitch, hangarPreview.yaw, 0);
    e.preventDefault();
  });
  const endDrag = () => {
    if (!hangarPreview.dragging) return;
    hangarPreview.dragging = false; hangarPreview.spinResumeAt = performance.now() + 3000;
    if (previewCanvas) previewCanvas.style.cursor = 'grab';
  };
  addEventListener('pointerup', endDrag);
  addEventListener('pointercancel', endDrag);
  addEventListener('resize', resizePreview);
}

let metaTab = 'perks';
// #meta is a MODAL over the still-visible hangar (state stays 'hangar'), NOT a screen swap — so it is
// deliberately NOT routed through nav.js showScreen (which would hide the hangar underneath). Direct
// .show toggle. Same rationale for #manual / #upgrade / #wingpick below.
function openMetaScreen() { if (game.state !== 'hangar') return; metaTab = 'perks'; g('meta').classList.add('show'); renderMetaScreen(); audio.ui('open'); }
function closeMetaScreen() { g('meta').classList.remove('show'); audio.ui('back'); }
function showMetaTab(name) { metaTab = name; renderMetaScreen(); audio.ui('tab'); }
export function renderMetaScreen() {
  const sp = g('metaSpVal'); if (sp) sp.textContent = spBalance().toLocaleString();
  document.querySelectorAll('#meta .mnavbtn').forEach(b => b.classList.toggle('on', b.dataset.tab === metaTab));
  g('metaGrid').innerHTML = (metaTab === 'ach') ? renderAchGrid() : renderPerkGrid();
}
function renderPerkGrid() {
  let html = '<div class="perkgrid">';
  for (let i = 0; i < META_PERKS.length; i++) {
    const d = META_PERKS[i], lvl = perkLevel(d.id), maxed = perkMaxed(d.id), unlocked = perkUnlocked(d.id);
    const cost = perkCost(d.id, lvl), afford = spBalance() >= cost;
    const cls = maxed ? 'maxed' : (!unlocked ? 'locked' : (afford ? 'afford' : 'poor'));
    html += '<div class="perknode ' + cls + '">' +
      '<div class="pntitle">' + metaText(d, 'name') + '</div>' +
      '<div class="pndesc">' + metaText(d, 'desc') + '</div>' +
      '<div class="pnlvl">' + tf('meta.level', { l: lvl, m: d.max }) + '</div>' +
      (maxed ? '<div class="pnmax">' + t('meta.maxed') + '</div>'
        : !unlocked ? '<div class="pnreq">' + tf('meta.requires', { r: metaText(META_BY_ID[d.req], 'name') }) + '</div>'
        : '<button class="pnbuy" data-perk="' + d.id + '">' + tf('meta.buyLvl', { c: cost }) + '</button>') +
      '</div>';
  }
  return html + '</div>';
}
function renderAchGrid() {
  let html = '<div class="achgrid">';
  for (let i = 0; i < ACHIEVEMENTS.length; i++) {
    const a = ACHIEVEMENTS[i], earned = achEarned(a.id);
    html += '<div class="achnode ' + (earned ? 'earned' : 'lockedach') + '">' +
      '<div class="achbadge">' + (earned ? '★' : '☆') + '</div>' +
      '<div class="achname">' + metaText({ id: 'ach.' + a.id }, 'name') + '</div>' +
      '<div class="achdesc">' + metaText({ id: 'ach.' + a.id }, 'desc') + '</div>' +
      '<div class="achsp">+' + a.sp + ' SP</div>' +
      '</div>';
  }
  return html + '</div>';
}
function onMetaGridClick(e) {
  const b = e.target.closest('[data-perk]');
  if (!b) return;
  if (buyPerk(b.dataset.perk)) { updateSpHud(); renderMetaScreen(); audio.ui('buy'); }
  else { audio.ui('deny'); showBanner(t('meta.needSp')); }
}
