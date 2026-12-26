/* SKYSTRIKE — flight-input layer (touch stick + mouse + motion tilt + haptics).
   THE SEAM: every device ends in `pilot` (state.js), written by readPilot() before each step. The rules read nothing else.
   Pure shaping helpers + AGGRESSION live in core.js. */
import { AGGRESSION, clamp, emaSmooth, mapFlightInput, motionAxis, rollCooldownGate, rollDetect } from './core.js';
import { settings } from './prefs.js';
import { game, pilot, player } from './state.js';
import { awacsAction, cycleLock, deployFlares, fireMissile } from './combat.js';
import { useSpecial } from './specials.js';
import { cycleCamera, g } from './ui-hud.js';
import { deployFromTech } from './ui-tech.js';
import { cycleJet, toggleManual } from './ui-hangar.js';
import { atTitle } from './tutorial.js';
import { startGame } from './ui-flow.js';
import { showMotionStatus } from './ui-settings.js';
import { issueWingOrder, wingCommand } from './wingmen.js';

const keys = {};              // KeyboardEvent.code → held
export const down = code => +!!keys[code];   // 1 or 0, so opposite keys subtract
export let mouseRight = false;
let mouseFiring = false;
export let isTouchEnabled = false;   // true from the first touch
/** Stick under the thumb. */
let joyActive = false, joyTouchId = null, joyBaseCenter = { x: 0, y: 0 };
const touchInput = { x: 0, y: 0 };
export const touchBtns = { gun: false, msl: false, flr: false, spc: false, thr: false, brk: false };
const mouseInput = { x: 0, y: 0, active: false };   // pointer offset from centre, -1..1
const motionInput = { beta: 0, gamma: 0, ready: false, attached: false };
const motionOffset = { beta: 0, gamma: 0 };         // attitude held as level (recenter)
const GAME_CODES = new Set(['KeyW','KeyS','KeyA','KeyD','KeyQ','KeyE','KeyG','KeyX','KeyF','KeyR','KeyB','KeyC','KeyV','KeyT','KeyY','Digit1','Digit2','Digit3','Space','ShiftLeft','ShiftRight','ControlLeft','ControlRight']);

const BARREL_ROLL_THRESHOLD = 0.35;                 // s: longest gap that still counts as a double-tap
let lastRollKey = -999, lastRollFlick = -999;
/** Asks for a barrel roll when `last` was recent enough. Returns the time to remember. */
function rollTap(last) {
  const now = performance.now() / 1000;
  if (rollDetect(now, last, BARREL_ROLL_THRESHOLD) && rollCooldownGate(game.barrelRollCooldown)) pilot.barrelRoll = true;
  return now;
}

