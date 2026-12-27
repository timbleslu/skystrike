/* SKYSTRIKE — ui-hangar.js: the hangar: aircraft, their paint and the jet on the stage; settings and manual; lasting upgrades. */
import * as THREE from '../vendor/three.module.min.js';
import { clamp, equippableSpecials, isEquippableSpecial, vetRank } from './core.js';
import { JETS } from './roster.js';
import { saveSettings, settings } from './prefs.js';
import { game } from './state.js';
import { genText, jetText, metaText, t, tf } from './i18n.js';
import { audio } from './audio.js';
import { clock, disposeGroup, gfxTier } from './engine.js';
import { skyLight } from './backdrop.js';
import { SHAPES } from './airframes.js';
import { buildHeroJet, loadJetModel } from './models.js';
import {
  achEarned, ACHIEVEMENTS, buyJet, buyPerk, buySkin, buySlot2, jetCost, jetPaint, jetUnlocked, meta, META_BY_ID, META_PERKS, perkCost, perkLevel, perkMaxed,
  perkUnlocked, resolveSkin, selectedSkin, setSkin, skinCost, skinOwned, SKINS, SLOT2_COST, slot2Unlocked, spBalance, unlockedJetIds
} from './meta.js';
import { silhouette } from './silhouettes.js';
import { dressForSquadron } from './markings.js';
import { prefersReducedMotion } from './theme.js';
import { showScreen } from './nav.js';
import { g, isShown, showBanner } from './ui-hud.js';
import { bindTechControls } from './ui-tech.js';
import { bindQuick, redeployRun, returnToHangar } from './ui-flow.js';
import { bindCampaign, openCampaign } from './ui-campaign.js';
import { bindBar, refreshBar, syncBar } from './ui-shell.js';
import { bindSquadron } from './ui-squadron.js';
import { isTouchEnabled } from './controls.js';
import { newcomer } from './tutorial.js';
import { applyLang, bindSettings, setTxt, updateSpHud } from './ui-settings.js';

const chosen = () => JETS[settings.selectedJet];
/** The name without its number: "Raptor". */
export function jetNick(jet) {
  const name = jetText(jet, 'name');
  return (name.startsWith(jet.code) && name.slice(jet.code.length).trim()) || name;
}
export function buildHangar() {
  g('jetStrip').addEventListener('click', e => { const b = e.target.closest('[data-jet]'); if (b) chooseJet(+b.dataset.jet); });
  g('launch').addEventListener('click', mainAction);
  g('jetName').addEventListener('click', openJetFile);
  g('jetFileClose').addEventListener('click', () => { audio.ui('back'); closeJetFile(); });
  g('jetMeta').addEventListener('click', onPaintClick);
  for (const on of ['mouseover', 'focusin']) g('jetMeta').addEventListener(on, onPaintHover);
  g('manualClose').addEventListener('click', () => closeManual());
  g('manualAbort').addEventListener('click', abortMission);
  g('manNav').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) showManualTab(b.dataset.tab); });
  g('redeploy').addEventListener('click', redeployRun);
  g('goHangar').addEventListener('click', () => { audio.ui('back'); returnToHangar(); });
  g('metaNav').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) showMetaTab(b.dataset.tab); });
  g('metaGrid').addEventListener('click', onMetaGridClick);
  bindBar();
  bindTechControls();
  bindQuick();
  bindCampaign();
  bindSquadron();
  bindSettings();
  applyLang();
  refreshBar();
}

function chooseJet(i) { if (i !== settings.selectedJet) { selectJet(i); audio.ui('jet'); } }
export function cycleJet(dir) { chooseJet((settings.selectedJet + dir + JETS.length) % JETS.length); }
/* The yellow button flies the jet, or first buys what stands in the way. */
export function mainAction() {
  const jet = chosen(), paint = unownedPaint();
  if (!jetUnlocked(jet.id)) return pay(buyJet(jet.id));
  if (paint) return pay(buySkin(jet.id, paint) && (setSkin(jet.id, paint), true));
  openCampaign();
  audio.ui('open');
}
function pay(bought) {
  if (!bought) { audio.ui('deny'); showBanner(t('meta.needSp')); return; }
  updateSpHud();
  selectJet(settings.selectedJet);
  audio.ui('buy');
}

