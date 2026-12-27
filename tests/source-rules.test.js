// Rules about the source that the type checker cannot enforce.
import assert from 'node:assert/strict';
import path from 'node:path';
import { needs, page, source } from './lib/source.js';

const uses = (pattern, among = Object.keys(source)) => among.filter(file => pattern.test(source[file]));

assert.deepEqual(uses(/localStorage/), ['storage.js'], 'only storage.js may touch localStorage; use store.get and store.set');

// The rules of the fight: fight.js and everything it needs. They run without a page, so a test can fly.
const rules = new Map([...needs('fight.js')].filter(([file]) => source[file]));
for (const [file, chain] of rules) {
  const touch = /\b(document|window|navigator)\.\w+|\brequestAnimationFrame\b/.exec(source[file]);
  assert.ok(!touch, `the fight must not need ${file}, which touches the page (${touch?.[0]}): say what happened with cue.… or sound.…\n  ${chain}`);
}
// The real clock keeps running while the game is paused.
assert.deepEqual(uses(/performance\.now|Date\.now|new Date/, [...rules.keys()]), [], 'the fight reads run.time, not the real clock');

// How the player likes the game to look must not change a fight.
assert.deepEqual(uses(/settings\.(squad|tail|home|camera|impact|hud|ui|palette|gfx)|squadron\.js/, [...rules.keys()].filter(file => file !== 'prefs.js')), [], 'the fight must not read a setting that is for looks only');

assert.deepEqual(uses(/Math\.random/), ['random.js'], 'roll dice() for what decides the fight, vary() for what only looks or sounds');
// Who the next nemesis is belongs to the player's save and not to the fight.
assert.deepEqual(uses(/\bvary(Int)?\(/, [...rules.keys()].filter(file => !['random.js', 'enemies/rival.js'].includes(file))), [], 'the fight rolls dice(), rand() or randInt()');

assert.deepEqual(uses(/showBanner\(\s*['"`]|cue\.banner\(\s*['"`][\w.]*[^\w.'"`]/), [], 'banner text comes from lang/messages.js, in all three languages');

// The page names every file up front, so the browser fetches them together and not one import after another.
const listed = [...page.matchAll(/<link rel="modulepreload" href="([^"]+)">/g)].map(m => m[1]);
const game = needs('boot.js');
for (const file of Object.keys(source)) assert.ok(game.has(file), `js/${file} is never loaded: import it where it is used, or delete it`);
assert.deepEqual(listed.toSorted(), [...game.keys()].map(file => path.posix.join('js', file)).toSorted(), 'the modulepreload links in index.html must name exactly the files the game loads');
console.log(`ok - storage, clock, dice, banner and file list rules; the fight needs ${rules.size} of ${game.size} files and no page`);
