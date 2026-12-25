/* SKYSTRIKE — gltf.js: loads every .glb model. They all ship Draco-compressed. */
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { DRACOLoader } from '../vendor/DRACOLoader.js';

/** @type {DRACOLoader | null} */
let draco = null;
const atlases = new Map();
/* Fetches a model. Many files also hold levels of detail that the game never draws: only the parts whose name
   `wanted` accepts are decoded, and only their textures are downloaded. */
export function loadModel(url, ready, failed, wanted = (/** @type {string} */ _name) => true) {
  draco ??= new DRACOLoader().setDecoderPath('vendor/draco/');
  new GLTFLoader().setDRACOLoader(draco).register((/** @type {any} */ parser) => {
    const { nodes, images, samplers } = parser.json;
    for (const node of nodes) if (!wanted(node.name)) delete node.mesh;
    // Three r159 keys textures by URI and sampler index within one GLB. Share that
    // cache only for external atlases with the same directory and sampler table.
    if (images?.length && images.every(image => image.uri)) {
      const key = parser.options.path + JSON.stringify(samplers);
      if (!atlases.has(key)) atlases.set(key, {});
      parser.textureCache = atlases.get(key);
    }
    return /** @type {any} */ ({ name: 'SkystrikeModels' });   // the loader rejects a plugin without a name
  }).load(url, ready, undefined, failed);
}
