/* SKYSTRIKE — fight.js: one step of the fight. Nothing in here draws, plays a sound or touches the page, so a test can fly
   without a browser: it fills `pilot` (state.js), calls stepFlight and looks at what has changed. */
import { enemies, game, player, run } from './state.js';
import { stepWeather } from './weather.js';
import { updatePlayer } from './player.js';
import { updateEnemies } from './enemies/index.js';
import { updateMission } from './missions.js';
import { maybeSpawnCrate, updateBullets, updateDecoys, updateFlares, updateLoot, updateMissiles } from './combat.js';
import { handleBossRush, handleWaves } from './waves.js';
import { rangeRun, tickRange } from './range.js';
import { updateWingmen } from './wingmen.js';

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
  if (run.mode === 'bossRush') handleBossRush(dt);
  else handleWaves(dt);
  maybeSpawnCrate(dt);
}
