/* Every enemy of js/enemies/index.js in the live game. It arrives, fights for a second while the HUD and radar draw it,
   pays and counts as its file says when shot down, and leaves nothing in the scene. The same for those that leave
   without being shot: a drone that hits or gives up, a bomber, a truck and the rival getting away.
   verify-range plays the training targets. */
import { launchGame, report } from './lib/boot.mjs';

const { page, boot, close } = await launchGame();
await boot();
const { kills, exits } = await page.evaluate(() => {
  startGame(settings.selectedJet);
  const arena = () => {
    clearArenaEntities();
    game.waveTimer = 999;
    run.kills = run.ground = run.boss = 0;
    Object.assign(player, { hp: player.maxHp, shield: player.maxShield, invuln: 0, combo: 0, streak: undefined });
    player.group.position.set(0, 3000, 0);
  };
  const isShown = e => !!lookOf(e) || !!e.group.parent || e.group.children.length > 0;
  const bossRow = OPERATIONS.flatMap(op => op.levels).find(level => level.boss).boss;
  const kills = Object.keys(KINDS).filter(id => !['rangeTarget', 'trainingDrone'].includes(id)).map(id => {
    arena();
    spawnEnemy(id, id === 'campaignBoss' ? bossRow : undefined);
    const e = enemies[0], { kind } = e;
    stepFrames(60);
    const flew = e.alive && isShown(e) && [...e.group.position, e.hp, e.speed].every(Number.isFinite);
    const shown = !!(HUD[kind.color] || /^\d+,\d+,\d+$/.test(kind.color)) && (kind.shapes?.() || []).every(shape => SHAPES[shape]);
    const score = player.score;
    player.combo = 0;
    killEnemy(e, true);
    const paid = player.score - score === kind.points, counted = ['kills', 'ground', 'boss'].every(counter => run[counter] === +kind.counts.includes(counter));
    stepFrames(1);
    return { id, flew, shown, paid, counted, left: isShown(e) };
  });

  const leave = (id, change, frames = 1) => {
    arena();
    const e = createEnemy(id, player.group.position.clone().add(new THREE.Vector3(0, 0, -900)));
    change(e);
    stepFrames(frames);
    return { gone: !enemies.includes(e) && !isShown(e), kills: run.kills + run.ground, hurt: player.shield + player.hp < player.maxShield + player.maxHp };
  };
  const level = rival.level;
  const exits = {
    ram: leave('drone', e => e.group.position.copy(player.group.position)),
    timeout: leave('drone', e => { e.droneLife = 0; }),
    bomber: leave('bomber', e => { e.spawnPos.x += 13000; }),
    truck: leave('truck', e => { e.group.position.x += 9000; }),
    rival: leave('rival', e => { e.hp = 1; e.group.position.x += 6000; }),
  };
  return { kills, exits: { ...exits, rivalGrew: rival.level === level + 1 } };
});
await close();
const all = (what, ok) => {
  const bad = kills.filter(kill => !ok(kill)).map(kill => kill.id);
  return [`${kills.length} enemies ${what}${bad.length ? ' (not: ' + bad.join(', ') + ')' : ''}`, kills.length > 15 && !bad.length];
};
report('enemies', [
  all('arrive and fight', kill => kill.flew),
  all('have a colour and an airframe that exist', kill => kill.shown),
  all('pay their points', kill => kill.paid),
  all('add to the right counters', kill => kill.counted),
  all('leave the scene when shot down', kill => !kill.left),
  ['a drone that hits the player hurts and disappears', exits.ram.gone && exits.ram.hurt],
  ['a drone that runs out of time disappears without harm', exits.timeout.gone && !exits.timeout.hurt],
  ['a bomber and a truck that get away disappear and pay nothing', [exits.bomber, exits.truck].every(exit => exit.gone && exit.kills === 0)],
  ['the rival who gets away disappears and comes back stronger', exits.rival.gone && exits.rival.kills === 0 && exits.rivalGrew],
]);
