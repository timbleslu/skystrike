/* SKYSTRIKE — ui-hud.js: the HTML part of the flight display: bars, warnings, banners, radio lines, camera, and the values hud.js draws. */
import * as THREE from '../vendor/three.module.min.js';
import { store } from './storage.js';
import {
  altDisplay, AWACS_COOLDOWNS, AWACS_USES_MAX, clamp, fogDeckMul, HEAT, lerp, precipFor, RANGE_PASSES, rangeScore, speedDisplay
} from './core.js';
import { JETS } from './roster.js';
import { settings } from './prefs.js';
import { enemies, game, player, run, weather, wingmen } from './state.js';
import { t1, ZERO } from './vec.js';
import { prefersReducedMotion } from './theme.js';
import { feedback } from './feedback.js';
import { jetText, t, tf } from './i18n.js';
import { audio } from './audio.js';
import { musicSting } from './music.js';
import { arenaBiome, camera, H, timeOfDay, W } from './engine.js';
import { meta } from './meta.js';
import { missionSeq } from './missions.js';
import { awacsLast, awacsUses, interceptPoint, lowHull, pickGunTarget } from './combat.js';
import { BOSS_LEVELS } from './opmap.js';
import { condLabel } from './ui-campaign.js';
import { isTouchEnabled } from './controls.js';
import { rangeRun } from './range.js';
import { firstAliveWingman } from './wingmen.js';
import { fresh, updateReadouts } from './readouts.js';
import { outline } from './silhouettes.js';

const pp1 = new THREE.Vector3(), pp2 = new THREE.Vector3(), pp3 = new THREE.Vector3();
const _hudIp = new THREE.Vector3();   // hudViewState's gun lead point (read by drawHUD later the same frame)
const _hudGun = { target: null, interceptPoint: null }, _hudView = { k: 1, gun: null, kt: 0, altFt: 0 };   // reused per frame
// `out` (optional) is filled and returned instead of a fresh {x,y,behind} — hot per-frame loops pass one.
export function projectPoint(pos, out) {
  pp1.copy(pos).project(camera);
  pp2.copy(pos).sub(camera.position);
  pp3.set(0, 0, -1).applyQuaternion(camera.quaternion);
  const o = out || {};
  o.x = (pp1.x * 0.5 + 0.5) * W; o.y = (-pp1.y * 0.5 + 0.5) * H; o.behind = pp2.dot(pp3) < 0;
  return o;
}

// Canvas-HUD size multiplier driven by the global hudScale setting (Settings → UI size).
// World-projected x/y positions stay EXACT; only sizes (radii, fonts, line offsets) get ×k.
function hudK() { return clamp(settings.hudScale, 0.6, 1.6); }
export function weatherLabel() {
  const night = timeOfDay === 2, wt = weather.type;
  if (wt === 'clear' && !night) return '';
  const pk = precipFor(wt, arenaBiome);
  let s = wt === 'storm' && pk !== 'rain' ? t(pk === 'sand' ? 'weather.sandstorm' : 'weather.blizzard') : wt !== 'clear' ? t('weather.' + wt) : '';
  // fog deck: tell the pilot whether they are hidden inside it or have climbed out above it
  if (wt === 'fog' && player && player.group) s += ', ' + t(fogDeckMul('fog', player.group.position.y) < 0.5 ? 'weather.aboveDeck' : 'weather.inDeck');
  if (night) s = s ? (s + ', ' + t('weather.night')) : t('weather.night');
  return s;
}

/* What one picture of the flight display needs to know, for the canvas (hud.js) and the page (updateDom) alike:
     k          — size of what is drawn on the canvas
     gun        — where to aim: { target, interceptPoint }, or null
     kt / altFt — speed and height in knots and feet */
