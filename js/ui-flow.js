/* SKYSTRIKE — ui-flow.js: starts and ends a flight: launch, retry, debrief, rewards and the way back to the hangar. */
import { store } from './storage.js';
import { betterTime, dailySeedFor, pad2, weekIdFor, weeklyModifiers, weeklySeedFor, weeklyWavePattern } from './core.js';
import { anySeed, makeRng } from './random.js';
import { JETS } from './roster.js';
import { settings } from './prefs.js';
import { packRuntime } from './content-packs.js';
import { game, player, run, setPlayer, setSortie, wingmen } from './state.js';
import { clearFeedback } from './feedback.js';
import { t, tf } from './i18n.js';
import { audio } from './audio.js';
import { musicSting } from './music.js';
import { buildGroundObjects, clearGroundObjects, clock, H, h2d, radarCanvas, radarCtx, W } from './engine.js';
import { explode, particles, releaseParticle } from './effects.js';
import { clearRibbons } from './trails.js';
import { rival } from './enemies/rival.js';
import {
  bankSP, bestStars, checkAchievements, evalStarsFor, gradeRun, jetCost, jetUnlocked, meta, recordWeeklyBest, runKills, saveMeta, spAward, stampVeterancy,
  STARTER_JETS, weeklyBest
} from './meta.js';
import { BOSS_LEVELS, opById } from './opmap.js';
import { fmtClock } from './missions.js';
import { loadJetModel } from './models.js';
import { clearHud } from './hud.js';
import { showAfterFight, showHome } from './backdrop.js';
import { loadProps } from './props.js';
import { killMarks } from './silhouettes.js';
import { showScreen } from './nav.js';
import { showHangar } from './ui-shell.js';
import { clearComms, el, g, hideMissionIntro, hideObjective, hideOutroStamp, putStyle, showBanner } from './ui-hud.js';
import { leaveLessons, newcomer, showLesson } from './tutorial.js';
import { resetDraftState } from './ui-tech.js';
import { closeManual, dropPreviewJet, hangarPreview, launchBlocked, presentJet } from './ui-hangar.js';
import { beginEnding, killRow, starList } from './ui-campaign.js';
import { saveBest, setTxt } from './ui-settings.js';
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
  game.camMode = 0;
  game.paused = false;
  clock.getDelta();
  hangarPreview.clear();
  dropPreviewJet();
  showHangar();
}

