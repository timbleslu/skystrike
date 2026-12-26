/* Boss Rush, and with it the four boss fights of the campaign, flown with the controls by the average pilot of lib/pilot-bot.js.
     node tests/boss-rush.test.js 40 [alone]   flies 40 of them, with or without a wingman: how hard are the bosses now? */
import assert from 'node:assert/strict';
import { listen, listener } from '../js/cues.js';
import { advancePhase } from '../js/enemies/boss.js';
import { spawnEnemy } from '../js/enemies/index.js';
import { startFight, STEP, stepFlight } from '../js/fight.js';
import { t } from '../js/i18n.js';
import { BOSS_LEVELS } from '../js/opmap.js';
import { settings } from '../js/prefs.js';
import { enemies, game, pilot, player, run, weather } from '../js/state.js';
import { averagePilot } from './lib/pilot-bot.js';

const LIMIT = 900;
let ends = [];
listen(listener({ levelOver(kind) { ends.push(kind); }, gameOver() { ends.push('dead'); } }));

/* One flight. `safe`: the jet is repaired all the time, so that the pilot sees every boss. */
function fly(seed, { alone, safe = false }) {
  settings.startWingman = !alone;
  startFight(0, 'bossRush', seed);
  const hands = averagePilot(seed), bosses = [];
  let boss = null, from = 0, hurt = 0;
  for (ends = []; !ends.length && run.time < LIMIT;) {
    if (safe) player.hp = player.maxHp;
    hands(STEP);
    stepFlight();
    const now = enemies.find(e => e.alive && e.kind.boss);
    if (!now) continue;
    if (now !== boss) {
      boss = now; from = run.time; hurt = run.damageTaken;
      bosses.push({ name: boss.callsign, shape: boss.shapeKey, weather: '', phases: 0, seconds: 0, damage: 0 });
    }
    const seen = bosses.at(-1);
    if (boss.phase === 1) seen.weather = weather.type;
    Object.assign(seen, { phases: boss.phase, seconds: run.time - from, damage: run.damageTaken - hurt });
  }
  return { end: ends[0], bosses, seconds: run.time };
}

const [count, how] = process.argv.slice(2);
if (count) {
  const flights = Array.from({ length: +count }, (_, i) => fly(i + 1, { alone: how === 'alone' }));
  const won = flights.filter(f => f.end === 'win'), middle = list => Math.round(list.sort((a, b) => a - b)[list.length >> 1] ?? 0);
  console.log(`${won.length} of ${count} won, in ${middle(won.map(f => f.seconds))} s; ${flights.filter(f => !f.end).length} without an end`);
  BOSS_LEVELS.forEach((level, i) => {
    const met = flights.map(f => f.bosses[i]).filter(Boolean);
    console.log(`${t(level.boss.callsignKey).padEnd(8)} met ${met.length} times, ${middle(met.map(b => b.seconds))} s, damage ${middle(met.map(b => b.damage))}`);
  });
  process.exit();
}

// The four named aces in the order of the war, each in the weather of the mission or of the first phase, until all are down.
const aces = BOSS_LEVELS.map(({ boss, weather }) => ({ name: t(boss.callsignKey), shape: boss.shape, weather: boss.phases[0].weather || weather, phases: 3 }));
assert.deepEqual(aces.map(ace => ace.name), ['ROOK', 'MIRAGE', 'HALBERD', 'VESPER']);
for (const seed of [1, 2]) {
  const flight = fly(seed, { alone: true, safe: true });
  assert.deepEqual(flight.bosses.map(({ name, shape, weather, phases }) => ({ name, shape, weather, phases })), aces, 'seed ' + seed);
  assert.deepEqual(ends, ['win'], `seed ${seed}: won once, after ${Math.round(flight.seconds)} s`);
  assert.deepEqual([run.boss, run.missions, game.wave], [4, 0, 0]);
}
assert.deepEqual(fly(3, { alone: false }), fly(3, { alone: false }), 'the same seed is the same fight');

// Whoever flies straight ahead gets shot at by every ace in every phase.
for (const { boss: row } of BOSS_LEVELS) for (const phase of [1, 2, 3]) {
  startFight(0, 'lessons', 1);
  const boss = spawnEnemy('campaignBoss', row);
  boss.hp = boss.maxHp * [1, 0.5, 0.2][phase - 1];
  advancePhase(boss);
  Object.assign(pilot, { stick: { pitch: 0, roll: 0 }, fire: false });
  while (run.time < 60) { player.hp = player.maxHp; stepFlight(); }
  assert.ok(run.damageTaken > 100, `${boss.callsign}, phase ${phase}: only ${Math.round(run.damageTaken)} damage in a minute`);
}
console.log('ok - Boss Rush: four aces in order, each attacks in all three phases, and every fight ends');
