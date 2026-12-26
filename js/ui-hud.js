/* SKYSTRIKE — ui-hud.js: the HTML part of the flight display: bars, warnings, banners, radio lines, camera, and the values hud.js draws. */
import * as THREE from '../vendor/three.module.min.js';
import { store } from './storage.js';
import {
  altDisplay, AWACS_COOLDOWNS, AWACS_USES_MAX, CAMSHAKE_K, clamp, fogDeckMul, HEAT, instrumentState, lerp, pad2, precipFor, RANGE_PASSES, rangeScore,
  speedDisplay, terrainH
} from './core.js';
import { vary } from './random.js';
import { JETS } from './roster.js';
import { settings } from './prefs.js';
import { enemies, game, player, run, weather, wingmen } from './state.js';
import { fwdOf, q1, t1, t2, t3, ZERO } from './vec.js';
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
import { down, isTouchEnabled, mouseRight } from './controls.js';
import { rangeRun } from './range.js';
import { firstAliveWingman } from './wingmen.js';
import { updateReadouts } from './readouts.js';

const pp1 = new THREE.Vector3(), pp2 = new THREE.Vector3(), pp3 = new THREE.Vector3();
const _hudIp = new THREE.Vector3();   // hudViewState's gun lead point (read by drawHUD later the same frame)
const _hudGun = { target: null, interceptPoint: null }, _hudView = { k: 1, gun: null, kt: 0, altFt: 0, inst: null };   // reused per frame
const CAM_NAMES = ['CHASE', 'CLOSE', 'COCKPIT'];
const lookingAt = new THREE.Vector3();
let flownBy = null, lookedBack = false;                // whose flight `lookingAt` belongs to; was the last picture a look back?
export function updateCamera(dt) {
  const p = player.group, fwd = fwdOf(p, t1);
  const trackCam = mouseRight && player.lockedTarget && player.lockedTarget.alive;
  const lookBack = down('KeyV') && !trackCam;
  const snap = lookBack || lookedBack;               // don't sweep through the jet
  lookedBack = lookBack;

  if (game.camMode === 2) {
    p.visible = false;
    const local = t2.set(0, 1.3, -3.8).applyQuaternion(p.quaternion).add(p.position);
    camera.position.copy(local);
    if (lookBack) {
      camera.lookAt(t3.copy(p.position).addScaledVector(fwd, -60));
    } else if (trackCam) {
      camera.lookAt(player.lockedTarget.group.position);
    } else {
      q1.copy(p.quaternion);
      camera.quaternion.slerp(q1, 1 - Math.exp(-24 * dt));
    }
  } else {
    p.visible = true;
    const off = game.camMode === 0 ? t2.set(0, 7.5, 27) : t2.set(0, 4.6, 15);
    if (lookBack) { off.z = -off.z * 0.82; off.y *= 0.8; }
    const desired = off.applyQuaternion(p.quaternion).add(p.position);
    const gh = terrainH(desired.x, desired.z) + 8; if (desired.y < gh) desired.y = gh;
    let look;
    if (trackCam) look = t3.copy(player.lockedTarget.group.position);
    else if (lookBack) look = t3.copy(p.position).addScaledVector(fwd, -90);
    else look = t3.copy(p.position).addScaledVector(fwd, 90);
    if (snap || flownBy !== player) lookingAt.copy(look);
    else lookingAt.lerp(look, 1 - Math.exp(-13 * dt));
    if (snap) camera.position.copy(desired);
    else camera.position.lerp(desired, 1 - Math.exp(-9 * dt));
    flownBy = player;
    camera.lookAt(lookingAt);
  }
  const { recoil, shake } = feedback, jolt = recoil * 3 + shake * CAMSHAKE_K;
  if (jolt > 0) {
    camera.position.x += vary(-1, 1) * jolt;
    camera.position.y += vary(-1, 1) * jolt;
    camera.position.z += vary(-1, 1) * recoil * 2;
  }
  camera.updateMatrixWorld();   // Camera.updateMatrixWorld also refreshes matrixWorldInverse
}
export function cycleCamera() { game.camMode = (game.camMode + 1) % 3; audio.ui('tab'); showBanner(tf('banner.cam', { name: t('cam.' + CAM_NAMES[game.camMode]) })); }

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
// Cancels any prior count-up on the same element (stored on el._cuRaf) so re-opens don't stack tweens.
export function countUp(el, target, ms, fmt) {
  if (!el) return;
  if (el._cuRaf) cancelAnimationFrame(el._cuRaf);
  const t0 = performance.now();
  const step = now => {
    const p = Math.min(1, (now - t0) / ms);
    const eased = 1 - (1 - p) * (1 - p);
    el.textContent = fmt(target * eased);
    if (p < 1) el._cuRaf = requestAnimationFrame(step); else { el.textContent = fmt(target); el._cuRaf = 0; }
  };
  el._cuRaf = requestAnimationFrame(step);
}

