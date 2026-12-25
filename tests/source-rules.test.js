// Rules about the source that the type checker cannot enforce.
import assert from 'node:assert/strict';
import path from 'node:path';
import { page, source } from './lib/source.js';

const uses = (pattern, among = Object.keys(source)) => among.filter(file => pattern.test(source[file]));

assert.deepEqual(uses(/localStorage/), ['storage.js'], 'only storage.js may touch localStorage; use store.get and store.set');

// The real clock keeps running while the game is paused. In-flight rules read run.time.
const RULES = ['core.js', 'combat.js', 'missions.js', 'player.js', 'range.js', 'specials.js', 'waves.js', 'weather.js', 'wingmen.js', ...Object.keys(source).filter(file => file.startsWith('enemies/'))];
assert.deepEqual(uses(/performance\.now|Date\.now|new Date/, RULES), [], 'read run.time, not the real clock');

assert.deepEqual(uses(/Math\.random/), ['random.js'], 'roll dice() for what decides the fight, vary() for what only looks or sounds');

assert.deepEqual(uses(/showBanner\(\s*['"`]|cue\.banner\(\s*['"`][\w.]*[^\w.'"`]/), [], 'banner text comes from lang/messages.js, in all three languages');

// The page names every file up front, so the browser fetches them together and not one import after another.
const listed = [...page.matchAll(/<link rel="modulepreload" href="([^"]+)">/g)].map(m => m[1]);
const needed = new Set();
(function follow(file) {
  if (needed.has(file)) return;
  needed.add(file);
  for (const [, target] of source[file.slice(3)]?.matchAll(/^(?:import|\}) .*?from '(.+?)';$|^import '(.+?)';$/gm) ?? []) follow(path.posix.join(path.posix.dirname(file), target));
})('js/boot.js');
for (const file of Object.keys(source)) assert.ok(needed.has('js/' + file), `js/${file} is never loaded: import it where it is used, or delete it`);
assert.deepEqual(listed.toSorted(), [...needed].toSorted(), 'the modulepreload links in index.html must name exactly the files the game loads');
console.log('ok - storage, clock, dice, banner and file list rules');
