// Exercise actual player and wingman weapons with repeatable spread and target order.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const THREE = require('three');
const { JETS } = require('../js/roster.js');
const V = THREE.Vector3;
const ship = x => ({ alive: true, group: new THREE.Group(), logicQuat: new THREE.Quaternion(), flares: 4, x });
const player = ship(0), ally = ship(1), enemies = [ship(200), ship(20), ship(80)];
for (const e of enemies) e.group.position.x = e.x;
player.group.rotation.set(0.25, 0.1, 0.5);
ally.logicQuat.setFromEuler(new THREE.Euler(-0.5, 0.3, 0));
ally.target = enemies[0];
Object.assign(player, { mslEvade: 0, missileDmgMul: 1.3, mslSwarm: 0, flarePro: true });
const missiles = [], flares = [], run = { missiles: 0, pFlares: 0 };
const noop = () => {};
const ctx = vm.createContext({
  THREE, JETS, player, enemies, missiles, flares, run, wingDmgMul: 1.4,
  scene: new THREE.Scene(), ASSET: { flareGeo: new THREE.BoxGeometry(), flareMat: new THREE.MeshBasicMaterial() },
  t1: new V(), t2: new V(), UPV: new V(0, 1, 0), clamp: THREE.MathUtils.clamp,
  buildMissileMesh: () => new THREE.Group(), audio: { special: noop, flare: noop, missile: noop },
  addEventListener: noop, window: { addEventListener: noop }, showBanner: noop, jetText: noop
});
const source = name => fs.readFileSync(path.join(__dirname, '../js', name + '.js'), 'utf8');
vm.runInContext(source('core') + '\nMath.random = makeRng(183);', ctx);
vm.runInContext(source('globals').split('\n').filter(line => /^function (fwdQ|fwdOf|upOf)\(/.test(line)).join('\n'), ctx);
vm.runInContext(source('combat'), ctx);
vm.runInContext(source('wingmen'), ctx);
vm.runInContext(source('main').split('loadSettings();')[0], ctx);

ctx.spawnMissile(new V(), new V(0, 0, -1), null, true, 1);
ctx.deployFlares();
ctx.wingmanDeployFlares(ally);
assert.deepEqual(flares.map(f => f.life), [4, 4, 4, 4, 4, 3.2, 3.2, 3.2]);
assert.equal(run.pFlares, 1);
assert.equal(ally.flares, 3);
assert.ok(flares.every(f => f.owner === 'player'));
if (missiles[0].decoyed) assert.ok(flares.slice(0, 5).includes(missiles[0].decoy));

ctx.applySpecialEffect('EFT');
ally.shape = JETS.find(j => j.id === 'J-36').shape;
ctx.wingmanSpecial(ally);
assert.equal(run.missiles, 6);
assert.equal(missiles.length, 13);
for (const [i, m] of missiles.slice(1).entries()) {
  assert.equal(m.target.x, [20, 80, 200][i % 3]);
  assert.equal(!!m.ai, i >= 6);
  assert.equal(m.hardHome, true);
  assert.equal(m.dmg, 34 * (i >= 6 ? 0.9 * 1.4 : 1.4 * 1.3));
}
// A flare gets one chance to fool a missile, however many frames the missile spends near it.
const chances = vm.runInContext(`(() => {
  const roll = Math.random, near = { mesh: new THREE.Group(), life: 3, owner: 'enemy' }, m = { mesh: new THREE.Group() };
  Math.random = () => 0.99;
  const first = lureFor(m, [near], 100, 0.45, 'enemy');
  Math.random = () => 0;
  const again = lureFor(m, [near], 100, 0.45, 'enemy'), next = lureFor(m, [near, { ...near }], 100, 0.45, 'enemy');
  const own = lureFor({ mesh: m.mesh }, [near], 100, 0.45, 'player');
  Math.random = roll;
  return [first, again, !!next, own];
})()`, ctx);
assert.equal(JSON.stringify(chances), '[null,null,true,null]');
enemies.length = 0;
ctx.applySpecialEffect('EFT');
assert.ok(missiles.slice(-6).every(m => !m.target && !m.hardHome));
if (process.argv.includes('--trace')) {
  console.log(JSON.stringify({
    flares: flares.map(f => [f.mesh.position, f.vel, f.life]),
    decoy: flares.indexOf(missiles[0].decoy),
    shots: missiles.map(m => [m.vel, m.dmg, m.ai, m.target?.x, m.hardHome, m.trailColor]),
    next: vm.runInContext('Math.random()', ctx)
  }));
}
console.log('ok - friendly flare patterns, missile fans, targets and credit');
