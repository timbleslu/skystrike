/* Enemy defence in the live game: a fighter with flares drops one under missile threat and the flare fools
   the missile; with none left it breaks away instead. Bosses carry no flares. Picture: evade-flare.png. */
import { launchGame, report } from './lib/boot.mjs';

const { page, boot, shoot, close } = await launchGame();
await boot();
const flare = await page.evaluate(() => {
  applyTimeOfDay(1);
  startGame(settings.selectedJet);
  pendingSpawns.length = 0;
  const forward = fwdOf(player.group, new THREE.Vector3());
  const foe = window.foe = createEnemy('fighter', player.group.position.clone().addScaledVector(forward, 900));
  const stock = foe.flares;
  // Holds the fighter ahead of the player with one of the player's missiles closing on it.
  window.threaten = () => {
    const ahead = fwdOf(player.group, new THREE.Vector3()), from = player.group.position;
    foe.group.position.copy(from).addScaledVector(ahead, 260);
    foe.speed = 0; foe.hp = 1e9; player.invuln = 9;
    const missile = missiles.find(m => !m.enemy && m.target === foe) || spawnMissile(from, ahead, foe, false, 1);
    missile.mesh.position.copy(from).addScaledVector(ahead, 110);
    missile.armed = 5; missile.life = 6;
    return missile;
  };
  foe.flares = 3; foe._evadeLast = undefined; foe._evadeBreakT = 0;
  let dropped = false, fooled = false;
  const roll = Math.random;
  Math.random = () => 0.3;   // under the 45% chance that a flare works
  for (let i = 0; i < 240 && !fooled; i++) {
    const missile = threaten();
    stepFlight(1 / 60);
    dropped ||= flares.some(f => f.owner === 'enemy');
    fooled = missile.decoy?.owner === 'enemy';
  }
  Math.random = roll;
  stepFrames(1);
  return { stock, dropped, fooled, left: foe.flares };
});
await shoot('evade-flare.png');
const empty = await page.evaluate(() => {
  foe.flares = 0; foe._evadeLast = -1e9; foe._evadeBreakT = 0; foe._jinkT = 0;
  threaten();
  applyEvade(foe, 1 / 60);
  const boss = createEnemy('boss', player.group.position.clone().add(new THREE.Vector3(0, 0, -4000)));
  return { breakTime: foe._evadeBreakT, jink: foe._jinkT, left: foe.flares, boss: boss.flares };
});
await close();
report('evade', [
  ['a fighter spawns with flares', flare.stock >= 1],
  [`it drops one under missile threat (3 to ${flare.left})`, flare.dropped && flare.left < 3],
  ['the flare fools the missile', flare.fooled],
  ['with none left it breaks away hard', empty.breakTime > 0 && empty.jink > 0 && empty.left === 0],
  ['a boss carries no flares', empty.boss === 0],
]);