export function weatherLabel() {
  const night = timeOfDay === 2, wt = weather.type;
  if (wt === 'clear' && !night) return '';
  const pk = precipFor(wt, arenaBiome);
  let s = wt === 'storm' && pk !== 'rain' ? t(pk === 'sand' ? 'weather.sandstorm' : 'weather.blizzard') : wt !== 'clear' ? t('weather.' + wt) : '';
  // fog deck: tell the pilot whether they are hidden inside it or have climbed out above it
  if (wt === 'fog' && player && player.group) s += ' · ' + t(fogDeckMul('fog', player.group.position.y) < 0.5 ? 'weather.aboveDeck' : 'weather.inDeck');
  if (night) s = s ? (s + ' · ' + t('weather.night')) : t('weather.night');
  return s;
}

/* ---------------- per-frame HUD view-model ----------------
   ONE presentation model, assembled at the top of each HUD frame (main.js animate) and handed to
   BOTH adapters — the canvas renderer (drawHUD, via a param) and the DOM renderer (updateDom, via a
   param). It owns the numbers that used to be recomputed on drift-prone paths (canvas / DOM readout /
   per-skin CSS gauges) PLUS the two helpers the canvas adapter used to reach SIDEWAYS into this file
   for (hudK / pickGunTarget). Compute once, read everywhere → the surfaces cannot diverge.
     k          — canvas-HUD scale (hudK's value; 0.6–1.6)
     gun        — gun-lead solution { target, interceptPoint } or null (null ⇒ draw no pipper)
     kt / altFt — displayed airspeed (kt) + altitude (ft): the shared flight numbers
     inst       — instrumentState(kt, altFt, throttle): gauge fracs + pre-clamped needle angles (core.js) */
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
  v.inst = instrumentState(v.kt, v.altFt, player.throttle);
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
    hudRoot: g('hud'), hp: g('hpfill'), thr: g('thrfill'), shd: g('shfill'), spd: g('spd'), alt: g('alt'),
    score: g('score'), wave: g('wave'), combo: g('combo'), tp: g('tp'),
    flares: g('flares'), missiles: g('missiles'), bullets: g('bullets'), special: g('special'), special2: g('special2'),
    hpbar: g('hpbar'), banner: g('banner'), sidebar: g('wingSidebar'),
    wPull: g('w_pull'), wMissile: g('w_missile'), wHighG: g('w_highg'), wStealth: g('w_stealth'), wLock: g('w_lock'), wDrone: g('w_drone'),
    vignette: g('vignette'), dmg: g('dmg'), flash: g('flash'),
    bossbar: g('bossbar'), bossfill: g('bossfill'),
    abIndicator: g('abIndicator'), heatBar: g('heatBar'), heatLbl: g('lblHeat'),
    lblWave: g('lblWave'), tbSpc: g('tb-spc'), tbSpc2: g('tb-spc2'), touch: g('touchControls'), pilotTag: g('pilotTag'),
    bossLabel: document.querySelector('#bossbar .bosslabel'),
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
  putText(g('calloutHead'), t('objective.new') + (total > 1 ? '   ' + phase + '/' + total : ''));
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
  // F3 wingman-wheel: active flight-ORDER badge — a persistent child 0 (wingman rows follow at 1..n), patched
  // in place and excluded from the count-driven row rebuild below. Order read from player.wingOrder (|| FREE).
  let badge = el.sidebar.firstElementChild;
  if (!badge || badge.className !== 'wing-order') {
    badge = document.createElement('div'); badge.className = 'wing-order';
    el.sidebar.insertBefore(badge, el.sidebar.firstChild);
  }
  const ord = player.wingOrder || 'FREE';
  putText(badge, '◆ ' + t('wing.order.' + ord.toLowerCase()));
  putStyle(badge, 'color', ord === 'ENGAGE' ? '#ff6a4d' : ord === 'COVER' ? '#ffd24d' : ord === 'REGROUP' ? '#6cc8ff' : '#7dffcf');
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
    if (w.cca) sub = (w.jetName || '?') + ' · ' + t('hud.exp') + ' ' + Math.max(0, Math.ceil(w.expire || 0)) + t('hud.sec');
    else if (!w.alive) sub = t('hud.rtb') + ' ' + Math.max(0, Math.ceil(w.rtb)) + t('hud.sec');
    else sub = (w.jetName || '?') + (w.flares != null ? ' · ★' + w.flares : '');
    putText(row.children[0], w.name);
    putText(row.children[1], sub);
    putStyle(row.children[2].children[0], 'width', hp.toFixed(1) + '%');
  }
}
function updateAwacsHud() {
  const box = g('awacsHud'); if (!box) return;
  const show = game.state === 'playing' && !game.paused && !rangeRun;
  putStyle(box, 'display', show ? 'flex' : 'none');
  if (!show) return;
  for (const [key, id] of AWACS_CHIPS) {
    const rem = Math.max(0, (AWACS_USES_MAX[key] || 0) - (awacsUses[key] || 0));
    const c = g('awacsUses' + id); if (c) putText(c, '×' + rem);
    const cd = AWACS_COOLDOWNS[key] || 0, last = awacsLast[key] || 0;
    const left = last > 0 ? Math.max(0, cd - (run.time - last)) : 0;
    const k = g('awacsCost' + id); if (k) putText(k, left > 0 ? Math.ceil(left) + 's' : cd + 's');
  }
}
const AWACS_CHIPS = [['strike', 'Strike'], ['resupply', 'Resupply'], ['jam', 'Jam']];
/** @param {SpecialSlot} st */
function specialChipText(st) {
  if (!st.id) return t('hud.noSpecial');
  return jetText(JETS.find(j => j.id === st.id), 'ability') + ' \u25B8 ' + (st.cd <= 0 ? t('hud.ready') : Math.ceil(st.cd) + t('hud.sec'));
}
const beepIn = { ground: 0, incoming: 0, locking: 0 };   // seconds until a warning may sound again
/* A warning repeats for as long as its cause lasts. */
function beep(name, on, every, dt, ...how) {
  beepIn[name] -= dt;
  if (on && beepIn[name] <= 0) { audio[name](...how); beepIn[name] = every; }
}
export function updateDom(dt, hudView) {
  putStyle(el.hp, 'width', clamp(player.hp / player.maxHp * 100, 0, 100).toFixed(1) + '%');
  putStyle(el.shd, 'width', clamp(player.shield / player.maxShield * 100, 0, 100).toFixed(1) + '%');
  putStyle(el.thr, 'width', clamp(player.throttle * 100, 0, 100).toFixed(1) + '%');
  putStyle(el.abIndicator, 'display', player.afterburning ? 'inline-block' : 'none');
  const kt = hudView.kt, altFt = hudView.altFt;
  const sd = speedDisplay(kt, settings.unitSystem), ad = altDisplay(altFt, settings.unitSystem);
  putText(el.spd, sd.value);
  putText(el.alt, ad.value);
  // INSTRUMENT SEAM: publish normalized flight state so per-skin CSS gauges (analog needles,
  // blueprint dials, flat arcs) render the same numbers the bl-panel readouts show. CSS derives
  // sweep angles from the *-frac via calc(); altimeter hands need real periodic angles, so we
  // hand those over precomputed. Set on the #hud root so it cascades to every instrument widget.
  if (el.hudRoot) {
    const m = hudView.inst;
    const r = el.hudRoot;
    putVar(r, '--spd-frac', m.spdFrac.toFixed(3));
    putVar(r, '--alt-frac', m.altFrac.toFixed(3));
    putVar(r, '--spd-deg', m.spdDeg.toFixed(1) + 'deg');
    putVar(r, '--thr-deg', m.thrDeg.toFixed(1) + 'deg');
    putVar(r, '--alt-deg', m.altDeg.toFixed(1) + 'deg');
    putVar(r, '--alt-deg-k', m.altDegK.toFixed(1) + 'deg');
  }
  const score = rangeRun ? rangeScore(run.kills, rangeRun.sweeps) : player.score;
  putText(el.score, score.toLocaleString());
  if (el.tp) { putText(el.tp, rangeRun ? run.kills : Math.floor(player.tp).toLocaleString()); putStyle(el.tp, 'color', !rangeRun && player.tp >= 120 ? '#ffe14d' : ''); }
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
  if (player.noCannon) { putText(el.bullets, '\u2014'); putStyle(el.bullets, 'color', '#6cf2c8'); }
  else { putText(el.bullets, player.bullets); putStyle(el.bullets, 'color', player.bullets <= 80 ? '#ff8c2b' : ''); }
  putStyle(el.missiles, 'color', player.missiles <= 0 ? '#ff394b' : '');
  if (el.heatBar) {
    if (player.noCannon) putStyle(el.heatBar, 'display', 'none');
    else {
      const heat = clamp(player.gunHeat || 0, 0, 1), locked = !!player.gunLocked;
      putStyle(el.heatBar, 'display', '');
      putVar(el.heatBar, '--heat', heat.toFixed(3));
      putVar(el.heatBar, '--rearm', '' + HEAT.rearm);
      el.heatBar.classList.toggle('warm', heat > 0.55 && heat <= 0.82);
      el.heatBar.classList.toggle('hot', heat > 0.82);
      el.heatBar.classList.toggle('locked', locked);
      const lbl = t(locked ? 'hud.overheat' : 'hud.gunHeat');
      if (el.heatLbl && el.heatLbl.textContent !== lbl) el.heatLbl.textContent = lbl;
    }
  }
  const s1 = player.special, ready = !!s1.id && s1.cd <= 0;
  putText(el.special, specialChipText(s1));
  el.special.classList.toggle('ready', ready);
  if (el.tbSpc) el.tbSpc.classList.toggle('ready', ready);
  if (el.special2) {
    const s2 = player.special2;
    const equipped = !!s2.id;
    putStyle(el.special2, 'display', equipped ? '' : 'none');
    if (equipped) {
      putText(el.special2, specialChipText(s2));
      el.special2.classList.toggle('ready', s2.cd <= 0);
    }
    const tb2 = el.tbSpc2;
    if (tb2) { putStyle(tb2, 'display', (equipped && isTouchEnabled) ? '' : 'none'); tb2.classList.toggle('ready', equipped && s2.cd <= 0); }
  }
  updateWingmanSidebar();
  if (el.touch) {
    el.touch.classList.toggle('no-wing', !firstAliveWingman());
  }
  tog(el.wStealth, player.stealth);
  tog(el.wHighG, player.highG);
  tog(el.wPull, player.gpws); beep('ground', player.gpws, 0.5, dt);
  tog(el.wMissile, player.incoming); beep('incoming', player.incoming, 0.55, dt);
  beep('locking', player.acquiring, lerp(0.34, 0.07, player.lockProgress), dt, player.lockProgress);
  tog(el.wDrone, enemies.some(e => e.alive && e.kind.id === 'drone'));
  const lockedNow = !!(player.lockedTarget && player.lockedTarget.alive && player.lockProgress >= 1);
  const acquiringNow = !lockedNow && player.lockTarget && player.lockTarget.alive && player.lockProgress > 0.02;
  tog(el.wLock, lockedNow || acquiringNow);
  if (lockedNow) { putText(el.wLock, t('hud.targetLocked')); putStyle(el.wLock, 'color', '#ff394b'); }
  else if (acquiringNow) { putText(el.wLock, t('hud.acquiring') + ' ' + Math.round(player.lockProgress * 100) + '%'); putStyle(el.wLock, 'color', '#ffe14d'); }
  el.hpbar.classList.toggle('low', lowHull());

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
  if (el.pilotTag) putStyle(el.pilotTag, 'display', (game.state === 'playing' && !game.paused && meta) ? 'flex' : 'none');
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
  putText(g('miOp'), t(op.nameKey));
  putText(g('miNum'), tf('campaign.sectorN', { n: pad2(idx + 1) }) + '  ·  ' + t('campaign.type.' + lvl.type));
  putText(g('miName'), t(lvl.nameKey));
  putText(g('miCond'), [t(op.theaterKey), ...condLabel(lvl)].join('  ·  '));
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
