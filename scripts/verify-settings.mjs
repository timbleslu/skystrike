/* The settings screen: every control changes its own setting and nothing else, a saved choice comes back after a
   reload, and a campaign level's light does not replace the light chosen in the hangar. */
import { launchGame, report } from './lib/boot.mjs';

const { page, boot, close } = await launchGame({
  initScript: () => {
    if (localStorage.getItem('gate_seen')) return;
    localStorage.setItem('gate_seen', '1');
    localStorage.setItem('skystrike_settings', JSON.stringify({ volume: 0.36, aimStrength: 7, unitSystem: 'metric', haptics: 'yes', retired: 1 }));
  }
});
await boot();
const old = await page.evaluate(() => ({ ...settings }));

const changes = await page.evaluate(() => {
  const read = () => JSON.parse(store.get('skystrike_settings'));
  saveSettings();
  const out = [];
  for (const control of document.querySelectorAll('[data-setting]')) {
    const id = control.dataset.setting, before = read();
    if (control.type === 'checkbox') control.click();
    else if (control.tagName === 'DIV') control.querySelector('[data-value]:not(.on)').click();
    else {
      if (control.type === 'range') control.value = +control.value === +control.min ? control.max : control.min;
      else control.selectedIndex = control.selectedIndex ? 0 : 1;
      control.dispatchEvent(new Event('input'));
    }
    const after = read();
    out.push({ id, place: id + (control.closest('#title') ? ' at the title' : ''), changed: Object.keys(SETTINGS).filter(key => after[key] !== before[key]) });
  }
  return out;
});
const chosen = await page.evaluate(() => ({ ...settings }));
await boot();
const reloaded = await page.evaluate(() => ({
  settings: { ...settings },
  wrong: [...document.querySelectorAll('[data-setting]')].filter(control => {
    const shown = control.type === 'checkbox' ? control.checked : control.tagName === 'DIV' ? control.querySelector('.on')?.dataset.value : control.value;
    return String(shown) !== String(settings[control.dataset.setting]);
  }).map(control => control.dataset.setting),
}));

const light = await page.evaluate(() => {
  const out = [];
  changeSetting('timeOfDay', 0);
  launchLevel('sarai', OPERATIONS[0].levels.findIndex(level => level.tod > 0));
  out.push(timeOfDay);
  returnToHangar();
  out.push(settings.timeOfDay);
  startGame(0);
  out.push(timeOfDay);
  return out;
});

const stray = changes.filter(c => c.changed.join() !== c.id);
report('settings', [
  ['a save from an older version loads: good values kept, the rest corrected',
    old.volume === 0.36 && old.aimStrength === 5 && old.unitSystem === 'metric' && old.haptics === true && !('retired' in old)],
  [`each of the ${changes.length} controls changes only its own setting ${JSON.stringify(stray)}`, changes.length > 25 && !stray.length],
  ['no setting has two controls on one screen', new Set(changes.map(c => c.place)).size === changes.length],
  ['every choice survives a reload', JSON.stringify(reloaded.settings) === JSON.stringify(chosen)],
  [`every control shows the saved choice ${reloaded.wrong}`, !reloaded.wrong.length],
  [`a campaign level brings its own light (${light[0]})`, light[0] > 0],
  ['and the hangar keeps the chosen one for the next flight', light[1] === 0 && light[2] === 0],
]);
await close();
