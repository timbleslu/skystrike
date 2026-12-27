/* Weekly challenge in the live game: quick flight names this week's two modifiers, and a launched run applies
   them. Every modifier is also checked on its own, so the result does not depend on the current week.
   Picture: weekly.png. */
import { launchGame, report } from './lib/boot.mjs';

const { page, boot, shoot, close } = await launchGame({ viewport: { width: 1280, height: 800 } });
await boot();
const card = await page.evaluate(() => {
  goTo('quick');
  document.querySelector('[data-mode=weekly]').click();
  const names = weeklyThisWeek().mods.map(id => t('weekly.mod.' + id));
  return { names, note: g('quickText').textContent, jet: g('quickFly').textContent };
});
await shoot('weekly.png');
const run1 = await page.evaluate(() => {
  g('quickFly').click();
  return { jet: player.jet.code, state: game.state, mode: run.mode, mods: player._weeklyMods.join(), wanted: weeklyThisWeek().mods.join() };
});
const effects = await page.evaluate(() => {
  const applied = {
    stormFront: () => weather.type === 'storm',
    noFlares: () => player.maxFlares === 0 && player.flares === 0,
    noMissiles: () => player.maxMissiles === 0 && player.missiles === 0,
    doubleAces: () => player._weeklyAces >= 1,
    heavyWing: () => player.turnMul > 0 && player.turnMul < 1,
    fogBank: () => weather.type === 'fog',
    lastFlare: () => player.maxFlares <= 1 && player.flares <= 1,
    oneShot: () => player.maxMissiles <= 1 && player.missiles <= 1,
    aceSeason: () => player._weeklyAces >= 2,
  };
  return packRuntime.modPool.map(({ id }) => {
    returnToHangar();
    startGame(settings.selectedJet, 'weekly', { seed: 1, mods: [id], wavePlan: null });
    nextWave();
    return [id, applied[id] ? applied[id]() : false];
  });
});
await close();
report('weekly', [
  [`its button names the jet of the week (${card.jet})`, card.jet.includes(run1.jet)],
  [`the page names both modifiers (${card.names.join(', ')})`, card.names.every(name => card.note.includes(name))],
  ['no raw text keys or placeholders on it', !/weekly\.mod\.|\{/.test(card.note)],
  ['launching starts a weekly run with this week\'s modifiers', run1.state === 'playing' && run1.mode === 'weekly' && run1.mods === run1.wanted],
  ...effects.map(([id, works]) => [`modifier ${id} takes effect`, works]),
]);
