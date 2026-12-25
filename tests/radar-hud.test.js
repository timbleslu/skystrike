// Exercise the real canvas labels and waypoint resolver without a browser.
import assert from 'node:assert/strict';
import { ceilingDelta } from '../js/core.js';
import { drawRadarLimit, missionWaypoint } from '../js/hud.js';
import { OPERATIONS } from '../js/opmap.js';
import { settings } from '../js/prefs.js';
import { setMission } from '../js/state.js';

const routes = OPERATIONS.flatMap(op => op.levels.flatMap(l => l.objectives || [])).filter(o => o.type === 'PENETRATE');
assert.ok(routes.length >= 4);
const params = { waypoints: [{ hit: true }, { hit: false }] };
const mission = { type: 'penetrate', status: 'active', params, target: 3, progress: 1 };
setMission(mission);
const noop = () => {};
function render(agl, spot, spotted = false) {
  Object.assign(params, { agl, spot, spotted });
  const lines = [];
  drawRadarLimit({ save: noop, restore: noop, translate: noop, scale: noop, fillRect: noop,
    fillText: s => lines.push(s) }, 480, 1);
  return lines.join(' ');
}
assert.equal(missionWaypoint(mission), params.waypoints[1]);
for (const route of routes) {
  const limit = params.ceiling = route.ceiling;
  assert.ok(ceilingDelta(limit, limit, 1) < 0);
  assert.match(render(limit, 0), /AT LIMIT/);
  assert.match(render(limit + 0.01, 0.9999), /1 M OVER DETECTION 99% ↑/);
  assert.match(render(limit - 55, 0.23), /55 M BELOW DETECTION 23% ↓/);
  assert.match(render(limit - 70, 1, true), /70 M BELOW SPOTTED/);
}
for (const lang of ['EN', 'ZH', 'KO']) {
  settings.lang = lang;
  assert.doesNotMatch(render(180, 0), /[{}]|mission\.|hud\.|undefined/);
}
console.log('ok - radar limits, recovery, persistent spotting and waypoint guidance');
