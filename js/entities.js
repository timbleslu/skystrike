/* SKYSTRIKE — entities.js: jet/boss/ground/drone mesh construction, player & enemy creation, enemy AI updates & weapons. Loads after airframes.js (SHAPES). */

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
function markShadowCasters(g) {
  g.traverse(o => { if (o.isMesh && o.material && !o.material.transparent && o.material.blending !== THREE.AdditiveBlending) o.castShadow = true; });
}

/* object-space (UV-free) panel grime + roughness breakup for hull skins. The shader source must stay
   identical across materials so they share one compiled program. */
function patchJetSurface(mat) {
  mat.onBeforeCompile = (sh) => {
    atmoUniforms(sh);
    const batched = mat.defines.JET_BATCH;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vOPos;' + (batched ? '\nattribute vec3 partPosition;' : ''))
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOPos = ' + (batched ? 'partPosition;' : 'position;'));
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', [
        '#include <common>',
        'varying vec3 vOPos;',
        'float jhash(vec3 p){ return fract(sin(dot(p, vec3(17.1, 31.7, 53.7))) * 43758.5453); }',
        'float jnoise(vec3 p){ vec3 i = floor(p); vec3 f = fract(p); vec3 u = f*f*(3.0-2.0*f);',
        '  return mix(mix(mix(jhash(i), jhash(i+vec3(1,0,0)), u.x), mix(jhash(i+vec3(0,1,0)), jhash(i+vec3(1,1,0)), u.x), u.y),',
        '             mix(mix(jhash(i+vec3(0,0,1)), jhash(i+vec3(1,0,1)), u.x), mix(jhash(i+vec3(0,1,1)), jhash(i+vec3(1,1,1)), u.x), u.y), u.z); }',
      ].join('\n'))
      .replace('#include <color_fragment>', [
        '#include <color_fragment>',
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
  [[0, '#fff6e0'], [0.14, '#ffd59a'], [0.3, '#ff9a40'], [0.4, '#3a1606'], [0.5, '#2a0e04'], [0.6, '#ff8a30'],
   [0.75, '#c8501a'], [0.9, '#5a2008'], [1, '#1a0802']].forEach(([o, col]) => gr.addColorStop(o, col));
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
function animEngines(group, thr) {
  const eng = group.userData.engines; if (!eng) return;
  const hm = group.userData.heatMat;
  if (hm) hm.emissiveIntensity = 0.3 + thr * 0.85;
  for (let i = 0; i < eng.length; i++) {
    const en = eng[i];
    const fl = 0.92 + Math.random() * 0.16;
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
function buildJet(color, accent, cfg, hero) {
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
  if (!hero) batchJetHull(g, gk, body, dark);
  addBurner(g, { xs, y: 0, z, rad: rR, flat }, accent, !!hero);
  g.userData.heatMat = nozIn;
  g.userData.body = body;
  g.userData.cfg = cfg;
  markShadowCasters(g);
  return g;
}

/* glTF hero models (High tier; buildJet until loaded / on Low): loaded once, centred, oriented and
   scaled, then cloned per spawn. All exports point their nose at -Z. len = target max dimension. */
const JET_MODELS = {
  F22:    { file: 'f22.glb',    rotY: 0, len: 26 },
  SU57:   { file: 'su57.glb',   rotY: 0, len: 26 },
  RAFALE: { file: 'rafale.glb', rotY: 0, len: 26 },
  EFT:    { file: 'eft.glb',    rotY: 0, len: 26 },
  FA18:   { file: 'fa18.glb',   rotY: 0, len: 26 },
  J20:    { file: 'j20.glb',    rotY: 0, len: 26 },
  J36:    { file: 'j36.glb',    rotY: 0, len: 28 },
  F35:    { file: 'f35.glb',    rotY: 0, len: 26 },
  F47:    { file: 'f47.glb',    rotY: 0, len: 26 },
  J50:    { file: 'j50.glb',    rotY: 0, len: 26 },
  TEJAS:  { file: 'tejas.glb',  rotY: 0, len: 24 },
  STD:    { file: 'std.glb',    rotY: 0, len: 26 },
  BOMBER: { file: 'bomber.glb', rotY: 0, len: 44 },
};
/* afterburner anchor tweaks, tuned visually against the model nozzles: xw = half twin-nozzle spacing
   (default 1.1), dy = plume up(+)/down(-), dz = plume aft(+)/forward(-) */
const BURN_OVERRIDE = {
  F22:    { dy: -1.1, dz: -0.9, xw: 1.4 },
  SU57:   { dy: -0.45, dz: -1.05, xw: 2.4 },
  RAFALE: { dy: -1.1, dz: 0.45, xw: 1.55 },
  EFT:    { dy: -1.2, dz: 0.45, xw: 1.4 },
  FA18:   { dy: -1, dz: -0.1, xw: 1.4 },
  J20:    { dy: -0.55, dz: 0.45 },
  J36:    { dy: 0.25, dz: -0.65 },
  F35:    { dy: -0.7, dz: -0.75 },
  F47:    { dz: 0.45, xw: 1.55 },
  J50:    { dy: 0.3, dz: 0.1, xw: 1.45 },
  TEJAS:  { dy: -1, dz: 0.45 },
  STD:    { dy: -0.85, dz: -0.1 },
  BOMBER: { dy: 0.3, dz: -3, xw: 2.85 },
};
/* Only jets with selectable skins use applyPaint. The others keep their exported material colours. */
const SKINNABLE_SHAPES = { F47: 1, J20: 1, J36: 1, J50: 1, STD: 1, EFT: 1, FA18: 1 };
function loadJetModels() {
  if (gfxTier === 'low' || loadJetModels.started) return;
  loadJetModels.started = true;   // one batch, including when switching up from Low
  const loader = new THREE.GLTFLoader();
  const draco = new THREE.DRACOLoader();   // all models ship Draco-compressed
  draco.setDecoderPath('vendor/draco/');
  loader.setDRACOLoader(draco);
  Object.keys(JET_MODELS).forEach(id => {
    const spec = JET_MODELS[id];
    loader.load('assets/jets/' + spec.file, (gl) => {
      const obj = gl.scene;
      const box = new THREE.Box3().setFromObject(obj);
      obj.position.sub(box.getCenter(new THREE.Vector3()));
      const wrap = new THREE.Group(); wrap.add(obj);
      wrap.rotation.y = spec.rotY;
      const size = box.getSize(new THREE.Vector3());
      wrap.scale.setScalar(spec.len / Math.max(size.x, size.y, size.z));
      wrap.traverse(o => {                                      // shared template — disposeGroup must never free it
        if (o.isMesh) {
          if (o.geometry) o.geometry.userData.shared = true;
          const m = o.material; (Array.isArray(m) ? m : [m]).forEach(mm => { if (mm) mm.userData.shared = true; });
          if (!o.material || !o.material.transparent) o.castShadow = true;
        }
      });
      wrap.userData.skinnable = !!SKINNABLE_SHAPES[id];
      // afterburner anchors from the oriented bbox: just inside the tail (+Z), slightly below centre
      const bb = new THREE.Box3().setFromObject(wrap);
      const bs = bb.getSize(new THREE.Vector3()), bc = bb.getCenter(new THREE.Vector3());
      const sp = SHAPES[id], cnt = sp.engines;
      const tw = BURN_OVERRIDE[id] || {};
      const xw = tw.xw != null ? tw.xw : 1.1;
      wrap.userData.burn = {
        z: bb.max.z - 0.5 + (tw.dz || 0),
        y: bc.y - bs.y * 0.12 + (tw.dy || 0),
        xs: cnt === 1 ? [0] : cnt === 3 ? [-2 * xw, 0, 2 * xw] : [-xw, xw],
        rad: sp.flyingWing ? 0.5 : 1,   // subtle flying-wing exhaust
      };
      jetGLTF[id] = wrap;
      // hangar previewing this shape → re-select so the model swaps in
      if (previewJet && JETS[selectedJet].shape === id) selectJet(selectedJet);
    }, undefined, (err) => { try { console.warn('jet glTF load failed:', spec.file, (err && err.message) || err); } catch (e) {} });
  });
}

/* afterburner plume on the game-space clone group at burn = { z, y, xs[], rad } (see loadJetModels);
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
function cloneJetGLTF(id, color, accent, opts) {
  const inner = jetGLTF[id].clone(true);
  const g = new THREE.Group();
  g.add(inner);
  if (jetGLTF[id].userData.skinnable && (opts.skin || typeof color === 'number')) applyPaint(inner, opts.skin || color);
  else if (opts.enemy) applyFoeTint(inner);
  const burn = jetGLTF[id].userData.burn;
  if (burn) addBurner(g, burn, accent);
  g.userData.gltf = true;
  return g;
}

/* hero jets use the glTF model on High tier once loaded */
function buildJetOrGLTF(color, accent, cfg, hero, opts) {
  if (hero && jetGLTF[cfg.id] && gfxTier !== 'low') return cloneJetGLTF(cfg.id, color, accent, opts);
  return buildJet(color, accent, cfg, hero);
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
function buildGround() {
  const u = unitGLB('sam_launcher'); if (u) return u;
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(7, 10, 6, 8), new THREE.MeshStandardMaterial({ color: 0x4a4030, flatShading: true, roughness: 1 }));
  base.position.y = 3; g.add(base);
  const turret = new THREE.Mesh(new THREE.BoxGeometry(6, 4, 6), new THREE.MeshStandardMaterial({ color: 0x7a5e2c, flatShading: true })); turret.position.y = 7; g.add(turret);
  const rail = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.6, 11), new THREE.MeshStandardMaterial({ color: 0xff9a36, emissive: 0x331400, flatShading: true })); rail.position.set(0, 8, -3); g.add(rail);
  g.userData.turret = turret;
  markShadowCasters(g);
  return g;
}
function buildAAA() {
  const u = unitGLB('aaa_gun', 0.5); if (u) return u;
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(8, 11, 5, 8), new THREE.MeshStandardMaterial({ color: 0x3c4434, flatShading: true, roughness: 1 }));
  base.position.y = 2.5; g.add(base);
  const barrels = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.2, 13), new THREE.MeshStandardMaterial({ color: 0x55603f, emissive: 0x1a2008, flatShading: true }));
  barrels.position.set(0, 7, -2); barrels.rotation.x = -0.5; g.add(barrels);
  g.userData.turret = barrels;
  markShadowCasters(g);
  return g;
}
function buildRadar() {
  const u = unitGLB('radar_site'); if (u) return u;
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(10, 8, 10), new THREE.MeshStandardMaterial({ color: 0x4a5258, flatShading: true, roughness: 1 }));
  base.position.y = 4; g.add(base);
  const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 7, 3, 12, 1, true), new THREE.MeshStandardMaterial({ color: 0x8a98a0, emissive: 0x0a2a30, flatShading: true, side: THREE.DoubleSide }));
  dish.position.y = 11; dish.rotation.z = Math.PI / 3; g.add(dish);
  g.userData.dish = dish;
  markShadowCasters(g);
  return g;
}
function buildTruck() {
  const u = unitGLB('truck'); if (u) return u;
  const g = new THREE.Group();
  const bed = new THREE.Mesh(new THREE.BoxGeometry(5, 3.5, 11), new THREE.MeshStandardMaterial({ color: 0x5a4a30, flatShading: true, roughness: 1 }));
  bed.position.y = 2.6; g.add(bed);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(5, 3, 3.5), new THREE.MeshStandardMaterial({ color: 0x6a5a3a, flatShading: true }));
  cab.position.set(0, 4.6, -4.6); g.add(cab);
  markShadowCasters(g);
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

