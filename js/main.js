
function groundSpawnsAllowed(wave, on) { return !!on && wave >= 2; }
function isStrikeWave(wave, on) { return !!on && wave >= 5 && wave % 5 === 0 && wave % 4 !== 0; }
function currentCampaignLevel() {
  if (!campaignOpId) return null;
  const op = opById(campaignOpId);
  return op ? (op.levels[campaignLevelIdx] || null) : null;
}
function nextWave() {
  wave++;
  noDamageWave = true;   // arm the per-wave no-damage star tracker; damagePlayer clears it on a hit
  resetAwacs();
  const strike = isStrikeWave(wave, groundWar);
  strikeWaveActive = strike;
  if (campaignMode && campaignOpId) {
    const lvl = currentCampaignLevel();
    const plan = levelPlan(lvl);
    const m = composeWave({ campaignPlan: plan, bossPhases: (lvl.boss && lvl.boss.phases) || null, bossWaveNext });
    strikeWaveActive = m.ground;
    bossWaveActive = lastWaveWasBoss = m.boss;
    applyWeather(m.weather); applyTimeOfDay(m.tod);
    if (sortie.startPhase) noDamageWave = sortie.checkpoint.clean;
    startSectorMission(plan, wave);
    if (!m.objectives) {
      const sectorLine = m.boss ? t('banner.finalTarget') : t(lvl.nameKey); const condLine = weatherLabel();
      showBanner(condLine ? sectorLine + '  ·  ' + condLine : sectorLine);
      queueFighterWave(m.fighters);
      for (let i = 0; i < m.aces; i++) pendingSpawns.push(spawnAce);
      for (let i = 0; i < m.bombers; i++) pendingSpawns.push(m.mission === 'intercept' ? spawnInterceptTarget : spawnBomber);
      if (m.boss) {
        campaignBossPhases = m.bossPhases;
        if (rivalEnabled) { run.lastRivalWave = wave; pendingSpawns.push(spawnFinalRival); } else pendingSpawns.push(spawnBoss);
      }
      if (m.ground) queueStrikeSite(wave);
      const aceKey = campaignOpId + ':' + campaignLevelIdx;
      if (m.hostileAce && !run.sectorAceSpawned[aceKey]) { run.sectorAceSpawned[aceKey] = true; pendingSpawns.push(spawnHostileAce); }
    }
    return;
  }
  const m = composeWave({
    wave, strike, difficulty,
    weatherSeed,
    lockWeather: (player && player._weeklyEffects && player._weeklyEffects.lockWeather) || null,
    weeklyAces: (player && player._weeklyAces) || 0,
    weeklyWavePlan: (player && player._weeklyWavePlan) || null,
    countDelta: DIFFS[difficulty].count,
    groundAllowed: groundSpawnsAllowed(wave, groundWar),
    bossWaveNext,
    rivalDue: !strike && rivalDue(wave, run.lastRivalWave, rivalEnabled),
    rng: Math.random,
  });
  bossWaveNext = m.bossWaveNext;
  bossWaveActive = lastWaveWasBoss = m.bossWaveActive;
  applyWeather(m.weather);
  const _wCond = weatherLabel();
  if (m.strike) {
    showBanner(t('banner.strikeWave'));
    queueStrikeSite(wave);
    queueFighterWave(3);
    return;
  }
  queueFighterWave(m.fighters, m.formation);
  if (m.banner === 'boss') showBanner(t('banner.bossIncoming'));
  else if (m.banner === 'wildcard') showBanner(t('banner.wildcardWave'));
  else showBanner(_wCond ? tf('banner.wave', { n: wave }) + '  ·  ' + _wCond : tf('banner.wave', { n: wave }));
  if (m.boss) pendingSpawns.push(spawnBoss);
  for (let i = 0; i < m.aces; i++) pendingSpawns.push(spawnAce);
  if (m.rival) { run.lastRivalWave = wave; pendingSpawns.push(spawnRival); }
  if (m.bomber) pendingSpawns.push(spawnBomber);
  if (m.droneSwarm) { const dn = m.droneSwarm; pendingSpawns.push(() => spawnDroneSwarm(dn)); }
  for (let k = 0; k < m.ground; k++) pendingSpawns.push(spawnGround);
}
function processSpawnQueue(n) {
  // core.js spawnDrainCount owns the pure "how many to build this frame" decision; the FIFO drain +
  // closure invocation stay here (impure — the closures run THREE-bound spawn side effects).
  for (let i = spawnDrainCount(pendingSpawns.length, n); i > 0; i--) pendingSpawns.shift()();
}
function airSpawnPos(rMin, rMax, yJitMin, yJitMax, minAGL, maxY) {
  const ang = rand(0, TWO_PI), r = rand(rMin, rMax);
  const px = player.group.position.x + Math.cos(ang) * r, pz = player.group.position.z + Math.sin(ang) * r;
  const py = clamp(player.group.position.y + rand(yJitMin, yJitMax), terrainH(px, pz) + minAGL, maxY);
  return new THREE.Vector3(px, py, pz);
}
function groundSpawnPos(rMin, rMax) {
  const ang = rand(0, TWO_PI), r = rand(rMin, rMax);
  const px = player.group.position.x + Math.cos(ang) * r, pz = player.group.position.z + Math.sin(ang) * r;
  return new THREE.Vector3(px, terrainH(px, pz), pz);
}
function styleElite(e, bodyHex, emissiveHex, intensity, glowHex, flameHex) {
  if (e.group.userData.body) { e.group.userData.body.color.setHex(bodyHex); e.group.userData.body.emissive = new THREE.Color(emissiveHex); e.group.userData.body.emissiveIntensity = intensity; }
  const eng = e.group.userData.engines || [];
  for (let i = 0; i < eng.length; i++) { eng[i].glow.material.color.setHex(glowHex); eng[i].flame.material.color.setHex(flameHex); }
  e.marker.material.color.setHex(glowHex);
}
function spawnEliteFighter(shapePool) {
  const e = createEnemy('fighter', airSpawnPos(2800, 4400, -300, 600, 450, 4300), { shapePool, useGLTF: true });
  e.elite = true; e.desprintUsed = false; e.sprintTimer = 0;
  return e;
}
function spawnAce() {
  const e = spawnEliteFighter(aceShapePool());
  e.aceName = jetNameForShape(e.shapeKey);
  e.callsign = genCallsign('ACE');
  e.hp = e.maxHp = 170 + wave * 9;
  e.turnRate = 1.5; e.gunRunCd = rand(1.5, 3);
  e.bulletAmmo = 75; e.missileAmmo = 2; e.flareAmmo = 1;
  styleElite(e, 0xffcf3a, 0x4a3300, 0.9, 0xffd24d, 0xffd24d);
  showBanner(t('banner.aceInbound'));
}
function spawnHostileAce() {
  const aceEntry = hostileAceFor(opSector);
  if (!aceEntry) return;
  const e = spawnEliteFighter(aceShapePool());
  e.aceName = jetNameForShape(e.shapeKey);
  e.callsign = aceEntry.callsign;
  e.hostileAce = true;
  e.hp = e.maxHp = Math.round((170 + wave * 9) * aceEntry.hpMul);
  e.turnRate = aceEntry.turnRate;
  e.speed = (e.speed || 280) * aceEntry.speed;
  e.gunRunCd = rand(1.2, 2.5);
  e.bulletAmmo = 90; e.missileAmmo = 3; e.flareAmmo = 2;
  styleElite(e, 0xd44fff, 0x330044, 1.0, 0xcc55ff, 0xcc44ff);
  showBanner(tf('banner.hostileAceInbound', { name: aceEntry.callsign }));
}
function spawnRival() {
  const e = spawnEliteFighter([rival.shape]);
  e.rival = true;
  e.aceName = rival.jetName;
  e.callsign = rival.name;
  e.hp = e.maxHp = rivalHpFor(wave, rival.level);
  e.turnRate = 1.55; e.gunRunCd = rand(1.2, 2.5);
  e.bulletAmmo = 120; e.missileAmmo = 3; e.flareAmmo = 2;
  e.rivalSpCd = 6;
  e.fleeing = false;
  if (rival.traits.indexOf('FLARE_WALL') !== -1) { e.flareAmmo = 4; e.flareWall = true; }
  if (rival.traits.indexOf('SCISSORS') !== -1) { e.turnRate *= 1.25; }
  if (rival.traits.indexOf('HEADHUNTER') !== -1) { e.headhunter = true; }
  if (rival.traits.indexOf('VETERAN') !== -1) { e.hp = e.maxHp = Math.round(e.maxHp * 1.2); e.turnRate *= 1.1; }
  styleElite(e, 0xff5a2a, 0x551100, 1.0, 0xff5a2a, 0xff7a3a);
  showBanner(tf('banner.rivalOnStation', { name: rival.name, lvl: rival.level }));
  return e;
}
function spawnFighter() {
  createEnemy('fighter', airSpawnPos(2600, 4600, -400, 650, 400, 4200));
}
function spawnFighterFormation(n, forceType) {
  const types = Object.keys(FORMATIONS);
  const type = (forceType && FORMATIONS[forceType]) ? forceType : types[randInt(0, types.length - 1)];
  const cfg = FORMATIONS[type];
  const slots = formationSlots(type, n, cfg.spacing);
  const leaderPos = airSpawnPos(2600, 4600, -400, 650, 400, 4200);
  // leader heading bores in toward the player so the whole formation flies in together (locals: createEnemy is
  // called between placements and may touch the global t-scratch, so we must NOT keep heading/right in scratch)
  const heading = new THREE.Vector3().copy(player.group.position).sub(leaderPos); heading.y *= 0.3;
  if (heading.lengthSq() < 1e-6) heading.set(0, 0, -1); else heading.normalize();
  const right = new THREE.Vector3().copy(heading).cross(UPV);
  if (right.lengthSq() < 1e-6) right.set(1, 0, 0); else right.normalize();
  const leader = createEnemy('fighter', leaderPos);
  dirToQuat(heading, leader.logicQuat); leader.group.quaternion.copy(leader.logicQuat);
  for (let i = 1; i < slots.length; i++) {
    const off = slots[i];   // world slot = leaderPos + right*off.x - heading*off.z (off.z = behind the leader)
    const fx = leaderPos.x + right.x * off.x - heading.x * off.z;
    const fz = leaderPos.z + right.z * off.x - heading.z * off.z;
    const fy = clamp(leaderPos.y + right.y * off.x - heading.y * off.z, terrainH(fx, fz) + 400, 4200);
    const fol = createEnemy('fighter', new THREE.Vector3(fx, fy, fz));
    dirToQuat(heading, fol.logicQuat); fol.group.quaternion.copy(fol.logicQuat);
    fol.formation = { type: type, leaderRef: leader, slot: i, offset: off };
  }
  return leader;
}
function queueFighterWave(n, forceType) {
  if (n >= 3) { pendingSpawns.push(() => spawnFighterFormation(n, forceType)); return; }
  for (let i = 0; i < n; i++) pendingSpawns.push(spawnFighter);
}
function spawnBomber() {
  const pos = airSpawnPos(5500, 5500, -150, 500, 700, 4200);
  const e = createEnemy('bomber', pos);
  e.speed = 150; e.turnRate = 0.5;
  e.spawnPos = pos.clone();
  e.escapeDir = new THREE.Vector3().copy(player.group.position).sub(pos); e.escapeDir.y *= 0.2; e.escapeDir.normalize();
  dirToQuat(e.escapeDir, e.logicQuat);
  e.marker.material.color.setHex(0xffb060);
  showBanner(t('banner.bomberDetected'));
  return e;
}
function spawnInterceptTarget() { spawnBomber()._missionTarget = true; }
/* Campaign set pieces (campaign redesign 2026-12). Callsigns come from the level row:
   lvl.squadron = ['sable.rook', …] (i18n keys under 'callsign.'), lvl.turncoat = 'hound'. */
