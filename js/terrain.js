/* Terrain mesh + material (split out of engine.js in the 2026-12 graphics pass).
   Geometry: terrainH (gameplay surface, never scaled) + the tier's visual-only terrainDetailH.
   Colour: per-vertex biome bands (paintTerrain) → material layers in the shader (grass / rock by slope /
   sand by the shore / snow above the line), each with baked tileable detail + normal maps
   (gfx-textures.js) at a near and a far scale; rock is triplanar so cliffs don't smear.
   Light: a per-vertex bake (aShade) of horizon ambient occlusion (valleys and gullies darken) and
   long-range sun visibility (ridges cast shadows kilometres long, far past the shadow map's reach).
   The sun term is re-baked when the time of day moves the sun (bakeTerrainSun). */
import * as THREE from '../vendor/three.module.min.js';
import { biomeFor, clamp, GROUNDOBJ_WATER_MARGIN, SEA_LEVEL_Y, TERRAIN_MAX_H, TERRAIN_TIER, terrainDetailH, terrainH, valueNoise2 } from './core.js';
import { arenaBiome, gfxTier, scene, TERRAIN_SIZE, timeOfDay } from './engine.js';
import { loadTerrainPhotos, terrainTextures } from './gfx-textures.js';
import { atmoUniforms, TODS } from './atmosphere.js';

// Build the displaced+coloured terrain geometry for a tier cfg. Returns a fresh BufferGeometry.
function buildTerrainGeo(cfg) {
  const SEG = cfg.seg;
  const geo = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, SEG, SEG);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const normals = new Float32Array(pos.count * 3), E = 14;
  const H = cfg.detailAmp > 0 ? (x, z) => terrainH(x, z) + terrainDetailH(x, z, cfg) : terrainH;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    pos.setY(i, H(x, z));
    const dhx = (H(x + E, z) - H(x - E, z)) / (2 * E);
    const dhz = (H(x, z + E) - H(x, z - E)) / (2 * E);
    const inv = 1 / Math.hypot(dhx, 1, dhz);
    normals[i * 3] = -dhx * inv; normals[i * 3 + 1] = inv; normals[i * 3 + 2] = -dhz * inv;
  }
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('aShade', new THREE.BufferAttribute(new Float32Array(pos.count * 2).fill(1), 2));
  geo.userData.grid = terrainGrid(pos, SEG);
  geo.setAttribute('aTerr', new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2));
  bakeTerrainAO(geo);
  bakeTerrainSun(geo);
  paintTerrain(geo, biomeFor(arenaBiome));
  return geo;
}

// aTerr.x = curvature (+ valley / gully, − ridge / spur), from a 2-scale Laplacian of the height grid —
// the shader greens and darkens the gullies and bares rock on the spurs, which is what reads as erosion
// from altitude. aTerr.y = forest cover, the same noise field planGroundObjects plants trees in, so the
// dark canopy tint and the actual trees agree. Biome-dependent (tree line, density): re-run on biome swap.
function bakeTerrainShape(geo, B) {
  const G = geo.userData.grid; if (!G) return;
  const N = G.N, h = G.h, a = geo.attributes.aTerr.array, half = TERRAIN_SIZE / 2;
  const treeLine = Math.min(B.snowLine + 60, 700), dens = Math.min(1, B.treeMul);
  const at = (x, z) => h[clamp(z, 0, N - 1) * N + clamp(x, 0, N - 1)];
  for (let gz = 0; gz < N; gz++) for (let gx = 0; gx < N; gx++) {
    const h0 = at(gx, gz);
    const l1 = (at(gx - 1, gz) + at(gx + 1, gz) + at(gx, gz - 1) + at(gx, gz + 1)) * 0.25 - h0;
    const l3 = (at(gx - 3, gz) + at(gx + 3, gz) + at(gx, gz - 3) + at(gx, gz + 3) + at(gx - 2, gz - 2) + at(gx + 2, gz + 2) + at(gx - 2, gz + 2) + at(gx + 2, gz - 2)) * 0.125 - h0;
    const i = G.idx[gz * N + gx];
    a[i * 2] = clamp((l1 * 0.6 + l3 * 0.4) / 18, -1, 1);
    const x = gx * G.cell - half, z = gz * G.cell - half;
    const n = valueNoise2(x * 0.0011 + 3.3, z * 0.0011 - 8.1);
    const f = clamp((n + 0.3) / 0.35, 0, 1) * (h0 > GROUNDOBJ_WATER_MARGIN + 6 ? 1 : 0) * clamp((treeLine - h0) / 80, 0, 1);
    a[i * 2 + 1] = f * dens;
  }
  geo.attributes.aTerr.needsUpdate = true;
}

