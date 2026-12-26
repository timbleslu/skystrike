/* Sea (split out of engine.js; 2026-12 graphics pass rewrite of the shading).
   Swell: a few long sine waves displace the mesh (damped over the shelf by the coast mask).
   Surface: three scrolling layers of a baked tileable wave-normal map (gfx-textures style bake) on top of
   the swell gradient; Schlick Fresnel; the reflection samples the SAME baked atmosphere the sky dome uses
   (and its overcast lid), so the sea mirrors the real sky; GGX sun glitter whose roughness widens with
   distance (a long glitter path at dusk); shelf colour from the coast mask, shoreline surf and storm
   whitecaps from the map's foam channel. */
import * as THREE from '../vendor/three.module.min.js';
import { clamp, SEA_LEVEL_Y, terrainH } from './core.js';
import { renderer, TERRAIN_SIZE } from './engine.js';
import { bakeTexture } from './gfx-textures.js';
import { atmoUniforms, SKY_SCALE, skyMat } from './atmosphere.js';
// Coast mask: R = land coverage (blurred, for surf), G = shelf depth (1 = shore, 0 = ≥170 m deep). Built on the
// CPU once; cached + userData.shared so disposeGroup and tier swaps never free it.
let FOAMMASK = null;
function foamMaskTex() {
  if (FOAMMASK) return FOAMMASK;
  const S = 512;
  const cv = document.createElement('canvas'); cv.width = cv.height = S;
  const x = cv.getContext('2d'), img = x.createImageData(S, S);
  const land = new Float32Array(S * S), tmp = new Float32Array(S * S), B = 2;
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const wx = (i / (S - 1) - 0.5) * TERRAIN_SIZE, wz = (j / (S - 1) - 0.5) * TERRAIN_SIZE;
    const h = terrainH(wx, wz) - SEA_LEVEL_Y;
    const sh = h >= 0 ? 1 : clamp(1 + h / 170, 0, 1);
    img.data[(j * S + i) * 4 + 1] = sh * 255;
    land[j * S + i] = h >= 0 ? 1 : 0;
  }
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { let a = 0; for (let d = -B; d <= B; d++) a += land[j * S + clamp(i + d, 0, S - 1)]; tmp[j * S + i] = a; }
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    let a = 0; for (let d = -B; d <= B; d++) a += tmp[clamp(j + d, 0, S - 1) * S + i];
    const k = (j * S + i) * 4;
    img.data[k] = Math.min(1, a / 4) * 255; img.data[k + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  FOAMMASK = new THREE.CanvasTexture(cv);
  FOAMMASK.flipY = false;   // row j ↔ world z ascending, matching the shader's muv.y = z/size + 0.5
  FOAMMASK.userData.shared = true;
  return FOAMMASK;
}
const SEA_WAVES = [
  [0.0015, 0, 4.2, 0.8], [0, 0.0021, 3.2, -0.6], [0.0034, 0.0034, 1.9, 1.4],
  [0.0026, -0.0026, 1.4, 1.0],
  [0.0052, 0, 0.8, -1.7], [0, 0.0061, 0.7, 1.9],
];

/* tileable wave normals: RG = normal.xy of a sum of directional waves (integer wave vectors → periodic),
   B = foam/whitecap pattern, A = unused */
let WATER_N = null;
function waterNormalTex() {
  if (WATER_N) return WATER_N;
  WATER_N = bakeTexture(512, [
    'uniform float px;',
    'float wh(vec2 uv){',
    '  float h = 0.0;',
    // a spread of wave trains, mostly from one quarter (wind), longer ones stronger
    '  h += sin(6.2831853 * dot(uv, vec2(3.0, 1.0)) + 0.3) * 0.30;',
    '  h += sin(6.2831853 * dot(uv, vec2(2.0, 3.0)) + 1.7) * 0.26;',
    '  h += sin(6.2831853 * dot(uv, vec2(5.0, -2.0)) + 2.9) * 0.18;',
    '  h += sin(6.2831853 * dot(uv, vec2(7.0, 4.0)) + 0.8) * 0.12;',
    '  h += sin(6.2831853 * dot(uv, vec2(-4.0, 9.0)) + 4.1) * 0.09;',
    '  h += sin(6.2831853 * dot(uv, vec2(11.0, 3.0)) + 2.2) * 0.06;',
    '  h += sin(6.2831853 * dot(uv, vec2(13.0, -8.0)) + 5.3) * 0.045;',
    '  h += (pfbm(uv, 8.0, 5) - 0.5) * 0.5;',
    '  return h;',
    '}',
    'void main(){',
    '  vec2 uv = vUv, dx = vec2(px, 0.0), dy = vec2(0.0, px);',
    '  vec2 n = vec2(wh(uv - dx) - wh(uv + dx), wh(uv - dy) - wh(uv + dy)) / (2.0 * px) * 0.004;',
    '  float foam = pfbm(uv + vec2(0.31, 0.77), 16.0, 5);',
    '  foam = smoothstep(0.45, 0.8, foam) * (0.6 + 0.4 * pnoise(uv * 128.0, 128.0));',
    '  gl_FragColor = vec4(clamp(n * 0.5 + 0.5, 0.0, 1.0), foam, 1.0);',
    '}'].join('\n'), { px: { value: 1 / 512 } });
  return WATER_N;
}

