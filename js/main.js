/* SKYSTRIKE — main.js: the game loop. It lets the fight take the steps that are due (fight.js) and draws one picture. */
import { clamp } from './core.js';
import { game, player } from './state.js';
import { fadeFeedback } from './feedback.js';
import { audio } from './audio.js';
import { tickMusic } from './music.js';
import { camera, clock, drawWeather, drawWeatherOverlay, fitSharpness, h2d, renderFrame, seaMat, updatePlayerShadow, updateSunRig } from './engine.js';
import { updateParticles } from './effects.js';
import { updateRibbons } from './trails.js';
import { drawAhead, rememberPoses } from './smooth.js';
import { drawPlayer, drawThings } from './view.js';
import { STEP, stepFlight, worldSpeed } from './fight.js';
import { drawHUD, drawRadar } from './hud.js';
import { updateCamera } from './camera.js';
import { hudViewState, updateDom } from './ui-hud.js';
import { drawMenus } from './ui-shell.js';
import { tickEnding } from './ui-campaign.js';
import { readPilot } from './controls.js';

let ahead = 0;                         // seconds between the last step and now
/* The steps that are due: often one, none or two when screen and clock drift apart, three after a slow frame. */
function fly(dt) {
  ahead += dt;
  while (ahead > STEP - 1e-6 && game.state === 'playing' && !game.paused) {
    ahead -= STEP;
    rememberPoses();
    readPilot();
    stepFlight(STEP);
    tickEnding(STEP);
  }
  if (ahead > STEP) ahead = 0;         // a step paused or ended the run
}

export function animate() {
  requestAnimationFrame(animate);
  const passed = clock.getDelta(), dt = Math.min(passed, 0.05); game.lastDt = dt;
  audio.tickAmbience();  // fade out the engine and rain before paused frames return
  tickMusic();
  if (!drawMenus(dt)) return;            // the world behind the menus stays as it was drawn
  const paused = game.paused;
  if (game.state === 'playing' && !paused) { fly(dt); fitSharpness(passed); }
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
  if (flying) {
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
