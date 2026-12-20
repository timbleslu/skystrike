/* Dev-only headless verification of F2 enemy FORMATIONS — the browser-only behaviour the Node unit tests
   can't reach: the real spawn path (spawnFighterFormation) tags a leader + slot-holding followers, and
   applyFormationSteer (hooked in updateEnemy) keeps followers on their leader-relative slots over several
   seconds of real frames. Boots the game, enters a run, freezes the player far from the ring so the
   formation legitimately HOLDS (> engage range), steps ~3.5s, then asserts each follower is within
   tolerance of its slot's world position and the group is a tight cluster. Saves formation-check-vee.png.
   Usage: node scripts/verify-formation.mjs */
import { launchGame, bootToHangar } from './lib/boot.mjs';
import { checkFormation } from './lib/formation.mjs';
import { join } from 'path';
const { page, port, root, close } = await launchGame({ viewport: { width: 1280, height: 800 } });
const errs = [];
page.on('pageerror', e => errs.push('PAGEERR ' + e.message));
page.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
await bootToHangar(page, { port, gotoWait: 1400, mode: 'hide' });

const { setup, R } = await checkFormation(page, 5, 'vee');

await page.waitForTimeout(500);
await page.screenshot({ path: join(root, 'formation-check-vee.png') });

await close();

let fail = 0;
console.log('setup: ' + JSON.stringify(setup));
if (!(setup.total === 5 && setup.followers === 4 && setup.type === 'vee' && !setup.leaderHasFormation)) {
  console.log('FAIL - real spawn path produced 1 leader (no e.formation) + 4 vee followers'); fail++;
} else {
  console.log('ok   - real spawn path produced 1 leader (no e.formation) + 4 vee followers');
}
for (const r of R) { console.log((r.pass ? 'ok   - ' : 'FAIL - ') + r.name); if (!r.pass) fail++; }
if (errs.length) { console.log('\nPAGE ERRORS:'); errs.forEach(e => console.log('  ' + e)); }
console.log('\n' + (fail === 0 && errs.length === 0 ? 'FORMATION VERIFY PASS' : 'FORMATION VERIFY FAIL (' + fail + ' assertion(s)' + (errs.length ? ' + ' + errs.length + ' page error(s)' : '') + ')'));
process.exit(fail === 0 && errs.length === 0 ? 0 : 1);
