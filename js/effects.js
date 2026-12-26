/* SKYSTRIKE — effects.js: what flashes, burns, smokes or leaves a trail: particles, explosions, rings, laser bolts, and drawing them all at once. */
import * as THREE from '../vendor/three.module.min.js';
import { clamp, SEA_LEVEL_Y, terrainH, TWO_PI } from './core.js';
import { vary, varyInt } from './random.js';
import { bullets } from './state.js';
import { dirToQuat } from './vec.js';
import { audio } from './audio.js';
import { ASSET, camera, cloudPuffs, cloudPuffTex, cumulusTex, drawsCloudVolume, fireTex, glowTex, scene } from './engine.js';
import { clouds } from './weather.js';
import { FLIPBOOKS, flipReady, flipSprite, setFlipFrame } from './fx-flip.js';

export const particles = [];             // everything in the air that nobody can hit

/* ---------------- one particle ---------------- */

/* Particle recycling. Each particle keeps its OWN material (updateParticles fades opacity / spins rotation
   per instance), so materials can't be shared; instead an expired sprite/spark goes back to a free list keyed
   by texture/blend/fog and is re-armed on the next spawn. Lists are bounded by the live-particle cap (~620). */
/** @type {Record<string, any[]>} */
export const PARTICLE_POOL = {};
export function particleSprite(tex, additive, fog, color, op, rot) {
  const key = tex.id + (additive ? ':add' : ':nrm') + (fog ? ':fog' : '');
  const free = PARTICLE_POOL[key];
  let s = free && free.pop();
  if (!s) {
    s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending }));
    s.userData.pool = key;
  }
  s.material.color.setHex(color); s.material.opacity = op; s.material.rotation = rot || 0;
  return s;
}
export function particleSpark(color) {
  const free = PARTICLE_POOL.spark;
  let s = free && free.pop();
  if (!s) { s = new THREE.Mesh(ASSET.sparkGeo, new THREE.MeshBasicMaterial({ transparent: true, fog: false })); s.userData.pool = 'spark'; }
  s.material.color.setHex(color); s.material.opacity = 1;
  return s;
}
export function releaseParticle(mesh) {
  if (mesh.isObject3D) scene.remove(mesh);
  const k = mesh.userData.pool;
  if (k) (PARTICLE_POOL[k] || (PARTICLE_POOL[k] = [])).push(mesh);
}
export function makePuff() {
  /** @type {Record<string, any>} */
  const userData = {};
  return { position: new THREE.Vector3(), scale: new THREE.Vector3(), material: { color: new THREE.Color(), rotation: 0, opacity: 1 }, userData };
}
function getPuff(key, color, opacity, rotation = 0) {
  const p = PARTICLE_POOL[key]?.pop() || makePuff();
  p.userData.pool = key;
  p.material.color.setHex(color);
  p.material.opacity = opacity;
  p.material.rotation = rotation;
  return p;
}

/* ---------------- trails, rings, explosions ---------------- */

