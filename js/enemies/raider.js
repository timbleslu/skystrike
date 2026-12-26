/* SKYSTRIKE — enemies/raider.js: a fighter that attacks a friendly convoy, transport, outpost or ship before it turns on the player. */
import { floorH, lerp, raidMode, terrainH } from '../core.js';
import { DIFFS } from '../prefs.js';
import { player, run } from '../state.js';
import { fwdOf, fwdQ, t1, t2, t3, t4, t5 } from '../vec.js';
import { cue, sound } from '../cues.js';
import { t } from '../i18n.js';
import { spawnBullet } from '../combat.js';
import { damageAlly, missionNotes, pickRaidTarget } from '../missions.js';
import { faceAlong, flyFighter, raidPoint } from './common.js';
import { dogfight, fighterKind, fighterSetup } from './fighter.js';
import { createEnemy } from './index.js';

/** @returns {KindSpec} */
export function raiderKind() {
  const raiding = e => !!e.raid && !!e.raidMode && e.raidMode !== 'engage';
  const fighter = fighterKind();
  return {
    ...fighter, raiding, thrust: e => raiding(e) ? 0.85 : fighter.thrust(e),
    label: e => raiding(e) ? '⚠ ' + t('hud.raider') : e.callsign,
    setup(e, { target = null } = {}) {
      fighterSetup(e);
      e.raid = target; e.raidMode = 'inbound';
      if (target) faceAlong(e, t1.copy(target.group.position).sub(e.group.position).normalize());
    },
    spawn() {
      const target = pickRaidTarget(player.group.position);
      const e = createEnemy('raider', raidPoint(target), { target });
      if (!missionNotes.raidCalled) { missionNotes.raidCalled = true; cue.radio('ovl', target && target.kind === 'outpost' ? 'comms.gen.raidersOutpost' : 'comms.gen.raidersConvoy'); }
      return e;
    },
    update(e, dt) { if (!(e.raid && raid(e, dt))) dogfight(e, dt); },
  };
}

const RAID_DMG = { truck: 2.3, transport: 1.45, outpost: 0.85, ship: 0.85 };   // per 0.2s strafe tick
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
  const groundY = tg.air ? tp.y - 30 : floorH(tp.x, tp.z);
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
  // strafe: tracers are visual; damage is deterministic while lined up and in range
  if (r.mode === 'strafe' && dT < 950) {
    const toT = t5.set(dx, groundY + 4 - ep.y, dz).normalize();
    if (nf.dot(toT) > 0.93) {
      e.raidFireCd = (e.raidFireCd || 0) - dt;
      if (e.raidFireCd <= 0) {
        e.raidFireCd = 0.2;
        spawnBullet(true, 4, 1.1, ep, nf, 12, toT, 1150);
        damageAlly(tg, (RAID_DMG[tg.kind] || 2) * DIFFS[run.rules.difficulty].dmg);
        cue.strafed(tp);
        sound.enemyGun(e.group.position);
      }
    }
  }
  return true;
}
