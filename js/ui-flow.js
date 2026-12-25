function wireBtn(id, label, fn) { const b = g(id); if (b) { b.textContent = label; b.onclick = fn; } return b; }
function closeUpgrade() { choosingUpgrade = false; g('upgrade').classList.remove('show'); }
// shared by Endless/Daily/Weekly/Boss-rush startGame and a new operation run
function newRunPlayer(i, perks) {
  wingDmgMul = 1;            // reset BEFORE building the player so a jet passive (F-47) can raise it
  createPlayer(i);
  if (perks) applyMetaPerks(player);
  equipSpecial2(player, special2Id, JETS[i].id);
  player._cheatUsed = false;
  barrelRollCooldown = 0; barrelRollAnim = 0; barrelRollRequest = false;
}
function resetRunWorld(mode, seed = randomSeed()) {
  weatherSeed = seed;
  applyWeather('clear');
  buildGroundObjects();
  resetDraftState();
  resetAwacs();
  run = freshRun(performance.now(), mode);
}
const randomSeed = () => (Math.random() * 0x7fffffff) | 0;
// THE per-arena entity teardown (enemies, projectiles, particles, decoys, wingmen + spawn/HUD queues),
// shared by clearArena (→ hangar), clearCampaignArena (between levels) and startGame. Keeps the player.
function clearArenaEntities() {
  for (let i = 0; i < enemies.length; i++) { if (player) clearLocks(enemies[i]); despawnEnemy(enemies[i]); }
  const lists = [bullets, missiles, flares, loots];
  for (let l = 0; l < lists.length; l++) for (let i = 0; i < lists[l].length; i++) scene.remove(lists[l][i].mesh);
  for (let i = 0; i < particles.length; i++) releaseParticle(particles[i].mesh);   // pooled sprites stay warm for the next arena
  for (let i = 0; i < decoys.length; i++) despawnObject(decoys[i].mesh);
  clearWingmen(); clearRibbons();
  enemies.length = bullets.length = missiles.length = flares.length = loots.length = particles.length = decoys.length = 0;
  pendingSpawns.length = 0; BPOOL.length = 0; hitMarkers.length = 0; dmgNumbers.length = 0;
  clearAllies();
  campaignEnd = null;
  hideOutroStamp();
  hideMissionIntro();
}
function clearArena() {
  clearArenaEntities();
  clearGroundObjects();
  if (player) despawnObject(player.group);
  player = null;
  if (h2d) h2d.clearRect(0, 0, W, H);
  if (radarCtx) radarCtx.clearRect(0, 0, radarCanvas.width, radarCanvas.height);
  ['wPull', 'wMissile', 'wHighG', 'wStealth', 'wLock'].forEach(k => { if (el[k]) el[k].classList.remove('show'); });
  if (el.vignette) putStyle(el.vignette, 'opacity', '0');   // via putStyle so updateDom's write cache stays true
  if (el.dmg) putStyle(el.dmg, 'opacity', '0');
  if (el.flash) putStyle(el.flash, 'opacity', '0');
  if (el.bossbar) el.bossbar.classList.remove('show');
  if (el.banner) el.banner.classList.remove('show');
  closeUpgrade();
}
function returnToHangar() {
  if (rangeRun) leaveRange();
  audio.stopEngine();
  clearArena();
  campaignMode = false; sortie = null; campaignPlayerOpId = null; campaignOpId = null; campaignLevelIdx = -1; opSector = null;
  hideAllScreens();
  makePlatform();
  buildGroundObjects();
  camMode = 0;
  camera.position.set(0, 6, 42); camera.lookAt(0, 2, 0);
  state = 'hangar'; paused = false;
  clock.getDelta();
  showScreen('hangar');
  hangarPreview.clear(); _previewJetIdx = -1;
  selectJet(selectedJet);
  updateBest();
  renderKillBoard();
  refreshDailyEntry();
  refreshWeeklyEntry();
  refreshBossRushEntry();
}

