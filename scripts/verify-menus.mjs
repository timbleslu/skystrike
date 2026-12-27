/* The way through the menus: the bar stands over all of them and never in flight, it marks where the player is, and Esc leads back.
   Each has one yellow button at most. The two size settings change their own half of the game. A refusal can be read. */
import { launchGame, report, settleScreen } from './lib/boot.mjs';
import { MENUS, openMenu, veteranSave } from './lib/menus.mjs';

const { page, boot, shoot, close } = await launchGame({ viewport: { width: 1280, height: 800 } });
await boot();
const checks = [];

const walk = await page.evaluate(() => {
  const marked = () => [...document.querySelectorAll('#bar .on')].map(b => b.dataset.go).join();
  const out = [];
  for (const b of document.querySelectorAll('#bar [data-go]')) {
    b.click();
    stepFrames(1);
    out.push([b.dataset.go, marked(), isShown('bar')]);
  }
  return out;
});
checks.push([`each place on the bar opens and is marked (${walk.map(([place]) => place).join(', ')})`, walk.length === 7 && walk.every(([place, marked, bar]) => place === marked && bar)]);

const back = {};
for (const place of ['campaign', 'quick', 'upgrades', 'squadron', 'settings']) {
  await page.evaluate(place => { goTo('hangar'); goTo(place); document.activeElement.blur(); }, place);
  await page.keyboard.press('Escape');
  back[place] = await page.evaluate(() => `${currentScreen}${isShown('manual') ? ' under the settings' : ''}`);
}
checks.push([`Esc leads back to the hangar from everywhere (${Object.values(back).join(', ')})`, Object.values(back).every(place => place === 'hangar')]);

await veteranSave(page);
const loud = [];
for (const [name, [menu]] of Object.entries(MENUS)) {
  await openMenu(page, name);
  const yellow = await page.evaluate(() => [...document.querySelectorAll('.go')].filter(b => b.offsetHeight && b.checkVisibility({ visibilityProperty: true }) && document.elementFromPoint(b.getBoundingClientRect().x + 9, b.getBoundingClientRect().y + 9) === b).length);
  if (yellow > 1) loud.push(`${name}: ${yellow}`);
}
checks.push([`one yellow button on a screen at most ${loud.join()}`, !loud.length]);

const flight = await page.evaluate(() => {
  returnToHangar();
  startGame(0);
  stepFrames(1);
  return isShown('bar');
});
await page.click('#btnPause');
const paused = await page.evaluate(() => [game.paused && isShown('manual') && !isShown('bar'), g('manualAbort').offsetHeight > 0]);
await page.evaluate(() => closeManual());
checks.push(['no bar in flight', !flight], ['the pause button in flight opens the settings, with a way out of the mission', paused.every(Boolean)]);

const size = await page.evaluate(() => {
  returnToHangar();
  const measure = () => {
    const letters = getComputedStyle(g('launch')).fontSize, button = g('launch').getBoundingClientRect();
    return { letters: parseFloat(letters), right: innerWidth - button.right, hud: getComputedStyle(g('hud')).getPropertyValue('--hud-scale').trim() };
  };
  const out = { steps: [g('setHudScale').options.length, g('setUiScale').options.length], full: measure() };
  changeSetting('uiScale', 0.8);
  out.small = measure();
  changeSetting('hudScale', 1.15);
  out.hud = measure();
  changeSetting('uiScale', 1);
  changeSetting('hudScale', 1);
  return out;
});
checks.push(
  ['both size settings have 5 steps', size.steps.join() === '5,5'],
  [`smaller menus have smaller letters (${size.full.letters} to ${size.small.letters} px), and the button stays in its corner`, size.small.letters < size.full.letters * 0.9 && Math.abs(size.small.right - size.full.right) < 20],
  ['the flight display keeps its own size', size.small.hud === size.full.hud && size.hud.hud === '1.15' && size.hud.letters === size.small.letters],
);

await page.evaluate(() => { settings.devUnlockAll = false; startGame(JETS.findIndex(jet => !jetUnlocked(jet.id))); });
await settleScreen(page);
const refusal = await page.evaluate(() => {
  const toast = g('toast'), box = toast.getBoundingClientRect();
  toast.style.pointerEvents = 'auto';   // or elementFromPoint looks through it
  return { state: game.state, text: toast.textContent, seen: getComputedStyle(toast).opacity === '1' && document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2) === toast };
});
checks.push([`a locked jet stays in the hangar, and the reason can be read there (${refusal.text})`, refusal.state === 'hangar' && refusal.text.length > 10 && refusal.seen]);

const start = await page.evaluate(() => {
  g('toast').classList.remove('show');
  startGame(0);
  return { state: game.state, banner: g('banner').textContent, box: g('toast').classList.contains('show'), wingmen: wingmen.length };
});
checks.push([`a flight begins with ${start.banner}, and no message box covers it`, start.state === 'playing' && start.banner === 'Get ready' && start.wingmen === 1 && !start.box]);
await shoot('menus-flight.png');

await close();
report('menus', checks);
