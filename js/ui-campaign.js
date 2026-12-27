/* SKYSTRIKE — ui-campaign.js: the campaign screen, the debriefs of a mission; starts and ends a level. */
import { CAMPAIGN_REPLAY_REWARDS, grantLevelRewards, levelSlots, nextSlotIdx, rollbackSnapshot, slotCount, slotMembers } from './core.js';
import { anySeed } from './random.js';
import { JETS } from './roster.js';
import { settings } from './prefs.js';
import { game, player, run, sortie } from './state.js';
import { t, tf } from './i18n.js';
import { audio } from './audio.js';
import { buildGroundObjects, clock } from './engine.js';
import { campaignClearLevel, campaignLevelState, campaignOpUnlocked, levelConds, levelRunDelta, meta, runKills, saveMeta, starCondMet } from './meta.js';
import { levelBlurbKey, opById, OPERATIONS } from './opmap.js';
import { fmtClock, sweepKills } from './missions.js';
import { currentCampaignLevel } from './waves.js';
import { loadJetModel } from './models.js';
import { loadProps } from './props.js';
import { currentScreen, showScreen } from './nav.js';
import { showAfterFight, showMap } from './backdrop.js';
import { killMarks, silhouette } from './silhouettes.js';
import { squadName } from './squadron.js';
import {
  clearComms, dismissMissionCard, g, hideLoading, hideOutroStamp, radioKey, showBanner, showLoading, showMissionIntro, showOutroStamp
} from './ui-hud.js';
import { openTechScreen, resetDraftState } from './ui-tech.js';
import { hangarPreview, launchBlocked, presentJet } from './ui-hangar.js';
import { bossRushComplete, clearArenaEntities, endRun, wireBtn } from './ui-flow.js';
import { setTxt } from './ui-settings.js';
import { startFight, startLevel } from './fight.js';

export const condText = c => tf('stars.cond.' + c.type, { n: c.n || 0 });
function operationComplete(result) {
  if (game.state !== 'playing') return;
  player.score += 5000;
  if (meta && !meta.bossRushUnlocked) { meta.bossRushUnlocked = true; saveMeta(); }
  showBanner(t('banner.operationComplete'));
  endRun(t('banner.operationComplete'), true, result);
}

const FAIL_REASONS = ['shotDown', 'assetLost', 'convoyLost', 'timeUp', 'bomberEscaped', 'courierEscaped', 'objective'];
function failReasonKey(reason) { return 'fail.' + (FAIL_REASONS.indexOf(reason) >= 0 ? reason : 'objective'); }
/* A campaign level or Boss Rush is decided: the clock stops, a stamp and a radio line say how it went, then comes the debrief. */
export function beginEnding(kind, reason, frozen) {
  if (game.ending) return;
  game.ending = { kind, reason: reason || null, t: kind === 'win' ? 2.8 : 2.6, frozen: !!frozen };
  run.timeSecs = Math.ceil(run.time);
  if (player) player.invuln = 99;
  game.waveTimer = 99; game.betweenWaves = true;
  dismissMissionCard();
  showOutroStamp(kind === 'win', kind === 'win' ? null : failReasonKey(reason));
  clearComms();
  radioKey('ovl', kind === 'win' ? 'comms.gen.missionComplete' : (reason === 'shotDown' ? 'comms.gen.pilotDown' : 'comms.gen.missionFailed'));
}
export function tickEnding(dt) {
  if (!game.ending) return;
  game.ending.t -= dt;
  if (game.ending.t > 0) return;
  const { kind, reason } = game.ending; game.ending = null;
  hideOutroStamp();
  if (run.mode === 'bossRush') bossRushComplete();
  else if (kind === 'win') campaignLevelComplete();
  else campaignLevelFailed(reason);
}
function levelDebriefStats(lr) {
  const kills = runKills(lr);
  const acc = (lr.shots || 0) > 0 ? Math.round((lr.hits || 0) / lr.shots * 100) : 0;
  const secs = Math.max(0, Math.round(lr.timeSecs || 0));
  return { kills: kills, acc: acc, time: fmtClock(secs), dmg: Math.round(lr.damageTaken || 0) };
}

