'use strict';
// Operations objective SEQUENCES (campaign overhaul 2026-09). Every level is a scripted run of 2–3
const assert = require('assert');
const { nextObjectivePhase, objectiveTypes } = require('../js/core.js');
const { OPERATIONS } = require('../js/opmap.js');
const { missionForSector } = require('../js/missions.js');

assert.strictEqual(nextObjectivePhase(0, 3), 1, 'phase 0 -> 1');
assert.strictEqual(nextObjectivePhase(1, 3), 2, 'phase 1 -> 2');
assert.strictEqual(nextObjectivePhase(2, 3), -1, 'last phase -> done (-1)');
assert.strictEqual(nextObjectivePhase(0, 1), -1, 'single-phase -> done immediately after it wins');
assert.strictEqual(nextObjectivePhase(5, 3), -1, 'out-of-range index -> done');

assert.deepStrictEqual(
  objectiveTypes(['RECON', { type: 'STRIKE', spawn: { ground: true } }, { type: 'SWEEP' }]),
  ['RECON', 'STRIKE', 'SWEEP'], 'mixes string + object descriptors');
assert.deepStrictEqual(objectiveTypes(null), [], 'null queue -> empty');
assert.deepStrictEqual(objectiveTypes([]), [], 'empty queue -> empty');

const I18N = require('./lib/i18n.js').loadI18N();
const hasAll = k => ['EN', 'ZH', 'KO'].every(L => I18N[L][k] != null);

const PHASE_TYPES = ['RECON', 'STEALTH', 'PENETRATE', 'STRIKE', 'SWEEP', 'INTERCEPT', 'ESCORT', 'DEFEND', 'BOSS'];
const SPEAKERS = ['ovl', 'hq', 'wing', 'pike', 'sable', 'hound', 'ally', 'enemy', 'boss'];
const NAV_BEATS = ['RECON', 'STEALTH', 'PENETRATE'];
const WEATHERS = ['clear', 'fog', 'storm'];
const HEADLINE = { FURBALL: 'SWEEP', FINAL: 'BOSS' };
const budgetOk = sp => !sp || Object.keys(sp).every(k => (k === 'hostileAce' ? typeof sp[k] === 'boolean' : Number.isInteger(sp[k]) && sp[k] >= 0));
let commsKeys = 0;
const checkSay = (say, where) => {
  assert.ok(Array.isArray(say) && say.length >= 1, where + ' has at least one radio line');
  say.forEach(l => {
    assert.ok(Array.isArray(l) && SPEAKERS.includes(l[0]) && typeof l[1] === 'string', where + ' radio line is [speaker, key] (' + JSON.stringify(l) + ')');
    assert.ok(hasAll('comms.' + l[1]), where + ' radio line resolves in EN/ZH/KO: comms.' + l[1]);
    commsKeys++;
  });
};