// height grid in (gx, gz) order + the vertex index of each cell, independent of PlaneGeometry's winding
function terrainGrid(pos, SEG) {
  const N = SEG + 1, cell = TERRAIN_SIZE / SEG, half = TERRAIN_SIZE / 2;
  const h = new Float32Array(N * N), idx = new Int32Array(N * N);
  for (let i = 0; i < pos.count; i++) {
    const gx = Math.round((pos.getX(i) + half) / cell), gz = Math.round((pos.getZ(i) + half) / cell);
    const k = gz * N + gx; h[k] = Math.max(pos.getY(i), SEA_LEVEL_Y); idx[k] = i;
  }
  return { N, cell, h, idx };
}

// horizon AO: for 8 directions, the steepest rise within ~2 km; occlusion = mean sine of that angle
function bakeTerrainAO(geo) {
  const G = geo.userData.grid, N = G.N, h = G.h, sh = geo.attributes.aShade.array;
  const DIRS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]], STEPS = [1, 2, 3, 5, 8, 13, 21, 32];
  for (let gz = 0; gz < N; gz++) for (let gx = 0; gx < N; gx++) {
    const k = gz * N + gx, h0 = h[k];
    let occ = 0;
    for (let d = 0; d < 8; d++) {
      const dx = DIRS[d][0], dz = DIRS[d][1], len = (dx && dz ? 1.4142 : 1) * G.cell;
      let best = 0;
      for (let s = 0; s < STEPS.length; s++) {
        const x = gx + dx * STEPS[s], z = gz + dz * STEPS[s];
        if (x < 0 || z < 0 || x >= N || z >= N) break;
        const t = (h[z * N + x] - h0) / (STEPS[s] * len);
        if (t > best) best = t;
      }
      occ += best / Math.sqrt(1 + best * best);   // sin(atan(t))
    }
    sh[G.idx[k] * 2] = clamp(1 - (occ / 8) * 1.35, 0.35, 1);
  }
  geo.attributes.aShade.needsUpdate = true;
}

// sun visibility: march toward the sun over the grid; soft penumbra from the closest angular miss
export function bakeTerrainSun(geo) {
  if (!geo || !geo.userData.grid) return;
  const G = geo.userData.grid, N = G.N, h = G.h, sh = geo.attributes.aShade.array;
  const T = TODS[timeOfDay];
  const sx = 0.5, sz = 0.35, sy = T.sunY, hl = Math.hypot(sx, sz);
  const ux = sx / hl, uz = sz / hl, tanE = sy / hl;   // per horizontal metre the ray climbs tanE
  const STEP = 1.0, MAXS = 70;
  for (let gz = 0; gz < N; gz++) for (let gx = 0; gx < N; gx++) {
    const k = gz * N + gx, h0 = h[k] + 3;
    let minK = 1;
    for (let s = 1; s <= MAXS; s++) {
      const d = s * STEP, x = Math.round(gx + ux * d), z = Math.round(gz + uz * d);
      if (x < 0 || z < 0 || x >= N || z >= N) break;
      const dist = d * G.cell, ray = h0 + dist * tanE;
      const kk = (ray - h[z * N + x]) / dist;
      if (kk < minK) minK = kk;
      if (ray > TERRAIN_MAX_H) break;
    }
    const t = clamp((minK + 0.04) / 0.08, 0, 1);
    sh[G.idx[k] * 2 + 1] = t * t * (3 - 2 * t);
  }
  geo.attributes.aShade.needsUpdate = true;
}