export function spawnTrail(pos, color, op, sz) {
  if (particles.length > 540) return;
  const k = sz || 1;
  const m = getPuff('exhaust', color, op || 0.4);
  m.position.copy(pos); m.scale.setScalar(vary(6, 10) * k);
  particles.push({ mesh: m, vel: null, life: 0.85 * k, max: 0.85 * k, type: 'trail', grow: 9 * k });
}
export function spawnShockwave(pos, k, op) {
  const ring = PARTICLE_POOL.shock?.pop() || new THREE.Mesh(ASSET.ringGeo, new THREE.MeshBasicMaterial({
    color: 0xffd9a0, transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  }));
  ring.userData.pool = 'shock';
  ring.scale.setScalar(1);
  ring.material.opacity = op || 0.85;
  ring.position.copy(pos); ring.lookAt(camera.position); scene.add(ring);
  particles.push({ mesh: ring, vel: null, life: 0.6, max: 0.6, type: 'ring', ringK: k, ringOp: op });
}
export function spawnMissileTrail(pos, color) {
  if (particles.length > 620) return;
  const puff = getPuff('vapor', color || 0xdfe2e6, 0.26, vary(0, TWO_PI));
  puff.position.copy(pos); puff.scale.setScalar(vary(4, 7));
  particles.push({ mesh: puff, vel: new THREE.Vector3(vary(-2, 2), vary(-1, 2), vary(-2, 2)), life: vary(0.7, 1.1), max: 1.1, type: 'smoke', grow: 16, rot: vary(-1.2, 1.2) });
}
export function spawnPulseRing(pos) {
  const ring = new THREE.Mesh(ASSET.bigRingGeo,
    new THREE.MeshBasicMaterial({ color: 0xff39c8, transparent: true, opacity: 0.9, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  ring.position.copy(pos); if (camera) ring.lookAt(camera.position); scene.add(ring);
  particles.push({ mesh: ring, vel: null, life: 0.9, max: 0.9, type: 'ring', ringK: 150 });
}
const _xpV = new THREE.Vector3(), _xpW = new THREE.Vector3();   // scratch of its own: `pos` may be a shared vector that the caller still needs
/* one Blender flipbook sprite as a particle (fx-flip.js); bottom-pivot books sit on `pos` */
export function spawnFlip(name, pos, size, life, tint, vel, grow) {
  const F = FLIPBOOKS[name];
  const s = flipSprite(name, 1, F.bottom ? 0 : vary(0, TWO_PI));
  if (tint != null) s.material.color.setHex(tint);
  s.position.copy(pos); if (F.bottom) s.position.y += size * 0.5;
  s.scale.setScalar(size); scene.add(s);
  particles.push({ mesh: s, vel: vel || null, life, max: life, type: 'flip', flip: name, frames: F.frames, grow: grow || 0, rot: F.bottom ? 0 : vary(-0.3, 0.3) });
  return s;
}
export function explode(pos, big) {
  audio.explode(big, pos);
  // white-hot core flash
  const f = particleSprite(glowTex(), true, false, 0xfff2cc, 1);
  f.position.copy(pos); f.scale.setScalar(big ? 110 : 55); scene.add(f);
  particles.push({ mesh: f, life: 0.22, max: 0.22, type: 'flash', grow: big ? 320 : 180 });
  // additive fireball bloom
  const glow = particleSprite(glowTex(), true, false, 0xff8a30, 0.5);
  glow.position.copy(pos); glow.scale.setScalar(big ? 190 : 100); scene.add(glow);
  particles.push({ mesh: glow, life: 0.5, max: 0.5, type: 'flash', grow: big ? 110 : 60, op: 0.5 });
  // fireball: rendered flipbook (fireball → smoke) when loaded, else churning procedural sprites
  if (flipReady('explosion')) {
    for (let i = 0; i < (big ? 3 : 2); i++) {
      const fb = flipSprite('explosion', 1, vary(0, TWO_PI));
      fb.position.copy(pos).add(_xpV.set(vary(-1, 1), vary(-1, 1), vary(-1, 1)).multiplyScalar(big ? 14 : 6));
      fb.scale.setScalar(vary(0.85, 1.15) * (big ? 260 : 130)); scene.add(fb);
      const life = vary(1.7, 2.2);
      particles.push({ mesh: fb, vel: new THREE.Vector3(vary(-8, 8), vary(4, 14), vary(-8, 8)), life, max: life, type: 'flip', flip: 'explosion', frames: 64, grow: big ? 40 : 22, rot: vary(-0.4, 0.4) });
    }
  }
  const nf = flipReady('explosion') ? 0 : big ? 7 : 4;
  for (let i = 0; i < nf; i++) {
    const fb = particleSprite(fireTex(), true, false, 0xffffff, 0.95, vary(0, TWO_PI));
    fb.position.copy(pos).add(_xpV.set(vary(-1, 1), vary(-1, 1), vary(-1, 1)).multiplyScalar(big ? 16 : 7));
    fb.scale.setScalar(vary(0.7, 1.3) * (big ? 95 : 48)); scene.add(fb);
    particles.push({ mesh: fb, vel: new THREE.Vector3(vary(-26, 26), vary(-6, 44), vary(-26, 26)), life: vary(0.45, 0.8), max: 0.8, type: 'fire', grow: (big ? 70 : 42), rot: vary(-2.4, 2.4) });
  }
  // over the particle budget: keep the flash + fireball (the feedback), skip the secondary dressing
  const rich = particles.length < 620;
  const n = rich ? (big ? 24 : 13) : 0;
  for (let i = 0; i < n; i++) {
    const s = particleSpark(i % 2 ? 0xffaa33 : 0xff6633);
    s.position.copy(pos);
    const v = new THREE.Vector3(vary(-1, 1), vary(-1, 1), vary(-1, 1)).normalize().multiplyScalar(vary(90, 260) * (big ? 1.6 : 1));
    dirToQuat(_xpV.copy(v).normalize(), s.quaternion); scene.add(s);
    particles.push({ mesh: s, vel: v, life: vary(0.5, 1.1), max: 1.1, type: 'spark' });
  }

  const numDebris = !rich ? 0 : big ? varyInt(7, 14) : varyInt(3, 7);
  for (let i = 0; i < numDebris; i++) {
    const m = new THREE.Mesh(ASSET.fragGeo, ASSET.fragMat);
    m.position.copy(pos).add(_xpV.set(vary(-3, 3), vary(-3, 3), vary(-3, 3)));
    const vel = new THREE.Vector3(vary(-1, 1), vary(-0.2, 1.5), vary(-1, 1)).normalize().multiplyScalar(vary(80, 220));
    m.rotation.set(vary(0, TWO_PI), vary(0, TWO_PI), vary(0, TWO_PI));
    scene.add(m);
    particles.push({ mesh: m, vel, life: vary(1.5, 3.5), max: 3.5, type: 'debris', emberT: 0 });
  }

  if (rich && flipReady('smoke')) {   // rendered smoke billows up out of the fireball
    for (let i = 0; i < (big ? 2 : 1); i++)
      spawnFlip('smoke', _xpV.copy(pos).add(_xpW.set(vary(-8, 8), vary(0, 10), vary(-8, 8))), (big ? 230 : 130) * vary(0.9, 1.1), vary(2.4, 3.0), 0x7c7f84, new THREE.Vector3(vary(-6, 6), vary(10, 20), vary(-6, 6)), big ? 30 : 16);
  } else if (rich) for (let i = 0; i < (big ? 9 : 5); i++) spawnSmoke(pos, 0x20242a, big ? 2.6 : 1.5);
  // ground strikes throw up a ring of dust hugging the deck; at sea, a water column
  const gh = Math.max(terrainH(pos.x, pos.z), -10);
  const atSea = terrainH(pos.x, pos.z) < SEA_LEVEL_Y && pos.y - SEA_LEVEL_Y < 40;
  if (rich && atSea && flipReady('splash')) {
    spawnFlip('splash', _xpV.set(pos.x, SEA_LEVEL_Y, pos.z), big ? 240 : 140, 1.1, null, null, 0);
  } else if (rich && pos.y - gh < 30) {
    for (let i = 0; i < (big ? 8 : 5); i++) {
      const a = vary(0, TWO_PI), r = vary(10, big ? 60 : 34);
      const d = particleSprite(cloudPuffTex(), false, true, 0x8a7a62, 0.55, vary(0, TWO_PI));
      d.position.set(pos.x + Math.cos(a) * r, gh + vary(4, 14), pos.z + Math.sin(a) * r);
      d.scale.setScalar(vary(26, 54)); scene.add(d);
      particles.push({ mesh: d, vel: new THREE.Vector3(Math.cos(a) * 28, vary(6, 16), Math.sin(a) * 28), life: vary(1.2, 2.0), max: 2.0, type: 'smokeS', grow: 30, rot: vary(-0.8, 0.8) });
    }
  }
  if (big) spawnShockwave(pos, 15, 0.5);
}
export function spawnSmoke(pos, color, scl) {
  if (particles.length > 620) return;
  const m = particleSprite(cloudPuffTex(), false, true, color, 0.55, vary(0, TWO_PI));
  m.position.set(pos.x + vary(-4, 4), pos.y + vary(-4, 4), pos.z + vary(-4, 4));
  m.scale.setScalar(scl * vary(16, 26)); scene.add(m);
  particles.push({ mesh: m, vel: new THREE.Vector3(vary(-8, 8), vary(8, 22), vary(-8, 8)), life: vary(1.0, 1.9), max: 1.9, type: 'smokeS', grow: 26, rot: vary(-1.2, 1.2) });
}
/* A dark airburst, not a full fireball. */
export function flakPuff(pos) {
  if (!flipReady('flak')) return explode(pos, false);
  audio.explode(false, pos);
  spawnFlip('flak', pos, vary(90, 120), 0.6, null, null, 40);
  const f = particleSprite(glowTex(), true, false, 0xffc070, 0.8);
  f.position.copy(pos); f.scale.setScalar(40); scene.add(f);
  particles.push({ mesh: f, life: 0.12, max: 0.12, type: 'flash', grow: 160 });
}

/* ---------------- each frame ---------------- */

export function updateParticles(dt) {
  updatePdBeams(dt);
  // Only advance particles present at frame start. Debris may append fresh embers.
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      releaseParticle(p.mesh);
      const last = particles.pop();
      if (i < particles.length) particles[i] = last;
      continue;
    }
    const t = clamp(p.life / p.max, 0, 1);
    if (p.vel) p.mesh.position.addScaledVector(p.vel, dt);
    if (p.type === 'flash') { p.mesh.scale.addScalar(p.grow * dt); p.mesh.material.opacity = t * (p.op || 0.9); }
    else if (p.type === 'spark') { p.vel.multiplyScalar(1 - 2 * dt); p.mesh.material.opacity = t; }
    else if (p.type === 'ring') { const k = 1 + (1 - t) * (p.ringK || 46); p.mesh.scale.setScalar(k); p.mesh.material.opacity = t * t * (p.ringOp || 0.85); if (camera) p.mesh.lookAt(camera.position); }
    else if (p.type === 'trail') { p.mesh.scale.addScalar(p.grow * dt); p.mesh.material.opacity = t * 0.4; }
    else if (p.type === 'flip') {
      setFlipFrame(p.mesh, p.flip, Math.min(p.frames - 1, ((1 - t) * p.frames) | 0));
      p.mesh.scale.addScalar(p.grow * dt);
      p.mesh.material.rotation += p.rot * dt;
      if (p.vel) p.vel.multiplyScalar(1 - 1.5 * dt);
    }
    else if (p.type === 'fire' || p.type === 'smokeS') {
      const fire = p.type === 'fire';
      p.mesh.scale.addScalar(p.grow * dt);
      p.mesh.material.rotation += p.rot * dt;
      p.mesh.material.opacity = fire ? t * t * 0.95 : t * 0.55;
      p.vel.multiplyScalar(1 - (fire ? 1.2 : 0.9) * dt);
    }
    else if (p.type === 'debris') {
      p.vel.y -= 150 * dt;
      p.vel.multiplyScalar(1 - 0.5 * dt);
      p.mesh.rotation.x += dt * 3;
      p.mesh.rotation.y += dt * 4;
      p.mesh.scale.setScalar(t * 1.2);
      p.emberT -= dt;   // hot fragments shed embers for the first half of their life
      if (p.emberT <= 0 && t > 0.5) { spawnTrail(p.mesh.position, 0xff9540, 0.5, 0.45); p.emberT = 0.07; }
    }
    else { p.mesh.scale.addScalar(p.grow * dt); p.mesh.material.opacity = t * 0.5; if (p.vel) p.vel.multiplyScalar(1 - 1.5 * dt); }
  }
}

/* ---------------- laser bolts ---------------- */

const PD_POOL = [];
const pdBeams = [];
function getPdBeam() {
  let b = PD_POOL.pop();
  if (!b) {
    const geo = new THREE.CylinderGeometry(0.7, 0.7, 1, 6, 1, true);
    geo.rotateX(Math.PI / 2); geo.translate(0, 0, -0.5);   // unit length from origin toward -Z (Object3D.lookAt's forward)
    const mat = new THREE.MeshBasicMaterial({ color: 0x9ff0ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    b = new THREE.Mesh(geo, mat); scene.add(b);
  }
  b.visible = true; return b;
}
export function firePdBeam(from, to, color) {
  const len = from.distanceTo(to); if (len < 1) return;
  const b = getPdBeam();
  b.material.color.setHex(color);
  b.position.copy(from);
  b.lookAt(to);
  b.scale.set(1, 1, len);
  b.material.opacity = 0.95;
  pdBeams.push({ mesh: b, t: 0.13, max: 0.13 });
  spawnTrail(to, color, 0.9);   // hit flash at the intercept point
}
function updatePdBeams(dt) {
  for (let i = pdBeams.length - 1; i >= 0; i--) {
    const p = pdBeams[i]; p.t -= dt;
    const k = clamp(p.t / p.max, 0, 1);
    p.mesh.material.opacity = 0.95 * k;
    p.mesh.scale.x = p.mesh.scale.y = 0.5 + (1 - k) * 1.8;
    if (p.t <= 0) { p.mesh.visible = false; PD_POOL.push(p.mesh); pdBeams.splice(i, 1); }
  }
}

/* ---------------- drawing ---------------- */

// Reuse one draw per texture/blend, with independent per-puff RGBA and rotation.
// Tracers share the same upload path but keep their actual 3D orientation.
function createBatch(geometry, material, capacity, order = 0) {
  const mesh = new THREE.InstancedMesh(geometry, material, capacity);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false; // cull each instance before upload
  mesh.renderOrder = order;
  mesh.count = 0;
  scene.add(mesh);
  return mesh;
}
function puffBatch(texture, additive, capacity, order) {
  const geo = new THREE.PlaneGeometry(1, 1);
  geo.setAttribute('color', new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4).setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.MeshBasicMaterial({map: texture, transparent: true, vertexColors: true, depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending});
  return createBatch(geo, mat, capacity, order);
}
export function buildEffectRenderer() {
  const sky = puffBatch(cumulusTex(), false, clouds.length * 11, 2);
  const glow = puffBatch(glowTex(), true, 541);
  const smoke = puffBatch(cloudPuffTex(), false, 621);
  ASSET.bulletGeo.computeBoundingSphere();
  const rounds = [ASSET.bulletMat, ASSET.ebulletMat].map(mat => {
    mat.forceSinglePass = true; // crossed additive quads
    return createBatch(ASSET.bulletGeo, mat, 256);
  });
  const frustum = new THREE.Frustum(), bounds = new THREE.Sphere();
  const matrix = new THREE.Matrix4(), rotation = new THREE.Quaternion(), spin = new THREE.Quaternion();
  const z = new THREE.Vector3(0, 0, 1), size = new THREE.Vector3(), visible = [];
  function collect(p, offset) {
    bounds.center.copy(p.position);
    if (offset) bounds.center.add(offset);
    bounds.radius = 0.708 * Math.max(p.scale.x, p.scale.y);
    if (!frustum.intersectsSphere(bounds)) return;
    const v = camera.matrixWorldInverse.elements, c = bounds.center;
    p.depth = v[2]*c.x + v[6]*c.y + v[10]*c.z;
    p.offset = offset;
    visible.push(p);
  }
  function uploadPrefix(attr, count) {
    attr.clearUpdateRanges();
    attr.addUpdateRange(0, count * attr.itemSize);
    attr.needsUpdate = true;
  }
  function upload(batch) {
    batch.visible = batch.count > 0;
    if (!batch.visible) return;
    uploadPrefix(batch.instanceMatrix, batch.count);
    if (batch.geometry.attributes.color) uploadPrefix(batch.geometry.attributes.color, batch.count);
  }
  function drawPuffs(batch) {
    if (batch !== glow) visible.sort((a,b) => a.depth - b.depth);
    batch.count = visible.length;
    for (let i = 0; i < visible.length; i++) {
      const p = visible[i], m = p.material, c = m.color;
      bounds.center.copy(p.position);
      if (p.offset) bounds.center.add(p.offset);
      rotation.copy(camera.quaternion);
      if (m.rotation) rotation.multiply(spin.setFromAxisAngle(z, m.rotation));
      batch.setMatrixAt(i, matrix.compose(bounds.center, rotation, p.scale));
      batch.geometry.attributes.color.setXYZW(i, c.r, c.g, c.b, m.opacity);
    }
    visible.length = 0;
    upload(batch);
  }
  return function syncEffects() {
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    if (!drawsCloudVolume()) for (const [i, puffs] of cloudPuffs.entries()) for (const p of puffs) collect(p, clouds[i].position);
    drawPuffs(sky);
    for (const p of particles) if (p.mesh.userData.pool === 'exhaust') collect(p.mesh);
    drawPuffs(glow);
    for (const p of particles) if (p.mesh.userData.pool === 'vapor') collect(p.mesh);
    drawPuffs(smoke);
    for (let i = 0; i < rounds.length; i++) {
      let batch = rounds[i];
      if (bullets.length > batch.instanceMatrix.count) {
        scene.remove(batch);
        batch.dispose();
        rounds[i] = batch = createBatch(batch.geometry, batch.material, bullets.length * 2);
      }
      batch.count = 0;
      for (const b of bullets) {
        if (Number(!!b.enemy) !== i) continue;
        matrix.compose(b.mesh.position, b.mesh.quaternion, size.setScalar(b.enemy ? 1.8 : 1));
        bounds.copy(batch.geometry.boundingSphere).applyMatrix4(matrix);
        if (frustum.intersectsSphere(bounds)) batch.setMatrixAt(batch.count++, matrix);
      }
      upload(batch);
    }
  };
}
