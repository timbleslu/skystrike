/* The Daily and the Weekly promise everyone the same fight. Flies one seed the way different players would: on a slow and on
   a fast screen, with other settings, after another run. Second by second everything must be in the same place. */
import { launchGame, report } from './lib/boot.mjs';

const SECONDS = 30;
const { page, boot, close } = await launchGame();
await boot();
await page.evaluate(() => {
  const at = v => v.toArray().map(x => x.toFixed(4)).join(' ');
  const press = (type, code) => document.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true }));
  window.flyDaily = (seed, fps, seconds, theirs = {}, shoots = true) => {
    returnToHangar();
    const choices = { difficulty: 1, groundWar: true, rivalEnabled: true, startWingman: true, gfxQuality: 'medium', ...theirs };
    for (const [id, choice] of Object.entries(choices)) changeSetting(id, choice);
    startGame(JETS.findIndex(jet => jet.id === 'F-22'), 'daily', { seed });
    game.wave = 5;                          // aces, ground units and weather from the first wave on
    Object.assign(player, { maxHp: 1e6, hp: 1e6, critChance: 0.2, critChain: true, pointDefense: 0.5, mslRefund: 0.3, maxBullets: 1e5, bullets: 1e5 });
    if (shoots) press('keydown', 'Space');
    press('keydown', 'KeyQ');
    const log = [], arrivals = new Set();
    for (let frame = 0; frame < seconds * fps + fps && log.length < seconds; frame++) {
      stepFrames(1, 1 / fps);
      if (game.choosingUpgrade) deployFromTech();
      for (const e of enemies) arrivals.add(e);
      if (Math.round(run.time * 60) !== (log.length + 1) * 60) continue;
      const near = nearestEnemyInFront(-1);
      if (near && shoots) {                 // aims, and uses everything the jet has
        dirToQuat(near.group.position.clone().sub(player.group.position).normalize(), player.group.quaternion);
        for (const code of ['KeyG', 'KeyX', 'KeyR', 'KeyB', 'KeyT', 'Digit3']) { press('keydown', code); press('keyup', code); }
      }
      if (!shoots && log.length === 8) nextWave();
      log.push([`player ${at(player.group.position)} ${player.hp} ${player.score} ${weather.type} ${bullets.length}`, `cloud ${at(clouds[0].position)}`,
        ...enemies.map(e => `${e.kind.id} ${e.callsign} ${e.shapeKey} ${at(e.group.position)} ${e.hp}`),
        ...wingmen.map(w => `wingman ${at(w.group.position)}`), ...missiles.map(m => `missile ${at(m.mesh.position)}`), ...loots.map(l => `crate ${at(l.mesh.position)}`)]);
    }
    press('keyup', 'Space'); press('keyup', 'KeyQ');
    return { log, met: [...arrivals].map(e => `${e.kind.id} ${e.callsign} ${e.shapeKey}`), shots: run.shots, hits: run.hits, kills: run.kills };
  };
});
const fly = (...how) => page.evaluate(how => flyDaily(...how), how);
const first = await fly(4242, 60, SECONDS);
const other = await fly(99, 20, 10);
const fast = await fly(4242, 90, SECONDS, { difficulty: 2, groundWar: false, startWingman: false });
const slow = await fly(4242, 20, SECONDS, { difficulty: 0, rivalEnabled: false, gfxQuality: 'low' });
const peaceful = await fly(4242, 20, 15, {}, false);
// On a 144 Hz screen most pictures fall between two steps. The camera's speed must not change from one to the next.
const jerk = await page.evaluate(() => {
  returnToHangar();
  startGame(0, 'endless');
  stepFrames(60);
  const speeds = [];
  for (let i = 0; i < 144; i++) {
    const was = camera.position.clone();
    stepFrames(1, 1 / 144);
    speeds.push(camera.position.distanceTo(was) * 144);
  }
  const changes = speeds.slice(1).map((v, i) => Math.abs(v / speeds[i] - 1)).sort((a, b) => a - b);
  return changes[changes.length >> 1] * 100;   // the usual one, in percent; explosions shake the camera now and then
});
await close();

/* Where flight b first differs: the second, what was there and what is there now. */
function parting(b) {
  for (const [i, second] of b.log.entries()) {
    const line = [...first.log[i], '-'].findIndex((was, n) => was !== (second[n] ?? '-'));
    if (line >= 0) return `second ${i + 1}: ${first.log[i][line]} / ${second[line]}`;
  }
  return '';
}
const same = (who, b) => [`${who} gets the same fight${parting(b) && ', but from ' + parting(b)}`, !parting(b)];
const met = peaceful.met.length;
console.log(`${first.met.length} enemies, ${first.kills} kills, ${first.hits} of ${first.shots} rounds hit; the peaceful pilot met ${met}`);
report('repeat', [
  [`${SECONDS} s of real fighting`, first.log.length === SECONDS && first.kills > 5 && first.hits > 20],
  ['another seed gives another fight', !!parting(other)],
  same('a fast screen with harder settings, after another run,', fast),
  same('a slow screen with low graphics and easier settings', slow),
  [`movement is smooth between two steps: usually ${jerk.toFixed(2)}% faster or slower from one picture to the next`, jerk < 1],
  ['a pilot who never shoots meets the same enemies', met > 5 && peaceful.met.join() === first.met.slice(0, met).join()],
]);
