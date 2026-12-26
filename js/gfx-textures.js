/* Procedural texture baker (2026-12 graphics pass). The game ships no texture assets, so tileable
   surface detail is rendered ONCE on the GPU into mipmapped, repeat-wrapped render targets and then
   sampled like ordinary textures. Every generator is periodic (noise lattices wrap with mod P), so the
   maps tile seamlessly; consumers break up repetition by sampling at two scales.
   Browser-only (needs `renderer`); the results are tagged userData.shared so disposeGroup never frees them. */
import * as THREE from '../vendor/three.module.min.js';
import { renderer } from './engine.js';

// periodic hash / value noise / fbm / worley — the shared GLSL prelude of every bake
const GFX_NOISE_GLSL = [
  'varying vec2 vUv;',
  'float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }',
  'vec2 hash22(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz) * p3.zy); }',
  'float pnoise(vec2 p, float P){',
  '  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);',
  '  float a = hash12(mod(i, P)), b = hash12(mod(i + vec2(1.0, 0.0), P)), c = hash12(mod(i + vec2(0.0, 1.0), P)), d = hash12(mod(i + vec2(1.0), P));',
  '  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);',
  '}',
  // uv in [0,1): base cells across the tile, doubling per octave (so every octave stays periodic)
  'float pfbm(vec2 uv, float base, int oct){',
  '  float s = 0.0, a = 0.5, w = 0.0, f = base;',
  '  for (int o = 0; o < 8; o++) { if (o >= oct) break; s += a * pnoise(uv * f, f); w += a; a *= 0.5; f *= 2.0; }',
  '  return s / w;',
  '}',
  'vec2 pworley(vec2 p, float P){',
  '  vec2 i = floor(p), f = fract(p); float d1 = 8.0, d2 = 8.0;',
  '  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {',
  '    vec2 g = vec2(float(x), float(y)), r = g + hash22(mod(i + g, P)) - f; float d = dot(r, r);',
  '    if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;',
  '  }',
  '  return sqrt(vec2(d1, d2));',
  '}',
].join('\n');

// terrain material heights, uv in [0,1). Each is a 0..1 "height" that both the albedo detail and the
// normal map are derived from, so light and colour agree.
const GFX_TERRAIN_GLSL = [
  'float hGrass(vec2 uv){',
  '  float clump = pfbm(uv, 8.0, 5);',
  '  float tuft = pnoise(uv * 96.0, 96.0);',
  '  float blade = pnoise(uv * 384.0, 384.0);',
  '  return clump * 0.55 + tuft * 0.27 + blade * 0.18;',
  '}',
  'float hRock(vec2 uv){',
  '  float f = pfbm(uv, 4.0, 7);',
  '  vec2 w = pworley(uv * 10.0, 10.0);',
  '  float crack = smoothstep(0.0, 0.12, w.y - w.x);',          // 0 in the cracks between plates
  '  float plate = 1.0 - w.x * 0.6;',
  '  float strata = 0.5 + 0.5 * sin((uv.y * 18.0 + f * 2.5) * 6.2831853);',
  '  return clamp(f * 0.5 + plate * 0.25 + strata * 0.12 + crack * 0.18 - 0.05, 0.0, 1.0);',
  '}',
  'float hSand(vec2 uv){',
  '  float warp = pfbm(uv, 4.0, 4);',
  '  float rip = 0.5 + 0.5 * sin((uv.x * 26.0 + uv.y * 9.0 + warp * 3.0) * 6.2831853);',
  '  rip = pow(rip, 1.6);',
  '  float grain = pnoise(uv * 512.0, 512.0);',
  '  return rip * 0.45 + pfbm(uv, 16.0, 4) * 0.35 + grain * 0.2;',
  '}',
  // ridged multifractal: sharp crests and branching gullies — erosion as seen from altitude
  'float hErode(vec2 uv){',
  '  float s = 0.0, a = 0.5, w = 1.0, f = 4.0, tot = 0.0;',
  '  for (int o = 0; o < 7; o++) {',
  '    float n = 1.0 - abs(pnoise(uv * f, f) * 2.0 - 1.0); n *= n;',
  '    s += n * a * w; tot += a; w = clamp(n * 1.6, 0.0, 1.0); a *= 0.5; f *= 2.0;',
  '  }',
  '  return s / tot;',
  '}',
  'float hSnow(vec2 uv){',
  '  return pfbm(uv, 4.0, 6) * 0.8 + pnoise(uv * 256.0, 256.0) * 0.2;',
  '}',
].join('\n');

