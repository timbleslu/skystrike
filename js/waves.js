/* SKYSTRIKE — waves.js: what attacks and when: Endless and campaign waves, strike sites, Boss Rush. How each enemy arrives is in its own file. */
import * as THREE from '../vendor/three.module.min.js';
import { BOSS_RUSH_TOTAL, bossRushDone, bossRushNext, composeWave, groundSpawnsAllowed, isStrikeWave, shouldOpenTechScreen, TWO_PI } from './core.js';
import { dice, ownDice, rand } from './random.js';
import { DIFFS } from './prefs.js';
import { enemies, game, mission, pendingSpawns, player, run, sortie } from './state.js';
import { t, tf } from './i18n.js';
import { terrainH } from './engine.js';
import { setWeather } from './weather.js';
import { groundPoint } from './enemies/common.js';
import { spawnFighterFormation } from './enemies/formation.js';
import { groundAt } from './enemies/ground.js';
import { spawnEnemy } from './enemies/index.js';
import { rivalDue } from './enemies/rival.js';
import { landPoint, startObjectives } from './missions.js';
import { resetAwacs } from './combat.js';
import { showBanner, weatherLabel } from './ui-hud.js';
import { openTechScreen } from './ui-tech.js';
import { bossRushComplete } from './ui-flow.js';
import { beginCampaignEnd, opById } from './ui-campaign.js';

const SPAWN_PER_FRAME = 2;

export function currentCampaignLevel() {
  if (!game.campaignOpId) return null;
  const op = opById(game.campaignOpId);
  return op ? (op.levels[game.campaignLevelIdx] || null) : null;
}
export function nextWave() {
  game.wave++;
  ownDice('wave ' + game.wave, sendWave);
}
function sendWave() {
  game.noDamageWave = true;   // arm the per-wave no-damage star tracker; damagePlayer clears it on a hit
  resetAwacs();
  if (game.campaignMode && game.campaignOpId) {
    const lvl = currentCampaignLevel();
    if (sortie.startPhase) game.noDamageWave = sortie.checkpoint.clean;
    startObjectives(lvl.objectives, game.wave);
    return;
  }
  const strike = isStrikeWave(game.wave, run.rules.groundWar);
  game.strikeWaveActive = strike;
  const m = composeWave({
    wave: game.wave, strike, difficulty: run.rules.difficulty,
    weatherSeed: run.seed,
    lockWeather: (player && player._weeklyEffects && player._weeklyEffects.lockWeather) || null,
    weeklyAces: (player && player._weeklyAces) || 0,
    weeklyWavePlan: (player && player._weeklyWavePlan) || null,
    countDelta: DIFFS[run.rules.difficulty].count,
    groundAllowed: groundSpawnsAllowed(game.wave, run.rules.groundWar),
    bossWaveNext: game.bossWaveNext,
    rivalDue: !strike && rivalDue(game.wave, run.lastRivalWave, run.rules.rivalEnabled),
    rng: dice,
  });
  game.bossWaveNext = m.bossWaveNext;
  game.lastWaveWasBoss = m.bossWaveActive;
  setWeather(m.weather);
  const _wCond = weatherLabel();
  if (m.strike) {
    showBanner(t('banner.strikeWave'));
    queueStrikeSite(game.wave);
    queueFighterWave(3);
    return;
  }
  queueFighterWave(m.fighters, m.formation);
  if (m.banner === 'boss') showBanner(t('banner.bossIncoming'));
  else if (m.banner === 'wildcard') showBanner(t('banner.wildcardWave'));
  else showBanner(_wCond ? tf('banner.wave', { n: game.wave }) + '  ·  ' + _wCond : tf('banner.wave', { n: game.wave }));
  if (m.boss) queueEnemy('boss');
  queueEnemy('ace', m.aces);
  if (m.rival) { run.lastRivalWave = game.wave; queueEnemy('rival'); }
  if (m.bomber) queueEnemy('bomber');
  if (m.droneSwarm) queueEnemy('drone', 1, { n: m.droneSwarm });   // one spawn brings the whole swarm
  queueEnemy('sam', m.ground);
}
export function processSpawnQueue(n) {
  while (n-- > 0 && pendingSpawns.length) pendingSpawns.shift()();
}

