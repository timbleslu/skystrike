/* Flipbook sprites from assets/fx (rendered in Blender, see assets/MANIFEST.json "fx").
   Each pooled sprite owns a clone of the atlas texture (clones share the GPU image) so it can
   show its own frame. Until an atlas has loaded, flipReady() is false and callers keep their
   procedural fallback. Browser-only. */
import * as THREE from '../vendor/three.module.min.js';
import { PARTICLE_POOL } from './effects.js';
export const FLIPBOOKS = {
  explosion: { file: 'assets/fx/explosion_8x8.webp', cols: 8, rows: 8, frames: 64, premul: true },
  smoke:     { file: 'assets/fx/smoke_8x8.webp', cols: 8, rows: 8, frames: 64 },
  flak:      { file: 'assets/fx/flak_4x4.webp', cols: 4, rows: 4, frames: 16 },
  splash:    { file: 'assets/fx/splash_4x4.webp', cols: 4, rows: 4, frames: 16, bottom: true },
};
export function loadFlipbooks() {
  const L = new THREE.TextureLoader();
  Object.keys(FLIPBOOKS).forEach(k => {
    const F = FLIPBOOKS[k];
    if (F.tex) return;
    F.tex = L.load(F.file, () => { F.ready = true; });
    F.tex.colorSpace = THREE.SRGBColorSpace;
    F.tex.userData.shared = true;
  });
}
export function flipReady(name) { return !!FLIPBOOKS[name].ready; }
export function flipSprite(name, op, rot) {
  const F = FLIPBOOKS[name], key = 'flip:' + name, free = PARTICLE_POOL[key];
  let s = free && free.pop();
  if (!s) {
    const map = F.tex.clone();
    map.repeat.set(1 / F.cols, 1 / F.rows); map.userData.shared = true;
    const mat = new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, fog: !F.premul });
    // premultiplied atlas: fireball light adds, its smoke still occludes
    if (F.premul) { mat.blending = THREE.CustomBlending; mat.blendSrc = THREE.OneFactor; mat.blendDst = THREE.OneMinusSrcAlphaFactor; }
    s = new THREE.Sprite(mat); s.userData.pool = key;
  }
  s.material.color.setHex(0xffffff); s.material.opacity = op; s.material.rotation = rot || 0;
  setFlipFrame(s, name, 0);
  return s;
}
export function setFlipFrame(s, name, f) {
  const F = FLIPBOOKS[name], c = f % F.cols, r = (f / F.cols) | 0;
  s.material.map.offset.set(c / F.cols, 1 - (r + 1) / F.rows);   // frames run left→right, top→bottom
}
