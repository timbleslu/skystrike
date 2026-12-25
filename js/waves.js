/* SKYSTRIKE — waves.js: what attacks and when: Endless and campaign waves, Boss Rush, and every spawner. */
import * as THREE from '../vendor/three.module.min.js';
import {
  BOSS_RUSH_TOTAL, bossRushDone, bossRushNext, clamp, composeWave, FORMATIONS, formationSlots, groundSpawnsAllowed, isStrikeWave, rand, randInt,
  shouldOpenTechScreen, TWO_PI
} from './core.js';
import { aceShapePool, jetNameForShape } from './roster.js';
import { DIFFS, settings } from './prefs.js';
import { enemies, game, mission, pendingSpawns, player, run, sortie, wingmen } from './state.js';
import { dirToQuat, fwdOf, fwdQ, t1, t3, UPV } from './vec.js';
import { t, tf } from './i18n.js';
import { audio } from './audio.js';
import { applyTimeOfDay, applyWeather, ASSET, camera, particles, scene, terrainH } from './engine.js';
import { createEnemy, genCallsign } from './entities.js';
import { hostileAceFor, rival, rivalDue, rivalHpFor } from './rival.js';
import { levelPlan } from './opmap.js';
import { landPoint, startSectorMission } from './missions.js';
import { damagePlayer, resetAwacs, spawnMissile } from './combat.js';
import { showBanner, weatherLabel } from './ui-hud.js';
import { openTechScreen } from './ui-tech.js';
import { bossRushComplete } from './ui-flow.js';
import { beginCampaignEnd, opById } from './ui-campaign.js';
import { damageWingman } from './wingmen.js';

const SPAWN_PER_FRAME = 2;