export function hudViewState() {
  let gun = null;
  if (settings.gunLead && !player.noCannon) {
    const e = pickGunTarget();
    if (e) {
      const S = 1400 * (player.bulletSpeedMul || 1);
      const relV = t1.copy(e.vel || ZERO).addScaledVector(player.vel, -0.9);
      const ip = interceptPoint(player.group.position, e.group.position, relV, S, _hudIp) || _hudIp.copy(e.group.position);
      gun = _hudGun; gun.target = e; gun.interceptPoint = ip;   // ip is module scratch, detached from the live mesh position
    }
  }
  const v = _hudView;
  v.k = hudK(); v.gun = gun;
  v.kt = Math.round(player.speed * 2.3);
  v.altFt = Math.round(Math.max(0, player.group.position.y) * 3.28);
  return v;
}

/** The elements of the flight display, by short name. */
export let el = /** @type {ReturnType<typeof findElements>} */ ({});
export function cacheEl() { el = findElements(); }
/** @returns {PageElement | null} */
export function g(id) { return /** @type {PageElement} */ (document.getElementById(id)); }
export function isShown(id) { const e = g(id); return !!e && e.classList.contains('show'); }
function findElements() {
  return {
    spd: g('spd'), alt: g('alt'), thr: g('thr'), abIndicator: g('abIndicator'), hull: g('hull'), hp: g('hp'),
    score: g('score'), wave: g('wave'), lblWave: g('lblWave'), combo: g('combo'), tp: g('tp'),
    flares: g('flares'), missiles: g('missiles'), bullets: g('bullets'), special: g('special'), special2: g('special2'), heatBar: g('heatBar'), heatLbl: g('lblHeat'),
    banner: g('banner'), sidebar: g('wingSidebar'),
    wPull: g('w_pull'), wMissile: g('w_missile'), wHighG: g('w_highg'), wStealth: g('w_stealth'), wLock: g('w_lock'), wDrone: g('w_drone'),
    vignette: g('vignette'), dmg: g('dmg'), flash: g('flash'),
    bossbar: g('bossbar'), bossfill: g('bossfill'), bossLabel: document.querySelector('#bossbar .bosslabel'),
    tbSpc: g('tb-spc'), tbSpc2: g('tb-spc2'), touch: g('touchControls'),
  };
}
function tog(e, on) { e.classList.toggle('show', !!on); }
// Change-guarded DOM writes for the per-frame HUD: most values repeat frame to frame, and an unguarded
// textContent/style write still invalidates style/layout. The last written value is cached on the node.
export function putText(e, v) { v = '' + v; if (e._t !== v) { e._t = v; e.textContent = v; } }
export function putStyle(e, p, v) { const k = '_s_' + p; if (e[k] !== v) { e[k] = v; e.style[p] = v; } }
function putVar(e, p, v) { const k = '_v' + p; if (e[k] !== v) { e[k] = v; e.style.setProperty(p, v); } }

let bannerT = 0, calloutT = 0;   // seconds until they fade
let comboShown = 0;
// restart a CSS animation: drop the class, force a reflow, re-add it
export function replayClass(e, cls) { e.classList.remove(cls); void e.offsetWidth; e.classList.add(cls); }
let toastTimer = 0;
/** A message in large letters over the flight. While a menu covers the flight it stands in a box at the top of the screen instead. */
export function showBanner(text) {
  if (game.state === 'playing' && !game.paused && !game.choosingUpgrade) {
    el.banner.textContent = text;
    putVar(el.banner, '--len', letters(text));   // a phone writes long ones smaller
    replayClass(el.banner, 'show');
    bannerT = 2;
    return;
  }
  const toast = g('toast');
  toast.textContent = text;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 3000);
}
/** A new objective in large letters. */
export function showObjective(text, phase, total) {
  putText(g('calloutHead'), t('objective.new') + (total > 1 ? ' ' + phase + '/' + total : ''));
  putText(g('calloutText'), text);
  g('callout').classList.add('show'); calloutT = 3;
}
export function hideObjective() { g('callout').classList.remove('show'); calloutT = 0; }
let _loadingHideT = null;
export function showLoading() {
  const ls = g('loadingScreen'); if (!ls) return;
  if (_loadingHideT) { clearTimeout(_loadingHideT); _loadingHideT = null; }
  ls.classList.remove('fading'); ls.classList.add('show');
}
export function hideLoading() {
  const ls = g('loadingScreen'); if (!ls) return;
  if (_loadingHideT) clearTimeout(_loadingHideT);
  _loadingHideT = setTimeout(() => {
    ls.classList.add('fading');
    _loadingHideT = setTimeout(() => { ls.classList.remove('show', 'fading'); _loadingHideT = null; }, 420);
  }, 450);
}
/** What this kind of mission asks for, the first time the player flies one. It stays until a tap or a key. */
export function showMissionCard(verb) {
  const seen = 'skystrike_seenMissionType_' + verb;
  if (store.get(seen)) return;
  store.set(seen, '1');
  g('missionCardTitle').textContent = t('mission.name.' + verb);
  g('missionCardDesc').textContent = t('mission.desc.' + verb);
  g('missionCardHint').textContent = t('card.tapContinue');
  g('missionCard').classList.add('show');
  for (const type of ['pointerdown', 'keydown']) window.addEventListener(type, dismissMissionCard, true);
}
export function dismissMissionCard() {
  g('missionCard').classList.remove('show');
  for (const type of ['pointerdown', 'keydown']) window.removeEventListener(type, dismissMissionCard, true);
}

