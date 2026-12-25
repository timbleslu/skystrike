/* SKYSTRIKE — state.js: what is happening in the game right now. Only state that several files change lives here.
   Anything one file changes belongs to that file; the player's saved choices are `settings` in prefs.js. */
import { seedDice } from './random.js';

/* ---------------- flags and timers ---------------- */

/* What one sortie starts from: an Endless run, a challenge or one campaign level. */
function freshFlight() {
  return {
    wave: 0,
    betweenWaves: true,
    waveTimer: 2.6,              // seconds until the next wave
    strikeWaveActive: false,
    bossWaveNext: 0,             // wave the next Endless boss is due on; 0 = not scheduled yet
    lastWaveWasBoss: false,      // opens the tech screen once the wave is clear
    bossRushIndex: 0,            // Boss Rush bosses sent so far
    noDamageWave: false,         // true until the player is hit; a clean wave counts in run.cleanWaves
    crateTimer: 9,
    /** The moment between winning or losing a level and its debrief. @type {{ kind: 'win' | 'fail', reason: string | null, t: number, frozen: boolean } | null} */
    campaignEnd: null,
    stealthBlown: false,         // cover blown, so the mission goes loud (ADR-0006)
    barrelRollCooldown: 0,
    barrelRollAnim: 0,           // seconds left of the roll in progress
    barrelRollRequest: false,    // set by a double-tap, cleared by combat.js
  };
}
export const game = {
  /** @type {'hangar' | 'playing' | 'dead'} */
  state: 'hangar',
  paused: false,
  choosingUpgrade: false,        // the tech screen is open
  camMode: 0,                    // index of CAM_NAMES
  lastDt: 0.016,                 // length of this frame in seconds
  bestScore: 0,
  // campaign
  campaignMode: false,           // a level is being flown
  /** @type {string | null} */
  campaignOpId: null,
  campaignLevelIdx: -1,
  /** Operation the live player belongs to; it survives from level to level. @type {string | null} */
  campaignPlayerOpId: null,
  ...freshFlight(),
};
export function resetFlight() { Object.assign(game, freshFlight()); }

/* ---------------- one of each: read them directly, replace them through the function ---------------- */

/* What the player's settings decide about a fight. In the Daily and the Weekly it is this, the same for everyone. */
export const SHARED_RULES = { difficulty: 1, groundWar: true, rivalEnabled: false, startWingman: true };

/* The run's counters, for grading, stars and achievements. A campaign operation is one run. */
function freshRun(mode = 'endless', seed = 1, rules = SHARED_RULES) {
  return {
    mode,
    seed,                        // everything the fight leaves to chance follows from it (random.js)
    rules,                       // the settings, or SHARED_RULES
    queued: 0, crates: 0,        // spawns and supply crates so far; each rolls its own dice
    time: 0,                     // seconds flown. Pausing stops it, so rules and in-flight timers read this, never the real clock
    shots: 0, hits: 0, missiles: 0, kills: 0, ground: 0, boss: 0, missions: 0, escortKills: 0,
    pMissiles: 0, pGunKills: 0, pFlares: 0, lastRivalWave: 0, damageTaken: 0, cleanWaves: 0,
    spawned: 0,                  // enemies that came, for the star that asks how many of them fell
    allyLosses: 0, spotted: 0, barrageHits: 0, coverBlown: 0,
    waveReached: 0, rivalLevel: 0, timeSecs: 0,      // filled in when the run is over
  };
}
export let run = freshRun();
/** @param {string} [mode] @param {number} [seed] @param {typeof SHARED_RULES} [rules] */
export function startRun(mode, seed, rules) { run = freshRun(mode, seed, rules); seedDice(run.seed); }

/** @type {Player | null} */
export let player = null;
/** @param {Player | null} p */
export function setPlayer(p) { player = p; }

/** @type {Mission | null} */
export let mission = null;
/** @param {Mission | null} m */
export function setMission(m) { mission = m; }

/** The campaign level in progress, or null. @type {Sortie | null} */
export let sortie = null;
/** @param {Sortie | null} s */
export function setSortie(s) { sortie = s; }

/* ---------------- everything in the air ---------------- */

/** @type {Enemy[]} */
export const enemies = [];
/** @type {Wingman[]} */
export const wingmen = [];
/** @type {Bullet[]} */
export const bullets = [];
/** @type {Missile[]} */
export const missiles = [];
/** @type {Flare[]} */
export const flares = [];
/** @type {Decoy[]} */
export const decoys = [];
/** @type {Loot[]} */
export const loots = [];
/** Spawns waiting their turn; a few run each frame, so a wave does not cause a hitch. @type {(() => void)[]} */
export const pendingSpawns = [];
/** The weather now. setWeather in weather.js changes it. */
export const weather = {
  type: 'clear',
  blend: 1,                      // 0..1, how far it has built up
  lockRangeMul: 1, lockSpeedMul: 1,
  fullLockRangeMul: 1,           // lockRangeMul down in the fog; it recovers as the player climbs out
};
