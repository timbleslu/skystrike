/* Environment prop models (Blender, assets/models — see assets/MANIFEST.json): trees, rocks and
   per-biome buildings for engine.js buildGroundObjects. Loaded once in the background; until a
   family is ready (or if it fails to load) the procedural placeholders stay. Every geometry and
   material here is tagged userData.shared so clearGroundObjects never frees them. Browser-only. */
const PROPS = { veg: null, rocks: null, town: {} };
// the arena is built at ~1.7× real scale (jets are 26 m long), so real-sized props are scaled to match
const PROP_WORLD_SCALE = 1.7;
// per biome: which tree models share the plan's tree slots (picked by a per-tree hash)
const BIOME_TREES = {
  temperate: ['conifer_a', 'broadleaf_a', 'conifer_b', 'broadleaf_b'],
  tropical:  ['palm_a', 'broadleaf_a', 'broadleaf_b', 'palm_a'],
  alpine:    ['conifer_a', 'conifer_b'],
  desert:    ['shrub_desert_a', 'palm_a', 'shrub_desert_a'],
  arctic:    ['conifer_b', 'conifer_a'],
};
const BIOME_BLDS = ['small_house', 'small_house', 'long_house', 'block', 'warehouse', 'small_house', 'long_house', 'tower'];

let _propLoader = null;
function propLoader() {
  if (_propLoader) return _propLoader;
  _propLoader = new THREE.GLTFLoader();
  const draco = new THREE.DRACOLoader(); draco.setDecoderPath('vendor/draco/');
  _propLoader.setDRACOLoader(draco);
  // Three r159 keys textures by URI and sampler index within one GLB. Share that
  // cache only for external atlases with the same directory and sampler table.
  const atlases = new Map();
  _propLoader.register(parser => {
    const { images, samplers } = parser.json;
    if (images?.length && images.every(image => image.uri)) {
      const key = parser.options.path + JSON.stringify(samplers);
      if (!atlases.has(key)) atlases.set(key, {});
      parser.textureCache = atlases.get(key);
    }
    return { name: 'SkystrikeAtlases' };
  });
  return _propLoader;
}
function _shareMesh(m) {
  m.geometry.userData.shared = true;
  m.material.userData.shared = true;
  return { geo: m.geometry, mat: m.material };
}
/* { name: { geo, mat } } for every mesh in a GLB whose name matches pick(name) */
function _loadMeshes(url, pick, done) {
  propLoader().load(url, gltf => {
    const out = {};
    gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse(o => {
      if (!o.isMesh || !pick(o.name)) return;
      // bake node transforms (Y-up conversion, pivots) so instances only add their own
      o.geometry = o.geometry.clone(); o.geometry.applyMatrix4(o.matrixWorld);
      out[o.name] = _shareMesh(o);
    });
    done(out);
  }, undefined, () => done(null));
}

function loadProps() {
  if (PROPS._started || gfxTier === 'low') return;
  PROPS._started = true;
  const kick = () => { if (typeof buildGroundObjects === 'function' && groundObjGroup) buildGroundObjects(); };
  const vegNames = ['conifer_a', 'conifer_b', 'broadleaf_a', 'broadleaf_b', 'palm_a', 'shrub_desert_a'];
  const veg = {}; let left = vegNames.length;
  vegNames.forEach(n => _loadMeshes('assets/models/veg/' + n + '.glb', nm => nm === n + '_lod1', out => {
    if (out && out[n + '_lod1']) veg[n] = out[n + '_lod1'];
    if (--left === 0) { PROPS.veg = veg; kick(); }
  }));
  _loadMeshes('assets/models/rocks/rocks.glb', nm => /_lod1$/.test(nm), out => {
    if (out) PROPS.rocks = Object.keys(out).sort().map(k => out[k]);
    kick();
  });
  ['temperate', 'tropical', 'alpine', 'desert', 'arctic'].forEach(b => _loadMeshes('assets/models/town/' + b + '.glb', () => true, out => {
    if (out) { const t = {}; Object.keys(out).forEach(k => { t[k.replace(b + '_', '')] = out[k]; }); PROPS.town[b] = t; }
    if (b === arenaBiome) kick();
  }));
}

/* split plan objects into buckets by a stable per-object hash: [[key, objs], ...] */
function propBuckets(list, keys, salt) {
  const m = new Map();
  for (const o of list) { const k = keys[Math.floor(_gj(o, salt) * keys.length) % keys.length]; (m.get(k) || m.set(k, []).get(k)).push(o); }
  return [...m.entries()];
}

/* Ground/mission unit models (assets/models/units). Loaded at boot; the build* functions in
   entities.js / missions.js use unitModel() and keep their box-model fallback while loading. */
const UNIT_MODELS = {};
const UNIT_NAMES = ['sam_launcher', 'aaa_gun', 'radar_site', 'truck', 'truck_friendly', 'transport', 'ship_frigate', 'ship_cargo', 'outpost'];
function loadUnitModels() {
  if (UNIT_MODELS._started) return;
  UNIT_MODELS._started = true;
  // missiles in flight: the Blender AAM (painted bands/markings) replaces the lathe missile once loaded
  _loadMeshes('assets/models/ordnance.glb', nm => nm === 'aam_long', out => {
    if (!out || !out.aam_long) return;
    const enemyMat = out.aam_long.mat.clone(); enemyMat.color.setHex(0x8a8070); enemyMat.userData.shared = true;
    UNIT_MODELS.aam = { geo: out.aam_long.geo, mat: out.aam_long.mat, enemyMat };
  });
  UNIT_NAMES.forEach(n => propLoader().load('assets/models/units/' + n + '.glb', gltf => {
    const root = gltf.scene.getObjectByName(n + '_lod0');
    if (!root) return;
    root.traverse(o => { if (o.isMesh) { o.geometry.userData.shared = true; o.material.userData.shared = true; } });
    root.position.set(0, 0, 0);
    UNIT_MODELS[n] = root;
  }, undefined, () => {}));
}
/* a fresh instance (shared geometry/materials) at arena scale, or null until loaded */
function unitModel(n, scale) {
  const src = UNIT_MODELS[n];
  if (!src) return null;
  const g = new THREE.Group(), m = src.clone(true);
  m.scale.multiplyScalar(scale || PROP_WORLD_SCALE);
  g.add(m);
  markShadowCasters(g);
  return g;
}
