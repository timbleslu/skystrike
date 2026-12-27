/* SKYSTRIKE — models.js: builds every jet, vehicle and ship, and loads the Blender jets. */
import * as THREE from '../vendor/three.module.min.js';
import { clamp, lerp, TWO_PI } from './core.js';
import { vary } from './random.js';
import { disposeGroup, gfxTier, glowTex } from './engine.js';
import { atmoUniforms } from './atmosphere.js';
import { unitModel } from './props.js';
import { loadModel } from './gltf.js';
import { SHAPES } from './airframes.js';
import { dressForSquadron } from './markings.js';

/* Jet geometry is deterministic per key, so build it once and share it (per-spawn triangulation
   caused the wave-start freeze). Tagged userData.shared so disposeGroup never frees geometry still
   used by living jets; materials stay per-instance so colour/emissive mutations don't leak. */
const GEO_CACHE = new Map();
function cacheGeo(key, factory) {
  let g = GEO_CACHE.get(key);
  if (!g) { g = factory(); g.userData.shared = true; GEO_CACHE.set(key, g); }
  return g;
}

/* opaque meshes cast shadows; additive/transparent parts (glows, flames, canopy) don't */
export function markShadowCasters(g) {
  g.traverse(o => { if (o.isMesh && o.material && !o.material.transparent && o.material.blending !== THREE.AdditiveBlending) o.castShadow = true; });
}

/* object-space (UV-free) panel grime + roughness breakup for hull skins. The shader source must stay
   identical across materials so they share one compiled program. */
function patchJetSurface(mat) {
  const tip = mat.userData.tip = { value: new THREE.Vector4(0, 0, 0, 1e9) };   // paint of the wing tips, and how far out they begin
  mat.onBeforeCompile = (sh) => {
    atmoUniforms(sh);
    sh.uniforms.uTip = tip;
    const batched = mat.defines.JET_BATCH;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vOPos; varying float vOut;' + (batched ? '\nattribute vec3 partPosition;' : ''))
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOPos = ' + (batched ? 'partPosition;' : 'position;') + ' vOut = abs(position.x);');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', [
        '#include <common>',
        'varying vec3 vOPos; varying float vOut; uniform vec4 uTip;',
        'float jhash(vec3 p){ return fract(sin(dot(p, vec3(17.1, 31.7, 53.7))) * 43758.5453); }',
        'float jnoise(vec3 p){ vec3 i = floor(p); vec3 f = fract(p); vec3 u = f*f*(3.0-2.0*f);',
        '  return mix(mix(mix(jhash(i), jhash(i+vec3(1,0,0)), u.x), mix(jhash(i+vec3(0,1,0)), jhash(i+vec3(1,1,0)), u.x), u.y),',
        '             mix(mix(jhash(i+vec3(0,0,1)), jhash(i+vec3(1,0,1)), u.x), mix(jhash(i+vec3(0,1,1)), jhash(i+vec3(1,1,1)), u.x), u.y), u.z); }',
      ].join('\n'))
      .replace('#include <color_fragment>', [
        '#include <color_fragment>',
        'if (vOut > uTip.w) diffuseColor.rgb = uTip.rgb;',
        'diffuseColor.rgb *= 0.93 + jnoise(vOPos * 0.55) * 0.10 + jnoise(vOPos * 2.3) * 0.04;',
        // scribed panel lines at fuselage stations (z) and butt lines (x), faintly darker
        'float jst = fract(vOPos.z * 0.30); float jln = smoothstep(0.045, 0.0, min(jst, 1.0 - jst));',
        'float jst2 = fract(vOPos.x * 0.42 + 0.5); float jln2 = smoothstep(0.035, 0.0, min(jst2, 1.0 - jst2));',
        'diffuseColor.rgb *= 1.0 - 0.05 * jln - 0.035 * jln2;',
        // operational two-tone: darker spine, paler belly
        'diffuseColor.rgb *= mix(1.05, 0.93, smoothstep(-1.4, 1.6, vOPos.y));',
      ].join('\n'))
      .replace('#include <roughnessmap_fragment>', [
        '#include <roughnessmap_fragment>',
        'roughnessFactor = clamp(roughnessFactor + (jnoise(vOPos * 1.7) - 0.5) * 0.22 + jln * 0.1, 0.05, 1.0);',
      ].join('\n'));
  };
}

/* afterburner plume fade: opaque at the nozzle, gone at the tip (cone uv.y: 0 at the base, 1 at the tip),
   so the plume reads as hot gas thinning out, and from dead astern as a bright ring around a softer core */
let _flameFade = null;
/* nozzle interior seen from behind: white-hot core, dark flameholder ring, glowing liner,
   cooler rim. Cylinder-cap UVs are radial about (0.5, 0.5), so a radial map lands right. */
let _nozHeat = null;
function nozzleHeatTex() {
  if (_nozHeat) return _nozHeat;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'), gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  /** @type {[number, string][]} */
  ([[0, '#fff6e0'], [0.14, '#ffd59a'], [0.3, '#ff9a40'], [0.4, '#3a1606'], [0.5, '#2a0e04'], [0.6, '#ff8a30'],
   [0.75, '#c8501a'], [0.9, '#5a2008'], [1, '#1a0802']]).forEach(([o, col]) => gr.addColorStop(o, col));
  x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
  // radial flameholder spokes
  x.strokeStyle = 'rgba(20,8,2,0.75)'; x.lineWidth = 3;
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; x.beginPath(); x.moveTo(64 + Math.cos(a) * 14, 64 + Math.sin(a) * 14); x.lineTo(64 + Math.cos(a) * 34, 64 + Math.sin(a) * 34); x.stroke(); }
  _nozHeat = new THREE.CanvasTexture(c); _nozHeat.colorSpace = THREE.SRGBColorSpace; _nozHeat.userData = { shared: true };
  return _nozHeat;
}
function flameFadeTex() {
  if (_flameFade) return _flameFade;
  const c = document.createElement('canvas'); c.width = 4; c.height = 64;
  const x = c.getContext('2d'), gr = x.createLinearGradient(0, 0, 0, 64);
  gr.addColorStop(0, '#000'); gr.addColorStop(0.45, '#3a3a3a'); gr.addColorStop(0.8, '#909090'); gr.addColorStop(1, '#c8c8c8');
  x.fillStyle = gr; x.fillRect(0, 0, 4, 64);
  _flameFade = new THREE.CanvasTexture(c); _flameFade.userData = { shared: true };
  return _flameFade;
}
/* Additive exhaust shapes read as solid discs when seen down their axis. Weight alpha by
   |N·V| (≈ path length through a soft volume): a cone seen side-on stays a flame with soft
   edges, seen from behind it thins out; the glow sphere becomes a soft blob, not a coin. */