// The saved menu preference chooses the default launch. Once airborne the mode
// belongs to the run, even through a checkpoint retry or the last boss debrief.
function startGame(i, mode = modeKeyFor({ opMode }), challenge) {
  const seeded = mode === 'daily' || mode === 'weekly';
  const rush = mode === 'bossRush', training = mode === 'range';
  if (state !== 'hangar') return;
  if (!seeded && !jetUnlocked(JETS[i].id)) { showBanner(tf('meta.jetLocked', { c: jetCost(JETS[i].id) })); audio.ui(); return; }
  if (!seeded && !rush && launchBlocked()) { showBanner(t('meta.buyNeeded')); audio.ui(); return; }   // previewing an UNOWNED skin → must BUY it first (weekly uses the seed jet, not the hangar preview)
  hangarPreview.clear();
  if (mode === 'campaign') { selectedJet = i; openOperationsSelect(); return; }
  setTxt('pilotCallsignTxt', meta?.callsign || '');
  setTxt('pilotEmblemIcon', EMBLEM_GLYPHS[meta?.emblem || 'wings'] || '✈');
  selectedJet = i; audio.init();
  closeManual();
  if (previewJet) { if (previewScene) previewScene.remove(previewJet); disposeGroup(previewJet); previewJet = null; }
  if (platform) { scene.remove(platform); platform = null; }

  newRunPlayer(i, !rush && !training);   // boss-rush is a FIXED loadout — no meta perks
  if (mode === 'weekly') applyWeeklyMods(player, challenge);
  clearArenaEntities();
  wave = 0; betweenWaves = true; waveTimer = 2.6; crateTimer = 9; strikeWaveActive = false;
  bossWaveNext = 0; bossWaveActive = false; lastWaveWasBoss = false;
  barrelRollLastKeyTap = -999; barrelRollLastTouchTap = -999;
  opSector = null; mission = null;
  closeUpgrade();
  resetRunWorld(mode, challenge?.seed);
  noDamageWave = false;
  bossRushIndex = 0; bossRushT0 = performance.now();
  showScreen('playing');
  if (training) {
    rangeRun = { pass: 0, elapsed: 0, hits: 0, sweeps: 0 };
    betweenWaves = false;
    player.group.position.y = 2000;
    tutorial.active = false;
    el.tut?.classList.remove('show');
    setTxt('lblRd', t('range.targets'));
    startRangePass();
    return;
  }
  if (!rush && !isReturningPlayer && !tutorial.done) startTutorial();
  else if (el.tut) el.tut.classList.remove('show');
  if (startWingman) spawnWingman(false, 'STD');
  showBanner(t('banner.getReady'));
}
function redeployRun() {
  const { mode } = run;
  returnToHangar();
  if (mode === 'range') startRange();
  else if (mode === 'endless') startGame(selectedJet);
}
function showDebrief(title, win, retry, seconds) {
  const panel = g('gameover').querySelector('.gowrap');
  panel.classList.toggle('win', win);
  panel.querySelector('h1').textContent = title;
  setTxt('go_acc', (run.shots ? Math.round(run.hits / run.shots * 100) : 0) + '%');
  setTxt('go_msl', run.missiles);
  setTxt('go_time', fmtClock(seconds));
  g('redeploy').style.display = retry ? '' : 'none';
  g('goHangar').classList.toggle('go-solo', !retry);
  showScreen('gameover');
  g(retry ? 'redeploy' : 'goHangar').focus({ preventScroll: true });
}
function gameOver() {
  if (state !== 'playing' || campaignEnd) return;
  if (rangeRun) return finishRange();
  explode(player.group.position, true);
  player.group.visible = false;
  if (campaignMode) return beginCampaignEnd('fail', 'shotDown', true);
  clearWingmen();
  if (h2d) h2d.clearRect(0, 0, W, H);
  endRun(t('banner.missionFailed'));
}
function endRun(title, win = false, result) {
  state = 'dead';
  audio.stopEngine();
  closeUpgrade();
  const gw = g('gameover').querySelector('.gowrap');
  if (player.score > bestScore) { bestScore = player.score; saveBest(); }
  if (run.mode === 'daily') {
    const rec = dailyToday();
    saveDaily({ date: rec.date, played: true, best: Math.max(rec.best || 0, player.score) });
  }
  if (run.mode === 'weekly') {
    recordWeeklyBest(meta, weekIdFor(todayKey()), player.score); saveMeta();
  }
  setTxt('go_score', player.score.toLocaleString());
  setTxt('go_wave', wave);
  setTxt('go_kills', runKills(run));
  const secs = Math.max(0, Math.round((performance.now() - run.t0) / 1000));
  // stamp derived stats onto run so spAward / gradeRun / achievement predicates stay pure
  run.waveReached = wave;
  run.rivalLevel = (rival && rival.level) || 0;
  run.timeSecs = secs;
  const award = spAward(run, player);
  const grade = gradeRun(run, player);
  const gradedAward = Math.round(award * grade.mult);
  const achRes = checkAchievements(run, player);
  bankSP(gradedAward);                 // achievement SP is banked inside grantAch
  const jetId = player.jet.id;
  stampVeterancy(jetId, runKills(run));
  const total = gradedAward + (achRes.sp || 0);
  const spd = g('go_sp');
  if (spd) {
    if (prefersReducedMotion() || total <= 0) { spd.textContent = '+' + total.toLocaleString(); }
    else { countUp(spd, total, 560, v => '+' + Math.round(v).toLocaleString()); }
  }
  setTxt('go_spTotal', spBalance().toLocaleString());
  const dg = g('go_grade'); if (dg) { dg.querySelector('.grade-letter').textContent = grade.letter; dg.querySelector('.grade-bonus').textContent = grade.mult > 1 ? t('grade.bonus') + ' x' + grade.mult.toFixed(2) : ''; }
  if (gw) { gw.classList.toggle('grade-low', !(grade.letter === 'S' || grade.letter === 'A')); gw.classList.toggle('grade-none', grade.mult <= 1); }
  // Campaign failures have their own screen. Only bounded runs and victories show stars.
  const { mode } = run;
  const showStars = win || MODE_POLICY[mode].bounded;
  const sd = g('go_stars');
  sd?.classList.toggle('hide', !showStars);
  if (showStars) {
    const { lr = run, conds = null, stars = evalStarsFor(run, player, conds) } = result || {};
    const best = bestStars(meta, jetId, stars); saveMeta();
    if (sd) {
      const pips = sd.querySelector('.stars-pips'); if (pips) pips.textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
      const note = sd.querySelector('.stars-note'); if (note) note.textContent = stars + ' / 3  ·  ' + tf('stars.best', { n: best });
      let cl = sd.querySelector('.stars-conds');
      if (conds) {
        if (!cl) { cl = document.createElement('span'); cl.className = 'stars-conds'; sd.appendChild(cl); }
        cl.innerHTML = conds.slice(0, 3).map(c => {
          const met = starCondMet(c, lr);
          return '<span class="' + (met ? 'met' : 'miss') + '">' + (met ? '★ ' : '☆ ') + condText(c) + ' ' + t(met ? 'campaign.met' : 'campaign.miss') + '</span>';
        }).join('');
        cl.classList.remove('hide');
      } else if (cl) { cl.classList.add('hide'); }
    }
  }
  if (achRes.unlocked.length) showBanner(tf('banner.achUnlocked', { n: achRes.unlocked.length }));
  const glyph = EMBLEM_GLYPHS[meta?.emblem || 'wings'];
  setTxt('go_pilot', [glyph, meta?.callsign].filter(Boolean).join(' '));
  updateBest();
  showDebrief(title, win, !win && mode === 'endless', secs);
  if (gw && !prefersReducedMotion()) replayClass(gw, 'reveal');
  else if (gw) gw.classList.add('reveal');
}
function startBossRush() {
  if (state !== 'hangar') return;
  if (!meta || (!meta.bossRushUnlocked && !devUnlockAll)) { showBanner(t('bossrush.locked')); audio.ui(); return; }
  opMode = false;
  startGame(Math.max(0, JETS.findIndex(j => j.id === STARTER_JETS[0])), 'bossRush');
  if (state === 'playing') { spawnBossRushBoss(); showBanner(t('bossrush.title')); }
}
function bossRushComplete() {
  if (state !== 'playing') return;
  const secs = Math.max(0, Math.round((performance.now() - bossRushT0) / 1000));
  if (meta) { meta.bossRushBest = betterTime(meta.bossRushBest || 0, secs); saveMeta(); }
  player.score += 8000;
  showBanner(tf('bossrush.cleared', { t: fmtClock(secs) }));
  endRun(t('bossrush.title'), true);
  refreshBossRushEntry();
}
function refreshBossRushEntry() {
  const btn = g('bossRushBtn'); if (!btn) return;
  const unlocked = devUnlockAll || !!(meta && meta.bossRushUnlocked);
  btn.disabled = !unlocked;
  btn.classList.toggle('disabled', !unlocked);
  btn.classList.toggle('is-locked', !unlocked);
  btn.textContent = unlocked ? t('bossrush.start') : t('bossrush.locked');
  const note = g('bossRushNote');
  if (note) {
    const best = (meta && meta.bossRushBest) || 0;
    note.textContent = !unlocked ? t('bossrush.locked')
      : (best > 0 ? tf('bossrush.best', { t: fmtClock(best) }) : t('bossrush.sub'));
  }
}

