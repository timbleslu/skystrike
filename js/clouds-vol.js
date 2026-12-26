/* Volumetric clouds (2026-12 graphics pass; high tier, WebGL2 post path only).
   The clouds of the fight stay what they were: `clouds` in weather.js (positions + radius), which inCloud() tests
   for stealth. On the high tier their sprites are not drawn and the SAME clusters are rendered as a
   raymarched volume instead:
   - a coverage map is splatted on the CPU from every cluster's puffs (R coverage, G base height,
     B thickness), sampled with the wind drift, so each volume sits exactly where its cluster is;
   - a tileable 3D Perlin-Worley noise (64³, CPU-baked) erodes the shapes into billows and wisps;
   - light: Beer-Lambert + powder, a short march toward the sun, dual-lobe Henyey-Greenstein (silver
     lining when you look toward the sun), sky ambient graded from base to top;
   - the march stops at the scene depth (half resolution, jittered), and the result is hazed with the
     same height fog as everything else before it is merged under the bloom.
   Storm (weather deck) raises coverage into a full overcast ceiling instead of the flat deck sheet. */
import * as THREE from '../vendor/three.module.min.js';
import { clamp } from './core.js';
import { _pfxSize, _wx, bloomSupported, camera, clock, cloudPuffs, gfxTier, makePostPass, postPass, renderer, scene, timeOfDay } from './engine.js';
import { cloudLayout, clouds } from './weather.js';
import { _fogSun, skyMat, TODS, todSunDir } from './atmosphere.js';

const CLOUD_VOL = { res: 0.5, steps: 44, lightSteps: 5, slabLo: 600, slabHi: 3600, domain: 26000 };
let cloudVol = null;   // { rt, mat, cov, noise, drift0 }

export function cloudVolSupported() { return gfxTier === 'high' && bloomSupported() && renderer.capabilities.isWebGL2; }

// 64³ tileable Perlin-Worley: low frequencies billow, inverted Worley carves the cauliflower edges
function cloudNoiseTex() {
  const N = 64, data = new Uint8Array(N * N * N);
  const P = 4, pts = [];   // worley feature points: P³ cells, one jittered point each
  let seed = 1337; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < P * P * P; i++) pts.push([rnd(), rnd(), rnd()]);
  const P2 = 8, pts2 = []; for (let i = 0; i < P2 * P2 * P2; i++) pts2.push([rnd(), rnd(), rnd()]);
  const L = 8, lat = new Float32Array(L * L * L); for (let i = 0; i < lat.length; i++) lat[i] = rnd();
  const worley = (x, y, z, C, PT) => {   // x,y,z in [0,1), C cells per side, periodic
    const gx = x * C, gy = y * C, gz = z * C, ix = Math.floor(gx), iy = Math.floor(gy), iz = Math.floor(gz);
    let best = 9;
    for (let dz = -1; dz <= 1; dz++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const cx = ix + dx, cy = iy + dy, cz = iz + dz;
      const p = PT[(((cz % C) + C) % C) * C * C + (((cy % C) + C) % C) * C + (((cx % C) + C) % C)];
      const ddx = cx + p[0] - gx, ddy = cy + p[1] - gy, ddz = cz + p[2] - gz;
      const d = ddx * ddx + ddy * ddy + ddz * ddz; if (d < best) best = d;
    }
    return Math.sqrt(best);
  };
  const vnoise = (x, y, z, F) => {   // periodic trilinear value noise, F cells per side (F | L or L | F handled by mod)
    const gx = x * F, gy = y * F, gz = z * F, ix = Math.floor(gx), iy = Math.floor(gy), iz = Math.floor(gz);
    const fx = gx - ix, fy = gy - iy, fz = gz - iz;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), sz = fz * fz * (3 - 2 * fz);
    const at = (a, b, c) => lat[(((c % F) + F) % F % L) * L * L + (((b % F) + F) % F % L) * L + (((a % F) + F) % F % L)];
    const l = (a, b, t) => a + (b - a) * t;
    return l(l(l(at(ix, iy, iz), at(ix + 1, iy, iz), sx), l(at(ix, iy + 1, iz), at(ix + 1, iy + 1, iz), sx), sy),
             l(l(at(ix, iy, iz + 1), at(ix + 1, iy, iz + 1), sx), l(at(ix, iy + 1, iz + 1), at(ix + 1, iy + 1, iz + 1), sx), sy), sz);
  };
  for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N, w = z / N;
    const pf = vnoise(u, v, w, 4) * 0.55 + vnoise(u, v, w, 8) * 0.3 + vnoise(u, v, w, 8) * 0.15;
    const wo = 1 - Math.min(1, worley(u, v, w, P, pts) * 1.1);
    const wo2 = 1 - Math.min(1, worley(u, v, w, P2, pts2) * 1.1);
    const pw = clamp(pf * 0.45 + wo * 0.4 + wo2 * 0.25, 0, 1);
    data[(z * N + y) * N + x] = pw * 255;
  }
  const t = new THREE.Data3DTexture(data, N, N, N);
  t.format = THREE.RedFormat; t.type = THREE.UnsignedByteType;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.unpackAlignment = 1; t.needsUpdate = true;
  return t;
}

