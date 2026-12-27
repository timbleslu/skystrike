/* Wingman orders in the live game: keys 4, 5 and 6 change the order and the badge in the sidebar.
   Picture: wingman-sidebar.png. */
import { launchGame, report } from './lib/boot.mjs';

const { page, boot, shoot, close } = await launchGame();
await boot();
await page.evaluate(() => { startGame(settings.selectedJet); spawnWingman(); stepFrames(30); });
const checks = [];
for (const [key, order, name] of [['Digit4', 'ENGAGE', 'Engage'], ['Digit5', 'COVER', 'Cover'], ['Digit6', 'REGROUP', 'Regroup']]) {
  await page.keyboard.press(key);
  const r = await page.evaluate(() => {
    stepFrames(15);
    const sidebar = g('wingSidebar');
    return { order: player.wingOrder, badge: sidebar.querySelector('.order')?.innerText || '', shown: sidebar.classList.contains('visible') };
  });
  checks.push([`${key} orders ${order} and the sidebar shows it (${r.badge})`, r.shown && r.order === order && r.badge === name]);
}
await shoot('wingman-sidebar.png');
await close();
report('wingman', checks);
