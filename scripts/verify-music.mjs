// The soundtrack: loops have no seam, changes land on a bar line, each moment gets its track, and nothing loads while music is off.
import { launchGame, report } from './lib/boot.mjs';

const { page, boot, close } = await launchGame({ directory: process.argv[2] || '.' });
const downloads = [];
page.on('request', r => { if (r.url().includes('/assets/music/')) downloads.push(r.url().split('/').pop()); });
const playing = name => page.waitForFunction(name => { stepFrames(); return soundtrack?.now?.name === name; }, name);

await boot();
await page.evaluate(() => stepFrames(3));
const beforeTap = downloads.length;
await page.evaluate(() => { settings.musicVolume = 0; });
await page.mouse.click(5, 5);
await page.waitForFunction(() => audio.ctx.state === 'running');
await page.evaluate(() => stepFrames(3));
const whileOff = downloads.length;
await page.evaluate(() => { settings.musicVolume = 0.6; });
await playing('hangar');

// A real flight, without enemies until the check adds one
await page.evaluate(() => { startGame(settings.selectedJet); game.waveTimer = 999; });
await playing('patrol');
await page.waitForFunction(() => { stepFrames(); return MUSIC_FLIGHT.every(name => soundtrack.buffers[name]); });
const flight = await page.evaluate(() => {
  const meet = kind => createEnemy(kind, player.group.position.clone().add(new THREE.Vector3(0, 0, -2000)));
  const hear = () => trackForFlight(), heard = {};
  for (const kind of ['boss', 'campaignBoss', 'rival']) { const e = meet(kind); heard[kind] = hear(); removeEnemy(e); }
  const near = meet('fighter');
  heard.fight = hear();
  const before = mission;
  setMission({ type: 'stealth', params: {} });
  run.time += 60;   // long enough to forget the fight
  heard.sneaking = hear();
  game.stealthBlown = true; heard.discovered = hear();
  game.stealthBlown = false; setMission(before);
  removeEnemy(near); enemies.length = 0;
  run.time += 5; heard.justAfter = hear();
  run.time += 5; heard.calm = hear();
  return heard;
});

// Exact timing, rendered offline from the real files
const timing = await page.evaluate(async () => {
  const { patrol, combat } = soundtrack.buffers, rate = patrol.sampleRate, bar = MUSIC_LOOPS.combat.bar;
  async function render(seconds, script) {
    const ctx = new OfflineAudioContext(1, seconds * rate, rate), track = new Soundtrack(ctx, ctx.destination);
    track.bus.gain.value = 1;
    Object.assign(track.buffers, soundtrack.buffers);
    let live = 0;
    const start = track.start;
    track.start = (...args) => { const now = start.apply(track, args); live++; now.source.onended = () => live--; return now; };
    for (const [at, run] of script) at ? ctx.suspend(at).then(() => { run(track); ctx.resume(); }) : run(track);
    const out = (await ctx.startRendering()).getChannelData(0);
    await new Promise(done => setTimeout(done, 50));   // for the last `ended` events
    return { out, track, live };
  }
  // the largest difference between what was rendered from `at` on and the buffer from `from` on
  function gap(out, at, buffer, from, seconds) {
    const left = buffer.getChannelData(0), right = buffer.getChannelData(1), a = Math.round(at * rate), b = Math.round(from * rate);
    let worst = 0;
    for (let i = 0; i < seconds * rate; i++) worst = Math.max(worst, Math.abs(out[a + i] - (left[b + i] + right[b + i]) / 2));
    return worst;
  }
  const change = await render(14, [[0, track => track.loop('patrol')], [8, track => track.loop('combat')]]);
  const entry = 0.05 + 5 * bar;   // the first bar line after 8 s
  const wrap = await render(12, [[0, track => { track.place.combat = 28; track.loop('combat'); }]]);
  const again = await render(30, [[0, track => track.loop('combat')], [13, track => track.loop('patrol')], [20, track => track.loop('combat')]]);
  const lengths = Object.entries(MUSIC_LOOPS).map(([name, l]) => soundtrack.buffers[name] && soundtrack.buffers[name].duration - l.bars * l.bar - 2 * MUSIC_PAD);
  return {
    beforeEntry: gap(change.out, entry - 0.5, patrol, MUSIC_PAD + entry - 0.05 - 0.5, 0.4),
    afterEntry: gap(change.out, entry + 2, combat, MUSIC_PAD + 2, 3),
    acrossWrap: gap(wrap.out, 0.05 + 4 * bar, combat, MUSIC_PAD, 3),
    returnsTo: again.track.place.combat,
    live: again.live,
    lengths: lengths.filter(n => n != null).map(Math.abs),
  };
});

await page.evaluate(() => { player.hp = 0; gameOver(); });
await page.waitForFunction(() => { stepFrames(); return soundtrack.buffers.hangar; });
const ending = await page.evaluate(() => { returnToHangar(); stepFrames(2); return soundtrack.now?.name; });
await page.evaluate(() => { soundtrack.now.until = 0; });
await playing('hangar');
const dropped = await page.evaluate(() => { stepFrames(); return Object.keys(soundtrack.buffers).filter(name => !MUSIC_MENU.includes(name)); });

report('music', [
  ['nothing is downloaded before the first tap', beforeTap === 0],
  ['nothing is downloaded at music volume 0', whileOff === 0],
  ['each file is downloaded once per visit to the menus or a flight', new Set(downloads).size === 6 && downloads.length <= 7],
  ['patrol plays without contact, combat near a hostile: ' + [flight.calm, flight.fight], flight.calm === 'patrol' && flight.fight === 'combat'],
  ['combat music outlasts the fight by a few seconds', flight.justAfter === 'combat'],
  ['a stealth mission stays quiet until the cover is blown', flight.sneaking === 'patrol' && flight.discovered === 'combat'],
  ['bosses and the rival get the boss track', [flight.boss, flight.campaignBoss, flight.rival].every(name => name === 'boss')],
  ['loop files have the length music.js expects', timing.lengths.length === 3 && Math.max(...timing.lengths) < 0.001],
  ['a change waits for the bar line: ' + timing.beforeEntry.toFixed(4), timing.beforeEntry < 0.002],
  ['the new loop starts on that bar line: ' + timing.afterEntry.toFixed(4), timing.afterEntry < 0.002],
  ['a loop runs on without a gap: ' + timing.acrossWrap.toFixed(4), timing.acrossWrap < 0.002],
  ['a loop that returns carries on from its last phrase, bar ' + timing.returnsTo, timing.returnsTo === 8],
  ['loops that have faded out are gone: ' + timing.live + ' left playing', timing.live === 1],
  ['a defeat plays its sting, and the hangar loop waits for it: ' + ending, ending === 'defeat'],
  ['tracks for the flight are let go in the hangar: ' + dropped, dropped.length === 0],
]);
await close();