function createPlayer(idx) {
  const j = JETS[idx], st = jetStats(j);
  const paint = jetPaint(j);   // OWNED skin only — an unowned hangar preview must never reach gameplay
  const mesh = buildJetOrGLTF(paint.color, paint.accent, SHAPES[j.shape], true, { skin: paint }); scene.add(mesh);
  // muzzle flash: one persistent sprite, blinked on by fireGun
  const muzzle = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xffd76a, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.95, depthWrite: false, fog: false }));
  muzzle.position.set(0, 0, -14); muzzle.scale.setScalar(14); muzzle.visible = false; mesh.add(muzzle);
  mesh.userData.muzzle = muzzle;
  const maxHp = Math.round(st.maxHp * DIFFS[difficulty].hp);
  const maxShield = Math.round(36 + j.armor * 3);
  player = {
    jet: j, stats: st, group: mesh,
    vel: new THREE.Vector3(0, 0, -1), speed: st.minSpeed * 1.5, throttle: 0.6,
    pitchRate: 0, yawRate: 0, rollRate: 0,
    hp: maxHp, maxHp: maxHp, shield: maxShield, maxShield: maxShield, shieldT: 0,
    flares: 10, missiles: st.missiles, bullets: 800,
    maxFlares: 10, maxMissiles: Math.max(40, st.missiles), maxBullets: 800,
    lockedTarget: null, lockTarget: null, lockProgress: 0,
    gunCd: 0, missileCd: 0, flareCd: 0,
    highG: false, stealth: false, gpws: false,
    combo: 0, comboTimer: 0, score: 0, killStreak: 0,
    overdrive: 0, empBurst: 0, stealthField: 0, invuln: 0, jammer: 0, slow: 0,
    vectorSurge: 0,
    noCannon: false, gunDmgMul: 1, missileDmgMul: 1, mslEvade: 0, lockSpeedMul: 1, shieldRegenMul: 1, flarePro: 0,
    fireRateMul: 1, bulletSpeedMul: 1, scoreMul: 1, lifesteal: 0, mslRefund: 0, lootMagnet: 0, dmgReduce: 0,
    mslHard: false, upgrades: [],
    // tech-tree / passive modifiers
    critChance: 0, critMul: 1.7, critChain: false,
    pierce: 0,                                        // extra targets a round punches through
    splashRadius: 0, splashDmg: 0,
    mslSwarm: 0,                                      // extra missiles per launch
    chainRadius: 0, chainDmg: 0, chainProp: false,    // kill detonations (chainProp: cascade)
    shieldOnKill: 0, overshieldCap: 0, vampShield: 0,
    reactive: 0,                                      // shield-break pulse damage
    pointDefense: 0,                                  // chance/s to swat an incoming missile
    burnDps: 0, burnTime: 0, burnSpread: false,
    empKill: 0,                                       // kill shock radius
    escortPD: false,                                  // wingmen run their own point-defense
    frenzyOnKill: 0, frenzy: 0, frenzyMax: 0,
    speedMul: 1, turnMul: 1,
    alphaMul: 1,                                      // damage vs undamaged targets
    berserk: 0,                                       // bonus damage as HP falls
    execThresh: 0,                                    // finish low-HP non-boss foes
    rpPerKill: 0,
    comboDmg: 0,                                      // damage per combo point (capped)
    gunScavenge: 0,                                   // rounds recovered per kill
    slowOnKill: 0,                                    // seconds of bullet-time per kill
    flakFlares: 0,                                    // flare burnout damage
    execBlast: 0,                                     // execution detonation damage
    cheatDeath: false, _cheatUsed: false,             // survive one lethal blow per wave
    tp: 0, tech: ['core'], techRepeat: {}, rpMul: 1,
    special: { id: j.ability ? j.id : null, cd: 0, max: SPECIAL_CD[j.id] || 15 },   // slot 1: native special (null on FT-1)
    special2: { id: null, cd: 0, max: 15 },            // slot 2: startGame fills from the saved equip

    damageFlash: 0, shake: 0, hurtDir: null, hurtT: 0,
    incoming: false, _gpwsT: 0, _missT: 0, _lockT: 0, _trailT: 0, _look: null, _lbPrev: false, _wakeT: 0,
  };
  applyJetPassives(player, j);
  mesh.position.set(0, terrainH(0, 3200) + 950, 3200);
  mesh.quaternion.identity();
}
/* per-jet passive: one strength + a matching weakness (hpMul folds into current + max HP) */
function applyJetPassives(p, j) {
  switch (j.id) {
    case 'F-22': // PRECISION GUNS
      p.gunDmgMul = 1.2; p.critChance = 0.1; break;
    case 'SU-57': // SUPERMANEUVER
      p.turnMul = 1.12; p.berserk = Math.max(p.berserk, 0.2); p.lockSpeedMul = 0.85; p.hpMul = 0.95; break;
    case 'J-20': // PL-15 SNIPER
      p.noCannon = true; p.bullets = 0; p.maxBullets = 0;
      p.missileDmgMul = 1.5; p.lockSpeedMul = 0.55; p.mslEvade = 0.25;
      p.splashRadius = 220; p.splashDmg = 14;
      p.missiles += 10; p.maxMissiles += 10; break;
    case 'F-35': // SENSOR FUSION
      p.mslEvade = 0.45; p.lockSpeedMul = 0.85; p.gunDmgMul = 0.9; p.mslHard = true; break;
    case 'EFT': // ENERGY FIGHTER
      p.gunDmgMul = 1.15; p.turnMul = 1.1; p.lockSpeedMul = 0.85;
      p.flares = Math.max(2, p.flares - 4); p.maxFlares = Math.max(2, p.maxFlares - 4); break;
    case 'RAFALE': // SPECTRA SUITE
      p.flares += 6; p.maxFlares += 6; p.flarePro = 1; p.pointDefense = 0.25; p.lockSpeedMul = 0.9; break;
    case 'TEJAS': // FEATHERWEIGHT
      p.shieldRegenMul = 2.2; p.turnMul = 1.14; p.hpMul = 0.7; break;
    case 'FA18': // ORDNANCE TRUCK
      p.missiles += 6; p.maxMissiles += 6; p.bullets += 400; p.maxBullets += 400; p.lifesteal += 6; p.hpMul = 1.15; break;
    case 'J-36': // SATURATION PLATFORM
      p.missiles += 16; p.maxMissiles += 20; p.bullets += 300; p.maxBullets += 300;
      p.gunDmgMul = 1.1; p.lockSpeedMul = 0.85; p.splashRadius = 300; p.splashDmg = 18; p.turnMul = 0.9; p.hpMul = 1.22; break;
    case 'F-47': // WING QUARTERBACK
      p.gunDmgMul = 1.1; p.missileDmgMul = 1.1; p.lockSpeedMul = 0.7; p.mslEvade = 0.2;
      wingDmgMul = Math.max(wingDmgMul, 1.25); break;
    case 'J-50': // PHANTOM AGILITY
      p.mslEvade = 0.38; p.lockSpeedMul = 0.8; p.turnMul = 1.15; p.critChance = 0.1; p.hpMul = 0.9; break;
  }
  if (p.hpMul) { p.maxHp = Math.round(p.maxHp * p.hpMul); p.hp = p.maxHp; }
}

