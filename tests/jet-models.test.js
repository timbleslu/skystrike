'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
global.store = { get() { return null; }, set() {} };
const { SKINS } = require('../js/meta.js');
const { JETS } = require('../js/roster.js');

const REBUILT = ['J20', 'J36', 'F47', 'J50'];
const zones = ['hull', 'hull_lower', 'panel', 'canopy', 'radome', 'intake', 'nozzle', 'accent'];
for (const [id, skins] of Object.entries(SKINS)) {
  const { shape } = JETS.find(jet => jet.id === id);
  const bytes = fs.readFileSync(path.join(__dirname, '../assets/jets', shape.toLowerCase() + '.glb'));
  const gltf = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)));
  const names = new Set(gltf.materials.map(material => material.name));
  for (const skin of skins) {
    for (const name of Object.keys(skin.zones || {})) {
      assert(names.has(name), id + '/' + skin.id + ' references missing material ' + name);
    }
  }
  if (!REBUILT.includes(shape)) continue;
  for (const name of zones) assert(names.has(name), id + ' missing ' + name);
  for (const mat of gltf.materials) {
    assert(!mat.pbrMetallicRoughness?.baseColorTexture, id + ' must accept flat paint');
    assert(mat.normalTexture && mat.occlusionTexture && mat.pbrMetallicRoughness?.metallicRoughnessTexture, id + ' missing baked maps on ' + mat.name);
  }
  let triangles = 0;
  for (const mesh of gltf.meshes) {
    for (const prim of mesh.primitives) {
      if ((prim.mode ?? 4) === 4) triangles += gltf.accessors[prim.indices ?? prim.attributes.POSITION].count / 3;
    }
  }
  assert(triangles > 0 && triangles <= 30000, id + ' triangle count ' + triangles);
  assert(bytes.length <= 2500000, id + ' exceeds 2.5 MB');
}
console.log('ok - jet GLB materials, livery zones and rebuilt asset budgets');
