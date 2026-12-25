// Run the real loop with fixed simulation steps between rendered snapshots.
import assert from 'node:assert/strict';
import { launchGame, bootToHangar } from './lib/boot.mjs';
const { page, port, close } = await launchGame({ viewport: { width: 960, height: 540 } });
const errors = [];
page.on('pageerror', e => { errors.push(e.message); console.error(e.message); });
try {
  await bootToHangar(page, { port, returnToHangar: true });
  await page.evaluate(() => {
    window.advanceRangeFrame = animate;
    window.animate = () => {};
    window.beforeRange = JSON.stringify([meta, bestScore]);
    g('launch').click();
  });
  await page.waitForTimeout(450);
  await page.screenshot({ path: 'range-modes.png' });
  await page.locator('#modeRange').click();
  const start = await page.evaluate(() => {
    const draw = renderFrame;
    window.steps = n => {
      const raf = window.requestAnimationFrame;
      window.requestAnimationFrame = () => 0;
      renderFrame = () => {};
      try { for (let i = 0; i < n; i++) advanceRangeFrame(); }
      finally { window.requestAnimationFrame = raf; renderFrame = draw; }
    };
    clock.getDelta = () => { clock.elapsedTime += 1 / 60; return 1 / 60; };
    openManual(); steps(60); closeManual();
    return [state, rangeRun.elapsed, enemies.length, wingmen.length];
  });
  assert.deepEqual(start, ['playing', 0, 3, 0]);
  const scores = await page.evaluate(() => {
    touchBtns.gun = true; steps(12); touchBtns.gun = false; steps(65);
    const gun = run.kills;
    cycleLock(); steps(75); fireMissile(); steps(120);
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
    steps(1350 - 272);
    renderFrame();
    return [rangeRun.pass, enemies.length, wave, player.bullets === player.maxBullets];
  });
  assert.deepEqual(mid, [5, 3, 0, true]);
  await page.screenshot({ path: 'range-flight.png' });
  const result = await page.evaluate(() => {
    steps(3600 - 1350);
    return [state, rangeRun.pass, g('go_score').textContent, g('go_best').textContent,
      g('go_wave').textContent, beforeRange === JSON.stringify([meta, bestScore])];
  });
  console.log('Range debrief', result);
  assert.deepEqual(result, ['dead', 12, '400', '400', '1/12', true]);
  await page.waitForTimeout(750);
  await page.screenshot({ path: 'range-debrief.png' });
  await page.setViewportSize({ width: 844, height: 390 });
  await page.locator('#redeploy').click();
  assert.deepEqual(await page.evaluate(() => [rangeRun.elapsed, run.kills, enemies.length]), [0, 0, 3]);
  assert.deepEqual(await page.evaluate(() => {
    steps(3600);
    const best = g('go_best').textContent;
    g('goHangar').click();
    g('launch').click(); g('modeEndless').click(); g('endlessStart').click();
    steps(240);
    return [best, rangeRun, state, wave, enemies.some(e => e.track), g('lblRd').textContent === t('hud.rd')];
  }), ['400', null, 'playing', 1, false, true]);
  await page.evaluate(() => { abortMission(); g('launch').click(); });
  await page.waitForTimeout(450);
  await page.screenshot({ path: 'range-phone.png' });
  assert.ok(await page.evaluate(() => ['modeRange', 'modeBack'].every(id => {
    const rect = g(id).getBoundingClientRect();
    return rect.top >= 0 && rect.bottom <= innerHeight;
  })), 'range and back controls fit phone landscape');
  await page.locator('#modeRange').click();
  assert.deepEqual(await page.evaluate(() => {
    steps(30); abortMission();
    return [rangeRun, state, enemies.length, g('goLblAcc').textContent === t('go.accuracy')];
  }), [null, 'hangar', 0, true]);
  assert.deepEqual(errors, []);
  console.log('Training range passed');
} finally { await close(); }
