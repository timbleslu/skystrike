/* SKYSTRIKE — ui-campaign.js: campaign screens: theater, dossier, sortie map, briefing and debriefs; starts and ends a level. */
import {
  CAMPAIGN_REPLAY_REWARDS, campaignWaveCount, captureSnapshot, grantLevelRewards, levelSlots, nextSlotIdx, pad2, rollbackSnapshot, slotCount, slotLetter,
  slotMembers
} from './core.js';
import { JETS } from './roster.js';
import { settings } from './prefs.js';
import { game, player, resetFlight, run, setMission, setPlayer, setSortie, sortie } from './state.js';
import { refillAmmo } from './upgrades.js';
import { t, tf } from './i18n.js';
import { audio } from './audio.js';
import { applyTimeOfDay, applyWeather, buildGroundObjects, clock, scene, terrainH } from './engine.js';
import {
  campaignClearLevel, campaignLevelState, campaignOpUnlocked, levelConds, levelRunDelta, meta, runKills, saveMeta, snapshotRunCounters, starCondMet
} from './meta.js';
import { levelBlurbKey, OPERATIONS } from './opmap.js';
import { allyGroundY, fmtClock, sweepKills } from './missions.js';
import { resetAwacs } from './combat.js';
import { currentCampaignLevel } from './waves.js';
import { showScreen } from './nav.js';
import {
  clearComms, dismissMissionCard, g, hideLoading, hideOutroStamp, radioKey, showBanner, showLoading, showMissionIntro, showOutroStamp
} from './ui-hud.js';
import { openTechScreen } from './ui-tech.js';
import { hangarPreview, launchBlocked } from './ui-hangar.js';
import { clearArenaEntities, endRun, newRunPlayer, refreshBossRushEntry, resetRunWorld, returnToHangar, wireBtn } from './ui-flow.js';
import { setTxt } from './ui-settings.js';
import { spawnWingman } from './wingmen.js';

export const opById = id => OPERATIONS.find(o => o.id === id);
export const condText = c => tf('stars.cond.' + c.type, { n: c.n || 0 });
function operationComplete(result) {
  if (game.state !== 'playing') return;
  player.score += 5000;
  if (meta && !meta.bossRushUnlocked) { meta.bossRushUnlocked = true; saveMeta(); }
  showBanner(t('banner.operationComplete'));
  endRun(t('banner.operationComplete'), true, result);
  refreshBossRushEntry();
}

// clear the live arena between levels but KEEP the player (clearArena nulls the player; we don't want that)
function clearCampaignArena() {
  clearArenaEntities();
  setMission(null);
  clearComms();
}

const FAIL_REASONS = ['shotDown', 'assetLost', 'convoyLost', 'timeUp', 'bomberEscaped', 'courierEscaped', 'objective'];
function failReasonKey(reason) { return 'fail.' + (FAIL_REASONS.indexOf(reason) >= 0 ? reason : 'objective'); }
export function beginCampaignEnd(kind, reason, frozen) {
  if (game.campaignEnd || !game.campaignMode) return;
  game.campaignEnd = { kind: kind, reason: reason || null, t: kind === 'win' ? 2.8 : 2.6, frozen: !!frozen };
  if (player) player.invuln = 99;
  game.waveTimer = 99; game.betweenWaves = true;
  dismissMissionCard();
  showOutroStamp(kind === 'win', kind === 'win' ? null : failReasonKey(reason));
  clearComms();
  radioKey('ovl', kind === 'win' ? 'comms.gen.missionComplete' : (reason === 'shotDown' ? 'comms.gen.pilotDown' : 'comms.gen.missionFailed'));
}
export function tickCampaignEnd(dt) {
  if (!game.campaignEnd) return;
  game.campaignEnd.t -= dt;
  if (game.campaignEnd.t > 0) return;
  const c = game.campaignEnd; game.campaignEnd = null;
  hideOutroStamp();
  if (c.kind === 'win') campaignLevelComplete(); else campaignLevelFailed(c.reason);
}
function levelDebriefStats(lr) {
  const kills = runKills(lr);
  const acc = (lr.shots || 0) > 0 ? Math.round((lr.hits || 0) / lr.shots * 100) : 0;
  const secs = Math.max(0, Math.round(lr.timeSecs || 0));
  return { kills: kills, acc: acc, time: fmtClock(secs), dmg: Math.round(lr.damageTaken || 0) };
}