for (const op of OPERATIONS) {
  const opTypes = new Set();
  op.levels.forEach((lvl, li) => {
    const where = op.id + '.' + lvl.id;
    const obj = lvl.objectives;
    assert.ok(Array.isArray(obj) && obj.length >= 2 && obj.length <= 4, where + ' is a scripted 2–4 beat level');
    // campaign redesign: every mission has a mid-mission checkpoint (never the opening beat)
    assert.ok(obj.some((o, i) => i > 0 && o.checkpoint), where + ' has a checkpoint after its first beat');
    assert.ok(!obj[0].checkpoint, where + ' first beat is not a checkpoint (it is the level start)');
    assert.strictEqual(lvl.waves, 1, where + ' waves:1 (the sequence IS the level)');
    const types = objectiveTypes(obj);
    types.forEach(t => { assert.ok(PHASE_TYPES.includes(t), where + ' phase type is known (' + t + ')'); opTypes.add(t); });
    assert.ok(types.includes(HEADLINE[lvl.type] || lvl.type), where + ' runs its headline type (' + lvl.type + ') somewhere in ' + types.join('>'));
    const isLast = li === op.levels.length - 1;
    types.forEach((t, i) => { if (t === 'BOSS') assert.ok(isLast && lvl.isBoss && i === types.length - 1, where + ' BOSS is only the last beat of the FINAL level'); });
    if (lvl.isBoss) assert.strictEqual(types[types.length - 1], 'BOSS', where + ' FINAL ends on the BOSS beat (approach fight first)');
    assert.ok(types.filter(t => NAV_BEATS.includes(t)).length <= 1, where + ' has at most one navigation beat');
    if (li > 0 && lvl.alt) assert.ok(!op.levels[li - 1].alt && !lvl.isBoss, where + ' alt row pairs with a normal, non-boss row');
    obj.forEach((o, pi) => {
      const pw = where + ' phase ' + (pi + 1) + ' (' + o.type + ')';
      assert.notStrictEqual(missionForSector(o.type), 'none', pw + ' maps to a real mission verb');
      checkSay(o.say, pw);
      assert.ok(budgetOk(o.spawn), pw + ' spawn budget is integer counts');
      if (o.type === 'SWEEP') assert.ok(o.spawn && ((o.spawn.fighters || 0) + (o.spawn.aces || 0) + (o.spawn.squadron || 0) + (o.spawn.hostileAce ? 1 : 0)) >= 1, pw + ' a sweep has something to sweep');
      if (o.type === 'INTERCEPT') assert.ok(o.spawn && ((o.spawn.bombers || 0) + (o.spawn.courier || 0)) >= 1 && o.timer > 0, pw + ' an intercept has targets + a clock');
      if (o.type === 'INTERCEPT' && o.spawn.courier) assert.ok(!o.spawn.bombers && o.spawn.courier === 1, pw + ' a chase is one courier, no bombers');
      if (o.type === 'PENETRATE') assert.ok(o.wp >= 2 && o.ceiling >= 150, pw + ' a penetrate has waypoints + a ceiling');
      if (o.barrage) assert.ok(o.barrage.every >= 6 && o.barrage.radius > 0 && o.barrage.dmg > 0, pw + ' barrage is {every>=6, radius, dmg}');
      if (o.spawn && o.spawn.squadron) assert.ok(Array.isArray(lvl.squadron) && lvl.squadron.every(k => hasAll('callsign.' + k)), pw + ' squadron callsigns resolve');
      if (o.type === 'ESCORT') {
        assert.ok(['truck', 'transport'].includes(o.escort), pw + ' names its escort kind');
        assert.ok(Number.isInteger(o.convoy) && o.convoy >= 1, pw + ' has a convoy size');
        if (o.required != null) assert.ok(o.required >= 1 && o.required <= o.convoy, pw + ' required deliveries within the convoy');
        if (o.label) assert.ok(hasAll('ally.name.' + o.label), pw + ' ally label resolves: ally.name.' + o.label);
      }
      if (o.type === 'DEFEND') {
        assert.ok(['outpost', 'ship'].includes(o.asset), pw + ' names its asset kind');
        assert.ok(o.hold >= 30, pw + ' has a hold clock');
        if (o.label) assert.ok(hasAll('ally.name.' + o.label), pw + ' ally label resolves: ally.name.' + o.label);
      }
      if (o.events) {
        let last = -1;
        o.events.forEach((ev, ei) => {
          assert.ok(ev.at > last, pw + ' events are in time order');
          last = ev.at;
          if (o.type === 'DEFEND') assert.ok(ev.at < o.hold, pw + ' event ' + ei + ' fires inside the hold window');
          if (o.timer) assert.ok(ev.at < o.timer, pw + ' event ' + ei + ' fires inside the phase clock');
          assert.ok(budgetOk(ev.spawn), pw + ' event budget is integer counts');
          if (ev.weather) assert.ok(WEATHERS.includes(ev.weather), pw + ' event weather is known');
          if (ev.support != null) assert.strictEqual(typeof ev.support, 'boolean', pw + ' event support is boolean');
          if (ev.turncoats) assert.ok(Number.isInteger(ev.turncoats) && hasAll('callsign.' + (lvl.turncoat || 'hound')), pw + ' turncoats + callsign');
          if (ev.banner) assert.ok(hasAll(ev.banner), pw + ' event banner resolves');
          if (ev.say) checkSay(ev.say, pw + ' event ' + ei);
        });
      }
    });
    if (lvl.boss) {
      assert.ok(hasAll(lvl.boss.introKey), where + ' boss entrance line resolves: ' + lvl.boss.introKey);
      lvl.boss.phases.forEach((ph, i) => { if (ph.say) assert.ok(hasAll('comms.' + ph.say), where + ' boss phase ' + (i + 1) + ' taunt resolves'); });
    }
  });
  assert.ok(opTypes.size >= 6, op.id + ' mixes at least 6 distinct beat types across the operation (got ' + [...opTypes].join(',') + ')');
}

console.log('objective-phases.test.js PASS (' + commsKeys + ' radio lines resolved ×3 languages)');