let motionPrevState = '';
const MOTION_EMA_ALPHA = 0.2;     // lower = smoother
const MOTION_NODATA_MS = 1500;    // no deviceorientation event within this window => 'no-data'
let motionSmoothed = false;       // false => next event seeds the EMA (no startup lag spike)
let motionSm = { beta: 0, gamma: 0 };
let motionWatchdog = 0;
function armMotionWatchdog() {
  clearTimeout(motionWatchdog);
  motionWatchdog = setTimeout(() => showMotionStatus('no-data'), MOTION_NODATA_MS);
}
/* The player went back to the touch stick. */
export function stopMotion() {
  clearTimeout(motionWatchdog);
  showMotionStatus('off');
}
/* Fills `pilot` from the keys, the mouse, the touch controls and the tilt sensor. */
export function readPilot() {
  // (Re)bind motion and recapture neutral when play begins — not at the attitude Motion was toggled on in the menu.
  if (game.state === 'playing' && motionPrevState !== 'playing' && settings.mobileControl === 'motion') {
    attachMotionListener();
    if (motionInput.ready) recenterMotion();
  }
  motionPrevState = game.state;
  const tilting = settings.mobileControl === 'motion' && motionInput.ready, { stick } = pilot;
  const a = AGGRESSION[settings.motionAggression] || AGGRESSION.balanced;
  stick.pitch = stick.roll = 0;
  if (atTitle) { pilot.pointing = true; stick.roll = 0.3; return; }   // the jet circles behind the title by itself
  if (tilting) {
    const rawPitch = motionAxis(motionInput.beta, motionOffset.beta, a.maxAngle);
    const rawRoll = motionAxis(motionInput.gamma, motionOffset.gamma, a.maxAngle);
    stick.pitch = mapFlightInput(rawPitch, a, !settings.invertY) * a.pitchClamp;  // default push-up=climb -> invert raw beta
    stick.roll = mapFlightInput(rawRoll, a, false);
  } else {
    // Directional stick (touch joystick, else mouse offset from centre): the jet flies TOWARD it. Invert flips the
    // WHOLE stick (pitch AND roll) — deliberately unlike the keyboard invert below, which flips pitch only.
    const from = (isTouchEnabled && joyActive) ? touchInput
               : (settings.mouseFlight && mouseInput.active && game.state === 'playing') ? mouseInput : null;
    if (from) {
      const s = settings.invertY ? -1 : 1;
      stick.pitch = mapFlightInput(s * from.y, a, false) * a.pitchClamp;
      stick.roll = mapFlightInput(s * from.x, a, false);
    }
  }
  stick.pitch = clamp(stick.pitch, -1, 1);
  stick.roll = clamp(stick.roll, -1, 1);
  pilot.pointing = tilting || settings.mouseFlight || (isTouchEnabled && settings.mobileControl !== 'motion');
  pilot.pitch = (down('KeyS') - down('KeyW')) * (settings.invertY ? -1 : 1);
  pilot.roll = down('KeyQ') - down('KeyE');
  pilot.yaw = down('KeyA') - down('KeyD');
  pilot.accelerate = !!(down('ShiftLeft') || down('ShiftRight') || touchBtns.thr);
  pilot.brake = !!(down('ControlLeft') || down('ControlRight') || touchBtns.brk);
  pilot.fire = !!(down('Space') || touchBtns.gun || mouseFiring);
  paintThrSlider();
}

// Touch THR slider writes player.throttle directly (player.js doesn't ramp throttle on touch).
let thrTouchId = null;
let _thrPainted = -1;   // skips the per-frame layout read when nothing changed
function paintThrSlider() {
  if (!isTouchEnabled) return;
  const frac = clamp(player ? player.throttle : 0, 0, 1);
  if (frac === _thrPainted) return;
  const sl = g('tb-thr'); if (!sl) return;
  const fill = g('tb-thr-fill'), thumb = g('tb-thr-thumb');
  const travel = Math.max(0, sl.clientHeight - (thumb ? thumb.offsetHeight : 0));   // read layout before any write
  if (fill) fill.style.height = (frac * 100) + '%';
  if (thumb) thumb.style.bottom = (frac * travel) + 'px';
  if (travel > 0) _thrPainted = frac;   // hidden track (0 height) → repaint once it's laid out
}
function bindThrSlider() {
  const sl = g('tb-thr'); if (!sl) return;
  const setFromTouch = (touch) => {
    const r = sl.getBoundingClientRect();
    if (player) player.throttle = clamp(1 - (touch.clientY - r.top) / r.height, 0, 1);   // top of track = full throttle
    paintThrSlider();
  };
  sl.addEventListener('touchstart', (e) => {
    if (game.state !== 'playing' || game.paused) return;
    e.preventDefault(); e.stopPropagation();
    thrTouchId = e.changedTouches[0].identifier;
    setFromTouch(e.changedTouches[0]);
  }, { passive: false });
  sl.addEventListener('touchmove', (e) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === thrTouchId) { e.preventDefault(); e.stopPropagation(); setFromTouch(e.changedTouches[i]); }
    }
  }, { passive: false });
  const end = (e) => { for (let i = 0; i < e.changedTouches.length; i++) if (e.changedTouches[i].identifier === thrTouchId) thrTouchId = null; };
  sl.addEventListener('touchend', end, { passive: false });
  sl.addEventListener('touchcancel', end, { passive: false });
}

