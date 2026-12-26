/* Every menu on a computer and on six phone and tablet sizes: each text is on the screen, whole, not over another and not behind
   something, and no two buttons overlap. The shop opens on the upgrades on offer, not on an empty part of the tree. */
import { launchGame, report } from './lib/boot.mjs';
import { menuFlaws, PHONE, resize } from './lib/screen.mjs';

/** Each menu, or part of one: the element it is in, and how it opens. They follow one another. */
const MENUS = {
  'hangar': ['#hangar', () => returnToHangar()],
  'hangar, scrolled to its end': ['#hangar', () => { g('hangar').scrollTop = 99999; }],
  'choice of mode': ['#modeChoice', () => openModeChoice()],
  'endless setup': ['#endlessSetup', () => {}],
  'campaign': ['#opsSelect', () => openOperationsSelect()],
  'act': ['#opLore', () => openOperationLore('kessel', true)],
  'act map': ['#levelMap', () => openLevelMap('kessel', 2)],
  'briefing': ['#briefing', () => openBriefing('kessel', 2)],
  'briefing of the last mission': ['#briefing', () => openBriefing('northreach', 3)],
  'progression': ['#meta', () => { returnToHangar(); g('metaBtn').click(); }],
  'achievements': ['#meta', () => g('metaTab_ach').click()],
  'manual, guide': ['#manual', () => openManual()],
  'manual, systems': ['#manual', () => showManualTab('systems')],
  'manual, tactics': ['#manual', () => showManualTab('tactics')],
  'settings, display': ['#manual', () => { showManualTab('settings'); showSettingsSubtab('display'); }],
  'settings, controls': ['#manual', () => showSettingsSubtab('controls')],
  'settings, sound': ['#manual', () => showSettingsSubtab('audio')],
  'settings, gameplay': ['#manual', () => showSettingsSubtab('gameplay')],
  'mission card': ['#missionCard', () => { closeManual(); startGame(0, 'endless', { seed: 5 }); stepFrames(5); store.set('skystrike_seenMissionType_intercept', ''); showMissionCard('intercept'); }],
  'shop': ['#upgrade', () => { dismissMissionCard(); player.tp = 2000; openTechScreen(); }],
  'armory': ['#upgrade', () => { player.tech.push('cmd'); document.querySelector('[data-tab=armory]').click(); }],
  'choice of wingman': ['#wingpick', () => document.querySelector('.tnode[data-id=w1]').click()],
  'mission cleared': ['#levelCleared', () => { launchLevel('kessel', 2); stepFrames(5); campaignLevelComplete(); }],
  'mission failed': ['#levelFailed', () => { launchLevel('kessel', 2); stepFrames(5); beginEnding('failed', 'killed'); for (let i = 0; i < 200; i++) tickEnding(1 / 60); }],
  'debrief of an act': ['#gameover', () => { launchLevel('kessel', 4); stepFrames(5); run.damageTaken = 1234; campaignLevelComplete(); }],
  'debrief': ['#gameover', () => { returnToHangar(); startGame(0, 'endless', { seed: 5 }); stepFrames(5); gameOver(); }],
  'debrief of the training range': ['#gameover', () => { returnToHangar(); startRange(); stepFrames(5); gameOver(); }],
  'debrief of a Boss Rush': ['#gameover', () => { returnToHangar(); startBossRush(); stepFrames(5); run.timeSecs = 203; bossRushComplete(); }],
};
const panels = [...new Set(Object.values(MENUS).map(([menu]) => menu))].filter(menu => menu !== '#hangar').join();

async function look(options, sizes) {
  const { page, boot, close } = await launchGame(options);
  await boot();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(touch => {
    if (touch) dispatchEvent(new Event('touchstart'));
    settings.devUnlockAll = settings.devUnlockLevels = true;
    meta.callsign = 'VIPER7';
    // The standard look writes in the font of the device. This is a wide one: what fits in it fits in the others.
    for (const font of ['--disp', '--mono']) document.documentElement.style.setProperty(font, "'DejaVu Sans',Verdana");
    OPERATIONS[0].levels.forEach((level, i) => campaignClearLevel('sarai', i, level.id, 12000, 3));
  }, !!options.device);
  const missing = (await page.evaluate(() => Object.values(SCREENS).map(screen => screen.panel).filter(Boolean))).filter(panel => !Object.values(MENUS).some(([menu]) => menu === '#' + panel));
  const checks = [[`every screen of nav.js is looked at ${missing.join()}`, !missing.length]];
  for (const [size, ways] of Object.entries(sizes)) {
    if (options.device) await resize(page, size);
    const bad = [];
    for (const way of ways) {
      await page.evaluate(([lang, look = 'standard']) => { changeSetting('lang', lang); applySkin(look); }, way.split(' '));
      for (const [name, [menu, open]] of Object.entries(MENUS)) {
        await page.evaluate(`(${open})(); stepFrames(1); g('loadingScreen').classList.remove('show', 'fading');
          for (const panel of document.querySelectorAll('${panels}')) panel.classList.toggle('show', panel.matches('${menu}'));`);
        bad.push(...(await menuFlaws(page, menu)).map(text => `${way} ${name}: ${text}`));
        if (name === 'shop') {
          const whole = await page.evaluate(() => {
            const tree = g('techgrid').getBoundingClientRect();
            return [...document.querySelectorAll('.offered')].filter(card => { const box = card.getBoundingClientRect(); return box.left >= tree.left && box.right <= tree.right && box.top >= tree.top && box.bottom <= tree.bottom; }).length;
          });
          if (!whole) bad.push(`${way} ${name}: no offer is whole in sight`);
        }
      }
    }
    checks.push([`${size}: every text can be read${bad.map(text => '\n         ' + text).join('')}`, !bad.length]);
  }
  await close();
  return checks;
}

/** In which languages, and in which menu looks other than the standard one, each size is looked at. */
const phones = { 'phone upright': ['EN'], 'phone sideways': ['ZH'], 'phone upright, whole screen': ['KO'],
  'small phone upright': ['EN', 'KO', 'EN futuristic', 'EN analog', 'EN manual', 'EN flat', 'EN blueprint'], 'small phone sideways': ['EN', 'KO'], 'tablet': ['ZH'] };
const [computer, touch] = await Promise.all([look({ viewport: { width: 1280, height: 800 } }, { 'computer': ['EN'] }), look({ device: PHONE }, phones)]);
report('menu-fit', [...computer, ...touch.slice(1)]);