// A date rollover starts a fresh record, including after a damaged save.
function todayKey(date = new Date()) {
  return date.getFullYear() + '-' + pad2(date.getMonth() + 1) + '-' + pad2(date.getDate());
}
function dailyToday(date) {
  const key = todayKey(date);
  try {
    const rec = JSON.parse(store.get('skystrike_daily'));
    if (rec?.date === key) return rec;
  } catch {}
  return { date: key, played: false, best: 0 };
}
function saveDaily(record) { store.set('skystrike_daily', JSON.stringify(record)); }
function refreshDailyEntry() {
  const rec = dailyToday();
  const btn = g('dailyBtn');
  if (btn) {
    btn.textContent = rec.played ? t('daily.done') : t('daily.play');
    btn.disabled = !!rec.played;
    btn.classList.toggle('disabled', !!rec.played);
  }
  const note = g('dailyNoteTxt');
  if (note) {
    if (rec.played) note.textContent = tf('daily.best', { best: rec.best.toLocaleString() }) + ' · ' + t('daily.locked');
    else note.textContent = tf('daily.sub', { date: rec.date });
  }
}
const seededJet = seed => Math.floor(makeRng(seed)() * JETS.length) % JETS.length;
function startDaily() {
  if (state !== 'hangar') return;
  const date = new Date();
  const rec = dailyToday(date);
  if (rec.played) { showBanner(t('daily.locked')); audio.ui(); return; }
  const seed = dailySeedFor(date.getFullYear(), date.getMonth() + 1, date.getDate());
  // mark the attempt as consumed up front (one attempt/day, even if the player bails mid-run)
  saveDaily({ date: rec.date, played: true, best: rec.best || 0 });
  opMode = false;
  startGame(seededJet(seed), 'daily', { seed });
}