const CALLPFX = ['BANDIT','BOGEY','TANGO','VENOM','GHOST','REAPER','TALON','VIPER','RAVEN','SPECTRE'];
function genCallsign(pfx) { return (pfx || CALLPFX[randInt(0, CALLPFX.length - 1)]) + '-' + randInt(1, 99).toString().padStart(2, '0'); }

function createEnemy(type, pos, opts) {
  opts = opts || {};
  let mesh, hp, shapeKey;
  if (type === 'boss') { mesh = buildBoss(); hp = 1000 + wave * 70; }
  else if (type === 'ground') {
    const gk = opts.gkind || 'sam';
    mesh = gk === 'aaa' ? buildAAA() : gk === 'radar' ? buildRadar() : gk === 'truck' ? buildTruck() : buildGround();
    hp = gk === 'radar' ? 110 : gk === 'truck' ? 45 : gk === 'aaa' ? 90 : 75;
  }
  else if (type === 'drone') { mesh = buildDrone(); hp = 16 + wave * 2.2; }   // steep growth keeps late swarms from being one-tapped
  else if (type === 'bomber') {
    mesh = buildJetOrGLTF(0x8a9468, 0xffb060, SHAPES.BOMBER, true, { enemy: true });
    if (!mesh.userData.gltf) mesh.scale.setScalar(1.7);   // glTF is pre-scaled
    hp = 240 + wave * 8;
  }
  else {
    const pool = opts.shapePool || FIGHTER_SHAPES;
    shapeKey = pool[randInt(0, pool.length - 1)];
    mesh = buildJetOrGLTF(0xff5a5a, 0xff2a2a, SHAPES[shapeKey] || SHAPES.ENEMY, !!opts.useGLTF, { enemy: true });   // only aces/rivals set useGLTF
    hp = 46 + wave * 4;
  }
  scene.add(mesh); mesh.position.copy(pos);
  if (type === 'ground') mesh.position.y = Math.max(pos.y, surfaceH(pos.x, pos.z));   // never below the visible surface
  if (mesh.userData.body) { mesh.userData.body.emissive = new THREE.Color(type === 'boss' ? 0x550033 : 0x3a0606); mesh.userData.body.emissiveIntensity = 0.7; }
  // ~40% of fighters are aggressive (sharper turn, tighter cadence) — orthogonal to `archetype`
  const aggressive = type === 'fighter' && Math.random() < 0.4;
  const fighterTurn = type === 'fighter'
    ? (aggressive ? rand(1.18, 1.5) : rand(0.85, 1.15))
    : rand(0.95, 1.32);
  const fighterFireCd = aggressive ? rand(0.45, 1.1) : rand(0.6, 2);
  const e = {
    group: mesh, type, hp, maxHp: hp, aggressive, aimingPlayer: false,
    vel: new THREE.Vector3(), speed: type === 'ground' ? 0 : rand(150, 205),
    turnRate: type === 'boss' ? 0.82 : type === 'ground' ? 0 : fighterTurn,
    logicQuat: mesh.quaternion.clone(), bank: 0, baseScale: mesh.scale.x,
    fireCd: fighterFireCd, missileCd: rand(3, 7), flareCd: 0, trailT: 0,
    gunRun: 0, gunRunCd: rand(2.5, 5.5),
    orbitSign: Math.random() < 0.5 ? -1 : 1,
    // duelist / baiter (jukes off locks) / decoy (proactive flares) / pincer (pairs up to flank)
    archetype: type === 'fighter' ? pickArchetype(Math.random, wave, { elite: !!opts.elite }) : 'duelist',
    jinkCd: 0, pincerPartner: null,
    state: 'engage', alive: true, isInCloud: false, hitFlash: 0,
    marker: type === 'drone' ? null : makeMarker(type),
    callsign: type === 'fighter' ? genCallsign() : null,
    shapeKey: shapeKey || null,
    gkind: type === 'ground' ? (opts.gkind || 'sam') : null,
  };
  if (type === 'boss')        { e.bulletAmmo = 600; e.missileAmmo = 24; e.flareAmmo = 10; e.phase = 1; }
  else if (type === 'bomber') { e.bulletAmmo = 90;  e.missileAmmo = 2;  e.flareAmmo = 4;  }
  else if (type === 'ground') { e.bulletAmmo = 0; e.missileAmmo = e.gkind === 'sam' ? 4 : 0; e.flareAmmo = 0; }
  else if (type === 'drone')  { e.bulletAmmo = 0;   e.missileAmmo = 0;  e.flareAmmo = 0;  }
  else                        { e.bulletAmmo = 42;  e.missileAmmo = 1;  e.flareAmmo = 0;  }
  e.flares = type === 'fighter' ? (opts.useGLTF ? randInt(2, 3) : 1) : 0;   // applyEvade's pool, separate from flareAmmo
  if (e.marker) scene.add(e.marker);
  run.spawned = (run.spawned || 0) + 1;   // kill-efficiency star denominator
  enemies.push(e); return e;
}
function updateMarker(e) {
  e.marker.position.copy(e.group.position);
  const md = e.group.position.distanceTo(player.group.position);
  let ms = clamp(md * 0.055, 26, 300); if (e.type === 'boss') ms *= 1.7;
  const locked = player.lockedTarget === e;
  if (locked) ms *= 1 + 0.22 * Math.sin(performance.now() * 0.012);
  e.marker.scale.setScalar(ms);
  e.marker.material.opacity = e.isInCloud ? 0.22 : (locked ? 1.0 : 0.8);
}

/* hit feedback: brief scale "pop" while hitFlash counts down */
function tickHitFlash(e, dt, pop) { if (e.hitFlash > 0) { e.hitFlash -= dt; e.group.scale.setScalar(e.baseScale * (1 + (e.hitFlash > 0 ? pop : 0))); } }