function softAdditive(mat, k) {
  mat.onBeforeCompile = sh => {
    atmoUniforms(sh);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSoftN; varying vec3 vSoftV;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvSoftN = normalize(normalMatrix * normal); vSoftV = normalize(-mvPosition.xyz);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSoftN; varying vec3 vSoftV;')
      .replace('#include <alphamap_fragment>', '#include <alphamap_fragment>\ndiffuseColor.a *= pow(abs(dot(normalize(vSoftN), normalize(vSoftV))), ' + k.toFixed(2) + ');');
  };
  mat.customProgramCacheKey = () => 'softAdd' + k;
  return mat;
}
/* per-frame afterburner: flame/core stretch + flicker with throttle, shock diamonds fade in at burner */
export function animEngines(group, thr) {
  const eng = group.userData.engines; if (!eng) return;
  const hm = group.userData.heatMat;
  if (hm) hm.emissiveIntensity = 0.3 + thr * 0.85;
  for (let i = 0; i < eng.length; i++) {
    const en = eng[i];
    const fl = vary(0.92, 1.08);
    en.flame.scale.set(fl, fl, (0.55 + thr * 1.05) * fl);
    en.flame.material.opacity = (0.28 + thr * 0.42) * fl;
    en.glow.material.opacity = 0.1 + thr * 0.16;
    if (en.core) { en.core.scale.set(fl, fl, (0.4 + thr * 1.25) * fl); en.core.material.opacity = (0.18 + thr * 0.55) * fl; }
    if (en.dia) {
      const on = thr > 0.52; en.dia.visible = on;
      if (on) { const k = (thr - 0.52) / 0.48; en.diaMat.opacity = (0.22 + 0.55 * k) * fl; en.dia.scale.z = 0.75 + k * 0.45; }
    }
  }
}

/* extruded wing/canard/stab from a half-planform [span, chordZ] (chordZ<0 = forward), mirrored */
function extrudeWing(pts, thick, mat, y, bs, cacheKey, angle = 0) {
  const root = angle ? pts[0][0] : 0;
  const geo = cacheGeo(cacheKey, () => {
    const sh = new THREE.Shape();
    sh.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) sh.lineTo(pts[i][0], pts[i][1]);
    sh.closePath();
    const g2 = new THREE.ExtrudeGeometry(sh, { depth: thick, bevelEnabled: true, bevelThickness: thick * 0.46, bevelSize: 0.26, bevelSegments: bs, steps: 1, curveSegments: bs > 2 ? 10 : 6 });
    g2.translate(-root, 0, -thick / 2); g2.rotateX(Math.PI / 2);
    return g2;
  });
  const grp = new THREE.Group();
  for (const side of [1, -1]) {
    const wing = new THREE.Mesh(geo, mat);
    wing.scale.x = side;
    wing.position.x = side * root;
    wing.rotation.z = -side * angle;
    grp.add(wing);
  }
  grp.position.y = y;
  return grp;
}
/* swept vertical fin from {base,tip,h,sweep,thick} */
function buildFin(p, mat, bs, cacheKey) {
  const th = p.thick || 0.3;
  const geo = cacheGeo(cacheKey, () => {
    const sh = new THREE.Shape();
    sh.moveTo(0, 0); sh.lineTo(p.base, 0); sh.lineTo(p.sweep + p.tip, p.h); sh.lineTo(p.sweep, p.h); sh.closePath();
    const g2 = new THREE.ExtrudeGeometry(sh, { depth: th, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.1, bevelSegments: bs, steps: 1, curveSegments: bs > 2 ? 8 : 5 });
    g2.translate(0, 0, -th / 2); g2.rotateY(-Math.PI / 2);
    return g2;
  });
  return new THREE.Mesh(geo, mat);
}
/* lofted fuselage: superellipse cross-sections swept nose→tail.
   Per-station the hull blends: rounder forebody → squarer engine section; stealth
   shapes pick up a soft forebody chine; twin/tri jets widen aft into a flat engine
   deck that swallows the nozzles. Height is pre-flattened, so no mesh-level Y scale. */
