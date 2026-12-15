'use strict';
// Campaign redesign (2026-12): branch slots, the PENETRATE ceiling meter, checkpoint resume, the
// campaign prune, the new star conditions and the set-piece plumbing in planPhase.
const assert = require('assert');
const core = require('../js/core.js');
const { levelSlots, slotMembers, slotCount, nextSlotIdx, slotLetter, isLevelUnlocked, levelState, markLevelCleared,
  ceilingDelta, checkpointPhase, pruneCampaign, campaignSpawnedKillCount } = core;
const { OPERATIONS } = require('../js/opmap.js');
const { planPhase, missionForSector, startMission, tickMission } = require('../js/missions.js');
const { starCondMet, starCondLive, starsForType, levelRunDelta } = require('../js/meta.js');

// ---- branch slots
const L = [{ id: 'a' }, { id: 'b' }, { id: 'c', alt: true }, { id: 'd' }];
assert.deepStrictEqual(levelSlots(L), [0, 1, 1, 2], 'alt row shares the previous slot');
assert.deepStrictEqual(slotMembers(L, 1), [1, 2], 'slot 1 holds both alternatives');
assert.strictEqual(slotCount(L), 3, '4 rows, 3 slots');
assert.strictEqual(nextSlotIdx(L, 0), 1, 'after a → the branch slot');
assert.strictEqual(nextSlotIdx(L, 1), 3, 'after either alternative → d');
assert.strictEqual(nextSlotIdx(L, 2), 3, 'after either alternative → d');
assert.strictEqual(nextSlotIdx(L, 3), -1, 'last slot has no next');
assert.deepStrictEqual([0, 1, 2, 3].map(i => slotLetter(L, i)), ['', 'A', 'B', ''], 'branch letters');

const OPS = [{ id: 'op', levels: L }];
let camp = {};
assert.strictEqual(levelState(camp, OPS, 'op', 0), 'unlocked', 'first slot open');
assert.strictEqual(levelState(camp, OPS, 'op', 1), 'locked', 'branch locked before a');
camp = markLevelCleared(camp, OPS, 'op', 0, 100, 3, 'a');
assert.ok(isLevelUnlocked(camp, OPS, 'op', 1) && isLevelUnlocked(camp, OPS, 'op', 2), 'clearing a opens BOTH alternatives');
assert.ok(!isLevelUnlocked(camp, OPS, 'op', 3), 'd stays locked until one alternative is cleared');
camp = markLevelCleared(camp, OPS, 'op', 2, 100, 2, 'c');
assert.ok(isLevelUnlocked(camp, OPS, 'op', 3), 'clearing the B alternative alone opens d');
assert.ok(isLevelUnlocked(camp, OPS, 'op', 1), 'the untaken alternative stays playable');

// ---- real data: every act's slots chain, branch rows are where the design puts them
const alts = [];
OPERATIONS.forEach(op => op.levels.forEach((l, i) => { if (l.alt) alts.push(op.id + ':' + slotLetter(op.levels, i)); }));
assert.deepStrictEqual(alts, ['kessel:B', 'harrow:B'], 'branch points in Act II and Act III');
assert.strictEqual(OPERATIONS.reduce((n, op) => n + slotCount(op.levels), 0), 16, '16 missions on any path through the war');

// ---- PENETRATE ceiling meter
assert.ok(ceilingDelta(100, 300, 1) < 0, 'under the ceiling the meter decays');
assert.ok(ceilingDelta(310, 300, 1) > 0, 'over the ceiling it rises');
assert.ok(ceilingDelta(900, 300, 1) > ceilingDelta(400, 300, 1), 'higher over the ceiling rises faster');
assert.ok(ceilingDelta(5000, 300, 1) === ceilingDelta(900, 300, 1), 'rise is capped at 3x');
const pen = startMission('penetrate', 1);
pen.params.waypoints = [{ hit: true }, { hit: false }];
assert.strictEqual(tickMission(pen, 0.1).status, 'active', 'penetrate is active until every waypoint is reached');
pen.params.spotted = true; pen.params.spot = 1;
assert.strictEqual(tickMission(pen, 0.1).status, 'active', 'being spotted never fails a penetrate');
pen.params.waypoints[1].hit = true;
assert.strictEqual(tickMission(pen, 0.1).status, 'won', 'all waypoints → won');
assert.strictEqual(missionForSector('PENETRATE'), 'penetrate', 'PENETRATE verb');

