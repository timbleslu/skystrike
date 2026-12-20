'use strict';
const assert = require('assert');
const { OPERATIONS, levelPlan, levelBlurbKey, sectorMission } = require('../js/opmap.js');
const { LEVEL_WAVE_CAP } = require('../js/core.js');

assert.strictEqual(sectorMission('FURBALL'), 'sweep', 'FURBALL → sweep');
assert.strictEqual(sectorMission('INTERCEPT'), 'intercept', 'INTERCEPT → intercept');
assert.strictEqual(sectorMission('STRIKE'), 'strike', 'STRIKE → strike');
assert.strictEqual(sectorMission('ESCORT'), 'escort', 'ESCORT → escort');
assert.strictEqual(sectorMission('DEFEND'), 'defend', 'DEFEND → defend');
assert.strictEqual(sectorMission('RECON'), 'recon', 'RECON → recon');
assert.strictEqual(sectorMission('STEALTH'), 'stealth', 'STEALTH → stealth');
assert.strictEqual(sectorMission('ELITE'), 'none', 'ELITE → none (elite-ace furball, no objective)');
assert.strictEqual(sectorMission('DEPOT'), 'none', 'DEPOT → none');
assert.strictEqual(sectorMission('FINAL'), 'boss', 'FINAL → boss');

assert.ok(Array.isArray(OPERATIONS), 'OPERATIONS is an array');
assert.strictEqual(sectorMission('PENETRATE'), 'penetrate', 'PENETRATE → penetrate');
assert.strictEqual(OPERATIONS.length, 4, 'four acts of one war (campaign redesign 2026-12)');
assert.deepStrictEqual(OPERATIONS.map(function (o) { return o.id; }), ['sarai', 'kessel', 'harrow', 'northreach'], 'act ids in order');
assert.deepStrictEqual(OPERATIONS.map(function (o) { return o.levels.length; }), [4, 5, 5, 4], 'mission rows 4/5/5/4 (18 missions, 2 branch alternates)');
assert.strictEqual(OPERATIONS.reduce(function (n, o) { return n + o.levels.filter(function (l) { return l.alt; }).length; }, 0), 2, 'exactly two branch points');

const MISSION_TYPES = ['RECON', 'FURBALL', 'STEALTH', 'PENETRATE', 'INTERCEPT', 'DEFEND', 'ESCORT', 'STRIKE'];

OPERATIONS.forEach(function (op) {
  assert.strictEqual(typeof op.nameKey, 'string', op.id + ' has a nameKey');
  assert.strictEqual(typeof op.loreKey, 'string', op.id + ' has a loreKey');
  assert.ok(op.levels.length > 0, op.id + ' has levels');

  op.levels.forEach(function (lvl, i) {
    const where = op.id + '.' + lvl.id;
    assert.strictEqual(typeof lvl.nameKey, 'string', where + ' nameKey is a string');
    assert.strictEqual(typeof lvl.loreKey, 'string', where + ' loreKey is a string');
    assert.strictEqual(typeof lvl.objectivesKey, 'string', where + ' objectivesKey is a string');
    assert.strictEqual(typeof lvl.enemyIntelKey, 'string', where + ' enemyIntelKey is a string');
    assert.ok(lvl.spawn && typeof lvl.spawn === 'object', where + ' has a spawn object');
    assert.strictEqual(typeof lvl.spawn.fighters, 'number', where + ' spawn.fighters is numeric');
    assert.strictEqual(typeof lvl.spawn.aces, 'number', where + ' spawn.aces is numeric');
    assert.strictEqual(typeof lvl.spawn.bombers, 'number', where + ' spawn.bombers is numeric');

    const isLast = (i === op.levels.length - 1);
    if (isLast) {
      assert.strictEqual(lvl.type, 'FINAL', where + ' (last) is a FINAL boss');
      assert.strictEqual(lvl.isBoss, true, where + ' (last) isBoss');
      assert.ok(lvl.boss && Array.isArray(lvl.boss.phases), where + ' has boss.phases');
      assert.strictEqual(lvl.boss.phases.length, 3, where + ' has exactly 3 boss phases');
    } else {
      assert.ok(MISSION_TYPES.indexOf(lvl.type) !== -1, where + ' type is a valid sectorMission input (' + lvl.type + ')');
      assert.notStrictEqual(sectorMission(lvl.type), 'boss', where + ' non-boss type does not resolve to boss');
      assert.ok(!lvl.isBoss, where + ' non-last level is not a boss');
    }

    if (lvl.type === 'RECON' || lvl.type === 'STEALTH') {
      assert.strictEqual(lvl.waves, 1, where + ' (' + lvl.type + ') has waves === 1');
    }
  });
});

const recon = OPERATIONS[0].levels[0];
const rPlan = levelPlan(recon);
assert.notStrictEqual(rPlan, recon.spawn, 'levelPlan returns a NEW object (not the spawn row)');
assert.strictEqual(rPlan.fighters, 4, 'lowTide plan carries authored fighters');
assert.strictEqual(rPlan.mission, 'penetrate', 'lowTide plan mission = penetrate');
assert.strictEqual(rPlan.boss, false, 'lowTide plan is not a boss');
assert.strictEqual(rPlan.weather, 'clear', 'lowTide plan carries authored weather');
assert.strictEqual(rPlan.tod, 0, 'lowTide plan carries authored tod');
const bossLvl = OPERATIONS[0].levels[3];
const bPlan = levelPlan(bossLvl);
assert.strictEqual(bPlan.boss, true, 'rook plan flags boss:true (type FINAL)');
assert.strictEqual(bPlan.mission, 'boss', 'rook plan mission = boss');

