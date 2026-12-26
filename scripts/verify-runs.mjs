// Cross-mode transitions in one isolated browser save, with no real-time simulation.
import assert from 'node:assert/strict';
import { launchGame } from './lib/boot.mjs';

const { page, boot, errors, close } = await launchGame();
try {
  await boot();
  const result = await page.evaluate(() => {
    const records = {};
    const saved = () => JSON.parse(store.get('skystrike_meta'));
    const panel = () => [game.state, document.activeElement.id, g('go_acc').textContent,
      g('redeploy').style.display, g('goHangar').classList.contains('go-solo')];
    settings.opMode = false;
    meta.sp = 123;
    meta.bossRushUnlocked = true;
    saveMeta();
    store.set('skystrike_best', '501');
    loadBest();
    startGame(settings.selectedJet);
    run.shots = 3;
    run.hits = 2;
    player.score = 450;
    gameOver();
    records.endless = [...panel(), store.get('skystrike_best'), saved().sp >= 123];
    g('redeploy').click();
    records.retry = [game.state, player.score, run.shots, game.wave, rangeRun];
    returnToHangar();

    startDaily();
    records.consumed = dailyToday().played;
    player.score = 601;
    gameOver();
    records.daily = [...panel(), dailyToday().best, store.get('skystrike_best')];
    returnToHangar();
    startDaily();
    records.locked = game.state;
    startWeekly();
    player.score = 718;
    gameOver();
    records.weekly = [...panel(), weeklyBest(saved(), weeklyThisWeek().id)];
    returnToHangar();

    const own = settings.selectedJet = 2;
    startBossRush();
    records.rush = [run.mode, player._weeklyMods == null, player.jet.id === STARTER_JETS[0]];
    // A minute in the pause menu must not count: not for the run time, a cooldown or a kill streak.
    run.time = 18;
    awacsAction('jam');
    player.streak = streakStep(player.streak, 'kill', run.time);
    const now = performance.now.bind(performance), wait = () => { updateDom(0, hudViewState()); return g('awacsCostJam').textContent; };
    stepFrames(130);
    const cooldown = wait();
    openManual();
    stepFrames(60);
    performance.now = () => now() + 60000;
    closeManual();
    records.pause = [cooldown, wait(), streakStep(player.streak, 'kill', run.time).count];
    stepFrames(60);
    performance.now = now;
    // The last boss is down: the clock stops at once, the debrief follows. Its button starts the next attempt.
    beginEnding('win');
    stepFrames(180);
    records.victory = [game.state, player.score, saved().bossRushTime, g('gameover').querySelector('h1').textContent,
      g('go_wave').textContent, g('go_best').textContent, document.activeElement.id];
    g('redeploy').click();
    records.again = [game.state, run.mode, Math.round(run.time)];
    returnToHangar();
    records.ownJet = settings.selectedJet === own;
    settings.selectedJet = 0;

    settings.opMode = true;
    const op = OPERATIONS[0].id;
    launchLevel(op, 0);
    const before = store.get('skystrike_meta');
    run.kills = 2;
    const checkpoint = { counters: snapshotRunCounters(run), phase: 1, elapsed: 19, noSupport: true, squadronNext: 3 };
    player.score += 777;
    run.kills++;
    gameOver();
    records.down = [game.state, game.ending.reason, game.ending.frozen, player.group.visible];
    tickEnding(3);
    records.failure = [game.state, player.score, run.kills, before === store.get('skystrike_meta')];
    launchLevel(op, 0, checkpoint);
    records.resume = [game.state, sortie.elapsed, sortie.startPhase, sortie.noSupport, sortie.squadronNext, run.kills];
    campaignLevelComplete();
    records.clear = [game.state, campaignLevelState(op, 0), saved().sp === JSON.parse(before).sp];
    returnToHangar();

    // A final level earns two stars. Earlier kills cannot satisfy its six-kill goal.
    settings.opMode = true;
    launchLevel(op, 0);
    run.kills = 8;
    campaignLevelComplete();
    launchLevel(op, 3);
    run.missions++;
    run.boss++;
    campaignLevelComplete();
    const boss = saved().campaign[op].levels.rook;
    records.operation = [boss.bestStars, boss.bestMask, g('go_stars').querySelector('.stars-pips').textContent,
      document.activeElement.id, saved().sp > JSON.parse(before).sp];
    returnToHangar();

    const progress = () => [store.get('skystrike_meta'), store.get('skystrike_best'), store.get('skystrike_daily')];
    const prior = progress();
    startRange();
    run.kills = 3;
    player.score = 90000;
    finishRange();
    records.training = [...panel(), JSON.stringify(prior) === JSON.stringify(progress())];
    g('redeploy').click();
    player.score = 99999;
    gameOver();
    records.rangeDeath = [game.state, JSON.stringify(prior) === JSON.stringify(progress())];
    return records;
  });
  assert.deepEqual(result, {
    endless: ['dead', 'redeploy', '67%', '', false, '501', true],
    retry: ['playing', 0, 0, 0, null],
    consumed: true,
    daily: ['dead', 'goHangar', '0%', 'none', true, 601, '601'],
    locked: 'hangar',
    weekly: ['dead', 'goHangar', '0%', 'none', true, 718],
    rush: ['bossRush', true, true],
    pause: ['16s', '16s', 2],
    victory: ['dead', 8000, 22, 'GAUNTLET CLEARED — 0:22', '0/4', '0:22', 'redeploy'],
    again: ['playing', 'bossRush', 0],
    ownJet: true,
    down: ['playing', 'shotDown', true, false],
    failure: ['dead', 0, 0, true],
    resume: ['playing', 19, 1, true, 3, 2],
    clear: ['dead', 'cleared', true],
    operation: [2, 3, '★★☆', 'goHangar', true],
    rangeDeath: ['dead', true],
    training: ['dead', 'redeploy', '0%', '', false, true]
  });
  assert.deepEqual(errors, []);
  console.log('Run transitions, debriefs and saved records passed');
} finally { await close(); }
