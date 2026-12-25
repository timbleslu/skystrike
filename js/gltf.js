/* SKYSTRIKE — gltf.js: the one loader for every .glb model. They all ship Draco-compressed. */
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { DRACOLoader } from '../vendor/DRACOLoader.js';

/** @type {GLTFLoader | null} */
let loader = null;
export function gltfLoader() {
  if (loader) return loader;
  loader = new GLTFLoader();
  loader.setDRACOLoader(new DRACOLoader().setDecoderPath('vendor/draco/'));
  // Three r159 keys textures by URI and sampler index within one GLB. Share that
  // cache only for external atlases with the same directory and sampler table.
  const atlases = new Map();
  loader.register((/** @type {any} */ parser) => {
    const { images, samplers } = parser.json;
    if (images?.length && images.every(image => image.uri)) {
      const key = parser.options.path + JSON.stringify(samplers);
      if (!atlases.has(key)) atlases.set(key, {});
      parser.textureCache = atlases.get(key);
    }
    return /** @type {any} */ ({ name: 'SkystrikeAtlases' });   // the loader rejects a plugin without a name
  });
  return loader;
}
