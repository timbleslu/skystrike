/* SKYSTRIKE — ui-flow.js: starts and ends a flight: launch, retry, debrief, rewards and the way back to the hangar. */
import { store } from './storage.js';
import { betterTime, dailySeedFor, pad2, weekIdFor, weeklyModifiers, weeklySeedFor, weeklyWavePattern } from './core.js';
import { anySeed, makeRng } from './random.js';
import { JETS } from './roster.js';
import { settings } from './prefs.js';
import { packRuntime } from './content-packs.js';
import { game, player, run, setPlayer, setSortie, wingmen } from './state.js';
import { prefersReducedMotion } from './theme.js';
import { clearFeedback } from './feedback.js';
import { t, tf } from './i18n.js';
import { audio } from './audio.js';
import { musicSting } from './music.js';
import {
  applyTimeOfDay, buildGroundObjects, camera, clearGroundObjects, clock, H, h2d, makePlatform, radarCanvas, radarCtx, removePlatform, timeOfDay, W
} from './engine.js';
import { explode, particles, releaseParticle } from './effects.js';
import { clearRibbons } from './trails.js';
import { rival } from './enemies/rival.js';
import {
  bankSP, bestStars, checkAchievements, evalStarsFor, gradeRun, jetCost, jetUnlocked, meta, recordWeeklyBest, runKills, saveMeta, spAward, spBalance,
  stampVeterancy, starCondMet, STARTER_JETS, weeklyBest
} from './meta.js';
import { BOSS_LEVELS } from './opmap.js';
import { fmtClock } from './missions.js';
import { loadJetModel } from './models.js';
import { clearHud } from './hud.js';
import { hideAllScreens, showScreen } from './nav.js';
import { clearComms, countUp, el, g, hideMissionIntro, hideObjective, hideOutroStamp, putStyle, replayClass, showBanner } from './ui-hud.js';
import { leaveLessons, newcomer, showLesson } from './tutorial.js';
import { resetDraftState } from './ui-tech.js';
import { closeManual, dropPreviewJet, EMBLEM_GLYPHS, hangarPreview, launchBlocked, renderKillBoard, selectJet } from './ui-hangar.js';
import { beginEnding, condText, cwEsc, openOperationsSelect } from './ui-campaign.js';
import { saveBest, setTxt, updateBest } from './ui-settings.js';
import { rangeRun } from './range.js';
import { finishRange, leaveRange, showRange, startRange } from './ui-range.js';
import { clearSky, startFight } from './fight.js';

export function wireBtn(id, label, fn) { const b = g(id); if (b) { b.textContent = label; b.onclick = fn; } return b; }
function closeUpgrade() { game.choosingUpgrade = false; g('upgrade').classList.remove('show'); }
/* Takes the last fight out of the sky and off the screen. The player stays. */
export function clearArenaEntities() {
  clearSky();
  for (const p of particles) releaseParticle(p.mesh);   // pooled sprites stay warm for the next arena
  particles.length = 0;
  clearRibbons();
  clearHud();
  clearFeedback();
  clearComms();
  hideObjective();
  hideOutroStamp();
  hideMissionIntro();
}
function clearArena() {
  clearArenaEntities();
  clearGroundObjects();
  setPlayer(null);
  if (h2d) h2d.clearRect(0, 0, W, H);
  if (radarCtx) radarCtx.clearRect(0, 0, radarCanvas.width, radarCanvas.height);
  ['wPull', 'wMissile', 'wHighG', 'wStealth', 'wLock'].forEach(k => { if (el[k]) el[k].classList.remove('show'); });
  if (el.vignette) putStyle(el.vignette, 'opacity', '0');   // via putStyle so updateDom's write cache stays true
  if (el.dmg) putStyle(el.dmg, 'opacity', '0');
  if (el.flash) putStyle(el.flash, 'opacity', '0');
  if (el.bossbar) el.bossbar.classList.remove('show');
  if (el.banner) el.banner.classList.remove('show');
  closeUpgrade();
}
export function returnToHangar() {
  if (rangeRun) leaveRange();
  audio.stopEngine();
  clearArena();
  if (newcomer) leaveLessons();
  game.campaignMode = false; setSortie(null); game.campaignPlayerOpId = null; game.campaignOpId = null; game.campaignLevelIdx = -1;
  hideAllScreens();
  makePlatform();
  if (timeOfDay !== settings.timeOfDay) applyTimeOfDay(settings.timeOfDay);   // a campaign level had its own light
  buildGroundObjects();
  game.camMode = 0;
  camera.position.set(0, 6, 42); camera.lookAt(0, 2, 0);
  game.state = 'hangar'; game.paused = false;
  clock.getDelta();
  showScreen('hangar');
  hangarPreview.clear();
  selectJet(settings.selectedJet);
  updateBest();
  renderKillBoard();
  refreshDailyEntry();
  refreshWeeklyEntry();
  refreshBossRushEntry();
}

