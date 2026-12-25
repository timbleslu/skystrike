/* Kill streaks in the live game: three quick kills raise the score multiplier, a pause resets it, and the
   HUD draws the streak chip. Picture: streak-chip.png. */
import { launchGame, report } from './lib/boot.mjs';

const { page, boot, shoot, close } = await launchGame({ viewport: { width: 1280, height: 800 } });
await boot();
const r = await page.evaluate(() => {
  startGame(selectedJet);
  stepFrames(30);
  mission = null;
  player.combo = 0; player.scoreMul = 1; player.killStreak = 0; player.streak = undefined;
  const kill = () => {
    const group = new THREE.Group();
    group.position.set(0, 220, -320);
    scene.add(group);
    const e = { type: 'fighter', alive: true, group, hp: 1, maxHp: 1, playerDmg: 0, _lastPlayerWp: 'gun' };
    enemies.push(e);
    const before = player.score;
    killEnemy(e, true);
    return player.score - before;
  };
  const points = [kill(), kill(), kill()], streak = { ...player.streak };
  player.streak = { count: 3, mult: 1.5, t: -99, tierUp: false };
  kill();
  return { points, streak, afterPause: player.streak.count };
});
// Counts solid pixels in the chip's colour, because a kill flash also tints this corner.
const ink = await page.evaluate(() => [0, 8].map(count => {
  player.streak = { count, mult: 2, t: performance.now() / 1000, tierUp: false };
  stepFrames(1);
  const c = g('h2d'), x = Math.floor(c.width * 0.6), wanted = HUD.reward.split(',').map(Number);
  const { data } = c.getContext('2d').getImageData(x, 110, c.width - x, 90);
  let solid = 0;
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 200 && wanted.every((v, j) => Math.abs(data[i + j] - v) < 30)) solid++;
  return solid;
}));
await shoot('streak-chip.png');
await close();
const [first, second, third] = r.points;
report('streak', [
  ['three quick kills make a streak of 3 at x1.5', r.streak.count === 3 && r.streak.mult === 1.5],
  [`the third kill scores x1.5 (${r.points.join(', ')})`, first > 0 && first === second && third === Math.round(first * 1.5)],
  ['a kill after the window starts again at 1', r.afterPause === 1],
  [`the HUD draws the streak chip (${ink[1]} pixels in its colour, ${ink[0]} without a streak)`, ink[0] === 0 && ink[1] > 50],
]);
