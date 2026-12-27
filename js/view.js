/* SKYSTRIKE — view.js: shows the things of the fight. To the rules each of them is a place and a direction (its `group` or
   `mesh`, an empty object). The model that hangs there, its smoke and its glow are made, moved and taken away here. */
import * as THREE from '../vendor/three.module.min.js';
import { clamp, TWO_PI } from './core.js';
import { vary } from './random.js';
import { decoys, enemies, flares, game, loots, missiles, player, run, wingmen } from './state.js';
import { fwdOf, rightOf, ZERO } from './vec.js';
import { feedback } from './feedback.js';
import { ASSET, buildCrate, buildMissileMesh, disposeGroup, gfxTier, glowTex, holoTint, makeMarker, scene, surfaceH } from './engine.js';
import { inCloud } from './weather.js';
import { spawnMissileTrail, spawnSmoke, spawnTrail } from './effects.js';
import { playerRibbons, ribbonEmit, trailSmoke } from './trails.js';
import { SHAPES } from './airframes.js';
import { dressForSquadron } from './markings.js';
import { squadColour } from './squadron.js';
import { ALLY_GREEN, animEngines, buildAlly, buildEnemy, buildHeroJet, buildJet, buildWingman } from './models.js';
import { jetPaint } from './meta.js';
import { allies, barrageShells, bombs } from './missions.js';

const back = new THREE.Vector3(), right = new THREE.Vector3(), from = new THREE.Vector3();

/* ---------------- what is shown ---------------- */

/** What is shown of one thing: the place, the model and the light that hang there, and whatever its draw function keeps.
    `size` is the usual scale of the model; `hp` and `hit` notice a hit (see swell).
    @typedef {{ place: THREE.Object3D, model: THREE.Object3D, marker: THREE.Sprite | null, picture: number, size: number, hp: number, hit: number, [kept: string]: any }} Look */
/** @type {Map<any, Look>} */
const shown = new Map();
let picture = 0;

/** One row per sort of thing: which there are, the model of one, the colour of the light that marks it from afar, and what
    changes on it in each picture. `dt` is the time since the last picture; `worldDt` runs slower while Combat Trance slows the world.
    @type {{ list(): any[], build(thing: any): THREE.Object3D, light?(thing: any): number | undefined, draw?(thing: any, look: Look, dt: number, worldDt: number): void }[]} */
const SHOWN = [
  { list: () => player ? [player] : [], build: buildPlayer },
  { list: () => enemies, build: e => buildEnemy(e.kind, e.shapeKey), light: e => e.kind.marker, draw: drawEnemy },
  { list: () => wingmen, build: buildWingman, draw: drawWingman },
  { list: () => allies, build: buildAlly, light: () => ALLY_GREEN, draw: drawAlly },
  { list: () => missiles, build: m => buildMissileMesh(m.enemy), draw: drawMissile },
  { list: () => bombs, build: buildBomb },
  { list: () => barrageShells, build: buildBarrageShell, draw: drawBarrageShell },
  { list: () => flares, build: () => new THREE.Mesh(ASSET.flareGeo, ASSET.flareMat), draw: drawFlare },
  { list: () => decoys, build: buildDecoy, draw: drawDecoy },
  { list: () => loots, build: l => l.kind === 'crate' ? buildCrate() : new THREE.Mesh(ASSET.lootGeo, ASSET.lootMat), draw: drawLoot },
];

/* Compares the fight with what is shown. New things get their model, and the models of things that are gone are freed. */
export function drawThings(dt, worldDt) {
  picture++;
  for (const { list, build, light, draw } of SHOWN) for (const thing of list()) {
    if (thing.alive === false) continue;
    const look = shown.get(thing) || show(thing, build(thing), light?.(thing));
    look.picture = picture;
    draw?.(thing, look, dt, worldDt);
  }
  for (const [thing, look] of shown) if (look.picture !== picture) hide(thing, look);
}
function show(thing, model, light) {
  const place = thing.group || thing.mesh, marker = light == null ? null : makeMarker(light);
  const look = { place, model, marker, picture, size: model.scale.x, hp: thing.hp, hit: 0 };
  place.add(model); if (marker) place.add(marker);
  scene.add(place);
  shown.set(thing, look);
  return look;
}
function hide(thing, { place }) {
  scene.remove(place);
  disposeGroup(place); place.clear();
  shown.delete(thing);
}
/** What is shown of a thing right now, if it is shown at all. @returns {Look | undefined} */
export function lookOf(thing) { return shown.get(thing); }

/* Calls `puff` once every `every` seconds, so a trail is as dense on a slow screen as on a fast one. A picture that took
   longer gets several, each where the thing was at that moment. `timer` names the field of `look` that keeps the time. */
