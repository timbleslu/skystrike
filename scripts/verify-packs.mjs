/* Content packs and formations in the live game: packs merge at load, a built-in and a pack formation hold
   their slots through the real spawn and steering code, and the weekly run flies the pack's wave plan.
   Pictures: packs-vee.png, packs-diamond.png. */
import { launchGame, report } from './lib/boot.mjs';

const { page, boot, shoot, close } = await launchGame({ viewport: { width: 1280, height: 800 } });
await boot();
const checks = [];

const merge = await page.evaluate(() => ({
  applied: packRuntime.applied.length, rejected: packRuntime.rejected,
  formations: Object.keys(FORMATIONS),
  modPool: packRuntime.modPool.length, wavePatterns: packRuntime.wavePatterns.length,
  week: weeklyThisWeek().mods.map(id => ({ inPool: packRuntime.modPool.some(m => m.id === id), named: t('weekly.mod.' + id) !== 'weekly.mod.' + id })),
}));
const wanted = ['vee', 'wall', 'echelon', 'pincer', 'diamond', 'spear', 'phalanx', 'column'];
checks.push(
  ['all 3 shipped packs applied, none rejected', merge.applied === 3 && !merge.rejected.length],
  ['4 built-in and 4 pack formations available', wanted.every(k => merge.formations.includes(k))],
  ['9 weekly modifiers and 2 wave patterns registered', merge.modPool === 9 && merge.wavePatterns === 2],
  ['this week draws 2 named modifiers from the extended pool', merge.week.length === 2 && merge.week.every(m => m.inPool && m.named)],
);

// Parks the player and flies the formation for four simulated seconds. The player's escorts shoot back, so
// the jets are kept alive: this measures steering, not survival.
for (const [type, count] of [['vee', 5], ['diamond', 4]]) {
  const r = await page.evaluate(({ count, type }) => {
    let seed = 7;
    Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    settings.opMode = false;
    startGame(0);
    const parked = player.group.position.clone();
    pendingSpawns.length = 0; enemies.length = 0;
    const leader = spawnFighterFormation(count, type);
    const followers = enemies.filter(e => e.formation);
    const spawned = [enemies.length, followers.length, followers.every(f => f.formation.type === type), !leader.formation];
    const right = new THREE.Vector3(), slot = new THREE.Vector3(), forward = new THREE.Vector3();
    const worstSlotError = () => {
      fwdQ(leader.logicQuat, forward);
      right.copy(forward).cross(UPV).normalize();
      return Math.max(...followers.map(f => {
        const off = f.formation ? f.formation.offset : { x: 0, z: 0 };
        slot.copy(leader.group.position).addScaledVector(right, off.x).addScaledVector(forward, -off.z);
        return slot.distanceTo(f.group.position);
      }));
    };
    const settled = [];
    for (let i = 0; i < 240; i++) {
      for (const jet of enemies) jet.hp = 1e9;
      player.hp = 1e9; player.invuln = 999;
      player.group.position.copy(parked);
      stepFlight(1 / 60);
      if (i > 120) settled.push(worstSlotError());
    }
    let diameter = 0;
    const jets = [leader, ...followers];
    for (const a of jets) for (const b of jets) diameter = Math.max(diameter, a.group.position.distanceTo(b.group.position));
    const center = new THREE.Vector3();
    for (const e of jets) center.addScaledVector(e.group.position, 1 / jets.length);
    dirToQuat(center.sub(parked).normalize(), player.group.quaternion);   // point the camera at them for the picture
    stepFrames(1);
    return {
      spawned, diameter,
      holding: jets.every(e => e.alive) && followers.every(f => f.formation),
      slotError: settled.reduce((sum, err) => sum + err, 0) / settled.length,
      leaderDist: leader.group.position.distanceTo(parked), engageRange: FORMATIONS[type].engageRange,
    };
  }, { count, type });
  await shoot(`packs-${type}.png`);
  checks.push(
    [`${type}: one leader and ${count - 1} followers spawn`, r.spawned.join() === [count, count - 1, true, true].join()],
    [`${type}: still flying together, outside engage range (${Math.round(r.leaderDist)})`, r.holding && r.leaderDist > r.engageRange],
    [`${type}: followers sit near their slots (mean worst error ${Math.round(r.slotError)} < 200)`, r.slotError < 200],
    [`${type}: tight group (${Math.round(r.diameter)} across, under 1500)`, r.diameter < 1500],
  );
}

const weekly = await page.evaluate(() => {
  returnToHangar();
  startWeekly();
  pendingSpawns.length = 0; enemies.length = 0;
  nextWave();
  processSpawnQueue(99);
  const followers = enemies.filter(e => e.formation);
  return {
    plan: player._weeklyWavePlan && player._weeklyWavePlan.pattern[0],
    fighters: enemies.filter(e => e.type === 'fighter' && !e.elite).length,
    followers: followers.length, type: followers[0] && followers[0].formation.type,
  };
});
checks.push(
  ['the weekly run carries a wave plan', !!weekly.plan],
  [`its first wave has the planned ${weekly.plan?.n} fighters`, weekly.fighters === weekly.plan?.n],
  ['and the planned formation', !weekly.plan?.formation || (weekly.type === weekly.plan.formation && weekly.followers === weekly.plan.n - 1)],
);

await close();
report('packs', checks);