function activeEnemyMissiles() { let n = 0; for (let i = 0; i < missiles.length; i++) if (missiles[i].enemy) n++; return n; }
// One scan serves tactical steering, elite countermeasures and evasion.
function nearestMissileSq(e) {
  let nearest = Infinity;
  for (const m of missiles) {
    if (!m.enemy && m.target === e) nearest = Math.min(nearest, m.mesh.position.distanceToSquared(e.group.position));
  }
  return nearest;
}

/* enemy death/despawn: the pure clearLockIf decides the player's new lock (lockTarget = candidate,
   lockedTarget = promoted lock) */
function clearLocks(e) {
  const next = clearLockIf({ target: player.lockedTarget, candidate: player.lockTarget, progress: player.lockProgress }, e);
  player.lockedTarget = next.target;
  player.lockTarget = next.candidate;
  player.lockProgress = next.progress;
}

function fireRivalSpecial(e) {
  const kind = rivalSpecialFor(e.shapeKey);
  if (e.group.userData.body) { e.group.userData.body.emissiveIntensity = 2.2; setTimeout(() => { if (e.group.userData.body) e.group.userData.body.emissiveIntensity = 1.0; }, 500); }
  audio.power();
  if (kind === 'OVERDRIVE') { e.sprintTimer = 4; }
  else if (kind === 'VOLLEY') { e._volley = 3; e._volleyT = 0; }
  else if (kind === 'FLARESTORM') { enemyFlares(e); enemyFlares(e); enemyFlares(e); }
  else if (kind === 'GHOST') { e._ghostT = 3; clearLocks(e); }
}

/* rival escape run: burn away from the player, flare against missiles, vanish past 5000u.
   Returns true once despawned (caller must stop processing it this frame). */
function updateRivalFlee(e, dt) {
  const away = t1.copy(e.group.position).sub(player.group.position);
  const dist = away.length();
  away.multiplyScalar(1 / Math.max(dist, 0.001)); away.y = Math.max(away.y, 0.05); away.normalize();
  dirToQuat(away, q1);
  e.logicQuat.rotateTowards(q1, e.turnRate * 1.4 * dt);
  const nf = fwdQ(e.logicQuat, t4);
  e.group.quaternion.copy(e.logicQuat);
  e.speed = lerp(e.speed, 360, dt * 2);
  e.vel.copy(nf).multiplyScalar(e.speed);
  e.group.position.addScaledVector(e.vel, dt);
  e.flareCd -= dt;
  if (e.flareCd <= 0 && e.flareAmmo > 0 && nearestMissileSq(e) < Infinity) { enemyFlares(e); e.flareCd = 1.6; }
  updateMarker(e);
  if (dist > 5000) {
    e.alive = false;
    despawnEnemy(e);
    clearLocks(e);
    rivalEscaped({ missiles: run.pMissiles, gunKills: run.pGunKills, flares: run.pFlares, wingmen: wingmen.length });
    showBanner('☠ ' + e.callsign + ' WITHDRAWS — HE WILL RETURN STRONGER ☠');
    return true;
  }
  return false;
}

/* status effects for every enemy type (ticked before the per-type AI so a burn can finish a foe) */
function tickEnemyStatus(e, dt) {
  if (e.stun > 0) {
    e.stun -= dt;
    e.stunSparkT = (e.stunSparkT || 0) - dt;
    if (e.stunSparkT <= 0) { e.stunSparkT = 0.08; spawnTrail(e.group.position, 0x6cc8ff, 0.7); }
  }
  if (e.burnT > 0) {
    e.burnT -= dt;
    e.burnTickT = (e.burnTickT || 0) - dt;
    if (e.burnTickT <= 0) {
      e.burnTickT = 0.4;
      damageEnemy(e, e.burnDps * 0.4, e.group.position, true);   // DoT counts as player damage
      if (e.alive) spawnSmoke(e.group.position, 0xff7a2a, 0.6);
    }
  }
}
const _patrolQ = new THREE.Quaternion();
/* STEALTH patrol (ADR-0006): sweeps a forward vision cone on its orbit and never fires. Cone LOS
   (e.coneLOS, 0..1) feeds the detection meter and raises e.suspicion; past the threshold it hunts
   e.lastSeen — re-acquiring LOS there blows cover (go loud), a timeout returns it to route.
   stealthConeLOS: planar angle from facing to player within cone + ring range → centred × close. */
function stealthConeLOS(e) {
  const dx = player.group.position.x - e.group.position.x;
  const dz = player.group.position.z - e.group.position.z;
  const dist = Math.hypot(dx, dz);
  const range = e.detectR || 800;
  if (dist < 1 || dist > range) return 0;
  const fwd = fwdQ(e.logicQuat, t3);
  const fl = Math.hypot(fwd.x, fwd.z); if (fl < 1e-4) return 0;
  const ang = Math.acos(clamp((fwd.x * dx + fwd.z * dz) / (fl * dist), -1, 1));
  if (ang > STEALTH_CONE_HALF) return 0;
  const centred = 1 - ang / STEALTH_CONE_HALF;
  const close = 1 - dist / range;
  return clamp(centred * (0.4 + 0.6 * close), 0, 1);
}
/* RAIDER: a fighter with e.raid (an ally) flies inbound → strafe → extend runs on it; the pure raidMode
   drops it to 'engage' when the player threatens it. Returns true while raiding (normal AI skipped). */