// The saved menu preference chooses the default launch. Once airborne the mode
// belongs to the run, even through a checkpoint retry or the last boss debrief.
export function startGame(i, mode = settings.opMode ? 'campaign' : 'endless', challenge) {
  const seeded = mode === 'daily' || mode === 'weekly';
  const rush = mode === 'bossRush';
  if (game.state !== 'hangar') return;
  if (!seeded && !jetUnlocked(JETS[i].id)) { showBanner(tf('meta.jetLocked', { c: jetCost(JETS[i].id) })); audio.ui('deny'); return; }
  if (!seeded && !rush && launchBlocked()) { showBanner(t('meta.buyNeeded')); audio.ui('deny'); return; }   // previewing an UNOWNED skin → must BUY it first (weekly uses the seed jet, not the hangar preview)
  hangarPreview.clear();
  if (mode === 'campaign') { settings.selectedJet = i; openOperationsSelect(); return; }
  setTxt('pilotCallsignTxt', meta?.callsign || '');
  setTxt('pilotEmblemIcon', EMBLEM_GLYPHS[meta?.emblem || 'wings'] || '✈');
  closeManual();
  dropPreviewJet();
  removePlatform();
  clearArenaEntities();
  closeUpgrade();
  startFight(i, mode, challenge?.seed ?? anySeed(), challenge);
  buildGroundObjects();
  resetDraftState();
  showScreen('playing');
  if (mode === 'lessons') return showLesson();
  audio.ui('launch');
  if (mode === 'range') return showRange();
  showBanner(t('banner.getReady'));
}
export function redeployRun() {
  const { mode } = run;
  returnToHangar();
  if (mode === 'range') startRange();
  else if (mode === 'bossRush') startBossRush();
  else if (mode === 'endless') startGame(settings.selectedJet);
}
export function showDebrief(title, win, retry, seconds) {
  const panel = g('gameover').querySelector('.gowrap');
  panel.classList.toggle('win', win);
  panel.querySelector('h1').textContent = title;
  setTxt('go_acc', (run.shots ? Math.round(run.hits / run.shots * 100) : 0) + '%');
  setTxt('go_msl', run.missiles);
  setTxt('go_time', fmtClock(seconds));
  g('redeploy').style.display = retry ? '' : 'none';
  g('goHangar').classList.toggle('go-solo', !retry);
  showScreen('gameover');
  g(retry ? 'redeploy' : 'goHangar').focus({ preventScroll: true });
}
export function gameOver() {
  if (game.state !== 'playing' || game.ending) return;
  if (rangeRun) return finishRange();
  explode(player.group.position, true);
  player.group.visible = false;
  if (game.campaignMode) return beginEnding('fail', 'shotDown', true);
  wingmen.length = 0;
  if (h2d) h2d.clearRect(0, 0, W, H);
  endRun(t('banner.missionFailed'));
}
// Only scored runs reach this path. Training has its own per-jet record.
function settleRun(win, result) {
  if (player.score > game.bestScore) { game.bestScore = player.score; saveBest(); }
  if (run.mode === 'daily') {
    const rec = dailyToday();
    saveDaily({ date: rec.date, played: true, best: Math.max(rec.best || 0, player.score) });
  } else if (run.mode === 'weekly') {
    recordWeeklyBest(meta, weekIdFor(todayKey()), player.score);
    saveMeta();
  }

  run.waveReached = game.wave;
  run.rivalLevel = rival?.level || 0;
  run.timeSecs ||= Math.ceil(run.time);   // what was decided in the air has stopped the clock already
  const grade = gradeRun(run, player);
  const earned = Math.round(spAward(run, player) * grade.mult);
  const achievements = checkAchievements(run, player);
  bankSP(earned);  // grantAch already banked the achievement bonus
  const jet = player.jet.id;
  stampVeterancy(jet, runKills(run));

  let objectives = null;
  if (run.mode === 'campaign') {
    const { lr = run, conds, stars = evalStarsFor(run, player, conds) } = result || {};
    objectives = { lr, conds, stars, best: bestStars(meta, jet, stars) };
    saveMeta();
  }
  return { grade, total: earned + (achievements.sp || 0), unlocked: achievements.unlocked.length, objectives };
}