export function cwEsc(str) { return String(str == null ? '' : str).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]); }
// Per SLOT (a branch slot counts once: cleared if either alternative is, stars = the better of the two).
/** @param {Operation} op */
function opStars(op) {
  const rec = meta && meta.campaign && meta.campaign[op.id];
  const n = slotCount(op.levels);
  let got = 0, cleared = 0;
  for (let sl = 0; sl < n; sl++) {
    let best = -1;
    slotMembers(op.levels, sl).forEach(i => { const r = rec && rec.levels && rec.levels[op.levels[i].id]; if (r && r.cleared) best = Math.max(best, r.bestStars || 0); });
    if (best >= 0) { cleared++; got += best; }
  }
  return { got: got, max: n * 3, cleared: cleared, total: n };
}
function levelBest(opId, lvl) {
  const r = meta && meta.campaign && meta.campaign[opId] && meta.campaign[opId].levels && meta.campaign[opId].levels[lvl.id];
  return (r && r.bestStars) || 0;
}
/** @param {Level} lvl */
export function condLabel(lvl) { return [t('tod.' + ['DAY', 'DUSK', 'NIGHT'][lvl.tod]), t('weather.' + lvl.weather)]; }
/** @param {Level} lvl */
function levelBeats(lvl) {
  return (lvl.objectives || []).map(o => {
    let key = 'beat.' + o.type;
    if (o.type === 'ESCORT') key += o.escort === 'transport' ? '.air' : '.convoy';
    if (o.type === 'DEFEND' && o.asset === 'ship') key += '.ship';
    const name = o.label ? t('ally.name.' + o.label) : (o.type === 'BOSS' && lvl.boss ? t(lvl.boss.callsignKey) : '');
    const clock = o.timer || o.hold;
    const sp = o.spawn || {};
    let n = o.convoy || 0;
    if (o.type === 'SWEEP') {   // count the reinforcements its timed events add too — the phase needs them all
      n = sweepKills(sp);
      for (const ev of o.events || []) if (ev.spawn) n += sweepKills(ev.spawn);
      if (sp.aces || sp.hostileAce) key = 'beat.SWEEP.ace';
    }
    if (o.type === 'INTERCEPT') { n = (sp.bombers || 0) + (sp.courier || 0); if (sp.courier && !sp.bombers) key = 'beat.INTERCEPT.courier'; }
    if (o.type === 'PENETRATE') n = o.wp || 3;
    return { type: o.type, text: tf(key, { name, n, limit: o.ceiling }), clock: clock ? fmtClock(clock) : '' };
  });
}

