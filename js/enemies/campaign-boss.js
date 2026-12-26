/* SKYSTRIKE — enemies/campaign-boss.js: the named ace at the end of an operation. Its phases are data on the level (opmap.js). */
import * as THREE from '../../vendor/three.module.min.js';
import { clamp, lerp, terrainH } from '../core.js';
import { rand } from '../random.js';
import { jetNameForShape } from '../roster.js';
import { missiles, player } from '../state.js';
import { t1, tA, tLead } from '../vec.js';
import { cue, sound } from '../cues.js';
import { t } from '../i18n.js';
import { interceptPoint } from '../combat.js';
import { aceKind } from './aces.js';
import { advancePhase, applyPhase } from './boss.js';
import { enemyFlares, faceAlong, livery, spawnEnemyFlares } from './common.js';
import { dogfightNumbers, temper } from './fighter.js';
import { createEnemy } from './index.js';

/* Its options are a level's `boss` row: { shape, callsignKey, introKey, phases }. */
/** @returns {KindSpec} */
export function campaignBossKind() {
  return {
    ...aceKind(), ...livery(0xc8389a, 0x40002a, 1.1, 0xff50dc),
    boss: true, major: true,
    draw(e, { userData: { body } }) { if (body) body.emissiveIntensity = [1.1, 1.8, 2.4][e.phase - 1]; },
    hp: () => 1500, speed: 260, turnRate: 1.55, missileCd: [1, 2], gunRunCd: [1.2, 2.2], bulletAmmo: 500, missileAmmo: 40, flareAmmo: 6, flares: 4,
    dogfight: dogfightNumbers({
      near: 450, wary: 400, missileRange: [1000, 4200], missileEvery: [2.5, 4.5],
      salvo: e => (e.phase >= 2 ? 2 : 1) + Math.ceil((e.phaseState?.extraMissiles || 0) / 2),
    }),
    counts: ['boss'],
    color: 'boss', blip: 5, hudSize: 1.7, label: e => '◆ ' + e.callsign + ' · ' + t('hud.phase') + ' ' + e.phase + '/3',
    setup(e, row) {
      temper(e, true);
      e.aceName = jetNameForShape(e.shapeKey);
      e.callsign = row ? t(row.callsignKey) : e.aceName;
      e.desprintUsed = true;
      e.phase = 1; e._phaseCfg = row?.phases;
      if (row?.hp) e.hp = e.maxHp = row.hp;
    },
    spawn(row) {
      const pp = player.group.position;
      const x = pp.x + rand(-1400, 1400), z = pp.z - 4400;
      const pos = new THREE.Vector3(x, clamp(pp.y + 500, terrainH(x, z) + 600, 4200), z);
      const e = createEnemy('campaignBoss', pos, row);
      faceAlong(e, t1.copy(pp).sub(pos).normalize());
      cue.banner('banner.bossArrives', { name: e.callsign });
      sound.warn();
      cue.radio('boss', row.introKey);
      return e;
    },
    steer: followPattern,
    damaged(e) { const was = e.phase; advancePhase(e); if (e.phase > was) chaffWall(e); },
    killed(e) { cue.banner('banner.aceDown', { name: e.callsign }); cue.flash(0.5); },
  };
}

/* A new phase opens behind a wall of chaff: the missiles in the air lose the boss, so that one salvo cannot skip a phase. */
/** @param {Enemy} e */
function chaffWall(e) {
  spawnEnemyFlares(e, 6, 120);
  for (const m of missiles) if (m.target === e) m.target = null;
  if (e.phaseState.flags.includes('chaff')) e.flareAmmo = 12;
}

/* The phase's pattern and flags bend the heading the dogfight has chosen. Uses only the scratch vector tA, which
   the dogfight no longer reads after this call. */
/** @param {Enemy} e */
function followPattern(e, dt, desired, toP, dist, lockedByPlayer) {
  if (!e.phaseState) applyPhase(e, 1);   // enterPhase only runs from the second phase on
  // Breaks away for 4 s at most. With you still behind, the boss turns back into you for 6 s, then tries again.
  e._awayT = e.state === 'extend' ? ((e._awayT || 0) + dt) % 10 : 0;
  if (e._awayT > 4) { e.state = 'engage'; desired.copy(toP); }
  const pattern = e.state === 'engage' ? e.phaseState.pattern : null;   // dodging and breaking away like any other jet
  if (pattern === 'standoff' && e.missileAmmo > 0) {
    // Runs from you and turns in only to launch, but fights once caught.
    if (dist > 2400 || dist > 1400 && e.missileCd <= 0) desired.copy(toP);
    else if (dist > 1400) { desired.copy(toP).negate(); desired.y += 0.05; desired.normalize(); e.speed = lerp(e.speed, 260, dt); }
  } else if (pattern === 'headOn') {
    const lead = interceptPoint(e.group.position, player.group.position, player.vel, 1400, tLead);
    desired.lerp(lead ? tA.copy(lead).sub(e.group.position).normalize() : toP, 0.85).normalize();
    e.speed = lerp(e.speed, 300, dt);
  } else if (pattern === 'dive') {
    // Climbs until well above you, or for 5 s, then comes down on you for 5 s.
    e._legT = (e._legT || 0) - dt;
    if (e._legT <= 0 || !e._diving && e.group.position.y > player.group.position.y + 800) {
      e._diving = e._diving === false;
      e._legT = 5;
    }
    if (e._diving) desired.copy(toP);
    else { desired.y = Math.max(desired.y, 0.6); desired.normalize(); }
    e.speed = lerp(e.speed, e._diving ? 320 : 230, dt);
  }
  const flags = e.phaseState.flags;
  if (flags.includes('chaff')) {
    e._chaffCd = (e._chaffCd || 0) - dt;
    if (e._chaffCd <= 0 && e.flareAmmo > 0) { enemyFlares(e); e._chaffCd = 1.8; }
  }
  // mirror: on lock, cycle 3 canned reactions, each also flipping into a _jinkT break
  if (flags.includes('mirror')) {
    e._mirrorCd = (e._mirrorCd || 0) - dt;
    if (lockedByPlayer && e._mirrorCd <= 0) {
      e._mirrorCd = 2.4;
      e._mirrorMove = ((e._mirrorMove || 0) + 1) % 3;   // 0=break left/right, 1=hard break + dump chaff, 2=extend
      e.orbitSign = -e.orbitSign;
      e._jinkT = 0.5;
      if (e._mirrorMove === 1 && e.flareAmmo > 0) enemyFlares(e);
      else if (e._mirrorMove === 2) { desired.copy(e.group.position).sub(player.group.position).normalize(); desired.y += 0.04; desired.normalize(); }
    }
  }
}