function spawnSquadronAce() {
  const lvl = currentCampaignLevel();
  const names = (lvl && lvl.squadron) || ['sable.lead'];
  const key = names[sortie.squadronNext++ % names.length];
  const e = spawnEliteFighter(aceShapePool());
  e.aceName = jetNameForShape(e.shapeKey);
  e.callsign = t('callsign.' + key); e.squadKey = key;
  e.hp = e.maxHp = 260; e.turnRate = 1.55; e.speed = (e.speed || 280) * 1.08;
  e.gunRunCd = rand(1.2, 2.4); e.bulletAmmo = 110; e.missileAmmo = 3; e.flareAmmo = 3;
  styleElite(e, 0x2a2d33, 0x05060a, 0.9, 0xff3a2a, 0xff5a3a);
  showBanner(tf('banner.hostileAceInbound', { name: e.callsign }));
  return e;
}
function spawnTurncoat() {
  const lvl = currentCampaignLevel();
  const p = player.group.position, fwd = fwdOf(player.group, t1);
  const side = rand(-1, 1) < 0 ? -1 : 1;
  const pos = new THREE.Vector3(p.x - fwd.x * 700 + fwd.z * side * 260, p.y + rand(-60, 120), p.z - fwd.z * 700 - fwd.x * side * 260);
  const e = createEnemy('fighter', pos, { shapePool: ['FA18'], useGLTF: true });
  e.elite = true; e.turncoat = true;
  e.callsign = t('callsign.' + ((lvl && lvl.turncoat) || 'hound')) + ' ' + (2 + enemies.filter(o => o.turncoat).length);
  e.hp = e.maxHp = 210; e.turnRate = 1.45; e.gunRunCd = rand(0.6, 1.4);
  e.bulletAmmo = 120; e.missileAmmo = 2; e.flareAmmo = 2;
  dirToQuat(fwd, e.logicQuat); e.group.quaternion.copy(e.logicQuat);
  styleElite(e, 0x6f7a6a, 0x101408, 0.6, 0xff7a3a, 0xff7a3a);
  showBanner(t('banner.betrayal')); audio.warn();
  return e;
}
// CHASE: one fast, flaring target spawned ahead and running AWAY; the bomber escape rule (12 km from its
// spawn) is the border. Credited as an intercept target.
function spawnCourier() {
  const p = player.group.position, fwd = fwdOf(player.group, t1); const fl = Math.hypot(fwd.x, fwd.z) || 1;
  const fx = fwd.x / fl, fz = fwd.z / fl;
  const x = p.x + fx * 2300 + rand(-500, 500), z = p.z + fz * 2300 + rand(-500, 500);
  const pos = new THREE.Vector3(x, clamp(p.y + rand(0, 400), terrainH(x, z) + 700, 4000), z);
  const e = createEnemy('bomber', pos);
  e.speed = 215; e.turnRate = 0.6; e.spawnPos = pos.clone(); e._missionTarget = true; e.courier = true;
  e.flareAmmo = 5; e.hp = e.maxHp = Math.round(e.maxHp * 1.3);
  e.callsign = t('callsign.courier');
  e.escapeDir = new THREE.Vector3(fx + rand(-0.3, 0.3), 0, fz + rand(-0.3, 0.3)).normalize();
  dirToQuat(e.escapeDir, e.logicQuat); e.group.quaternion.copy(e.logicQuat);
  e.marker.material.color.setHex(0xff6a3a);
  showBanner(t('banner.courier'));
  return e;
}
function spawnFinalRival() {
  const e = spawnRival();
  e.finalCap = true; e.noFlee = true; e.hp = e.maxHp = Math.round(e.maxHp * 1.25);
  if (campaignBossPhases) e._phaseCfg = campaignBossPhases;
}
function spawnCampaignBoss(lvl) {
  const shape = (lvl.boss && lvl.boss.shape) || 'SU57';
  const pp = player.group.position;
  const x = pp.x + rand(-1400, 1400), z = pp.z - 4400;
  const pos = new THREE.Vector3(x, clamp(pp.y + 500, terrainH(x, z) + 600, 4200), z);
  const e = createEnemy('fighter', pos, { shapePool: [shape], useGLTF: true, elite: true });
  e.elite = true; e.campaignBoss = true; e.finalCap = true; e.noFlee = true; e.desprintUsed = true;
  e.callsign = t(lvl.boss.callsignKey); e.aceName = jetNameForShape(shape);
  e.hp = e.maxHp = 1150; e.turnRate = 1.55; e.speed = 260; e.gunRunCd = rand(1.2, 2.2);
  e.bulletAmmo = 500; e.missileAmmo = 18; e.flareAmmo = 6; e.flares = 4;
  e.phase = 1; e._phaseCfg = lvl.boss.phases;
  styleElite(e, 0xc8389a, 0x40002a, 1.1, 0xff50dc, 0xff50dc);
  dirToQuat(t1.copy(pp).sub(pos).normalize(), e.logicQuat); e.group.quaternion.copy(e.logicQuat);
  showBanner(tf('banner.bossArrives', { name: e.callsign }));
  audio.warn();
  return e;
}
function spawnBoss() {
  const px = player.group.position.x + rand(-1200, 1200), pz = player.group.position.z - 4200, py = player.group.position.y + 450;
  const e = createEnemy('boss', new THREE.Vector3(px, py, pz));
  if (campaignBossPhases) e._phaseCfg = campaignBossPhases;
  return e;
}
function spawnGround() {
  createEnemy('ground', groundSpawnPos(1600, 4200));
}
function spawnGroundAt(gkind, x, z) {
  return createEnemy('ground', new THREE.Vector3(x, terrainH(x, z), z), { gkind: gkind });
}
function queueStrikeSite(w, size) {
  let center = groundSpawnPos(2000, 3200);
  { const lp = landPoint(player.group.position.x, player.group.position.z, 2000, 3400); if (lp) center = new THREE.Vector3(lp.x, terrainH(lp.x, lp.z), lp.z); }
  const small = size === 'outpost', big = size === 'fortified';
  const nSam = small ? 1 : (big ? 3 : 2) + Math.min(2, Math.floor(w / 10));
  const nAaa = small ? 1 : (big ? 3 : 2) + Math.min(2, Math.floor(w / 12));
  const nTruck = small ? 2 : 3 + Math.min(3, Math.floor(w / 8));
  const site = (kind, x, z) => { const e = spawnGroundAt(kind, x, z); e.strikeSite = true; return e; };
  pendingSpawns.push(() => site('radar', center.x, center.z));
  if (big) pendingSpawns.push(() => site('radar', center.x + rand(-160, 160), center.z + rand(-160, 160)));
  const ringN = nSam + nAaa;
  for (let i = 0; i < ringN; i++) {
    const kind = i < nSam ? 'sam' : 'aaa';
    const ang = (i / ringN) * TWO_PI + rand(-0.25, 0.25), r = rand(340, 560);
    pendingSpawns.push(() => site(kind, center.x + Math.cos(ang) * r, center.z + Math.sin(ang) * r));
  }
  const cAng = rand(0, TWO_PI);
  const cDir = new THREE.Vector3(Math.cos(cAng), 0, Math.sin(cAng));
  for (let k = 0; k < nTruck; k++) {
    const off = 700 + k * 120;
    pendingSpawns.push(() => {
      const e = site('truck', center.x + cDir.x * off + rand(-45, 45), center.z + cDir.z * off + rand(-45, 45));
      e.truckDir = cDir.clone(); e.convoy = true; e.convoySpeed = 46 + w * 0.6;
    });
  }
}
function spawnDroneSwarm(n, origin) {
  const base = origin ? origin.clone() : airSpawnPos(2200, 3600, -200, 500, 350, 4300);
  for (let i = 0; i < n; i++) {
    const p = base.clone().add(new THREE.Vector3(rand(-220, 220), rand(-130, 130), rand(-220, 220)));
    const e = createEnemy('drone', p);
    e.speed = rand(150, 190);
    e.turnRate = rand(1.55, 2.05);
    e.wob = rand(0, TWO_PI);
    e.droneLife = 16;
    dirToQuat(t1.copy(player.group.position).sub(p).normalize(), e.logicQuat);
    e.group.quaternion.copy(e.logicQuat);
  }
  showBanner(t('banner.droneSwarm'));
  audio.warn(); audio.blip(360, 0.18, 'sawtooth', 0.12, 140);
}

