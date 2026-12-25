/* SKYSTRIKE — enemies/raider.js: a fighter that attacks a friendly convoy, transport, outpost or ship before it turns on the player. */
import { lerp, raidMode } from '../core.js';
import { vary } from '../random.js';
import { DIFFS } from '../prefs.js';
import { player, run } from '../state.js';
import { fwdOf, fwdQ, t1, t2, t3, t4, t5 } from '../vec.js';
import { t } from '../i18n.js';
import { audio } from '../audio.js';
import { SEA_LEVEL_Y, terrainH } from '../engine.js';
import { spawnSmoke } from '../effects.js';
import { animEngines } from '../models.js';
import { spawnBullet } from '../combat.js';
import { damageAlly, missionNotes, pickRaidTarget } from '../missions.js';
import { radioKey } from '../ui-hud.js';
import { faceAlong, flyFighter, leaveTrail, raidPoint, tickHitFlash, updateMarker } from './common.js';
import { dogfight, fighterKind, fighterSetup } from './fighter.js';
import { createEnemy } from './index.js';

/** @returns {KindSpec} */
export function raiderKind() {
  const raiding = e => !!e.raid && !!e.raidMode && e.raidMode !== 'engage';
  return {
    ...fighterKind(), raiding,
    label: e => raiding(e) ? '⚠ ' + t('hud.raider') : e.callsign,
    setup(e, { target = null } = {}) {
      fighterSetup(e);
      e.raid = target; e.raidMode = 'inbound';
      if (target) faceAlong(e, t1.copy(target.group.position).sub(e.group.position).normalize());
    },
    spawn() {
      const target = pickRaidTarget(player.group.position);
      const e = createEnemy('raider', raidPoint(target), { target });
      if (!missionNotes._raidCall) { missionNotes._raidCall = true; radioKey('ovl', target && target.kind === 'outpost' ? 'comms.gen.raidersOutpost' : 'comms.gen.raidersConvoy'); }
      return e;
    },
    update(e, dt) { if (!(e.raid && raid(e, dt))) dogfight(e, dt); },
  };
}

const RAID_DMG = { truck: 2.3, transport: 1.45, outpost: 0.75, ship: 0.85 };   // per 0.2s strafe tick
/* Flies inbound → strafe → extend runs on e.raid; the pure raidMode drops it to 'engage' when the player
   threatens it. Returns false when it should dogfight instead. */
/** @param {Enemy} e */
function raid(e, dt) {
  let tg = e.raid;
  if (!tg || !tg.alive || tg.delivered) tg = e.raid = pickRaidTarget(e.group.position);
  if (!tg) { e.raid = null; e.raidMode = null; return false; }
  const tp = tg.group.position, ep = e.group.position;
  const dx = tp.x - ep.x, dz = tp.z - ep.z, dT = Math.hypot(dx, dz);
  const dP = ep.distanceTo(player.group.position);
  const hitAgo = e.lastHitT == null ? 99 : run.time - e.lastHitT;
  const pf = fwdOf(player.group, t4);   // player's nose on this raider? (~22° cone)
  const threatened = dP > 1 && ((ep.x - player.group.position.x) * pf.x + (ep.y - player.group.position.y) * pf.y + (ep.z - player.group.position.z) * pf.z) / dP > 0.93;
  const r = raidMode(e.raidMode || 'inbound', { dTarget: dT, dPlayer: dP, hitAgo: hitAgo, threatened: threatened, extendT: e.raidExtendT, dt: dt });
  e.raidMode = r.mode; e.raidExtendT = r.extendT;
  if (r.mode === 'engage') return false;
  e.aimingPlayer = false;
  const groundY = tg.air ? tp.y - 30 : Math.max(terrainH(tp.x, tp.z), SEA_LEVEL_Y);
  const desired = t2;
  if (r.mode === 'extend') {                       // pull off + climb
    desired.set(-dx / (dT || 1), 0.45, -dz / (dT || 1));
    e.speed = lerp(e.speed, 250, dt);
  } else if (r.mode === 'strafe') {                // shallow dive at the target
    desired.set(dx, (groundY + 30) - ep.y, dz).normalize();
    e.speed = lerp(e.speed, 235, dt);
  } else {                                          // inbound: toward a point above the target
    desired.set(dx, (groundY + 380) - ep.y, dz).normalize();
    e.speed = lerp(e.speed, 245, dt);
  }
  const agl = ep.y - terrainH(ep.x, ep.z);
  if (agl < 160) desired.y = Math.max(desired.y, 0.5);
  desired.normalize();
  const nf = flyFighter(e, desired, fwdQ(e.logicQuat, t3), 1.15, dt);
  animEngines(e.group, 0.85);
  leaveTrail(e, dt);
  // strafe: tracers are visual; damage is deterministic while lined up and in range
  if (r.mode === 'strafe' && dT < 950) {
    const toT = t5.set(dx, groundY + 4 - ep.y, dz).normalize();
    if (nf.dot(toT) > 0.93) {
      e.raidFireCd = (e.raidFireCd || 0) - dt;
      if (e.raidFireCd <= 0) {
        e.raidFireCd = 0.2;
        spawnBullet(true, 4, 1.1, ep, nf, 12, toT, 1150);
        damageAlly(tg, (RAID_DMG[tg.kind] || 2) * DIFFS[run.rules.difficulty].dmg);
        if (vary() < 0.35) spawnSmoke(t1.set(tp.x + vary(-14, 14), tp.y + 4, tp.z + vary(-14, 14)), 0x3a3a3a, 0.8);
        audio.enemyGun(e.group.position);
      }
    }
  }
  updateMarker(e);
  tickHitFlash(e, dt, 0.14);
  return true;
}