function freshSortie(p) {
  if (!p || !p.group) return;
  p.group.position.set(0, terrainH(0, 3200) + 950, 3200);
  p.group.quaternion.identity();
  if (p.vel) p.vel.set(0, 0, -1);
  p.speed = p.stats.minSpeed * 1.5; p.throttle = 0.6;
  p.pitchRate = 0; p.yawRate = 0; p.rollRate = 0;
  if (p.special) p.special.cd = 0;
  if (p.special2) p.special2.cd = 0;
  p.gunCd = 0; p.missileCd = 0; p.flareCd = 0; p.firingT = 0;
  p.invuln = 0; p.jammer = 0; p.slow = 0; p.overdrive = 0; p.empBurst = 0; p.stealthField = 0;
  p.lockedTarget = null; p.lockTarget = null; p.lockProgress = 0; p.combo = 0; p.comboTimer = 0;
  p.hp = p.maxHp; if (p.maxShield) p.shield = p.maxShield;
  refillAmmo(p);
  resetAwacs();
}

/** @param {Level} lvl */
function resetArenaForLevel(lvl) {
  clearCampaignArena();   // idempotent: tears down enemies/projectiles/particles/mission (keeps the player)
  const sp = (lvl && lvl.spawn) || {};
  applyTimeOfDay(sp.tod || 0);
  applyWeather(sp.weather || 'clear');
  buildGroundObjects();
  freshSortie(player);
  // Approach over the bay. The normal ridge launch is already ~650 m over radar.
  const phase = lvl.objectives?.[sortie.startPhase];
  if (phase?.type === 'PENETRATE') {
    player.group.position.set(0, allyGroundY(0, 1800) + Math.min(180, phase.ceiling * 0.65), 1800);
  }
}

const CW_ICON = {
  RECON: '<circle cx="12" cy="12" r="4"/><path d="M2 12c3-5 7-7 10-7s7 2 10 7c-3 5-7 7-10 7s-7-2-10-7z"/>',
  STEALTH: '<path d="M15 3a9 9 0 1 0 6 15A8 8 0 0 1 15 3z"/>',
  PENETRATE: '<path d="M2 18c4 0 5-6 9-6s5 6 11 6"/><path d="M2 8h20" stroke-dasharray="2 2"/>',
  STRIKE: '<circle cx="12" cy="12" r="8"/><path d="M12 1v6M12 17v6M1 12h6M17 12h6"/>',
  SWEEP: '<path d="M3 15l5-5 4 4 9-9"/><path d="M15 5h6v6"/>',
  FURBALL: '<path d="M3 15l5-5 4 4 9-9"/><path d="M15 5h6v6"/>',
  INTERCEPT: '<path d="M2 12h14"/><path d="M11 6l6 6-6 6"/><path d="M21 4v16"/>',
  ESCORT: '<path d="M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z"/>',
  DEFEND: '<path d="M4 21V9l8-6 8 6v12z"/><path d="M9 21v-6h6v6"/>',
  BOSS: '<path d="M12 2l3 7h7l-5.5 4.5L18 21l-6-4-6 4 1.5-7.5L2 9h7z"/>',
  FINAL: '<path d="M12 2l3 7h7l-5.5 4.5L18 21l-6-4-6 4 1.5-7.5L2 9h7z"/>',
  LOCK: '<rect x="5" y="11" width="14" height="10" rx="1"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  CHECK: '<path d="M4 12l5 5L20 6"/>',
};
function cwIcon(k) { return '<svg class="cw-ico" viewBox="0 0 24 24" aria-hidden="true">' + (CW_ICON[k] || CW_ICON.STRIKE) + '</svg>'; }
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
// "06A" — slot number (1-based) + branch letter
/** @param {Operation} op */
function slotLabel(op, idx) { return pad2(levelSlots(op.levels)[idx] + 1) + slotLetter(op.levels, idx); }
function levelBest(opId, lvl) {
  const r = meta && meta.campaign && meta.campaign[opId] && meta.campaign[opId].levels && meta.campaign[opId].levels[lvl.id];
  return (r && r.bestStars) || 0;
}
function starRow(n) { return '<span class="cw-pips">' + '★'.repeat(n) + '<i>' + '★'.repeat(3 - n) + '</i></span>'; }
/** @param {Level} lvl */
export function condLabel(lvl) { const sp = lvl.spawn || {}; return [t('tod.' + (['DAY', 'DUSK', 'NIGHT'][sp.tod || 0])), t('weather.' + (sp.weather || 'clear'))]; }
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

