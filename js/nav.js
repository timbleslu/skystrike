/* SKYSTRIKE — nav.js: which screen is shown. One at a time. Settings, the shop and the wingman choice lie over whatever is
   there and are opened where they are needed; ui-shell.js has the bar that leads from menu to menu. */
import { game } from './state.js';
import { g, isShown } from './ui-hud.js';
import { cycleJet, mainAction } from './ui-hangar.js';
import { syncBar } from './ui-shell.js';
import { atTitle } from './tutorial.js';
import { isTouchEnabled } from './controls.js';

/* panel : element shown while the screen is, or null for the flight screen
   state : what game.state becomes, or null to leave it
   touch : the touch controls: 'show', 'hide' or null */
export const SCREENS = {
  hangar:       { panel: 'hangar',       state: 'hangar',  touch: 'hide' },
  squadron:     { panel: 'squadron',     state: 'hangar',  touch: 'hide' },
  campaign:     { panel: 'campaign',     state: 'hangar',  touch: 'hide' },
  quick:        { panel: 'quick',        state: 'hangar',  touch: 'hide' },
  upgrades:     { panel: 'meta',         state: 'hangar',  touch: 'hide' },
  playing:      { panel: null,           state: 'playing', touch: 'show' },
  gameover:     { panel: 'gameover',     state: 'dead',    touch: 'hide' },
  levelCleared: { panel: 'levelCleared', state: 'dead',    touch: 'hide' },
  levelFailed:  { panel: 'levelFailed',  state: 'dead',    touch: 'hide' },
};
export let currentScreen = 'hangar';

/** Pure: which panel to hide and to show, and what becomes of state and touch controls. */
export function navPlan(from, to) {
  if (!to) return { hide: null, show: null, state: null, touch: null };
  return { hide: from?.panel && from.panel !== to.panel ? from.panel : null, show: to.panel, state: to.state, touch: to.touch };
}
export function showScreen(name) {
  const to = SCREENS[name];
  if (!to) return;
  const plan = navPlan(SCREENS[currentScreen], to);
  if (plan.hide) g(plan.hide).classList.remove('show');
  if (plan.show) g(plan.show).classList.add('show');
  if (plan.state) game.state = plan.state;
  if (plan.touch) g('touchControls').classList.toggle('show', plan.touch === 'show' && isTouchEnabled);
  currentScreen = name;
  document.documentElement.classList.toggle('flying', name === 'playing');
  syncBar();
}

/* Esc = BACK: panel → the button that already does it. The first one that is shown counts. */
export const MENU_BACK = [
  ['campStory',    'campStoryClose'],
  ['jetFile',      'jetFileClose'],
  ['gameover',     'goHangar'],
  ['levelCleared', 'lvlcMap'],
  ['levelFailed',  'lvlfMap'],
  ['campaign',     'barHangar'],
  ['quick',        'barHangar'],
  ['meta',         'barHangar'],
  ['squadron',     'barHangar'],
];
export function menuBackTarget(openPanels) { return MENU_BACK.find(([panel]) => openPanels.includes(panel))?.[1] || null; }

// Capture-phase, so that it runs before the handler in controls.js; it takes keys only on menus.
export function installMenuKeys() {
  const activatable = el => !!el?.closest?.('button,a,select,[role="button"],[tabindex]') && el !== document.body;
  addEventListener('keydown', e => {
    const at = document.activeElement;
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(at?.tagName)) return;
    if (isShown('manual') || isShown('upgrade') || isShown('wingpick') || atTitle) return;   // those have keys of their own
    const take = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    const open = MENU_BACK.map(([panel]) => panel).filter(isShown);
    if (e.code === 'Escape') {
      const b = g(menuBackTarget(open) || '');
      if (b && !e.repeat) { take(); b.click(); }
      return;
    }
    const press = ['Enter', 'NumpadEnter', 'Space'].includes(e.code), side = { ArrowLeft: -1, ArrowRight: 1 }[e.code];
    if (press && activatable(at) && game.state !== 'playing') { e.stopImmediatePropagation(); return; }   // the button in focus answers itself
    if (game.state !== 'hangar') return;
    if (open.length) { if (press || side) e.stopImmediatePropagation(); return; }
    if (side) { take(); cycleJet(side); }
    else if (press && e.code !== 'Space' && !e.repeat) { take(); mainAction(); }
  }, true);
}
