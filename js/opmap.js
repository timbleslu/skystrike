/* SKYSTRIKE — opmap.js: the OPERATIONS campaign data + level plans. Schema: docs/level-authoring.md.
   Meta is keyed on `${opId}.${id}` — ids are stable and MUST NOT be renumbered.
   Campaign redesign 2026-12: ONE war in four acts (Halden Accord vs the Varn Directorate), each mission
   built around one signature set piece. `alt: true` rows are branch alternatives sharing a slot with the
   row before them; `checkpoint: true` beats are where a retry resumes. */
let opSector = null;    // currently-flying sector type or null

const OPERATIONS = [
  {
    id: 'sarai', biome: 'tropical', nameKey: 'op.sarai.name', theaterKey: 'op.sarai.theater', loreKey: 'op.sarai.lore',
    levels: [
      { id: 'lowTide', coords: { x: 16, y: 78 }, nameKey: 'op.sarai.l1.name', type: 'PENETRATE', loreKey: 'op.sarai.l1.blurb', objectivesKey: 'op.sarai.l1.obj', enemyIntelKey: 'op.sarai.l1.intel', starUnique: { type: 'stayLow' }, waves: 1,
        spawn: { fighters: 4, aces: 0, bombers: 0, ground: false, weather: 'clear', tod: 0, hostileAce: false },
        objectives: [
          { type: 'PENETRATE', wp: 3, ceiling: 300, say: [['ovl', 'c.lt.1'], ['pike', 'c.lt.2']], events: [{ at: 30, say: [['enemy', 'c.lt.3']] }] },
          { type: 'STRIKE', site: 'outpost', checkpoint: true, say: [['ovl', 'c.lt.4']], events: [{ at: 8, spawn: { fighters: 2 }, say: [['ovl', 'c.lt.5']] }] },
          { type: 'SWEEP', spawn: { fighters: 2 }, say: [['pike', 'c.lt.6']], events: [{ at: 20, spawn: { fighters: 1 }, say: [['enemy', 'c.lt.7']] }] },
        ] },
      { id: 'paperWall', coords: { x: 40, y: 64 }, nameKey: 'op.sarai.l2.name', type: 'INTERCEPT', loreKey: 'op.sarai.l2.blurb', objectivesKey: 'op.sarai.l2.obj', enemyIntelKey: 'op.sarai.l2.intel', starUnique: { type: 'alliesIntact' }, waves: 1,
        spawn: { fighters: 7, aces: 0, bombers: 4, ground: false, weather: 'clear', tod: 1, hostileAce: false },
        objectives: [
          { type: 'INTERCEPT', timer: 90, spawn: { bombers: 3, fighters: 1 }, say: [['ovl', 'c.pw.1'], ['pike', 'c.pw.2']] },
          { type: 'DEFEND', asset: 'ship', label: 'halcyon', hold: 70, checkpoint: true, spawn: { fighters: 2, drones: 4 }, say: [['ovl', 'c.pw.3'], ['ally', 'c.pw.4']],
            events: [{ at: 24, spawn: { bombers: 1 }, say: [['ally', 'c.pw.5']] }, { at: 46, spawn: { fighters: 2 } }] },
          { type: 'SWEEP', spawn: { fighters: 2 }, say: [['pike', 'c.pw.6'], ['enemy', 'c.pw.7']] },
        ] },
      { id: 'beachhead', coords: { x: 66, y: 72 }, nameKey: 'op.sarai.l3.name', type: 'ESCORT', loreKey: 'op.sarai.l3.blurb', objectivesKey: 'op.sarai.l3.obj', enemyIntelKey: 'op.sarai.l3.intel', starUnique: { type: 'noBarrage' }, waves: 1,
        spawn: { fighters: 8, aces: 0, bombers: 1, ground: true, weather: 'clear', tod: 0, hostileAce: false },
        objectives: [
          { type: 'ESCORT', escort: 'truck', label: 'landing', convoy: 3, spawn: { fighters: 2 }, say: [['ally', 'c.bh.1'], ['ovl', 'c.bh.2']], events: [{ at: 28, spawn: { fighters: 2 }, say: [['enemy', 'c.bh.3']] }] },
          { type: 'DEFEND', asset: 'outpost', label: 'beachhead', hold: 60, checkpoint: true, barrage: { every: 12, radius: 260, dmg: 16 }, spawn: { fighters: 2 }, say: [['ovl', 'c.bh.4'], ['pike', 'c.bh.5']], events: [{ at: 30, spawn: { bombers: 1 } }] },
          { type: 'STRIKE', site: 'fortified', barrage: { every: 10, radius: 260, dmg: 16 }, say: [['hq', 'c.bh.6']], events: [{ at: 15, spawn: { fighters: 2 }, say: [['ally', 'c.bh.7']] }] },
        ] },
      { id: 'rook', coords: { x: 58, y: 30 }, nameKey: 'op.sarai.l4.name', type: 'FINAL', loreKey: 'op.sarai.l4.blurb', objectivesKey: 'op.sarai.l4.obj', enemyIntelKey: 'op.sarai.l4.intel', starUnique: { type: 'killsN', n: 6 }, waves: 1, isBoss: true,
        squadron: ['sable.s5', 'sable.s6', 'sable.s7'],
        spawn: { fighters: 3, aces: 3, bombers: 0, ground: false, weather: 'clear', tod: 2, hostileAce: false },
        objectives: [
          { type: 'SWEEP', spawn: { fighters: 3 }, say: [['ovl', 'c.rk.1']] },
          { type: 'SWEEP', spawn: { squadron: 3 }, say: [['sable', 'c.rk.2'], ['pike', 'c.rk.3']], events: [{ at: 20, say: [['sable', 'c.rk.4']] }] },
          { type: 'BOSS', checkpoint: true, say: [['ovl', 'c.rk.5']] },
        ],
        boss: { shape: 'J20', callsignKey: 'boss.rook', introKey: 'comms.c.rk.boss', phases: [
          { descKey: 'boss.rook.p1', turnMul: 1.0, fireMul: 1.0, extraMissiles: 0, pattern: 'standoff' },
          { descKey: 'boss.rook.p2', turnMul: 1.2, fireMul: 1.2, extraMissiles: 2, flags: ['chaff'], say: 'c.rk.p2' },
          { descKey: 'boss.rook.p3', turnMul: 1.4, fireMul: 1.1, extraMissiles: 0, pattern: 'headOn', say: 'c.rk.p3' },
        ] } },
    ],
  },
  {
    id: 'kessel', biome: 'desert', nameKey: 'op.kessel.name', theaterKey: 'op.kessel.theater', loreKey: 'op.kessel.lore',
    levels: [
      { id: 'deadLetter', coords: { x: 14, y: 60 }, nameKey: 'op.kessel.l1.name', type: 'INTERCEPT', loreKey: 'op.kessel.l1.blurb', objectivesKey: 'op.kessel.l1.obj', enemyIntelKey: 'op.kessel.l1.intel', starUnique: { type: 'fastClear', n: 420 }, waves: 1,
        squadron: ['sable.s5'],
        spawn: { fighters: 5, aces: 2, bombers: 0, ground: false, weather: 'clear', tod: 0, hostileAce: false },
        objectives: [
          { type: 'SWEEP', spawn: { fighters: 3 }, say: [['ovl', 'c.dl.1'], ['pike', 'c.dl.2']] },
          { type: 'INTERCEPT', timer: 75, checkpoint: true, spawn: { courier: 1 }, say: [['ovl', 'c.dl.3'], ['hq', 'c.dl.4']], events: [{ at: 12, spawn: { squadron: 1 }, say: [['sable', 'c.dl.5']] }] },
          { type: 'SWEEP', spawn: { fighters: 2, aces: 1 }, say: [['pike', 'c.dl.6'], ['enemy', 'c.dl.7']] },
        ] },
      { id: 'blackPipe', coords: { x: 34, y: 30 }, nameKey: 'op.kessel.l2.name', type: 'STEALTH', loreKey: 'op.kessel.l2.blurb', objectivesKey: 'op.kessel.l2.obj', enemyIntelKey: 'op.kessel.l2.intel', starUnique: { type: 'silent' }, waves: 1,
        spawn: { fighters: 5, aces: 0, bombers: 0, ground: true, weather: 'clear', tod: 2, hostileAce: false },
        objectives: [
          { type: 'STEALTH', wp: 1, say: [['ovl', 'c.bp.1'], ['pike', 'c.bp.2']] },
          { type: 'STRIKE', site: 'fortified', timer: 120, checkpoint: true, say: [['hq', 'c.bp.3']], events: [{ at: 15, spawn: { fighters: 2 }, say: [['enemy', 'c.bp.4']] }] },
          { type: 'SWEEP', spawn: { fighters: 3 }, say: [['ovl', 'c.bp.5']] },
        ] },
      { id: 'glassStorm', alt: true, coords: { x: 38, y: 78 }, nameKey: 'op.kessel.l3.name', type: 'PENETRATE', loreKey: 'op.kessel.l3.blurb', objectivesKey: 'op.kessel.l3.obj', enemyIntelKey: 'op.kessel.l3.intel', starUnique: { type: 'stayLow' }, waves: 1,
        spawn: { fighters: 5, aces: 0, bombers: 0, ground: true, weather: 'storm', tod: 1, hostileAce: false },
        objectives: [
          { type: 'PENETRATE', wp: 4, ceiling: 280, say: [['ovl', 'c.gs.1'], ['pike', 'c.gs.2']], events: [{ at: 30, say: [['ovl', 'c.gs.3']] }] },
          { type: 'STRIKE', site: 'outpost', timer: 110, checkpoint: true, say: [['hq', 'c.gs.4']], events: [{ at: 20, spawn: { fighters: 2 }, say: [['enemy', 'c.gs.5']] }] },
          { type: 'SWEEP', spawn: { fighters: 3 }, say: [['pike', 'c.gs.6']] },
        ] },
      { id: 'lanceFall', coords: { x: 62, y: 56 }, nameKey: 'op.kessel.l4.name', type: 'DEFEND', loreKey: 'op.kessel.l4.blurb', objectivesKey: 'op.kessel.l4.obj', enemyIntelKey: 'op.kessel.l4.intel', starUnique: { type: 'noBarrage' }, waves: 1,
        spawn: { fighters: 8, aces: 0, bombers: 1, ground: true, weather: 'clear', tod: 1, hostileAce: false },
        objectives: [
          { type: 'DEFEND', asset: 'outpost', label: 'kessel', hold: 75, barrage: { every: 13, radius: 280, dmg: 16 }, spawn: { fighters: 2 }, say: [['ally', 'c.lf.1'], ['ovl', 'c.lf.2']],
            events: [{ at: 25, spawn: { bombers: 1 }, say: [['pike', 'c.lf.3']] }, { at: 50, spawn: { fighters: 2 } }] },
          { type: 'STRIKE', site: 'fortified', checkpoint: true, barrage: { every: 9, radius: 260, dmg: 18 }, say: [['hq', 'c.lf.4'], ['ovl', 'c.lf.5']], events: [{ at: 20, spawn: { fighters: 2 }, say: [['enemy', 'c.lf.6']] }] },
          { type: 'SWEEP', spawn: { fighters: 2 }, say: [['pike', 'c.lf.7']] },
        ] },
      { id: 'mirage', coords: { x: 82, y: 32 }, nameKey: 'op.kessel.l5.name', type: 'FINAL', loreKey: 'op.kessel.l5.blurb', objectivesKey: 'op.kessel.l5.obj', enemyIntelKey: 'op.kessel.l5.intel', starUnique: { type: 'noFlares' }, waves: 1, isBoss: true,
        spawn: { fighters: 3, aces: 1, bombers: 0, ground: false, weather: 'clear', tod: 1, hostileAce: false },
        objectives: [
          { type: 'SWEEP', spawn: { fighters: 3, aces: 1 }, say: [['ovl', 'c.mi.1'], ['sable', 'c.mi.2']], events: [{ at: 20, weather: 'storm', say: [['ovl', 'c.mi.3']] }] },
          { type: 'BOSS', checkpoint: true, say: [['pike', 'c.mi.4']] },
        ],
        boss: { shape: 'SU57', callsignKey: 'boss.mirage', introKey: 'comms.c.mi.boss', phases: [
          { descKey: 'boss.mirage.p1', turnMul: 1.0, fireMul: 1.0, extraMissiles: 0, pattern: 'standoff', weather: 'storm' },
          { descKey: 'boss.mirage.p2', turnMul: 1.2, fireMul: 1.2, extraMissiles: 2, flags: ['mirror'], say: 'c.mi.p2' },
          { descKey: 'boss.mirage.p3', turnMul: 1.5, fireMul: 1.0, extraMissiles: 0, pattern: 'dive', say: 'c.mi.p3' },
        ] } },
    ],
  },
  {
    id: 'harrow', biome: 'alpine', nameKey: 'op.harrow.name', theaterKey: 'op.harrow.theater', loreKey: 'op.harrow.lore',
    levels: [
      { id: 'highRoad', coords: { x: 12, y: 80 }, nameKey: 'op.harrow.l1.name', type: 'ESCORT', loreKey: 'op.harrow.l1.blurb', objectivesKey: 'op.harrow.l1.obj', enemyIntelKey: 'op.harrow.l1.intel', starUnique: { type: 'noFlares' }, waves: 1,
        squadron: ['sable.s6'],
        spawn: { fighters: 9, aces: 1, bombers: 0, ground: false, weather: 'clear', tod: 0, hostileAce: false },
        objectives: [
          { type: 'SWEEP', spawn: { fighters: 2 }, say: [['ovl', 'c.hr.1'], ['hq', 'c.hr.2']] },
          { type: 'ESCORT', escort: 'transport', label: 'envoy', convoy: 1, checkpoint: true, spawn: { fighters: 2 }, say: [['ally', 'c.hr.3'], ['pike', 'c.hr.4']],
            events: [{ at: 24, spawn: { squadron: 1, fighters: 1 }, say: [['sable', 'c.hr.5']] }, { at: 48, spawn: { fighters: 2 }, say: [['ally', 'c.hr.6']] }] },
          { type: 'SWEEP', spawn: { fighters: 2 }, say: [['ally', 'c.hr.7']] },
        ] },
      { id: 'whiteFlag', coords: { x: 36, y: 52 }, nameKey: 'op.harrow.l2.name', type: 'FURBALL', loreKey: 'op.harrow.l2.blurb', objectivesKey: 'op.harrow.l2.obj', enemyIntelKey: 'op.harrow.l2.intel', starUnique: { type: 'killsN', n: 7 }, waves: 1,
        turncoat: 'hound',
        spawn: { fighters: 6, aces: 1, bombers: 1, ground: false, weather: 'clear', tod: 1, hostileAce: false },
        objectives: [
          { type: 'DEFEND', asset: 'outpost', label: 'summit', hold: 55, spawn: { fighters: 2, bombers: 1 }, say: [['hq', 'c.wf.1'], ['ovl', 'c.wf.2']], events: [{ at: 20, say: [['ally', 'c.wf.3']] }] },
          { type: 'SWEEP', checkpoint: true, spawn: { fighters: 1 }, say: [['hound', 'c.wf.4'], ['pike', 'c.wf.5']],
            events: [{ at: 2, turncoats: 3, support: false, say: [['ovl', 'c.wf.6']] }, { at: 25, spawn: { fighters: 2 }, say: [['hq', 'c.wf.7']] }] },
          { type: 'SWEEP', spawn: { aces: 1, fighters: 1 }, say: [['pike', 'c.wf.8']] },
        ] },
      { id: 'ghostFreq', coords: { x: 56, y: 26 }, nameKey: 'op.harrow.l3.name', type: 'PENETRATE', loreKey: 'op.harrow.l3.blurb', objectivesKey: 'op.harrow.l3.obj', enemyIntelKey: 'op.harrow.l3.intel', starUnique: { type: 'stayLow' }, waves: 1, noSupport: true,
        turncoat: 'hound',
        spawn: { fighters: 4, aces: 0, bombers: 0, ground: true, weather: 'fog', tod: 2, hostileAce: false },
        objectives: [
          { type: 'PENETRATE', wp: 4, ceiling: 300, say: [['pike', 'c.gf.1']], events: [{ at: 30, say: [['enemy', 'c.gf.2']] }] },
          { type: 'STRIKE', site: 'outpost', checkpoint: true, say: [['pike', 'c.gf.3']], events: [{ at: 12, spawn: { fighters: 2 }, say: [['hound', 'c.gf.4']] }] },
          { type: 'SWEEP', spawn: { fighters: 2 }, say: [['ovl', 'c.gf.5']] },
        ] },
      { id: 'coldHands', alt: true, coords: { x: 62, y: 70 }, nameKey: 'op.harrow.l4.name', type: 'INTERCEPT', loreKey: 'op.harrow.l4.blurb', objectivesKey: 'op.harrow.l4.obj', enemyIntelKey: 'op.harrow.l4.intel', starUnique: { type: 'fastClear', n: 420 }, waves: 1, noSupport: true,
        turncoat: 'hound',
        spawn: { fighters: 4, aces: 0, bombers: 0, ground: false, weather: 'clear', tod: 1, hostileAce: false },
        objectives: [
          { type: 'SWEEP', spawn: { fighters: 2 }, say: [['pike', 'c.ch.1']] },
          { type: 'INTERCEPT', timer: 75, checkpoint: true, spawn: { courier: 1 }, say: [['pike', 'c.ch.2'], ['hq', 'c.ch.3']], events: [{ at: 10, turncoats: 2, say: [['hound', 'c.ch.4']] }] },
          { type: 'SWEEP', spawn: { fighters: 2 }, say: [['pike', 'c.ch.5']] },
        ] },
      { id: 'halberd', coords: { x: 84, y: 40 }, nameKey: 'op.harrow.l5.name', type: 'FINAL', loreKey: 'op.harrow.l5.blurb', objectivesKey: 'op.harrow.l5.obj', enemyIntelKey: 'op.harrow.l5.intel', starUnique: { type: 'noFlares' }, waves: 1, isBoss: true, noSupport: true,
        spawn: { fighters: 3, aces: 1, bombers: 0, ground: false, weather: 'fog', tod: 1, hostileAce: false },
        objectives: [
          { type: 'SWEEP', spawn: { fighters: 3, aces: 1 }, say: [['pike', 'c.hb.1'], ['sable', 'c.hb.2']] },
          { type: 'BOSS', checkpoint: true, say: [['pike', 'c.hb.3']] },
        ],
        boss: { shape: 'J36', callsignKey: 'boss.halberd', introKey: 'comms.c.hb.boss', phases: [
          { descKey: 'boss.halberd.p1', turnMul: 0.9, fireMul: 1.2, extraMissiles: 2, pattern: 'standoff' },
          { descKey: 'boss.halberd.p2', turnMul: 1.2, fireMul: 1.3, extraMissiles: 2, weather: 'storm', flags: ['chaff'], say: 'c.hb.p2' },
          { descKey: 'boss.halberd.p3', turnMul: 1.5, fireMul: 1.0, extraMissiles: 0, pattern: 'headOn', say: 'c.hb.p3' },
        ] } },
    ],
  },
  {
    id: 'northreach', biome: 'arctic', nameKey: 'op.northreach.name', theaterKey: 'op.northreach.theater', loreKey: 'op.northreach.lore',
    levels: [
      { id: 'thinIce', coords: { x: 14, y: 70 }, nameKey: 'op.northreach.l1.name', type: 'ESCORT', loreKey: 'op.northreach.l1.blurb', objectivesKey: 'op.northreach.l1.obj', enemyIntelKey: 'op.northreach.l1.intel', starUnique: { type: 'stayLow' }, waves: 1, noSupport: true,
        spawn: { fighters: 7, aces: 1, bombers: 0, ground: false, weather: 'clear', tod: 2, hostileAce: false },
        objectives: [
          { type: 'PENETRATE', wp: 2, ceiling: 300, say: [['pike', 'c.ti.0']] },
          { type: 'ESCORT', escort: 'transport', label: 'tanker', convoy: 1, checkpoint: true, spawn: { fighters: 2 }, say: [['pike', 'c.ti.1'], ['ally', 'c.ti.2']],
            events: [{ at: 25, weather: 'fog', spawn: { fighters: 2 }, say: [['ally', 'c.ti.3']] }, { at: 50, spawn: { aces: 1 }, say: [['enemy', 'c.ti.4']] }] },
          { type: 'SWEEP', spawn: { fighters: 3 }, say: [['ally', 'c.ti.5'], ['pike', 'c.ti.6']] },
        ] },
      { id: 'northLights', coords: { x: 40, y: 40 }, nameKey: 'op.northreach.l2.name', type: 'INTERCEPT', loreKey: 'op.northreach.l2.blurb', objectivesKey: 'op.northreach.l2.obj', enemyIntelKey: 'op.northreach.l2.intel', starUnique: { type: 'noDamage' }, waves: 1, noSupport: true,
        squadron: ['sable.s7', 'sable.s8'],
        spawn: { fighters: 3, aces: 2, bombers: 6, ground: false, weather: 'clear', tod: 2, hostileAce: false },
        objectives: [
          { type: 'INTERCEPT', timer: 85, spawn: { bombers: 3, fighters: 1 }, say: [['pike', 'c.nl.1'], ['enemy', 'c.nl.2']] },
          { type: 'INTERCEPT', timer: 85, checkpoint: true, spawn: { bombers: 3 }, say: [['pike', 'c.nl.3']], events: [{ at: 3, weather: 'storm' }, { at: 15, spawn: { squadron: 2 }, say: [['sable', 'c.nl.4']] }] },
          { type: 'SWEEP', spawn: { fighters: 2 }, say: [['pike', 'c.nl.5']] },
        ] },
      { id: 'lanceHeart', coords: { x: 66, y: 62 }, nameKey: 'op.northreach.l3.name', type: 'STRIKE', loreKey: 'op.northreach.l3.blurb', objectivesKey: 'op.northreach.l3.obj', enemyIntelKey: 'op.northreach.l3.intel', starUnique: { type: 'noBarrage' }, waves: 1, noSupport: true,
        spawn: { fighters: 5, aces: 0, bombers: 0, ground: true, weather: 'fog', tod: 2, hostileAce: false },
        objectives: [
          { type: 'STEALTH', wp: 1, say: [['pike', 'c.lh.1']] },
          { type: 'STRIKE', site: 'fortified', checkpoint: true, barrage: { every: 10, radius: 280, dmg: 18 }, say: [['pike', 'c.lh.2'], ['enemy', 'c.lh.3']], events: [{ at: 20, spawn: { fighters: 2 }, say: [['pike', 'c.lh.4']] }] },
          { type: 'SWEEP', spawn: { fighters: 3 }, say: [['pike', 'c.lh.5']] },
        ] },
      { id: 'vesper', coords: { x: 82, y: 26 }, nameKey: 'op.northreach.l4.name', type: 'FINAL', loreKey: 'op.northreach.l4.blurb', objectivesKey: 'op.northreach.l4.obj', enemyIntelKey: 'op.northreach.l4.intel', starUnique: { type: 'killsN', n: 6 }, waves: 1, isBoss: true,
        squadron: ['sable.s7', 'sable.s8'],
        spawn: { fighters: 2, aces: 2, bombers: 0, ground: false, weather: 'storm', tod: 2, hostileAce: false },
        objectives: [
          { type: 'SWEEP', spawn: { squadron: 2, fighters: 2 }, say: [['ovl', 'c.vs.1'], ['pike', 'c.vs.2'], ['sable', 'c.vs.3']] },
          { type: 'BOSS', checkpoint: true, say: [['ovl', 'c.vs.4']] },
        ],
        boss: { shape: 'J50', callsignKey: 'boss.vesper', introKey: 'comms.c.vs.boss', phases: [
          { descKey: 'boss.vesper.p1', turnMul: 1.0, fireMul: 1.1, extraMissiles: 2, pattern: 'standoff', weather: 'storm', tod: 2 },
          { descKey: 'boss.vesper.p2', turnMul: 1.3, fireMul: 1.3, extraMissiles: 2, weather: 'fog', flags: ['chaff', 'mirror'], say: 'c.vs.p2' },
          { descKey: 'boss.vesper.p3', turnMul: 1.6, fireMul: 1.1, extraMissiles: 0, pattern: 'headOn', say: 'c.vs.p3' },
        ] } },
    ],
  },
];

