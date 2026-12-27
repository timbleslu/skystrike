/* SKYSTRIKE — squadron.js: what the player's squadron is called and how it is painted. All of it is for looks. */
import { settings } from './prefs.js';
import { meta } from './meta.js';

/* On buttons and in lists. No red and no light blue: those are the enemy and the friend in flight. */
export const COLOURS = ['#ffc91f', '#ff9a3d', '#6fe0b0', '#b48aff', '#ffa6c4', '#f4f6f5'];
const ON_A_JET = { '#b48aff': 0xb07cff };          // the light washes the violet out
/** The colour of the main button and the kill marks. */
export function squadColour() { return settings.squadColour === 'painted' ? COLOURS[0] : settings.squadColour; }
/** The colour of the tips of the jet, or null: as the paint has them. */
export function squadPaint() {
  const c = settings.squadColour;
  return c === 'painted' ? null : ON_A_JET[c] ?? parseInt(c.slice(1), 16);
}
export function squadName() { return settings.squadName || 'Lantern'; }
export function tailCode() { return settings.tailCode || (squadName().toUpperCase().replace(/[^A-Z0-9]/g, '') + 'SK').slice(0, 2); }
export function squadEmblem() { return meta?.emblem || 'wings'; }

/* One colour each, in a box of 100, made to be read when small on a tail. */
export const EMBLEM_ART = {
  wings: 'M50 24L60 36L56 74L50 82L44 74L40 36ZM36 38L2 26L10 40L37 50ZM37 54L12 46L20 58L38 63ZM39 67L24 63L30 73L41 75ZM64 38L98 26L90 40L63 50ZM63 54L88 46L80 58L62 63ZM61 67L76 63L70 73L59 75Z',
  star: 'M50 8L61 38L94 39L68 59L77 91L50 72L23 91L32 59L6 39L39 38Z',
  skull: 'M50 8C24 8 12 26 12 46C12 58 18 66 28 70L30 90L41 90L41 80L46 80L46 90L54 90L54 80L59 80L59 90L70 90L72 70C82 66 88 58 88 46C88 26 76 8 50 8ZM24 44L45 50L40 62L27 60ZM76 44L55 50L60 62L73 60Z',
  dragon: 'M50 10L56 22L66 16L63 30L98 18L90 38L82 36L80 52L70 46L66 62L58 56L57 72L50 94L43 72L42 56L34 62L30 46L20 52L18 36L10 38L2 18L37 30L34 16L44 22Z',
  ace: 'M50 6C58 24 88 38 88 58C88 72 70 78 57 66C58 78 62 86 70 92L30 92C38 86 42 78 43 66C30 78 12 72 12 58C12 38 42 24 50 6Z',
};