function loftFuselage(cfg, hero) {
  const L = cfg.len, half = L / 2, fR = cfg.frontR, rR = cfg.rearR, flat = cfg.flat;
  const z0 = -half - cfg.noseLen + 0.5, zNose = -half + 0.5, zBody = half - 0.3, z1 = half + 2.3;
  const ST = hero ? 64 : 28, RAD = hero ? 48 : 24;
  const ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const chine = cfg.clean ? 0.5 : (cfg.id === 'SU57' ? 0.32 : 0.1);
  const engW = cfg.engines > 1 ? (cfg.gap / 2 + rR * 0.9) / rR : 1.08;
  const tn = (zNose - z0) / (z1 - z0), tb = (zBody - z0) / (z1 - z0);
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= ST; i++) {
    const t = i / ST, z = z0 + (z1 - z0) * t;
    let r;
    if (t <= tn) r = Math.max(0.012, fR * Math.pow(t / tn, 0.62));
    else if (t <= tb) { const u2 = (t - tn) / (tb - tn); r = lerp(fR, rR, u2) - 0.075 * fR * Math.sin(Math.PI * u2); }
    else { const u2 = (t - tb) / (1 - tb); r = lerp(rR, rR * 0.6, u2); }
    const w = r * lerp(1, engW, ss(0.45, 0.8, t));          // aft engine-deck widening
    const h = r * flat;
    const n = 2.4 - 0.35 * ss(0.15, 0.5, t);                // rounder nose, squarer aft
    const ch = chine * Math.sin(Math.PI * clamp(t / 0.8, 0, 1));
    for (let j = 0; j <= RAD; j++) {
      const a = (j / RAD) * TWO_PI, c = Math.cos(a), s = Math.sin(a);
      let x = Math.sign(c) * Math.pow(Math.abs(c), 2 / n) * w;
      const y = Math.sign(s) * Math.pow(Math.abs(s), 2 / n) * h;
      x *= 1 + ch * Math.exp(-Math.pow(y / Math.max(h, 0.001), 2) * 10);   // waterline chine
      pos.push(x, y, z); uv.push(j / RAD, t);
    }
  }
  for (let i = 0; i < ST; i++) for (let j = 0; j < RAD; j++) {
    const a = i * (RAD + 1) + j, b = a + RAD + 1;
    idx.push(a, a + 1, b, a + 1, b + 1, b);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx); geo.computeVertexNormals();
  // weld the uv-seam normals (column 0 and column RAD share positions)
  const nrm = geo.attributes.normal;
  for (let i = 0; i <= ST; i++) {
    const a = i * (RAD + 1), b = a + RAD;
    const nx = (nrm.getX(a) + nrm.getX(b)) / 2, ny = (nrm.getY(a) + nrm.getY(b)) / 2, nz = (nrm.getZ(a) + nrm.getZ(b)) / 2;
    nrm.setXYZ(a, nx, ny, nz); nrm.setXYZ(b, nx, ny, nz);
  }
  nrm.needsUpdate = true;
  return geo;
}

// Bake fixed parts once per airframe and paint. Keep the source coordinates for
// panel shading and reverse mirrored triangles as Three does for negative scales.
function mergeJetParts(parts) {
  const positions = [], normals = [], local = [], indices = [];
  const v = new THREE.Vector3(), normalMatrix = new THREE.Matrix3();
  for (const mesh of parts) {
    const { index, attributes: { position, normal } } = mesh.geometry;
    const base = positions.length / 3;
    normalMatrix.getNormalMatrix(mesh.matrixWorld);
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).toArray(local, local.length);
      v.applyMatrix4(mesh.matrixWorld).toArray(positions, positions.length);
      v.fromBufferAttribute(normal, i).applyNormalMatrix(normalMatrix).toArray(normals, normals.length);
    }
    const order = mesh.matrixWorld.determinant() < 0 ? [0, 2, 1] : [0, 1, 2];
    for (let i = 0; i < (index || position).count; i += 3) {
      for (const j of order) indices.push(base + (index ? index.getX(i + j) : i + j));
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('partPosition', new THREE.Float32BufferAttribute(local, 3));
  return geo;
}

/* Joins the parts that share a paint, so an ordinary jet costs two draw calls. The benchmark and a test switch it off to compare. */
export const hullBatching = { on: true };
function batchJetHull(group, key, body, dark) {
  for (const mat of [body, dark]) {
    const parts = [];
    group.traverse(o => { if (o.material === mat) parts.push(o); });
    if (parts.length < 2) continue;
    const geo = cacheGeo(key(mat === body ? 'bodyBatch' : 'trimBatch'), () => {
      group.updateMatrixWorld();
      return mergeJetParts(parts);
    });
    for (const part of parts) {
      const parent = part.parent;
      part.removeFromParent();
      if (parent !== group && !parent.children.length) parent.removeFromParent();
    }
    mat.defines = { ...mat.defines, JET_BATCH: 1 };
    const mesh = parts[0];
    mesh.geometry = geo;
    mesh.position.setScalar(0);
    mesh.quaternion.identity();
    mesh.scale.setScalar(1);
    group.add(mesh);
  }
}