const RAID_DMG = { truck: 2.3, transport: 1.45, outpost: 0.75, ship: 0.85 };   // per 0.2s strafe tick
function updateRaider(e, dt) {
  let tg = e.raid;
  if (!tg || !tg.alive || tg.delivered) tg = e.raid = pickRaidTarget(e.group.position);
  if (!tg) { e.raid = null; e.raidMode = null; return false; }
  const tp = tg.group.position, ep = e.group.position;
  const dx = tp.x - ep.x, dz = tp.z - ep.z, dT = Math.hypot(dx, dz);
  const dP = ep.distanceTo(player.group.position);
  const hitAgo = e.lastHitT ? (performance.now() - e.lastHitT) / 1000 : 99;
  const pf = fwdOf(player.group, t4);   // player's nose on this raider? (~22° cone)
  const threatened = dP > 1 && ((ep.x - player.group.position.x) * pf.x + (ep.y - player.group.position.y) * pf.y + (ep.z - player.group.position.z) * pf.z) / dP > 0.93;
  const r = raidMode(e.raidMode || 'inbound', { dTarget: dT, dPlayer: dP, hitAgo: hitAgo, threatened: threatened, extendT: e.raidExtendT, dt: dt });
  e.raidMode = r.mode; e.raidExtendT = r.extendT;
  if (r.mode === 'engage') return false;
  e.aimingPlayer = false;
  const groundY = tg.air ? tp.y - 30 : Math.max(terrainH(tp.x, tp.z), SEA_LEVEL_Y);
  const desired = t2;
  if (r.mode === 'extend') {                       // pull off + climb
    desired.set(-dx / (dT || 1), 0.45, -dz / (dT || 1));
    e.speed = lerp(e.speed, 250, dt);
  } else if (r.mode === 'strafe') {                // shallow dive at the target
    desired.set(dx, (groundY + 30) - ep.y, dz).normalize();
    e.speed = lerp(e.speed, 235, dt);
  } else {                                          // inbound: toward a point above the target
    desired.set(dx, (groundY + 380) - ep.y, dz).normalize();
    e.speed = lerp(e.speed, 245, dt);
  }
  const agl = ep.y - terrainH(ep.x, ep.z);
  if (agl < 160) desired.y = Math.max(desired.y, 0.5);
  desired.normalize();
  dirToQuat(desired, q1);
  const fwd = fwdQ(e.logicQuat, t3);
  e.logicQuat.rotateTowards(q1, e.turnRate * 1.15 * dt * (e.stun > 0 ? 0.35 : 1));
  const nf = fwdQ(e.logicQuat, t4);
  const cross = t5.copy(fwd).cross(nf);
  e.bank = damp(e.bank, clamp(-cross.y * 6, -1, 1), 6, dt);
  q2.setFromAxisAngle(ZAX, e.bank);
  e.group.quaternion.copy(e.logicQuat).multiply(q2);
  e.vel.copy(nf).multiplyScalar(e.speed);
  ep.addScaledVector(e.vel, dt);
  e.isInCloud = inCloud(ep);
  animEngines(e.group, 0.85);
  e.trailT -= dt;
  if (e.trailT <= 0 && !e.isInCloud) { spawnTrail(ep, 0xffb4b4, 0.4); e.trailT = 0.06; }
  // strafe: tracers are visual; damage is deterministic while lined up and in range
  if (r.mode === 'strafe' && dT < 950) {
    const toT = t5.set(dx, groundY + 4 - ep.y, dz).normalize();
    if (nf.dot(toT) > 0.93) {
      e.raidFireCd = (e.raidFireCd || 0) - dt;
      if (e.raidFireCd <= 0) {
        e.raidFireCd = 0.2;
        spawnBullet(true, 4, 1.1, ep, nf, 12, toT, 1150);
        damageAlly(tg, (RAID_DMG[tg.kind] || 2) * DIFFS[difficulty].dmg);
        if (Math.random() < 0.35) spawnSmoke(t1.set(tp.x + rand(-14, 14), tp.y + 4, tp.z + rand(-14, 14)), 0x3a3a3a, 0.8);
        audio.enemyGun();
      }
    }
  }
  updateMarker(e);
  tickHitFlash(e, dt, 0.14);
  return true;
}
function updateStealthPatrol(e, dt) {
  e.aimingPlayer = false;
  if (e.suspicion == null) e.suspicion = 0;

  const los = stealthConeLOS(e);
  e.coneLOS = los;   // missions.js meter reads the max across live patrols
  if (los > 0) {
    e.suspicion = Math.min(2, e.suspicion + STEALTH_SUSPICION_RISE * dt);
    const ls = e.lastSeen || (e.lastSeen = { x: 0, y: 0, z: 0 });
    ls.x = player.group.position.x; ls.y = player.group.position.y; ls.z = player.group.position.z;
  } else {
    e.suspicion = Math.max(0, e.suspicion - STEALTH_SUSPICION_DECAY * dt);
  }

  if (!e.investigating && e.suspicion >= STEALTH_SUSPICION_THRESHOLD && e.lastSeen) {
    e.investigating = true; e.investigateT = STEALTH_INVESTIGATE_TIMEOUT;
  }
  if (e.investigating) {
    if (los > 0.15) { blowStealthCover(); return; }
    e.investigateT -= dt;
    if (e.investigateT <= 0 || e.suspicion <= 0.05) e.investigating = false;
  }

  // investigate: yaw toward the last-seen point at boosted speed; else lazy orbit of the post
  if (e.investigating && e.lastSeen) {
    const tx = e.lastSeen.x - e.group.position.x, tz = e.lastSeen.z - e.group.position.z;
    const desired = Math.atan2(tx, tz);
    const fwd = fwdQ(e.logicQuat, t3); const cur = Math.atan2(fwd.x, fwd.z);
    let dA = desired - cur; while (dA > Math.PI) dA -= TWO_PI; while (dA < -Math.PI) dA += TWO_PI;
    _patrolQ.setFromAxisAngle(UPV, clamp(dA, -1.4 * dt, 1.4 * dt));
    e.group.quaternion.premultiply(_patrolQ); e.logicQuat.premultiply(_patrolQ);
  } else {
    _patrolQ.setFromAxisAngle(UPV, (e.orbitSign || 1) * 0.16 * dt);
    e.group.quaternion.premultiply(_patrolQ); e.logicQuat.premultiply(_patrolQ);
  }
  const spd = (e.patrolSpeed || 300) * (e.investigating ? STEALTH_INVESTIGATE_SPEED_MUL : 1);
  const fwd = fwdQ(e.logicQuat, t3);
  e.group.position.addScaledVector(fwd, spd * dt);
  const ay = (e.patrolAlt || 1100) - e.group.position.y;
  e.group.position.y += clamp(ay, -120, 120) * dt;
  animEngines(e.group, e.investigating ? 0.85 : 0.55);
  updateMarker(e);
}
/* reused inputs for the pure per-frame deciders (none retain their input) */
const _tacIn = { dist: 0, incoming: false, archetype: 'duelist', lockedByPlayer: false, prefRange: 0, nearRange: 0 };
const _jinkIn = { lockedByPlayer: false, jinkCd: 0 };
const _aimIn = { ang: 0, dist: 0, gunCone: 0, gunRange: 0, engaged: true, canSee: false };
const _evadeState = { lastEvade: undefined, flares: 0 }, _evadeThreat = { lockProgress: 0, missileDist: Infinity };
function updateEnemy(e, dt) {
  if (e.type === 'ground') { updateGround(e, dt); return; }
  if (e.type === 'drone') { updateDrone(e, dt); return; }
  if (e.type === 'bomber') { updateBomber(e, dt); return; }
  if (e.patrol && !stealthBlown) { updateStealthPatrol(e, dt); return; }
  if (e.raid && updateRaider(e, dt)) return;
  if (applyFormationSteer(e, dt)) return;
  const toP = t1.copy(player.group.position).sub(e.group.position);
  const dist = toP.length();
  toP.multiplyScalar(1 / Math.max(dist, 0.001));
  const fwd = fwdQ(e.logicQuat, t3);
  animEngines(e.group, clamp((e.speed || 480) / 700, 0.35, 1));

  const prev = e.state;
  let missileSq = nearestMissileSq(e);
  const incoming = missileSq < 640000;
  if (e.elite && !e.desprintUsed && e.hp / e.maxHp < 0.3) { e.desprintUsed = true; e.sprintTimer = 2.5; e.orbitSign *= -1; }
  if (e.rival && !e.noFlee && !e.fleeing && e.hp / e.maxHp < 0.2) { e.fleeing = true; e.sprintTimer = 9; showBanner('☠ ' + e.callsign + ' IS BREAKING OFF ☠'); }
  if (e.rival && e.fleeing) {
    if (updateRivalFlee(e, dt)) return;
    missileSq = nearestMissileSq(e);   // flee moved the aircraft
  }
  if (e.rival && !e.fleeing) {
    e.rivalSpCd -= dt;
    if (e.rivalSpCd <= 0) { e.rivalSpCd = 12; fireRivalSpecial(e); }
    if (e._volley > 0) {
      e._volleyT -= dt;
      if (e._volleyT <= 0 && e.missileAmmo > 0) {
        const dir = t1.copy(player.group.position).sub(e.group.position).normalize();
        spawnMissile(t2.copy(e.group.position), dir, null, true, 1);
        e._volley--; e._volleyT = 0.3; audio.missile();
      }
    }
    if (e._ghostT > 0) { e._ghostT -= dt; if (e.marker) e.marker.visible = e._ghostT <= 0; }
    else if (e.marker && !e.marker.visible) e.marker.visible = true;
  }
  if (e.elite && e.flareCd <= 0 && e.flareAmmo > 0 && missileSq < 1440000) { enemyFlares(e); e.flareCd = 2.0; }
  applyEvade(e, dt, missileSq);
  e.jinkCd -= dt;
  const lockedByPlayer = (player.lockTarget === e) || (player.lockedTarget === e);
  if (e.archetype === 'pincer') {
    // lazy pairing (enemies spawn one at a time): link with a partnerless pincer, bracket via opposite orbit sign
    if (!e.pincerPartner || !e.pincerPartner.alive) {
      e.pincerPartner = null;
      for (let i = 0; i < enemies.length; i++) { const o = enemies[i]; if (o !== e && o.alive && o.type === 'fighter' && o.archetype === 'pincer' && (!o.pincerPartner || !o.pincerPartner.alive)) { e.pincerPartner = o; o.pincerPartner = e; break; } }
    }
    if (e.pincerPartner && e.pincerPartner.alive) e.orbitSign = pincerSign(e.pincerPartner.orbitSign);
  } else if (e.archetype === 'decoy' && lockedByPlayer && e.flareCd <= 0 && e.flareAmmo > 0) {
    // decoy pops chaff the moment it's locked, not only when a missile is inbound
    enemyFlares(e); e.flareCd = 2.3;
  }
  const PREF = e.type === 'boss' ? 1700 : 1250;
  const NEAR = e.type === 'boss' ? 1150 : 760;
  const ti = _tacIn; ti.dist = dist; ti.incoming = incoming; ti.archetype = e.archetype; ti.lockedByPlayer = lockedByPlayer; ti.prefRange = PREF; ti.nearRange = NEAR;
  e.state = enemyTacticalState(prev, ti);

  let desired = t2;
  if (e.state === 'evade') {
    desired.copy(e.group.position).sub(player.group.position).setLength(1); desired.y += 0.22;
    t5.copy(toP).cross(UPV).multiplyScalar(e.orbitSign * 0.5); desired.add(t5).normalize();
    e.flareCd -= dt; if (e.flareCd <= 0 && e.flareAmmo > 0) { enemyFlares(e); e.flareCd = 2.6; }
    e.speed = lerp(e.speed, 252, dt);
  } else if (e.state === 'extend') {
    desired.copy(e.group.position).sub(player.group.position).normalize();
    t5.copy(toP).cross(UPV).multiplyScalar(e.orbitSign * 0.6); desired.add(t5).normalize(); desired.y += 0.04;
    e.speed = lerp(e.speed, 242, dt);
  } else {
    const cad = gunRunCadence(e, dt);
    e.gunRun = cad.gunRun; e.gunRunCd = cad.gunRunCd;
    const tracking = cad.tracking;
    const rangeErr = clamp((dist - PREF) / PREF, -1, 1);
    t4.copy(toP).multiplyScalar(tracking ? Math.max(rangeErr, -0.15) : rangeErr);
    t5.copy(toP).cross(UPV).multiplyScalar(e.orbitSign * (tracking ? 0.3 : 1));
    desired.copy(t4).add(t5).normalize();
    const lead = interceptPoint(e.group.position, player.group.position, player.vel, 1400, tLead);
    if (lead) { tA.copy(lead).sub(e.group.position).normalize(); desired.lerp(tA, tracking ? 0.8 : 0.25).normalize(); }
    e.speed = lerp(e.speed, tracking ? (e.type === 'boss' ? 200 : 226) : (e.type === 'boss' ? 178 : 198), dt);
  }
  const agl = e.group.position.y - terrainH(e.group.position.x, e.group.position.z);
  if (agl < 220) desired.y = Math.max(desired.y, 0.45);
  // campaign boss: phase 1 is applied lazily here (bossEnterPhase only fires on crossing 2/3)
  if (e._phaseCfg) {
    if (e.phase === 1 && !e.phaseState) bossApplyPhase(e, 1);
    bossPatternSteer(e, dt, desired, toP, dist, lockedByPlayer);
  }
  // _jinkT = hard lateral break + turn boost (baiter jukes, boss mirror, evade break-turns)
  let turnMul = 1;
  _jinkIn.lockedByPlayer = lockedByPlayer; _jinkIn.jinkCd = e.jinkCd;
  if (e.archetype === 'baiter' && shouldJink(_jinkIn)) {
    e.jinkCd = rand(1.4, 2.2);
    e.orbitSign = -e.orbitSign;
    e._jinkT = 0.5;
  }
  if (e._jinkT > 0) {
    e._jinkT -= dt;
    t5.copy(toP).cross(UPV).multiplyScalar(e.orbitSign * 1.1); desired.add(t5);
    turnMul = 1.6;
  }
  desired.normalize();
  if (e.elite && e.sprintTimer > 0) { e.sprintTimer -= dt; e.speed = lerp(e.speed, 340, dt * 2.5); }

  dirToQuat(desired, q1);
  e.logicQuat.rotateTowards(q1, e.turnRate * turnMul * dt * (e.stun > 0 ? 0.35 : 1));   // EMP stun wallows
  const nf = fwdQ(e.logicQuat, t4);
  const cross = t5.copy(fwd).cross(nf);
  e.bank = damp(e.bank, clamp(-cross.y * 6, -1, 1), 6, dt);
  q2.setFromAxisAngle(ZAX, e.bank);
  e.group.quaternion.copy(e.logicQuat).multiply(q2);

  e.vel.copy(nf).multiplyScalar(e.speed);
  e.group.position.addScaledVector(e.vel, dt);
  e.isInCloud = inCloud(e.group.position);
  e.trailT -= dt;
  if (e.trailT <= 0 && !e.isInCloud && e.speed > 160) { spawnTrail(e.group.position, e.type === 'boss' ? 0xff9adf : 0xffb4b4, 0.4); e.trailT = 0.06; }
  updateMarker(e);

  if (e.group.userData.ring) e.group.userData.ring.rotation.z += dt * 2;
  tickHitFlash(e, dt, 0.14);

  const scrambled = (player.empBurst > 0 && e.group.position.distanceToSquared(player.group.position) < 1960000) || (e.stun > 0);
  if (scrambled) { e.fireCd = Math.max(e.fireCd, 1.4); e.missileCd = Math.max(e.missileCd, 3); }
  const jammed = player.jammer > 0;

  const visible = !player.stealth;
  e.aimingPlayer = false;
  if (e.state === 'engage' && visible && !scrambled) {
    const ang = nf.angleTo(toP);
    const df = DIFFS[difficulty].fire, dms = DIFFS[difficulty].missile;
    const enr = e.phase >= 3 ? 0.42 : e.phase >= 2 ? 0.55 : 1;   // boss phases tighten fire cadence
    e.fireCd -= dt;
    const gunCone = e.gunRun > 0 ? 0.34 : 0.24;
    const gunRange = e.type === 'boss' ? 2200 : 1750;
    const ai = _aimIn; ai.ang = ang; ai.dist = dist; ai.gunCone = gunCone; ai.gunRange = gunRange; ai.canSee = visible;
    e.aimingPlayer = enemyIsAimingPlayer(ai);
    if (ang < gunCone && dist < gunRange && e.fireCd <= 0 && e.bulletAmmo > 0) {
      const wm = (wingmen.length && Math.random() < 0.34) ? firstAliveWingman() : null;
      enemyFireGun(e, wm);
      if (e.type === 'boss') { enemyFireGun(e); enemyFireGun(e); }
      else if (e.elite && e.gunRun > 0 && dist < 900) { enemyFireGun(e); }
      e.fireCd = (e.type === 'boss' ? rand(0.24, 0.5) : (e.gunRun > 0 ? rand(0.14, 0.26) : rand(0.4, 0.75))) * df * enr * (e.aggressive ? 0.78 : 1);
    }
    // jamming shuts down launches
    e.missileCd -= dt;
    const cap = e.type === 'boss' ? 8 : 6;
    const mslRange = e.type === 'boss' ? 3000 : 2600;
    if (!jammed && dist < mslRange && dist > 360 && ang < 0.6 && e.missileCd <= 0 && e.missileAmmo > 0 && activeEnemyMissiles() < cap) {
      enemyFireMissile(e);
      if (e.type === 'boss') { enemyFireMissile(e); if (e.phase >= 2) enemyFireMissile(e); if (e.phase >= 3) enemyFireMissile(e); }
      else if (e.campaignBoss) { if (e.phase >= 2) enemyFireMissile(e); for (let k = 0; k < ((e.phaseState && e.phaseState.extraMissiles) || 0) / 2; k++) enemyFireMissile(e); }
      e.missileCd = (e.type === 'boss' ? rand(3.5, 6) : rand(5, 9)) * dms * enr;
    }
  }
  if (e.type === 'boss' && !(e.stun > 0)) updateBossSpecials(e, dt, dist);
}

