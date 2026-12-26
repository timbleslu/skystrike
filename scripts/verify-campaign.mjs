/* Campaign gate. Opens every briefing in every language. Then the bot of the unit test flies every mission twice: by the rules alone,
   and started from its briefing with everything seen and heard. Both must go the same way, second by second, and the second must end on
   the right debrief. To try one mission, use node tests/campaign-flight.test.js sarai:2 */
import { launchGame, parting, report } from './lib/boot.mjs';

const { page, boot, close } = await launchGame({ viewport: { width: 640, height: 400 } });
await boot();
const checks = [];

const problems = await page.evaluate(() => {
  settings.devUnlockLevels = settings.opMode = true;
  const found = [], fields = ['briefTitle', 'briefLore', 'briefObjectives', 'briefIntel'];
  const rawKey = /\b(op|act|mission|brief|callsign|banner|star|radio)\.[a-z]\w*|\{\w+\}|undefined|NaN/;
  const check = (where, id) => { const hit = rawKey.exec(g(id).innerText); if (hit) found.push(where + ' shows ' + hit[0]); };
  for (const lang of ['ZH', 'KO', 'EN']) {
    settings.lang = lang;
    applyLang();
    openOperationsSelect(); check(lang + ' operations', 'opsSelect');
    for (const op of OPERATIONS) {
      openOperationLore(op.id); check(lang + ' ' + op.id, 'opLore');
      openLevelMap(op.id); check(lang + ' ' + op.id + ' map', 'levelMap');
      op.levels.forEach((level, i) => {
        const where = lang + ' ' + op.id + ':' + i;
        openBriefing(op.id, i); check(where, 'briefing');
        for (const id of fields) if (g(id).textContent.trim().length < 5) found.push(where + ' has an empty ' + id);
      });
    }
  }
  return found;
});
checks.push(['every briefing reads cleanly in 3 languages' + problems.map(p => '\n         ' + p).join(''), !problems.length]);

const flights = await page.evaluate(async () => {
  const { flyMission } = await import('/tests/lib/mission-bot.js');
  const alone = (op, index, mode) => {
    let over = false;
    listen(listener({ levelOver() { over = true; } }));
    startFight(settings.selectedJet, 'campaign', 0);
    startLevel(op.id, index);
    const { places } = flyMission(mode, () => over);
    listen(stage, audio);
    return places;
  };
  const played = (op, index, mode) => {
    returnToHangar();
    openBriefing(op.id, index);
    const { random } = Math;
    Math.random = () => 0;                  // so this run, too, gets seed 0
    g('briefPlay').click();
    Math.random = random;
    const { places } = flyMission(mode, () => game.ending);
    tickEnding(3);
    const debrief = ['levelCleared', 'levelFailed', 'gameover'].filter(id => g(id).classList.contains('show')).join();
    const damage = [g('goLblWave').textContent, g('go_wave').textContent].join() === [t('campaign.stat.dmg'), Math.round(run.damageTaken)].join();
    return { places, debrief: debrief === 'gameover' && !damage ? 'gameover without the damage taken' : debrief };
  };
  const list = [];
  for (const op of OPERATIONS) for (const [index, level] of op.levels.entries()) for (const mode of level.id === 'beachhead' ? ['kill', 'passive'] : ['kill']) {
    settings.startWingman = mode === 'kill';
    const plain = alone(op, index, mode);
    list.push({ name: `${op.id}:${index} ${level.id}, ${mode} bot`, plain, ...played(op, index, mode), right: mode === 'passive' ? 'levelFailed' : level.isBoss ? 'gameover' : 'levelCleared' });
  }
  return list;
});
for (const { name, plain, places, debrief, right } of flights) {
  const where = parting(plain, places);
  checks.push([`${name}: ${debrief || 'no debrief'} after ${places.length} s${where && ', but not as the rules say from ' + where}`, debrief === right && !where]);
}
await close();
report('campaign', checks);
