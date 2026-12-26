/* Dev-only screenshots: hangar, flight, explosion, terrain and debrief.
   Usage: node scripts/shot.mjs <outPrefix> [timeOfDay 0|1|2] */
import { launchGame, settleScreen } from './lib/boot.mjs';

const prefix = process.argv[2] || 'shot';
const tod = +(process.argv[3] || 0);
const { page, boot, close } = await launchGame({ draw: true });
await boot();
await page.waitForLoadState('networkidle');   // hero models

const shot = async (name, setUp, arg) => {
  await page.evaluate(setUp, arg);
  await settleScreen(page);
  await page.screenshot({ path: `.scratch/shots/${prefix}-${name}.png` });
};
await shot('hangar', () => stepFrames(2));
await shot('flight', tod => { applyTimeOfDay(tod); startGame(settings.selectedJet); stepFrames(240); }, tod);
await shot('fx', () => {
  player.missiles = 99;
  fireMissile();
  stepFrames(25);
  explode(player.group.position.clone().add(new THREE.Vector3(25, 8, -70)), true);
  stepFrames(10);
});
await shot('terrain', () => { player.group.position.y = 900; player.group.rotation.x = -0.5; stepFrames(20); });
await shot('debrief', () => { gameOver(); stepFrames(2); });

await close();
console.log(`saved .scratch/shots/${prefix}-*.png`);