export function haptic(ms) {
  if (settings.haptics && navigator.vibrate) navigator.vibrate(ms);
}

// In landscape the phone's beta/gamma swap roles (sign depends on which way it's turned).
function readOrientationAngles(e) {
  const beta = e.beta || 0, gamma = e.gamma || 0;
  const o = (screen.orientation && typeof screen.orientation.angle === 'number')
    ? screen.orientation.angle
    : (typeof window.orientation === 'number' ? window.orientation : 0);
  if (o === 90) return { beta: -gamma, gamma: beta };
  if (o === -90 || o === 270) return { beta: gamma, gamma: -beta };
  return { beta: beta, gamma: gamma };
}
function onDeviceOrientation(e) {
  const a = readOrientationAngles(e);
  if (!motionSmoothed) { motionSm.beta = a.beta; motionSm.gamma = a.gamma; motionSmoothed = true; }
  else {
    motionSm.beta = emaSmooth(motionSm.beta, a.beta, MOTION_EMA_ALPHA);
    motionSm.gamma = emaSmooth(motionSm.gamma, a.gamma, MOTION_EMA_ALPHA);
  }
  motionInput.beta = motionSm.beta;
  motionInput.gamma = motionSm.gamma;
  clearTimeout(motionWatchdog);
  if (!motionInput.ready) { recenterMotion(); motionInput.ready = true; showMotionStatus('live'); }
}
export function recenterMotion() {
  motionOffset.beta = motionInput.beta;
  motionOffset.gamma = motionInput.gamma;
  motionSm.beta = motionInput.beta;   // snap the EMA so there's no post-recenter drift
  motionSm.gamma = motionInput.gamma;
  motionSmoothed = true;
}
// On (re)enable: drop stale smoothing, force the next event through the first-event path (recenter + 'live'),
// and arm the watchdog so a silent sensor surfaces as 'no-data'. The listener itself binds once.
function attachMotionListener() {
  motionSmoothed = false;
  motionInput.ready = false;
  armMotionWatchdog();
  if (motionInput.attached) return;
  window.addEventListener('deviceorientation', onDeviceOrientation, true);
  motionInput.attached = true;
}
// iOS asks for permission, and only inside a tap. Resolves to false when tilt cannot be used.
export async function requestMotionPermission() {
  const sensor = /** @type {any} */ (window).DeviceOrientationEvent;
  if (!sensor) { showMotionStatus('unsupported'); return false; }
  if (sensor.requestPermission) {
    showMotionStatus('requesting');
    if (await sensor.requestPermission().catch(() => 'denied') !== 'granted') { showMotionStatus('denied'); return false; }
  }
  attachMotionListener();
  return true;
}