export function currentCampaignLevel() {
  if (!game.campaignOpId) return null;
  const op = opById(game.campaignOpId);
  return op ? (op.levels[game.campaignLevelIdx] || null) : null;
}
export function nextWave() {
  game.wave++;
  game.noDamageWave = true;   // arm the per-wave no-damage star tracker; damagePlayer clears it on a hit
  resetAwacs();
  const strike = isStrikeWave(game.wave, settings.groundWar);
  game.strikeWaveActive = strike;
  if (game.campaignMode && game.campaignOpId) {
    const lvl = currentCampaignLevel();
    const plan = levelPlan(lvl);
    const m = composeWave({ campaignPlan: plan, bossPhases: (lvl.boss && lvl.boss.phases) || null, bossWaveNext: game.bossWaveNext });
    game.strikeWaveActive = !!m.ground;
    game.lastWaveWasBoss = m.boss;
    applyWeather(m.weather); applyTimeOfDay(m.tod);
    if (sortie.startPhase) game.noDamageWave = sortie.checkpoint.clean;
    startSectorMission(plan, game.wave);
    if (!m.objectives) {
      const sectorLine = m.boss ? t('banner.finalTarget') : t(lvl.nameKey); const condLine = weatherLabel();
      showBanner(condLine ? sectorLine + '  ·  ' + condLine : sectorLine);
      queueFighterWave(m.fighters);
      for (let i = 0; i < m.aces; i++) pendingSpawns.push(spawnAce);
      for (let i = 0; i < m.bombers; i++) pendingSpawns.push(m.mission === 'intercept' ? spawnInterceptTarget : spawnBomber);
      if (m.boss) {
        game.campaignBossPhases = m.bossPhases;
        if (settings.rivalEnabled) { run.lastRivalWave = game.wave; pendingSpawns.push(spawnFinalRival); } else pendingSpawns.push(spawnBoss);
      }
      if (m.ground) queueStrikeSite(game.wave);
      const aceKey = game.campaignOpId + ':' + game.campaignLevelIdx;
      if (m.hostileAce && !run.sectorAceSpawned[aceKey]) { run.sectorAceSpawned[aceKey] = true; pendingSpawns.push(spawnHostileAce); }
    }
    return;
  }
  const m = composeWave({
    wave: game.wave, strike, difficulty: settings.difficulty,
    weatherSeed: run.seed,
    lockWeather: (player && player._weeklyEffects && player._weeklyEffects.lockWeather) || null,
    weeklyAces: (player && player._weeklyAces) || 0,
    weeklyWavePlan: (player && player._weeklyWavePlan) || null,
    countDelta: DIFFS[settings.difficulty].count,
    groundAllowed: groundSpawnsAllowed(game.wave, settings.groundWar),
    bossWaveNext: game.bossWaveNext,
    rivalDue: !strike && rivalDue(game.wave, run.lastRivalWave, settings.rivalEnabled),
    rng: Math.random,
  });
  game.bossWaveNext = m.bossWaveNext;
  game.lastWaveWasBoss = m.bossWaveActive;
  applyWeather(m.weather);
  const _wCond = weatherLabel();
  if (m.strike) {
    showBanner(t('banner.strikeWave'));
    queueStrikeSite(game.wave);
    queueFighterWave(3);
    return;
  }
  queueFighterWave(m.fighters, m.formation);
  if (m.banner === 'boss') showBanner(t('banner.bossIncoming'));
  else if (m.banner === 'wildcard') showBanner(t('banner.wildcardWave'));
  else showBanner(_wCond ? tf('banner.wave', { n: game.wave }) + '  ·  ' + _wCond : tf('banner.wave', { n: game.wave }));
  if (m.boss) pendingSpawns.push(spawnBoss);
  for (let i = 0; i < m.aces; i++) pendingSpawns.push(spawnAce);
  if (m.rival) { run.lastRivalWave = game.wave; pendingSpawns.push(spawnRival); }
  if (m.bomber) pendingSpawns.push(spawnBomber);
  if (m.droneSwarm) { const dn = m.droneSwarm; pendingSpawns.push(() => spawnDroneSwarm(dn)); }
  for (let k = 0; k < +m.ground; k++) pendingSpawns.push(spawnGround);
}
export function processSpawnQueue(n) {
  while (n-- > 0 && pendingSpawns.length) pendingSpawns.shift()();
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
/** @param {Enemy} e */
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
export function spawnAce() {
  const e = spawnEliteFighter(aceShapePool());
  e.aceName = jetNameForShape(e.shapeKey);
  e.callsign = genCallsign('ACE');
  e.hp = e.maxHp = 170 + game.wave * 9;
  e.turnRate = 1.5; e.gunRunCd = rand(1.5, 3);
  e.bulletAmmo = 75; e.missileAmmo = 2; e.flareAmmo = 1;
  styleElite(e, 0xffcf3a, 0x4a3300, 0.9, 0xffd24d, 0xffd24d);
  showBanner(t('banner.aceInbound'));
}
export function spawnHostileAce() {
  const aceEntry = hostileAceFor(currentCampaignLevel()?.type);
  if (!aceEntry) return;
  const e = spawnEliteFighter(aceShapePool());
  e.aceName = jetNameForShape(e.shapeKey);
  e.callsign = aceEntry.callsign;
  e.hostileAce = true;
  e.hp = e.maxHp = Math.round((170 + game.wave * 9) * aceEntry.hpMul);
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
  e.hp = e.maxHp = rivalHpFor(game.wave, rival.level);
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
export function spawnFighter() {
  createEnemy('fighter', airSpawnPos(2600, 4600, -400, 650, 400, 4200));
}
export function spawnFighterFormation(n, forceType) {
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
export function queueFighterWave(n, forceType) {
  if (n >= 3) { pendingSpawns.push(() => spawnFighterFormation(n, forceType)); return; }
  for (let i = 0; i < n; i++) pendingSpawns.push(spawnFighter);
}
export function spawnBomber() {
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
export function spawnInterceptTarget() { spawnBomber()._missionTarget = true; }
/* Campaign set pieces (campaign redesign 2026-12). Callsigns come from the level row:
   lvl.squadron = ['sable.rook', …] (i18n keys under 'callsign.'), lvl.turncoat = 'hound'. */
export function spawnSquadronAce() {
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
export function spawnTurncoat() {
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
export function spawnCourier() {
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
  if (game.campaignBossPhases) e._phaseCfg = game.campaignBossPhases;
}
/** @param {Level} lvl */
export function spawnCampaignBoss(lvl) {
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
export function spawnBoss() {
  const px = player.group.position.x + rand(-1200, 1200), pz = player.group.position.z - 4200, py = player.group.position.y + 450;
  const e = createEnemy('boss', new THREE.Vector3(px, py, pz));
  if (game.campaignBossPhases) e._phaseCfg = game.campaignBossPhases;
  return e;
}
function spawnGround() {
  createEnemy('ground', groundSpawnPos(1600, 4200));
}
export function spawnGroundAt(gkind, x, z) {
  return createEnemy('ground', new THREE.Vector3(x, terrainH(x, z), z), { gkind: gkind });
}
export function queueStrikeSite(w, size) {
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
export function spawnDroneSwarm(n, origin) {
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

/** @param {Enemy} e */
export function updateBossSpecials(e, dt, dist) {
  if (e.specialCd == null) { e.specialCd = rand(5, 8); e.attack = null; e.tele = 0; e.teleMax = 1; }
  const u = e.group.userData;

  if (e.attack) {
    e.tele -= dt;
    const f = 1 - clamp(e.tele / e.teleMax, 0, 1);
    if (u.core) u.core.material.emissiveIntensity = 1.2 + f * 4.8 + Math.sin(run.time * 30) * 0.6;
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

/** @param {Enemy} e */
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
    audio.missile(false, pp); audio.blip(220, 0.3, 'sawtooth', 0.12, 70);
  } else if (e.attack === 'drones') {
    spawnDroneSwarm(p3 ? 6 : enr ? 5 : 3, pp);
  } else if (e.attack === 'pulse') {
    spawnBigRing(pp, 0xff39c8, 150);
    game.empFlash = 0.5;
    audio.explode(true, pp); audio.blip(120, 0.5, 'sine', 0.16, 40);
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

export function handleWaves(dt) {
  let aliveCombat = false;
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (e.alive && (game.strikeWaveActive ? e.type !== 'bomber' && e.gkind !== 'truck' : e.type !== 'ground' && e.type !== 'bomber')) { aliveCombat = true; break; }
  }
  if (!game.betweenWaves) {
    // Don't declare the wave clear until the queue is empty — otherwise the frames between
    // nextWave() and the first fighter being built would look "enemy-free" and re-trigger clear.
    if (!aliveCombat && pendingSpawns.length === 0 && game.wave > 0 && !(mission && mission.status === 'active')) {
      if (game.noDamageWave) run.cleanWaves = (run.cleanWaves || 0) + 1;
      game.betweenWaves = true; game.waveTimer = 4; if (!game.campaignMode) showBanner(tf('banner.waveClear', { n: game.wave }));
      if (game.campaignMode) {
        game.campaignWavesLeft--;
        const clvl = currentCampaignLevel();
        if ((clvl && clvl.isBoss) || game.campaignWavesLeft <= 0) beginCampaignEnd('win');
        return;
      }
      // Tech-screen cadence (balance pass 2026-06): the shop opens on a cadence (skip wave 1, then every 2nd
      // wave + after any boss) so it stops ejecting the player from the dogfight every ~60-90s; RP banks in
      // player.tp between visits. When skipped, the waveTimer above auto-advances to the next wave.
      if (shouldOpenTechScreen(game.wave, game.lastWaveWasBoss)) openTechScreen();
    }
  } else if (!game.choosingUpgrade) {
    game.waveTimer -= dt;
    if (game.waveTimer <= 0) { game.betweenWaves = false; nextWave(); }
  }
  processSpawnQueue(SPAWN_PER_FRAME);
}

export function spawnBossRushBoss() {
  const kind = bossRushNext(game.bossRushIndex);
  if (!kind) return;
  spawnBoss();
  game.bossRushIndex++;
  showBanner(tf('bossrush.wave', { n: game.bossRushIndex, total: BOSS_RUSH_TOTAL }));
}
export function handleBossRush(dt) {
  processSpawnQueue(SPAWN_PER_FRAME);
  if (bossRushDone(run.boss, BOSS_RUSH_TOTAL)) {
    if (game.state === 'playing') bossRushComplete();
    return;
  }
  let bossAlive = false;
  for (let i = 0; i < enemies.length; i++) if (enemies[i].alive && enemies[i].type === 'boss') { bossAlive = true; break; }
  if (!bossAlive && pendingSpawns.length === 0) {
    if (game.bossRushIndex < BOSS_RUSH_TOTAL) {
      game.betweenWaves = true; game.waveTimer -= dt;
      if (game.waveTimer <= 0) { game.waveTimer = 3; spawnBossRushBoss(); game.betweenWaves = false; }
    }
  }
}