// Pure; returns a new object, the level row is never mutated. `mission` is the first phase's verb.
function levelPlan(lvl) {
  const s = lvl.spawn || {};
  const plan = {
    fighters: s.fighters, aces: s.aces, bombers: s.bombers,
    ground: !!s.ground, weather: s.weather, tod: s.tod,
    hostileAce: !!s.hostileAce,
    rival: false, depot: false,
    mission: sectorMission(lvl.type),
    boss: lvl.type === 'FINAL',
  };
  if (Array.isArray(lvl.objectives) && lvl.objectives.length) plan.objectives = lvl.objectives;
  return plan;
}
// Mission-card blurb key: explicit lvl.missionBlurbKey, else nameKey with '.name' → '.blurb'.
function levelBlurbKey(lvl) {
  if (!lvl) return null;
  if (lvl.missionBlurbKey) return lvl.missionBlurbKey;
  return lvl.nameKey ? lvl.nameKey.replace(/\.name$/, '.blurb') : null;
}
// Sector type → typed-mission verb (missions.js); anything else (FINAL) is 'boss'.
const SECTOR_MISSION = {
  SWEEP: 'sweep', FINAL: 'boss', BOSS: 'boss', FURBALL: 'sweep', INTERCEPT: 'intercept', STRIKE: 'strike', ESCORT: 'escort', DEFEND: 'defend',
  RECON: 'recon', STEALTH: 'stealth', PENETRATE: 'penetrate', ELITE: 'none', DEPOT: 'none',
};
function sectorMission(type, fallback = 'boss') { return SECTOR_MISSION[type] || fallback; }

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { OPERATIONS, levelPlan, levelBlurbKey, sectorMission };
}
