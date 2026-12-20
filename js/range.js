// The range uses the live flight model, weapons and hit detection. Only the targets,
// scoring and the clock are independent of the regular sortie and its rewards.
function startRange() {
  if (state !== 'hangar' || launchBlocked()) return;
  g('modeChoice').classList.remove('show');
  opMode = false;
  startGame(selectedJet, false, false, false, true);
}

function startRangePass() {
  // Remove expired contacts without crediting a kill or letting old locks follow a new target.
  for (const e of enemies) {
    e.alive = false;
    clearLocks(e);
    despawnEnemy(e);
  }
  enemies.length = 0;
  const r = rangeRun;
  r.hits = 0;
  r.pass++;
  const forward = fwdOf(player.group).setY(0);
  if (forward.lengthSq() < 0.001) forward.set(0, 0, -1);
  forward.normalize();
  const right = forward.clone().cross(UPV);
  const origin = player.group.position.clone().addScaledVector(forward, 1100);
  origin.y = clamp(origin.y, 900, 4900);
  for (const lane of [0, -1, 1]) {
    const base = origin.clone().addScaledVector(right, lane * 185);
    base.y += lane * 40;
    const e = createEnemy('drone', base);
    e.hp = e.maxHp = 1;
    e.group.scale.setScalar(2);
    e.track = { base, lane, right, forward };
    moveRangeTarget(e, 0);
  }
  player.bullets = player.maxBullets;
  player.missiles = player.maxMissiles;
  if (r.pass % 4 === 1) showBanner(t('range.stage' + rangeStage(r.pass)));
}

function moveRangeTarget(e, dt) {
  const { base, lane, right, forward } = e.track;
  const stage = rangeStage(rangeRun.pass);
  const age = rangeRun.elapsed - (rangeRun.pass - 1) * RANGE_PASS_SECONDS;
  const pos = e.group.position;
  const phase = age * (stage === 3 ? 1.65 : 1) + lane;
  const sway = stage === 1 ? 0 : 110 * Math.sin(phase);
  const rise = stage === 3 ? 75 * Math.sin(phase * 1.4) : 0;
  e.vel.copy(pos);
  pos.copy(base).addScaledVector(forward, 150 * age).addScaledVector(right, sway);
  pos.y = Math.max(pos.y + rise, terrainH(pos.x, pos.z) + 180);
  if (dt > 0) e.vel.subVectors(pos, e.vel).divideScalar(dt);
  else e.vel.copy(forward).multiplyScalar(150);
  e.group.rotation.y += dt * 2;
}

function scoreRangeTarget(e) {
  const r = rangeRun;
  r.hits++;
  run.kills++;
  if (r.hits === 3) { r.sweeps++; audio.power(); }
  player.score = rangeScore(run.kills, r.sweeps);
  despawnEnemy(e);
  clearLocks(e);
}

// Advance only with active simulation time, including the final frame's impacts.
function tickRange(dt) {
  const r = rangeRun;
  r.elapsed += dt;
  if (r.elapsed + 1e-8 >= RANGE_SECONDS) {
    finishRange();
    return;
  }
  if (r.elapsed + 1e-8 >= r.pass * RANGE_PASS_SECONDS) startRangePass();
}

function finishRange() {
  const r = rangeRun;
  const key = 'skystrike_range_' + player.jet.id;
  const best = Number(store.get(key)) || 0;
  const score = rangeScore(run.kills, r.sweeps);
  if (score > best) store.set(key, String(score));
  el.banner.classList.remove('show');
  audio.stopEngine();
  h2d.clearRect(0, 0, W, H);
  const panel = g('gameover').querySelector('.gowrap');
  panel.classList.add('range-result', 'win');
  panel.querySelector('h1').textContent = t(score > best ? 'range.record' : 'range.complete');
  setTxt('go_pilot', jetText(player.jet, 'name'));
  setTxt('go_score', score.toLocaleString());
  setTxt('go_best', Math.max(score, best).toLocaleString());
  setTxt('goLblWave', t('range.sweeps'));
  setTxt('go_wave', r.sweeps + '/' + RANGE_PASSES);
  setTxt('goLblKills', t('range.targets'));
  setTxt('go_kills', run.kills + '/' + RANGE_PASSES * 3);
  setTxt('goLblAcc', t('range.accuracy'));
  setTxt('go_acc', (run.shots ? Math.round(100 * run.hits / run.shots) : 0) + '%');
  setTxt('go_msl', run.missiles);
  setTxt('go_time', fmtClock(RANGE_SECONDS));
  g('redeploy').style.display = '';
  g('goHangar').classList.remove('go-solo');
  showScreen('gameover');
  g('redeploy').focus({ preventScroll: true });
}

function leaveRange() {
  rangeRun = null;
  g('gameover').querySelector('.gowrap').classList.remove('range-result', 'win');
  setTxt('goLblWave', t('go.wave'));
  setTxt('goLblKills', t('go.kills'));
  setTxt('goLblAcc', t('go.accuracy'));
  setTxt('lblRd', t('hud.rd'));
}

function drawRangeHud(ctx, cx, k) {
  const r = rangeRun, left = RANGE_SECONDS - r.elapsed;
  const width = Math.min(260 * k, W * 0.36);
  ctx.save();
  ctx.translate(cx, H < 450 ? 55 : 63);
  ctx.fillStyle = 'rgba(4,12,18,.82)';
  ctx.fillRect(-width / 2, -17, width, 36);
  ctx.font = 'bold ' + Math.min(14, width / 15) + 'px ' + HUDFONT;
  ctx.textAlign = 'center';
  ctx.fillStyle = rgba(left <= 10 ? HUD.warn : HUD.ink, 1);
  const label = r.hits === 3 ? t('range.bonus') : t('range.stage' + rangeStage(r.pass));
  ctx.fillText(label + '   ' + fmtClock(left), 0, -4, width - 10);
  const progress = clamp(r.pass - r.elapsed / RANGE_PASS_SECONDS, 0, 1);
  ctx.fillStyle = rgba(r.hits === 3 ? HUD.ok : HUD.primary, 1);
  ctx.fillRect(-width / 2, 16, width * progress, 3);
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = rgba(i < r.hits ? HUD.ok : HUD.ink, i < r.hits ? 1 : 0.32);
    ctx.fillRect((i - 1) * 21 - 8, 7, 16, 4);
  }
  ctx.restore();
}

// Open arcs keep the target and the gun lead cue visible through the sight.
function drawRangeSight(ctx, p, dist, k, locked) {
  hudScaleAt(ctx, p.x, p.y, k);
  const radius = clamp(16000 / Math.max(1, dist), 10, 23);
  ctx.lineWidth = 2;
  ctx.strokeStyle = rgba(locked ? HUD.ok : HUD.reward, 0.95);
  for (let i = 0; i < 4; i++) {
    const angle = i * Math.PI / 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, radius, angle + 0.19, angle + Math.PI / 2 - 0.19);
    ctx.stroke();
  }
  ctx.restore();
}
