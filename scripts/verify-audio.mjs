// Check the delivered samples through the actual game graph with deterministic Web Audio timing.
import assert from 'node:assert/strict';
import { launchGame, bootToHangar } from './lib/boot.mjs';

const { page, port, close } = await launchGame({ directory: process.argv[2] || '.' });
const errors = [], requests = [];
page.on('pageerror', e => errors.push(e.message));
page.on('response', r => {
  if (r.url().endsWith('.wav')) requests.push([r.status(), r.headers()['content-type']]);
});
try {
  await bootToHangar(page, { port, returnToHangar: true });
  await page.waitForFunction(() => EFFECT_FILES.every(name => audio.effects[name]));
  const result = await page.evaluate(async () => {
    const effects = audio.effects;
    const stats = {};
    for (const [name, buffer] of Object.entries(effects)) {
      const samples = buffer.getChannelData(0);
      const onset = samples.findIndex(v => Math.abs(v) > 0.08);
      stats[name] = { duration: buffer.duration, onset: onset / buffer.sampleRate };
    }
    function setup(volume, fallback = false, channels = 1) {
      const mix = new AudioEngine();
      mix.ctx = new OfflineAudioContext(channels, 96000, 48000);
      mix.master = mix.ctx.createGain();
      mix.master.connect(mix.ctx.destination);
      mix.setMaster(volume);
      mix.on = true;
      mix.effects = fallback ? {} : effects;
      mix.noiseBuf = audio.noiseBuf;
      return mix;
    }
    function peak(samples) {
      let max = 0;
      for (const sample of samples) max = Math.max(max, Math.abs(sample));
      return max;
    }
    async function directional(x) {
      const mix = setup(1, false, 2);
      const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
      mix.enemyGun(camera.position.clone().addScaledVector(right, x));
      const output = await mix.ctx.startRendering();
      return [peak(output.getChannelData(0)), peak(output.getChannelData(1))];
    }
    async function render(volume, fallback = false) {
      const mix = setup(volume, fallback);
      let voices = 0;
      const create = mix.ctx.createBufferSource.bind(mix.ctx);
      mix.ctx.createBufferSource = () => { voices++; return create(); };
      for (let i = 0; i < (fallback ? 1 : 15); i++) {
        mix.enemyGun(); mix.gun(); mix.missile(); mix.missile(true);
        mix.flare(); mix.explode(false); mix.explode(true);
        mix.roll(); mix.boost(); mix.hurt(true, 0); mix.hurt(false, 0);
        mix.overheat(); mix.rearm(); mix.empty();
      }
      if (!fallback) { mix.warn(); mix.ground(); mix.incoming(); mix.critical(); }
      const samples = (await mix.ctx.startRendering()).getChannelData(0);
      return { peak: peak(samples), voices, silentTail: samples.slice(-12000).every(v => v === 0) };
    }
    const left = await directional(-100), right = await directional(100), far = await directional(3000);
    const guns = setup(1), shots = [];
    const create = guns.ctx.createBufferSource.bind(guns.ctx);
    guns.ctx.createBufferSource = () => { const shot = create(); shots.push(shot); return shot; };
    for (let i = 0; i < 6; i++) {
      guns.gun();
      guns.voices.pilot.next = 0;
    }
    const takes = new Set(shots.map(s => s.buffer)).size;
    const rates = new Set(shots.map(s => s.playbackRate.value)).size;
    return { stats, left, right, far, takes, rates, full: await render(1), half: await render(0.5), mute: await render(0), fallback: await render(0.5, true) };
  });
  console.log(result);
  assert.deepEqual(Object.keys(result.stats).sort(), ['blast', 'burner', 'cannon', 'cannon-alt', 'flares', 'impact', 'launch', 'ready', 'roll', 'shield', 'vent']);
  for (const [name, { duration, onset }] of Object.entries(result.stats)) {
    assert.ok(duration > 0.1 && duration < 1.5);
    assert.ok(onset >= 0 && onset < (name === 'roll' ? 0.08 : 0.025), name);
  }
  assert.deepEqual(requests, Array(11).fill([200, 'audio/wav']));
  assert.equal(result.takes, 2);
  assert.equal(result.rates, 6);
  assert.ok(result.left[0] > 2 * result.left[1] && result.right[1] > 2 * result.right[0]);
  assert.ok(result.far[1] > 0 && result.far[1] < result.right[1]);
  assert.equal(result.full.voices, 14, 'one voice per cue in a volley');
  assert.ok(result.full.peak > 0.1 && result.full.peak < 1);
  assert.ok(result.full.silentTail);
  // Web Audio mixes in float32. Independent renders can sum voices in a
  // different order, shifting the peak by a few units in the last place.
  assert.ok(Math.abs(result.half.peak - result.full.peak / 2) < 2 ** -22, 'half-volume gain');
  assert.equal(result.mute.peak, 0);
  assert.equal(result.mute.voices, 0);
  assert.ok(result.fallback.peak > 0 && result.fallback.silentTail);
  const flight = await page.evaluate(() => {
    startGame(selectedJet);
    const cues = [];
    audio.sample = (name, channel) => { cues.push(channel); return true; };
    player.invuln = 0; player.shield = 1;
    audio.critical = () => cues.push('critical');
    damagePlayer(5);
    player.hp = player.maxHp * 0.3;
    damagePlayer(5); damagePlayer(1);
    player.missiles = 0; fireMissile();
    player.throttle = 1; barrelRollRequest = true;
    player.gunHeat = 0.999; touchBtns.gun = true;
    updatePlayer(1 / 60);
    player.gunHeat = 0.351; touchBtns.gun = false;
    updatePlayer(1 / 60);
    audio.setEngineJet(player.jet.id, 1, 1);
    const running = audio.engineActive;
    paused = true; audio.tickAmbience();
    return { cues, running, stopped: !audio.engineActive };
  });
  assert.deepEqual(flight, {
    cues: ['shield', 'hull', 'critical', 'hull', 'dry', 'roll', 'boost', 'heat', 'ready'], running: true, stopped: true
  });
  assert.deepEqual(errors, []);
  console.log('Audio loading, timing, variation, panning, overlap, volume, mute, fallback and flight triggers passed');
} finally { await close(); }