// Resolve the seed, modifiers and wave plan together for this launch.
function weeklyThisWeek() {
  const key = todayKey();
  const seed = weeklySeedFor(key);
  return {
    id: weekIdFor(key), seed: seed,
    mods: weeklyModifiers(seed, packRuntime.modPool).map(m => m.id),
    wavePlan: weeklyWavePattern(seed, packRuntime.wavePatterns),
  };
}
function weeklyModNames(ids) {
  return (ids || []).map(id => t('weekly.mod.' + id)).join('  ·  ');
}
// Tech purchases reapply caps without replenishing spent ammunition.
function capWeeklyAmmo(p, refill = false) {
  const fx = p._weeklyEffects;
  if (!fx) return;
  for (const [stock, max] of [['flares', 'maxFlares'], ['missiles', 'maxMissiles']]) {
    if (fx[stock] == null) continue;
    p[max] = fx[stock];
    p[stock] = refill ? p[max] : Math.min(p[stock], p[max]);
  }
}
function applyWeeklyMods(p, { mods, wavePlan }) {
  p._weeklyMods = mods;
  const fx = weeklyEffectsFor(mods, packRuntime.modPool);
  p._weeklyEffects = fx;
  p._weeklyAces = fx.extraAces || 0;
  p._weeklyWavePlan = wavePlan;
  capWeeklyAmmo(p, true);
  if (fx.turnMul != null)  { p.turnMul = (p.turnMul || 1) * fx.turnMul; }
}
function refreshWeeklyEntry() {
  const wk = weeklyThisWeek();
  const btn = g('weeklyBtn');
  if (btn) btn.textContent = t('weekly.play');
  const note = g('weeklyNoteTxt');
  if (note) {
    const best = weeklyBest(meta, wk.id);
    let line = tf('weekly.sub', { mods: weeklyModNames(wk.mods) });
    if (best > 0) line += '  ·  ' + tf('weekly.best', { best: best.toLocaleString() });
    note.textContent = line;
  }
}
function startWeekly() {
  if (state !== 'hangar') return;
  const wk = weeklyThisWeek();
  opMode = false;
  showBanner(t('weekly.title') + '  ·  ' + weeklyModNames(wk.mods));
  startGame(seededJet(wk.seed), 'weekly', wk);
}