// Lightweight geometry for Low, ordinary contacts and the interval before a GLB loads.
// Preserve each planform, canopy, fins, nozzle arrangement and identification lights.
export function buildJet(color, accent, cfg, hero) {
  cfg = cfg || SHAPES.ENEMY;
  const g = new THREE.Group();
  const bs = hero ? 4 : 2;
  const gk = part => cfg.id + ':' + part + ':' + (hero ? 1 : 0);   // geometry cache key
  // hero airframes wear a clearcoated show finish; the fodder flies flat paint
  const body = hero
    ? new THREE.MeshPhysicalMaterial({ color, metalness: 0.55, roughness: 0.34, clearcoat: 0.55, clearcoatRoughness: 0.22, envMapIntensity: 1.25, side: THREE.DoubleSide })
    : new THREE.MeshStandardMaterial({ color, metalness: 0.5, roughness: 0.38, envMapIntensity: 1.1, side: THREE.DoubleSide });
  const dark  = new THREE.MeshStandardMaterial({ color: 0x222a33, metalness: 0.6, roughness: 0.5, envMapIntensity: 1.1, side: THREE.DoubleSide });
  const nozIn = new THREE.MeshStandardMaterial({ color: 0x0a0d11, metalness: 0.3, roughness: 0.75, emissive: 0xffffff, emissiveMap: nozzleHeatTex(), emissiveIntensity: 0.3 });
  // hero canopy: clearcoated, faintly iridescent glass (gold-coated look); fodder keeps cheap tint
  const glass = hero
    ? new THREE.MeshPhysicalMaterial({ color: 0x2a4a66, metalness: 0.25, roughness: 0.03, clearcoat: 1.0, clearcoatRoughness: 0.06, iridescence: 0.55, iridescenceIOR: 1.9, emissive: 0x0a1622, envMapIntensity: 2.4, transparent: true, opacity: 0.5, side: THREE.DoubleSide })
    : new THREE.MeshStandardMaterial({ color: 0x213a52, metalness: 0.4, roughness: 0.04, emissive: 0x0a1622, envMapIntensity: 2.0, transparent: true, opacity: 0.55, side: THREE.DoubleSide });
  patchJetSurface(body); patchJetSurface(dark);
  const L = cfg.len, half = L / 2, fR = cfg.frontR, rR = cfg.rearR, flat = cfg.flat, wy = cfg.wingY;
  const wt = cfg.wingThick, hy = cfg.htailY != null ? cfg.htailY : -0.1;

  const fgeo = cacheGeo(gk('fuse'), () => loftFuselage(cfg, hero));
  const fuse = new THREE.Mesh(fgeo, body); g.add(fuse);

  // dorsal spine capsule (none on flying wings; dorsalHump = wide stealth fairing instead)
  if (cfg.dorsalHump) {
    const hump = new THREE.Mesh(cacheGeo(gk('dorsalhump'), () => { const s = new THREE.SphereGeometry(fR * 1.1, hero ? 18 : 10, hero ? 12 : 7); s.scale(1.5, 0.45, 2.6); return s; }), body);
    hump.position.set(0, fR * flat * 0.55, L * 0.08); g.add(hump);
  } else if (!cfg.flyingWing) {
    const spine = new THREE.Mesh(cacheGeo(gk('spine'), () => {
      const cg = new THREE.CapsuleGeometry(cfg.frontR * 0.52, cfg.len * 0.42, hero ? 8 : 4, hero ? 20 : 10);
      cg.rotateX(Math.PI / 2); return cg;
    }), body);
    spine.scale.set(0.95, 0.6, 1); spine.position.set(0, fR * flat * 0.52, half * 0.1); g.add(spine);
  }

  const canopyZ = -half + cfg.noseLen * 0.1 + 2.6;
  if (!cfg.noCanopy && !cfg.flyingWing) {
    const sill = new THREE.Mesh(cacheGeo(gk('sill'), () => {
      const cg = new THREE.CapsuleGeometry(cfg.frontR * 0.6, 2.8, hero ? 6 : 3, hero ? 16 : 8);
      cg.rotateX(Math.PI / 2); return cg;
    }), body);
    sill.scale.set(1.0, 0.52, 1); sill.position.set(0, fR * flat * 0.55, canopyZ + 0.4); g.add(sill);
    const can = new THREE.Mesh(cacheGeo(gk('canopy'), () => new THREE.SphereGeometry(fR * 0.9, hero ? 48 : 20, hero ? 32 : 14)), glass);
    if (cfg.canopyFlush) { can.scale.set(0.92, 0.5, 2.1); can.position.set(0, fR * flat + 0.3 - 0.15, canopyZ); }
    else { can.scale.set(0.92, 0.74, 1.9); can.position.set(0, fR * flat + 0.3, canopyZ); }
    if (cfg.wideCanopy) { can.scale.x *= cfg.wideCanopy; can.scale.y = 0.6; }
    g.add(can);
  }
  // drones: dorsal fairing in place of the canopy
  if (cfg.noCanopy && !cfg.flyingWing) {
    const fair = new THREE.Mesh(cacheGeo(gk('ccanfair'), () => { const c = new THREE.CapsuleGeometry(fR * 0.55, 2.2, 4, 10); c.rotateX(Math.PI / 2); c.scale(1, 0.5, 1); return c; }), body);
    fair.position.set(0, fR * flat * 0.6, canopyZ); g.add(fair);
  }
  // flush cockpit beak for flying-wing bombers
  if (cfg.flyingWing) {
    const beak = new THREE.Mesh(cacheGeo(gk('beak'), () => { const s = new THREE.SphereGeometry(fR * 0.7, 16, 10); s.scale(1.6, 0.55, 1.8); return s; }), body);
    beak.position.set(0, fR * flat * 0.75, -half - cfg.noseLen * 0.35); g.add(beak);
    for (const sx of [-1, 1]) {
      const wm = new THREE.Mesh(cacheGeo(gk('beakwin'), () => new THREE.PlaneGeometry(0.9, 0.45)), glass);
      wm.rotation.x = -0.6; wm.rotation.y = sx * 0.5; wm.position.set(sx * 0.7, fR * flat * 0.95, -half - cfg.noseLen * 0.45); g.add(wm);
    }
  }

  if (cfg.lerx) {
    const lz = cfg.wing[0][1];
    const lpts = cfg.bigLerx
      ? [[0.8, lz + 0.6], [3.0, lz - 1.2], [2.4, lz - 4.6], [0.8, lz - cfg.noseLen * 0.78]]
      : [[0.75, lz + 0.4], [2.8, lz - 0.6], [0.75, lz - cfg.noseLen * 0.42]];
    g.add(extrudeWing(lpts, cfg.bigLerx ? 0.26 : 0.28, body, wy + (cfg.bigLerx ? 0.16 : 0.14), bs, gk('lerx')));
  }
  if (cfg.levcon) {
    const wRoot = cfg.wing[0][1];
    const lpts = [[0.9, wRoot - 0.4], [3.4, wRoot - 0.2], [0.9, wRoot - 4.2]];
    g.add(extrudeWing(lpts, 0.26, body, wy + 0.12, bs, gk('levcon')));
  }

  g.add(extrudeWing(cfg.wing, wt, body, wy, bs, gk('wing')));
  if (cfg.canard) {
    const angle = cfg.canardDihedral || cfg.canardCant || 0;
    g.add(extrudeWing(cfg.canard, 0.34, body, cfg.canardY, bs, gk('canard'), angle));
  }
  if (cfg.htail) g.add(extrudeWing(cfg.htail, 0.36, body, hy, bs, gk('htail')));

  if (hero) {
    const [tx, tz] = cfg.wing.reduce((a, b) => a[0] > b[0] ? a : b);
    for (const [sx, color] of [[-1, 0xff3b3b], [1, 0x46ff8c]]) {
      const nl = new THREE.Mesh(cacheGeo('navigationLight', () => new THREE.SphereGeometry(0.16, 8, 6)), new THREE.MeshBasicMaterial({ color, fog: false }));
      nl.position.set(sx * tx, wy, tz - 0.6); g.add(nl);
    }
  }

  const vt = cfg.vtail;
  if (vt) {
    const baseY = fR * flat * 0.4, single = vt.type === 'single';
    for (const s of single ? [0] : [-1, 1]) {
      const fx = single ? 0 : s * vt.x, cant = single ? 0 : -s * vt.cant;
      const f = buildFin(vt, body, bs, gk('vtail'));
      f.position.set(fx, baseY, vt.z); f.rotation.z = cant; g.add(f);
    }
  }
  // Dark inlet faces give the fallback a readable front profile.
  if (cfg.intake) {
    const chin = cfg.intake === 'chin', dorsal = cfg.intake === 'dorsal' || cfg.flyingWing;
    for (const side of chin ? [0] : [-1, 1]) {
      const inlet = new THREE.Mesh(cacheGeo(gk('inlet'), () => new THREE.BoxGeometry(fR * (chin ? 1.3 : 0.75), fR * flat, 3.4)), dark);
      inlet.position.set(side * fR, (dorsal ? 0.65 : -0.7) * fR * flat, -half * 0.27);
      g.add(inlet);
    }
  }
  // hostile under-nose recognition strip (all LODs)
  if (cfg.hostileLights) {
    const hstrip = new THREE.Mesh(cacheGeo(gk('hostilestrip'), () => new THREE.BoxGeometry(0.42, 0.05, 1.6)),
      new THREE.MeshBasicMaterial({ color: 0xff4444, transparent: true, opacity: 0.85, fog: false }));
    hstrip.position.set(0, -fR * flat * 0.7, -half + 1.6); g.add(hstrip);
  }

  // BOSS dorsal turret blister
  if (cfg.spineGun && hero) {
    const steel = new THREE.MeshStandardMaterial({ color: 0x6b7785, metalness: 0.85, roughness: 0.3, envMapIntensity: 1.4 });
    const blister = new THREE.Mesh(cacheGeo(gk('spinegun'), () => { const s = new THREE.SphereGeometry(0.9, 14, 10); s.scale(1, 0.6, 1); return s; }), dark);
    blister.position.set(0, fR * flat * 0.62 + 0.3, L * 0.05); g.add(blister);
    const barrel = new THREE.Mesh(cacheGeo(gk('spinegunbarrel'), () => { const c = new THREE.CylinderGeometry(0.07, 0.07, 2.2, 8); c.rotateX(Math.PI / 2 + 0.15); return c; }), steel);
    barrel.position.set(0, fR * flat * 0.62 + 0.55, L * 0.05 - 1.4); g.add(barrel);
  }

  // engines: nozzles + afterburner (userData.engines is the animEngines contract)
  const z = half + 1.6;
  const xs = cfg.engines === 1 ? [0] : cfg.engines === 3 ? [-cfg.gap, 0, cfg.gap] : [-cfg.gap / 2, cfg.gap / 2];
  const rectangular = cfg.nozzle === '2d';
  const nozzle = cacheGeo(gk('nozzle'), () => rectangular
    ? new THREE.BoxGeometry(rR * 1.5, rR * 1.5, 2.2)
    : new THREE.CylinderGeometry(rR * 0.8, rR * 0.94, 1.9, 16).rotateX(Math.PI / 2));
  for (const x of xs) {
    const shell = new THREE.Mesh(nozzle, dark);
    shell.scale.y = flat;
    shell.position.set(x, 0, z - 0.5);
    const inner = new THREE.Mesh(nozzle, nozIn);
    inner.scale.set(0.72, flat * 0.72, 0.5);
    inner.position.set(x, 0, z + 0.2);
    g.add(shell, inner);
  }
  if (!hero && hullBatching.on) batchJetHull(g, gk, body, dark);
  addBurner(g, { xs, y: 0, z, rad: rR, flat }, accent, !!hero);
  g.userData.heatMat = nozIn;
  g.userData.body = body;
  g.userData.span = cfg.wingspan;
  markShadowCasters(g);
  return g;
}

