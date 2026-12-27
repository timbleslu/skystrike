/* Pictures of every screen, on a computer and on a phone held both ways: .scratch/shots/<label>/<size>-<screen>.png
     node scripts/shot-screens.mjs <label>                        every menu (scripts/lib/menus.mjs) and a campaign mission in flight, ~2 minutes
     node scripts/shot-screens.mjs <label> flight                 the mission alone
     node scripts/shot-screens.mjs <label> hangar,shop [EN|ZH|KO] only the menus whose name contains one of these words */
import { mkdirSync } from 'node:fs';
import { launchGame, settleScreen } from './lib/boot.mjs';
import { MENUS, openMenu, veteranSave } from './lib/menus.mjs';
import { PHONE, resize, SIZES } from './lib/screen.mjs';

const [label = 'after', which = '', lang = 'EN', only = ''] = process.argv.slice(2);
const out = new URL(`../.scratch/shots/${label}/`, import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const names = which === 'flight' ? [] : Object.keys(MENUS).filter(name => which.split(',').some(word => name.includes(word)));

/** Everything a mission shows, one after the other: how to get there from the picture before. */
const FLIGHT = {
  'mission name': () => { for (const verb of Object.keys(MISSIONS)) store.set('skystrike_seenMissionType_' + verb, '1'); returnToHangar(); launchLevel('kessel', 3); stepFrames(70); },
  'radio': () => stepFrames(180),
  'escort': () => { stepFrames(60); for (const e of enemies) if (e.alive) killEnemy(e, true); stepFrames(900); },
  'mission lost': () => { beginEnding('fail', 'convoyLost'); stepFrames(40); },
  'debrief': () => stepFrames(150),
};
async function shoot(size) {
  const small = size !== 'computer';
  const { page, boot, errors, close } = await launchGame({ draw: true, ...(small ? { device: PHONE } : { viewport: { width: 1280, height: 800 } }) });
  if (small) await resize(page, size);
  await boot();
  await veteranSave(page);
  await page.evaluate(([small, lang]) => { if (small) dispatchEvent(new Event('touchstart')); changeSetting('lang', lang); }, [small, lang]);
  const picture = async name => {
    if (name === 'flight, mission name') await page.waitForTimeout(1200);   // it fades by itself
    else await settleScreen(page);
    await page.screenshot({ path: `${out}${size}-${name}.png` });
  };
  if (names.length) for (const name of Object.keys(MENUS)) {   // each follows the one before it
    await openMenu(page, name);
    if (names.includes(name)) { await page.waitForTimeout(300); await page.evaluate(() => stepFrames(2)); await picture(name); }
    if (name === names.at(-1)) break;
  }
  if (!which || which === 'flight') for (const [name, go] of Object.entries(FLIGHT)) { await page.evaluate(go); await picture('flight, ' + name); }
  if (errors.length) console.log(size, errors.slice(0, 5));
  await close();
}
const sizes = ['computer', ...Object.keys(SIZES)].filter(size => only ? only.split(',').includes(size) : ['computer', 'phone upright', 'phone sideways'].includes(size));
await Promise.all(sizes.map(shoot));
console.log('saved ' + out);
