/* An average pilot who flies by the controls alone, as a player does: sees everything 0.4 s late, aims with a wandering hand, loses
   sight of what is behind, overlooks some missiles. What this one can win, most people can. */
import { Vector3 } from '../../vendor/three.module.min.js';
import { cycleLock, deployFlares, fireMissile, interceptPoint } from '../../js/combat.js';
import { clamp, terrainH } from '../../js/core.js';
import { makeRng } from '../../js/random.js';
import { enemies, game, loots, missiles, pilot, player } from '../../js/state.js';
import { fwdOf } from '../../js/vec.js';

const LATE = 0.4, WOBBLE = 0.07, SEARCH = 1.2, NOTICES = 0.7, DODGES = 0.25, MISSILE_EVERY = 2.2, FLARE_EVERY = 3.2;
const wrap = angle => Math.atan2(Math.sin(angle), Math.cos(angle));

/* Returns the hands: call them before every step of the fight. */
export function averagePilot(seed) {
  const chance = makeRng(seed * 7919 + 13), sway = chance() * 6, bob = chance() * 6;
  const plans = new WeakMap();          // each enemy missile: is it noticed, is it dodged
  const seen = [];                      // where the pilot wanted to go in the last 0.4 s
  const nose = new Vector3(), way = new Vector3(), lead = new Vector3();
  let time = 0, lost = 0, flareIn = 0, missileIn = 0;
  Object.assign(pilot, { pitch: 0, roll: 0, yaw: 0, pointing: true, fire: false, barrelRoll: false });

  return dt => {
    const at = player.group.position, distance = thing => (thing.group || thing.mesh).position.distanceTo(at);
    const nearest = things => things.reduce((a, b) => a && distance(a) <= distance(b) ? a : b, null);
    time += dt; flareIn -= dt; missileIn -= dt;
    fwdOf(player.group, nose);

    // Where to: a crate when something runs short, else the enemy, else back to the middle of the map.
    const foe = nearest(enemies.filter(e => e.alive && !e.kind.ground));
    const short = player.hp < player.maxHp * 0.6 || player.missiles < 6 || player.bullets < 150;
    const crate = short && nearest(loots.filter(l => distance(l) < 2600));
    let goal = new Vector3(0, terrainH(0, 0) + 1400, 0);
    if (crate) goal = crate.mesh.position;
    else if (foe) {
      const aim = distance(foe) < 2000 && interceptPoint(at, foe.group.position, way.copy(foe.vel).addScaledVector(player.vel, -0.9), 1400, lead);
      goal = aim || foe.group.position;
      lost = way.copy(foe.group.position).sub(at).dot(nose) < 0 ? lost + dt : 0;
      if (lost > 0 && lost < SEARCH) goal = way.copy(at).addScaledVector(nose, 2000);
    }
    seen.push({ time, goal: goal.clone(), shoot: !crate && !!foe });
    while (seen[1]?.time <= time - LATE) seen.shift();

    // The stick and the throttle.
    const { goal: target, shoot } = seen[0], range = way.copy(target).sub(at).length();
    way.divideScalar(Math.max(range, 1));
    const right = wrap(Math.atan2(way.x, -way.z) + WOBBLE * Math.sin(time * 1.3 + sway) - Math.atan2(nose.x, -nose.z));
    let up = Math.asin(clamp(way.y, -1, 1)) + WOBBLE * Math.sin(time * 1.7 + bob) - Math.asin(clamp(nose.y, -1, 1));
    if (at.y - terrainH(at.x, at.z) < 260 || player.gpws) up = Math.max(up, 0.5);
    pilot.stick.roll = clamp(right * 3, -1, 1);
    pilot.stick.pitch = clamp(-up * 3, -1, 1);
    pilot.accelerate = player.throttle < 0.95 && (range > 900 || Math.abs(right) < 0.5);
    pilot.brake = !pilot.accelerate && range < 700 && player.throttle > 0.55;

    // Guns and missiles.
    pilot.fire = shoot && nose.angleTo(way) < 0.09 && range < 1500 && !player.gunLocked && player.gunHeat < 0.92;
    if (foe && !player.lockTarget?.alive && way.copy(foe.group.position).sub(at).normalize().dot(nose) > 0.6) cycleLock();
    if (shoot && missileIn <= 0 && player.lockedTarget?.alive && player.lockProgress >= 1 && player.missiles > 0 && player.missileCd <= 0) {
      fireMissile();
      missileIn = MISSILE_EVERY;
    }

    // Flares and a barrel roll against missiles.
    const threat = nearest(missiles.filter(m => m.enemy));
    if (!threat) return;
    if (!plans.has(threat)) plans.set(threat, { noticed: chance() < NOTICES, dodged: chance() < DODGES });
    const plan = plans.get(threat);
    if (plan.noticed && !threat.decoyed && distance(threat) < 900 && flareIn <= 0 && player.flares > 0) { deployFlares(); flareIn = FLARE_EVERY; }
    if (plan.dodged && distance(threat) < 260 && game.barrelRollCooldown <= 0) pilot.barrelRoll = true;
  };
}
