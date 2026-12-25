/* SKYSTRIKE — theme.js: HUD colours and fonts. The CSS follows <html data-palette data-skin>; the canvas HUD reads HUD and HUDFONT. */
import { store } from './storage.js';

const PALETTES = {
  amber:    { primary:'255,185,56',  primaryBright:'255,211,107', danger:'255,59,59',   warn:'255,122,31',  ok:'77,255,160',  reward:'255,225,77',  velvec:'90,255,180',  ink:'207,230,214', dim:'111,145,128', rival:'255,90,42',  boss:'255,80,220' },
  cyan:     { primary:'25,240,212',  primaryBright:'11,213,255',  danger:'255,57,75',   warn:'255,140,43',  ok:'70,255,140',  reward:'255,225,77',  velvec:'0,255,170',   ink:'189,238,230', dim:'91,138,134',  rival:'255,90,42',  boss:'255,80,220' },
  phosphor: { primary:'70,255,140',  primaryBright:'150,255,185', danger:'255,120,110', warn:'205,255,120', ok:'120,255,165', reward:'185,255,140', velvec:'120,255,160', ink:'130,235,160', dim:'78,150,96',   rival:'255,150,120',boss:'180,255,120' },
  ice:      { primary:'150,210,255', primaryBright:'212,236,255', danger:'255,92,92',   warn:'255,190,90',  ok:'120,232,182', reward:'255,226,122', velvec:'150,210,255', ink:'204,222,242', dim:'122,142,168', rival:'255,122,92', boss:'200,150,255' },
  red:      { primary:'255,92,72',   primaryBright:'255,152,92',  danger:'255,40,40',   warn:'255,122,40',  ok:'255,172,62',  reward:'255,202,82',  velvec:'255,150,90',  ink:'240,182,162', dim:'152,96,82',   rival:'255,70,40',  boss:'255,80,160' },
};
// Colour roles as rgb triplets — the canvas twin of the CSS semantic tokens. ONE red (danger) for lock,
// locked, missile and enemy markers; boss keeps its magenta as a deliberate identity exception.
export const HUD = { ...PALETTES.amber, waypoint: '255,138,28' };
export function rgba(rgb, a) { return 'rgba(' + rgb + ',' + a + ')'; }

const SKIN_HUDFONT = {
  standard:   "'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif",
  futuristic: "'Share Tech Mono', monospace",
  analog:     "Georgia, 'Times New Roman', serif",
  manual:     "'Courier New', Courier, monospace",
  flat:       "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  blueprint:  "'Courier New', monospace",
};
export let activeSkin = 'standard';
export let HUDFONT = SKIN_HUDFONT.standard;
export function applyPalette(id) {
  if (!PALETTES[id]) id = 'amber';
  document.documentElement.dataset.palette = id;
  const p = PALETTES[id]; for (const k in p) HUD[k] = p[k];
  store.set('skystrike_palette', id);
}
export function applySkin(id) {
  if (!SKIN_HUDFONT[id]) id = 'standard';
  activeSkin = id;
  document.documentElement.dataset.skin = id;
  HUDFONT = SKIN_HUDFONT[id];
  store.set('skystrike_skin', id);
}

const calmQuery = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
/* True when the device asks for less animation. Canvas effects then draw their calm version. */
export function prefersReducedMotion() { return !!calmQuery?.matches; }