function updateBossSpecials(e, dt, dist) {
  if (e.specialCd == null) { e.specialCd = rand(5, 8); e.attack = null; e.tele = 0; e.teleMax = 1; }
  const u = e.group.userData;

  if (e.attack) {
    e.tele -= dt;
    const f = 1 - clamp(e.tele / e.teleMax, 0, 1);
    if (u.core) u.core.material.emissiveIntensity = 1.2 + f * 4.8 + Math.sin(performance.now() * 0.03) * 0.6;
    if (u.ring) u.ring.scale.setScalar(1 + f * 0.55);
    if (e.tele <= 0) {
      fireBossAttack(e, dist);
      e.attack = null;
      if (u.core) u.core.material.emissiveIntensity = 1.2;
      if (u.ring) u.ring.scale.setScalar(1);
      e.specialCd = (e.phase >= 3 ? rand(2.6, 4.2) : e.phase >= 2 ? rand(3.5, 5.5) : rand(6, 9)) / ((e.phaseState && e.phaseState.fireMul) || 1);
    }
    return;
  }

  if (dist > 3400) { e.specialCd = Math.min(e.specialCd, 1.5); return; }
  e.specialCd -= dt;
  if (e.specialCd <= 0) {
    const roll = Math.random();
    let atk;
    if (dist < 1000 && roll < 0.4) atk = 'pulse';
    else if (roll < 0.7) atk = 'barrage';
    else atk = 'drones';
    e.attack = atk;
    e.teleMax = atk === 'pulse' ? 0.9 : 1.2;
    e.tele = e.teleMax;
    const label = atk === 'pulse' ? t('banner.shockwavePulse')
                : atk === 'barrage' ? t('banner.missileBarrage')
                : t('banner.droneDeploy');
    showBanner(label);
    audio.warn(); audio.blip(300, 0.2, 'sawtooth', 0.13, 90);
  }
}