function updateWingmanSidebar() {
  if (!el.sidebar) return;
  if (!wingmen.length) { el.sidebar.classList.remove('visible'); return; }
  el.sidebar.classList.add('visible');
  // the first child is the order they fly under, then comes a row for each
  let badge = el.sidebar.firstElementChild;
  if (!badge || !badge.classList.contains('order')) {
    badge = document.createElement('div'); badge.className = 'order';
    el.sidebar.insertBefore(badge, el.sidebar.firstChild);
  }
  const ord = player.wingOrder || 'FREE';
  putText(badge, t('wing.order.' + ord.toLowerCase()));
  badge.classList.toggle('now', fresh('order', ord));
  // Rebuild wingman rows only when the count changes; otherwise just patch text/style. (Badge is child 0.)
  if (el.sidebar.children.length - 1 !== wingmen.length) {
    while (el.sidebar.children.length > 1) el.sidebar.removeChild(el.sidebar.lastChild);
    for (let i = 0; i < wingmen.length; i++) {
      const row = document.createElement('div');
      row.innerHTML = '<div class="wn"></div><div class="ws"></div><div class="whb"><div class="whf"></div></div>';
      el.sidebar.appendChild(row);
    }
  }
  for (let i = 0; i < wingmen.length; i++) {
    const w = wingmen[i], row = el.sidebar.children[i + 1];
    const cls = 'wing-row' + (w.cca ? ' cca' : '') + (!w.alive ? ' down' : '');
    if (row.className !== cls) row.className = cls;
    const hp = w.alive ? clamp(w.hp / w.maxHp * 100, 0, 100) : 0;
    let sub;
    if (w.cca) sub = t('hud.exp') + ' ' + Math.max(0, Math.ceil(w.expire || 0)) + t('hud.sec');
    else if (!w.alive) sub = t('hud.rtb') + ' ' + Math.max(0, Math.ceil(w.rtb)) + t('hud.sec');
    else sub = '';
    putText(row.children[0], w.name);
    putText(row.children[1], sub);
    putStyle(row.children[2].children[0], 'width', hp.toFixed(1) + '%');
  }
}
const AWACS_CHIPS = [['strike', 'Strike'], ['resupply', 'Resupply'], ['jam', 'Jam']];
/* Support calls: how many are left of each, and the seconds until the next one. */
function updateAwacsHud() {
  putStyle(g('awacsHud'), 'display', rangeRun ? 'none' : '');
  let waiting = false;
  for (const [key, id] of AWACS_CHIPS) {
    const last = awacsLast[key] || 0, left = last > 0 ? Math.max(0, (AWACS_COOLDOWNS[key] || 0) - (run.time - last)) : 0;
    putText(g('awacsUses' + id), '×' + Math.max(0, (AWACS_USES_MAX[key] || 0) - (awacsUses[key] || 0)));
    putText(g('awacsCost' + id), left > 0 ? Math.ceil(left) + t('hud.sec') : '');
    g('awacs' + id).classList.toggle('now', left > 0);
    waiting ||= left > 0;
  }
  g('awacsHud').classList.toggle('now', waiting);
}
/** @param {SpecialSlot} st */
function showSpecial(row, st) {
  const ready = !!st.id && st.cd <= 0;
  putText(row.children[0], st.id ? jetText(JETS.find(j => j.id === st.id), 'ability') : t('hud.noSpecial'));
  putText(row.children[1], !st.id ? '' : ready ? t('hud.ready') : Math.ceil(st.cd) + t('hud.sec'));
  row.classList.toggle('ready', ready);
  return ready;
}
/* The hull is the jet itself, which empties from the nose down; its shield is a line around it. */
let hullShape = '';
function showHull() {
  const { shape } = player.jet, left = clamp(player.hp / player.maxHp * 100, 0, 100);
  if (shape !== hullShape) { hullShape = shape; for (const path of el.hull.querySelectorAll('path')) path.setAttribute('d', outline(shape)); }
  putVar(el.hull, '--hp', left.toFixed(1) + '%');
  putVar(el.hull, '--shield', clamp(player.shield / player.maxShield * 100, 0, 100).toFixed(1));
  putText(el.hp, Math.ceil(left));
  el.hull.classList.toggle('low', lowHull());
}
const beepIn = { ground: 0, incoming: 0, locking: 0 };   // seconds until a warning may sound again
/* A warning repeats for as long as its cause lasts. */
function beep(name, on, every, dt, ...how) {
  beepIn[name] -= dt;
  if (on && beepIn[name] <= 0) { audio[name](...how); beepIn[name] = every; }
}
export function updateDom(dt, hudView) {
  showHull();
  putText(el.thr, Math.round(clamp(player.throttle, 0, 1) * 100) + '%');
  putStyle(el.abIndicator, 'display', player.afterburning ? '' : 'none');
  putText(el.spd, speedDisplay(hudView.kt, settings.unitSystem).value);
  putText(el.alt, altDisplay(hudView.altFt, settings.unitSystem).value);
  const score = rangeRun ? rangeScore(run.kills, rangeRun.sweeps) : player.score;
  putText(el.score, score.toLocaleString());
  putText(el.tp, rangeRun ? run.kills : Math.floor(player.tp).toLocaleString());
  if (rangeRun) { putText(el.wave, rangeRun.pass + '/' + RANGE_PASSES); putText(el.lblWave, t('range.pass')); }
  else if (game.campaignMode && missionSeq) { putText(el.wave, (missionSeq.idx + 1) + '/' + missionSeq.phases.length); putText(el.lblWave, t('hud.phase')); }
  else if (run.mode === 'bossRush') { putText(el.wave, Math.min(run.boss + 1, BOSS_LEVELS.length) + '/' + BOSS_LEVELS.length); putText(el.lblWave, t('bossrush.boss')); }
  else { putText(el.wave, game.wave); putText(el.lblWave, t('hud.wave')); }
  const comboTxt = player.combo > 1 ? 'x' + player.combo : '';
  if (comboTxt !== el.combo.textContent) {
    el.combo.textContent = comboTxt;
    if (player.combo > 1 && player.combo > comboShown) replayClass(el.combo, 'pop');
    comboShown = player.combo;
  }
  putText(el.flares, player.flares);
  putText(el.missiles, player.missiles);
  putText(el.bullets, player.noCannon ? '\u2014' : player.bullets);
  el.bullets.parentElement.classList.toggle('low', !player.noCannon && player.bullets <= 80);
  el.missiles.parentElement.classList.toggle('none', player.missiles <= 0);
  const heat = clamp(player.gunHeat || 0, 0, 1), jammed = !!player.gunLocked;
  putStyle(el.heatBar, 'display', player.noCannon ? 'none' : '');
  putVar(el.heatBar, '--heat', heat.toFixed(3));
  putVar(el.heatBar, '--rearm', '' + HEAT.rearm);
  el.heatBar.classList.toggle('now', heat > 0.35 || jammed);
  el.heatBar.classList.toggle('hot', heat > 0.82);
  el.heatBar.classList.toggle('locked', jammed);
  putText(el.heatLbl, t(jammed ? 'hud.overheat' : 'hud.gunHeat'));

  el.tbSpc.classList.toggle('ready', showSpecial(el.special, player.special));
  const second = !!player.special2.id;
  putStyle(el.special2, 'display', second ? '' : 'none');
  putStyle(el.tbSpc2, 'display', second && isTouchEnabled ? '' : 'none');
  el.tbSpc2.classList.toggle('ready', showSpecial(el.special2, player.special2) && second);
  updateWingmanSidebar();
  el.touch.classList.toggle('no-wing', !firstAliveWingman());
  tog(el.wStealth, player.stealth);
  tog(el.wHighG, player.highG);
  tog(el.wPull, player.gpws); beep('ground', player.gpws, 0.5, dt);
  tog(el.wMissile, player.incoming); beep('incoming', player.incoming, 0.55, dt);
  beep('locking', player.acquiring, lerp(0.34, 0.07, player.lockProgress), dt, player.lockProgress);
  tog(el.wDrone, enemies.some(e => e.alive && e.kind.id === 'drone'));
  const lockedNow = !!(player.lockedTarget && player.lockedTarget.alive && player.lockProgress >= 1);
  const acquiringNow = !lockedNow && player.lockTarget && player.lockTarget.alive && player.lockProgress > 0.02;
  tog(el.wLock, lockedNow || acquiringNow);
  if (lockedNow) { putText(el.wLock, t('hud.targetLocked')); putStyle(el.wLock, 'color', 'rgb(var(--danger-rgb))'); }
  else if (acquiringNow) { putText(el.wLock, t('hud.acquiring') + ' ' + Math.round(player.lockProgress * 100) + '%'); putStyle(el.wLock, 'color', ''); }

  const boss = enemies.find(e => e.alive && e.kind.boss);
  if (boss) {
    el.bossbar.classList.add('show'); putStyle(el.bossfill, 'width', clamp(boss.hp / boss.maxHp * 100, 0, 100).toFixed(1) + '%');
    if (el.bossLabel) putText(el.bossLabel, boss.kind.label(boss));
  }
  else el.bossbar.classList.remove('show');

  updateReadouts();
  if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) el.banner.classList.remove('show'); }
  if (calloutT > 0 && !(isTouchEnabled && bannerT > 0) && (calloutT -= dt) <= 0) hideObjective();   // on a phone it waits for the banner's place
  tickComms(dt);
  if (missionIntroT > 0) { missionIntroT -= dt; if (missionIntroT <= 0) { const f = missionIntroAfter; hideMissionIntro(); if (f) f(); } }

  const gforce = clamp((Math.abs(player.pitchRate) + Math.abs(player.rollRate) * 0.4) / (player.stats.turnRate * 2.1), 0, 1);
  let vig = gforce * 0.7; if (player.highG) vig = Math.max(vig, 0.92);
  if (player.slow > 0) vig = Math.max(vig, 0.55);
  putStyle(el.vignette, 'opacity', vig.toFixed(2));
  putStyle(el.dmg, 'opacity', clamp(feedback.damage / 0.5, 0, 1).toFixed(2));
  putStyle(el.flash, 'opacity', (feedback.flash * 0.5).toFixed(2));
  updateAwacsHud();
}