// coverage map from the live cluster layout (positions relative to the drift at build time)
function cloudCoverageTex() {
  const S = 512, D = CLOUD_VOL.domain, data = new Uint8Array(S * S * 4);
  const cov = new Float32Array(S * S), base = new Float32Array(S * S).fill(9999), top = new Float32Array(S * S);
  const v = new THREE.Vector3();
  for (const [i, puffs] of cloudPuffs.entries()) {
    for (const sp of puffs) {
      v.copy(sp.position).add(clouds[i].position);
      const rx = sp.scale.x * 0.42;   // puff footprint (sprites are wider than tall)
      const b = v.y - sp.scale.y * 0.32, t = v.y + sp.scale.y * 0.5;
      const cx = (v.x / D + 0.5) * S, cz = (v.z / D + 0.5) * S, r = rx / D * S;
      for (let j = Math.floor(cz - r - 1); j <= Math.ceil(cz + r + 1); j++) for (let i = Math.floor(cx - r - 1); i <= Math.ceil(cx + r + 1); i++) {
        const dd = Math.hypot(i - cx, j - cz) / r; if (dd > 1) continue;
        const k = (((j % S) + S) % S) * S + (((i % S) + S) % S);
        const a = 1 - dd * dd;
        cov[k] = Math.max(cov[k], a);
        if (a > 0.05) { base[k] = Math.min(base[k], b); top[k] = Math.max(top[k], t * a + b * (1 - a)); }
      }
    }
  }
  for (let k = 0; k < S * S; k++) {
    const has = cov[k] > 0;
    data[k * 4] = cov[k] * 255;
    data[k * 4 + 1] = has ? clamp(base[k] / 4000, 0, 1) * 255 : 0;
    data[k * 4 + 2] = has ? clamp((top[k] - base[k]) / 2500, 0, 1) * 255 : 0;
    data[k * 4 + 3] = 255;
  }
  const t = new THREE.DataTexture(data, S, S, THREE.RGBAFormat);
  t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true;
  return t;
}