function fireBossAttack(e, dist) {
  const pp = e.group.position;
  const enr = e.phase >= 2;
  const p3 = e.phase >= 3;
  if (e.attack === 'barrage') {
    const count = (p3 ? 16 : enr ? 12 : 8) + ((e.phaseState && e.phaseState.extraMissiles) || 0);
    const fwd = fwdQ(e.logicQuat, t3);
    const spread = p3 ? 3.1 : enr ? 2.6 : 1.9;
    for (let i = 0; i < count; i++) {
      const a = (count > 1 ? (i / (count - 1) - 0.5) : 0) * spread;
      const dir = t1.copy(fwd).applyAxisAngle(UPV, a);
      dir.y += rand(-0.05, 0.13); dir.normalize();
      spawnMissile(pp, dir, null, true, 0.8);
    }
    audio.missile(); audio.blip(220, 0.3, 'sawtooth', 0.12, 70);
  } else if (e.attack === 'drones') {
    spawnDroneSwarm(p3 ? 6 : enr ? 5 : 3, pp);
  } else if (e.attack === 'pulse') {
    spawnBigRing(pp, 0xff39c8, 150);
    empFlash = 0.5;
    audio.explode(true); audio.blip(120, 0.5, 'sine', 0.16, 40);
    if (player.invuln <= 0 && pp.distanceTo(player.group.position) < 900) {
      damagePlayer(p3 ? 46 : enr ? 38 : 26, pp);
    }
    for (let i = 0; i < wingmen.length; i++) { const w = wingmen[i]; if (w.alive && pp.distanceToSquared(w.group.position) < 810000) damageWingman(w, p3 ? 85 : enr ? 70 : 50); }
  }
}