export function startGame(i, mode = 'endless', challenge) {
  const seeded = mode === 'daily' || mode === 'weekly';
  const rush = mode === 'bossRush';
  if (game.state !== 'hangar') return;
  if (!seeded && !jetUnlocked(JETS[i].id)) { showBanner(tf('meta.jetLocked', { c: jetCost(JETS[i].id) })); audio.ui('deny'); return; }
  if (!seeded && !rush && launchBlocked()) { showBanner(launchBlocked()); audio.ui('deny'); return; }   // the others fly a jet of their own
  hangarPreview.clear();
  closeManual(true);
  dropPreviewJet();
  killMarks.length = 0;
  game.campaignPlayerOpId = null;
  clearArenaEntities();
  closeUpgrade();
  startFight(i, mode, challenge?.seed ?? anySeed(), challenge);
  buildGroundObjects(settings.timeOfDay);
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
/** The page after a flight. `stats` are rows of [id, label, value].
    @param {{ lead: string, result: string, lost?: boolean, again: boolean, stats: [string, string, string | number][], best?: string, earned?: string, kills?: string, stars?: string }} page */
export function showDebrief({ lead, result, lost = false, again, stats, best = '', earned = '', kills = '', stars = '' }) {
  g('gameover').classList.toggle('lost', lost);
  g('go_title').classList.toggle('long', lead.length > 9);
  setTxt('go_title', lead);
  setTxt('go_result', result);
  g('go_marks').innerHTML = kills;
  g('go_stars').innerHTML = stars;
  g('go_stats').innerHTML = stats.map(([id, label, value]) => '<div><b id="go_' + id + '">' + value + '</b><span>' + label + '</span></div>').join('');
  setTxt('go_best', best);
  setTxt('go_sp', earned);
  g('redeploy').style.display = again ? '' : 'none';
  g('goHangar').className = again ? 'plain' : 'go';
  showScreen('gameover');
  showAfterFight();
  if (player) player.group.visible = false;
  if (!lost) presentJet('goJet');
  g('goJet').hidden = lost;
  g(again ? 'redeploy' : 'goHangar').focus({ preventScroll: true });
}
const accuracy = () => (run.shots ? Math.round(run.hits / run.shots * 100) : 0) + '%';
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

export function endRun(title, win = false, result) {
  const { mode } = run, rush = mode === 'bossRush', campaign = mode === 'campaign';
  game.state = 'dead';
  audio.stopEngine();
  if (!campaign && !win) musicSting(false);   // what was decided in the air has played its own
  closeUpgrade();
  const { grade, total, unlocked, objectives } = settleRun(win, result);
  /** @type {[string, string, string | number] | null} */
  const wave = campaign ? ['dmg', t('campaign.stat.dmg'), Math.round(run.damageTaken)] : rush ? ['wave', t('bossrush.boss'), run.boss + '/' + BOSS_LEVELS.length] : null;
  showDebrief({
    lead: campaign ? t(opById(game.campaignOpId).nameKey) : rush ? t('bossrush.start') : tf('banner.wave', { n: game.wave }),
    result: title, lost: !win, again: rush || !win && mode === 'endless', kills: killRow(),
    stars: objectives?.conds ? starList(objectives.conds, objectives.lr) : '',
    stats: [['score', t('go.score'), player.score.toLocaleString()], ...(wave ? [wave] : []), ['kills', t('go.kills'), runKills(run)], ['acc', t('go.accuracy'), accuracy()], ['time', t('go.time'), fmtClock(run.timeSecs)]],
    best: rush ? (meta.bossRushTime ? tf('bossrush.best', { t: fmtClock(meta.bossRushTime) }) : '') : t('hangar.best') + ' ' + game.bestScore.toLocaleString(),
    earned: tf('debrief.earned', { n: total.toLocaleString(), g: grade.letter }),
  });
  if (unlocked) showBanner(tf('banner.achUnlocked', { n: unlocked }));
}
export function startBossRush() {
  if (game.state !== 'hangar') return;
  if (!rushOpen()) { showBanner(t('bossrush.locked')); audio.ui('deny'); return; }
  for (const { boss } of BOSS_LEVELS) loadJetModel(boss.shape);   // on their way before they arrive
  startGame(Math.max(0, JETS.findIndex(j => j.id === STARTER_JETS[0])), 'bossRush');
}
export function bossRushComplete() {
  player.score += 8000;
  meta.bossRushTime = betterTime(meta.bossRushTime, run.timeSecs);
  saveMeta();
  endRun(tf('bossrush.cleared', { t: fmtClock(run.timeSecs) }), true);
}
const rushOpen = () => settings.devUnlockAll || !!meta?.bossRushUnlocked;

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
const seededJet = seed => Math.floor(makeRng(seed)() * JETS.length) % JETS.length;
export function startDaily() {
  if (game.state !== 'hangar') return;
  const date = new Date();
  const rec = dailyToday(date);
  if (rec.played) { showBanner(t('daily.locked')); audio.ui('deny'); return; }
  const seed = dailySeedFor(date.getFullYear(), date.getMonth() + 1, date.getDate());
  // mark the attempt as consumed up front (one attempt/day, even if the player bails mid-run)
  saveDaily({ date: rec.date, played: true, best: rec.best || 0 });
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
const weeklyModNames = ids => ids.map(id => t('weekly.mod.' + id)).join(', ');
export function startWeekly() {
  if (game.state !== 'hangar') return;
  const wk = weeklyThisWeek();
  showBanner(weeklyModNames(wk.mods));
  startGame(seededJet(wk.seed), 'weekly', wk);
}

/* ---------------- quick flight: the five kinds of flight without a story ---------------- */
/* `jet` is the one that will be flown, `closed` says why it cannot be flown now, or ''. */
const daySeed = (date = new Date()) => dailySeedFor(date.getFullYear(), date.getMonth() + 1, date.getDate());
/** @type {Record<string, { name: string, text(): string, jet(): number, fly(): void, closed?(): string, note?(): string }>} */
const QUICK = {
  endless: {
    name: 'mode.endless', text: () => t('mode.endlessDesc'), jet: () => settings.selectedJet, closed: launchBlocked,
    note: () => game.bestScore ? t('hangar.best') + ' ' + game.bestScore.toLocaleString() : '', fly: () => startGame(settings.selectedJet),
  },
  daily: {
    name: 'daily.title', text: () => tf('daily.sub', { date: dailyToday().date }), jet: () => seededJet(daySeed()), fly: startDaily,
    closed: () => dailyToday().played ? tf('daily.best', { best: dailyToday().best.toLocaleString() }) + '. ' + t('daily.locked') : '',
  },
  weekly: {
    name: 'weekly.title', text: () => tf('weekly.sub', { mods: weeklyModNames(weeklyThisWeek().mods) }), jet: () => seededJet(weeklyThisWeek().seed), fly: startWeekly,
    note() { const best = weeklyBest(meta, weeklyThisWeek().id); return best > 0 ? tf('weekly.best', { best: best.toLocaleString() }) : ''; },
  },
  bossRush: {
    name: 'bossrush.start', text: () => tf('bossrush.sub', { bosses: BOSS_LEVELS.map(level => t(level.boss.callsignKey)).join(', ') }), fly: startBossRush,
    jet: () => Math.max(0, JETS.findIndex(j => j.id === STARTER_JETS[0])), closed: () => rushOpen() ? '' : t('bossrush.locked'),
    note: () => meta?.bossRushTime ? tf('bossrush.best', { t: fmtClock(meta.bossRushTime) }) : '',
  },
  range: { name: 'range.name', text: () => t('range.desc'), jet: () => settings.selectedJet, closed: launchBlocked, fly: startRange },
};
let quickMode = 'endless';
export function openQuick() {
  showScreen('quick');
  showHome();
  renderQuick();
  loadProps('temperate');   // the land these flights go to, on its way while the player chooses
}
export function renderQuick() {
  const mode = QUICK[quickMode], closed = mode.closed?.() || '';
  g('quickModes').innerHTML = Object.entries(QUICK).map(([id, m]) =>
    '<button data-mode="' + id + '" class="' + (id === quickMode ? 'on' : '') + (m.closed?.() ? ' locked' : '') + '">' + t(m.name) + '</button>').join('');
  setTxt('quickText', mode.text());
  setTxt('quickNote', closed || mode.note?.() || '');
  g('endlessOptions').hidden = quickMode !== 'endless';
  setTxt('quickFly', tf('hangar.selectJet', { n: JETS[mode.jet()].code }));
  g('quickFly').disabled = !!closed;
}
export function bindQuick() {
  g('quickModes').addEventListener('click', e => {
    const id = e.target.closest('[data-mode]')?.dataset.mode; if (!id) return;
    quickMode = id;
    renderQuick();
    audio.ui('select');
  });
  g('quickFly').addEventListener('click', () => QUICK[quickMode].fly());
}
