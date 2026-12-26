/* A bot that flies the campaign mission that has just begun, by the rules alone. tests/campaign-flight.test.js runs it in Node,
   scripts/verify-campaign.mjs loads it into the page. */
import { Vector3 } from '../../vendor/three.module.min.js';
import { damageEnemy, killEnemy } from '../../js/combat.js';
import { STEP, stepFlight } from '../../js/fight.js';
import { enemies, mission, player, run, wingmen } from '../../js/state.js';

const KILL_EVERY = 1.2, LIMIT = 900;

/* Flies until isOver(), at most 15 minutes. Returns how long it took and a list for every second of where everything was.
     kill     destroys a hostile every 1.2 s (raiders first) and flies the waypoints
     passive  the same, but never touches a raider */
export function flyMission(mode, isOver) {
  const places = [];
  const place = o => `${o.kind?.id ?? o.shape ?? 'player'} ${o.group.position.toArray().map(v => v.toFixed(3)).join(' ')} ${Math.round(o.hp)}`;
  let steps = 0, nextKill = 3;
  for (; steps * STEP < LIMIT && !isOver(); steps++) {
    player.hp = player.maxHp;
    const goal = mission?.params.waypoints?.find(w => !w.hit), at = player.group.position;
    if (goal) at.add(new Vector3(goal.x, goal.y, goal.z).sub(at).clampLength(0, 1500 * STEP));
    if (mission?.type !== 'stealth' && (nextKill -= STEP) <= 0) {
      nextKill = KILL_EVERY;
      const targets = enemies.filter(e => e.alive && !e.stealthThreat && !(mode === 'passive' && e.raid));
      const target = targets.find(e => e.raid) || targets[0];
      if (target?.kind.boss) damageEnemy(target, target.maxHp * 0.12, undefined, true);
      else if (target) killEnemy(target, true);
    }
    stepFlight();
    if (steps % 60 === 0) places.push([`kills ${run.kills} score ${player.score}`, ...[player, ...wingmen, ...enemies].map(place)]);
  }
  return { seconds: Math.round(steps * STEP), places };
}
