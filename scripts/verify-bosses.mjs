/* Every boss survives the one-hit effects that kill anything else: the AWACS strike, a missile fired while
   cloaked, a shield-break pulse and EXECUTIONER. Covers the wave boss and all four campaign bosses. */
import { launchGame, report } from './lib/boot.mjs';

const { page, boot, close } = await launchGame();
await boot();
const results = await page.evaluate(() => {
  settings.startWingman = false;
  startGame(settings.selectedJet);
  // Fires one missile the way a cloaked F-35 does and flies it into the target.
  const ambush = target => {
    const from = target.group.position.clone().add(new THREE.Vector3(0, 0, 200));
    const m = spawnMissile(from, new THREE.Vector3(0, 0, -1), target, false, 1);
    m.ambush = m.hardHome = true;
    for (let i = 0; i < 60 && target.alive && missiles.includes(m); i++) updateMissiles(1 / 60, 1);
  };
  const trial = spawn => {
    clearArenaEntities(); resetAwacs();
    player.execThresh = 0;
    const e = spawn();
    e.group.position.copy(player.group.position).add(new THREE.Vector3(0, 0, -400));
    const seen = { name: e.callsign || e.kind.id };
    seen.strikeSent = awacsAction('strike'); seen.afterStrike = e.alive; seen.callsSpent = awacsUses.strike;
    if (!e.alive) return seen;
    player.reactive = 60; reactivePulse(); seen.pulse = e.hp === e.maxHp;
    ambush(e); seen.afterAmbush = e.alive; seen.hurt = e.hp < e.maxHp;
    player.execThresh = 0.9; damageEnemy(e, 1, undefined, true); seen.afterExecute = e.alive;
    return seen;
  };
  const finals = OPERATIONS.flatMap(op => op.levels).filter(l => l.isBoss);
  const bosses = [() => spawnEnemy('boss'), ...finals.map(l => () => spawnEnemy('campaignBoss', l.boss))].map(trial);
  const fighter = trial(() => createEnemy('fighter', player.group.position));
  clearArenaEntities();
  const prey = createEnemy('fighter', player.group.position.clone().add(new THREE.Vector3(0, 0, -400)));
  ambush(prey);
  return { bosses, fighter, preyAlive: prey.alive };
});
await close();
const { bosses, fighter } = results;
report('bosses', [
  [`covers the wave boss and four campaign bosses (${bosses.map(b => b.name).join(', ')})`, bosses.length === 5],
  ...bosses.map(b => [`${b.name}: refuses the AWACS strike without spending the call`, b.afterStrike && !b.strikeSent && b.callsSpent === 0]),
  ...bosses.map(b => [`${b.name}: survives the pulse, a cloaked missile and EXECUTIONER`, b.pulse && b.afterAmbush && b.hurt && b.afterExecute]),
  ['an ordinary fighter still dies to the AWACS strike', fighter.strikeSent && !fighter.afterStrike && fighter.callsSpent === 1],
  ['an ordinary fighter still dies to a cloaked missile', !results.preyAlive],
]);