export function openOperationsSelect(action = 'open') {
  game.campaignMode = false; game.campaignOpId = null; game.paused = true;
  const ov = g('opsSelect'); if (!ov) return;
  renderOperationsSelect();
  showScreen('opsSelect');
  setTxt('opsTitle', t('campaign.operations'));
  wireBtn('opsBack', '◀ ' + t('campaign.back'), () => { ov.classList.remove('show'); game.campaignPlayerOpId = null; audio.ui('back'); returnToHangar(); });
  audio.ui(action);
}
function renderOperationsSelect() {
  const wrap = g('opsList'); if (!wrap) return;
  let allGot = 0, allMax = 0;
  wrap.innerHTML = OPERATIONS.map((op, oi) => {
    const unlocked = campaignOpUnlocked(op.id);
    const st = opStars(op); allGot += st.got; allMax += st.max;
    const beaten = campaignLevelState(op.id, op.levels.length - 1) === 'cleared';
    const status = !unlocked ? tf('campaign.lockedAfter', { op: t(OPERATIONS[Math.max(0, oi - 1)].nameKey) })
      : beaten ? t('campaign.complete') : st.cleared ? tf('campaign.inProgress', { n: st.cleared, of: st.total }) : t('campaign.notStarted');
    const segs = Array.from({ length: slotCount(op.levels) }, (_, sl) => { const m = slotMembers(op.levels, sl); const l = op.levels[m[0]];
      return '<i class="' + (m.some(i => campaignLevelState(op.id, i) === 'cleared') ? 'on' : '') + (l.isBoss ? ' boss' : '') + '"></i>'; }).join('');
    return '<button class="cw-theater' + (unlocked ? '' : ' locked') + (beaten ? ' done' : '') + '" data-op="' + op.id + '"' + (unlocked ? '' : ' aria-disabled="true"') + '>' +
      '<span class="cw-theater-chart" style="background-image:url(\'assets/maps/' + op.id + '.svg\')"></span>' +
      '<span class="cw-theater-top"><b>' + tf('campaign.opN', { n: oi + 1 }) + '</b><span>' + cwEsc(t(op.theaterKey)) + '</span></span>' +
      '<span class="cw-theater-name">' + cwEsc(t(op.nameKey)) + '</span>' +
      '<span class="cw-theater-track">' + segs + '</span>' +
      '<span class="cw-theater-foot"><span>' + (unlocked ? '' : cwIcon('LOCK')) + cwEsc(status) + '</span><span class="cw-theater-stars">★ ' + st.got + '/' + st.max + '</span></span>' +
      '</button>';
  }).join('');
  setTxt('opsMeta', '★ ' + allGot + ' / ' + allMax);
  wrap.querySelectorAll('.cw-theater:not(.locked)').forEach(c => c.addEventListener('click', () => openOperationLore(c.getAttribute('data-op'))));
}