function showRunStars(objectives) {
  const panel = g('go_stars');
  panel.classList.toggle('hide', !objectives);
  if (!objectives) return;
  const { stars, best, lr, conds } = objectives;
  panel.querySelector('.stars-pips').textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
  panel.querySelector('.stars-note').textContent = stars + ' / 3  ·  ' + tf('stars.best', { n: best });
  const list = panel.querySelector('.stars-conds');
  list.classList.toggle('hide', !conds);
  list.innerHTML = (conds || []).slice(0, 3).map(c => {
    const met = starCondMet(c, lr);
    const label = (met ? '★ ' : '☆ ') + condText(c) + ' ' + t(met ? 'campaign.met' : 'campaign.miss');
    return '<span class="' + (met ? 'met' : 'miss') + '">' + cwEsc(label) + '</span>';
  }).join('');
}

export function endRun(title, win = false, result) {
  const rush = run.mode === 'bossRush', campaign = run.mode === 'campaign';
  game.state = 'dead';
  audio.stopEngine();
  if (!campaign && !win) musicSting(false);   // what was decided in the air has played its own
  closeUpgrade();
  const { grade, total, unlocked, objectives } = settleRun(win, result);
  const panel = g('gameover').querySelector('.gowrap');
  const reduced = prefersReducedMotion();
  setTxt('go_score', player.score.toLocaleString());
  setTxt('goLblWave', t(rush ? 'bossrush.boss' : campaign ? 'campaign.stat.dmg' : 'go.wave'));   // a campaign has no waves
  setTxt('go_wave', rush ? run.boss + '/' + BOSS_LEVELS.length : campaign ? Math.round(run.damageTaken) : game.wave);
  setTxt('go_kills', runKills(run));
  if (reduced || total <= 0) setTxt('go_sp', '+' + total.toLocaleString());
  else countUp(g('go_sp'), total, 560, v => '+' + Math.round(v).toLocaleString());
  setTxt('go_spTotal', spBalance().toLocaleString());
  panel.querySelector('.grade-letter').textContent = grade.letter;
  panel.querySelector('.grade-bonus').textContent = grade.mult > 1 ? t('grade.bonus') + ' x' + grade.mult.toFixed(2) : '';
  panel.classList.toggle('grade-low', grade.letter !== 'S' && grade.letter !== 'A');
  panel.classList.toggle('grade-none', grade.mult <= 1);
  showRunStars(objectives);
  if (unlocked) showBanner(tf('banner.achUnlocked', { n: unlocked }));
  const glyph = EMBLEM_GLYPHS[meta?.emblem || 'wings'];
  setTxt('go_pilot', [glyph, meta?.callsign].filter(Boolean).join(' '));
  updateBest();
  if (rush) setTxt('go_best', meta.bossRushTime ? fmtClock(meta.bossRushTime) : '—');
  showDebrief(title, win, rush || !win && run.mode === 'endless', run.timeSecs);
  if (reduced) panel.classList.add('reveal');
  else replayClass(panel, 'reveal');
}
export function startBossRush() {
  if (game.state !== 'hangar') return;
  if (!meta || (!meta.bossRushUnlocked && !settings.devUnlockAll)) { showBanner(t('bossrush.locked')); audio.ui('deny'); return; }
  settings.opMode = false;
  for (const { boss } of BOSS_LEVELS) loadJetModel(boss.shape);   // on their way before they arrive
  startGame(Math.max(0, JETS.findIndex(j => j.id === STARTER_JETS[0])), 'bossRush');
}
export function bossRushComplete() {
  player.score += 8000;
  meta.bossRushTime = betterTime(meta.bossRushTime, run.timeSecs);
  saveMeta();
  endRun(tf('bossrush.cleared', { t: fmtClock(run.timeSecs) }), true);
}
export function refreshBossRushEntry() {
  const btn = g('bossRushBtn'); if (!btn) return;
  const unlocked = settings.devUnlockAll || !!(meta && meta.bossRushUnlocked);
  btn.disabled = !unlocked;
  btn.classList.toggle('disabled', !unlocked);
  btn.classList.toggle('is-locked', !unlocked);
  btn.textContent = unlocked ? t('bossrush.start') : t('bossrush.locked');
  const note = g('bossRushNote');
  if (note) {
    note.textContent = meta?.bossRushTime ? tf('bossrush.best', { t: fmtClock(meta.bossRushTime) })
      : tf('bossrush.sub', { bosses: BOSS_LEVELS.map(level => t(level.boss.callsignKey)).join(' · ') });
  }
}

