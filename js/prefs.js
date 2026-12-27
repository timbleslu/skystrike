/* SKYSTRIKE — prefs.js: the player's saved choices. SETTINGS gives each one a default and the values it accepts;
   `settings` holds the current ones. ui-settings.js binds the controls and refreshes the screen after a change. */
import { store } from './storage.js';
import { clamp } from './core.js';
import { JETS } from './roster.js';

const KEY = 'skystrike_settings';
const toggle = def => ({ def, accept: v => typeof v === 'boolean', clean: Boolean });
const number = (def, min, max) => ({ def, accept: v => typeof v === 'number', clean: v => clamp(v, min, max) });
const whole = (def, min, max) => ({ def, accept: v => typeof v === 'number', clean: v => clamp(v | 0, min, max) });
const choice = (...options) => ({ def: options[0], accept: v => options.includes(v), clean: v => v });
const text = clean => ({ def: '', accept: v => typeof v === 'string', clean });
const touch = 'ontouchstart' in globalThis;   // phones start with a smaller flight display
const calm = !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;   // who asked the device for less motion starts with small shakes

export const SETTINGS = {
  lang: choice('EN', 'ZH', 'KO'),
  // sound
  volume: number(0.55, 0, 1),
  musicVolume: number(0.6, 0, 1),                 // under the master volume; 0 also stops the downloads
  muted: toggle(false),
  // screen
  hudScale: number(touch ? 0.8 : 1, 0.6, 1.6),    // in-flight HUD
  uiScale: number(1, 0.5, 1.6),                   // menus
  hudDetail: choice('standard', 'clean', 'full'), // how much the flight display shows
  palette: choice('white', 'amber', 'cyan', 'phosphor', 'ice', 'red'),   // its colour (theme.js)
  cameraStyle: choice('steady', 'cinematic'),     // camera.js
  impact: { ...choice('standard', 'light', 'heavy'), def: calm ? 'light' : 'standard' },   // shakes and flashes (feedback.js)
  gfxQuality: choice('auto', 'low', 'medium', 'high'),
  unitSystem: choice('imperial', 'metric'),
  // steering
  controlScheme: choice('auto', 'pointer', 'rate'),
  controlSensitivity: number(1, 0.5, 2),
  invertY: toggle(false),
  mouseFlight: toggle(false),
  mobileControl: choice('touch', 'motion'),
  motionAggression: choice('balanced', 'casual', 'direct'),
  haptics: toggle(true),
  buttonOpacity: number(0.8, 0.4, 1),
  buttonLayout: choice('right', 'left', 'compact'),
  // flying
  difficulty: whole(1, 0, 2),                     // index into DIFFS
  gunLead: toggle(true),
  aimAssist: toggle(true),
  aimStrength: whole(3, 1, 5),                    // 5 = forcing
  autoLock: toggle(false),
  startWingman: toggle(true),
  rivalEnabled: toggle(true),
  groundWar: toggle(true),
  // squadron (squadron.js)
  squadName: text(v => v.replace(/[^\p{L}\p{N} ]/gu, '').slice(0, 12)),
  squadColour: choice('painted', '#ffc91f', '#ff9a3d', '#6fe0b0', '#b48aff', '#ffa6c4', '#f4f6f5'),
  tailCode: text(v => v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 2)),
  homeSky: choice('sarai', 'kessel', 'harrow', 'northreach'),   // backdrop.js
  // hangar
  selectedJet: whole(0, 0, JETS.length - 1),      // index into JETS
  special2Id: { def: /** @type {string | null} */ (null), accept: v => v === null || typeof v === 'string', clean: v => v },
  timeOfDay: whole(0, 0, 2),                      // index into TODS; campaign levels choose their own
  devUnlocked: toggle(false),
  devUnlockAll: toggle(false),
  devUnlockLevels: toggle(false),
};
/** @type {{ [id in keyof typeof SETTINGS]: (typeof SETTINGS)[id]['def'] }} */
export const settings = /** @type {any} */ (Object.fromEntries(Object.entries(SETTINGS).map(([id, row]) => [id, row.def])));

// '0' until the first flight has begun. Saves from before that mark existed have settings only.
const onboarded = store.get('skystrike_onboarded');
export const isReturningPlayer = onboarded ? onboarded === '1' : !!store.get(KEY);

export function loadSettings() {
  let saved;
  try { saved = JSON.parse(store.get(KEY)); } catch (e) {}
  if (typeof saved === 'object' && saved && !saved.hudDetail) {   // saved before 2.1: the menu size meant something else, the colour stood elsewhere, amber was the default
    delete saved.uiScale;
    const colour = store.get('skystrike_palette');
    if (colour !== 'amber') saved.palette = colour;
  }
  for (const id in SETTINGS) if (SETTINGS[id].accept(saved?.[id])) settings[id] = SETTINGS[id].clean(saved[id]);
}
export function saveSettings() { store.set(KEY, JSON.stringify(settings)); }

export const DIFFS = [
  { key: 'ROOKIE',  dmg: 0.6, fire: 1.35, missile: 1.5, count: -1, hp: 1.3 },
  { key: 'VETERAN', dmg: 1.0, fire: 1.0,  missile: 1.0, count: 0,  hp: 1.0 },
  { key: 'ACE',     dmg: 1.5, fire: 0.72, missile: 0.7, count: 1,  hp: 0.85 },
];