function spawnBigRing(pos, color, maxK) {
  const ring = new THREE.Mesh(ASSET.bigRingGeo,
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  ring.position.copy(pos); if (camera) ring.lookAt(camera.position); scene.add(ring);
  particles.push({ mesh: ring, vel: null, life: 0.9, max: 0.9, type: 'ring', ringK: maxK || 80 });
}

// F11 mobile perf — draw-distance cull of distant enemy meshes. VISUAL-ONLY: toggles e.group.visible, NEVER
// despawns (markers/locks/AI keep running on hidden foes). High tier forces everything visible (so toggling
// quality high mid-run instantly restores draw). Inactive (non-boss, non-rival) jets hide sooner as a cheap
// far-LOD; bosses/rivals stay drawn (they anchor the fight and are rarely beyond cull range).
function cullDistantEnemies() {
  if (!player || !player.group) return;
  const high = gfxTier !== 'low';
  const px = player.group.position;
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (!e.alive || !e.group) continue;
    if (high) { if (!e.group.visible) e.group.visible = true; continue; }
    if (e.type === 'boss' || e.rival) { if (!e.group.visible) e.group.visible = true; continue; }
    const inactiveJet = e.type !== 'ground';
    const r = inactiveJet ? GFX_CULL_JET : GFX_CULL_FAR;
    const vis = e.group.position.distanceToSquared(px) <= r * r;
    if (e.group.visible !== vis) e.group.visible = vis;
  }
}
function handleWaves(dt) {
  let aliveCombat = false;
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (e.alive && (strikeWaveActive ? e.type !== 'bomber' && e.gkind !== 'truck' : e.type !== 'ground' && e.type !== 'bomber')) { aliveCombat = true; break; }
  }
  if (!betweenWaves) {
    // Don't declare the wave clear until the queue is empty — otherwise the frames between
    // nextWave() and the first fighter being built would look "enemy-free" and re-trigger clear.
    if (!aliveCombat && pendingSpawns.length === 0 && wave > 0 && !(mission && mission.status === 'active')) {
      if (noDamageWave) run.cleanWaves = (run.cleanWaves || 0) + 1;
      betweenWaves = true; waveTimer = 4; if (!campaignMode) showBanner(tf('banner.waveClear', { n: wave }));
      if (campaignMode) {
        campaignWavesLeft--;
        const clvl = currentCampaignLevel();
        if ((clvl && clvl.isBoss) || campaignWavesLeft <= 0) beginCampaignEnd('win');
        return;
      }
      // Tech-screen cadence (balance pass 2026-06): the shop opens on a cadence (skip wave 1, then every 2nd
      // wave + after any boss) so it stops ejecting the player from the dogfight every ~60-90s; RP banks in
      // player.tp between visits. When skipped, the waveTimer above auto-advances to the next wave.
      if (MODE_POLICY[run.mode].opensTechShop || shouldOpenTechScreen(wave, lastWaveWasBoss)) openTechScreen();
    }
  } else if (!choosingUpgrade) {
    waveTimer -= dt;
    if (waveTimer <= 0) { betweenWaves = false; nextWave(); }
  }
  processSpawnQueue(SPAWN_PER_FRAME);
}