/* Detailed jet models: assets/jets/<shape in lower case>.glb, nose at -Z. `len` is the longest side in game units.
   `painted`: has skins, so applyPaint colours it; the others keep the colours of their file.
   Burner, tuned by eye against the nozzles: xw = half the gap between twin nozzles, dy = up(+)/down(-), dz = aft(+)/forward(-). */
export const JET_MODELS = {
  F22:    { len: 26, xw: 1.4, dy: -1.1, dz: -0.9 },
  SU57:   { len: 26, xw: 2.4, dy: -0.45, dz: -1.05 },
  RAFALE: { len: 26, xw: 1.55, dy: -1.1, dz: 0.45 },
  EFT:    { len: 26, xw: 1.4, dy: -1.2, dz: 0.45, painted: true },
  FA18:   { len: 26, xw: 1.4, dy: -1, dz: -0.1, painted: true },
  J20:    { len: 26, xw: 1.1, dy: -0.55, dz: 0.45, painted: true },
  J36:    { len: 28, xw: 1.1, dy: 0.25, dz: -0.65, painted: true },
  F35:    { len: 26, dy: -0.7, dz: -0.75 },
  F47:    { len: 26, xw: 1.55, dy: 0, dz: 0.45, painted: true },
  J50:    { len: 26, xw: 1.45, dy: 0.3, dz: 0.1, painted: true },
  TEJAS:  { len: 24, dy: -1, dz: 0.45 },
  STD:    { len: 26, dy: -0.85, dz: -0.1, painted: true },
  BOMBER: { len: 44, xw: 2.85, dy: 0.3, dz: -3 },
};
export const jetModelUrl = shape => 'assets/jets/' + shape.toLowerCase() + '.glb';
/** Models that have arrived, by shape. Each jet is a clone of one. */
export const jetGLTF = {};
/** Per shape on its way: what to do when it is here. @type {Record<string, (() => void)[]>} */
const waiting = {};
/* Fetches a jet's model the first time somebody asks for it. After a failed download the next request tries again. */
export function loadJetModel(shape, ready = () => {}) {
  if (gfxTier === 'low' || !JET_MODELS[shape]) return;
  if (jetGLTF[shape]) { ready(); return; }
  if (waiting[shape]) { waiting[shape].push(ready); return; }
  const queue = waiting[shape] = [ready];
  loadModel(jetModelUrl(shape), gltf => {
    jetGLTF[shape] = jetTemplate(shape, gltf.scene);
    delete waiting[shape];
    for (const go of queue) go();
  }, err => {
    delete waiting[shape];
    console.warn('jet model failed to load:', shape, err);
  });
}
/* centred, at game scale, with its measurements */
function jetTemplate(shape, model) {
  const { len, xw = 0, dy, dz } = JET_MODELS[shape], { engines, flyingWing } = SHAPES[shape];
  const box = new THREE.Box3().setFromObject(model), size = box.getSize(new THREE.Vector3());
  model.position.sub(box.getCenter(new THREE.Vector3()));
  const template = new THREE.Group(); template.add(model);
  template.scale.setScalar(len / Math.max(size.x, size.y, size.z));
  template.traverse(o => {   // disposeGroup must never free it
    if (!o.isMesh) return;
    o.geometry.userData.shared = true;
    for (const m of [o.material].flat()) m.userData.shared = true;
    if (!o.material.transparent) o.castShadow = true;
  });
  const out = new THREE.Box3().setFromObject(template);
  template.userData.span = out.max.x;
  template.userData.burn = {   // just inside the tail (+Z), slightly below the centre
    z: out.max.z - 0.5 + dz,
    y: (out.min.y + out.max.y) / 2 - (out.max.y - out.min.y) * 0.12 + dy,
    xs: engines === 1 ? [0] : engines === 3 ? [-2 * xw, 0, 2 * xw] : [-xw, xw],
    rad: flyingWing ? 0.5 : 1,   // subtle flying-wing exhaust
  };
  return template;
}