const _tc = { low: new THREE.Color(), mid: new THREE.Color(), high: new THREE.Color() };
const terrainU = {
  sandCol: { value: new THREE.Color() }, rockCol: { value: new THREE.Color() }, snowCol: { value: new THREE.Color() }, snowLine: { value: 99999 }, canopyCol: { value: new THREE.Color() },
  tDetail: { value: null }, tNorm1: { value: null }, tNorm2: { value: null }, tErode: { value: null },
};
export function paintTerrain(geo, B) {
  const pos = geo.attributes.position;
  bakeTerrainShape(geo, B);
  terrainU.canopyCol.value.setHex(B.canopy);
  _tc.low.setHex(B.low); _tc.mid.setHex(B.mid); _tc.high.setHex(B.high);
  terrainU.sandCol.value.setHex(B.sand); terrainU.rockCol.value.setHex(B.rock); terrainU.snowCol.value.setHex(B.snow);
  terrainU.snowLine.value = B.snowLine;
  let col = geo.attributes.color;
  if (!col) { col = new THREE.BufferAttribute(new Float32Array(pos.count * 3), 3); geo.setAttribute('color', col); }
  const colors = col.array, c = new THREE.Color();
  const ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), h = pos.getY(i);
    const n1 = valueNoise2(x * 0.004 + 1.3, z * 0.004 - 2.9);
    c.copy(_tc.low).lerp(_tc.mid, ss(30, 330, h + n1 * 70));
    c.lerp(_tc.high, ss(330, 640, h + n1 * 90));
    const j = 1 + n1 * 0.06;
    colors[i * 3] = c.r * j; colors[i * 3 + 1] = c.g * j; colors[i * 3 + 2] = c.b * j;
  }
  col.needsUpdate = true;
}

const TERRAIN_FRAG_COMMON = [
  '#include <common>',
  'varying vec3 vWPos; varying vec3 vWNrm; varying vec2 vShade; varying vec2 vTerr;',
  'uniform vec3 canopyCol;',
  'uniform vec3 sandCol; uniform vec3 rockCol; uniform vec3 snowCol; uniform float snowLine;',
  '#ifdef TERRAIN_TEX',
  'uniform sampler2D tDetail; uniform sampler2D tNorm1; uniform sampler2D tNorm2; uniform sampler2D tErode;',
  '#endif',
  'float thash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
  'float tnoise(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); vec2 u = f*f*(3.0-2.0*f);',
  '  return mix(mix(thash(i), thash(i+vec2(1,0)), u.x), mix(thash(i+vec2(0,1)), thash(i+vec2(1,1)), u.x), u.y); }',
  'float tfbm(vec2 p){ return 0.55*tnoise(p) + 0.28*tnoise(p*2.7) + 0.17*tnoise(p*6.1); }',
].join('\n');

