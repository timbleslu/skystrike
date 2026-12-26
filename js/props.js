/* SKYSTRIKE — props.js: the Blender scenery (assets/models, see assets/MANIFEST.json): trees, rocks and towns for
   engine.js buildGroundObjects, and the ground and mission units. Until something has arrived, or if it fails to
   load, its procedural placeholder stays. Every geometry and material here is tagged userData.shared, so
   clearGroundObjects never frees them. */
import * as THREE from '../vendor/three.module.min.js';
import { _gj, arenaBiome, buildGroundObjects, gfxTier, groundObjGroup } from './engine.js';
import { loadModel } from './gltf.js';
import { markShadowCasters } from './models.js';
/** The scenery that has arrived, by biome: { trees: { name: mesh }, rocks: [mesh], town: { name: mesh } }. */
export const PROPS = {};
// the arena is built at ~1.7× real scale (jets are 26 m long), so real-sized props are scaled to match
export const PROP_WORLD_SCALE = 1.7;
// per biome: which tree models share the plan's tree slots (picked by a per-tree hash)
export const BIOME_TREES = {
  temperate: ['conifer_a', 'broadleaf_a', 'conifer_b', 'broadleaf_b'],
  tropical:  ['palm_a', 'broadleaf_a', 'broadleaf_b', 'palm_a'],
  alpine:    ['conifer_a', 'conifer_b'],
  desert:    ['shrub_desert_a', 'palm_a', 'shrub_desert_a'],
  arctic:    ['conifer_b', 'conifer_a'],
};
export const BIOME_BLDS = ['small_house', 'small_house', 'long_house', 'block', 'warehouse', 'small_house', 'long_house', 'tower'];

function _shareMesh(m) {
  m.geometry.userData.shared = true;
  m.material.userData.shared = true;
  return { geo: m.geometry, mat: m.material };
}
/** Files that have arrived or are on their way. @type {Map<string, Promise<Record<string, any>>>} */
const files = new Map();
/* { name: { geo, mat } } for the meshes of a model file whose name `pick` accepts. A failed download is forgotten,
   so that the next request tries again. */
function loadMeshes(file, pick) {
  if (!files.has(file)) files.set(file, new Promise((resolve, reject) => loadModel('assets/models/' + file + '.glb', gltf => {
    const out = {};
    gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse(o => {
      if (!o.isMesh) return;
      // bake node transforms (Y-up conversion, pivots) so instances only add their own
      o.geometry = o.geometry.clone(); o.geometry.applyMatrix4(o.matrixWorld);
      out[o.name] = _shareMesh(o);
    });
    resolve(out);
  }, err => { files.delete(file); reject(err); }, pick)));
  return files.get(file);
}

const farLod = name => /_lod1$/.test(name);
const loading = new Set();
/* Fetches the scenery of one biome. When all of it is here, the ground is built again with it. */
export async function loadProps(biome) {
  if (gfxTier === 'low' || PROPS[biome] || loading.has(biome)) return;
  loading.add(biome);
  try {
    const trees = {};
    const [rocks, town] = await Promise.all([
      loadMeshes('rocks/rocks', farLod),
      loadMeshes('town/' + biome, name => BIOME_BLDS.includes(name.replace(biome + '_', ''))),
      ...BIOME_TREES[biome].map(async tree => { trees[tree] = (await loadMeshes('veg/' + tree, farLod))[tree + '_lod1']; }),
    ]);
    PROPS[biome] = {
      trees, rocks: Object.keys(rocks).sort().map(name => rocks[name]),
      town: Object.fromEntries(Object.entries(town).map(([name, mesh]) => [name.replace(biome + '_', ''), mesh])),
    };
    if (biome === arenaBiome && groundObjGroup) buildGroundObjects();
  } catch (err) { console.warn('scenery failed to load:', biome, err); }   // tried again when the ground is built next
  loading.delete(biome);
}

/* split plan objects into buckets by a stable per-object hash: [[key, objs], ...] */
export function propBuckets(list, keys, salt) {
  const m = new Map();
  for (const o of list) { const k = keys[Math.floor(_gj(o, salt) * keys.length) % keys.length]; (m.get(k) || m.set(k, []).get(k)).push(o); }
  return [...m.entries()];
}

/* Ground and mission units (assets/models/units), and the missile. Loaded at boot; the build* functions in
   models.js use unitModel() and keep their box-model fallback while loading. */
/** By name; empty until loaded. `aam` is the missile, the others are whole units. @type {Record<string, any>} */
export const UNIT_MODELS = {};
export const UNIT_NAMES = ['sam_launcher', 'aaa_gun', 'radar_site', 'truck', 'truck_friendly', 'transport', 'ship_frigate', 'ship_cargo', 'outpost'];
export function loadUnitModels() {
  // missiles in flight: the Blender AAM (painted bands/markings) replaces the lathe missile once loaded
  loadMeshes('ordnance', name => name === 'aam_long').then(({ aam_long: { geo, mat } }) => {
    const enemyMat = mat.clone(); enemyMat.color.setHex(0x8a8070); enemyMat.userData.shared = true;
    UNIT_MODELS.aam = { geo, mat, enemyMat };
  }, () => {});
  for (const n of UNIT_NAMES) loadModel('assets/models/units/' + n + '.glb', gltf => {
    const root = gltf.scene.getObjectByName(n + '_lod0');
    root.traverse(o => { if (o.isMesh) { o.geometry.userData.shared = true; o.material.userData.shared = true; } });
    root.position.set(0, 0, 0);
    UNIT_MODELS[n] = root;
  }, () => {}, name => !farLod(name));
}
/* a fresh instance (shared geometry/materials) at arena scale, or null until loaded */
export function unitModel(n, scale) {
  const src = UNIT_MODELS[n];
  if (!src) return null;
  const g = new THREE.Group(), m = src.clone(true);
  m.scale.multiplyScalar(scale || PROP_WORLD_SCALE);
  g.add(m);
  markShadowCasters(g);
  return g;
}