/* ---- the campaign screen: the land of one act from above, its missions on it, and the one that is chosen ---- */
let act = '', chosen = -1;
const nextUp = op => { const i = op.levels.findIndex((_, k) => campaignLevelState(op.id, k) === 'unlocked'); return i < 0 ? op.levels.length - 1 : i; };
/** Opens an act, by itself the one the war has come to, on a mission, by itself the next one. */
export function openCampaign(opId, idx) {
  const op = opById(opId || currentAct());
  game.campaignMode = false; game.campaignOpId = op.id;
  if (player) player.group.visible = false;       // whoever flew the last mission waits for the next
  if (currentScreen !== 'campaign' || act !== op.id) showMap(op.id);
  act = op.id;
  showScreen('campaign');
  chooseMission(idx ?? nextUp(op));
}
/* The act of the pilot who is in the air between two missions, else the first with something left to do. */
function currentAct() {
  if (game.campaignPlayerOpId) return game.campaignPlayerOpId;
  const open = OPERATIONS.filter(op => campaignOpUnlocked(op.id));
  return (open.find(op => campaignLevelState(op.id, op.levels.length - 1) !== 'cleared') || open.at(-1)).id;
}
function chooseMission(idx) {
  const op = opById(act), lvl = op.levels[idx];
  chosen = idx;
  loadProps(op.biome); loadJetModel(lvl.boss?.shape);   // on their way while the player reads
  renderAct(op);
  renderBrief(op, idx);
}
/** @param {Operation} op */
function renderAct(op) {
  const { got, max, cleared, total } = opStars(op), states = op.levels.map((_, i) => campaignLevelState(op.id, i)), slots = levelSlots(op.levels);
  setTxt('campTitle', t(op.nameKey));
  setTxt('campMeta', tf('campaign.opN', { n: OPERATIONS.indexOf(op) + 1 }) + ', ' + tf('campaign.clearedOf', { n: cleared, of: total }) + ', ' + tf('campaign.starsOf', { n: got, of: max }));
  setTxt('campStoryText', t(op.loreKey));
  let legs = '';
  for (let i = 1; i < op.levels.length; i++) for (const j of slotMembers(op.levels, slots[i] - 1)) {   // two routes part and meet again
    const a = op.levels[j].coords, b = op.levels[i].coords, flown = states[i] === 'cleared' && states[j] === 'cleared';
    legs += '<path class="' + (flown ? 'flown' : '') + '" vector-effect="non-scaling-stroke" d="M' + a.x + ' ' + a.y + 'Q' + ((a.x + b.x) / 2 + (b.y - a.y) * 0.16) + ' ' + ((a.y + b.y) / 2 - (b.x - a.x) * 0.16) + ' ' + b.x + ' ' + b.y + '"/>';
  }
  g('campMap').innerHTML = '<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">' + legs + '</svg>' + op.levels.map((lvl, i) => {
    const state = states[i], best = levelBest(op.id, lvl);
    const note = state === 'locked' ? t('meta.locked') : state === 'cleared' ? tf('campaign.stars', { n: best }) : slotMembers(op.levels, slots[i]).length > 1 ? t('campaign.branch') : '';
    return '<button class="pin ' + state + (i === chosen ? ' on' : '') + (lvl.coords.x > 70 ? ' flip' : '') + (op.levels[i + 1]?.coords.y > lvl.coords.y ? ' up' : '') + '" data-idx="' + i + '" style="left:' + lvl.coords.x + '%;top:' + lvl.coords.y + '%"><i></i><span><b>' + cwEsc(t(lvl.nameKey)) + '</b><em>' + note + '</em></span></button>';
  }).join('');
  g('campActs').innerHTML = OPERATIONS.map(o => {
    const open = campaignOpUnlocked(o.id);
    return '<button data-op="' + o.id + '" class="' + (o === op ? 'on' : '') + (open ? '' : ' locked') + '"' + (open ? '' : ' aria-disabled="true"') + '>' + cwEsc(t(o.nameKey)) + (open && o !== op && opStars(o).got ? ' <b>' + opStars(o).got + '</b>' : '') + '</button>';
  }).join('');
}
/** @param {Operation} op */
function renderBrief(op, idx) {
  const lvl = op.levels[idx], slots = levelSlots(op.levels), locked = campaignLevelState(op.id, idx) === 'locked';
  const blurbKey = levelBlurbKey(lvl), text = key => key && t(key) !== key ? t(key) : '';
  const record = meta?.campaign?.[op.id]?.levels?.[lvl.id];
  const mask = record?.bestStars === 3 ? 7 : record?.bestMask || 0;   // older saves know the total only, and just a perfect run says which
  const phases = lvl.isBoss ? (lvl.boss?.phases || []).map(ph => '<li>' + cwEsc(t(ph.descKey)) + '</li>').join('') : '';
  g('campBrief').innerHTML =
    '<h2 class="mark">' + cwEsc(t(lvl.nameKey)) + '</h2>' +
    '<p>' + cwEsc(text(blurbKey) || t(lvl.isBoss && lvl.boss?.introKey ? lvl.boss.introKey : lvl.loreKey)) + '</p>' +
    '<ol>' + levelBeats(lvl).map(b => '<li><span>' + cwEsc(b.text) + '</span>' + (b.clock ? '<em>' + b.clock + '</em>' : '') + '</li>').join('') + '</ol>' +
    '<ul class="stars">' + levelConds(lvl).map((c, i) => '<li class="' + (mask & (1 << i) ? 'got' : '') + '">' + star() + cwEsc(condText(c)) + '</li>').join('') + '</ul>' +
    '<p class="quiet">' + condLabel(lvl).map(cwEsc).join(', ') + '. ' + cwEsc(t(lvl.enemyIntelKey)) + '</p>' + (phases && '<ul class="phases quiet">' + phases + '</ul>');
  const go = g('campFly'), first = locked && slotMembers(op.levels, slots[idx] - 1).map(j => t(op.levels[j].nameKey)).join(' / ');
  go.textContent = locked ? tf('campaign.clearFirst', { name: first }) : tf('campaign.fly', { name: t(lvl.nameKey) });
  go.disabled = locked;
  const shop = game.campaignPlayerOpId === op.id && player;
  g('campTech').hidden = !shop;
  if (shop) setTxt('campTech', t('campaign.rd') + ' ' + player.tp.toLocaleString());
}
export const star = () => '<svg class="star" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l3 7h7l-5.6 4.6L18.5 21 12 16.8 5.5 21l2.1-7.4L2 9h7z"/></svg>';
/** Everything in the language that is chosen now. */
export function refreshCampaign() { if (act) chooseMission(chosen); }
export function bindCampaign() {
  g('campMap').addEventListener('click', e => {
    const pin = e.target.closest('.pin'); if (!pin) return;
    if (+pin.dataset.idx === chosen && !pin.classList.contains('locked')) return launchLevel(act, chosen);
    chooseMission(+pin.dataset.idx); audio.ui('select');
  });
  g('campActs').addEventListener('click', e => {
    const b = e.target.closest('[data-op]'); if (!b) return;
    if (b.classList.contains('locked')) { audio.ui('deny'); showBanner(tf('campaign.lockedAfter', { op: t(OPERATIONS[OPERATIONS.findIndex(o => o.id === b.dataset.op) - 1].nameKey) })); return; }
    openCampaign(b.dataset.op); audio.ui('map');
  });
  g('campFly').addEventListener('click', () => launchLevel(act, chosen));
  g('campTech').addEventListener('click', openTechScreen);
  g('campTitle').addEventListener('click', () => { g('campStory').classList.add('show'); audio.ui('open'); });
  g('campStoryClose').addEventListener('click', () => { g('campStory').classList.remove('show'); audio.ui('back'); });
}