/* Enemies appear a few per frame, in the order they were queued. `opts` go to the enemy's own spawn. */
/** @param {KindId} id @param {any} [opts] */
export function queueEnemy(id, n = 1, opts) {
  for (let i = 0; i < n; i++) queueSpawn(() => spawnEnemy(id, opts));
}
export function queueSpawn(spawn) {
  const name = 'spawn ' + run.queued++;
  pendingSpawns.push(() => ownDice(name, spawn));
}
export function queueFighterWave(n, forceType) {
  if (n >= 3) queueSpawn(() => spawnFighterFormation(n, forceType));
  else queueEnemy('fighter', n);
}
export function queueStrikeSite(w, size) {
  let center = groundPoint(2000, 3200);
  { const lp = landPoint(player.group.position.x, player.group.position.z, 2000, 3400); if (lp) center = new THREE.Vector3(lp.x, terrainH(lp.x, lp.z), lp.z); }
  const small = size === 'outpost', big = size === 'fortified';
  const nSam = small ? 1 : (big ? 3 : 2) + Math.min(2, Math.floor(w / 10));
  const nAaa = small ? 1 : (big ? 3 : 2) + Math.min(2, Math.floor(w / 12));
  const nTruck = small ? 2 : 3 + Math.min(3, Math.floor(w / 8));
  const site = (kind, x, z, opts) => { groundAt(kind, x, z, opts).strikeSite = true; };
  queueSpawn(() => site('radar', center.x, center.z));
  if (big) queueSpawn(() => site('radar', center.x + rand(-160, 160), center.z + rand(-160, 160)));
  const ringN = nSam + nAaa;
  for (let i = 0; i < ringN; i++) {
    const kind = i < nSam ? 'sam' : 'aaa';
    const ang = (i / ringN) * TWO_PI + rand(-0.25, 0.25), r = rand(340, 560);
    queueSpawn(() => site(kind, center.x + Math.cos(ang) * r, center.z + Math.sin(ang) * r));
  }
  const cAng = rand(0, TWO_PI);
  const cDir = new THREE.Vector3(Math.cos(cAng), 0, Math.sin(cAng));
  for (let k = 0; k < nTruck; k++) {
    const off = 700 + k * 120;
    queueSpawn(() => site('truck', center.x + cDir.x * off + rand(-45, 45), center.z + cDir.z * off + rand(-45, 45), { dir: cDir, speed: 46 + w * 0.6 }));
  }
}

export function handleWaves(dt) {
  const aliveCombat = enemies.some(e => e.alive && (e.kind.holdsWave === 'strike' ? game.strikeWaveActive : e.kind.holdsWave));
  if (!game.betweenWaves) {
    // Don't declare the wave clear until the queue is empty — otherwise the frames between
    // nextWave() and the first fighter being built would look "enemy-free" and re-trigger clear.
    if (!aliveCombat && pendingSpawns.length === 0 && game.wave > 0 && !(mission && mission.status === 'active')) {
      if (game.noDamageWave) run.cleanWaves = (run.cleanWaves || 0) + 1;
      game.betweenWaves = true; game.waveTimer = 4; if (!game.campaignMode) showBanner(tf('banner.waveClear', { n: game.wave }));
      if (game.campaignMode) { beginCampaignEnd('win'); return; }
      // Tech-screen cadence (balance pass 2026-06): the shop opens on a cadence (skip wave 1, then every 2nd
      // wave + after any boss) so it stops ejecting the player from the dogfight every ~60-90s; RP banks in
      // player.tp between visits. When skipped, the waveTimer above auto-advances to the next wave.
      if (shouldOpenTechScreen(game.wave, game.lastWaveWasBoss)) openTechScreen();
    }
  } else if (!game.choosingUpgrade) {
    game.waveTimer -= dt;
    if (game.waveTimer <= 0) { game.betweenWaves = false; nextWave(); }
  }
  processSpawnQueue(SPAWN_PER_FRAME);
}

export function spawnBossRushBoss() {
  const kind = bossRushNext(game.bossRushIndex);
  if (!kind) return;
  ownDice('boss ' + game.bossRushIndex, () => spawnEnemy('boss'));
  game.bossRushIndex++;
  showBanner(tf('bossrush.wave', { n: game.bossRushIndex, total: BOSS_RUSH_TOTAL }));
}
export function handleBossRush(dt) {
  processSpawnQueue(SPAWN_PER_FRAME);
  if (bossRushDone(run.boss, BOSS_RUSH_TOTAL)) {
    if (game.state === 'playing') bossRushComplete();
    return;
  }
  if (!enemies.some(e => e.alive && e.kind.boss) && pendingSpawns.length === 0) {
    if (game.bossRushIndex < BOSS_RUSH_TOTAL) {
      game.betweenWaves = true; game.waveTimer -= dt;
      if (game.waveTimer <= 0) { game.waveTimer = 3; spawnBossRushBoss(); game.betweenWaves = false; }
    }
  }
}