// ---- checkpoints
const ph = [{}, { checkpoint: true }, {}, { checkpoint: true }];
assert.strictEqual(checkpointPhase(ph, 0), 0, 'nothing reached → level start');
assert.strictEqual(checkpointPhase(ph, 2), 1, 'past the first checkpoint → resume there');
assert.strictEqual(checkpointPhase(ph, 3), 3, 'reached the second → resume there');
assert.strictEqual(checkpointPhase(ph, 99), 3, 'clamped to the phase list');
assert.strictEqual(checkpointPhase(null, 2), 0, 'no phases → 0');

// ---- prune
assert.deepStrictEqual(Object.keys(pruneCampaign({ sarai: {}, ironVeil: {}, polarVortex: {} }, OPERATIONS)), ['sarai'], 'old operations are dropped');

// ---- planPhase carries the set-piece fields
const p1 = planPhase({ type: 'PENETRATE', wp: 4, ceiling: 280, say: [['ovl', 'x']] }, 1, 1, 3, true);
assert.strictEqual(p1.verb, 'penetrate');
assert.strictEqual(p1.mission.target, 4, 'wp count is the target');
assert.strictEqual(p1.mission.params.ceiling, 280, 'ceiling carried');
const p2 = planPhase({ type: 'INTERCEPT', timer: 75, checkpoint: true, spawn: { courier: 1 }, barrage: { every: 10, radius: 200, dmg: 9 } }, 1, 2, 3, false);
assert.strictEqual(p2.mission.target, 1, 'a chase needs the one courier');
assert.ok(p2.spawnRequests.some(r => r.kind === 'courier'), 'courier spawn request');
assert.strictEqual(p2.checkpoint, true, 'checkpoint flag carried');
assert.deepStrictEqual(p2.barrage, { every: 10, radius: 200, dmg: 9 }, 'barrage carried');
assert.strictEqual(campaignSpawnedKillCount('intercept', { courier: 1 }), 1, 'courier counts as an intercept kill');
const p3 = planPhase({ type: 'SWEEP', spawn: { squadron: 3, fighters: 1 } }, 1, 1, 2, true);
assert.strictEqual(p3.mission.target, 4, 'squadron aces count toward the sweep');

// ---- stars
assert.ok(starCondMet({ type: 'stayLow' }, { missions: 1, spotted: 0 }), 'stayLow met when never spotted');
assert.ok(!starCondMet({ type: 'stayLow' }, { missions: 1, spotted: 1 }), 'stayLow lost once spotted');
assert.ok(starCondMet({ type: 'noBarrage' }, { missions: 1 }), 'noBarrage met with no hits');
assert.ok(!starCondMet({ type: 'noBarrage' }, { missions: 1, barrageHits: 2 }), 'noBarrage lost on a hit');
assert.strictEqual(starCondLive({ type: 'noBarrage' }, { barrageHits: 1 }).state, 'fail', 'live tracker shows the loss');
assert.deepStrictEqual([levelRunDelta({ spotted: 3, barrageHits: 5 }, { spotted: 1, barrageHits: 1 })].map(d => [d.spotted, d.barrageHits])[0], [2, 4], 'per-level deltas track the new counters');
assert.strictEqual(starsForType('PENETRATE')[0].type, 'objective', 'PENETRATE type stars');

console.log('ok - campaign redesign: branch slots, penetrate ceiling, checkpoints, prune, set-piece plan fields, new stars');