// A date rollover starts a fresh record, including after a damaged save.
function todayKey(date = new Date()) {
  return date.getFullYear() + '-' + pad2(date.getMonth() + 1) + '-' + pad2(date.getDate());
}
export function dailyToday(date) {
  const key = todayKey(date);
  try {
    const rec = JSON.parse(store.get('skystrike_daily'));
    if (rec?.date === key) return rec;
  } catch {}
  return { date: key, played: false, best: 0 };
}
function saveDaily(record) { store.set('skystrike_daily', JSON.stringify(record)); }
export function refreshDailyEntry() {
  const rec = dailyToday();
  const btn = g('dailyBtn');
  if (btn) {
    btn.textContent = rec.played ? t('daily.done') : t('daily.play');
    btn.disabled = !!rec.played;
    btn.classList.toggle('disabled', !!rec.played);
  }
  const note = g('dailyNoteTxt');
  if (note) {
    if (rec.played) note.textContent = tf('daily.best', { best: rec.best.toLocaleString() }) + ' · ' + t('daily.locked');
    else note.textContent = tf('daily.sub', { date: rec.date });
  }
}
const seededJet = seed => Math.floor(makeRng(seed)() * JETS.length) % JETS.length;
export function startDaily() {
  if (game.state !== 'hangar') return;
  const date = new Date();
  const rec = dailyToday(date);
  if (rec.played) { showBanner(t('daily.locked')); audio.ui('deny'); return; }
  const seed = dailySeedFor(date.getFullYear(), date.getMonth() + 1, date.getDate());
  // mark the attempt as consumed up front (one attempt/day, even if the player bails mid-run)
  saveDaily({ date: rec.date, played: true, best: rec.best || 0 });
  settings.opMode = false;
  startGame(seededJet(seed), 'daily', { seed });
}

// Resolve the seed, modifiers and wave plan together for this launch.
export function weeklyThisWeek() {
  const key = todayKey();
  const seed = weeklySeedFor(key);
  return {
    id: weekIdFor(key), seed: seed,
    mods: weeklyModifiers(seed, packRuntime.modPool).map(m => m.id),
    wavePlan: weeklyWavePattern(seed, packRuntime.wavePatterns),
  };
}
function weeklyModNames(ids) {
  return (ids || []).map(id => t('weekly.mod.' + id)).join('  ·  ');
}
export function refreshWeeklyEntry() {
  const wk = weeklyThisWeek();
  const btn = g('weeklyBtn');
  if (btn) btn.textContent = t('weekly.play');
  const note = g('weeklyNoteTxt');
  if (note) {
    const best = weeklyBest(meta, wk.id);
    let line = tf('weekly.sub', { mods: weeklyModNames(wk.mods) });
    if (best > 0) line += '  ·  ' + tf('weekly.best', { best: best.toLocaleString() });
    note.textContent = line;
  }
}
export function startWeekly() {
  if (game.state !== 'hangar') return;
  const wk = weeklyThisWeek();
  settings.opMode = false;
  showBanner(t('weekly.title') + '  ·  ' + weeklyModNames(wk.mods));
  startGame(seededJet(wk.seed), 'weekly', wk);
}