function buildCloudVol(P) {
  const cov = cloudCoverageTex(), noise = cloudNoiseTex();
  const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  const mat = makePostPass([
    'precision highp sampler3D;',
    'uniform sampler2D tDepth; uniform sampler2D tCov; uniform sampler3D tNoise;',
    'uniform mat4 invProj; uniform mat4 camWorld; uniform vec3 camPos; uniform float cNear; uniform float cFar;',
    'uniform vec3 sunDir; uniform vec3 sunCol; uniform vec3 ambTop; uniform vec3 ambBot;',
    'uniform vec2 drift; uniform float time; uniform float boost; uniform float flash; uniform float frame;',
    'uniform vec3 fogColor; uniform float fogDensity; uniform vec3 fogSunCol;',
    'varying vec2 vUv;',
    `const float DOM = ${CLOUD_VOL.domain.toFixed(1)}, LO = ${CLOUD_VOL.slabLo.toFixed(1)}, HI = ${CLOUD_VOL.slabHi.toFixed(1)};`,
    'float hg(float c, float g){ float g2 = g * g; return (1.0 - g2) / (12.566 * pow(1.0 + g2 - 2.0 * g * c, 1.5)); }',
    'vec4 covAt(vec2 xz){ return texture(tCov, (xz - drift) / DOM + 0.5); }',
    // density: cluster coverage shaped by height (flat base, rounded top) then eroded by 3D noise
    'float density(vec3 p, bool detail){',
    '  vec4 c = covAt(p.xz);',
    '  float cov = c.r, base = c.g * 4000.0, thick = max(c.b * 2500.0, 1.0);',
    '  if (boost > 0.0) {',
    '    float lay = texture(tNoise, vec3(p.xz / 9000.0, 0.37)).r;',
    '    float bc = boost * clamp(0.55 + lay * 0.7, 0.0, 1.0);',
    '    if (bc > cov) { cov = bc; base = 1550.0; thick = 1100.0 + lay * 500.0; }',
    '  }',
    '  if (cov < 0.01) return 0.0;',
    '  float hf = (p.y - base) / thick;',
    '  if (hf < 0.0 || hf > 1.0) return 0.0;',
    '  float prof = smoothstep(0.0, 0.07, hf) * smoothstep(1.0, 0.6 - cov * 0.3, hf);',
    '  float d = cov * prof;',
    '  vec3 w = vec3(time * 9.0, 0.0, time * 3.0);',
    '  float n = texture(tNoise, (p + w) / 1700.0).r;',
    '  d = clamp((d - (1.0 - n) * 0.62) / 0.38, 0.0, 1.0);',
    '  if (detail && d > 0.0) {',
    '    float n2 = texture(tNoise, (p + w * 2.0) / 380.0).r;',
    '    d = clamp(d - (1.0 - n2) * 0.28 * (1.0 - d) * mix(1.0, 0.4, hf), 0.0, 1.0);',
    '  }',
    '  return d;',
    '}',
    'void main(){',
    '  vec4 vp = invProj * vec4(vUv * 2.0 - 1.0, 1.0, 1.0); vp /= vp.w;',
    '  vec3 dv = normalize(vp.xyz);',
    '  vec3 rd = normalize((camWorld * vec4(dv, 0.0)).xyz);',
    '  float z = texture(tDepth, vUv).r;',
    '  float viewZ = (cNear * cFar) / ((cFar - cNear) * z - cFar);',
    '  float tScene = z >= 0.9999 ? 1e9 : viewZ / dv.z;',
    // slab entry/exit
    '  float t0, t1;',
    '  if (abs(rd.y) < 1e-4) { if (camPos.y < LO || camPos.y > HI) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; } t0 = 0.0; t1 = 40000.0; }',
    '  else { float ta = (LO - camPos.y) / rd.y, tb = (HI - camPos.y) / rd.y; t0 = max(min(ta, tb), 0.0); t1 = max(ta, tb); }',
    '  t1 = min(min(t1, tScene), 42000.0);',
    '  if (t1 <= t0) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }',
    `  float span = t1 - t0, stp = span / ${CLOUD_VOL.steps.toFixed(1)};`,
    '  stp = clamp(stp, 40.0, 260.0);   // long grazing spans: cap the step (big steps slice tall clouds into bands); the far end falls to haze',
    '  float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + frame * 0.618);',
    '  float t = t0 + stp * jit;',
    '  float T = 1.0; vec3 L = vec3(0.0); float tHit = -1.0;',
    '  float mu = dot(rd, sunDir);',
    '  float ph = mix(hg(mu, 0.6), hg(mu, -0.25), 0.3) * 12.566;',
    `  for (int i = 0; i < ${CLOUD_VOL.steps}; i++) {`,
    '    if (t > t1 || T < 0.02) break;',
    '    vec3 p = camPos + rd * t;',
    '    float d = density(p, true);',
    '    if (d > 0.002) {',
    '      if (tHit < 0.0) tHit = t;',
    '      float od = 0.0, ls = 90.0;',
    `      for (int j = 0; j < ${CLOUD_VOL.lightSteps}; j++) { od += density(p + sunDir * ls, false) * ls; ls *= 1.9; }`,
    '      float sig = 0.018;',
    '      float Tl = exp(-od * sig * 0.6);',
    '      float powder = 1.0 - exp(-od * sig * 1.6);',
    '      vec4 c = covAt(p.xz); float hf = clamp((p.y - c.g * 4000.0) / max(c.b * 2500.0, 1.0), 0.0, 1.0);',
    '      vec3 amb = mix(ambBot, ambTop, hf) * (1.0 + flash * 4.0);',
    '      vec3 S = sunCol * Tl * ph * mix(0.6, 1.0, powder) + amb;',
    '      float se = d * sig, Ts = exp(-se * stp);',
    '      L += T * S * (1.0 - Ts);',   // energy-conserving integration (in-scatter ∝ extinction)
    '      T *= Ts;',
    '    }',
    '    t += stp * (d > 0.002 ? 1.0 : 1.6);',
    '  }',
    // aerial perspective on the cloud: same height fog as the scene, measured to the first hit
    '  if (tHit > 0.0) {',
    '    float fK = 1.0 / 2200.0, fA = fK * rd.y * tHit, fs = abs(fA) > 1e-4 ? (1.0 - exp(-fA)) / fA : 1.0;',
    '    float tau = fogDensity * tHit * exp(-fK * max(camPos.y, 0.0)) * fs;',
    '    float ff = 1.0 - exp(-(tau * tau * 0.8 + tau * 0.3));',
    '    vec3 fc = fogColor + fogSunCol * pow(max(mu, 0.0), 6.0);',
    '    L = mix(L, fc * (1.0 - T), ff);',
    '  }',
    '  gl_FragColor = vec4(L, T);',
    '}'].join('\n'), {
      tDepth: { value: null }, tCov: { value: cov }, tNoise: { value: noise },
      invProj: { value: new THREE.Matrix4() }, camWorld: { value: new THREE.Matrix4() }, camPos: { value: new THREE.Vector3() },
      cNear: { value: 1 }, cFar: { value: 40000 },
      sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color(1, 1, 1) },
      ambTop: { value: new THREE.Color(0.5, 0.6, 0.8) }, ambBot: { value: new THREE.Color(0.3, 0.33, 0.4) },
      drift: { value: new THREE.Vector2() }, time: { value: 0 }, boost: { value: 0 }, flash: { value: 0 }, frame: { value: 0 },
      fogColor: { value: new THREE.Color() }, fogDensity: { value: 0 }, fogSunCol: _fogSun.col,
    });
  // WebGL2 compiles every ShaderMaterial as GLSL ES 3.00, so sampler3D / texture() just work here
  const merge = makePostPass([
    'uniform sampler2D tScene; uniform sampler2D tCloud; varying vec2 vUv;',
    'void main(){',
    '  vec4 c = texture2D(tCloud, vUv);',
    '  gl_FragColor = vec4(texture2D(tScene, vUv).rgb * c.a + c.rgb, 1.0);',
    '}'].join('\n'), { tScene: { value: null }, tCloud: { value: rt.texture } });
  const out = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  // depth-aware separable blur: dissolves the per-pixel march jitter without bleeding cloud over terrain edges
  const blur = makePostPass([
    'uniform sampler2D src; uniform sampler2D tDepth; uniform vec2 dir; uniform float cNear; uniform float cFar; varying vec2 vUv;',
    'float lin(float z){ return (cNear * cFar) / (cFar - (cFar - cNear) * z); }',
    'void main(){',
    '  float z0 = lin(texture2D(tDepth, vUv).r);',
    '  vec4 acc = vec4(0.0); float wsum = 0.0;',
    '  for (int i = -4; i <= 4; i++) {',
    '    vec2 uv = vUv + dir * float(i);',
    '    float z = lin(texture2D(tDepth, uv).r);',
    '    float w = exp(-float(i * i) / 8.0) * exp(-abs(z - z0) / (0.04 * z0 + 2.0));',
    '    acc += texture2D(src, uv) * w; wsum += w;',
    '  }',
    '  gl_FragColor = acc / wsum;',
    '}'].join('\n'), { src: { value: null }, tDepth: { value: null }, dir: { value: new THREE.Vector2() }, cNear: { value: 1 }, cFar: { value: 40000 } });
  const tmp = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  cloudVol = { rt, tmp, mat, blur, merge, out, cov, noise, layout: cloudLayout, drift0: clouds[0].position.x, frame: 0 };
  sizeCloudVol();
  return cloudVol;
}
export function sizeCloudVol() {
  if (!cloudVol) return;
  renderer.getDrawingBufferSize(_pfxSize);
  const w = Math.max(1, Math.round(_pfxSize.x * CLOUD_VOL.res)), h = Math.max(1, Math.round(_pfxSize.y * CLOUD_VOL.res));
  cloudVol.rt.setSize(w, h); cloudVol.tmp.setSize(w, h);
  cloudVol.out.setSize(_pfxSize.x, _pfxSize.y);
}
// renders the cloud pass from P.rt (+ its depth) and returns the texture to feed bloom/composite
export function renderCloudVol(P) {
  if (!cloudVol) buildCloudVol(P);
  const C = cloudVol, U = C.mat.uniforms, T = TODS[timeOfDay];
  U.tDepth.value = P.rt.depthTexture;
  U.invProj.value.copy(camera.projectionMatrixInverse);
  U.camWorld.value.copy(camera.matrixWorld);
  U.camPos.value.copy(camera.position);
  U.cNear.value = camera.near; U.cFar.value = camera.far;
  todSunDir(T, U.sunDir.value);
  // sun on the clouds: the sun's colour × intensity (night: dim moonlight), dimmed under overcast
  U.sunCol.value.setHex(T.sun).multiplyScalar((T.sunI / 4.2) * 3.2 * (1 - _wx.ov * 0.75) + _wx.flash * 6);
  U.ambTop.value.setHex(T.top).lerp(skyMat.uniforms.ocCol.value, _wx.ov).multiplyScalar(1.6 + _wx.flash * 3);
  U.ambBot.value.setHex(T.fog).multiplyScalar(0.55 * (1 - _wx.ov * 0.35));
  if (C.layout !== cloudLayout) {   // a new run placed them anew
    C.cov.dispose();
    U.tCov.value = C.cov = cloudCoverageTex();
    C.layout = cloudLayout; C.drift0 = clouds[0].position.x;
  }
  U.drift.value.set(clouds[0].position.x - C.drift0, 0);
  U.time.value = clock ? clock.elapsedTime : 0;
  U.boost.value = _wx.deck;
  U.flash.value = _wx.flash;
  U.frame.value = (C.frame = (C.frame + 1) % 64);
  U.fogColor.value.copy(scene.fog.color); U.fogDensity.value = scene.fog.density;
  postPass(C.mat, C.rt);
  const B = C.blur.uniforms;
  B.tDepth.value = P.rt.depthTexture; B.cNear.value = camera.near; B.cFar.value = camera.far;
  B.src.value = C.rt.texture; B.dir.value.set(1 / C.rt.width, 0); postPass(C.blur, C.tmp);
  B.src.value = C.tmp.texture; B.dir.value.set(0, 1 / C.rt.height); postPass(C.blur, C.rt);
  C.merge.uniforms.tScene.value = P.rt.texture;
  postPass(C.merge, C.out);
  return C.out.texture;
}
