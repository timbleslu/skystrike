/* Dev-only headless verification of two browser-only feature surfaces the Node unit tests can't reach:
   (F3) the HUD UNITS toggle — speed/altitude readout conversion + live #lblSpd/#lblAlt labels; and
   (F2) the MISSION INTRO CARD: type name and description, shown only the first time, until a tap.
   Usage: node scripts/verify-units-card.mjs */
import { launchGame, report } from './lib/boot.mjs';
const { page, boot, close } = await launchGame({ viewport: { width: 1280, height: 800 } });
await boot();

const R = await page.evaluate(() => {
  const out = [];
  const ok = (name, cond) => out.push({ name, pass: !!cond });
  const g = (id) => document.getElementById(id);

  ok('speedDisplay 100kt imperial = 115 mph', speedDisplay(100, 'imperial').value === 115 && speedDisplay(100, 'imperial').unit === 'mph');
  ok('speedDisplay 100kt metric = 185 kph', speedDisplay(100, 'metric').value === 185 && speedDisplay(100, 'metric').unit === 'kph');
  ok('altDisplay 10000ft metric = 3048 m', altDisplay(10000, 'metric').value === 3048 && altDisplay(10000, 'metric').unit === 'm');

  ok('the units can be chosen', !!document.querySelector('.pick[data-setting=unitSystem]'));
  ok('the choice has imperial + metric buttons', !!document.querySelector('[data-setting=unitSystem] [data-value="imperial"]') && !!document.querySelector('[data-setting=unitSystem] [data-value="metric"]'));

  settings.unitSystem = 'imperial'; applyUnitLabels();
  ok('imperial -> #lblSpd = mph', g('lblSpd') && g('lblSpd').textContent === 'mph');
  ok('imperial -> #lblAlt = ft', g('lblAlt') && g('lblAlt').textContent === 'ft');
  settings.unitSystem = 'metric'; applyUnitLabels();
  ok('metric -> #lblSpd = kph', g('lblSpd') && g('lblSpd').textContent === 'kph');
  ok('metric -> #lblAlt = m', g('lblAlt') && g('lblAlt').textContent === 'm');
  settings.unitSystem = 'imperial'; applyUnitLabels();

  settings.unitSystem = 'imperial';
  const mBtn = document.querySelector('[data-setting=unitSystem] [data-value="metric"]'); if (mBtn) mBtn.click();
  ok('click Metric -> unitSystem = metric', settings.unitSystem === 'metric');
  ok('click Metric -> metric button gets .on', !!(mBtn && mBtn.classList.contains('on')));
  const iBtn = document.querySelector('[data-setting=unitSystem] [data-value="imperial"]'); if (iBtn) iBtn.click();
  ok('click Imperial -> unitSystem = imperial', settings.unitSystem === 'imperial');
  settings.unitSystem = 'imperial'; applyUnitLabels();

  ok('#missionCard exists', !!g('missionCard'));
  try { localStorage.removeItem('skystrike_seenMissionType_strike'); } catch (e) {}

  showMissionCard('strike');
  const card = g('missionCard');
  ok('card shows on mission start', card && card.classList.contains('show'));
  ok('card title = STRIKE type name', g('missionCardTitle') && g('missionCardTitle').textContent === t('mission.name.strike'));
  ok('card desc = mechanical strike description', g('missionCardDesc') && g('missionCardDesc').textContent === t('mission.desc.strike') && g('missionCardDesc').textContent.length > 6);
  ok('card says how to go on', g('missionCardHint').textContent === t('card.tapContinue') && g('missionCardHint').offsetHeight > 0);
  ok('card catches the tap instead of the jet', getComputedStyle(card).pointerEvents === 'auto');

  window.dispatchEvent(new Event('pointerdown'));
  ok('a tap puts the card away', !card.classList.contains('show'));

  showMissionCard('strike');
  ok('the second mission of that kind shows no card', !card.classList.contains('show'));

  return out;
});

await close();
report('units-card', R.map(r => [r.name, r.pass]));