const rate = (key, v) => '<div class="rate"><span>' + t('stat.' + key) + '</span><i style="--v:' + v * 10 + '%"></i></div>';
export function renderJetCard(i) {
  const j = JETS[i], rank = vetRank(meta?.veterancy?.[j.id] || 0);
  const code = g('jetCode');
  code.textContent = j.code;
  code.style.setProperty('--w', String(markWidth(j.code)));
  setTxt('jetName', jetNick(j));
  g('jetRole').innerHTML = jetText(j, 'role') + ', ' + genText(j.gen) + (rank ? '<span id="jetVet">, ' + t('vet.rank' + rank) + '</span>' : '');
  setTxt('jetAbility', j.ability ? jetText(j, 'ability') : t('card.noSpecialAbility'));
  setTxt('jetAbilityDesc', jetText(j, j.ability ? 'abilityDesc' : 'desc'));
  g('jetRate').innerHTML = rate('SPD', j.speed) + rate('AGI', j.agility) + rate('ACC', j.accel) + rate('ARM', j.armor) + rate('STL', j.stealth) + rate('FPW', j.firepower);
  g('jetStrip').innerHTML = JETS.map((jet, k) => '<button data-jet="' + k + '" class="' + (k === i ? 'on' : '') + (jetUnlocked(jet.id) ? '' : ' locked') + '" aria-label="' + jetText(jet, 'name') + '">' +
    silhouette(jet.shape) + jet.code + '</button>').join('');
  if (innerWidth < innerHeight) g('jetStrip').children[i].scrollIntoView({ block: 'nearest', inline: 'center' });
  renderPaints(i);
  if (g('jetFile').classList.contains('show')) renderJetFile();
}
let measure;
/** Width of a word in the marking letters, for a letter height of 1. */
export function markWidth(word) {
  measure ||= document.createElement('canvas').getContext('2d');
  measure.font = '900 100px Marking';
  return Math.max(1.2, measure.measureText(word).width / 100);
}

