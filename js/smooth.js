/* SKYSTRIKE — smooth.js: the fight moves in steps of 1/60 s, a screen may draw more or fewer pictures than that. A picture
   that falls between two steps shows everything a little further along its way, so movement is smooth on every screen. */
import * as THREE from '../vendor/three.module.min.js';
import { bullets, decoys, enemies, flares, game, loots, missiles, player, wingmen } from './state.js';
import { allies, bombs } from './missions.js';

/* Everything that was there before the last step: its object, the pose it had then, and room for the pose it has now. */
const moved = [];
export function rememberPoses() {
  let n = 0;
  const add = object => {
    const m = moved[n++] ??= { object, from: new THREE.Vector3(), turn: new THREE.Quaternion(), at: new THREE.Vector3(), facing: new THREE.Quaternion() };
    m.object = object; m.from.copy(object.position); m.turn.copy(object.quaternion);
  };
  add(player.group);
  for (const list of [enemies, wingmen, allies]) for (const thing of list) add(thing.group);
  for (const list of [missiles, bullets, flares, decoys, loots, bombs]) for (const thing of list) add(thing.mesh);
  moved.length = n;
}

const FARTHEST = 60;                   // nothing flies further in one step; what did has been put somewhere else
/* Calls `draw` with everything moved on by `k` steps (0 to 1), then puts it back. */
export function drawAhead(k, draw) {
  if (game.state === 'hangar') moved.length = 0;   // the run is over: let go of its models
  for (const { object, from, turn, at, facing } of moved) {
    at.copy(object.position); facing.copy(object.quaternion);
    if (from.distanceToSquared(at) > FARTHEST * FARTHEST) continue;
    object.position.lerpVectors(from, at, 1 + k);
    object.quaternion.slerpQuaternions(turn, facing, 1 + k);
  }
  try { draw(); } finally {
    for (const { object, at, facing } of moved) { object.position.copy(at); object.quaternion.copy(facing); }
  }
}