/* campaign boss: e.phaseState.pattern/flags bias the already-computed `desired`. Only touches scratch
   tA, which updateEnemy no longer reads after this call. */
function bossPatternSteer(e, dt, desired, toP, dist, lockedByPlayer) {
  const pat = e.phaseState ? e.phaseState.pattern : null;
  if (pat === 'standoff') {
    // BVR: refuse the gun merge
    if (dist < 2400) { desired.copy(e.group.position).sub(player.group.position).normalize(); desired.y += 0.05; desired.normalize(); }
  } else if (pat === 'headOn') {
    const lead = interceptPoint(e.group.position, player.group.position, player.vel, 1400, tLead);
    if (lead) { tA.copy(lead).sub(e.group.position).normalize(); desired.lerp(tA, 0.85).normalize(); }
    else { desired.lerp(toP, 0.85).normalize(); }
    e.speed = lerp(e.speed, 300, dt);
  } else if (pat === 'dive') {
    // climb to a perch, then dive (hysteresis so it commits)
    const agl = e.group.position.y - terrainH(e.group.position.x, e.group.position.z);
    if (!e._diving && agl > 2000) e._diving = true;
    else if (e._diving && agl < 700) e._diving = false;
    if (e._diving) { desired.copy(toP); desired.y = Math.min(desired.y, -0.55); desired.normalize(); e.speed = lerp(e.speed, 320, dt); }
    else { desired.y = Math.max(desired.y, 0.6); desired.normalize(); e.speed = lerp(e.speed, 230, dt); }
  }
  const flags = e.phaseState ? e.phaseState.flags : null;
  if (flags && flags.length) {
    if (flags.indexOf('chaff') >= 0) {
      e._chaffCd = (e._chaffCd || 0) - dt;
      if (e._chaffCd <= 0 && e.flareAmmo > 0) { enemyFlares(e); e._chaffCd = 1.8; }
    }
    // mirror: on lock, cycle 3 canned reactions, each also flipping into a _jinkT break
    if (flags.indexOf('mirror') >= 0) {
      e._mirrorCd = (e._mirrorCd || 0) - dt;
      if (lockedByPlayer && e._mirrorCd <= 0) {
        e._mirrorCd = 2.4;
        e._mirrorMove = ((e._mirrorMove || 0) + 1) % 3;   // 0=break left/right, 1=hard break + dump chaff, 2=extend
        e.orbitSign = -e.orbitSign;
        e._jinkT = 0.5;
        if (e._mirrorMove === 1 && e.flareAmmo > 0) enemyFlares(e);
        else if (e._mirrorMove === 2) { desired.copy(e.group.position).sub(player.group.position).normalize(); desired.y += 0.04; desired.normalize(); }
      }
    }
  }
}