const COMMS_TONE = { ovl: 'info', wing: 'ok', ally: 'ok', hq: 'primary', enemy: 'danger', boss: 'boss' };
let commsQ = [], commsCur = null, commsGap = 0;
function commsSpeaker(who) {
  if (who === 'wing') { for (let i = 0; i < wingmen.length; i++) if (wingmen[i].alive && !wingmen[i].cca && wingmen[i].name) return wingmen[i].name; }
  return who === 'boss' && enemies.find(e => e.alive && e.kind.boss)?.callsign || t('comms.who.' + who);
}
function radio(who, text, opts) {
  if (!text) return;
  opts = opts || {};
  const low = !!opts.low;
  if (low && commsQ.length >= 2) return;                    // don't let event chatter pile up behind story beats
  if (commsQ.length >= 5) commsQ.shift();
  commsQ.push({ who, name: commsSpeaker(who), pages: isTouchEnabled ? radioPages(text) : [text] });
}
/* How wide a text is. Chinese and Korean letters are twice as wide as others. */
export const letters = text => [...text].reduce((n, c) => n + (c > '\u2e7f' ? 2 : 1), 0);
/* A phone has room for two rows of a radio line. A longer one comes in two parts, cut near its middle, best between two sentences. */
export function radioPages(text) {
  const all = letters(text);
  if (all <= 60) return [text];
  let cut = 0, worst = Infinity;
  for (const { 0: word, index } of text.matchAll(/[^\s，。！？]+[\s，。！？”]+/g)) {
    const end = index + word.length, off = Math.abs(letters(text.slice(0, end)) - all / 2) - (/[.!?。！？]”?\s*$/.test(word) ? 12 : 0);
    if (off < worst && end < text.length) { worst = off; cut = end; }
  }
  return cut ? [text.slice(0, cut).trim(), ...radioPages(text.slice(cut))] : [text];
}
export function radioKey(who, key, vars) {
  const cs = (meta && meta.callsign) || t('comms.defaultCs');
  const s = tf(key, Object.assign({ cs }, vars));
  if (!s || s === key) return;                               // missing string → stay silent rather than print a key
  radio(who, s, { low: key.indexOf('comms.gen.') === 0 });
}
export function clearComms() {
  commsQ.length = 0; commsCur = null; commsGap = 0;
  const c = g('comms'); if (c) c.classList.remove('show');
}
function tickComms(dt) {
  const box = g('comms'); if (!box) return;
  if (!commsCur) {
    if (commsGap > 0) { commsGap -= dt; return; }
    if (!commsQ.length) return;
    commsCur = commsQ.shift(); commsCur.t = 0; commsCur.page = 0;
    box.dataset.tone = COMMS_TONE[commsCur.who] || 'info';
    putText(g('commsWho'), commsCur.name);
    putText(g('commsText'), '');
    box.classList.add('show');
    audio.radio();
  }
  commsCur.t += dt;
  const { pages, page, t: shown } = commsCur, text = pages[page];
  putText(g('commsText'), prefersReducedMotion() ? text : text.slice(0, Math.floor(shown * 60)));
  if (shown < (pages.length > 1 ? 1.2 + text.length * 0.05 : Math.min(7, 2.2 + text.length * 0.042))) return;
  if (page < pages.length - 1) { commsCur.page++; commsCur.t = 0; return; }
  commsCur = null; commsGap = 0.35;
  if (!commsQ.length) box.classList.remove('show');
}