/* ---- all about one jet ---- */
function openJetFile() { renderJetFile(); g('jetFile').classList.add('show'); audio.ui('open'); }
export function closeJetFile() { g('jetFile').classList.remove('show'); }
function renderJetFile() {
  const j = chosen(), kills = meta?.veterancy?.[j.id] || 0;
  const part = (head, text) => text ? '<h3>' + head + '</h3><p>' + text + '</p>' : '';
  const spec = (key, field) => '<dt>' + t('card.' + key) + '</dt><dd>' + jetText(j, field) + '</dd>';
  g('jetFileText').innerHTML = '<h2 class="mark">' + jetNick(j) + '</h2><p>' + jetText(j, 'desc') + '</p>' +
    part(j.ability ? jetText(j, 'ability') : t('card.noSpecialAbility'), j.ability && jetText(j, 'abilityDesc')) +
    part(t('card.passive'), j.passive && jetText(j, 'passive')) +
    '<div id="special2Row"></div>' +
    '<dl>' + spec('topSpeed', 'topSpeed') + spec('ceiling', 'ceiling') + spec('cannon', 'cannon') + '<dt>' + t('vet.label') + '</dt><dd>' + tf('vet.kills', { n: kills }) + '</dd></dl>' +
    part(t('card.realBrief'), jetText(j, 'context'));
  renderSpecial2Picker(settings.selectedJet);
}
function setSpecial2(id) {
  settings.special2Id = id || null;
  saveSettings();
  renderJetFile();
  audio.ui('equip');
}
function renderSpecial2Picker(i) {
  const wrap = g('special2Row'); if (!wrap) return;
  const head = '<h3>' + t('card.special2') + '</h3>';
  if (!slot2Unlocked()) {
    if (settings.special2Id) { settings.special2Id = null; saveSettings(); }
    wrap.innerHTML = head + '<p>' + t('card.slot2Locked') + '</p>' +
                     '<button id="slot2Unlock" class="plain">' + tf('card.slot2Unlock', { n: SLOT2_COST }) + '</button>';
    const ub = g('slot2Unlock');
    if (ub) ub.addEventListener('click', () => {
      if (buySlot2()) { updateSpHud(); renderJetFile(); audio.ui('buy'); }
      else { ub.textContent = t('card.slot2NoSP'); audio.ui('deny'); }
    });
    return;
  }
  const pool = equippableSpecials(unlockedJetIds(), JETS, JETS[i].id);
  if (!pool.length) {
    wrap.innerHTML = head + '<p>' + t('card.special2NoneAvail') + '</p>';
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
  let html = head + '<select id="special2Sel">' + opts + '</select>';
  const other = curId ? JETS.find(j => j.id === curId) : null;
  html += '<p>' + (other ? jetText(other, 'abilityDesc') : t('card.special2Hint')) + '</p>';
  wrap.innerHTML = html;
  const sel = g('special2Sel');
  if (sel) sel.addEventListener('change', e => setSpecial2(e.target.value));
}

/* ---- the button ---- */
export function refreshLaunchSub() {
  const jet = chosen(), paint = unownedPaint(), b = g('launch');
  b.textContent = !jetUnlocked(jet.id) ? tf('meta.buyJet', { c: jetCost(jet.id) }) : paint ? tf('meta.buyPaint', { c: skinCost(jet.id, paint) }) : tf('hangar.selectJet', { n: jet.code });
}
/** The paint that is being looked at but not owned. */
function unownedPaint() { return hangarPreview.skin && !skinOwned(chosen().id, hangarPreview.skin) ? hangarPreview.skin : null; }
/** Why the chosen jet cannot fly as it stands there, or ''. */
export function launchBlocked() { return !jetUnlocked(chosen().id) ? tf('meta.jetLocked', { c: jetCost(chosen().id) }) : unownedPaint() ? t('meta.buyNeeded') : ''; }

/* ---- settings and manual ---- */
export function showManualTab(name, action = 'tab') {
  for (const tab of /** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll('#manual .mtab'))) tab.classList.toggle('show', tab.dataset.tab === name);
  for (const b of g('manNav').querySelectorAll('button')) b.classList.toggle('on', b.dataset.tab === name);
  if (action) audio.ui(action);
}
/* Over the menus or over a flight that waits for it. */
export function openSettings(tab = 'display') {
  document.documentElement.classList.toggle('in-flight', game.state === 'playing');
  g('manual').classList.add('show');
  showManualTab(tab, '');
  game.paused = true;
  g('touchControls').classList.remove('show');
  syncBar();
}
export function openManual() { openSettings(); audio.ui('open'); }
export function closeManual(quiet = false) {
  if (isShown('manual') && !quiet) audio.ui('back');
  g('manual').classList.remove('show');
  game.paused = false;
  clock.getDelta();
  syncBar();
  if (isTouchEnabled && game.state === 'playing') g('touchControls').classList.add('show');
}
export function toggleManual() { if (isShown('manual')) closeManual(); else openManual(); }
export function abortMission() { closeManual(); if (game.state !== 'hangar') returnToHangar(); }

/* ---- the jet on the stage: a canvas of its own, see-through, before the painted number ---- */
/* The paint that is looked at, owned or not. It stays in the menus: a flight uses jetPaint, which knows owned paint only. */
function previewPaint(jet) { return hangarPreview.skin ? resolveSkin(jet, hangarPreview.skin) : jetPaint(jet); }
export let previewRenderer = null, previewScene = null, previewCamera = null, previewCanvas = null;
let previewKey = null, previewHemi = null;
export const PREVIEW_PITCH_MAX = Math.PI / 3;
const PREVIEW_YAW0 = 0.62;
/* From where the jet is seen: over the shoulder on the hangar stage, closer on the squadron screen, smaller in a debrief. */
const PREVIEW_VIEWS = { jetStage: [62, 0, 0], squadStage: [50, 4.6, -1.4], lvlcJet: [74, 0, 0], goJet: [74, 0, 0] };
// `skin` is only looked at here, owned or not. Gameplay uses owned paint (jetPaint), so a preview never flies.
export const hangarPreview = {
  skin: null,
  yaw: PREVIEW_YAW0, pitch: 0,
  zoom: 1,
  dragging: false,
  spinResumeAt: 0,            // performance.now() after which it returns to its pose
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

  previewRenderer = new THREE.WebGLRenderer({ canvas: previewCanvas, antialias: true, alpha: true });
  previewRenderer.outputColorSpace = THREE.SRGBColorSpace;
  previewRenderer.toneMapping = THREE.ACESFilmicToneMapping;
  previewRenderer.toneMappingExposure = 1.0;
  previewRenderer.setPixelRatio(Math.min(devicePixelRatio, gfxTier === 'low' ? 1 : 2));

  previewScene = new THREE.Scene();
  previewCamera = new THREE.PerspectiveCamera(22.5, 1, 1, 400);

  // Something for the metals to reflect; sun and sky come from the world behind (backdrop.js).
  const pm = new THREE.PMREMGenerator(previewRenderer);
  previewScene.environment = pm.fromScene(buildStudioEnv(), 0.04).texture;
  pm.dispose();
  previewHemi = new THREE.HemisphereLight(); previewScene.add(previewHemi);
  previewKey = new THREE.DirectionalLight(); previewScene.add(previewKey);

  new ResizeObserver(resizePreview).observe(previewCanvas);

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
function resizePreview() {
  if (!previewRenderer || !previewCanvas) return;
  const w = previewCanvas.clientWidth || 300, h = previewCanvas.clientHeight || 220;
  if (w === 0 || h === 0) return;
  previewRenderer.setSize(w, h, false);
  previewCamera.aspect = w / h; previewCamera.updateProjectionMatrix();
}
/* Puts the stage into the screen that shows it now, in the light of the sky behind it. */
export function presentJet(host = 'jetStage') {
  ensurePreviewRenderer();
  if (previewCanvas.parentNode !== g(host)) g(host).appendChild(previewCanvas);
  const { key, hemi } = skyLight();
  previewKey.color.setHex(key[0]); previewKey.intensity = key[1]; previewKey.position.set(key[2], key[3], key[4]);
  previewHemi.color.setHex(hemi[0]); previewHemi.groundColor.setHex(hemi[1]); previewHemi.intensity = hemi[2];
  if (!previewJet || previewJetIdx !== settings.selectedJet) selectJet(settings.selectedJet);
  resizePreview();
}
export function drawPreview(dt = 0) {
  if (!previewJet || !previewCanvas.parentNode) return;
  const [far, side, up] = PREVIEW_VIEWS[previewCanvas.parentNode.id], now = performance.now();
  // a narrow stage sees the whole wing span too
  const z = far * Math.max(1, 1.35 / previewCamera.aspect) / (hangarPreview.zoom || 1);
  previewCamera.position.set(side, 9 * z / 62, z); previewCamera.lookAt(side, up - 0.8, 0);
  if (!hangarPreview.dragging && now > hangarPreview.spinResumeAt) {
    const k = 1 - Math.exp(-3 * dt);
    hangarPreview.yaw += (PREVIEW_YAW0 - hangarPreview.yaw) * k;
    hangarPreview.pitch -= hangarPreview.pitch * k;
  }
  poseJet(previewJet, now);
  previewRenderer.render(previewScene, previewCamera);
}
function poseJet(jet, now) {
  const calm = prefersReducedMotion() ? 0 : 1;
  jet.rotation.set(0.2 + hangarPreview.pitch, hangarPreview.yaw + Math.sin(now * 0.00031) * 0.05 * calm, 0.4 + Math.sin(now * 0.00047) * 0.035 * calm, 'YXZ');
  jet.position.y = Math.sin(now * 0.0009) * 0.35 * calm;
}
export function selectJet(i) {
  if (i !== previewJetIdx) { hangarPreview.clear(); previewJetIdx = i; }
  settings.selectedJet = i;
  ensurePreviewRenderer();
  dropPreviewJet();
  const paint = previewPaint(JETS[i]);
  previewJet = buildHeroJet(paint.color, paint.accent, SHAPES[JETS[i].shape], { skin: paint, dress: dressForSquadron });
  if (!newcomer) for (const step of [1, JETS.length - 1]) loadJetModel(JETS[(i + step) % JETS.length].shape);   // likely the next one looked at
  previewScene.add(previewJet);
  renderJetCard(i);
  refreshLaunchSub();
  saveSettings();
}
function renderPaints(i) {
  const j = JETS[i], skins = SKINS[j.id] || [], shown = hangarPreview.skin || selectedSkin(j.id);
  g('jetMeta').innerHTML = !jetUnlocked(j.id) || skins.length < 2 ? '' : '<div class="paints">' + skins.map(sk => {
    const owned = skinOwned(j.id, sk.id), hex = ('000000' + ((sk.color ?? j.color) >>> 0).toString(16)).slice(-6);
    return '<button class="jmskin' + (sk.id === shown ? owned ? ' on' : ' preview' : '') + (owned ? '' : ' locked') + '" data-skin="' + sk.id + '" style="--sw:#' + hex + '" aria-label="' + paintName(sk.id) + '"></button>';
  }).join('') + '<span id="jetSkinName" class="quiet">' + paintName(shown) + '</span></div>';
}
const paintName = id => metaText({ id: 'skin.' + id }, 'name');
function onPaintClick(e) {
  const id = e.target.closest('.jmskin')?.dataset.skin; if (!id) return;
  const jet = chosen().id;
  hangarPreview.skin = id;
  if (skinOwned(jet, id)) setSkin(jet, id);   // worn from now on; one that is not owned is only looked at
  selectJet(settings.selectedJet);
  audio.ui('paint');
}
function onPaintHover(e) {
  const id = e.target.closest('.jmskin')?.dataset.skin;
  if (id) setTxt('jetSkinName', paintName(id));
}

let previewDragBound = false;
export function initPreviewDrag() {
  if (previewDragBound) return; previewDragBound = true;
  let lastX = 0, lastY = 0;
  addEventListener('pointerdown', (e) => {
    if (game.state !== 'hangar' || hangarPreview.dragging) return;
    if (!previewCanvas || e.target !== previewCanvas) return;
    hangarPreview.dragging = true; lastX = e.clientX; lastY = e.clientY;
    e.preventDefault();
  });
  addEventListener('pointermove', (e) => {
    if (!hangarPreview.dragging) return;
    const dx = e.clientX - lastX, dy = e.clientY - lastY; lastX = e.clientX; lastY = e.clientY;
    hangarPreview.yaw += dx * 0.01;
    hangarPreview.pitch = clamp(hangarPreview.pitch + dy * 0.01, -PREVIEW_PITCH_MAX, PREVIEW_PITCH_MAX);
    e.preventDefault();
  });
  const endDrag = () => {
    if (!hangarPreview.dragging) return;
    hangarPreview.dragging = false; hangarPreview.spinResumeAt = performance.now() + 3000;
  };
  addEventListener('pointerup', endDrag);
  addEventListener('pointercancel', endDrag);
  addEventListener('resize', resizePreview);
}


/* ---- upgrades that stay ---- */
let metaTab = 'perks';
export function openUpgrades() { metaTab = 'perks'; showScreen('upgrades'); renderMetaScreen(); }
function showMetaTab(name) { metaTab = name; renderMetaScreen(); audio.ui('tab'); }
export function renderMetaScreen() {
  for (const b of g('metaNav').querySelectorAll('button')) b.classList.toggle('on', b.dataset.tab === metaTab);
  g('metaGrid').innerHTML = metaTab === 'ach' ? renderAchGrid() : renderPerkGrid();
}
function renderPerkGrid() {
  return META_PERKS.map(d => {
    const lvl = perkLevel(d.id), cost = perkCost(d.id, lvl);
    const state = perkMaxed(d.id) ? 'maxed' : !perkUnlocked(d.id) ? 'locked' : spBalance() >= cost ? 'afford' : 'poor';
    return '<div class="perk ' + state + '"><h3>' + metaText(d, 'name') + '</h3><p>' + metaText(d, 'desc') + '</p>' +
      '<div class="steps" role="img" aria-label="' + tf('meta.level', { l: lvl, m: d.max }) + '">' + Array.from({ length: d.max }, (_, k) => '<i class="' + (k < lvl ? 'on' : '') + '"></i>').join('') + '</div>' +
      (state === 'maxed' ? '<span class="note">' + t('meta.maxed') + '</span>'
        : state === 'locked' ? '<span class="note">' + tf('meta.requires', { r: metaText(META_BY_ID[d.req], 'name') }) + '</span>'
        : '<button class="plain" data-perk="' + d.id + '">' + tf('meta.buyLvl', { c: cost }) + '</button>') + '</div>';
  }).join('');
}
function renderAchGrid() {
  return ACHIEVEMENTS.map(a => {
    const row = { id: 'ach.' + a.id };
    return '<div class="perk ach' + (achEarned(a.id) ? ' earned' : ' locked') + '"><h3>' + metaText(row, 'name') + '</h3><p>' + metaText(row, 'desc') + '</p><span class="note">' + tf('meta.reward', { n: a.sp }) + '</span></div>';
  }).join('');
}
function onMetaGridClick(e) {
  const id = e.target.closest('[data-perk]')?.dataset.perk; if (!id) return;
  if (buyPerk(id)) { updateSpHud(); renderMetaScreen(); audio.ui('buy'); }
  else { audio.ui('deny'); showBanner(t('meta.needSp')); }
}
