// The screens (js/nav.js): the table is sound, a change of screen hides, shows and sets the right things, and Esc finds its way back.
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { SCREENS, navPlan, MENU_BACK, menuBackTarget } from '../js/nav.js';

const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const inPage = id => page.includes(`id="${id}"`);

const panels = Object.values(SCREENS).map(row => row.panel).filter(Boolean);
assert.strictEqual(new Set(panels).size, panels.length, 'each screen has a panel of its own');
for (const [name, { panel, state, touch }] of Object.entries(SCREENS)) {
  assert.ok(panel === null ? name === 'playing' : inPage(panel), name + ': its panel is in the page; only the flight has none');
  assert.ok(['hangar', 'playing', 'dead'].includes(state), name + ': state');
  assert.strictEqual(touch, name === 'playing' ? 'show' : 'hide', name + ': touch controls belong to the flight alone');
}
for (const name of ['hangar', 'squadron', 'campaign', 'quick', 'upgrades']) assert.strictEqual(SCREENS[name].state, 'hangar', name + ' is a menu');
for (const name of ['gameover', 'levelCleared', 'levelFailed']) assert.strictEqual(SCREENS[name].state, 'dead', name + ' comes after a flight');

const plan = (from, to) => navPlan(SCREENS[from], SCREENS[to]);
assert.deepStrictEqual(plan('hangar', 'playing'), { hide: 'hangar', show: null, state: 'playing', touch: 'show' });
assert.deepStrictEqual(plan('playing', 'gameover'), { hide: null, show: 'gameover', state: 'dead', touch: 'hide' });
assert.deepStrictEqual(plan('campaign', 'campaign'), { hide: null, show: 'campaign', state: 'hangar', touch: 'hide' }, 'a screen is not hidden to be shown again');
assert.strictEqual(navPlan(null, SCREENS.quick).hide, null, 'nothing to hide at the start');
assert.deepStrictEqual(plan('hangar', 'nowhere'), { hide: null, show: null, state: null, touch: null }, 'an unknown screen changes nothing');

const back = MENU_BACK.map(([panel]) => panel);
assert.strictEqual(new Set(back).size, back.length, 'one way back for each panel');
for (const [panel, button] of MENU_BACK) assert.ok(inPage(panel) && inPage(button), panel + ' and ' + button + ' are in the page');
for (const panel of panels) assert.ok(panel === 'hangar' || back.includes(panel), 'Esc leads out of ' + panel);
assert.strictEqual(menuBackTarget([]), null, 'in the hangar Esc opens the settings instead');
assert.strictEqual(menuBackTarget(['campaign', 'campStory']), 'campStoryClose', 'what lies on top closes first');
assert.strictEqual(menuBackTarget(['jetFile']), 'jetFileClose');
assert.strictEqual(menuBackTarget(['gameover']), 'goHangar');
