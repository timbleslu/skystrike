/* The Daily and the Weekly promise everyone the same fight. Flies one seed the way different players would: on a slow and on
   a fast screen, with other settings, after another run. Second by second everything must be in the same place. */
import { launchGame, parting, report } from './lib/boot.mjs';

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
    const stepsToSecond = () => (log.length + 1) * 60 - Math.round(run.time * 60);
    for (let frame = 0; frame < seconds * fps * 2 && log.length < seconds; frame++) {
      stepFrames(1, Math.min(1 / fps, stepsToSecond() / 60));   // no picture may jump over the end of a second
      if (game.choosingUpgrade) deployFromTech();
      for (const e of enemies) arrivals.add(e);
      if (stepsToSecond()) continue;
      const near = nearestEnemyInFront(-1);
      if (near && shoots) {                 // aims, and uses everything the jet has
        dirToQuat(near.group.position.clone().sub(player.group.position).normalize(), player.group.quaternion);
        for (const code of ['KeyG', 'KeyX', 'KeyR', 'KeyB', 'KeyT', 'Digit3']) { press('keydown', code); press('keyup', code); }
      }
      if (!shoots && log.length === 8) nextWave();
      log.push([`player ${at(player.group.position)} hurt ${run.damageTaken.toFixed(2)} ${player.score} ${weather.type} ${bullets.length}`, `cloud ${at(clouds[0].position)}`,
        ...enemies.map(e => `${e.kind.id} ${e.callsign} ${e.shapeKey} ${at(e.group.position)} ${e.hp}`),
        ...wingmen.map(w => `wingman ${at(w.group.position)}`), ...missiles.map(m => `missile ${at(m.mesh.position)}`), ...loots.map(l => `crate ${at(l.mesh.position)}`)]);
    }
    press('keyup', 'Space'); press('keyup', 'KeyQ');
    const met = [...arrivals].filter(e => e.kind.id !== 'drone')   // a boss that is left alive launches some
      .map(e => `${e.kind.id} ${e.callsign} ${e.shapeKey}`);
    return { log, met, shots: run.shots, hits: run.hits, kills: run.kills };
  };
});
// A device that is a little too slow shows every second picture late. The game's clock must make even steps of that.
const uneven = await page.evaluate(() => {
  const steps = [];
  let time = performance.now();
  performance.now = () => time;
  for (let i = 0; i < 120; i++) { time += i % 2 ? 1000 / 60 : 1000 / 30; steps.push(clock.getDelta()); }
  delete performance.now;
  return Math.max(...steps.slice(61).map((step, i) => Math.abs(step / steps[i + 60] - 1))) * 100;
});
const fly = (...how) => page.evaluate(how => flyDaily(...how), how);
const first = await fly(4242, 30, SECONDS);
const other = await fly(99, 20, 10);
const fast = await fly(4242, 90, SECONDS / 2, { difficulty: 2, groundWar: false, startWingman: false, cameraStyle: 'cinematic', impact: 'heavy', hudDetail: 'full', squadColour: '#b48aff' });
const slow = await fly(4242, 20, SECONDS, { difficulty: 0, rivalEnabled: false, gfxQuality: 'low', cameraStyle: 'steady', impact: 'light', hudDetail: 'clean', squadColour: 'painted' });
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

const same = (who, b) => { const where = parting(first.log.slice(0, b.log.length), b.log); return [`${who} gets the same fight${where && ', but from ' + where}`, !where]; };
const met = peaceful.met.length;
console.log(`${first.met.length} enemies, ${first.kills} kills, ${first.hits} of ${first.shots} rounds hit; the peaceful pilot met ${met}`);
report('repeat', [
  [`${SECONDS} s of real fighting`, first.log.length === SECONDS && first.kills > 5 && first.hits > 20],
  ['another seed gives another fight', !!parting(first.log.slice(0, 10), other.log)],
  same('a fast screen with harder settings, after another run,', fast),
  same('a slow screen with low graphics and easier settings', slow),
  ['both flew long enough to tell', fast.log.length === SECONDS / 2 && slow.log.length === SECONDS],
  [`movement is smooth between two steps: usually ${jerk.toFixed(2)}% faster or slower from one picture to the next`, jerk < 1],
  [`uneven pictures, even steps: ${uneven.toFixed(1)}% longer or shorter from one to the next`, uneven < 5],
  ['a pilot who never shoots meets the same enemies', met > 20 && peaceful.met.join() === first.met.slice(0, met).join()],
]);
