/* Dev-only headless verification of CF CONTENT PACKS — the browser-only half the Node tests can't
   reach: the load-time merge in globals.js (packRuntime), a PACK formation flying through the REAL
   spawn path (spawnFighterFormation + applyFormationSteer holding template slots over real frames),
   and the weekly runtime drawing from the pack-extended pools. Mirrors verify-formation.mjs.
   Saves pack-check-diamond.png. Usage: node scripts/verify-packs.mjs */
import { launchGame, bootToHangar } from './lib/boot.mjs';
import { checkFormation } from './lib/formation.mjs';
import { join } from 'path';
const { page, port, root, close } = await launchGame({ viewport: { width: 1280, height: 800 } });
const errs = [];
page.on('pageerror', e => errs.push('PAGEERR ' + e.message));
page.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
await bootToHangar(page, { port, gotoWait: 1400, mode: 'hide' });

const merge = await page.evaluate(() => {
  const wk = weeklyThisWeek();
  return {
    applied: packRuntime.applied,
    rejected: packRuntime.rejected,
    formationsMerged: ['diamond', 'spear', 'phalanx', 'column'].every(k => !!FORMATIONS[k]),
    baseIntact: ['vee', 'wall', 'echelon', 'pincer'].every(k => !!FORMATIONS[k]),
    modPoolSize: packRuntime.modPool.length,
    wavePatterns: packRuntime.wavePatterns.map(w => w.id),
    weeklyMods: wk.mods,
    weeklyModsFromPool: wk.mods.every(id => packRuntime.modPool.some(m => m.id === id)),
    weeklyModNamesResolve: wk.mods.every(id => t('weekly.mod.' + id) !== 'weekly.mod.' + id),
    wavePlanId: wk.wavePlan && wk.wavePlan.id,
  };
});

const { setup, R } = await checkFormation(page, 4, 'diamond');

await page.waitForTimeout(500);
await page.screenshot({ path: join(root, 'pack-check-diamond.png') });

await bootToHangar(page, { port, gotoWait: 1400, mode: 'hide' });
const weekly = await page.evaluate(() => {
  startWeekly();
  if (player) { player.hp = 1e9; player.invuln = 999; }
  pendingSpawns.length = 0; enemies.length = 0;
  nextWave();
  processSpawnQueue(99);
  const followers = enemies.filter(e => e.formation);
  const planned = player._weeklyWavePlan && player._weeklyWavePlan.pattern[0];
  return {
    planId: player._weeklyWavePlan && player._weeklyWavePlan.id,
    plannedRow: planned,
    fighters: enemies.filter(e => e.type === 'fighter' && !e.elite).length,
    followers: followers.length,
    formationType: followers[0] && followers[0].formation.type,
  };
});

await close();

let fail = 0;
const check = (name, cond) => { console.log((cond ? 'ok   - ' : 'FAIL - ') + name); if (!cond) fail++; };
console.log('merge: ' + JSON.stringify(merge));
check('all 3 shipped packs applied at load', merge.applied.length === 3 && merge.rejected.length === 0);
check('pack formations merged into FORMATIONS (base 4 intact)', merge.formationsMerged && merge.baseIntact);
check('weekly modifier pool = base 5 + 4 pack mods', merge.modPoolSize === 9);
check('both wave patterns registered', merge.wavePatterns.length === 2);
check('this week draws 2 mods from the EXTENDED pool', merge.weeklyMods.length === 2 && merge.weeklyModsFromPool);
check('every drawn mod resolves an i18n name', merge.weeklyModNamesResolve);
check('this week has a wave plan (' + merge.wavePlanId + ')', !!merge.wavePlanId);
console.log('setup: ' + JSON.stringify(setup));
check('real spawn path: 1 leader + 3 diamond followers', setup.total === 4 && setup.followers === 3 && setup.type === 'diamond' && !setup.leaderHasFormation);
for (const r of R) { console.log((r.pass ? 'ok   - ' : 'FAIL - ') + r.name); if (!r.pass) fail++; }
console.log('weekly: ' + JSON.stringify(weekly));
check('weekly run carries a wave plan (' + weekly.planId + ')', !!weekly.planId);
check('wave 1 fighter count follows the plan row (' + weekly.fighters + ' = ' + (weekly.plannedRow && weekly.plannedRow.n) + ')', !!weekly.plannedRow && weekly.fighters === weekly.plannedRow.n);
check('wave 1 formation matches the pinned type (' + weekly.formationType + ')', !weekly.plannedRow || !weekly.plannedRow.formation || (weekly.formationType === weekly.plannedRow.formation && weekly.followers === weekly.plannedRow.n - 1));
if (errs.length) { console.log('\nPAGE ERRORS:'); errs.forEach(e => console.log('  ' + e)); }
console.log('\n' + (fail === 0 && errs.length === 0 ? 'PACKS VERIFY PASS' : 'PACKS VERIFY FAIL (' + fail + ' assertion(s)' + (errs.length ? ' + ' + errs.length + ' page error(s)' : '') + ')'));
process.exit(fail === 0 && errs.length === 0 ? 0 : 1);
