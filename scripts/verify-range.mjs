// Run the real loop with fixed simulation steps between rendered snapshots.
import assert from 'node:assert/strict';
import { launchGame } from './lib/boot.mjs';

const { page, boot, errors, shoot, close } = await launchGame({ viewport: { width: 960, height: 540 } });
try {
  await boot();
  await page.evaluate(() => {
    window.beforeRange = JSON.stringify([meta, game.bestScore]);
    g('launch').click();
  });
  await shoot('range-modes.png');
  await page.locator('#modeRange').click();
  const start = await page.evaluate(() => {
    const banner = g('banner').classList.contains('show') && g('banner').textContent;
    openManual(); stepFrames(60); closeManual();
    return [game.state, banner, rangeRun.elapsed, enemies.length, wingmen.length];
  });
  assert.deepEqual(start, ['playing', 'PURSUIT', 0, 3, 0]);
  const scores = await page.evaluate(() => {
    touchBtns.gun = true; stepFrames(12); touchBtns.gun = false; stepFrames(65);
    const gun = run.kills;
    cycleLock(); stepFrames(75); fireMissile(); stepFrames(120);
    const missile = run.kills;
    for (const e of enemies) if (e.alive) damageEnemy(e, 100, e.group.position);
    return { gun, missile, score: player.score, sweeps: rangeRun.sweeps };
  });
  console.log('Weapon results', scores);
  assert.equal(scores.gun, 1);
  assert.equal(scores.missile, 2);
  assert.equal(scores.score, 400);
  assert.equal(scores.sweeps, 1);
  const mid = await page.evaluate(() => {
    stepFrames(1350 - 272);
    renderFrame();
    return [rangeRun.pass, enemies.length, game.wave, player.bullets === player.maxBullets];
  });
  assert.deepEqual(mid, [5, 3, 0, true]);
  await shoot('range-flight.png');
  const result = await page.evaluate(() => {
    stepFrames(3600 - 1350);
    return [game.state, rangeRun.pass, g('go_score').textContent, g('go_best').textContent,
      g('go_wave').textContent, beforeRange === JSON.stringify([meta, game.bestScore])];
  });
  console.log('Range debrief', result);
  assert.deepEqual(result, ['dead', 12, '400', '400', '1/12', true]);
  await shoot('range-debrief.png');
  await page.setViewportSize({ width: 844, height: 390 });
  await page.locator('#redeploy').click();
  assert.deepEqual(await page.evaluate(() => [rangeRun.elapsed, run.kills, enemies.length]), [0, 0, 3]);
  assert.deepEqual(await page.evaluate(() => {
    stepFrames(3600);
    const best = g('go_best').textContent;
    g('goHangar').click();
    g('launch').click(); g('modeEndless').click(); g('endlessStart').click();
    stepFrames(240);
    return [best, rangeRun, game.state, game.wave, enemies.some(e => e.kind.id === 'rangeTarget'), g('lblRd').textContent === t('hud.rd')];
  }), ['400', null, 'playing', 1, false, true]);
  await page.evaluate(() => { abortMission(); g('launch').click(); });
  await page.locator('#modeBack').click({ trial: true });   // waits until the screen stops moving
  await shoot('range-phone.png');
  assert.ok(await page.evaluate(() => ['modeRange', 'modeBack'].every(id => {
    const rect = g(id).getBoundingClientRect();
    return rect.top >= 0 && rect.bottom <= innerHeight;
  })), 'range and back controls fit phone landscape');
  await page.locator('#modeRange').click();
  assert.deepEqual(await page.evaluate(() => {
    stepFrames(30); abortMission();
    return [rangeRun, game.state, enemies.length, g('goLblAcc').textContent === t('go.accuracy')];
  }), [null, 'hangar', 0, true]);
  assert.deepEqual(errors, []);
  console.log('Training range passed');
} finally { await close(); }