function spawnBossRushBoss() {
  const kind = bossRushNext(bossRushIndex);
  if (!kind) return;
  spawnBoss();
  bossRushIndex++;
  showBanner(tf('bossrush.wave', { n: bossRushIndex, total: BOSS_RUSH_TOTAL }));
}
function handleBossRush(dt) {
  processSpawnQueue(SPAWN_PER_FRAME);
  if (bossRushDone(run.boss, BOSS_RUSH_TOTAL)) {
    if (state === 'playing') bossRushComplete();
    return;
  }
  let bossAlive = false;
  for (let i = 0; i < enemies.length; i++) if (enemies[i].alive && enemies[i].type === 'boss') { bossAlive = true; break; }
  if (!bossAlive && pendingSpawns.length === 0) {
    if (bossRushIndex < BOSS_RUSH_TOTAL) {
      betweenWaves = true; waveTimer -= dt;
      if (waveTimer <= 0) { waveTimer = 3; spawnBossRushBoss(); betweenWaves = false; }
    }
  }
}

function tickTutorial() {
  if (!tutorial.active || tutorial.done || !player) return;
  const step = TUTORIAL_STEPS[tutorial.step];
  if (step === 'pitch') {
    if (Math.abs(player.pitchRate || 0) > 0.25) advanceTutorial('pitched');
  } else if (step === 'throttle') {
    if ((player.throttle || 0) > 0.6) advanceTutorial('throttled');
  } else if (step === 'guns') {
    if ((run.shots || 0) > tutorial.prevShots) { tutorial.prevMissiles = run.missiles || 0; advanceTutorial('fired'); }
  } else if (step === 'missile') {
    if (player.lockedTarget && (run.missiles || 0) > tutorial.prevMissiles) advanceTutorial('missile');
  } else if (step === 'roll') {
    if (barrelRollAnim > 0) advanceTutorial('rolled');
  }
}