export function openOperationLore(opId, force) {
  const op = opById(opId); if (!op) return;
  game.campaignMode = false; game.campaignOpId = opId; game.paused = true;
  const ov = g('opLore'); if (!ov) { openLevelMap(opId); return; }
  setTxt('opLoreTitle', t(op.nameKey));
  setTxt('opLoreTheater', t(op.theaterKey));
  setTxt('opLoreH', t('campaign.background'));
  setTxt('opLoreBody', t(op.loreKey));
  const ch = g('opLoreChart'); if (ch) ch.style.backgroundImage = "url('assets/maps/" + op.id + ".svg')";
  showScreen('opLore');
  const st = opStars(op);
  wireBtn('opLoreGo', '▶ ' + t(st.cleared ? 'campaign.resume' : 'campaign.enter'), () => openLevelMap(opId));
  wireBtn('opLoreBack', '◀ ' + t('campaign.back'), () => openOperationsSelect('back'));
  audio.ui('open');
}

let sortieSel = -1;
export function openLevelMap(opId, selIdx, action = 'map') {
  game.campaignMode = false; game.campaignOpId = opId; game.paused = true;
  const ov = g('levelMap'); if (!ov) return;
  const op = opById(opId); if (!op) return;
  if (selIdx == null) { selIdx = op.levels.findIndex((l, i) => campaignLevelState(opId, i) === 'unlocked'); if (selIdx < 0) selIdx = op.levels.length - 1; }
  sortieSel = selIdx;
  renderLevelMap(opId);
  showScreen('levelMap');
  wireBtn('levelMapTech', '⚒ ' + t('campaign.rd'), () => { if (game.campaignPlayerOpId === opId && player) { ov.classList.remove('show'); openTechScreen(); } });
  wireBtn('levelMapBack', '◀ ' + t('campaign.back'), () => openOperationsSelect('back'));
  audio.ui(action);
}
function renderLevelMap(opId) {
  const op = opById(opId); if (!op) return;
  setTxt('levelMapTitle', t(op.nameKey));
  const st = opStars(op);
  setTxt('levelMapMeta', tf('campaign.clearedOf', { n: st.cleared, of: st.total }) + '   ★ ' + st.got + '/' + st.max);
  const rd = g('levelMapTech'); if (rd) rd.style.display = (game.campaignPlayerOpId === opId && player) ? '' : 'none';
  const wrap = g('levelNodes'); if (!wrap) return;
  const states = op.levels.map((l, i) => campaignLevelState(opId, i));
  const nextIdx = states.indexOf('unlocked');
  let legs = '';
  const slots = levelSlots(op.levels);
  for (let i = 1; i < op.levels.length; i++) {
    const b = op.levels[i].coords;
    slotMembers(op.levels, slots[i] - 1).forEach(j => {   // a branch slot fans out from / back into its neighbours
      const a = op.levels[j].coords;
      const cls = states[i] === 'cleared' && states[j] === 'cleared' ? 'flown' : states[i] === 'unlocked' ? 'next' : 'future';
      legs += '<line class="' + cls + '" x1="' + a.x + '" y1="' + a.y + '" x2="' + b.x + '" y2="' + b.y + '" vector-effect="non-scaling-stroke"/>';
    });
  }
  const dots = op.levels.map((lvl, i) => {
    const stt = states[i];
    const cls = 'cw-node ' + stt + (i === nextIdx ? ' next' : '') + (lvl.isBoss ? ' boss' : '') + (i === sortieSel ? ' sel' : '');
    const ico = stt === 'locked' ? cwIcon('LOCK') : stt === 'cleared' ? cwIcon('CHECK') : cwIcon(lvl.type);
    return '<button class="' + cls + '" data-idx="' + i + '" style="left:' + lvl.coords.x + '%;top:' + lvl.coords.y + '%" aria-label="' + cwEsc(slotLabel(op, i) + ' ' + t(lvl.nameKey)) + '">' +
      '<span class="cw-pin">' + ico + '</span>' +
      '<span class="cw-tag"><b>' + slotLabel(op, i) + '</b> ' + cwEsc(t(lvl.nameKey)) + (stt === 'cleared' ? ' ' + starRow(levelBest(opId, lvl)) : '') + '</span></button>';
  }).join('');
  wrap.innerHTML = '<div class="cw-chart-art" style="background-image:url(\'assets/maps/' + opId + '.svg\')"></div>' +
    '<svg class="cw-route" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">' + legs + '</svg>' + dots;
  wrap.querySelectorAll('.cw-node').forEach(n => {
    n.addEventListener('click', () => {
      const i = +n.getAttribute('data-idx');
      if (i === sortieSel && states[i] !== 'locked') { openBriefing(opId, i); return; }
      sortieSel = i; renderLevelMap(opId); audio.ui('select');
    });
  });
  renderSortieCard(op, sortieSel, states);
}
/** @param {Operation} op */
function renderSortieCard(op, idx, states) {
  const card = g('sortieCard'); if (!card) return;
  const lvl = op.levels[idx]; if (!lvl) { card.innerHTML = ''; return; }
  const stt = states[idx];
  const beats = levelBeats(lvl);
  const conds = levelConds(lvl);
  const best = levelBest(op.id, lvl);
  const sl = levelSlots(op.levels)[idx];
  const prev = sl > 0 ? slotMembers(op.levels, sl - 1).map(j => t(op.levels[j].nameKey)).join(' / ') : '';
  card.innerHTML =
    '<div class="cw-sortie-head">' + cwIcon(lvl.type) + '<span>' + tf('campaign.sectorN', { n: slotLabel(op, idx) }) + (slotLetter(op.levels, idx) ? ' · ' + t('campaign.branch') : '') + ' · ' + cwEsc(t('campaign.type.' + lvl.type)) + '</span></div>' +
    '<h3 class="cw-sortie-name">' + cwEsc(t(lvl.nameKey)) + '</h3>' +
    '<div class="cw-chips">' + condLabel(lvl).map(c => '<span>' + cwEsc(c) + '</span>').join('') + '</div>' +
    '<ol class="cw-plan cw-plan-mini">' + beats.map(b => '<li>' + cwIcon(b.type) + '<span>' + cwEsc(b.text) + '</span>' + (b.clock ? '<em>' + b.clock + '</em>' : '') + '</li>').join('') + '</ol>' +
    '<div class="cw-sortie-stars">' + starRow(best) + '<span>' + cwEsc(conds.map(c => condText(c)).join(' / ')) + '</span></div>' +
    (stt === 'locked'
      ? '<div class="cw-sortie-lock">' + cwIcon('LOCK') + cwEsc(tf('campaign.clearFirst', { name: prev })) + '</div>'
      : '<button class="cw-go cw-sortie-go" id="sortieBrief">' + t(stt === 'cleared' ? 'campaign.replayBrief' : 'campaign.brief') + ' ▶</button>');
  const b = g('sortieBrief'); if (b) b.onclick = () => openBriefing(op.id, idx);
}