/* afterburner plume on the game-space clone group at burn = { z, y, xs[], rad } (see jetTemplate);
   builds the userData.engines contract animEngines drives. Geometry is cached per radius; materials
   are per-instance so disposeGroup frees them. */
function addBurner(g, burn, accent, detailed = true) {
  const engines = [];
  const acc = (typeof accent === 'number') ? accent : 0xff7a2a;
  const r = burn.rad, rk = 'burn:' + r;
  for (const ex of burn.xs) {
    const ny = burn.y, nz = burn.z;
    const glow = new THREE.Mesh(cacheGeo(rk + ':glow', () => new THREE.SphereGeometry(0.9 * r, 12, 10)), softAdditive(new THREE.MeshBasicMaterial({ color: acc, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), 4.0));
    glow.position.set(ex, ny, nz + 0.3); glow.scale.set(1, burn.flat || 1, 1.8); g.add(glow);
    const flame = new THREE.Mesh(cacheGeo(rk + ':flame', () => new THREE.ConeGeometry(0.62 * r, 6.0 * r, 16, 1, true)), softAdditive(new THREE.MeshBasicMaterial({ alphaMap: flameFadeTex(), color: acc, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), 1.1));
    flame.rotation.x = Math.PI / 2;
    flame.position.set(ex, ny, nz + 2.6 * r); g.add(flame);
    if (!detailed) { engines.push({ glow, flame }); continue; }
    const core = new THREE.Mesh(cacheGeo(rk + ':core', () => new THREE.ConeGeometry(0.34 * r, 4.0 * r, 14, 1, true)), softAdditive(new THREE.MeshBasicMaterial({ alphaMap: flameFadeTex(), color: 0xfff4dc, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), 1.1));
    core.rotation.x = Math.PI / 2; core.position.set(ex, ny, nz + 1.9 * r); g.add(core);
    const diaMat = softAdditive(new THREE.MeshBasicMaterial({ color: 0xfff0c8, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), 1.6);
    const dia = new THREE.Group();
    for (let d = 0; d < 4; d++) {
      const m = new THREE.Mesh(cacheGeo(rk + ':dia' + d, () => new THREE.OctahedronGeometry((0.3 - d * 0.045) * r, 1)), diaMat);
      m.scale.z = 1.6; m.position.z = (0.9 + d * 1.05) * r; dia.add(m);
    }
    dia.position.set(ex, ny, nz + 1.0 * r); dia.visible = false; g.add(dia);
    engines.push({ glow, flame, core, dia, diaMat });
  }
  g.userData.engines = engines;

}

/* Give fixed-livery enemies a red emissive sheen for friend/foe
   readability. Template materials are shared — clone per mesh, tagged shared:false so disposeGroup frees it. */
function applyFoeTint(obj) {
  const tintOne = (m) => {
    const c = m.clone();
    c.userData = { shared: false };
    if (c.emissive) { c.emissive = new THREE.Color(0x6e0000); c.emissiveIntensity = 0.6; }
    return c;
  };
  obj.traverse(o => {
    if (!o.isMesh || !o.material) return;
    o.material = Array.isArray(o.material) ? o.material.map(tintOne) : tintOne(o.material);
  });
}

/* paint a skinnable jet: `paint` is a colour number or a skin {color, zones?} where zones maps
   material.name → colour (fallback color). Clones materials per instance like applyFoeTint. */
const PAINT_KEEP = new Set(['canopy', 'nozzle']);
function applyPaint(obj, paint) {
  if (typeof paint === 'number') paint = { color: paint };
  const base = paint.color, zones = paint.zones || null;
  obj.traverse(o => {
    if (!o.isMesh || !o.material) return;
    const paintOne = (m) => {
      const c = m.clone(); c.userData = { shared: false };
      const col = (zones && m.name && zones[m.name] != null) ? zones[m.name] : (PAINT_KEEP.has(m.name) ? null : base);
      if (c.color && col != null) c.color = new THREE.Color(col);
      return c;
    };
    o.material = Array.isArray(o.material) ? o.material.map(paintOne) : paintOne(o.material);
  });
}

/* clone a loaded template; the scaled model nests in an outer game-space group so the burner
   attaches in un-scaled game coords */
/** @param {{ skin?: any, enemy?: boolean }} opts */
function cloneJetModel(shape, color, accent, opts) {
  const { span, burn } = jetGLTF[shape].userData, model = jetGLTF[shape].clone(true), g = new THREE.Group();
  g.add(model);
  if (JET_MODELS[shape].painted) applyPaint(model, opts.skin || color);
  else if (opts.enemy) applyFoeTint(model);
  addBurner(g, burn, accent);
  g.userData.span = span;
  return g;
}

/* A jet in full detail. While its model is on the way (always on Low) it flies in its drawn form, then the model
   takes over. `dress` recolours either of them. What the drawn form has in userData and the model lacks goes away. */
/** @param {{ skin?: any, enemy?: boolean, dress?: (form: any, shape: string) => void }} [opts] */
export function buildHeroJet(color, accent, cfg, opts = {}) {
  const jet = new THREE.Group();
  const wear = form => {
    opts.dress?.(form, cfg.id);
    const old = jet.userData.form;
    if (old) { jet.remove(old); disposeGroup(old); }
    jet.add(form);
    Object.assign(jet.userData, { body: null, heatMat: null, ...form.userData, form });
  };
  const model = () => cloneJetModel(cfg.id, color, accent, opts);
  if (jetGLTF[cfg.id] && gfxTier !== 'low') wear(model());
  else {
    const drawn = buildJet(color, accent, cfg, true);
    wear(drawn);
    drawn.scale.setScalar(cfg.drawnScale || 1);
    loadJetModel(cfg.id, () => { if (jet.parent) wear(model()); });
  }
  return jet;
}
/* Recolours a jet: hull, the light of its hull, and glow and flame of its engines. */
/** @param {THREE.Object3D} form @param {EnemyKind['paint']} paint */
function dress(form, paint) {
  const { body, engines = [] } = form.userData;
  if (body) {
    if (paint.body != null) body.color.setHex(paint.body);
    body.emissive = new THREE.Color(paint.emissive); body.emissiveIntensity = paint.intensity;
  }
  if (paint.glow != null) for (const engine of engines) { engine.glow.material.color.setHex(paint.glow); engine.flame.material.color.setHex(paint.flame); }
}
const buildBomber = () => buildHeroJet(0x8a9468, 0xffb060, SHAPES.BOMBER, { enemy: true });
const ENEMY_MODELS = { boss: buildBoss, bomber: buildBomber, drone: buildDrone, sam: buildGround, aaa: buildAAA, radar: buildRadar, truck: buildTruck };
/* The model of an enemy: its own, or a jet with the airframe `shapeKey`, in the kind's paint. */
/** @param {EnemyKind} kind @param {string | null} shapeKey */
export function buildEnemy(kind, shapeKey) {
  const cfg = SHAPES[shapeKey] || SHAPES.ENEMY;
  if (shapeKey && kind.hero) return buildHeroJet(0xff5a5a, 0xff2a2a, cfg, { enemy: true, dress: form => dress(form, kind.paint) });
  const g = shapeKey ? buildJet(0xff5a5a, 0xff2a2a, cfg) : ENEMY_MODELS[kind.model]();
  dress(g, kind.paint);
  if (kind.size) g.scale.multiplyScalar(kind.size);
  return g;
}
function buildBoss() {
  const g = buildJet(0xb348d6, 0xff39c8, SHAPES.BOSS, true);
  g.scale.setScalar(3.4);
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(5.5, 0), new THREE.MeshStandardMaterial({ color: 0x3a0040, emissive: 0xff20b0, emissiveIntensity: 1.2, flatShading: true }));
  core.position.set(0, 1.6, 1.5); g.add(core); g.userData.core = core;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(11, 0.6, 6, 24), new THREE.MeshBasicMaterial({ color: 0xff39c8, fog: false }));
  ring.position.z = 3; g.add(ring); g.userData.ring = ring;
  return g;
}

/* Blender unit when loaded: the turret node traverses (not the whole vehicle), dish spins */
function unitGLB(name, pitch) {
  const g = unitModel(name);
  if (!g) return null;
  g.userData.unitGLB = true;
  g.userData.turret = g.getObjectByName('turret') || null;
  g.userData.dish = g.getObjectByName('dish') || null;
  const b = g.getObjectByName('barrels'); if (b && pitch) b.rotation.x += pitch;
  return g;
}
// The procedural units stay available while their GLBs load. A shared material
// (e.g. the hull and bow) can be supplied in place of a flat material description.
function unitPart(group, geometry, surface, x, y, z) {
  const material = surface.isMaterial ? surface : new THREE.MeshStandardMaterial({ flatShading: true, ...surface });
  const part = new THREE.Mesh(geometry, material);
  part.position.set(x, y, z);
  part.castShadow = true;
  group.add(part);
  return part;
}
function buildGround() {
  const model = unitGLB('sam_launcher');
  if (model) return model;
  const g = new THREE.Group();
  unitPart(g, new THREE.CylinderGeometry(7, 10, 6, 8), { color: 0x4a4030 }, 0, 3, 0);
  g.userData.turret = unitPart(g, new THREE.BoxGeometry(6, 4, 6), { color: 0x7a5e2c }, 0, 7, 0);
  unitPart(g, new THREE.BoxGeometry(1.6, 1.6, 11), { color: 0xff9a36, emissive: 0x331400 }, 0, 8, -3);
  return g;
}
function buildAAA() {
  const model = unitGLB('aaa_gun', 0.5);
  if (model) return model;
  const g = new THREE.Group();
  unitPart(g, new THREE.CylinderGeometry(8, 11, 5, 8), { color: 0x3c4434 }, 0, 2.5, 0);
  g.userData.turret = unitPart(g, new THREE.BoxGeometry(2.2, 2.2, 13), { color: 0x55603f, emissive: 0x1a2008 }, 0, 7, -2);
  g.userData.turret.rotation.x = -0.5;
  return g;
}
function buildRadar() {
  const model = unitGLB('radar_site');
  if (model) return model;
  const g = new THREE.Group();
  unitPart(g, new THREE.BoxGeometry(10, 8, 10), { color: 0x4a5258 }, 0, 4, 0);
  const surface = { color: 0x8a98a0, emissive: 0x0a2a30, side: THREE.DoubleSide };
  g.userData.dish = unitPart(g, new THREE.CylinderGeometry(0.5, 7, 3, 12, 1, true), surface, 0, 11, 0);
  g.userData.dish.rotation.z = Math.PI / 3;
  return g;
}
function buildTruck() {
  const model = unitGLB('truck');
  if (model) return model;
  const g = new THREE.Group();
  unitPart(g, new THREE.BoxGeometry(5, 3.5, 11), { color: 0x5a4a30 }, 0, 2.6, 0);
  unitPart(g, new THREE.BoxGeometry(5, 3, 3.5), { color: 0x6a5a3a }, 0, 4.6, -4.6);
  return g;
}

function buildDrone() {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x2a0e12, metalness: 0.6, roughness: 0.5, flatShading: true });
  const shell = new THREE.Mesh(new THREE.OctahedronGeometry(4.4, 0), bodyMat);
  g.add(shell);
  for (let k = 0; k < 4; k++) {   // X-frame fins
    const fin = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.35, 1.5), bodyMat);
    fin.rotation.z = k * Math.PI / 2 + Math.PI / 4; g.add(fin);
  }
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(2.5, 0),
    new THREE.MeshStandardMaterial({ color: 0x3a0008, emissive: 0xff2a2a, emissiveIntensity: 1.5, flatShading: true }));
  g.add(core);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xff3a2a, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.9, depthWrite: false, fog: false }));
  glow.scale.setScalar(24); g.add(glow);
  g.userData.shell = shell; g.userData.core = core; g.userData.glow = glow;
  markShadowCasters(g);
  return g;
}