let missionIntroT = 0, missionIntroAfter = null;
// run fn once the title card clears (now if none is up) — keeps the first objective callout off the card
export function afterMissionIntro(fn) { if (missionIntroT > 0) missionIntroAfter = fn; else fn(); }
/** @param {Operation} op @param {Level} lvl */
export function showMissionIntro(op, idx, lvl) {
  const box = g('missionIntro'); if (!box || !op || !lvl) return;
  putText(g('miName'), t(lvl.nameKey)); putVar(g('miName'), '--len', letters(t(lvl.nameKey)));
  putText(g('miOp'), t(op.nameKey) + ', ' + tf('campaign.sectorN', { n: idx + 1 }));
  putText(g('miCond'), [t(op.theaterKey), ...condLabel(lvl)].join(', '));
  replayClass(box, 'show');
  missionIntroT = 3.8; missionIntroAfter = null;
}
export function hideMissionIntro() { const box = g('missionIntro'); if (box) box.classList.remove('show'); missionIntroT = 0; missionIntroAfter = null; }

export function showOutroStamp(win, reasonKey) {
  const box = g('outroStamp'); if (!box) return;
  el.banner.classList.remove('show');   // it stands in the same place
  box.classList.toggle('win', !!win); box.classList.toggle('fail', !win);
  putText(g('outroTitle'), t(win ? 'campaign.accomplished' : 'campaign.failed'));
  putText(g('outroReason'), reasonKey ? t(reasonKey) : '');
  replayClass(box, 'show');
  audio.stamp(!!win);
  musicSting(win);
}
export function hideOutroStamp() { const box = g('outroStamp'); if (box) box.classList.remove('show'); }