export function openBriefing(opId, idx) {
  const op = opById(opId); if (!op) return;
  const lvl = op.levels[idx]; if (!lvl) return;
  const ov = g('briefing'); if (!ov) return;
  setTxt('briefTitle', slotLabel(op, idx) + '  ' + t(lvl.nameKey));
  const bc = g('briefCond'); if (bc) bc.innerHTML = '<span>' + cwEsc(t(op.nameKey)) + '</span>' + condLabel(lvl).map(c => '<span>' + cwEsc(c) + '</span>').join('');
  const fallback = t(lvl.isBoss && lvl.boss && lvl.boss.introKey ? lvl.boss.introKey : lvl.loreKey);
  const bk = levelBlurbKey(lvl);
  const blurb = bk ? t(bk) : '';
  setTxt('briefLore', (blurb && blurb !== bk) ? blurb : fallback);
  setTxt('briefObjectives', t(lvl.objectivesKey));
  let intel = t(lvl.enemyIntelKey);
  if (lvl.isBoss && lvl.boss && lvl.boss.phases) intel += '\n' + lvl.boss.phases.map(ph => '• ' + t(ph.descKey)).join('\n');
  setTxt('briefIntel', intel);
  const plan = g('briefPlan');
  if (plan) plan.innerHTML = levelBeats(lvl).map(b => '<li>' + cwIcon(b.type) + '<span><b>' + cwEsc(t('campaign.type.' + b.type)) + '</b>' + cwEsc(b.text) + '</span>' + (b.clock ? '<em>' + b.clock + '</em>' : '') + '</li>').join('');
  const sl = g('briefStars');
  if (sl) {
    // Older saves know the total only. A perfect run is the only unambiguous one.
    const record = meta?.campaign?.[opId]?.levels?.[lvl.id];
    const mask = record?.bestStars === 3 ? 7 : record?.bestMask || 0;
    sl.innerHTML = levelConds(lvl).map((c, i) => '<li class="' + (mask & (1 << i) ? 'got' : '') + '">★ ' + cwEsc(condText(c)) + '</li>').join('');
  }
  setTxt('briefLoadout', campaignLoadoutSummary(opId));
  setTxt('briefLoreH', t('campaign.situation')); setTxt('briefObjH', t('campaign.flightPlan'));
  setTxt('briefIntelH', t('campaign.enemyIntel')); setTxt('briefLoadoutH', t('campaign.loadout')); setTxt('briefStarsH', t('campaign.starTargets'));
  showScreen('briefing');
  const play = wireBtn('briefPlay', '▶ ' + t('campaign.play'), () => launchLevel(opId, idx)); if (play) play.focus({ preventScroll: true });
  wireBtn('briefBack', '◀ ' + t('campaign.back'), () => openLevelMap(opId, idx, 'back'));
  audio.ui('open');
}
function campaignLoadoutSummary(opId) {
  const jet = JETS[settings.selectedJet];
  const parts = [];
  if (jet) parts.push(jet.name || jet.id);
  const rp = (game.campaignPlayerOpId === opId && player) ? (player.tp || 0) : 0;
  parts.push('RP ' + rp);
  if (settings.special2Id) parts.push('SPC2');
  return parts.join('  ·  ');
}