// layer weights are main-scope so the normal stage (after color_fragment) can reuse them
const TERRAIN_FRAG_COLOR = [
  '#include <color_fragment>',
  'float camD = length(cameraPosition - vWPos);',
  'vec3 tN = normalize(vWNrm);',
  'float edgeN = tfbm(vWPos.xz * 0.012) - 0.5;',
  'float macro = tfbm(vWPos.xz * 0.0014);',
  'float slope = 1.0 - tN.y;',
  'float curv = vTerr.x;',
  'float wRock = smoothstep(0.10, 0.30, slope + edgeN * 0.08 + max(-curv, 0.0) * 0.12) * 0.92;',
  'float wSand = (1.0 - smoothstep(3.0, 18.0 + edgeN * 14.0, vWPos.y)) * 0.95 * (1.0 - wRock * 0.6);',
  'float wSnow = smoothstep(snowLine - 30.0, snowLine + 60.0, vWPos.y + edgeN * 90.0 + curv * 60.0) * (1.0 - smoothstep(0.16, 0.40, slope - curv * 0.12));',
  'float wGrass = (1.0 - wRock) * (1.0 - wSand) * (1.0 - wSnow);',
  '#ifdef TERRAIN_TEX',
  'float nearK = 1.0 - smoothstep(200.0, 1600.0, camD);',
  'vec2 uvN = vWPos.xz / 21.0, uvF = vWPos.xz / 173.0;',
  'vec4 detF = texture2D(tDetail, uvF);',
  'vec4 det = mix(detF, mix(detF, texture2D(tDetail, uvN), 0.7), nearK);',
  // rock is triplanar at ~32 m (cliffs would stretch a top-down map)
  'vec3 tw = pow(abs(tN), vec3(4.0)); tw /= (tw.x + tw.y + tw.z);',
  'vec2 ruX = vWPos.zy / 32.0, ruY = vWPos.xz / 32.0, ruZ = vWPos.xy / 32.0;',
  'float rockL = texture2D(tDetail, ruX).g * tw.x + texture2D(tDetail, ruY).g * tw.y + texture2D(tDetail, ruZ).g * tw.z;',
  'rockL = mix(rockL, texture2D(tDetail, ruY * 0.13).g, 0.35);',
  '#else',
  'float dd = tfbm(vWPos.xz * 0.035);',
  'vec4 det = vec4(0.5 + (dd - 0.5) * 0.6); float rockL = det.g;',
  '#endif',
  // erosion: ridged relief on the mountains (two scales), stronger with height and slope
  'float wErode = clamp(smoothstep(40.0, 420.0, vWPos.y) * 0.8 + slope * 1.6, 0.0, 1.0);',
  '#ifdef TERRAIN_TEX',
  'vec4 erA = texture2D(tErode, vWPos.xz / 1900.0), erB = texture2D(tErode, vWPos.xz / 610.0 + 0.37);',
  'float eH = erA.b * 0.6 + erB.b * 0.4;',
  'wRock = clamp(wRock + (eH - 0.42) * 1.4 * wErode * (1.0 - wSand), 0.0, 1.0);',
  'wSnow *= clamp(1.0 - (eH - 0.5) * 1.6 * wErode * smoothstep(0.08, 0.3, slope), 0.0, 1.0);',
  'wGrass = (1.0 - wRock) * (1.0 - wSand) * (1.0 - wSnow);',
  '#endif',
  // satellite-true greens: pull the vertex band toward a muted olive, vary hue in km-scale patches
  'float patchN = tfbm(vWPos.xz * 0.00045 + 7.1);',
  'vec3 vb = diffuseColor.rgb;',
  'vb = mix(vec3(dot(vb, vec3(0.299, 0.587, 0.114))), vb, 0.45) * 0.6;',
  'vb *= mix(vec3(1.06, 1.0, 0.82), vec3(0.88, 1.0, 1.04), patchN);',
  // 100–600 m land-use patchwork: dry meadows, lush hollows, bare dirt (breaks the "felt" look from altitude)
  'float midN = tfbm(vWPos.xz * 0.0042 + 3.3), fieldN = tfbm(vWPos.xz * 0.011 + 9.7);',
  'vb *= 0.78 + midN * 0.5;',
  'vb = mix(vb, vec3(dot(vb, vec3(0.33))) * vec3(1.25, 1.08, 0.72), smoothstep(0.55, 0.75, fieldN) * 0.55);',
  'vb = mix(vb, vb * vec3(0.95, 0.82, 0.62) + vec3(0.03, 0.02, 0.0), smoothstep(0.68, 0.82, midN) * 0.5);',
  'diffuseColor.rgb = vb;',
  'vec3 baseCol = diffuseColor.rgb * (0.2 + det.r * 1.35);',
  'vec3 rockC = rockCol * (0.45 + rockL * 1.05);',
  'vec3 sandC = sandCol * (0.45 + det.b * 0.95);',
  'vec3 snowC = snowCol * 0.8 * (0.45 + det.a * 0.72);',
  // gullies hold water: lusher, darker; spurs dry out and pale
  'baseCol *= mix(vec3(1.0), curv > 0.0 ? vec3(0.78, 0.9, 0.74) : vec3(1.12, 1.08, 0.96), abs(curv) * 0.8);',
  // forest canopy: dark, crown-mottled
  '#ifdef TERRAIN_TEX',
  'float crowns = texture2D(tDetail, vWPos.xz / 47.0).r;',
  '#else',
  'float crowns = 0.5;',
  '#endif',
  'float wForest = smoothstep(0.15, 0.6, vTerr.y + (macro - 0.5) * 0.3) * (1.0 - wRock) * (1.0 - wSand);',
  'baseCol = mix(baseCol, canopyCol * 0.62 * (0.5 + crowns * 0.8), wForest * 0.9);',
  'diffuseColor.rgb = baseCol;',
  'diffuseColor.rgb = mix(diffuseColor.rgb, rockC, wRock);',
  'diffuseColor.rgb = mix(diffuseColor.rgb, sandC, wSand);',
  'diffuseColor.rgb = mix(diffuseColor.rgb, snowC, wSnow);',
  'diffuseColor.rgb *= mix(1.0, 0.80 + macro * 0.38, 1.0 - wSnow * 0.7);',
  // wet sand darkens just above the waterline
  'diffuseColor.rgb *= 1.0 - (1.0 - smoothstep(-8.0, 2.5, vWPos.y)) * 0.35;',
].join('\n');

