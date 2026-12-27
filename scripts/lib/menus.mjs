/* Every menu, or part of one: the element it is in, and how it opens. They follow one another in one flight of the page.
   verify-menu-fit.mjs measures them, shot-screens.mjs takes their pictures. */
export const MENUS = {
  'hangar': ['#hangar', () => returnToHangar()],
  'jet file': ['#jetFile', () => g('jetName').click()],
  'squadron': ['#squadron', () => goTo('squadron')],
  'campaign': ['#campaign', () => goTo('campaign')],
  'campaign, act 2': ['#campaign', () => openCampaign('kessel', 2)],
  'campaign, last mission': ['#campaign', () => openCampaign('northreach', 3)],
  'story of an act': ['#campStory', () => g('campTitle').click()],
  'quick flight, endless': ['#quick', () => { g('campStoryClose').click(); goTo('quick'); }],
  'quick flight, daily': ['#quick', () => document.querySelector('[data-mode=daily]').click()],
  'quick flight, weekly': ['#quick', () => document.querySelector('[data-mode=weekly]').click()],
  'quick flight, boss rush': ['#quick', () => document.querySelector('[data-mode=bossRush]').click()],
  'quick flight, range': ['#quick', () => document.querySelector('[data-mode=range]').click()],
  'upgrades': ['#meta', () => goTo('upgrades')],
  'achievements': ['#meta', () => document.querySelector('#metaNav [data-tab=ach]').click()],
  'settings, display': ['#manual', () => goTo('settings')],
  'settings, controls': ['#manual', () => showManualTab('controls')],
  'settings, sound': ['#manual', () => showManualTab('audio')],
  'settings, game': ['#manual', () => showManualTab('game')],
  'guide': ['#manual', () => showManualTab('guide')],
  'guide, systems': ['#manual', () => showManualTab('systems')],
  'guide, tactics': ['#manual', () => showManualTab('tactics')],
  'mission card': ['#missionCard', () => { closeManual(); returnToHangar(); startGame(0, 'endless', { seed: 5 }); stepFrames(5); store.set('skystrike_seenMissionType_intercept', ''); showMissionCard('intercept'); }],
  'shop': ['#upgrade', () => { dismissMissionCard(); player.tp = 2000; openTechScreen(); }],
  'armory': ['#upgrade', () => { player.tech.push('cmd'); document.querySelector('[data-tab=armory]').click(); }],
  'choice of wingman': ['#wingpick', () => { document.querySelector('.tnode[data-id=w1]').click(); }],
  'mission cleared': ['#levelCleared', () => { returnToHangar(); g('wingpick').classList.remove('show'); launchLevel('kessel', 2); stepFrames(5); campaignLevelComplete(); }],
  'mission failed': ['#levelFailed', () => { launchLevel('kessel', 2); stepFrames(5); beginEnding('failed', 'shotDown'); for (let i = 0; i < 200; i++) tickEnding(1 / 60); }],
  'debrief of an act': ['#gameover', () => { launchLevel('kessel', 4); stepFrames(5); run.damageTaken = 1234; campaignLevelComplete(); }],
  'debrief': ['#gameover', () => { returnToHangar(); startGame(0, 'endless', { seed: 5 }); stepFrames(5); gameOver(); }],
  'debrief of the training range': ['#gameover', () => { returnToHangar(); startRange(); stepFrames(5); gameOver(); }],
  'debrief of a Boss Rush': ['#gameover', () => { returnToHangar(); startBossRush(); stepFrames(5); run.timeSecs = 203; bossRushComplete(); }],
};
/** Opens a menu of the list and lets the game run on for a moment. */
export const openMenu = (page, name) => page.evaluate(`(${MENUS[name][1]})(); stepFrames(1); g('loadingScreen').classList.remove('show', 'fading');`);
/** A player who has got somewhere: the first act won, the second begun, a squadron with a long name. */
export const veteranSave = page => page.evaluate(() => {
  settings.devUnlockAll = settings.devUnlockLevels = true;
  meta.callsign = 'VIPER7';
  settings.squadName = 'Wolverines12';
  OPERATIONS[0].levels.forEach((level, i) => campaignClearLevel('sarai', i, level.id, 12000, 3));
  [3, 2].forEach((stars, i) => campaignClearLevel('kessel', i, OPERATIONS[1].levels[i].id, 12000, stars));
  refreshBar();
});