export function launchLevel(opId, idx, checkpoint = null) {
  const op = opById(opId), lvl = op?.levels[idx]; if (!lvl) return;
  if (launchBlocked()) { showBanner(launchBlocked()); audio.ui('deny'); return; }
  hangarPreview.clear();
  showLoading();
  clearArenaEntities();
  killMarks.length = 0;
  if (game.campaignPlayerOpId !== opId || player?.jet !== JETS[settings.selectedJet]) {
    startFight(settings.selectedJet, 'campaign', anySeed());
    resetDraftState();
    game.campaignPlayerOpId = opId;
  }
  startLevel(opId, idx, checkpoint);
  player.group.visible = true;
  buildGroundObjects(lvl.tod);
  showScreen('playing'); game.paused = false;
  audio.ui('launch');
  clock.getDelta();
  hideLoading();
  showMissionIntro(op, idx, lvl);
}

export function campaignLevelComplete() {
  const opId = game.campaignOpId, idx = game.campaignLevelIdx;
  const lvl = currentCampaignLevel(); if (!lvl) return;
  game.campaignMode = false; sortie.snapshot = null;
  const firstClear = campaignLevelState(opId, idx) !== 'cleared';
  const rw = grantLevelRewards(idx, !!lvl.isBoss, !firstClear, CAMPAIGN_REPLAY_REWARDS);
  if (player) { player.tp = (player.tp || 0) + rw.rp; player.score += rw.score; }
  const lr = levelRunDelta(run, sortie.base);
  lr.waveReached = 1;
  lr.timeSecs = sortie.elapsed;
  lr.expectedKills = lr.spawned || 0;
  const conds = sortie.conditions;
  const earned = conds.map(c => starCondMet(c, lr));
  const stars = earned.filter(Boolean).length;
  const mask = earned.reduce((bits, met, i) => met ? bits | 1 << i : bits, 0);
  campaignClearLevel(opId, idx, lvl.id, player.score, stars, mask);
  // Both debriefs use the exact conditions and stars saved to the map.
  const result = { stars, conds, lr };
  if (lvl.isBoss) return operationComplete(result);
  // Intermediate clears keep the player and defer SP until operation victory.
  game.state = 'dead';
  audio.stopEngine();
  clearArenaEntities();
  showLevelCleared(opId, idx, lvl, rw, firstClear, result);
}

