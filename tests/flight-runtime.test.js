// Exercise real Three.js geometry and pooled rounds without a WebGL context.
const assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
const THREE = require('three');
const { SHAPES } = require('../js/airframes.js');
const scene = new THREE.Scene(), bullets = [], missiles = [];
const ctx = vm.createContext({
  THREE, SHAPES, scene, bullets, missiles, BPOOL: [],
  ASSET: { bulletGeo: new THREE.BoxGeometry(), bulletMat: new THREE.MeshBasicMaterial(), ebulletMat: new THREE.MeshBasicMaterial() },
  lerp: THREE.MathUtils.lerp, TWO_PI: 2 * Math.PI, clamp: THREE.MathUtils.clamp, detachFromScene: mesh => scene.remove(mesh),
});
for (const file of ['models.js', 'entities.js', 'combat.js']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../js', file), 'utf8'), ctx, { filename: file });
}
ctx.nozzleHeatTex = ctx.flameFadeTex = () => null; // browser canvas texture
for (const cfg of Object.values(SHAPES)) for (const hero of [false, true]) {
  const jet = ctx.buildJet(0x889999, 0xffffff, cfg, hero);
  ctx.animEngines(jet, 0.9);
  assert.equal(jet.userData.engines.length, cfg.engines, cfg.id);
  const box = new THREE.Box3().setFromObject(jet);
  assert.ok(Number.isFinite(box.max.length()) && box.min.x < 0 && box.max.x > 0 && box.min.z < 0 && box.max.z > 0, cfg.id);
}
// Compare every triangle against the original hierarchy, including mirrored wings,
// normal transforms and the part-local coordinates used by panel shading.
function hullTriangles(jet) {
  jet.updateMatrixWorld();
  const result = [];
  jet.traverse(mesh => {
    if (!mesh.isMesh || !mesh.castShadow || mesh.material === jet.userData.heatMat) return;
    const { attributes: a, index } = mesh.geometry;
    const normal = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
    const order = mesh.matrixWorld.determinant() < 0 ? [0, 2, 1] : [0, 1, 2];
    for (let i = 0; i < (index || a.position).count; i += 3) {
      for (const offset of order) {
        const j = index ? index.getX(i + offset) : i + offset;
        const read = attr => new THREE.Vector3().fromBufferAttribute(attr, j);
        result.push(read(a.position).applyMatrix4(mesh.matrixWorld),
          read(a.normal).applyNormalMatrix(normal), read(a.partPosition || a.position));
      }
    }
  });
  return result;
}
const build = () => ctx.buildJet(0xff5555, 0xffffff, SHAPES.STD, false);
const batch = ctx.batchJetHull;
ctx.batchJetHull = () => {};
const original = hullTriangles(build());
ctx.batchJetHull = batch;
const first = build(), second = build();
const merged = hullTriangles(first);
assert.equal(merged.length, original.length);
for (let i = 0; i < merged.length; i++) assert.ok(merged[i].distanceTo(original[i]) < 0.00001, i);
const bodyMeshes = jet => jet.children.filter(m => m.material === jet.userData.body);
assert.equal(bodyMeshes(first).length, 1);
assert.equal(bodyMeshes(first)[0].geometry, bodyMeshes(second)[0].geometry);
assert.notEqual(first.userData.body, second.userData.body);

const origin = new THREE.Vector3(), dir = new THREE.Vector3(0, 0, -1);
const shot = enemy => ctx.spawnBullet(enemy, 4, 2, origin, dir, 12, dir, 1150);
const b = shot(false);
Object.assign(b, { pierce: 2, passed: [{}], ai: true, byCCA: true, oriented: true });
ctx.recycleBullet(bullets.pop());
assert.equal(shot(true), b);
assert.ok(!b.ai && !b.byCCA && !b.oriented && !b.pierce && !b.passed);
assert.equal(b.mesh.material, ctx.ASSET.ebulletMat);
assert.equal(b.mesh.position.z, -12);
assert.equal(b.vel.z, -1150);
const target = { group: { position: origin } };
const incoming = (target, x, enemy = false) => ({ target, enemy, mesh: { position: new THREE.Vector3(x, 0, 0) } });
missiles.push(incoming({}, 10), incoming(target, 1, true));
assert.equal(ctx.nearestMissileSq(target), Infinity);
missiles.push(incoming(target, 810), incoming(target, 550));
assert.equal(ctx.nearestMissileSq(target), 550 ** 2);

// Switching and losing a contact must both cancel the completed lock.
const contact = x => ({ alive: true, group: { position: new THREE.Vector3(x, 0, -100) } });
const near = contact(0), wide = contact(25), ghost = contact(5);
ghost._ghostT = 1;
const pilot = { group: new THREE.Group(), lockedTarget: wide, lockProgress: 1 };
Object.assign(ctx, { player: pilot, enemies: [wide, ghost, near], autoLock: false,
  t3: new THREE.Vector3(), t4: new THREE.Vector3(), audio: { ui() {} },
  fwdOf: (group, out) => out.set(0, 0, -1).applyQuaternion(group.quaternion) });
ctx.cycleLock();
assert.equal(pilot.lockTarget, near);
assert.equal(pilot.lockedTarget, null);
assert.equal(pilot.lockProgress, 0);
ctx.cycleLock();
assert.equal(pilot.lockTarget, wide);
wide._ghostT = 1;
pilot.lockedTarget = wide;
pilot.lockProgress = 1;
ctx.updateLockOn(1 / 60);
assert.equal(pilot.lockTarget, null);
assert.equal(pilot.lockedTarget, null);
assert.equal(pilot.lockProgress, 0);
near.alive = false;
ctx.cycleLock();
assert.equal(pilot.lockTarget, null);
console.log('ok - procedural airframes, bullet reuse, missile threats and lock changes');
