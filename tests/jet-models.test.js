'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
global.store = { get() { return null; }, set() {} };
const { SKINS } = require('../js/meta.js');
const { JETS } = require('../js/roster.js');

const models = [...JETS, { id: 'BOMBER', shape: 'BOMBER' }];
const zones = ['hull', 'hull_lower', 'panel', 'canopy', 'radome', 'intake', 'nozzle', 'accent'];
for (const { id, shape } of models) {
  const bytes = fs.readFileSync(path.join(__dirname, '../assets/jets', shape.toLowerCase() + '.glb'));
  const gltf = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)));
  const names = new Set(gltf.materials.map(material => material.name));
  for (const skin of SKINS[id] || []) {
    for (const name of Object.keys(skin.zones || {})) {
      assert(names.has(name), id + '/' + skin.id + ' references missing material ' + name);
    }
  }
  assert.strictEqual(gltf.materials.length, zones.length, id + ' material count');
  assert.strictEqual(gltf.images.length, 2, id + ' texture count');
  assert(gltf.images.every(img => img.mimeType === 'image/webp'), id + ' requires WebP');
  assert(gltf.extensionsUsed.includes('EXT_texture_webp'), id + ' missing WebP extension');
  for (const name of zones) assert(names.has(name), id + ' missing ' + name);
  for (const mat of gltf.materials) {
    assert(!mat.pbrMetallicRoughness?.baseColorTexture, id + ' must accept flat paint');
    assert(mat.normalTexture && mat.occlusionTexture && mat.pbrMetallicRoughness?.metallicRoughnessTexture, id + ' missing baked maps on ' + mat.name);
  }
  let triangles = 0;
  for (const mesh of gltf.meshes) {
    for (const prim of mesh.primitives) {
      assert(prim.extensions?.KHR_draco_mesh_compression, id + ' missing Draco compression');
      if ((prim.mode ?? 4) === 4) triangles += gltf.accessors[prim.indices ?? prim.attributes.POSITION].count / 3;
    }
  }
  assert(triangles >= 15000 && triangles <= 25000, id + ' triangle count ' + triangles);
  assert(bytes.length <= 1500000, id + ' exceeds 1.5 MB');
}
console.log('ok - jet GLB materials, livery zones and fleet asset budgets');