export function starList(conds, lr) {
  return conds.slice(0, 3).map(c => '<li class="' + (starCondMet(c, lr) ? 'got' : '') + '">' + star() + cwEsc(condText(c)) + '</li>').join('');
}
function statCells({ kills, acc, time, dmg }) {
  return [['time', time], ['acc', acc + '%'], ['dmg', dmg], ['kills', kills]].map(([key, v]) => '<div><b>' + v + '</b>' + t('campaign.stat.' + key) + '</div>').join('');
}
/** One small outline for each enemy shot down. */
export function killRow() {
  return killMarks.slice(0, 40).map(silhouette).join('') + (killMarks.length ? '<p class="quiet">' + tf('debrief.kills', { n: killMarks.length, s: squadName() }) + '</p>' : '');
}
function showLevelCleared(opId, idx, lvl, rw, firstClear, { conds, lr }) {
  const op = opById(opId), nextIdx = nextSlotIdx(op.levels, idx), more = nextIdx >= 0;
  const branch = more && slotMembers(op.levels, levelSlots(op.levels)[nextIdx]).length > 1;   // two routes: the choice is made on the map
  setTxt('lvlcTitle', t(lvl.nameKey));
  setTxt('lvlcSub', t('campaign.accomplished'));
  g('lvlcKills').innerHTML = killRow();
  g('lvlcConds').innerHTML = starList(conds, lr);
  g('lvlcStats').innerHTML = statCells(levelDebriefStats(lr));
  setTxt('lvlcRewards', tf('debrief.rewards', { rp: rw.rp, score: rw.score.toLocaleString() }) + (firstClear ? '' : ' (' + t('campaign.replayRate') + ')'));
  const map = () => openCampaign(opId, more ? nextIdx : idx);
  const go = wireBtn('lvlcContinue', !more ? t('campaign.continueMap') : branch ? t('campaign.chooseNext') : tf('campaign.fly', { name: t(op.levels[nextIdx].nameKey) }), () => more && !branch ? launchLevel(opId, nextIdx) : map());
  wireBtn('lvlcMap', t('campaign.map'), map);
  wireBtn('lvlcReplay', t('campaign.replay'), () => launchLevel(opId, idx));
  player.group.visible = false;
  showScreen('levelCleared');
  showAfterFight();
  presentJet('lvlcJet');
  go.focus({ preventScroll: true });
  audio.stamp(true);
}
function showLevelFailed(opId, idx, lvl, reason, lr) {
  const cp = sortie.checkpoint;
  setTxt('lvlfTitle', t(lvl.nameKey));
  setTxt('lvlfReason', t(failReasonKey(reason)));
  setTxt('lvlfTip', t('fail.tip.' + (FAIL_REASONS.includes(reason) ? reason : 'objective')));
  g('lvlfStats').innerHTML = statCells(levelDebriefStats(lr));
  setTxt('lvlfNote', t(cp ? 'campaign.checkpointNote' : 'campaign.retryNote'));
  const again = wireBtn('lvlfRetry', t(cp ? 'campaign.retryCheckpoint' : 'campaign.retry'), () => launchLevel(opId, idx, cp));
  wireBtn('lvlfMap', t('campaign.map'), () => openCampaign(opId, idx));
  showScreen('levelFailed');
  showAfterFight();
  again.focus({ preventScroll: true });
  audio.stamp(false);
}

function campaignLevelFailed(reason) {
  const opId = game.campaignOpId, idx = game.campaignLevelIdx;
  const lvl = currentCampaignLevel();
  const lr = levelRunDelta(run, sortie.base);
  lr.timeSecs = sortie.elapsed;
  Object.assign(run, sortie.base);   // discard failed attempts before calculating operation rewards
  game.campaignMode = false;
  audio.stopEngine();
  if (sortie.snapshot && player) {
    const r = rollbackSnapshot(sortie.snapshot);
    player.tp = r.rp; player.score = r.score;
  }
  sortie.snapshot = null;
  if (player) player.group.visible = false;
  clearArenaEntities();
  showLevelFailed(opId, idx, lvl, reason || 'objective', lr);
}
