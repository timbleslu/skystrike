/* SKYSTRIKE — ui-range.js: the training range on the screen: launch, sight, clock, labels and result. The passes and the score are in range.js. */
import { store } from './storage.js';
import { clamp, RANGE_PASS_SECONDS, RANGE_PASSES, RANGE_SECONDS, rangeScore, rangeStage } from './core.js';
import { settings } from './prefs.js';
import { game, player, run } from './state.js';
import { HUD, HUDFONT, rgba } from './theme.js';
import { sound } from './cues.js';
import { jetText, t } from './i18n.js';
import { H, h2d, W } from './engine.js';
import { fmtClock } from './missions.js';
import { hudScaleAt } from './hud.js';
import { el, g } from './ui-hud.js';
import { tutorial } from './tutorial.js';
import { launchBlocked } from './ui-hangar.js';
import { showDebrief, startGame } from './ui-flow.js';
import { setTxt } from './ui-settings.js';
import { rangeRun } from './range.js';

export function startRange() {
  if (game.state !== 'hangar' || launchBlocked()) return;
  g('modeChoice').classList.remove('show');
  settings.opMode = false;
  startGame(settings.selectedJet, 'range');
}
/* The flight has begun. */
export function showRange() {
  tutorial.active = false;
  el.tut?.classList.remove('show');
  setTxt('lblRd', t('range.targets'));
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
