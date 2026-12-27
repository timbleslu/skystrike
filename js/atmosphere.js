/* Atmosphere (2026-12 graphics pass): one physical sky that the haze and the light are derived from.
   - The sky dome is a baked equirect texture: single-scattering Rayleigh + Mie + ozone (GLSL twin of
     core.js atmoScatter), re-baked only when the sun moves (time of day). The sun disc is drawn live.
   - Each time of day's colours (zenith, horizon, fog, sun light) are DERIVED from the same model
     (core.js skyPalette), so the horizon the land fades into is the horizon you see.
   - Fog is rewritten globally (ShaderChunk): exponential HEIGHT fog (thin up high, thick in the valleys
     and along low horizon rays) with a sun-facing in-scatter lobe — aerial perspective, not a grey wall.
     The extra fog uniforms are shared objects attached to every material by a prototype onBeforeCompile
     hook; a material that never gets them reads zeros and degrades to plain height-less fog. */
import * as THREE from '../vendor/three.module.min.js';
import { ATMO, clamp, skyPalette } from './core.js';
import { hemiLight, scene } from './engine.js';
import { bakeTexture } from './gfx-textures.js';

export const TODS = [
  // intensities are physical-light scaled (useLegacyLights = false ≈ legacy × π); fog matches the horizon
  // haze so distant land dissolves into the sky; seaK dims the biome's water colour for the light level
  { key: 'DAY',  top: 0x2a5fa8, hor: 0xa4c6d8, bot: 0x6e98ae, fog: 0x98b9cb, sun: 0xfff0d6, sunI: 4.2, amb: 0.95, hemi: 0.75, rim: 1.25, stars: 0.0,  disc: 0xfff3d0, sunY: 0.55, seaK: 1.0 },
  { key: 'DUSK', top: 0x243268, hor: 0xf09a5a, bot: 0x6a4458, fog: 0x9a6a66, sun: 0xffb060, sunI: 3.6, amb: 0.7, hemi: 0.6, rim: 1.1, stars: 0.35, disc: 0xffcf88, sunY: 0.075, seaK: 0.55 },
  { key: 'NIGHT', top: 0x02040f, hor: 0x142440, bot: 0x070d1c, fog: 0x0f1a2e, sun: 0x9fb6ff, sunI: 1.7, amb: 0.55, hemi: 0.5, rim: 0.95, stars: 1.0, disc: 0xcdd8ff, sunY: 0.6, seaK: 0.15 },
];
export let skyMat;
export const SKY_SCALE = 16;   // baked radiance is stored as sqrt(L / SKY_SCALE) in 8 bits
const SKY_EXPOSURE = 0.85;
// single scattering misses the blue multiple-scatter fill, which leaves the horizon a faint green-cyan;
// this white balance (applied to the bake and to every derived colour) puts it back to blue-white
const SKY_WB = [0.9, 0.93, 1.14];
const FOG_FALLOFF = 1 / 2200;   // height-fog scale height (m)

