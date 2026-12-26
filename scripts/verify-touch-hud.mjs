/* A phone's screen at the busiest moment of a fight: on every size, in every language and button layout, nothing covers anything else
   and nothing lies under the notch. */
import { launchGame, report } from './lib/boot.mjs';
import { crowded, PHONE, resize, SIZES } from './lib/screen.mjs';

const { page, boot, shoot, close } = await launchGame({ device: PHONE });
await boot();
await page.evaluate(() => {
  dispatchEvent(new Event('touchstart'));   // the first touch switches the buttons on
  settings.devUnlockAll = true;
  settings.special2Id = 'f22';
  startGame(1, 'endless', { seed: 3 });
  setWeather('storm');
  spawnEnemy('boss');
  stepFrames(5);
});
const checks = [];
for (const [n, size] of Object.keys(SIZES).entries()) {
  await resize(page, size);
  const found = new Set();
  for (const lang of ['EN', 'ZH', 'KO']) for (const layout of ['right', 'left', 'compact']) {
    await page.evaluate(([lang, layout]) => {
      changeSetting('lang', lang);
      changeSetting('buttonLayout', layout);
      Object.assign(player, { hp: player.maxHp, invuln: 9, score: 1234560, tp: 1234, combo: 12, stealthField: 9 });
      player.streak = { count: 14, mult: 2.5, t: run.time, tierUp: false };
      game.wave = 12;
      setMission(startMission('intercept', 12));
      clearComms();
      stage.wave(12);
      stage.radio('ovl', 'comms.gen.assetCritical', { hp: 34 });
      stepFrames(3);
      g('w_pull').classList.add('show');
    }, [lang, layout]);
    for (const pair of await crowded(page)) found.add(`${pair} (${lang} ${layout})`);
  }
  await shoot(`touch-hud-${n}.png`);
  checks.push([`${size}: nothing in the way${[...found].map(pair => '\n         ' + pair).join('')}`, !found.size]);
}
await close();
report('touch-hud', checks);
