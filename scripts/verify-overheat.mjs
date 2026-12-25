/* Gun heat in the live game: firing heats the gun until it locks, a locked gun fires nothing, and it
   re-arms once cool. heat.test.js covers the numbers; this checks the gun obeys them.
   Picture: overheat-gauge.png. */
import { launchGame, report } from './lib/boot.mjs';

const { page, boot, shoot, close } = await launchGame();
await boot();
const r = await page.evaluate(() => {
  startGame(selectedJet);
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
await close();
report('overheat', [
  [`the gun starts cold and locks near full heat after ${r.lockSeconds.toFixed(1)} s of fire`, r.cold < 0.05 && r.lockSeconds < 60 && r.lockHeat >= 0.9],
  ['a locked gun fires nothing', r.stillLocked && r.firedWhileLocked === 0],
  [`it re-arms below 35% heat after ${r.coolSeconds.toFixed(1)} s`, r.coolSeconds < 60 && r.rearmHeat < 0.35],
]);