function leave(look, timer, every, dt, vel, puff) {
  if (!(dt > 0)) return;
  let since = (look[timer] ?? every) + dt;
  for (; since >= every; since -= every) puff(from.copy(look.place.position).addScaledVector(vel, every - since));
  look[timer] = since;
}
/* It swells for a moment when it has lost health since the last picture. */
function swell(thing, look, dt, seconds, by) {
  look.hit = thing.hp < look.hp ? seconds : look.hit - dt;
  look.hp = thing.hp;
  look.model.scale.setScalar(look.size * (look.hit > 0 ? 1 + by : 1));
}
/* The rules know one ground for every device. The drawn one has more bumps on better graphics, so what stands on the
   ground is lifted until none of them hides it. */
function stand({ place, model }) {
  const { x, y, z } = place.position;
  model.position.y = Math.max(0, surfaceH(x, z) - y);
}

/* ---------------- enemies ---------------- */

const SIGHT = { ground: 9000, air: 6500 };   // on low quality anything further away is only its light; well past radar range
/* What every enemy shows. Its own file says how strongly its engines burn, when it leaves a trail and what else moves on it. */
/** @param {Enemy} e @param {Look} look */
function drawEnemy(e, look, dt, worldDt) {
  const { kind, vel } = e, { model, marker } = look, away = look.place.position.distanceTo(player.group.position);
  swell(e, look, worldDt, 0.12, kind.pop);
  model.visible = gfxTier !== 'low' || !!kind.major || away < (kind.ground ? SIGHT.ground : SIGHT.air);
  if (kind.ground) stand(look);
  if (kind.thrust) animEngines(model, kind.thrust(e));
  kind.draw?.(e, model, worldDt);
  const { trail } = kind;
  if (trail && !e.isInCloud && (!kind.trails || kind.trails(e))) leave(look, 'trail', trail.every, worldDt, vel, at => spawnTrail(at, trail.color, trail.opacity));
  if (e.stun > 0) leave(look, 'sparks', 0.08, worldDt, vel, at => spawnTrail(at, 0x6cc8ff, 0.7));
  if (!marker) return;
  const locked = player.lockedTarget === e;
  marker.visible = !(e._ghostT > 0);
  marker.scale.setScalar(clamp(away * 0.055, 26, 300) * (kind.markerScale || 1) * (locked ? 1 + 0.22 * Math.sin(run.time * 12) : 1));
  marker.material.opacity = e.isInCloud ? 0.22 : locked ? 1 : 0.8;
  if (e.stealthThreat && game.stealthBlown) marker.material.color.setHex(0xff4444);
}

/* ---------------- friends ---------------- */

const FRIEND = 0x8fd8ff;
/* A won mission ends with smoke in the squadron's colour. */
const wonSmoke = () => game.ending?.kind === 'win' && squadColour();
/** @param {Wingman} w @param {Look} look */
function drawWingman(w, look, dt, worldDt) {
  swell(w, look, worldDt, 0.1, 0.12);
  animEngines(look.model, 0.85);
  const { position } = look.place, smoke = wonSmoke();
  if (!w.cca) trailSmoke(wingmen.indexOf(w) + 1, position, smoke);
  if (!smoke && !inCloud(position)) leave(look, 'trail', 0.06, worldDt, w.vel, at => spawnTrail(at, w.cca ? 0x49b6ff : FRIEND, 0.3));
}
/* A friendly unit smokes once it has lost some health, and burns when little is left. Its light hangs above it. */
/** @param {Ally} a @param {Look} look */
function drawAlly(a, look, dt, worldDt) {
  const { place, model, marker } = look, { dish, beacon } = model.userData, left = a.hp / a.maxHp;
  if (a.air) animEngines(model, 0.6); else stand(look);
  if (dish) dish.rotation.y += worldDt * 1.2;
  look.blink ??= vary(0, TWO_PI);
  beacon.material.opacity = 0.55 + 0.4 * Math.abs(Math.sin(run.time * 2.6 + look.blink));
  if (left < 0.35) leave(look, 'smoke', 0.16, worldDt, ZERO, at => spawnSmoke(at.setY(at.y + 8), 0x1a1c20, 2.2));
  else if (left < 0.7) leave(look, 'smoke', 0.35, worldDt, ZERO, at => spawnSmoke(at.setY(at.y + 8), 0x55585c, 1.4));
  marker.position.y = 24;
  marker.scale.setScalar(clamp(place.position.distanceTo(player.group.position) * 0.05, 26, 260));
  marker.material.opacity = a.delivered ? 0.35 : 0.85;
}

/* ---------------- weapons and pickups ---------------- */

