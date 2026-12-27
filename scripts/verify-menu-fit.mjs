/* Every menu on a computer and on six phone and tablet sizes: each text is on the screen, whole, not over another and not behind
   something, and no two buttons overlap. The shop opens on the upgrades on offer, not on an empty part of the tree. */
import { launchGame, report } from './lib/boot.mjs';
import { MENUS, openMenu, veteranSave } from './lib/menus.mjs';
import { menuFlaws, PHONE, resize } from './lib/screen.mjs';

async function look(options, sizes) {
  const { page, boot, close } = await launchGame(options);
  await boot();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await veteranSave(page);
  await page.evaluate(touch => {
    if (touch) dispatchEvent(new Event('touchstart'));
    // Chinese and Korean are written in a font of the device. This is a wide one: what fits in it fits in the others.
    document.documentElement.style.setProperty('--text', "'DejaVu Sans',Verdana");
  }, !!options.device);
  const missing = (await page.evaluate(() => Object.values(SCREENS).map(screen => screen.panel).filter(Boolean))).filter(panel => !Object.values(MENUS).some(([menu]) => menu === '#' + panel));
  const checks = [[`every screen of nav.js is looked at ${missing.join()}`, !missing.length]];
  for (const [size, ways] of Object.entries(sizes)) {
    if (options.device) await resize(page, size);
    const bad = [];
    for (const lang of ways) {
      await page.evaluate(lang => changeSetting('lang', lang), lang);
      for (const [name, [menu]] of Object.entries(MENUS)) {
        await openMenu(page, name);
        for (const part of await page.evaluate(() => isShown('bar')) ? [menu, '#bar'] : [menu]) bad.push(...(await menuFlaws(page, part)).map(text => `${lang} ${name}: ${text}`));
        if (name === 'shop') {
          const whole = await page.evaluate(() => {
            const tree = g('techgrid').getBoundingClientRect();
            return [...document.querySelectorAll('.offered')].filter(card => { const box = card.getBoundingClientRect(); return box.left >= tree.left && box.right <= tree.right && box.top >= tree.top && box.bottom <= tree.bottom; }).length;
          });
          if (!whole) bad.push(`${lang} ${name}: no offer is whole in sight`);
        }
      }
    }
    checks.push([`${size}: every text can be read${bad.map(text => '\n         ' + text).join('')}`, !bad.length]);
  }
  await close();
  return checks;
}

/** In which languages each size is looked at. */
const phones = { 'phone upright': ['EN'], 'phone sideways': ['ZH'], 'phone upright, whole screen': ['KO'], 'small phone upright': ['EN', 'KO'], 'small phone sideways': ['EN', 'KO'], 'tablet': ['ZH'] };
const [computer, touch] = await Promise.all([look({ viewport: { width: 1280, height: 800 } }, { 'computer': ['EN'] }), look({ device: PHONE }, phones)]);
report('menu-fit', [...computer, ...touch.slice(1)]);