const SKY_ATMO_GLSL = [
  'uniform vec3 sunDir; uniform float sunI; uniform vec3 tint;',
  'const float Re = 6360e3, Ra = 6420e3, Hr = 7994.0, Hm = 1200.0, bM = 3.996e-6, bMe = 4.4e-6, g = 0.8;',
  'const vec3 bR = vec3(5.802e-6, 13.558e-6, 33.1e-6), bO = vec3(0.650e-6, 1.881e-6, 0.085e-6);',
  'float farHit(vec3 o, vec3 d, float R){ float b = dot(o, d), c = dot(o, o) - R * R, k = b * b - c; return k < 0.0 ? -1.0 : -b + sqrt(k); }',
  'float nearHit(vec3 o, vec3 d, float R){ float b = dot(o, d), c = dot(o, o) - R * R, k = b * b - c; if (k < 0.0) return -1.0; float t = -b - sqrt(k); return t > 0.0 ? t : -1.0; }',
  'float ozone(float h){ return max(0.0, 1.0 - abs(h - 25000.0) / 15000.0); }',
  'vec3 scatter(vec3 d){',
  '  vec3 o = vec3(0.0, Re + 500.0, 0.0);',
  '  float tMax = farHit(o, d, Ra), tg = nearHit(o, d, Re); if (tg > 0.0) tMax = tg;',
  '  float mu = dot(d, sunDir);',
  '  float pR = 3.0 / (16.0 * 3.14159265) * (1.0 + mu * mu);',
  '  float pM = 3.0 / (8.0 * 3.14159265) * ((1.0 - g * g) * (1.0 + mu * mu)) / ((2.0 + g * g) * pow(1.0 + g * g - 2.0 * g * mu, 1.5));',
  '  vec3 sR = vec3(0.0), sM = vec3(0.0); float oR = 0.0, oM = 0.0, oO = 0.0;',
  '  for (int i = 0; i < 24; i++) {',
  '    float u0 = float(i) / 24.0, u1 = float(i + 1) / 24.0, um = (float(i) + 0.5) / 24.0;',
  '    float seg = tMax * (u1 * u1 - u0 * u0), t = tMax * um * um;',
  '    vec3 p = o + d * t; float h = length(p) - Re;',
  '    float hr = exp(-h / Hr) * seg, hm = exp(-h / Hm) * seg;',
  '    oR += hr; oM += hm; oO += ozone(h) * seg;',
  '    if (nearHit(p, sunDir, Re) > 0.0) continue;',
  '    float tl = farHit(p, sunDir, Ra), sl = tl / 8.0, lR = 0.0, lM = 0.0, lO = 0.0;',
  '    for (int j = 0; j < 8; j++) { vec3 q = p + sunDir * ((float(j) + 0.5) * sl); float hh = length(q) - Re; lR += exp(-hh / Hr) * sl; lM += exp(-hh / Hm) * sl; lO += ozone(hh) * sl; }',
  '    vec3 a = exp(-(bR * (oR + lR) + bMe * 1.1 * (oM + lM) + bO * (oO + lO)));',
  '    sR += a * hr; sM += a * hm;',
  '  }',
  '  return sunI * (sR * bR * pR + sM * bM * pM);',
  '}',
  'void main(){',
  '  float phi = (vUv.x - 0.5) * 6.2831853, th = (vUv.y - 0.5) * 3.14159265;',
  '  vec3 d = vec3(cos(phi) * cos(th), sin(th), sin(phi) * cos(th));',
  `  vec3 L = scatter(d) * tint * vec3(${SKY_WB.join(', ')});`,
  `  gl_FragColor = vec4(sqrt(clamp(L / ${SKY_SCALE.toFixed(1)}, 0.0, 1.0)), 1.0);`,
  '}',
].join('\n');

/** The sky of each time of day, painted when it is first needed: the menus and the fight often have different ones. @type {Record<string, THREE.Texture>} */
const skyTextures = {};
function skyTexture(T, sunDir) {
  const night = T.key === 'NIGHT';
  return skyTextures[T.key] ||= bakeTexture(512, SKY_ATMO_GLSL, {
    sunDir: { value: sunDir.clone() }, sunI: { value: night ? ATMO.sunI * 0.004 : ATMO.sunI },
    tint: { value: night ? new THREE.Vector3(0.55, 0.7, 1.25) : new THREE.Vector3(1, 1, 1) },
  }, { h: 256, clampT: true, mip: false });
}

