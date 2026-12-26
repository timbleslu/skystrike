/* Flies every campaign mission with the bot of lib/mission-bot.js, a few seeds each. The kill bot must win, also from the last
   checkpoint. In escort and defend missions the passive bot must lose most flights, or raiders are no threat.
     node tests/campaign-flight.test.js sarai:2 [passive]   flies one (operation:index) and tells what happens when */
import assert from 'node:assert/strict';
import { listen, listener } from '../js/cues.js';
import { startFight, startLevel } from '../js/fight.js';
import { t, tf } from '../js/i18n.js';
import { objectiveText } from '../js/missions.js';
import { OPERATIONS } from '../js/opmap.js';
import { settings } from '../js/prefs.js';
import { run, sortie } from '../js/state.js';
import { flyMission } from './lib/mission-bot.js';

const [only, onlyMode = 'kill'] = process.argv.slice(2);
let outcome = '', beats = [];
const tell = text => { if (only) console.log(`${run.time.toFixed(1).padStart(6)} s  ${text}`); };
listen(listener({
  levelOver(kind, reason) { outcome ||= kind === 'win' ? 'win' : reason; },
  banner(key, vars) { tell(tf(key, vars)); },
  radio(who, key, vars) { tell(`${who}: ${tf(key, vars)}`); },
  objective(m, beat) { beats.push(beat); tell(`>> ${objectiveText(m)}`); },
}));
function fly({ op, index }, mode, seed, checkpoint) {
  settings.startWingman = mode === 'kill';
  startFight(0, 'campaign', seed);
  startLevel(op.id, index, checkpoint);
  outcome = '';
  beats = [];
  const { seconds } = flyMission(mode, () => outcome);
  return { won: outcome === 'win', beats, text: `${outcome || 'no end'} after ${seconds} s, beats ${beats}` };
}

const missions = OPERATIONS.flatMap(op => op.levels.map((level, index) => ({ op, index, level, name: `${op.id}:${index}` })));
if (only) {
  const mission = missions.find(m => m.name === only) || assert.fail(`no mission ${only}, only ${missions.map(m => m.name).join(' ')}`);
  console.log(`${only} ${t(mission.level.nameKey)} [${mission.level.type}], ${onlyMode} bot`);
  tell(fly(mission, onlyMode, 1).text.toUpperCase());
} else {
  const wrong = [];
  let flown = 0;
  const expect = (ok, who, flight) => { flown++; if (!ok) wrong.push(`${who}: ${flight.text}`); };
  for (const mission of missions) {
    let held = 0;
    for (const seed of [1, 2, 3]) {
      const who = `${mission.name} ${mission.level.id}, seed ${seed}`, beats = mission.level.objectives.length;
      const whole = fly(mission, 'kill', seed);
      expect(whole.won && whole.beats.length === beats, who, whole);
      const from = sortie.checkpoint, rest = fly(mission, 'kill', seed, from);
      expect(rest.won && rest.beats.length === beats - from.phase, who + ' from the last checkpoint', rest);
      if (!['ESCORT', 'DEFEND'].includes(mission.level.type)) continue;
      const lazy = fly(mission, 'passive', seed);
      if (lazy.won) held++;
      expect(held < 2, who + ' and one before, without fighting the raiders', lazy);
    }
  }
  assert.deepEqual(wrong, [], 'every mission can be won, and raiders are a threat');
  console.log(`ok - ${flown} flights over ${missions.length} campaign missions end as they should`);
}
