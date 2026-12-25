/* SKYSTRIKE — main.js: the game loop. stepFlight moves the world by dt; animate draws one frame. */
import { clamp } from './core.js';
import { enemies, game, player, run } from './state.js';
import { audio } from './audio.js';
import { tickMusic } from './music.js';
import {
  camera, clock, cullDistantEnemies, drawWeatherOverlay, h2d, platform, renderFrame, seaMat, updateClouds, updatePlayerShadow, updateSunRig, updateWeather
} from './engine.js';
import { updateRibbons } from './trails.js';
import { tickEnemyStatus, updateEnemy } from './entities.js';
import { updateMission } from './missions.js';
import { maybeSpawnCrate, updateBullets, updateDecoys, updateFlares, updateLoot, updateMissiles, updateParticles, updatePlayer } from './combat.js';
import { handleBossRush, handleWaves } from './waves.js';
import { drawHUD, drawRadar } from './hud.js';
import { currentScreen } from './nav.js';
import { g, hudViewState, updateCamera, updateDom } from './ui-hud.js';
import { tickTutorial } from './tutorial.js';
import { drawPreview, syncManualBtn } from './ui-hangar.js';
import { tickCampaignEnd } from './ui-campaign.js';
import { readFlightInput } from './controls.js';
import { rangeRun, tickRange } from './range.js';
import { updateWingmen } from './wingmen.js';

// One simulation step for live flight, campaign checks and screenshot tooling.
// Combat Trance slows the world. Controls, campaign outro timers and friendly shots use real dt.
export function stepFlight(dt) {
  run.time += dt;
  const speed = player?.slow > 0 ? 0.4 : 1;
  const worldDt = dt * speed;
  readFlightInput();
  updateWeather(worldDt);
  if (!game.campaignEnd?.frozen) updatePlayer(dt);
  tickTutorial();
  for (const enemy of enemies) {
    if (!enemy.alive) continue;
    tickEnemyStatus(enemy, worldDt);
    if (enemy.alive) updateEnemy(enemy, worldDt);
  }
  cullDistantEnemies();
  updateWingmen(worldDt);
  updateBullets(dt, speed);
  updateMissiles(dt, speed);
  updateFlares(worldDt);
  updateDecoys(dt);
  updateLoot(dt);
  updateParticles(worldDt);
  for (let i = enemies.length - 1; i >= 0; i--) if (!enemies[i].alive) enemies.splice(i, 1);
  updateMission(worldDt);
  tickCampaignEnd(dt);
  if (rangeRun) tickRange(dt);
  else {
    if (run.mode === 'bossRush') handleBossRush(dt);
    else handleWaves(dt);
    maybeSpawnCrate(dt);
  }
  return worldDt;
}

let hangarCoverT = 0;
export function animate() {
  requestAnimationFrame(animate);
  syncManualBtn();
  const dt = Math.min(clock.getDelta(), 0.05); game.lastDt = dt;
  audio.tickAmbience();  // fade out the engine and rain before paused or covered frames return
  tickMusic();
  // the hangar is an opaque full-viewport panel — once its 0.5s fade-in is done nothing behind it is visible,
  // so skip the world sim + draw (the first frames still draw, which also compiles the scene's shaders at boot)
  const hangarVisible = game.state === 'hangar' && !g('hangar').classList.contains('hide');
  if (hangarVisible) drawPreview();
  const covered = hangarVisible && currentScreen === 'hangar';
  if (!covered) hangarCoverT = 0; else if (!hangarCoverT) hangarCoverT = performance.now();
  if (covered && performance.now() - hangarCoverT > 600) return;
  if (seaMat) seaMat.uniforms.time.value = clock.elapsedTime;
  updateSunRig();
  if (game.paused) { renderFrame(); return; }
  updateClouds(dt);

  if (game.state === 'hangar') {
    if (platform) platform.children[1].rotation.z += dt * 0.6;
  } else if (game.state === 'playing') {
    const worldDt = stepFlight(dt);
    if (rangeRun && game.state !== 'playing') { renderFrame(); return; }
    updateCamera(dt);
    updateRibbons(worldDt);
    updatePlayerShadow();
    audio.setEngineJet(player.jet && player.jet.id, player.throttle, clamp(player.speed / player.stats.maxSpeed, 0, 1));
    const hudView = hudViewState();
    drawHUD(hudView); drawRadar(); updateDom(dt, hudView);
    drawWeatherOverlay(h2d, dt);
  } else if (game.state === 'dead') {
    updateParticles(dt); updateRibbons(dt);
    camera.updateMatrixWorld();
  }
  renderFrame();
}