function enterOperationRun(opId) {
  clearCampaignArena();
  if (player && player.group) scene.remove(player.group);
  setPlayer(null);
  newRunPlayer(settings.selectedJet, true);
  game.campaignPlayerOpId = opId;
  resetRunWorld('campaign');
}

export function launchLevel(opId, idx, checkpoint = null) {
  const op = opById(opId); if (!op) return;
  const lvl = op.levels[idx]; if (!lvl) return;
  if (launchBlocked()) { showBanner(t('meta.buyNeeded')); audio.ui('deny'); return; }
  hangarPreview.clear();
  showLoading();
  if (game.campaignPlayerOpId !== opId || !player) enterOperationRun(opId);
  game.campaignOpId = opId; game.campaignLevelIdx = idx;
  game.campaignWavesLeft = lvl.waves || campaignWaveCount(idx);
  if (player.group) player.group.visible = true;
  setSortie({
    snapshot: captureSnapshot(player), base: snapshotRunCounters(run), checkpoint,
    elapsed: checkpoint ? checkpoint.elapsed : 0, startPhase: checkpoint ? checkpoint.phase : 0,
    noSupport: checkpoint ? checkpoint.noSupport : !!lvl.noSupport,
    squadronNext: checkpoint ? checkpoint.squadronNext : 0,
    conditions: levelConds(lvl),
  });
  if (checkpoint) Object.assign(run, checkpoint.counters);
  resetFlight();
  game.waveTimer = 1.4;
  game.campaignMode = true;
  resetArenaForLevel(lvl);
  showScreen('playing'); game.paused = false;
  audio.ui('launch');
  if (clock) clock.getDelta();
  if (settings.startWingman) spawnWingman(false, 'STD');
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
  lr.waveReached = lvl.waves || campaignWaveCount(idx);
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
  clearCampaignArena();
  showLevelCleared(opId, idx, lvl, rw, firstClear, result);
}