const TERRAIN_FRAG_NORMAL = [
  '#include <normal_fragment_maps>',
  '#ifdef TERRAIN_TEX',
  '{',
  '  float nk = 0.35 + 0.65 * nearK;',
  '  vec4 n1 = mix(texture2D(tNorm1, uvF), texture2D(tNorm1, uvN), nearK * 0.75) * 2.0 - 1.0;',
  '  vec2 rX = texture2D(tNorm2, ruX).rg * 2.0 - 1.0, rY = texture2D(tNorm2, ruY).rg * 2.0 - 1.0, rZ = texture2D(tNorm2, ruZ).rg * 2.0 - 1.0;',
  '  vec2 sN = mix(texture2D(tNorm2, uvF).ba, texture2D(tNorm2, uvN).ba, nearK) * 2.0 - 1.0;',
  // each projection plane maps its uv axes back onto world axes
  '  vec3 rock = vec3(0.0, rX.y, rX.x) * tw.x + vec3(rY.x, 0.0, rY.y) * tw.y + vec3(rZ.x, rZ.y, 0.0) * tw.z;',
  '  vec3 soft = vec3(n1.x, 0.0, n1.y) * wGrass + vec3(n1.z, 0.0, n1.w) * wSand + vec3(sN.x, 0.0, sN.y) * wSnow;',
  '  vec2 eN = (erA.rg * 2.0 - 1.0) * 0.6 + (erB.rg * 2.0 - 1.0) * 0.4;',
  '  vec3 Nw = normalize(tN + (soft * 0.9 + rock * wRock * 1.4) * nk + vec3(eN.x, 0.0, eN.y) * wErode * 1.3);',
  '  normal = normalize((viewMatrix * vec4(Nw, 0.0)).xyz);',
  '}',
  '#endif',
].join('\n');

// baked AO darkens ambient + a little of the direct; the far sun shadow only gates the direct sun
const TERRAIN_FRAG_LIGHT = [
  '#include <lights_fragment_end>',
  'reflectedLight.indirectDiffuse *= vShade.x;',
  'reflectedLight.directDiffuse *= mix(1.0, vShade.x, 0.35) * mix(0.0, 1.0, vShade.y);',
  'reflectedLight.directSpecular *= vShade.y;',
].join('\n');

/** @type {THREE.Mesh | null} */
export let terrainMesh = null;
export let terrainTierBuilt = null;
function terrainCfg() { return TERRAIN_TIER[gfxTier] || TERRAIN_TIER.low; }
function terrainUsesTex() { return gfxTier !== 'low'; }
export function buildTerrain() {
  const geo = buildTerrainGeo(terrainCfg());
  terrainTierBuilt = gfxTier;
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0, roughness: 0.93 });
  setTerrainTexDefine(mat);
  mat.onBeforeCompile = (sh) => {
    atmoUniforms(sh);
    Object.assign(sh.uniforms, terrainU);   // shared uniform objects → biome swaps need no recompile
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aShade; attribute vec2 aTerr;\nvarying vec3 vWPos; varying vec3 vWNrm; varying vec2 vShade; varying vec2 vTerr;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWPos = (modelMatrix * vec4(position, 1.0)).xyz; vWNrm = normal; vShade = aShade; vTerr = aTerr;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', TERRAIN_FRAG_COMMON)
      .replace('#include <color_fragment>', TERRAIN_FRAG_COLOR)
      .replace('#include <normal_fragment_maps>', TERRAIN_FRAG_NORMAL)
      .replace('#include <lights_fragment_end>', TERRAIN_FRAG_LIGHT);
  };
  terrainMesh = new THREE.Mesh(geo, mat);
  terrainMesh.receiveShadow = true;
  terrainMesh.castShadow = true;
  scene.add(terrainMesh);
}
function setTerrainTexDefine(mat) {
  const on = terrainUsesTex();
  if (on && !terrainU.tDetail.value) {
    const T = terrainTextures();
    terrainU.tDetail.value = T.detail; terrainU.tNorm1.value = T.norm1; terrainU.tNorm2.value = T.norm2; terrainU.tErode.value = T.erode;
    loadTerrainPhotos(P => { terrainU.tDetail.value = P.detail; terrainU.tNorm1.value = P.norm1; terrainU.tNorm2.value = P.norm2; });
  }
  const had = !!(mat.defines && mat.defines.TERRAIN_TEX);
  mat.defines = on ? { TERRAIN_TEX: '' } : {};
  if (had !== on) mat.needsUpdate = true;
}
export function retuneTerrain() {
  if (!terrainMesh) return;
  setTerrainTexDefine(terrainMesh.material);
  if (terrainTierBuilt === gfxTier) return;
  const old = terrainMesh.geometry;
  terrainMesh.geometry = buildTerrainGeo(terrainCfg());
  if (old && old.dispose) old.dispose();
  terrainTierBuilt = gfxTier;
}
