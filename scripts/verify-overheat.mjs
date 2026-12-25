/* Gun overheat, end to end against the live game: heat rises under fire, locks at 1.0, gates the gun,
   then cools and re-arms below the 0.35 threshold. The simulation is stepped at a fixed 1/60 s, so the
   result does not depend on how fast this machine renders. Picture: overheat-check-gauge.png. */
import { launchGame, bootToHangar } from './lib/boot.mjs';

const { page, port, shoot, close } = await launchGame();
let failed = false;
const check = (ok, message) => { console.log((ok ? '  ok   - ' : '  FAIL - ') + message); if (!ok) failed = true; };
page.on('pageerror', e => check(false, 'page error: ' + e.message));
await bootToHangar(page, { port, continueWait: 400 });

const r = await page.evaluate(() => {
  const DT = 1 / 60, LIMIT = 60 / DT;
  const step = (count = 1) => {
    for (let i = 0; i < count; i++) {
      player.hp = 1e9; player.invuln = 1e4;
      if (player.group.position.y < 800) player.group.position.y = 2000;
      stepFlight(DT);
    }
  };
  const seen = {};
  startGame(selectedJet);
  player.group.position.y = 2500;
  step(30);
  seen.hasGun = !player.noCannon;
  seen.startHeat = player.gunHeat;

  touchBtns.gun = true;
  let steps = 0;
  for (; steps < LIMIT && !player.gunLocked; steps++) {
    step();
    if (player.gunHeat > 0.2) seen.rose = true;
  }
  seen.locked = player.gunLocked; seen.lockHeat = player.gunHeat; seen.lockSeconds = steps * DT;
  const shotsAtLock = run.shots;
  step(8);
  seen.staysLocked = player.gunLocked; seen.gated = run.shots === shotsAtLock;

  touchBtns.gun = false;
  let previous = player.gunHeat;
  for (steps = 0; steps < LIMIT && player.gunLocked; steps++) {
    step();
    if (player.gunHeat < previous) seen.decayed = true;
    previous = player.gunHeat;
  }
  seen.rearmed = !player.gunLocked; seen.rearmHeat = player.gunHeat; seen.coolSeconds = steps * DT;
  player.gunHeat = 0.8;
  return seen;
});

check(r.hasGun, 'default jet has a gun');
check(r.startHeat < 0.05, 'gun starts cold');
check(r.rose, 'heat rises under continuous fire');
check(r.locked && r.lockHeat >= 0.9, `gun locks near full heat (after ${r.lockSeconds.toFixed(1)} s of fire)`);
check(r.staysLocked && r.gated, 'no shots leave the gun while it is locked');
check(r.decayed, 'heat falls after releasing fire');
check(r.rearmed && r.rearmHeat < 0.35, `gun re-arms below 0.35 (after ${r.coolSeconds.toFixed(1)} s)`);

await page.waitForTimeout(150);
await shoot('overheat-check-gauge.png');
const gauge = await page.evaluate(() => player.gunHeat);
check(gauge > 0.5 && gauge < 1, 'heat gauge is partly filled for the screenshot');

await close();
if (failed) { console.error('verify-overheat: FAILED'); process.exit(1); }
console.log('verify-overheat: PASS');
