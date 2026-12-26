/* Campaign gate. Opens every briefing in every language, then flies every mission with a bot on a fixed
   30 Hz step:
     kill     the bot destroys a hostile every 1.2 s (raiders first) and flies the waypoints. Must COMPLETE.
     passive  escort and defend missions only: the bot ignores raiders. Must FAIL, or raiders are no threat.
   Usage: node scripts/verify-campaign.mjs                     everything
          node scripts/verify-campaign.mjs sarai:2 [passive]   one mission (operation:index) */
import { launchGame, report } from './lib/boot.mjs';

const [only, onlyMode] = process.argv.slice(2);
const { page, boot, close } = await launchGame({ viewport: { width: 640, height: 400 } });
await boot();
await page.evaluate(() => { settings.devUnlockLevels = true; settings.opMode = true; });
const levels = await page.evaluate(() => OPERATIONS.flatMap(op => op.levels.map(({ id, type }, idx) => ({ op: op.id, idx, id, type }))));
const checks = [];

if (!only) {
  const problems = await page.evaluate(() => {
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
    returnToHangar();
    return found;
  });
  for (const problem of problems) console.log('  ' + problem);
  checks.push([`all ${levels.length} briefings read cleanly in 3 languages`, !problems.length]);
}

const runs = levels.flatMap(level => [
  { level, mode: 'kill', want: 'COMPLETE' },
  ...(['ESCORT', 'DEFEND'].includes(level.type) ? [{ level, mode: 'passive', want: 'FAILED' }] : []),
]).filter(r => !only || (`${r.level.op}:${r.level.idx}` === only && r.mode === (onlyMode || 'kill')));
if (!runs.length) checks.push([`mission ${only} ${onlyMode || ''} exists (${levels.map(l => l.op + ':' + l.idx).join(' ')})`, false]);

for (const { level, mode, want } of runs) {
  const r = await page.evaluate(({ level, mode }) => {
    const DT = 1 / 30, KILL_EVERY = 1.2, LIMIT = 900;
    if (game.state !== 'hangar') returnToHangar();
    settings.startWingman = mode !== 'passive';
    settings.opMode = true;
    launchLevel(level.op, level.idx);
    let time = 0, nextKill = 3, end = null;
    while (time < LIMIT && game.state === 'playing') {   // runs through the outro to the debrief
      end = game.campaignEnd || end;
      player.hp = player.maxHp; player.invuln = 0;
      const waypoint = mission?.params.waypoints?.find(w => !w.hit);
      if (waypoint) {
        const p = player.group.position, to = new THREE.Vector3(waypoint.x, waypoint.y, waypoint.z).sub(p);
        p.addScaledVector(to, Math.min(1, 1500 * DT / Math.max(1, to.length())));
      }
      if (mission?.type !== 'stealth' && (nextKill -= DT) <= 0) {
        nextKill = KILL_EVERY;
        const targets = enemies.filter(e => e.alive && !e.stealthThreat && !(mode === 'passive' && e.raid));
        const target = targets.find(e => e.raid) || targets[0];
        if (target && target.kind.boss) damageEnemy(target, target.maxHp * 0.12, undefined, true);
        else if (target) killEnemy(target, true);
      }
      stepFlight(DT);
      tickCampaignEnd(DT);
      time += DT;
    }
    const outcome = time >= LIMIT ? 'STALL' : end?.kind === 'win' ? 'COMPLETE' : 'FAILED';
    return { outcome, time: Math.round(time), reason: end?.reason || '' };
  }, { level, mode });
  checks.push([`${mode.padEnd(7)} ${level.op}:${level.idx} ${level.id} [${level.type}] ${r.outcome} after ${r.time} s ${r.reason}`, r.outcome === want]);
}
await close();
report('campaign', checks);