function updateBomber(e, dt) {
  if (e.raid) {   // raiding bomber: bore in on the ally, release a stick over it, then egress
    const tg = (e.raid.alive && !e.raid.delivered) ? e.raid : pickRaidTarget(e.group.position);
    e.raid = tg || null;
    if (tg && !e.bombed) {
      const dx = tg.group.position.x - e.group.position.x, dz = tg.group.position.z - e.group.position.z;
      const dh = Math.hypot(dx, dz);
      e.escapeDir.set(dx / (dh || 1), 0, dz / (dh || 1));
      e.raidDist = dh;
      if (dh < 230 + e.speed * 0.9) { e.bombed = true; dropBombs(e, tg); }   // lead the release by ~0.9s of travel
    }
  }
  const desired = t2.copy(e.escapeDir);
  const agl = e.group.position.y - terrainH(e.group.position.x, e.group.position.z);
  if (agl < 320) desired.y = Math.max(desired.y, 0.18);
  desired.normalize();
  dirToQuat(desired, q1);
  const pf = fwdQ(e.logicQuat, t4);   // heading BEFORE the turn — bank follows the turn rate
  e.logicQuat.rotateTowards(q1, 0.5 * dt * (e.stun > 0 ? 0.35 : 1));
  const nf = fwdQ(e.logicQuat, t3);
  const cross = t5.copy(pf).cross(nf);
  e.bank = damp(e.bank, clamp(-cross.y / Math.max(dt, 1e-3) * 0.9, -0.5, 0.5), 3, dt);   // ~0.45 rad at the 0.5 rad/s max turn
  q2.setFromAxisAngle(ZAX, e.bank);
  e.group.quaternion.copy(e.logicQuat).multiply(q2);
  e.vel.copy(nf).multiplyScalar(e.speed);
  e.group.position.addScaledVector(e.vel, dt);
  e.isInCloud = inCloud(e.group.position);
  e.trailT -= dt;
  if (e.trailT <= 0 && !e.isInCloud) { spawnTrail(e.group.position, 0xffd0a0, 0.45); e.trailT = 0.05; }
  updateMarker(e);
  tickHitFlash(e, dt, 0.08);
  const d = e.group.position.distanceTo(player.group.position);
  const canShoot = !player.stealth && player.empBurst <= 0 && !(e.stun > 0);
  if (d < 1500 && canShoot && e.bulletAmmo > 0) { e.fireCd -= dt; if (e.fireCd <= 0) { enemyFireGun(e); e.fireCd = rand(0.5, 1.0) * DIFFS[difficulty].fire; } }
  e.missileCd -= dt;
  if (d < 2600 && canShoot && player.jammer <= 0 && e.missileAmmo > 0 && e.missileCd <= 0 && activeEnemyMissiles() < 6) {
    const dir = t1.copy(player.group.position).sub(e.group.position).normalize();
    spawnMissile(e.group.position, dir, null, true, 1); e.missileAmmo--; audio.missile();
    e.missileCd = rand(4, 7) * DIFFS[difficulty].missile;
  }
  if (nearestMissileSq(e) < 640000) { e.flareCd -= dt; if (e.flareCd <= 0 && e.flareAmmo > 0) { enemyFlares(e); e.flareCd = 2.2; } }
  if (e.group.position.distanceToSquared(e.spawnPos) > 144000000) {
    e.alive = false; despawnEnemy(e);
    clearLocks(e);
    if (!e.bombed) showBanner(t('banner.bomberEscaped'));
  }
}
function radarUp() { for (let i = 0; i < enemies.length; i++) { const e = enemies[i]; if (e.alive && e.type === 'ground' && e.gkind === 'radar') return true; } return false; }
function updateGround(e, dt) {
  const tur = e.group.userData.turret;
  if (tur) {   // yaw-only traverse to face the player (Blender units turn the turret; box units the whole group)
    const pp = player.group.position, gp = e.group.position, a = Math.atan2(pp.x - gp.x, pp.z - gp.z);
    if (e.group.userData.unitGLB) tur.rotation.y = a + Math.PI - e.group.rotation.y;   // model forward is -Z
    else e.group.rotation.set(0, a, 0);
  }
  const d = e.group.position.distanceTo(player.group.position);
  if (e.gkind === 'radar') {
    if (e.group.userData.dish) e.group.userData.dish.rotation.y += dt * 1.2;
  } else if (e.gkind === 'truck') {
    if (!e.truckDir) e.truckDir = new THREE.Vector3(rand(-1, 1), 0, rand(-1, 1)).normalize();
    e.group.position.addScaledVector(e.truckDir, dt * (e.convoy ? (e.convoySpeed || 46) : 28));
    e.group.position.y = Math.max(terrainH(e.group.position.x, e.group.position.z), surfaceH(e.group.position.x, e.group.position.z));
    if (e.convoy && d > 7800) {   // escaped
      e.alive = false; despawnEnemy(e);
      clearLocks(e);
      showBanner(t('banner.convoyEscaped'));
      return;
    }
  } else if (e.gkind === 'aaa') {
    e.missileCd -= dt;          // reused as the flak timer
    if (d < 1500 && player.group.position.y - e.group.position.y < 1100 && e.missileCd <= 0) {
      e.missileCd = rand(1.1, 1.8);
      flakBurst(e);
    }
  } else {   // 'sam' — radar-boosted when a radar station is alive
    const boosted = radarUp();
    const range = boosted ? 4800 : 3200;
    e.missileCd -= dt;
    if (d < range && !player.stealth && player.empBurst <= 0 && player.jammer <= 0 && !(e.stun > 0) && e.missileCd <= 0 && e.missileAmmo > 0 && activeEnemyMissiles() < 5) {
      const dir = t1.copy(player.group.position).sub(e.group.position).normalize(); dir.y = Math.max(dir.y, 0.35); dir.normalize();
      spawnMissile(t2.copy(e.group.position).setY(e.group.position.y + 9), dir, null, true, 1);
      missiles[missiles.length - 1].fromGround = true;
      e.missileAmmo--; e.missileCd = rand(5, 9) * (boosted ? 0.7 : 1); audio.missile();
    }
  }
  tickHitFlash(e, dt, 0.1);
  updateMarker(e);
}
function flakBurst(e) {
  // proximity burst near the player's predicted position
  const aim = t1.copy(player.group.position).addScaledVector(player.vel, rand(0.4, 0.9));
  aim.x += rand(-90, 90); aim.y += rand(-70, 70); aim.z += rand(-90, 90);
  if (flipReady('flak')) {   // dark airburst, not a full fireball
    audio.explode(false);
    spawnFlip('flak', aim, rand(90, 120), 0.6, null, null, 40);
    const f = particleSprite(glowTex(), true, false, 0xffc070, 0.8);
    f.position.copy(aim); f.scale.setScalar(40); scene.add(f);
    particles.push({ mesh: f, life: 0.12, max: 0.12, type: 'flash', grow: 160 });
  } else explode(aim, false);
  const d2 = aim.distanceToSquared(player.group.position);
  if (d2 < 120 * 120) damagePlayer(rand(5, 9) * (1 - Math.sqrt(d2) / 120), aim);
}