export function initTouchControls() {
  if (isTouchEnabled) return;
  isTouchEnabled = true;
  document.documentElement.classList.add('is-touch');

  const joyBase = g('joyBase'), joyStick = g('joyStick');
  const maxD = 50;   // px the thumb moves for full deflection

  // Floating joystick: a touch on its half of the screen brings the base under the thumb. Released, it goes home.
  function joyStart(e) {
    if (game.state !== 'playing' || game.paused || atTitle) return;
    // keep the joystick zone below the top HUD bar so the pause button stays tappable
    const pb = g('btnPause');
    const pbr = pb && pb.getBoundingClientRect();
    const topGuard = (pbr && pbr.bottom > 0) ? pbr.bottom + 12 : 100;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const tch = e.changedTouches[i];
      if ((tch.clientX < innerWidth / 2) === (settings.buttonLayout !== 'left') && tch.clientY > topGuard && !joyActive) {
        joyActive = true;
        joyTouchId = tch.identifier;
        joyBaseCenter = { x: tch.clientX, y: tch.clientY };
        const area = joyBase.parentElement.getBoundingClientRect(), radius = joyBase.offsetWidth / 2;
        joyBase.style.cssText = `left:${tch.clientX - area.left - radius}px;top:${tch.clientY - area.top - radius}px;right:auto;bottom:auto`;
        e.preventDefault();
        return;
      }
    }
  }
  function joyMove(e) {
    if (!joyActive) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const tch = e.changedTouches[i];
      if (tch.identifier !== joyTouchId) continue;
      const dx = tch.clientX - joyBaseCenter.x;
      const dy = tch.clientY - joyBaseCenter.y;
      const dist = Math.hypot(dx, dy);
      let nx = dx, ny = dy;
      if (dist > maxD) { nx = (dx / dist) * maxD; ny = (dy / dist) * maxD; }
      if (joyStick) joyStick.style.transform = `translate(${nx}px, ${ny}px)`;
      touchInput.x = clamp(nx / maxD, -1, 1);
      touchInput.y = clamp(ny / maxD, -1, 1);
      e.preventDefault();
      return;
    }
  }
  function joyEnd(e) {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === joyTouchId) {
        // barrel roll: two releases with strong lateral deflection within the double-tap threshold
        if (game.state === 'playing' && !game.paused && Math.abs(touchInput.x) > 0.6) lastRollFlick = rollTap(lastRollFlick);
        joyActive = false; joyTouchId = null; touchInput.x = 0; touchInput.y = 0;
        if (joyStick) joyStick.style.transform = `translate(0px, 0px)`;
        joyBase.style.cssText = '';
        return;
      }
    }
  }
  window.addEventListener('touchstart', joyStart, { passive: false });
  window.addEventListener('touchmove', joyMove, { passive: false });
  window.addEventListener('touchend', joyEnd, { passive: false });
  window.addEventListener('touchcancel', joyEnd, { passive: false });

  // tap actions only fire while flying, unpaused
  function bindBtn(id, key, clickAction) {
    const el = g(id);
    if (!el) return;
    el.addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); touchBtns[key] = true; if (clickAction && game.state === 'playing' && !game.paused) clickAction(); }, { passive: false });
    el.addEventListener('touchend', (e) => { e.preventDefault(); e.stopPropagation(); touchBtns[key] = false; }, { passive: false });
  }
  bindBtn('tb-gun', 'gun');
  bindThrSlider();
  bindBtn('tb-msl', 'msl', () => fireMissile());
  bindBtn('tb-flr', 'flr', () => deployFlares());
  bindBtn('tb-spc', 'spc', () => useSpecial());
  bindBtn('tb-spc2', 'spc2', () => useSpecial(2));
  bindBtn('tb-lck', 'lck', () => cycleLock());
  bindBtn('tb-cam', 'cam', () => cycleCamera());
  bindBtn('tb-aws', 'aws', () => awacsAction('strike'));
  bindBtn('tb-ars', 'ars', () => awacsAction('resupply'));
  bindBtn('tb-ajm', 'ajm', () => awacsAction('jam'));
  bindBtn('tb-weng', 'weng', () => issueWingOrder('ENGAGE'));
  bindBtn('tb-wcov', 'wcov', () => issueWingOrder('COVER'));
  bindBtn('tb-wrgp', 'wrgp', () => issueWingOrder('REGROUP'));

  applyButtonStyle();
}

// --ctrl-scale maps hudScale linearly: Small(0.8)→0.75, Normal(1.0)→0.89, Large(1.15)→1.0, XL(1.3)→1.1
export function applyButtonStyle() {
  const tc = g('touchControls');
  if (!tc) return;
  tc.style.setProperty('--btn-opacity', String(settings.buttonOpacity));
  tc.style.setProperty('--ctrl-scale', String(Math.round((settings.hudScale * 0.7 + 0.19) * 100) / 100));
  document.documentElement.dataset.buttons = settings.buttonLayout;
}

