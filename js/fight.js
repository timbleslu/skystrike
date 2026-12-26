/* SKYSTRIKE — fight.js: how a fight starts, and one step of it. Neither this file nor any it uses draws, plays a sound or touches the
   page, so a test can fly without a browser: start a fight, fill `pilot` (state.js), call stepFlight, look at what has changed. */
import { captureSnapshot, floorH, isEquippableSpecial, terrainH } from './core.js';
import { JETS } from './roster.js';
import { settings } from './prefs.js';
import {
  bullets, decoys, enemies, flares, game, loots, missiles, pendingSpawns, player, resetFlight, run, setMission, setSortie, SHARED_RULES, startRun, wingmen
} from './state.js';
import { refillAmmo } from './upgrades.js';
import { resetWeather, setWeather, stepWeather } from './weather.js';
import { applyWeekly, createPlayer, updatePlayer } from './player.js';
import { clearLocks } from './enemies/common.js';
import { updateEnemies } from './enemies/index.js';
import { applyMetaPerks, levelConds, snapshotRunCounters, unlockedJetIds } from './meta.js';
import { opById } from './opmap.js';
import { clearAllies, updateMission } from './missions.js';
import { maybeSpawnCrate, resetAwacs, updateBullets, updateDecoys, updateFlares, updateLoot, updateMissiles } from './combat.js';
import { handleBossRush, handleWaves } from './waves.js';
import { beginRange, endRange, rangeRun, tickRange } from './range.js';
import { beginLessons, endLessons, lessonRun, tickLessons } from './lessons.js';
import { specialSlot } from './specials.js';
import { spawnWingman, updateWingmen } from './wingmen.js';

/* ---------------- how it starts ---------------- */

/* Takes everything out of the sky. The player stays. */
export function clearSky() {
  if (player) for (const e of enemies) clearLocks(e);
  for (const list of [enemies, wingmen, bullets, missiles, flares, decoys, loots, pendingSpawns]) list.length = 0;
  clearAllies();
  setMission(null);
  endRange();
  endLessons();
  game.campaignEnd = null;
}

/* A new run in jet number `index` of the roster, with everything the player owns and has chosen for it. In the Daily and the Weekly
   (`week`: its modifiers) the rules are the same for everyone, in Boss Rush and on the training range the jet is. */
export function startFight(index, mode, seed, week) {
  clearSky();
  resetFlight();
  startRun(mode, seed, mode === 'daily' || mode === 'weekly' ? SHARED_RULES : settings);
  resetWeather();
  resetAwacs();
  createPlayer(index);
  if (mode !== 'bossRush' && mode !== 'range') applyMetaPerks(player);
  if (isEquippableSpecial(settings.special2Id, unlockedJetIds(), JETS, player.jet.id)) player.special2 = specialSlot(settings.special2Id);
  if (mode === 'weekly') applyWeekly(player, week);
  if (mode === 'range') beginRange();
  else if (mode === 'lessons') beginLessons();
  else if (mode !== 'campaign' && run.rules.startWingman) spawnWingman();
}

/* A campaign level from its start, or from a checkpoint reached before. The operation is one run: startFight comes before its first level. */
/** @param {string} opId @param {number} index @param {Sortie['checkpoint']} [checkpoint] */
export function startLevel(opId, index, checkpoint = null) {
  const level = opById(opId).levels[index];
  const { phase, elapsed, noSupport, squadronNext, counters } = checkpoint || { phase: 0, elapsed: 0, noSupport: !!level.noSupport, squadronNext: 0, counters: {} };
  clearSky();
  resetFlight();
  Object.assign(game, { campaignMode: true, campaignOpId: opId, campaignLevelIdx: index, waveTimer: 1.4 });
  setSortie({
    snapshot: captureSnapshot(player), base: snapshotRunCounters(run), checkpoint, conditions: levelConds(level),
    startPhase: phase, elapsed, noSupport, squadronNext,
  });
  Object.assign(run, counters);
  setWeather(level.weather);
  readyJet();
  // Approach over the bay. The normal ridge launch is already ~650 m over radar.
  const first = level.objectives?.[phase];
  if (first?.type === 'PENETRATE') player.group.position.set(0, floorH(0, 1800) + Math.min(180, first.ceiling * 0.65), 1800);
  if (run.rules.startWingman) spawnWingman();
}
/* Back at the launch point, repaired and loaded, with nothing switched on. Upgrades stay. */
function readyJet() {
  const { group, vel, stats, special, special2 } = player;
  group.position.set(0, terrainH(0, 3200) + 950, 3200);
  group.quaternion.identity();
  vel.set(0, 0, -1);
  Object.assign(player, {
    speed: stats.minSpeed * 1.5, throttle: 0.6, pitchRate: 0, yawRate: 0, rollRate: 0, barrelRoll: null,
    hp: player.maxHp, shield: player.maxShield, combo: 0, comboTimer: 0,
    gunCd: 0, missileCd: 0, flareCd: 0, gunHeat: 0, gunLocked: false, firingT: 0,
    lockedTarget: null, lockTarget: null, lockProgress: 0,
    invuln: 0, jammer: 0, slow: 0, overdrive: 0, empBurst: 0, stealthField: 0, vectorSurge: 0,
  });
  special.cd = special2.cd = 0;
  refillAmmo(player);
  resetAwacs();
}

/* ---------------- one step ---------------- */

/* The fight always moves in steps of this many seconds, so a seed gives the same fight on every device. */
export const STEP = 1 / 60;

/* Combat Trance slows the world, but not the player's own flying and shooting. */
export const worldSpeed = () => player.slow > 0 ? 0.4 : 1;

/* Moves the fight on by dt. */
export function stepFlight(dt = STEP) {
  run.time += dt;
  const speed = worldSpeed(), worldDt = dt * speed;
  stepWeather(worldDt);
  if (!game.campaignEnd?.frozen) updatePlayer(dt);
  updateEnemies(worldDt);
  updateWingmen(worldDt);
  updateBullets(dt, speed);
  updateMissiles(dt, speed);
  updateFlares(worldDt);
  updateDecoys(dt);
  updateLoot(dt);
  for (let i = enemies.length - 1; i >= 0; i--) if (!enemies[i].alive) enemies.splice(i, 1);
  updateMission(worldDt);
  if (rangeRun) return tickRange(dt);
  if (lessonRun) return tickLessons(dt);
  if (run.mode === 'bossRush') handleBossRush(dt);
  else handleWaves(dt);
  maybeSpawnCrate(dt);
}