/* kamikaze drone: homes in and detonates on contact; cloak / EMP break its tracking */
function updateDrone(e, dt) {
  const toP = t1.copy(player.group.position).sub(e.group.position);
  const dist = toP.length(); toP.multiplyScalar(1 / Math.max(dist, 0.001));
  const u = e.group.userData;

  const scrambled = (player.empBurst > 0 && e.group.position.distanceToSquared(player.group.position) < 1960000) || (e.stun > 0);
  const canSee = !player.stealth && !scrambled;
  e.speed = lerp(e.speed, canSee ? 320 : 70, dt * (canSee ? 0.9 : 1.6));

  let desired = t2;
  if (canSee) {
    desired.copy(toP);
    const wob = Math.sin(performance.now() * 0.004 + (e.wob || 0)) * 0.14;   // light weave so a swarm fans out
    t5.copy(toP).cross(UPV).multiplyScalar(wob); desired.add(t5).normalize();
  } else {
    desired.copy(fwdQ(e.logicQuat, t3)); desired.y += 0.02;
  }
  const agl = e.group.position.y - terrainH(e.group.position.x, e.group.position.z);
  if (agl < 120) desired.y = Math.max(desired.y, 0.4);
  desired.normalize();

  dirToQuat(desired, q1);
  e.logicQuat.rotateTowards(q1, e.turnRate * dt);
  const nf = fwdQ(e.logicQuat, t4);
  e.group.quaternion.copy(e.logicQuat);
  e.vel.copy(nf).multiplyScalar(e.speed);
  e.group.position.addScaledVector(e.vel, dt);
  e.isInCloud = inCloud(e.group.position);

  e.trailT -= dt;
  if (e.trailT <= 0 && !e.isInCloud) { spawnTrail(e.group.position, 0xff5a3a, 0.5); e.trailT = 0.04; }
  if (u.shell) u.shell.rotation.y += dt * 5;
  const pulse = Math.sin(performance.now() * 0.02 + (e.wob || 0));   // core + glow throb in phase
  if (u.core) u.core.material.emissiveIntensity = 1.2 + 0.6 * pulse;
  if (u.glow) u.glow.material.opacity = 0.6 + 0.35 * pulse;
  tickHitFlash(e, dt, 0.2);

  if (canSee && player.invuln <= 0 && dist < 36) {
    damagePlayer(16, e.group.position);
    e.alive = false; explode(e.group.position, false);
    clearLocks(e);
    return;
  }
  // lifetime self-destruct so drones can never soft-lock a wave
  e.droneLife -= dt;
  if (e.droneLife <= 0) {
    e.alive = false; explode(e.group.position, false);
    clearLocks(e);
  }
}
function enemyFireGun(e, aimObj) {
  if (e.bulletAmmo <= 0) return;
  e.bulletAmmo--;
  let aimPos;
  if (aimObj && aimObj.alive) { aimPos = interceptPoint(e.group.position, aimObj.group.position, aimObj.vel, 1100, tLead) || aimObj.group.position; }
  else if (decoys.length && Math.random() < 0.6) { aimPos = decoys[(Math.random() * decoys.length) | 0].mesh.position; }
  else { aimPos = interceptPoint(e.group.position, player.group.position, player.vel, 1100, tLead) || player.group.position; }
  const dir = t1.copy(aimPos).sub(e.group.position).normalize();
  dir.x += rand(-0.03, 0.03); dir.y += rand(-0.03, 0.03); dir.normalize();
  spawnBullet(true, e.type === 'boss' ? 6 : 4, 2.2, e.group.position, fwdQ(e.logicQuat, t2), 12, dir, 1150);
  audio.enemyGun();
}
function enemyFireMissile(e) { if (e.missileAmmo <= 0) return; e.missileAmmo--; spawnMissile(e.group.position, fwdQ(e.logicQuat, t1), null, true, 1); audio.missile(); }
function enemyFlares(e) {
  if (e.flareAmmo <= 0) return;
  const n = Math.min(2, e.flareAmmo); e.flareAmmo -= n;
  spawnEnemyFlares(e, n, 50);
}
function spawnEnemyFlares(e, n, spread) {
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(ASSET.flareGeo, ASSET.flareMat); m.position.copy(e.group.position); scene.add(m);
    flares.push({ mesh: m, vel: new THREE.Vector3(rand(-spread, spread), rand(-30, -90), rand(-spread, spread)), life: 3, owner: 'enemy' });
  }
}

/* reaction to being locked or shot at (fighters + boss): the pure evadeDecision picks a break-turn —
   via _jinkT, so no turnRate write fights the boss-phase ramp — or a flare from the finite e.flares pool */
function applyEvade(e, dt, missileSq = nearestMissileSq(e)) {
  if (e._evadeBreakT > 0) e._evadeBreakT -= dt;
  const lockProgress = (player.lockedTarget === e) ? 1 : (player.lockTarget === e ? (player.lockProgress || 0) : 0);
  _evadeState.lastEvade = e._evadeLast; _evadeState.flares = e.flares;
  _evadeThreat.lockProgress = lockProgress; _evadeThreat.missileDist = Math.sqrt(missileSq);
  const res = evadeDecision(_evadeState, _evadeThreat, performance.now() / 1000);
  e._evadeLast = res.state.lastEvade;
  e.flares = res.state.flares;
  if (res.action === 'break') {
    e._evadeBreakT = EVADE.breakDur;
    e.orbitSign = -e.orbitSign;
    e._jinkT = Math.max(e._jinkT || 0, EVADE.breakDur);
  } else if (res.action === 'flare') {
    spawnEnemyFlares(e, 3, 60);
  }
}
/* formation FOLLOWER (e.formation; leaders have none) holds a leader-relative slot until formationBreak,
   then flies normal AI for good. Returns true while holding — it then runs updateEnemy's post-movement
   housekeeping (marker/ring/hit-flash) itself. */
function applyFormationSteer(e, dt) {
  const f = e.formation;
  if (!f) return false;
  const leader = f.leaderRef;
  const leaderAlive = !!(leader && leader.alive && leader.group);
  const distToPlayer = e.group.position.distanceTo(player.group.position);
  if (formationBreak(distToPlayer, leaderAlive, FORMATIONS[f.type])) {
    e.formation = null;
    return false;
  }
  // slot = leaderPos + right*offset.x - forward*offset.z (offset.z is "behind" the leader)
  const lf = fwdQ(leader.logicQuat, t3);
  const right = t5.copy(lf).cross(UPV);
  if (right.lengthSq() < 1e-6) right.set(1, 0, 0); else right.normalize();
  const off = f.offset;
  const slot = t4.copy(leader.group.position).addScaledVector(right, off.x).addScaledVector(lf, -off.z);
  const toSlot = t1.copy(slot).sub(e.group.position);
  const gap = toSlot.length();
  const desired = toSlot.multiplyScalar(1 / Math.max(gap, 0.001));
  dirToQuat(desired, q1);
  e.logicQuat.rotateTowards(q1, e.turnRate * 1.5 * dt);     // a touch more agile to hold station
  const nf = fwdQ(e.logicQuat, t2);
  e.bank = damp(e.bank, 0, 4, dt);                          // wings level
  q2.setFromAxisAngle(ZAX, e.bank);
  e.group.quaternion.copy(e.logicQuat).multiply(q2);
  const cruise = leader.speed || 200;
  const tgt = clamp(cruise + gap * 0.9 - 30, 140, 420);     // close the gap, settle near leader speed
  e.speed = lerp(e.speed, tgt, dt * 3);
  e.vel.copy(nf).multiplyScalar(e.speed);
  e.group.position.addScaledVector(e.vel, dt);
  e.isInCloud = inCloud(e.group.position);
  if (e.group.userData.ring) e.group.userData.ring.rotation.z += dt * 2;
  tickHitFlash(e, dt, 0.14);
  animEngines(e.group, 0.7);
  updateMarker(e);
  e.aimingPlayer = false;
  return true;
}