addEventListener('keydown', e => {
  // Don't steal game keys while typing in a text field (callsign input, etc.)
  const _tag = document.activeElement && document.activeElement.tagName;
  if (_tag === 'INPUT' || _tag === 'TEXTAREA') return;
  keys[e.code] = true;
  if (GAME_CODES.has(e.code) || (e.ctrlKey && e.code === 'KeyS')) e.preventDefault();
  if (choosingUpgrade) {
    if (!e.repeat && (e.code === 'Enter' || e.code === 'Space' || e.code === 'Escape' || e.code === 'KeyR')) { e.preventDefault(); deployFromTech(); }
    return;
  }
  if (onboarding) return;
  if ((e.code === 'KeyH' || e.code === 'Escape') && !e.repeat) { toggleManual(); return; }
  if (state === 'hangar' && !paused && !e.repeat) {
    if (e.code === 'ArrowLeft')  { e.preventDefault(); cycleJet(-1); return; }
    if (e.code === 'ArrowRight') { e.preventDefault(); cycleJet(1);  return; }
    if (e.code === 'Enter')      { e.preventDefault(); startGame(selectedJet); return; }
  }
  if (state !== 'playing' || e.repeat || paused) return;
  // Barrel-roll double-tap: Q or E pressed twice within BARREL_ROLL_THRESHOLD seconds
  if (e.code === 'KeyQ' || e.code === 'KeyE') {
    const now = performance.now() / 1000;
    if (rollDetect(now, barrelRollLastKeyTap, BARREL_ROLL_THRESHOLD) && rollCooldownGate(barrelRollCooldown)) {
      barrelRollRequest = true;
    }
    barrelRollLastKeyTap = now;
  }
  switch (e.code) {
    case 'KeyG': fireMissile(); break;
    case 'KeyX': deployFlares(); break;
    case 'KeyF': cycleLock(); break;
    case 'KeyR': useSpecial(); break;
    case 'KeyB': useSpecial(2); break;
    case 'KeyC': cycleCamera(); break;
    case 'KeyT': wingCommand('focus'); break;
    case 'KeyY': wingCommand('regroup'); break;
    case 'Digit1': awacsAction('strike'); break;
    case 'Digit2': awacsAction('resupply'); break;
    case 'Digit3': awacsAction('jam'); break;
    case 'Digit4': issueWingOrder('ENGAGE'); break;
    case 'Digit5': issueWingOrder('COVER'); break;
    case 'Digit6': issueWingOrder('REGROUP'); break;
  }
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('mousedown', e => { if (e.button === 2) mouseRight = true; });
addEventListener('mouseup', e => { if (e.button === 2) mouseRight = false; });
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

window.addEventListener('touchstart', function firstTouch() {
    initTouchControls();
    if(state === 'playing' && !paused) g('touchControls').classList.add('show');
    window.removeEventListener('touchstart', firstTouch);
});

// One simulation step for live flight, campaign checks and screenshot tooling.
// Combat Trance slows the world. Controls, campaign outro timers and friendly shots use real dt.
function stepFlight(dt) {
  const speed = player?.slow > 0 ? 0.4 : 1;
  const worldDt = dt * speed;
  readFlightInput();
  updateWeather(worldDt);
  if (!campaignEnd?.frozen) updatePlayer(dt);
  tickTutorial();
  for (const enemy of enemies) {
    if (!enemy.alive) continue;
    tickEnemyStatus(enemy, worldDt);
    if (enemy.alive) updateEnemy(enemy, worldDt);
  }
  cullDistantEnemies();
  updateWingmen(worldDt);
  updateBullets(dt, speed);
  updateMissiles(dt, speed);
  updateFlares(worldDt);
  updateDecoys(dt);
  updateLoot(dt);
  updateParticles(worldDt);
  for (let i = enemies.length - 1; i >= 0; i--) if (!enemies[i].alive) enemies.splice(i, 1);
  updateMission(worldDt);
  tickCampaignEnd(dt);
  if (rangeRun) tickRange(dt);
  else {
    if (run.mode === 'bossRush') handleBossRush(dt);
    else handleWaves(dt);
    maybeSpawnCrate(dt);
  }
  return worldDt;
}

let hangarCoverT = 0;
function animate() {
  requestAnimationFrame(animate);
  syncManualBtn();
  const dt = Math.min(clock.getDelta(), 0.05); lastDt = dt;
  // AUDIO: gate the synthesized storm rain bed EVERY frame, BEFORE the paused early-return so the
  // bed ducks to silence while paused / in menus / on weather change (tickWeather reads state+paused
  // +weather.type itself; muted/volume apply upstream via the master gain). See AudioEngine.tickWeather.
  audio.tickWeather();
  // the hangar is an opaque full-viewport panel — once its 0.5s fade-in is done nothing behind it is visible,
  // so skip the world sim + draw (the first frames still draw, which also compiles the scene's shaders at boot)
  const hangarVisible = state === 'hangar' && !g('hangar').classList.contains('hide');
  if (hangarVisible) drawPreview();
  const covered = hangarVisible && currentScreen === 'hangar';
  if (!covered) hangarCoverT = 0; else if (!hangarCoverT) hangarCoverT = performance.now();
  if (covered && performance.now() - hangarCoverT > 600) return;
  if (seaMat) seaMat.uniforms.time.value = clock.elapsedTime;
  updateSunRig();
  if (paused) { renderFrame(); return; }
  updateClouds(dt);

  if (state === 'hangar') {
    if (platform) platform.children[1].rotation.z += dt * 0.6;
  } else if (state === 'playing') {
    const worldDt = stepFlight(dt);
    if (rangeRun && state !== 'playing') { renderFrame(); return; }
    updateCamera(dt);
    updateRibbons(worldDt);
    updatePlayerShadow();
    audio.setEngineJet(player.jet && player.jet.id, player.throttle, clamp(player.speed / player.stats.maxSpeed, 0, 1));
    const hudView = hudViewState();
    drawHUD(hudView); drawRadar(); updateDom(dt, hudView);
    drawWeatherOverlay(h2d, dt);
  } else if (state === 'dead') {
    updateParticles(dt); updateRibbons(dt);
    camera.updateMatrixWorld();
  }
  renderFrame();
}

loadSettings();   // build terrain, shadows and jet models at the saved quality on the first pass
initThree();
cacheEl();
loadBest();
applyButtonStyle();
loadRival();
loadMeta();
buildHangar();
initOnboarding();
initPreviewDrag();
animate();