/** @param {Missile} m @param {Look} look */
function drawMissile(m, look, dt, worldDt) {
  look.model.userData.exhaust.scale.setScalar(5.5 + 1.6 * m.speed / m.maxSpeed + vary(-0.5, 0.5));
  leave(look, 'smoke', 1 / 30, m.enemy ? worldDt : dt, m.vel, at => spawnMissileTrail(at, m.enemy ? 0xd9d2cc : 0xdfe2e6));
}
/** @param {Flare} f @param {Look} look */
function drawFlare(f, look, dt, worldDt) {
  leave(look, 'smoke', 1 / 30, worldDt, f.vel, at => spawnSmoke(at, 0xffcc66, 0.45));
}
function buildBomb() {
  const bomb = buildMissileMesh(true);
  bomb.scale.setScalar(1.4);
  return bomb;
}
/* The sphere that warns of a burst: whoever is inside when it goes off is hit. */
function buildBarrageShell(shell) {
  return new THREE.Mesh(new THREE.SphereGeometry(shell.radius, 14, 10),
    new THREE.MeshBasicMaterial({ color: 0xff3a2a, wireframe: true, transparent: true, depthWrite: false }));
}
function drawBarrageShell(shell, { model }, dt, worldDt) {
  model.material.opacity = 0.25 + 0.35 * Math.abs(Math.sin(shell.t * 9));
  model.rotation.y += worldDt * 1.5;
}
/* A flickering hologram of the player's jet. */
function buildDecoy() {
  const jet = buildJet(0x39e6ff, 0x9af6ff, SHAPES[player.jet.shape]);
  holoTint(jet);
  return jet;
}
/** @param {Decoy} d @param {Look} look */
function drawDecoy(d, look, dt) {
  look.model.rotation.z += d.spin * dt;
  look.flicker ??= vary(0, TWO_PI);
  const opacity = 0.42 * Math.min(1, d.life) * (0.72 + 0.28 * Math.sin(run.time * 20 + look.flicker));
  look.model.traverse(o => { if (o.isMesh) o.material.opacity = opacity; });
}
/** @param {Loot} l @param {Look} look */
function drawLoot(l, { model }, dt) {
  if (l.kind === 'drop') { model.rotation.y += dt * 2; model.rotation.x += dt * 1.3; return; }
  const { box, ring, beacon, edges } = model.userData;
  box.rotation.y += dt * 0.8;
  ring.rotation.z += dt * 1.6;
  beacon.material.opacity = 0.6 + 0.4 * Math.sin(run.time * 6);
  edges.material.opacity = l.life < 5 && Math.sin(run.time * 20) < 0 ? 0.25 : 1;   // blinks before it goes
}

/* ---------------- the player ---------------- */

/* The jet in its paint, with the fire at its gun. Only paint the pilot owns: any other can be looked at in the hangar, not flown. */
function buildPlayer({ jet }) {
  const paint = jetPaint(jet), model = buildHeroJet(paint.color, paint.accent, SHAPES[jet.shape], { skin: paint, dress: dressForSquadron });
  const muzzle = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xffd76a, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.95, depthWrite: false, fog: false }));
  muzzle.position.z = -14;
  model.add(muzzle);
  model.userData.muzzle = muzzle;
  return model;
}
export function drawPlayer(dt) {
  const { group, throttle, stats } = player, boost = player.overdrive > 0;
  const look = lookOf(player), { model } = look, { span, engines, muzzle } = model.userData;
  const pos = group.position;
  fwdOf(group, back).negate(); rightOf(group, right);

  // vapour from the wingtips while pulling hard; it eases in and out
  const rb = playerRibbons();
  rb.tipK += ((player.pulling ? 1 : 0) - rb.tipK) * Math.min(1, dt * 6);
  ribbonEmit(rb.tipL, from.copy(pos).addScaledVector(right, -span), rb.tipK);
  ribbonEmit(rb.tipR, from.copy(pos).addScaledVector(right, span), rb.tipK);
  // contrails: at full burner, and always in the cold air up high
  const hot = boost ? 1 : (throttle > 0.95 && player.speed > stats.maxSpeed * 0.92) ? 0.55 : 0;
  const high = clamp((pos.y - 3000) / 900, 0, 1) * 0.8, smoke = wonSmoke();
  trailSmoke(0, from.copy(pos).addScaledVector(back, 12), smoke);
  rb.conK += ((smoke ? 0 : Math.max(hot, high)) - rb.conK) * Math.min(1, dt * 3);
  ribbonEmit(rb.conL, from.copy(pos).addScaledVector(right, -3).addScaledVector(back, 10), rb.conK);
  ribbonEmit(rb.conR, from.copy(pos).addScaledVector(right, 3).addScaledVector(back, 10), rb.conK);

  if (player.vectorSurge > 0) leave(look, 'wake', 0.03, dt, player.vel, at => spawnTrail(at.addScaledVector(back, 5), 0x46ffd0, 0.5));   // plasma

  for (const { glow, flame } of engines || []) {
    // the glow is only the hot nozzle mouth; the faded flame cone carries the plume
    glow.scale.set(1, 1, (0.75 + throttle * 0.24 + (boost ? 0.27 : 0)) * vary(0.9, 1.1));
    glow.material.opacity = 0.1 + throttle * 0.16;
    flame.scale.set(1, 1, (0.5 + throttle * 1.5 + (boost ? 2.4 : 0)) * vary(0.82, 1.18));
    flame.material.opacity = 0.32 + throttle * 0.45;
    flame.material.color.setHex(boost ? 0xff7a2a : player.jet.accent);
  }
  animEngines(model, throttle);
  muzzle.visible = feedback.muzzle > 0;
  muzzle.scale.setScalar(vary(11, 18)); muzzle.material.rotation = vary(0, TWO_PI);
}
