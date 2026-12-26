/* SKYSTRIKE — range.js: the training range. It uses the live flight model, weapons and hits; targets, score and clock are its own. */
import { store } from './storage.js';
import { clamp, RANGE_PASS_SECONDS, RANGE_PASSES, RANGE_SECONDS, rangeScore, rangeStage, terrainH } from './core.js';
import { settings } from './prefs.js';
import { enemies, game, player, run } from './state.js';
import { fwdOf, UPV } from './vec.js';
import { HUD, HUDFONT, rgba } from './theme.js';
import { cue, sound } from './cues.js';
import { jetText, t } from './i18n.js';
import { H, h2d, W } from './engine.js';
import { removeEnemy } from './enemies/common.js';
import { droneKind } from './enemies/drone.js';
import { createEnemy } from './enemies/index.js';
import { fmtClock } from './missions.js';
import { hudScaleAt } from './hud.js';
import { el, g } from './ui-hud.js';
import { tutorial } from './tutorial.js';
import { launchBlocked } from './ui-hangar.js';
import { showDebrief, startGame } from './ui-flow.js';
import { setTxt } from './ui-settings.js';

export function startRange() {
  if (game.state !== 'hangar' || launchBlocked()) return;
  g('modeChoice').classList.remove('show');
  settings.opMode = false;
  startGame(settings.selectedJet, 'range');
}

/** The training flight, or null in every other mode. @type {{ pass: number, elapsed: number, hits: number, sweeps: number } | null} */
export let rangeRun = null;
/* startGame calls this once the jet is in the air. */
export function beginRange() {
  rangeRun = { pass: 0, elapsed: 0, hits: 0, sweeps: 0 };
  game.betweenWaves = false;
  player.group.position.y = 2000;
  tutorial.active = false;
  el.tut?.classList.remove('show');
  setTxt('lblRd', t('range.targets'));
  startRangePass();
}

function startRangePass() {
  // Remove expired contacts without crediting a kill or letting old locks follow a new target.
  enemies.forEach(removeEnemy);
  enemies.length = 0;
  const r = rangeRun;
  r.hits = 0;
  r.pass++;
  const forward = fwdOf(player.group).setY(0);
  if (forward.lengthSq() < 0.001) forward.set(0, 0, -1);
  forward.normalize();
  const right = forward.clone().cross(UPV);
  const origin = player.group.position.clone().addScaledVector(forward, 1100);
  origin.y = clamp(origin.y, 900, 4900);
  for (const lane of [0, -1, 1]) {
    const base = origin.clone().addScaledVector(right, lane * 185);
    base.y += lane * 40;
    createEnemy('rangeTarget', base, { base, lane, right, forward });
  }
  player.bullets = player.maxBullets;
  player.missiles = player.maxMissiles;
  if (r.pass % 4 === 1) cue.banner('range.stage' + rangeStage(r.pass));
}

/* The target is a drone that follows a drawn path and pays no usual reward. */
/** @returns {KindSpec} */
export function rangeTargetKind() {
  return {
    ...droneKind(), hp: () => 1, speed: 0, turnRate: 0, bracket: 'arcs',
    size: 2, trail: undefined, draw(e, model, dt) { model.rotation.y += dt * 2; },
    setup(e, path) {
      e.path = path;
      moveRangeTarget(e, 0);
    },
    update: moveRangeTarget,
    scoreKill: scoreRangeTarget,
  };
}
/** @param {Enemy} e */
function moveRangeTarget(e, dt) {
  const { base, lane, right, forward } = e.path;
  const stage = rangeStage(rangeRun.pass);
  const age = rangeRun.elapsed - (rangeRun.pass - 1) * RANGE_PASS_SECONDS;
  const pos = e.group.position;
  const phase = age * (stage === 3 ? 1.65 : 1) + lane;
  const sway = stage === 1 ? 0 : 110 * Math.sin(phase);
  const rise = stage === 3 ? 75 * Math.sin(phase * 1.4) : 0;
  e.vel.copy(pos);
  pos.copy(base).addScaledVector(forward, 150 * age).addScaledVector(right, sway);
  pos.y = Math.max(pos.y + rise, terrainH(pos.x, pos.z) + 180);
  if (dt > 0) e.vel.subVectors(pos, e.vel).divideScalar(dt);
  else e.vel.copy(forward).multiplyScalar(150);
}