export function buildSky() {
  const geo = new THREE.SphereGeometry(22000, 32, 24);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: {
      top: { value: new THREE.Color(0x081230) }, bot: { value: new THREE.Color(0x1d4a63) }, hor: { value: new THREE.Color(0x2a6a7a) },
      sunDir: { value: new THREE.Vector3(0.5, 1.0, 0.35).normalize() }, sunCol: { value: new THREE.Color(0xfff3d0) }, scatter: { value: 1.0 },
      overcast: { value: 0 }, ocCol: { value: new THREE.Color(0x8a9099) },
      skyTex: { value: null }, skyGain: { value: SKY_EXPOSURE }, sunDisc: { value: 1 }, nightFloor: { value: 0 },
    },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: [
      'varying vec3 vP; uniform vec3 top; uniform vec3 bot; uniform vec3 hor;',
      'uniform vec3 sunDir; uniform vec3 sunCol; uniform float scatter; uniform float overcast; uniform vec3 ocCol;',
      'uniform sampler2D skyTex; uniform float skyGain; uniform float sunDisc; uniform float nightFloor;',
      'void main(){',
      '  vec3 d = normalize(vP);',
      '  float h = d.y;',
      '  vec2 uv = vec2(atan(d.z, d.x) / 6.2831853 + 0.5, asin(clamp(h, -1.0, 1.0)) / 3.14159265 + 0.5);',
      `  vec3 t = texture2D(skyTex, uv).rgb; vec3 c = t * t * ${SKY_SCALE.toFixed(1)} * skyGain;`,
      // night: the moon-lit scatter is faint; keep an airglow gradient under the stars
      '  c += nightFloor * (h > 0.0 ? mix(hor, top, pow(h, 0.55)) : mix(hor, bot, pow(-h, 0.7)));',
      // the sun disc (limb-darkened) and a tight corona; the wide aureole is already in the bake
      '  float mu = dot(d, sunDir);',
      '  float disc = smoothstep(0.999905, 0.99994, mu);',
      '  float limb = sqrt(max(0.0, 1.0 - (1.0 - mu) / 0.00006));',
      '  c += sunCol * (disc * (0.55 + 0.45 * limb) * 60.0 + pow(max(mu, 0.0), 900.0) * 6.0) * sunDisc * scatter * (1.0 - overcast);',
      // overcast: a flat grey lid, a touch darker overhead and brightest just above the horizon, sun hidden
      '  vec3 oc = ocCol * mix(1.06, 0.72, smoothstep(0.0, 0.6, h)) * (h < 0.0 ? 0.9 : 1.0);',
      '  c = mix(c, oc, overcast);',
      '  c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;',
      '  gl_FragColor = vec4(c, 1.0);',
      '  #include <tonemapping_fragment>',
      '  #include <colorspace_fragment>',
      '}',
    ].join('\n'),
  });
  scene.add(new THREE.Mesh(geo, mat));
  skyMat = mat;
}

/* ---- time-of-day colours from the model ---- */
const _todBase = TODS.map(T => Object.assign({}, T));   // hand-tuned originals (night keeps most of them)
function _linHex(rgb, k) {
  const c = new THREE.Color(); c.setRGB(Math.min(1, rgb[0] * k * SKY_WB[0]), Math.min(1, rgb[1] * k * SKY_WB[1]), Math.min(1, rgb[2] * k * SKY_WB[2]));
  return c.getHex();
}
function _norm1(rgb) { const m = Math.max(rgb[0], rgb[1], rgb[2]) || 1; return [rgb[0] / m, rgb[1] / m, rgb[2] / m]; }
export function todSunDir(T, out) { return (out || new THREE.Vector3()).set(0.5, T.sunY, 0.35).normalize(); }
/** The sky by time of day. @type {Record<string, ReturnType<typeof skyPalette>>} */
const skies = {};
// fills each TOD's colour fields from the atmosphere (night: moon-lit, mostly the hand palette)
export function deriveTodColors() {
  for (let i = 0; i < TODS.length; i++) {
    const T = TODS[i], B = _todBase[i], s = todSunDir(T).toArray();
    const night = T.key === 'NIGHT';
    const P = skyPalette(s, night ? ATMO.sunI * 0.004 : ATMO.sunI);
    skies[T.key] = P;
    if (night) continue;
    const k = SKY_EXPOSURE;
    T.top = _linHex(P.zenith, k);
    T.hor = _linHex(P.horizon, k);
    T.bot = _linHex(P.horizon, k * 0.55);
    T.fog = _linHex(P.horizon, k);
    const sn = _norm1(P.sun);
    T.sun = _linHex(sn, 1);
    T.disc = _linHex(sn, 1);
    // dimmer, redder sun as it sinks (relative to the noon transmittance the base intensity assumed)
    const lum = P.sun[0] * 0.2126 + P.sun[1] * 0.7152 + P.sun[2] * 0.0722;
    T.sunI = B.sunI * clamp(lum / 0.82, 0.35, 1.1);
  }
}

