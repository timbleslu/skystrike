/* SKYSTRIKE — main.js: the game loop. stepFlight moves the fight on by one step; animate draws one picture. */
import { clamp } from './core.js';
import { enemies, game, player, run } from './state.js';
import { fadeFeedback } from './feedback.js';
import { audio } from './audio.js';
import { tickMusic } from './music.js';
import { camera, clock, drawWeather, drawWeatherOverlay, h2d, platform, renderFrame, seaMat, updatePlayerShadow, updateSunRig } from './engine.js';
import { stepWeather } from './weather.js';
import { updateParticles } from './effects.js';
import { updateRibbons } from './trails.js';
import { drawAhead, rememberPoses } from './smooth.js';
import { drawPlayer, drawThings } from './view.js';
import { updateEnemies } from './enemies/index.js';
import { updateMission } from './missions.js';
import { maybeSpawnCrate, updateBullets, updateDecoys, updateFlares, updateLoot, updateMissiles, updatePlayer } from './combat.js';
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

/* Combat Trance slows the world, but not the player's own flying and shooting. */
const worldSpeed = () => player.slow > 0 ? 0.4 : 1;

/* Moves the fight on by dt. The game always takes steps of 1/60 s, so a seed gives the same fight on every device. */
export function stepFlight(dt) {
  run.time += dt;
  const speed = worldSpeed(), worldDt = dt * speed;
  readFlightInput();
  stepWeather(worldDt);
  if (!game.campaignEnd?.frozen) updatePlayer(dt);
  tickTutorial();
  updateEnemies(worldDt);
  updateWingmen(worldDt);
  updateBullets(dt, speed);
  updateMissiles(dt, speed);
  updateFlares(worldDt);
  updateDecoys(dt);
  updateLoot(dt);
  for (let i = enemies.length - 1; i >= 0; i--) if (!enemies[i].alive) enemies.splice(i, 1);
  updateMission(worldDt);
  tickCampaignEnd(dt);
  if (rangeRun) return tickRange(dt);
  if (run.mode === 'bossRush') handleBossRush(dt);
  else handleWaves(dt);
  maybeSpawnCrate(dt);
}

const STEP = 1 / 60;
let ahead = 0;                         // seconds between the last step and now
/* The steps that are due: often one, none or two when screen and clock drift apart, three after a slow frame. */
function fly(dt) {
  ahead += dt;
  while (ahead > STEP - 1e-6 && game.state === 'playing' && !game.paused) {
    ahead -= STEP;
    rememberPoses();
    stepFlight(STEP);
  }
  if (ahead > STEP) ahead = 0;         // a step paused or ended the run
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
  const paused = game.paused;
  if (game.state === 'playing' && !paused) fly(dt);
  drawAhead(ahead / STEP, () => {
    if (seaMat) seaMat.uniforms.time.value = clock.elapsedTime;
    updateSunRig();
    if (!paused) draw(dt);
    renderFrame();
  });
}
/* Everything in the picture that moves with time and not only with the fight. */
function draw(dt) {
  const flying = game.state === 'playing', worldDt = flying ? dt * worldSpeed() : 0;
  drawThings(flying ? dt : 0, worldDt);
  if (game.state === 'hangar') {
    if (platform) platform.children[1].rotation.z += dt * 0.6;
  } else if (flying) {
    drawPlayer(dt);
    updateParticles(worldDt);
    updateCamera(dt);
    drawWeather(worldDt);
    updateRibbons(worldDt);
    updatePlayerShadow();
    audio.setEngineJet(player.jet && player.jet.id, player.throttle, clamp(player.speed / player.stats.maxSpeed, 0, 1));
    const hudView = hudViewState();
    drawHUD(hudView); drawRadar(); updateDom(dt, hudView);
    drawWeatherOverlay(h2d, dt);
    fadeFeedback(dt);
  } else if (game.state === 'dead') {
    updateParticles(dt); updateRibbons(dt);
    camera.updateMatrixWorld();
  }
}
