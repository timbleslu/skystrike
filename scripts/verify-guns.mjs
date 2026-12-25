/* The cannon in the live game. Aim: the same shots hit at any frame rate. Heat: firing heats the gun until it
   locks, a locked gun fires nothing, and it re-arms once cool. heat.test.js and hits.test.js cover the
   numbers; this checks the gun obeys them. Picture: overheat-gauge.png. */
import { launchGame, report } from './lib/boot.mjs';

const { page, boot, shoot, close } = await launchGame();
await boot();
const r = await page.evaluate(() => {
  startGame(settings.selectedJet);
  pendingSpawns.length = 0;
  const step = () => { player.hp = 1e9; player.invuln = 9; player.group.position.y = 2500; stepFlight(1 / 60); };
  const holdUntil = done => { let steps = 0; while (!done() && steps < 3600) { step(); steps++; } return steps / 60; };
  const seen = { cold: player.gunHeat || 0 };
  touchBtns.gun = true;
  seen.lockSeconds = holdUntil(() => player.gunLocked);
  seen.lockHeat = player.gunHeat;
  const shots = run.shots;
  for (let i = 0; i < 8; i++) step();
  seen.firedWhileLocked = run.shots - shots; seen.stillLocked = player.gunLocked;
  touchBtns.gun = false;
  seen.coolSeconds = holdUntil(() => !player.gunLocked);
  seen.rearmHeat = player.gunHeat;
  player.gunHeat = 0.8;
  stepFrames(1);
  return seen;
});
await shoot('overheat-gauge.png');
// 120 bursts at a fighter dead ahead, from varied ranges so rounds land at every point of a step.
const accuracy = await page.evaluate(() => [60, 30, 20].map(fps => {
  clearArenaEntities();
  player.group.position.set(0, 3000, 0); player.group.quaternion.identity(); player.vel.set(0, 0, -300);
  const e = createEnemy('fighter', player.group.position);
  e.hp = e.maxHp = 1e12;
  run.shots = run.hits = 0; player.bullets = player.maxBullets = 1e9; player.gunLocked = false;
  for (let n = 0; n < 120; n++) {
    e.group.position.set(0, 3000, -(700 + (n * 37.31) % 900));
    player.gunCd = 0;
    fireGun();
    for (let i = 0; i < 1.4 * fps && bullets.length; i++) updateBullets(1 / fps, 1);
  }
  return Math.round(100 * run.hits / run.shots);
}));
await close();
report('guns', [
  [`shots at a target dead ahead hit ${accuracy.join('%, ')}% of the time at 60, 30 and 20 fps`, accuracy.every(pct => pct === 100)],
  [`the gun starts cold and locks near full heat after ${r.lockSeconds.toFixed(1)} s of fire`, r.cold < 0.05 && r.lockSeconds < 60 && r.lockHeat >= 0.9],
  ['a locked gun fires nothing', r.stillLocked && r.firedWhileLocked === 0],
  [`it re-arms below 35% heat after ${r.coolSeconds.toFixed(1)} s`, r.coolSeconds < 60 && r.rearmHeat < 0.35],
]);