// The fragment MUST end with #include <tonemapping_fragment> then #include <colorspace_fragment>.
export function buildSeaMat(cfg) {
  const waveOct = cfg.waveOct, normOct = cfg.normOct, foam = cfg.foam, reflect = cfg.reflect;
  const waves = SEA_WAVES.slice(0, waveOct <= 3 ? 3 : waveOct === 4 ? 4 : 6);
  const f = (v) => v.toFixed(5);
  const hTerms = waves.map(w => `sin(p.x*${f(w[0])} + p.y*${f(w[1])} + time*${f(w[3])})*${f(w[2])}`).join(' + ');
  const gTerms = waves.map(w => `cos(p.x*${f(w[0])} + p.y*${f(w[1])} + time*${f(w[3])})*${f(w[2])}*vec2(${f(w[0])}, ${f(w[1])})`).join(' + ');
  const detail = normOct >= 1;   // medium+: baked wave normals; low: swell only
  const vtf = !renderer || renderer.capabilities.maxVertexTextures > 0;
  const vert = [
    'uniform float time; uniform sampler2D coastMask; uniform float maskSize;',
    'varying vec3 vPos; varying float vDamp;',
    '#include <fog_pars_vertex>',
    'float wave(vec2 p){ return ' + hTerms + '; }',
    'void main(){',
    '  vec3 p = position;',
    '  vec2 muv = p.xz / maskSize + 0.5;',
    vtf ? '  float sh = (muv.x > 0.0 && muv.x < 1.0 && muv.y > 0.0 && muv.y < 1.0) ? texture2D(coastMask, muv).g : 0.0;'
        : '  float sh = 0.0;',   // no vertex texture units (rare old WebGL1) → undamped swell
    '  vDamp = 1.0 - 0.85 * sh * sh;',
    '  p.y += wave(p.xz) * vDamp;',
    '  vPos = (modelMatrix * vec4(p, 1.0)).xyz;',
    '  vec4 mvPosition = viewMatrix * vec4(vPos, 1.0);',
    '  gl_Position = projectionMatrix * mvPosition;',
    '  #include <fog_vertex>',
    '}',
  ].join('\n');
  const frag = [
    'uniform vec3 sunDir; uniform vec3 sunCol; uniform vec3 deepCol; uniform vec3 shallowCol; uniform vec3 horCol; uniform vec3 skyTop;',
    'uniform float time; uniform sampler2D coastMask; uniform float maskSize;',
    'uniform sampler2D skyTex; uniform float skyGain; uniform float overcast; uniform vec3 ocCol;',
    'uniform sampler2D waterN; uniform float rough; uniform float caps;',
    'varying vec3 vPos; varying float vDamp;',
    '#include <fog_pars_fragment>',
    'vec2 waveGrad(vec2 p){ return ' + gTerms + '; }',
    `vec3 skyLook(vec3 d){`,
    '  d.y = max(d.y, 0.002);',
    '  vec2 uv = vec2(atan(d.z, d.x) / 6.2831853 + 0.5, asin(clamp(d.y, -1.0, 1.0)) / 3.14159265 + 0.5);',
    `  vec3 t = texture2D(skyTex, uv).rgb; vec3 c = t * t * ${SKY_SCALE.toFixed(1)} * skyGain;`,
    '  vec3 oc = ocCol * mix(1.06, 0.72, smoothstep(0.0, 0.6, d.y));',
    '  return mix(c, oc, overcast);',
    '}',
    'void main(){',
    '  vec3 toCam = cameraPosition - vPos;',
    '  float dist = length(toCam); vec3 V = toCam / dist;',
    '  float near = 1.0 - smoothstep(300.0, 4000.0, dist);',
    '  vec2 muv = vPos.xz / maskSize + 0.5;',
    '  vec4 mk = (muv.x > 0.0 && muv.x < 1.0 && muv.y > 0.0 && muv.y < 1.0) ? texture2D(coastMask, muv) : vec4(0.0);',
    '  vec2 g = waveGrad(vPos.xz) * 2.6 * vDamp;   // long swell: a gentle undulation, the detail maps carry the texture',
    '  vec3 N = vec3(-g.x, 1.0, -g.y);',
    detail ? [
      '  vec4 w1 = texture2D(waterN, vPos.xz / 61.0 + time * vec2(0.010, 0.006));',
      '  vec4 w2 = texture2D(waterN, vPos.xz / 187.0 + time * vec2(-0.0035, 0.0052) + 0.41);',
      '  vec4 w3 = texture2D(waterN, vPos.xz / 23.0 + time * vec2(0.021, -0.013) + 0.73);',
      '  vec2 dn = (w1.xy * 2.0 - 1.0) * 0.55 + (w2.xy * 2.0 - 1.0) * 0.7 + (w3.xy * 2.0 - 1.0) * 0.35 * near;',
      '  N.xz += dn * (0.55 + 0.45 * near) * (0.6 + 0.4 * vDamp) * (1.0 + rough * 1.5);',
    ].join('\n') : '  vec4 w1 = vec4(0.5); vec4 w2 = vec4(0.5);',
    '  N = normalize(N);',
    '  float NV = max(dot(N, V), 1e-3);',
    '  float fres = 0.02 + 0.98 * pow(1.0 - NV, 5.0);',
    '  vec3 R = reflect(-V, N);',
    '  vec3 sky = skyLook(R);',
    '  float shelf = mk.g * mk.g;',
    '  vec3 body = mix(deepCol, shallowCol, shelf * (0.35 + 0.65 * NV));',
    '  body *= 1.0 - caps * 0.35;',   // storm sea: greyer, darker
    // light through the wave crests facing the sun (subsurface tint)
    '  float sss = pow(max(dot(V, -sunDir) * 0.5 + 0.5, 0.0), 4.0) * max(N.y - 0.9, 0.0) * 8.0;',
    '  body += shallowCol * sss * 0.35 * (1.0 - overcast);',
    '  vec3 col = mix(body, sky, fres * ' + (reflect ? '0.97' : '0.85') + ');',
    // GGX sun glitter; roughness opens with distance so the far sea streaks instead of aliasing
    '  vec3 H = normalize(V + sunDir);',
    '  float NH = max(dot(N, H), 0.0), NL = max(dot(N, sunDir), 0.0);',
    '  float a = mix(0.045, 0.16, 1.0 - near) + rough * 0.12; float a2 = a * a;',
    '  float dd = NH * NH * (a2 - 1.0) + 1.0; float D = a2 / (3.14159265 * dd * dd);',
    '  float Fs = 0.02 + 0.98 * pow(1.0 - max(dot(V, H), 0.0), 5.0);',
    '  float spec = D * Fs * NL / (4.0 * NV + 0.05);',
    '  col += sunCol * spec * ' + (reflect ? '3.2' : '2.2') + ' * smoothstep(-0.03, 0.1, sunDir.y) * (1.0 - overcast * 0.9);',
    foam ? [
      '  float surf = smoothstep(0.955, 0.988, mk.g) * (1.0 - smoothstep(0.995, 1.0, mk.g)) * smoothstep(0.12, 0.6, mk.r);',
      '  float pat = texture2D(waterN, vPos.xz / 41.0 + time * vec2(0.006, 0.01)).b;',
      '  float lap = 0.5 + 0.5 * sin(time * 1.3 - mk.g * 60.0);',
      '  float foamA = surf * clamp(pat * 1.6 + lap * 0.5, 0.0, 1.0);',
      // storm whitecaps: sparse wind-blown patches (large-scale gate × fine breakup), streaked downwind
      '  float capG = smoothstep(0.6, 0.85, texture2D(waterN, vPos.xz * vec2(1.0 / 520.0, 1.0 / 260.0) + time * vec2(0.004, 0.002)).b);',
      '  foamA += capG * smoothstep(0.25, 0.7, w1.b + w2.b * 0.5) * caps * 0.9;',
      '  vec3 foamC = mix(horCol * 1.2, vec3(0.92, 0.95, 0.97), smoothstep(-0.05, 0.3, sunDir.y)) * (1.0 - overcast * 0.35);',
      '  col = mix(col, foamC, clamp(foamA, 0.0, 0.85));',
    ].join('\n') : '',
    '  gl_FragColor = vec4(col, 1.0);',
    '  #include <fog_fragment>',
    '  #include <tonemapping_fragment>',
    '  #include <colorspace_fragment>',
    '}',
  ].filter(l => l !== '').join('\n');
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    time: { value: 0 },
    sunDir: { value: new THREE.Vector3(0.5, 1.0, 0.35).normalize() },
    sunCol: { value: new THREE.Color(0xfff3d0) },
    deepCol: { value: new THREE.Color(0x0c2c3e) },
    shallowCol: { value: new THREE.Color(0x2f8a8c) },
    horCol: { value: new THREE.Color(0x2a6a7a) },
    skyTop: { value: new THREE.Color(0x0a1c44) },
    maskSize: { value: TERRAIN_SIZE },
    rough: { value: 0 }, caps: { value: 0 },
  }]);
  // after merge (UniformsUtils.merge would clone textures/objects): shared live objects
  uniforms.coastMask = { value: foamMaskTex() };
  uniforms.waterN = { value: detail ? waterNormalTex() : null };
  uniforms.skyTex = skyMat.uniforms.skyTex; uniforms.skyGain = skyMat.uniforms.skyGain;
  uniforms.overcast = skyMat.uniforms.overcast; uniforms.ocCol = skyMat.uniforms.ocCol;
  const m = new THREE.ShaderMaterial({ fog: true, uniforms, vertexShader: vert, fragmentShader: frag });
  m.onBeforeCompile = atmoUniforms;
  return m;
}