function renderStarList(el, conds, lr) {
  if (!el) return;
  el.innerHTML = (conds || []).slice(0, 3).map(c => {
    const met = starCondMet(c, lr);
    return '<li class="' + (met ? 'got' : 'miss') + '">' + (met ? '★ ' : '☆ ') + cwEsc(condText(c)) + '</li>';
  }).join('');
}
function statCells(st) {
  return [['campaign.stat.time', st.time], ['campaign.stat.kills', st.kills], ['campaign.stat.acc', st.acc + '%'], ['campaign.stat.dmg', st.dmg]]
    .map(r => '<div><span>' + cwEsc(t(r[0])) + '</span><b>' + cwEsc(r[1]) + '</b></div>').join('');
}
/** @param {Operation} op @param {Level} lvl */
function levelSub(op, idx, lvl) { return ((op && t(op.nameKey)) || '') + '  ·  ' + (op ? slotLabel(op, idx) : pad2(idx + 1)) + ' ' + (lvl ? t(lvl.nameKey) : ''); }
function showLevelCleared(opId, idx, lvl, rw, firstClear, res) {
  const ov = g('levelCleared'); if (!ov) { openLevelMap(opId); return; }
  const op = opById(opId);
  setTxt('lvlcSub', levelSub(op, idx, lvl));
  setTxt('lvlcTitle', t('campaign.accomplished'));
  const pips = g('lvlcPips');
  if (pips) { pips.innerHTML = [0, 1, 2].map(i => '<span class="' + (i < res.stars ? 'on' : '') + '" style="--i:' + i + '">★</span>').join(''); pips.setAttribute('aria-label', res.stars + ' / 3'); }
  renderStarList(g('lvlcConds'), res.conds, res.lr);
  const sc = g('lvlcStats'); if (sc) sc.innerHTML = statCells(levelDebriefStats(res.lr || {}));
  const rr = g('lvlcRewards'); if (rr) rr.textContent = '+' + (rw ? rw.rp : 0) + ' RP   +' + (rw ? rw.score : 0).toLocaleString() + ' ' + t('campaign.stat.score') + (firstClear ? '' : '   (' + t('campaign.replayRate') + ')');
  const nextIdx = op ? nextSlotIdx(op.levels, idx) : -1, hasNext = nextIdx >= 0;
  // the next slot is a branch → the choice is made on the map, not by "next mission"
  const branch = hasNext && slotMembers(op.levels, levelSlots(op.levels)[nextIdx]).length > 1;
  const go = wireBtn('lvlcContinue', hasNext ? t(branch ? 'campaign.chooseNext' : 'campaign.nextMission') + ' ▶' : t('campaign.continueMap'), () => { if (hasNext && !branch) openBriefing(opId, nextIdx); else openLevelMap(opId, hasNext ? nextIdx : idx); });
  wireBtn('lvlcMap', t('campaign.map'), () => openLevelMap(opId, hasNext ? nextIdx : idx));
  wireBtn('lvlcReplay', t('campaign.replay'), () => launchLevel(opId, idx));
  showScreen('levelCleared');
  if (go) go.focus({ preventScroll: true });
  audio.stamp(true);
}
function showLevelFailed(opId, idx, lvl, reason, lr) {
  const ov = g('levelFailed'); if (!ov) { openLevelMap(opId); return; }
  const op = opById(opId);
  setTxt('lvlfSub', levelSub(op, idx, lvl));
  setTxt('lvlfTitle', t('campaign.failed'));
  setTxt('lvlfReason', t(failReasonKey(reason)));
  setTxt('lvlfTip', t('fail.tip.' + (FAIL_REASONS.indexOf(reason) >= 0 ? reason : 'objective')));
  const sc = g('lvlfStats'); if (sc) sc.innerHTML = statCells(levelDebriefStats(lr || {}));
  const cp = sortie.checkpoint;
  setTxt('lvlfNote', t(cp ? 'campaign.checkpointNote' : 'campaign.retryNote'));
  const rt = wireBtn('lvlfRetry', '▶ ' + t(cp ? 'campaign.retryCheckpoint' : 'campaign.retry'), () => launchLevel(opId, idx, cp));
  wireBtn('lvlfMap', t('campaign.map'), () => openLevelMap(opId, idx));
  showScreen('levelFailed');
  if (rt) rt.focus({ preventScroll: true });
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
  if (player && player.group) player.group.visible = true;
  clearCampaignArena();
  showLevelFailed(opId, idx, lvl, reason || 'objective', lr);
}
