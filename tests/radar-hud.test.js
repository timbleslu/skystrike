// Exercise the real canvas labels and waypoint resolver without a browser.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { nextWaypoint, ceilingDelta } = require('../js/core.js');
const { OPERATIONS } = require('../js/opmap.js');
const routes = OPERATIONS.flatMap(op => op.levels.flatMap(l => l.objectives || [])).filter(o => o.type === 'PENETRATE');
assert.ok(routes.length >= 4);
const params = { waypoints: [{ hit: true }, { hit: false }] };
const mission = { type: 'penetrate', status: 'active', params, target: 3, progress: 1 };
const ctx = vm.createContext({ HUDFONT: 'monospace', MAX_WINGMEN: 4, W: 960, H: 540, mission, nextWaypoint });
for (const f of ['i18n', 'lang/en', 'lang/ko', 'lang/zh', 'hud']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../js', f + '.js'), 'utf8'), ctx);
}
const noop = () => {};
function render(agl, spot, spotted = false) {
  Object.assign(params, { agl, spot, spotted });
  const lines = [];
  ctx.drawRadarLimit({ save: noop, restore: noop, translate: noop, scale: noop, fillRect: noop,
    fillText: s => lines.push(s) }, 480, 1);
  return lines.join(' ');
}
assert.equal(ctx.missionWaypoint(mission), params.waypoints[1]);
for (const route of routes) {
  const limit = params.ceiling = route.ceiling;
  assert.ok(ceilingDelta(limit, limit, 1) < 0);
  assert.match(render(limit, 0), /AT LIMIT/);
  assert.match(render(limit + 0.01, 0.9999), /1 M OVER DETECTION 99% ↑/);
  assert.match(render(limit - 55, 0.23), /55 M BELOW DETECTION 23% ↓/);
  assert.match(render(limit - 70, 1, true), /70 M BELOW SPOTTED/);
}
for (const lang of ['EN', 'ZH', 'KO']) {
  vm.runInContext("LANG = '" + lang + "'", ctx);
  assert.doesNotMatch(render(180, 0), /[{}]|mission\.|hud\.|undefined/);
}
console.log('ok - radar limits, recovery, persistent spotting and waypoint guidance');