export const ALLY_GREEN = 0x46ff8c;

function allyBeacon(g, scale, x, y, z, opacity) {
  const b = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: ALLY_GREEN, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity }));
  b.scale.setScalar(scale); b.position.set(x, y, z); g.add(b); g.userData.beacon = b;
}

function buildShip() {
  const u = unitModel('ship_frigate', 1.2);
  if (u) { allyBeacon(u, 22, 0, 52, 4, 0.9); return u; }
  const g = new THREE.Group();
  const hull = unitPart(g, new THREE.BoxGeometry(22, 12, 120), { color: 0x5d6770, roughness: 0.8 }, 0, 4, 0);
  const bow = unitPart(g, new THREE.ConeGeometry(11, 26, 4), hull.material, 0, 4, -72);
  bow.rotation.set(-Math.PI / 2, Math.PI / 4, 0);
  unitPart(g, new THREE.BoxGeometry(16, 16, 34), { color: 0x7a848c }, 0, 18, 8);
  unitPart(g, new THREE.CylinderGeometry(1, 1.4, 22, 6), hull.material, 0, 36, 4);
  const surface = { color: 0x9aa6ae, side: THREE.DoubleSide };
  g.userData.dish = unitPart(g, new THREE.CylinderGeometry(0.5, 6, 2.5, 12, 1, true), surface, 0, 48, 4);
  g.userData.dish.rotation.z = Math.PI / 3;
  allyBeacon(g, 22, 0, 52, 4, 0.9);
  return g;
}
function buildTransport() {
  const g = buildHeroJet(0x8f9c94, 0x46ff8c, SHAPES.BOMBER);
  allyBeacon(g, 18, 0, 9, 6, 0.85);
  return g;
}
function buildOutpost() {
  const u = unitModel('outpost', 2.6);
  if (u) {   // keep a spinning radar on the compound (the outpost model has none)
    const radar = buildRadar(); radar.position.set(-30, 0, -14); u.add(radar);
    u.userData.dish = radar.userData.dish;
    allyBeacon(u, 26, -28, 40, -10, 0.9);
    return u;
  }
  const g = new THREE.Group();
  unitPart(g, new THREE.BoxGeometry(120, 2, 90), { color: 0x6b7068 }, 0, 1, 0);
  const radar = buildRadar(); radar.scale.setScalar(2.2); radar.position.set(-28, 2, -10); g.add(radar);
  g.userData.dish = radar.userData.dish;
  const hangarMat = new THREE.MeshStandardMaterial({ color: 0x55604c, flatShading: true, roughness: 0.9 });
  for (let i = 0; i < 2; i++) {
    const roof = new THREE.CylinderGeometry(14, 14, 34, 10, 1, false, 0, Math.PI);
    const h = unitPart(g, roof, hangarMat, 18 + i * 30, 2, 18);
    h.rotation.set(0, Math.PI / 2, Math.PI / 2);
  }
  unitPart(g, new THREE.CylinderGeometry(7, 7, 14, 12), { color: 0x8d8f86 }, 30, 9, -24);
  allyBeacon(g, 26, -28, 40, -10, 0.9);
  return g;
}
function buildFriendlyTruck() {
  // own silhouettes (cab-over truck / armoured carrier), never the enemy truck's shared materials
  const u = unitModel(vary() < 0.5 ? 'truck_friendly' : 'transport', 2.2);
  if (u) { allyBeacon(u, 22, 0, 16, 0, 0.85); return u; }
  const g = buildTruck();
  g.children.forEach(c => { if (c.material && c.material.color) { c.material.color.setHex(0x4f6a3a); c.material.emissive = new THREE.Color(0x0c2a10); c.material.emissiveIntensity = 0.6; } });
  allyBeacon(g, 14, 0, 10, 0, 0.85);
  g.scale.setScalar(1.6);
  return g;
}
const ALLY_MODELS = { truck: buildFriendlyTruck, transport: buildTransport, outpost: buildOutpost, ship: buildShip };
/** @param {Ally} a */
export const buildAlly = a => ALLY_MODELS[a.kind]();

const WINGMAN = { hull: 0x7d8d9a, accent: 0x8fd8ff, size: 0.95, paint: { emissive: 0x10202c, intensity: 0.7 } };   // the squadron's marks come on top
const CCA_DRONE = { hull: 0x0d9cd4, accent: 0x00ffee, size: 0.82, paint: { emissive: 0x003a6e, intensity: 1.5, glow: 0x00ffee, flame: 0x00ddff } };
/** @param {Wingman} w */
export function buildWingman(w) {
  const { hull, accent, size, paint } = w.cca ? CCA_DRONE : WINGMAN;
  const jet = buildJet(hull, accent, SHAPES[w.shape]);
  dress(jet, paint);
  if (!w.cca) dressForSquadron(jet, w.shape);
  jet.scale.setScalar(size);
  return jet;
}