// opts: { h: height (default square), clampT: clamp-to-edge vertically, mip: false = no mipmaps }
export function bakeTexture(size, frag, uniforms, opts) {
  const o = opts || {}, mip = o.mip !== false;
  const rt = new THREE.WebGLRenderTarget(size, o.h || size, {
    wrapS: THREE.RepeatWrapping, wrapT: o.clampT ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping,
    minFilter: mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, magFilter: THREE.LinearFilter,
    generateMipmaps: mip, depthBuffer: false, stencilBuffer: false,
  });
  rt.texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const mat = new THREE.ShaderMaterial({
    uniforms: uniforms || {}, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: GFX_NOISE_GLSL + '\n' + frag,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); quad.frustumCulled = false;
  const sc = new THREE.Scene(); sc.add(quad);
  const prev = renderer.getRenderTarget();
  renderer.setRenderTarget(rt);
  renderer.render(sc, _bakeCam || (_bakeCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)));
  renderer.setRenderTarget(prev);
  mat.dispose(); quad.geometry.dispose();
  rt.texture.userData = { shared: true };
  return rt.texture;
}
let _bakeCam = null;

/* Terrain detail set (1024² each, built on first use):
   detail: R grass, G rock, B sand, A snow — albedo luminance around 0.5
   norm1 : RG grass normal.xy, BA sand normal.xy (0.5-biased)
   norm2 : RG rock normal.xy,  BA snow normal.xy */
let TERRAIN_TEX = null;
/* CC0 photo detail (Poly Haven, packed by scripts/tex/pack_terrain.py into the same channel
   layout as the procedural bake). Loads async; the bake stands in until it arrives, and stays
   if the fetch fails (file:// or offline). cb(set) receives { detail, norm1, norm2 }. */
let _photoTex = null;
export function loadTerrainPhotos(cb) {
  if (_photoTex) { if (_photoTex.detail) cb(_photoTex); return; }
  _photoTex = {};
  const L = new THREE.TextureLoader(), names = ['detail', 'norm1', 'norm2'];
  let left = names.length;
  names.forEach(n => L.load('assets/tex/terrain_' + n + '.webp', tex => {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    tex.userData.shared = true;
    _photoTex['_' + n] = tex;
    if (--left === 0) { names.forEach(k => { _photoTex[k] = _photoTex['_' + k]; }); cb(_photoTex); }
  }, undefined, () => { left = -1; }));
}
export function terrainTextures() {
  if (TERRAIN_TEX) return TERRAIN_TEX;
  const S = 1024;
  const lum = GFX_TERRAIN_GLSL + [
    '\nvoid main(){',
    '  vec2 uv = vUv;',
    '  float g = hGrass(uv), r = hRock(uv), s = hSand(uv), n = hSnow(uv);',
    // grass: darker in the dips (self-shadowed blades), the odd dry fleck
    '  float gl = 0.30 + g * 0.6 + step(0.82, pnoise(uv * 160.0, 160.0)) * 0.12;',
    '  float rl = 0.22 + r * 0.72;',
    '  float sl = 0.42 + s * 0.3 + (pnoise(uv * 700.0, 700.0) - 0.5) * 0.16;',
    '  float nl = 0.62 + n * 0.25 + step(0.985, hash12(floor(uv * 1024.0))) * 0.2;',
    '  gl_FragColor = vec4(gl, rl, sl, nl);',
    '}'].join('\n');
  const nrm = (a, ka, b, kb) => GFX_TERRAIN_GLSL + [
    '\nuniform float px;',
    'vec2 nrmOf(float hx0, float hx1, float hy0, float hy1, float k){ return clamp(vec2(hx0 - hx1, hy0 - hy1) * k * 0.5 + 0.5, 0.0, 1.0); }',
    'void main(){',
    '  vec2 uv = vUv, dx = vec2(px, 0.0), dy = vec2(0.0, px);',
    `  vec2 A = nrmOf(${a}(uv - dx), ${a}(uv + dx), ${a}(uv - dy), ${a}(uv + dy), ${ka.toFixed(2)});`,
    `  vec2 B = nrmOf(${b}(uv - dx), ${b}(uv + dx), ${b}(uv - dy), ${b}(uv + dy), ${kb.toFixed(2)});`,
    '  gl_FragColor = vec4(A, B);',
    '}'].join('\n');
  TERRAIN_TEX = {
    detail: bakeTexture(S, lum),
    norm1: bakeTexture(S, nrm('hGrass', 22, 'hSand', 26), { px: { value: 1 / S } }),
    norm2: bakeTexture(S, nrm('hRock', 30, 'hSnow', 10), { px: { value: 1 / S } }),
    // erosion: RG normal.xy, B ridged height (albedo streaks), A unused
    erode: bakeTexture(S, GFX_TERRAIN_GLSL + [
      '\nuniform float px;',
      'void main(){',
      '  vec2 uv = vUv, dx = vec2(px, 0.0), dy = vec2(0.0, px);',
      '  float h = hErode(uv);',
      '  vec2 n = clamp(vec2(hErode(uv - dx) - hErode(uv + dx), hErode(uv - dy) - hErode(uv + dy)) * 9.0 * 0.5 + 0.5, 0.0, 1.0);',
      '  gl_FragColor = vec4(n, h, 1.0);',
      '}'].join('\n'), { px: { value: 1 / S } }),
  };
  return TERRAIN_TEX;
}