// per-TOD sky refresh, called from applyTimeOfDay
export const _fogSun = { col: { value: new THREE.Color(0, 0, 0) }, dir: { value: new THREE.Vector3(0, 1, 0) }, falloff: { value: FOG_FALLOFF } };
export function applyAtmosphere(T) {
  if (!skyMat) return;
  const night = T.key === 'NIGHT';
  const sd = todSunDir(T);
  skyMat.uniforms.skyTex.value = skyTexture(T, sd);
  skyMat.uniforms.sunDir.value.copy(sd);
  skyMat.uniforms.nightFloor.value = night ? 1 : 0;
  skyMat.uniforms.sunDisc.value = night ? 0.08 : 1;
  const P = skies[T.key];
  if (P && !night) {
    const k = SKY_EXPOSURE;
    const w = SKY_WB;
    _fogSun.col.value.setRGB(Math.max(0, P.horizonSun[0] - P.horizon[0]) * k * w[0], Math.max(0, P.horizonSun[1] - P.horizon[1]) * k * w[1], Math.max(0, P.horizonSun[2] - P.horizon[2]) * k * w[2]);
    if (hemiLight) { const m = _norm1(P.mid); hemiLight.color.setRGB(m[0], m[1], m[2]); }
  } else {
    _fogSun.col.value.setRGB(0, 0, 0);
    if (hemiLight) hemiLight.color.setHex(0x9fc0ff);
  }
  _fogSun.dir.value.copy(sd);
}

/* ---- global fog rewrite ---- */
export function installAtmosphereFog() {
  const C = THREE.ShaderChunk;
  C.fog_pars_vertex = '#ifdef USE_FOG\n  varying float vFogDepth;\n  varying vec3 vFogRay;\n#endif';
  C.fog_vertex = '#ifdef USE_FOG\n  vFogDepth = - mvPosition.z;\n  vFogRay = mvPosition.xyz * mat3( viewMatrix );\n#endif';
  C.fog_pars_fragment = [
    '#ifdef USE_FOG',
    '  uniform vec3 fogColor;',
    '  varying float vFogDepth;',
    '  varying vec3 vFogRay;',
    '  uniform vec3 fogSunCol; uniform vec3 fogSunDir; uniform float fogFalloff;',
    '  #ifdef FOG_EXP2',
    '    uniform float fogDensity;',
    '  #else',
    '    uniform float fogNear;',
    '    uniform float fogFar;',
    '  #endif',
    '#endif'].join('\n');
  C.fog_fragment = [
    '#ifdef USE_FOG',
    '  #ifdef FOG_EXP2',
    '    float fL = length(vFogRay);',
    '    vec3 fD = vFogRay / max(fL, 1e-3);',
    // exponential height fog: optical depth along the ray through density ∝ exp(-k·y), sea level = 1
    '    float fK = fogFalloff, fA = fK * fD.y * fL;',
    '    float fShape = abs(fA) > 1e-4 ? (1.0 - exp(-fA)) / fA : 1.0;',
    '    float fTau = fogDensity * fL * exp(-fK * max(cameraPosition.y, 0.0)) * fShape;',
    // mostly the old squared law (keeps combat sightlines), plus a linear term for near aerial perspective
    '    float fogFactor = 1.0 - exp( - (fTau * fTau * 0.8 + fTau * 0.3) );',
    '    vec3 fCol = fogColor + fogSunCol * pow(max(dot(fD, fogSunDir), 0.0), 6.0);',
    '  #else',
    '    float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );',
    '    vec3 fCol = fogColor;',
    '  #endif',
    '  gl_FragColor.rgb = mix( gl_FragColor.rgb, fCol, fogFactor );',
    '#endif'].join('\n');
  // every material gets the shared fog uniforms (custom onBeforeCompile hooks call atmoUniforms themselves)
  THREE.Material.prototype.onBeforeCompile = function (sh) { atmoUniforms(sh); };
}
export function atmoUniforms(sh) {
  sh.uniforms.fogSunCol = _fogSun.col; sh.uniforms.fogSunDir = _fogSun.dir; sh.uniforms.fogFalloff = _fogSun.falloff;
}
