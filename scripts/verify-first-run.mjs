/* A first visit on a phone held upright, on one held sideways and on a computer: the title in the language of the device, one tap, six
   lessons done with real fingers or keys, then the hangar. Nothing of it counts, and the next visit begins in the hangar. */
import { launchGame, report, settleScreen } from './lib/boot.mjs';
import { crowded, PHONE, resize, SIZES, touch } from './lib/screen.mjs';

const LESSON_IDS = ['steer', 'throttle', 'gun', 'lock', 'missile', 'roll'];
const checks = [];

async function visit(name, locale, language, size) {
  const { page, boot, shoot, close } = await launchGame({ device: { ...(size && PHONE), locale }, firstRun: true });
  const check = (what, passed) => checks.push([`${name}: ${what}`, passed]);
  const step = n => page.evaluate(n => stepFrames(n), n);
  const now = () => page.evaluate(() => LESSONS[lessonRun?.step]?.id);
  const until = async over => { for (let i = 0; i < 150 && !await over(); i++) await step(10); };
  const shown = async id => { await settleScreen(page); return page.evaluate(id => getComputedStyle(g(id)).display !== 'none' && getComputedStyle(g(id)).opacity !== '0', id); };
  const counted = () => page.evaluate(() => JSON.stringify(meta));
  const start = async () => { if (size) await (await touch(page, '#titleStart'))(); else await page.keyboard.press('Enter'); };
  const sounds = [];
  page.on('request', r => { if (/assets\/(audio|music)\//.test(r.url())) sounds.push(r.url()); });
  if (size) await resize(page, size);
  await boot();
  await step(5);
  const before = await counted(), inTheWay = new Set();
  const look = async when => {   // once, on every size and in every language
    if (size !== 'phone upright') return;
    for (const other of Object.keys(SIZES)) {
      await resize(page, other);
      for (const lang of ['EN', 'KO', language]) {
        await page.evaluate(lang => changeSetting('lang', lang), lang);
        for (const pair of await crowded(page)) inTheWay.add(`${pair} (${other}, ${lang}, ${when})`);
      }
    }
    await resize(page, size);
  };

  check(`the title is in ${language}`, await shown('title') && !await shown('hangar') && await page.evaluate(() => settings.lang) === language);
  check('silent, and no sound is loaded before the first tap', !sounds.length);
  await look('title');
  await shoot(`first-run-${language}-title.png`);
  await start();
  await step(1);
  check('one tap starts the first lesson', await now() === 'steer' && await shown('tutorial') && !await shown('title'));

  /* What fingers and keys do in each lesson. The thumb rests in the lower left. */
  const { width, height } = page.viewportSize(), thumb = [width * 0.2, height * 0.72];
  const hold = async (key, over) => { await page.keyboard.down(key); await over(); await page.keyboard.up(key); };
  const press = async (target, over, ...path) => { const lift = await touch(page, target, ...path); await over(); await lift(); };
  const fingers = {
    steer: async over => { await press(thumb, () => step(70), [0, -45]); await press(thumb, over, [0, 45]); },
    throttle: over => press('#tb-thr', over, [0, -200]),
    gun: over => press('#tb-gun', over),
    lock: async over => { await press('#tb-lck', () => step(1)); await over(); },
    missile: async over => { await press('#tb-msl', () => step(1)); await over(); },
    roll: async over => { for (let i = 0; i < 10 && !await page.evaluate(() => game.barrelRollAnim > 0); i++) { await press(thumb, () => {}, [45, 0]); await step(1); } await over(); },
  };
  const keys = {
    steer: async over => { await hold('KeyS', () => step(70)); await hold('KeyW', over); },
    throttle: over => hold('ShiftLeft', over),
    gun: over => hold('Space', over),
    lock: async over => { await page.keyboard.press('KeyF'); await over(); },
    missile: async over => { await page.keyboard.press('KeyG'); await over(); },
    roll: async over => { for (let i = 0; i < 10 && !await page.evaluate(() => game.barrelRollAnim > 0); i++) { await page.keyboard.press('KeyE'); await step(1); } await over(); },
  };
  const wrongWords = [], stuck = [];
  for (const id of LESSON_IDS) {
    await step(70);   // the drone is there now
    const said = await page.evaluate(() => g('tutText').textContent), key = /\b(SHIFT|SPACE|[A-Z])\b/.test(said) || said.includes('空格');
    if (key === !!size) wrongWords.push(said);
    await look(id);
    await shoot(`first-run-${language}-${id}.png`);
    await (size ? fingers : keys)[id](() => until(async () => await now() !== id));
    if (await now() === id) { stuck.push(id); break; }
  }
  check(`the lessons speak of ${size ? 'fingers, never of keys' : 'keys'}${wrongWords.map(said => '\n         ' + said).join('')}`, !wrongWords.length);
  if (size === 'phone upright') check(`nothing in the way at the title or in a lesson${[...inTheWay].map(pair => '\n         ' + pair).join('')}`, !inTheWay.size);
  check(`all six lessons can be done${stuck.map(id => ', stuck in ' + id)}`, !stuck.length);
  await until(() => page.evaluate(() => game.state === 'hangar'));
  check('one tap was enough for the sound', sounds.length > 0);
  check('then the hangar', await shown('hangar') && !await shown('tutorial'));

  await boot();
  await step(5);
  check('the next visit begins in the hangar', await shown('hangar') && !await shown('title') && await page.evaluate(() => settings.lang) === language);
  check('nothing of the first flight counted', await counted() === before);

  if (!size) {
    await page.evaluate(() => localStorage.clear());
    await boot();
    await boot();
    check('whoever leaves at the title gets it again', await shown('title'));
    await start();
    await step(5);
    await page.click('#tutSkip');
    await step(5);
    check('SKIP leads to the hangar', await shown('hangar') && !await shown('tutorial') && await counted() === before);
  }
  await close();
}
await Promise.all([
  visit('phone upright', 'zh-CN', 'ZH', 'phone upright'),
  visit('phone sideways', 'ko-KR', 'KO', 'phone sideways'),
  visit('computer', 'fr-FR', 'EN'),
]);
report('first-run', checks.sort(([a], [b]) => a.split(':')[0].localeCompare(b.split(':')[0])));