/** @param {Enemy} e */
function scoreRangeTarget(e) {
  const r = rangeRun;
  r.hits++;
  run.kills++;
  if (r.hits === 3) { r.sweeps++; sound.power(); }
  player.score = rangeScore(run.kills, r.sweeps);
  removeEnemy(e);
}

// Advance only with active simulation time, including the final frame's impacts.
export function tickRange(dt) {
  const r = rangeRun;
  r.elapsed += dt;
  if (r.elapsed + 1e-8 >= RANGE_SECONDS) {
    finishRange();
    return;
  }
  if (r.elapsed + 1e-8 >= r.pass * RANGE_PASS_SECONDS) startRangePass();
}

export function finishRange() {
  const r = rangeRun;
  const key = 'skystrike_range_' + player.jet.id;
  const best = Number(store.get(key)) || 0;
  const score = rangeScore(run.kills, r.sweeps);
  if (score > best) store.set(key, String(score));
  el.banner.classList.remove('show');
  sound.stopEngine();
  h2d.clearRect(0, 0, W, H);
  g('gameover').querySelector('.gowrap').classList.add('range-result');
  setTxt('go_pilot', jetText(player.jet, 'name'));
  setTxt('go_score', score.toLocaleString());
  setTxt('go_best', Math.max(score, best).toLocaleString());
  setTxt('goLblWave', t('range.sweeps'));
  setTxt('go_wave', r.sweeps + '/' + RANGE_PASSES);
  setTxt('goLblKills', t('range.targets'));
  setTxt('go_kills', run.kills + '/' + RANGE_PASSES * 3);
  setTxt('goLblAcc', t('range.accuracy'));
  showDebrief(t(score > best ? 'range.record' : 'range.complete'), true, true, RANGE_SECONDS);
}

export function leaveRange() {
  rangeRun = null;
  g('gameover').querySelector('.gowrap').classList.remove('range-result', 'win');
  setTxt('goLblWave', t('go.wave'));
  setTxt('goLblKills', t('go.kills'));
  setTxt('goLblAcc', t('go.accuracy'));
  setTxt('lblRd', t('hud.rd'));
}

export function drawRangeHud(ctx, cx, k) {
  const r = rangeRun, left = RANGE_SECONDS - r.elapsed;
  const width = Math.min(260 * k, W * 0.36);
  ctx.save();
  ctx.translate(cx, H < 450 ? 55 : 63);
  ctx.fillStyle = 'rgba(4,12,18,.82)';
  ctx.fillRect(-width / 2, -17, width, 36);
  ctx.font = 'bold ' + Math.min(14, width / 15) + 'px ' + HUDFONT;
  ctx.textAlign = 'center';
  ctx.fillStyle = rgba(left <= 10 ? HUD.warn : HUD.ink, 1);
  const label = r.hits === 3 ? t('range.bonus') : t('range.stage' + rangeStage(r.pass));
  ctx.fillText(label + '   ' + fmtClock(left), 0, -4, width - 10);
  const progress = clamp(r.pass - r.elapsed / RANGE_PASS_SECONDS, 0, 1);
  ctx.fillStyle = rgba(r.hits === 3 ? HUD.ok : HUD.primary, 1);
  ctx.fillRect(-width / 2, 16, width * progress, 3);
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = rgba(i < r.hits ? HUD.ok : HUD.ink, i < r.hits ? 1 : 0.32);
    ctx.fillRect((i - 1) * 21 - 8, 7, 16, 4);
  }
  ctx.restore();
}

// Open arcs keep the target and the gun lead cue visible through the sight.
export function drawRangeSight(ctx, p, dist, k, locked) {
  hudScaleAt(ctx, p.x, p.y, k);
  const radius = clamp(16000 / Math.max(1, dist), 10, 23);
  ctx.lineWidth = 2;
  ctx.strokeStyle = rgba(locked ? HUD.ok : HUD.reward, 0.95);
  for (let i = 0; i < 4; i++) {
    const angle = i * Math.PI / 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, radius, angle + 0.19, angle + Math.PI / 2 - 0.19);
    ctx.stroke();
  }
  ctx.restore();
}
