// What belongs on land stands and drives on land, ships lie in the water, wherever the player happens to be.
import assert from 'node:assert/strict';
import { landRoute, levelGround, openSea, SEA_LEVEL_Y, terrainH } from '../js/core.js';
import { placeNear } from '../js/enemies/common.js';
import { startFight, startLevel, stepFlight } from '../js/fight.js';
import { allies } from '../js/missions.js';
import { OPERATIONS } from '../js/opmap.js';
import { enemies, game, mission, pendingSpawns, player } from '../js/state.js';
import { processSpawnQueue, queueEnemy, queueStrikeSite } from '../js/waves.js';

const SURF = SEA_LEVEL_Y + 12;   // the swell reaches this high
const height = o => terrainH(o.group.position.x, o.group.position.z);
/* Somewhere over the map, a different place for every i. */
function flyTo(i) {
  const r = 11000 * Math.sqrt((i % 40) / 40);
  player.group.position.set(Math.cos(i * 2.4) * r, 1500, Math.sin(i * 2.4) * r);
}
const appear = () => { while (pendingSpawns.length) processSpawnQueue(9); };

let trucks = 0;
for (let i = 1; i <= 40; i++) {
  startFight(0, 'endless', i);
  flyTo(i);
  queueStrikeSite(9);
  queueEnemy('sam', 2);
  appear();
  assert.ok(enemies.length > 10);
  const spots = new Set(enemies.map(e => e.group.position.toArray().map(Math.round).join()));
  assert.equal(spots.size, enemies.length, 'no two units in one spot');
  for (let step = 0; step <= 60 * 40; step++) {   // 40 s
    if (step % 60 === 0) for (const e of enemies) assert.ok(height(e) > SURF, `${e.kind.id} in the water after ${step / 60} s, seed ${i}`);
    for (const e of enemies) if (e.alive && e.kind.id === 'truck') { e.kind.update(e, 1 / 60); trucks++; }
  }
}
assert.ok(trucks > 1e5);

/* Begins the mission's beat of this type somewhere over the map. */
function beat(op, id, type, i) {
  const index = OPERATIONS.find(o => o.id === op).levels.findIndex(level => level.id === id);
  const phase = OPERATIONS.find(o => o.id === op).levels[index].objectives.findIndex(b => b.type === type);
  startFight(0, 'campaign', i);
  startLevel(op, index, { phase, elapsed: 0, noSupport: false, squadronNext: 0, counters: {}, clean: true });
  flyTo(i);
  while (game.wave === 0) stepFlight();
  appear();
}
for (let i = 1; i <= 25; i++) {
  beat('sarai', 'beachhead', 'ESCORT', i);
  const convoy = allies.filter(a => a.kind === 'truck'), road = convoy[0].route, [from, to] = [road[0], road.at(-1)];
  assert.equal(convoy.length, 3);
  for (const p of road) assert.ok(terrainH(p.x, p.z) > SURF, 'the road is dry, seed ' + i);
  assert.ok(Math.hypot(to.x - from.x, to.z - from.z) > 1500, 'the road leads somewhere, seed ' + i);
  assert.deepEqual([mission.params.dest.x, mission.params.dest.z], [to.x, to.z], 'the marker is at its end');
  const gaps = convoy.slice(1).map((truck, k) => truck.group.position.distanceTo(convoy[k].group.position));
  assert.ok(gaps.every(gap => gap > 40 && gap < 110), 'one truck behind the other: ' + gaps);

  beat('sarai', 'beachhead', 'DEFEND', i);
  const base = allies.find(a => a.kind === 'outpost').group.position;
  assert.ok(levelGround(base.x, base.z, 8), 'the outpost stands on level land, seed ' + i);
  beat('sarai', 'paperWall', 'DEFEND', i);
  assert.ok(height(allies.find(a => a.kind === 'ship')) < SEA_LEVEL_Y - 50, 'the ship lies in deep water, seed ' + i);

  // Radar and launchers leave the straight way to the extraction point free, however far they had to move.
  beat('kessel', 'blackPipe', 'STEALTH', i);
  const [exit] = mission.params.waypoints, at = player.group.position, way = Math.hypot(exit.x - at.x, exit.z - at.z);
  const sensors = enemies.filter(e => e.stealthThreat && e.kind.ground);
  assert.ok(sensors.length >= 2);
  for (const e of sensors) {
    const p = e.group.position, off = Math.abs((p.x - exit.x) * (exit.z - at.z) - (p.z - exit.z) * (exit.x - at.x)) / way;
    assert.ok(height(e) > SURF && off > e.detectR + 700, `sensor ${Math.round(off)} m beside the way, its reach is ${Math.round(e.detectR)} m, seed ${i}`);
  }
}

// Far out at sea the search goes on until it reaches land; from a mountain top it finds the sea.
const land = placeNear(12000, 12000, 0, 500), sea = placeNear(0, 0, 0, 500, openSea);
assert.ok(levelGround(land.x, land.z, 14) && openSea(sea.x, sea.z));
assert.equal(landRoute(land.x, land.z, 1, 1000, () => 0.5).length, 11);
console.log('ok - bases, launchers, convoys and roads on land, ships in the water');