/* Keyboard, mouse and the first touch. boot.js calls this once. */
export function initControls() {
  g('btnPause').addEventListener('click', toggleManual);
  addEventListener('keydown', e => {
    // Don't steal game keys while typing in a text field (callsign input, etc.)
    const _tag = document.activeElement && document.activeElement.tagName;
    if (_tag === 'INPUT' || _tag === 'TEXTAREA' || atTitle) return;
    keys[e.code] = true;
    if (GAME_CODES.has(e.code) || (e.ctrlKey && e.code === 'KeyS')) e.preventDefault();
    if (game.choosingUpgrade) {
      if (!e.repeat && (e.code === 'Enter' || e.code === 'Space' || e.code === 'Escape' || e.code === 'KeyR')) { e.preventDefault(); deployFromTech(); }
      return;
    }
    if ((e.code === 'KeyH' || e.code === 'Escape') && !e.repeat) { toggleManual(); return; }
    if (game.state === 'hangar' && !game.paused && !e.repeat) {
      if (e.code === 'ArrowLeft')  { e.preventDefault(); cycleJet(-1); return; }
      if (e.code === 'ArrowRight') { e.preventDefault(); cycleJet(1);  return; }
      if (e.code === 'Enter')      { e.preventDefault(); startGame(settings.selectedJet); return; }
    }
    if (game.state !== 'playing' || e.repeat || game.paused) return;
    if (e.code === 'KeyQ' || e.code === 'KeyE') lastRollKey = rollTap(lastRollKey);
    switch (e.code) {
      case 'KeyG': fireMissile(); break;
      case 'KeyX': deployFlares(); break;
      case 'KeyF': cycleLock(); break;
      case 'KeyR': useSpecial(); break;
      case 'KeyB': useSpecial(2); break;
      case 'KeyC': cycleCamera(); break;
      case 'KeyT': wingCommand('focus'); break;
      case 'KeyY': wingCommand('regroup'); break;
      case 'Digit1': awacsAction('strike'); break;
      case 'Digit2': awacsAction('resupply'); break;
      case 'Digit3': awacsAction('jam'); break;
      case 'Digit4': issueWingOrder('ENGAGE'); break;
      case 'Digit5': issueWingOrder('COVER'); break;
      case 'Digit6': issueWingOrder('REGROUP'); break;
    }
  });
  addEventListener('keyup', e => { keys[e.code] = false; });
  addEventListener('mousedown', e => { if (e.button === 2) mouseRight = true; });
  addEventListener('mouseup', e => { if (e.button === 2) mouseRight = false; });
  addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
  // Desktop mouse-pointer flight (off by default): the pointer offset from centre feeds mouseInput.
  addEventListener('mousemove', (e) => {
    if (!settings.mouseFlight || game.state !== 'playing' || game.paused) return;
    const nx = clamp((e.clientX - innerWidth / 2) / (innerWidth / 2), -1, 1);
    const ny = clamp((e.clientY - innerHeight / 2) / (innerHeight / 2), -1, 1);
    if (Math.hypot(nx, ny) < 0.06) { mouseInput.x = 0; mouseInput.y = 0; mouseInput.active = true; return; }   // dead-zone so the jet can fly straight
    mouseInput.x = nx; mouseInput.y = ny; mouseInput.active = true;
  }, { passive: true });
  // Left-click on the play field fires the gun (independent of mouse flight); UI clicks are ignored.
  addEventListener('mousedown', (e) => {
    if (e.button !== 0 || game.state !== 'playing' || game.paused) return;
    if (e.target && e.target.closest && e.target.closest('button, input, select, a, .segbtn, #manual, #touchControls')) return;
    mouseFiring = true;
  });
  addEventListener('mouseup', (e) => { if (e.button === 0) mouseFiring = false; });
  addEventListener('blur', () => { mouseFiring = false; });
  addEventListener('touchstart', () => {
    initTouchControls();
    if (game.state === 'playing' && !game.paused) g('touchControls').classList.add('show');
  }, { once: true });
}
