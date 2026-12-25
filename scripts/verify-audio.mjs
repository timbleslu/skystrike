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
  await page.waitForFunction(() => Object.keys(audio.effects).length === 4);
  const result = await page.evaluate(async () => {
    const effects = audio.effects;
    const stats = {};
    for (const [name, buffer] of Object.entries(effects)) {
      const samples = buffer.getChannelData(0);
      const onset = samples.findIndex(v => Math.abs(v) > 0.08);
      stats[name] = { duration: buffer.duration, onset: onset / buffer.sampleRate };
    }
    async function render(volume, fallback = false) {
      const mix = new AudioEngine();
      mix.ctx = new OfflineAudioContext(1, 96000, 48000);
      mix.master = mix.ctx.createGain();
      mix.master.connect(mix.ctx.destination);
      mix.setMaster(volume);
      mix.on = true;
      mix.effects = fallback ? {} : effects;
      mix.noiseBuf = audio.noiseBuf;
      let voices = 0;
      const create = mix.ctx.createBufferSource.bind(mix.ctx);
      mix.ctx.createBufferSource = () => { voices++; return create(); };
      for (let i = 0; i < (fallback ? 1 : 15); i++) {
        mix.enemyGun(); mix.gun(); mix.missile(); mix.missile(true);
        mix.flare(); mix.explode(false); mix.explode(true);
      }
      const samples = (await mix.ctx.startRendering()).getChannelData(0);
      let peak = 0;
      for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
      return { peak, voices, silentTail: samples.slice(-12000).every(v => v === 0) };
    }
    return { stats, full: await render(1), half: await render(0.5), mute: await render(0), fallback: await render(0.5, true) };
  });
  console.log(result);
  assert.deepEqual(Object.keys(result.stats).sort(), ['blast', 'cannon', 'flares', 'launch']);
  for (const { duration, onset } of Object.values(result.stats)) {
    assert.ok(duration > 0.2 && duration < 1.5);
    assert.ok(onset >= 0 && onset < 0.025);
  }
  assert.deepEqual(requests, Array(4).fill([200, 'audio/wav']));
  assert.equal(result.full.voices, 7, 'one voice per cue in a volley');
  assert.ok(result.full.peak > 0.1 && result.full.peak < 1);
  assert.ok(result.full.silentTail);
  // Web Audio mixes in float32. Independent renders can sum voices in a
  // different order, shifting the peak by a few units in the last place.
  assert.ok(Math.abs(result.half.peak - result.full.peak / 2) < 2 ** -22, 'half-volume gain');
  assert.equal(result.mute.peak, 0);
  assert.equal(result.mute.voices, 0);
  assert.ok(result.fallback.peak > 0);
  assert.deepEqual(errors, []);
  console.log('Audio loading, timing, overlapping cues, volume, mute and fallback passed');
} finally { await close(); }
