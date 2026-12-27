/* Ribbon trails: contrails and wingtip vortices as one continuous camera-facing strip per
   emitter (a chain of sprite puffs reads as a string of pills at low frame rates).
   Browser-only. Points live in a ring buffer; geometry is rebuilt each frame on the CPU
   (≤160 points per ribbon, a handful of ribbons). */
import * as THREE from '../vendor/three.module.min.js';
import { camera, scene } from './engine.js';
const _rbSide = new THREE.Vector3(), _rbTan = new THREE.Vector3(), _rbCam = new THREE.Vector3();
const RIBBONS = [];
let _ribbonMat = null;

function ribbonMaterial() { return _ribbonMat ||= newMaterial(); }
function newMaterial() {
  const m = new THREE.ShaderMaterial({
    uniforms: { color: { value: new THREE.Color(0xf4f7fa) } },
    vertexShader: [
      'attribute float aAlpha; attribute float aV;',
      'varying float vA; varying float vV;',
      'void main(){ vA = aAlpha; vV = aV; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }'].join('\n'),
    fragmentShader: [
      'uniform vec3 color; varying float vA; varying float vV;',
      'void main(){',
      // soft round cross-section, brighter core
      '  float x = vV * 2.0 - 1.0; float a = vA * (1.0 - x * x) * (0.75 + 0.25 * (1.0 - abs(x)));',
      '  gl_FragColor = vec4(color, a);',
      '  #include <tonemapping_fragment>',
      '  #include <colorspace_fragment>',
      '}'].join('\n'),
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
  m.userData.shared = true;
  return m;
}

/* life s, w0 → w1 half-width (m) from birth to death, op = peak opacity */
function makeRibbon(n, life, w0, w1, op, material = ribbonMaterial()) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(new Float32Array(n * 2), 1).setUsage(THREE.DynamicDrawUsage));
  const v = new Float32Array(n * 2); for (let i = 0; i < n; i++) { v[i * 2] = 0; v[i * 2 + 1] = 1; }
  geo.setAttribute('aV', new THREE.BufferAttribute(v, 1));
  const idx = []; for (let i = 0; i < n - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  geo.setIndex(idx); geo.setDrawRange(0, 0);
  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false; mesh.renderOrder = 2; mesh.visible = false;
  const r = { mesh, n, life, w0, w1, op, px: new Float32Array(n * 3), age: new Float32Array(n), str: new Float32Array(n), count: 0, on: false };
  RIBBONS.push(r);
  return r;
}

function _ribbonAdd(r, p, s) {
  if (r.count === r.n) {   // drop the oldest (index 0); n is small, a shift is cheap
    r.px.copyWithin(0, 3); r.age.copyWithin(0, 1); r.str.copyWithin(0, 1); r.count--;
  }
  const i = r.count++;
  r.px[i * 3] = p.x; r.px[i * 3 + 1] = p.y; r.px[i * 3 + 2] = p.z; r.age[i] = 0; r.str[i] = s;
}

/* call every frame per emitter; strength 0..1 (0 = not emitting). Breaks are faded, not bridged. */
export function ribbonEmit(r, p, strength) {
  const want = strength > 0.01;
  if (!want) { if (r.on) { _ribbonAdd(r, p, 0); r.on = false; } return; }
  if (!r.on) { _ribbonAdd(r, p, 0); r.on = true; return; }
  const i = r.count - 1, dx = p.x - r.px[i * 3], dy = p.y - r.px[i * 3 + 1], dz = p.z - r.px[i * 3 + 2];
  if (dx * dx + dy * dy + dz * dz > 9 || r.age[i] > 0.05) _ribbonAdd(r, p, strength);
  else { r.px[i * 3] = p.x; r.px[i * 3 + 1] = p.y; r.px[i * 3 + 2] = p.z; r.str[i] = strength; }   // head tracks the emitter
}

function ribbonClear(r) { r.count = 0; r.on = false; r.mesh.visible = false; }
export function clearRibbons() { for (let i = 0; i < RIBBONS.length; i++) ribbonClear(RIBBONS[i]); if (_playerRb) _playerRb.tipK = _playerRb.conK = 0; }

/* the player's four emitters, created once and reused across runs (player objects are not) */
let _playerRb = null;
export function playerRibbons() {
  return _playerRb || (_playerRb = {
    tipL: makeRibbon(90, 0.9, 0.25, 1.6, 0.5), tipR: makeRibbon(90, 0.9, 0.25, 1.6, 0.5),
    conL: makeRibbon(160, 3.2, 0.9, 6.5, 0.42), conR: makeRibbon(160, 3.2, 0.9, 6.5, 0.42), tipK: 0, conK: 0 });
}

/* The smoke in the squadron's colour that a flight trails after a won mission, one ribbon per jet. */
const _smoke = [];
let _smokeMat = null;
export function trailSmoke(i, p, colour) {
  if (!colour && !_smoke[i]) return;
  _smokeMat ||= newMaterial();
  if (colour) _smokeMat.uniforms.color.value.set(colour);
  ribbonEmit(_smoke[i] ||= makeRibbon(240, 4.5, 1, 5, 0.95, _smokeMat), p, colour ? 1 : 0);
}

export function updateRibbons(dt) {
  _rbCam.copy(camera.position);
  for (let k = 0; k < RIBBONS.length; k++) {
    const r = RIBBONS[k];
    let drop = 0;
    for (let i = 0; i < r.count; i++) { r.age[i] += dt; if (r.age[i] >= r.life) drop = i + 1; }
    if (drop) { r.px.copyWithin(0, drop * 3, r.count * 3); r.age.copyWithin(0, drop, r.count); r.str.copyWithin(0, drop, r.count); r.count -= drop; if (!r.count) r.on = false; }
    if (!r.mesh.parent) scene.add(r.mesh);
    if (r.count < 2) { r.mesh.visible = false; continue; }
    const P = r.mesh.geometry.attributes.position.array, A = r.mesh.geometry.attributes.aAlpha.array, px = r.px;
    for (let i = 0; i < r.count; i++) {
      const a = Math.max(0, i - 1) * 3, b = Math.min(r.count - 1, i + 1) * 3;
      _rbTan.set(px[b] - px[a], px[b + 1] - px[a + 1], px[b + 2] - px[a + 2]);
      _rbSide.set(_rbCam.x - px[i * 3], _rbCam.y - px[i * 3 + 1], _rbCam.z - px[i * 3 + 2]).cross(_rbTan);
      const t = r.age[i] / r.life, w = r.w0 + (r.w1 - r.w0) * Math.sqrt(t);
      _rbSide.normalize().multiplyScalar(w);
      const o = i * 6;
      P[o] = px[i * 3] - _rbSide.x; P[o + 1] = px[i * 3 + 1] - _rbSide.y; P[o + 2] = px[i * 3 + 2] - _rbSide.z;
      P[o + 3] = px[i * 3] + _rbSide.x; P[o + 4] = px[i * 3 + 1] + _rbSide.y; P[o + 5] = px[i * 3 + 2] + _rbSide.z;
      // fade in over the first few metres (no hard start at the wingtip), out with age
      const al = r.op * r.str[i] * (1 - t) * (1 - t) * Math.min(1, (r.count - 1 - i) * 0.5 + 0.15);
      // the chase camera sits inside its own trail: fade what passes right by the lens
      const cx = px[i * 3] - _rbCam.x, cy = px[i * 3 + 1] - _rbCam.y, cz = px[i * 3 + 2] - _rbCam.z;
      const near = Math.min(1, Math.max(0, (Math.sqrt(cx * cx + cy * cy + cz * cz) - 10) / 50));
      A[i * 2] = A[i * 2 + 1] = al * near;
    }
    const g = r.mesh.geometry;
    g.attributes.position.needsUpdate = true; g.attributes.aAlpha.needsUpdate = true;
    g.setDrawRange(0, (r.count - 1) * 6);
    r.mesh.visible = true;
  }
}
