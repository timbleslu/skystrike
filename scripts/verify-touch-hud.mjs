/* A phone's screen at the busiest moment of a fight: on every size, in every language, button layout and amount of detail, nothing covers
   anything else and nothing lies under the notch. */
import { launchGame, report } from './lib/boot.mjs';
import { crowded, PHONE, resize, SIZES } from './lib/screen.mjs';

const { page, boot, shoot, close } = await launchGame({ device: PHONE });
await boot();
await page.emulateMedia({ reducedMotion: 'reduce' });
await page.evaluate(() => {
  dispatchEvent(new Event('touchstart'));   // the first touch switches the buttons on
  settings.devUnlockAll = true;
  settings.special2Id = 'f22';
  startGame(1, 'endless', { seed: 3 });
  setWeather('storm');
  spawnEnemy('boss');
  stepFrames(5);
});
// Chinese and Korean are written in a font of the device. This is a wide one: what fits in it fits in the others.
await page.evaluate(() => document.documentElement.style.setProperty('--text', "'DejaVu Sans',Verdana"));
const LOOKS = ['EN', 'ZH', 'KO'].flatMap(lang => ['right', 'left', 'compact'].flatMap(layout => ['standard', 'full'].map(detail => ({ lang, layout, detail }))));
const checks = [];
for (const [n, size] of Object.keys(SIZES).entries()) {
  await resize(page, size);
  const found = new Set();
  for (const look of LOOKS) {
    await page.evaluate(({ lang, layout, detail }) => {
      changeSetting('lang', lang);
      changeSetting('buttonLayout', layout);
      changeSetting('hudDetail', detail);
      Object.assign(player, { hp: player.maxHp, invuln: 9, score: 1234560, tp: 1234, combo: 12, stealthField: 9 });
      player.streak = { count: 14, mult: 2.5, t: run.time, tierUp: false };
      game.wave = 12;
      setMission(startMission('intercept', 12));
      clearComms();
      stage.radio('ovl', 'comms.gen.assetCritical', { hp: 34 });
      stepFrames(3);
      for (const id of ['w_pull', 'w_missile']) g(id).classList.add('show');
      const words = { name: 'VALKYRIE', lvl: 12, n: 12, rp: 1234, hp: 34, cs: meta.callsign || t('comms.defaultCs') };
      const longest = (kind, parts) => Object.keys(I18N.EN).filter(key => key.startsWith(kind)).flatMap(key => parts(tf(key, words))).reduce((a, b) => letters(a) >= letters(b) ? a : b);
      showBanner(longest('banner.', text => [text]));
      g('commsText').textContent = longest('comms.', radioPages);
    }, look);
    for (const pair of await crowded(page)) found.add(`${pair} (${Object.values(look).join(' ')})`);
    await page.evaluate(() => {   // a new objective in the campaign, which follows the banner in the same place
      for (const id of ['w_pull', 'w_missile', 'banner']) g(id).classList.remove('show');
      showObjective(`${t('mission.strike')}, 2:30, ${tf('mission.strike.left', { n: 4 })}`, 2, 4);
    });
    for (const pair of await crowded(page)) found.add(`${pair} (${Object.values(look).join(' ')}, objective)`);
    for (const [when, show] of Object.entries({
      'mission name': () => {
        hideObjective();
        const all = OPERATIONS.flatMap(op => op.levels.map((level, i) => [op, i, level]));
        showMissionIntro(...all.reduce((a, b) => letters(t(a[2].nameKey)) >= letters(t(b[2].nameKey)) ? a : b));
      },
      'the end': () => { hideMissionIntro(); showOutroStamp(false, 'fail.convoyLost'); },
    })) {
      await page.evaluate(show);
      for (const pair of await crowded(page)) found.add(`${pair} (${Object.values(look).join(' ')}, ${when})`);
    }
    await page.evaluate(() => hideOutroStamp());
  }
  await shoot(`touch-hud-${n}.png`);
  checks.push([`${size}: nothing in the way${[...found].map(pair => '\n         ' + pair).join('')}`, !found.size]);
}
const shown = await page.evaluate(() => {
  const seen = [], look = () => seen.push(['banner', 'callout'].filter(id => g(id).classList.contains('show') && g(id).offsetHeight).join() || 'nothing');
  showBanner('Phase clear');
  showObjective('Destroy the site', 2, 4);
  for (let i = 0; i <= 330; i++) { if ([0, 130, 280, 330].includes(i)) look(); updateDom(1 / 60, hudViewState()); }
  return seen.join(' - ');
});
checks.push([`the objective waits for the banner, then stands there for 3 s (${shown})`, shown === 'banner - callout - callout - nothing']);
await close();
report('touch-hud', checks);
