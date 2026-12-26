/* SKYSTRIKE — range.js: the training range. It uses the live flight model, weapons and hits; targets, score and clock are its own.
   What it shows is in ui-range.js. */
import { clamp, RANGE_PASS_SECONDS, RANGE_SECONDS, rangeScore, rangeStage, terrainH } from './core.js';
import { enemies, game, player, run } from './state.js';
import { fwdOf, UPV } from './vec.js';
import { cue, sound } from './cues.js';
import { removeEnemy } from './enemies/common.js';
import { droneKind } from './enemies/drone.js';
import { createEnemy } from './enemies/index.js';

/** The training flight, or null in every other mode. @type {{ pass: number, elapsed: number, hits: number, sweeps: number } | null} */
export let rangeRun = null;
export function beginRange() {
  rangeRun = { pass: 0, elapsed: 0, hits: 0, sweeps: 0 };
  game.betweenWaves = false;
  player.group.position.y = 2000;
  startRangePass();
}
export function endRange() { rangeRun = null; }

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
  if (r.elapsed + 1e-8 >= RANGE_SECONDS) cue.rangeOver();
  else if (r.elapsed + 1e-8 >= r.pass * RANGE_PASS_SECONDS) startRangePass();
}
