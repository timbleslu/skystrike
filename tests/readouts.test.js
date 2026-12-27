// The line that says what to do now, for each sort of mission: words, bars and colours. No browser needed.
import './lib/blank-page.js';
import './lib/browser-storage.js';
import assert from 'node:assert/strict';
import { missionWaypoint } from '../js/hud.js';
import { OPERATIONS } from '../js/opmap.js';
import { settings } from '../js/prefs.js';
import { starReadout, taskReadout } from '../js/readouts.js';
import { loadMeta, meta } from '../js/meta.js';
import { allies } from '../js/missions.js';
import { run, setMission, startRun } from '../js/state.js';

const show = (type, params, more) => {
  setMission({ type, status: 'active', params, target: 3, progress: 1, timer: 56, ...more });
  const { texts, bar, pips } = taskReadout();
  return { line: texts.map(([text]) => text).join(' | '), colours: texts.map(([, colour]) => colour), bar, pips };
};

// a route under the radar: the limit, how far from it, the next waypoint, how seen
const waypoints = [{ hit: true }, { hit: false }];
const routes = OPERATIONS.flatMap(op => op.levels.flatMap(l => l.objectives || [])).filter(o => o.type === 'PENETRATE');
assert.ok(routes.length >= 4);
for (const { ceiling } of routes) {
  const at = (agl, spot, spotted = false) => show('penetrate', { waypoints, ceiling, agl, spot, spotted });
  assert.match(at(ceiling, 0).line, /At the limit/);
  const above = at(ceiling + 0.01, 0.9999);
  assert.match(above.line, /1 m over \| Waypoint 1\/3 \| Detection 99%/);
  assert.deepEqual([above.colours[1], above.colours[3], above.bar[1]], ['danger', 'danger', 'danger']);
  assert.match(at(ceiling - 55, 0.23).line, /55 m below \| .* \| Detection 23%/);
  assert.match(at(ceiling - 70, 1, true).line, /70 m below \| .* \| Spotted/, 'once spotted it stays so');
  assert.equal(at(ceiling - 70, 1, true).bar[0], 1);
}
assert.equal(missionWaypoint({ type: 'penetrate', params: { waypoints } }), waypoints[1]);

// a base to hold: how much of it is left. A lost one stands at 0
const hold = (hp, alive = true) => show('defend', { _asset: { alive, hp, maxHp: 100 } });
assert.match(hold(33.5).line, /34%$/);
assert.deepEqual([hold(80), hold(40), hold(10), hold(10, false)].map(s => s.bar), [[0.8, 'ok'], [0.4, 'reward'], [0.1, 'danger'], [0, 'danger']]);

// a convoy: one mark for each truck, also before it has arrived
const truck = (hp, more) => ({ alive: true, hp, maxHp: 100, ...more });
allies.push(truck(30), truck(0, { alive: false }), truck(50, { delivered: true }), truck(100, { static: true }));
assert.deepEqual(show('escort', { convoy: 4 }).pips, [[0.3, 'reward'], [0, 'lost'], [1, 'reward'], [0, 'danger']]);
allies.length = 0;

// time to intercept: the last ten seconds change colour
assert.deepEqual([56, 10].map(timer => show('intercept', {}, { timer }).colours.at(-1)), ['primary', 'warn']);
assert.match(show('intercept', {}).line, /0:56$/);

// nothing to do, nothing to read
setMission(null);
assert.equal(taskReadout(), null);

// Boss Rush: the clock, which stops with the last boss, the time to beat, and no stars
loadMeta();
startRun('bossRush', 1);
run.time = 82.4;
assert.deepEqual([taskReadout().texts[0][0], starReadout()], ['1:23', []]);
meta.bossRushTime = 185;
run.timeSecs = 83;
run.time = 85;
assert.deepEqual(taskReadout().texts.map(([text]) => text), ['1:23', 'Best time 3:05']);
startRun('endless', 1);
assert.equal(starReadout().length, 3);

for (const lang of ['EN', 'ZH', 'KO']) {
  settings.lang = lang;
  for (const type of ['penetrate', 'defend', 'escort', 'intercept', 'stealth']) {
    assert.doesNotMatch(show(type, { waypoints, ceiling: 230, agl: 180, spot: 0, detect: 0.5 }).line, /[{}]|mission\.|hud\.|undefined|NaN/, `${type} in ${lang}`);
  }
}
console.log('ok - what to do now, for every sort of mission');