const { levelConds } = require('../js/meta.js');
const VALID_STAR_TYPES = ['kills', 'clean', 'objective', 'noDamage', 'accuracy', 'flawless', 'gunOnly', 'noFlares', 'fastClear', 'killsN', 'alliesIntact', 'stayLow', 'silent', 'noBarrage'];
const KNOWN_BOSS_PATTERNS = ['standoff', 'headOn', 'dive', 'mirror'];
const KNOWN_BOSS_FLAGS = ['chaff', 'mirror'];

const allLevelIds = [];
OPERATIONS.forEach(function (op) { op.levels.forEach(function (lvl) { allLevelIds.push(lvl.id); }); });
assert.strictEqual(new Set(allLevelIds).size, allLevelIds.length, 'every level id is unique across all operations');

OPERATIONS.forEach(function (op) {
  op.levels.forEach(function (lvl, i) {
    const where = op.id + '.' + lvl.id;
    assert.ok(Number.isInteger(lvl.waves) && lvl.waves >= 1 && lvl.waves <= LEVEL_WAVE_CAP,
      where + ' waves is an int in 1..' + LEVEL_WAVE_CAP + ' (got ' + lvl.waves + ')');
    assert.strictEqual(new Set(levelConds(lvl).map(c => c.type)).size, 3, where + ' must have three distinct goals');
    assert.ok(lvl.starUnique && typeof lvl.starUnique === 'object', where + ' has a starUnique descriptor');
    assert.ok(VALID_STAR_TYPES.indexOf(lvl.starUnique.type) !== -1,
      where + ' starUnique.type is a valid starCondMet type (' + lvl.starUnique.type + ')');
    if (Array.isArray(lvl.stars)) lvl.stars.forEach(function (c) {
      assert.ok(c && VALID_STAR_TYPES.indexOf(c.type) !== -1, where + ' stars[] type is a valid starCondMet type (' + (c && c.type) + ')');
    });
    const isLast = (i === op.levels.length - 1);
    if (isLast) {
      assert.strictEqual(lvl.type, 'FINAL', where + ' (last) is FINAL');
      assert.ok(lvl.boss && Array.isArray(lvl.boss.phases) && lvl.boss.phases.length === 3, where + ' boss has 3 phases');
      assert.strictEqual(typeof lvl.boss.callsignKey, 'string', where + ' boss has a callsignKey');
      assert.strictEqual(typeof lvl.boss.introKey, 'string', where + ' boss has an introKey');
      assert.strictEqual(typeof lvl.boss.shape, 'string', where + ' boss names its airframe (boss.shape)');
      lvl.boss.phases.forEach(function (ph, pi) {
        const pw = where + ' phase ' + (pi + 1);
        assert.strictEqual(typeof ph.descKey, 'string', pw + ' has a descKey');
        assert.strictEqual(typeof ph.turnMul, 'number', pw + ' turnMul numeric');
        assert.strictEqual(typeof ph.fireMul, 'number', pw + ' fireMul numeric');
        assert.strictEqual(typeof ph.extraMissiles, 'number', pw + ' extraMissiles numeric');
        if (ph.pattern != null) assert.ok(KNOWN_BOSS_PATTERNS.indexOf(ph.pattern) !== -1, pw + ' pattern is known (' + ph.pattern + ')');
        if (ph.flags != null) { assert.ok(Array.isArray(ph.flags), pw + ' flags is an array'); ph.flags.forEach(function (f) { assert.ok(KNOWN_BOSS_FLAGS.indexOf(f) !== -1, pw + ' flag is known (' + f + ')'); }); }
      });
    }
  });
});

const I18N = require('./lib/i18n.js').loadI18N();
const langKeys = { EN: new Set(Object.keys(I18N.EN)), ZH: new Set(Object.keys(I18N.ZH)), KO: new Set(Object.keys(I18N.KO)) };
assert.ok(langKeys.EN.size > 100 && langKeys.ZH.size > 100 && langKeys.KO.size > 100, 'i18n scrape found all three language dicts');

const opKeys = new Set();
OPERATIONS.forEach(function (op) {
  [op.nameKey, op.theaterKey, op.loreKey].forEach(function (k) { if (k) opKeys.add(k); });
  op.levels.forEach(function (lvl) {
    [lvl.nameKey, lvl.loreKey, lvl.objectivesKey, lvl.enemyIntelKey].forEach(function (k) { if (k) opKeys.add(k); });
    const bk = levelBlurbKey(lvl); if (bk) opKeys.add(bk);
    if (lvl.boss) {
      if (lvl.boss.callsignKey) opKeys.add(lvl.boss.callsignKey);
      if (lvl.boss.introKey) opKeys.add(lvl.boss.introKey);
      (lvl.boss.phases || []).forEach(function (ph) { if (ph.descKey) opKeys.add(ph.descKey); });
    }
  });
});
assert.ok(opKeys.size >= 100, 'campaign references the full key set (got ' + opKeys.size + ')');
opKeys.forEach(function (k) {
  ['EN', 'ZH', 'KO'].forEach(function (L) {
    assert.ok(langKeys[L].has(k), 'campaign key resolves in ' + L + ': ' + k);
  });
});

console.log('ok - operation map: OPERATIONS table, levelPlan, sector missions, set-pieces');
console.log('ok - campaign text: table-shape invariants + EN/ZH/KO i18n parity (' + opKeys.size + ' keys)');
