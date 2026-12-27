/* SKYSTRIKE — markings.js: paints the squadron's colour, emblem and tail code on a jet. */
import * as THREE from '../vendor/three.module.min.js';
import { SHAPES } from './airframes.js';
import { EMBLEM_ART, squadColour, squadEmblem, squadPaint, tailCode } from './squadron.js';

/* Where the emblem and the code go: on both sides of each fin, or on top of the wings of a jet that has none.
   side, twin: a ray from the side at height y and length z (nose at -13). top: a ray from above at x and z. Then the width of the mark. */
const PLACE = {
  STD:    { side: [1.6, 9.7, 2] },
  F22:    { twin: [1.5, 7.8, 1.9] },
  F35:    { twin: [1.8, 9.1, 1.9] },
  J20:    { twin: [1.2, 10.4, 1.4] },
  SU57:   { twin: [1.15, 9.5, 1.4] },
  EFT:    { side: [2.2, 8.6, 2.2] },
  RAFALE: { side: [1.9, 9.6, 2.1] },
  TEJAS:  { side: [1.9, 8.5, 2] },
  FA18:   { twin: [1.6, 6.7, 1.9] },
  F47:    { top: [5, 5, 2.8] },
  J36:    { top: [5.4, 6, 3] },
  J50:    { top: [5.4, 5, 3] },
};
/* The drawn form of a jet has other fins than its model: there the numbers follow from its shape. */
function placeOnDrawn({ vtail: fin, wing, frontR, flat }) {
  if (!fin) {
    const mean = i => wing.reduce((sum, point) => sum + point[i], 0) / wing.length;
    return { top: [mean(0), mean(1), 2.6] };
  }
  const high = 0.52, width = fin.base + (fin.tip - fin.base) * high;
  return { [fin.type === 'single' ? 'side' : 'twin']: [frontR * flat * 0.4 + fin.h * high, fin.z + fin.sweep * high + width / 2, Math.min(width * 0.9, fin.h * 0.6)] };
}
const ray = new THREE.Raycaster(), from = new THREE.Vector3(), to = new THREE.Vector3();
function hit(meshes, x, y, z, dx, dy) {
  ray.set(from.set(x, y, z), to.set(dx, dy, 0));
  return ray.intersectObjects(meshes, false)[0]?.point;
}
/* The skin there is nearly flat, so three points on it give the plane of the mark. `side`: which half of the jet; a ray from the side
   starts at x and flies towards dx, one for a wing (no dx) comes from above. */
function mark(meshes, material, side, [a, z, size], x0 = 0, dx = 0) {
  const top = !dx, at = (u, v) => top ? hit(meshes, side * (a + u), 30, z + v, 0, -1) : hit(meshes, x0, a + u, z + v, dx, 0);
  const d = size * 0.25, o = at(0, 0), up = at(d, 0), back = at(0, d);
  if (!o || !up || !back) return null;
  const x = back.sub(o).normalize(), y = up.sub(o), n = new THREE.Vector3().crossVectors(x, y).normalize();
  if ((top ? n.y : -n.x * dx) < 0) n.negate();
  y.crossVectors(n, x).normalize();
  if (top) { y.copy(x).negate(); x.crossVectors(y, n); }       // on a wing the code is read from behind
  else x.crossVectors(y, n);
  const m = new THREE.Mesh(quad(), material);
  m.matrixAutoUpdate = false;
  m.matrix.makeBasis(x, y, n).scale(from.set(size, size * 1.25, 1)).setPosition(o.addScaledVector(n, 0.05));
  m.renderOrder = 2;
  return m;
}
let _quad;
function quad() {
  if (!_quad) { _quad = new THREE.PlaneGeometry(1, 1); _quad.userData.shared = true; }
  return _quad;
}

/* One picture for the squadron, painted again whenever something about it changes. */
let canvas, material, painted = '';
function art(light) {
  if (!canvas) {
    canvas = document.createElement('canvas'); canvas.width = 256; canvas.height = 320;
    const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
    material = new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
    material.userData.shared = map.userData.shared = true;
    Promise.resolve(document.fonts?.load('900 100px Marking')).then(() => { painted = ''; art(light); });
  }
  const ink = light ? '#26323c' : '#d5dce0', emblem = squadPaint() == null ? ink : squadColour(), key = [ink, emblem, squadEmblem(), tailCode()].join();
  if (key === painted) return material;
  painted = key;
  const x = canvas.getContext('2d');
  x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, 256, 320);
  x.fillStyle = ink; x.textAlign = 'center'; x.font = '900 150px Marking'; x.fillText(tailCode(), 128, 314);
  x.setTransform(1.8, 0, 0, 1.8, 38, 0); x.fillStyle = emblem; x.fill(new Path2D(EMBLEM_ART[squadEmblem()] || EMBLEM_ART.wings), 'evenodd');
  material.map.needsUpdate = true;
  return material;
}

/** Dresses one form of a jet: the drawn one, or the model once it has arrived. */
export function dressForSquadron(form, shape) {
  const colour = squadPaint(), meshes = [];
  let hull = 0;
  form.updateMatrixWorld(true);
  form.traverse(o => {
    if (!o.isMesh || !o.visible || o.material.transparent) return;
    meshes.push(o);
    if (/hull$/i.test(o.material.name)) hull = o.material.color.getHSL({ h: 0, s: 0, l: 0 }).l;
    if (colour != null && /accent/i.test(o.material.name)) {
      o.material = o.material.clone();
      o.material.userData.shared = false;
      o.material.color.setHex(colour);
    }
  });
  const { body } = form.userData, cfg = SHAPES[shape];   // only the drawn form has one skin for all
  if (body?.userData.tip && colour != null) {
    const { r, g, b } = new THREE.Color(colour);
    body.userData.tip.value.set(r, g, b, Math.max(...cfg.wing.map(point => point[0])) * 0.88);
  }
  const place = body ? placeOnDrawn(cfg) : PLACE[shape];
  if (!place) return;
  for (const side of [-1, 1]) {
    const material = art(hull > 0.18 || !hull), marks = place.top ? [mark(meshes, material, side, place.top)] : [mark(meshes, material, side, place.side || place.twin, side * 30, -side)];
    if (place.twin) marks.push(mark(meshes, material, side, place.twin, 0, side));
    for (const m of marks) if (m) form.add(m);
  }
}
