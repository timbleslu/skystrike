// Exercise the packaged loaders without downloading or decoding any models.
// Keep asset names in the game, so new biomes and unit types get checked too.
import { readFileSync, statSync } from 'node:fs';
import vm from 'node:vm';
import * as THREE from 'three';

const html = readFileSync('www/index.html', 'utf8');
const ids = new Set();
for (const [, id] of html.matchAll(/\sid="([^"]+)"/g)) {
  if (ids.has(id)) throw Error('Duplicate element ID: ' + id);
  ids.add(id);
}

const requests = new Set();
class CaptureLoader {
  register() {}
  setDecoderPath() {}
  setDRACOLoader() {}
  load(url) {
    requests.add(url);
    return { userData: {} };
  }
}
const game = vm.createContext({
  gfxTier: 'high',
  THREE: { ...THREE, TextureLoader: CaptureLoader, GLTFLoader: CaptureLoader, DRACOLoader: CaptureLoader }
});
for (const file of ['gfx-textures', 'fx-flip', 'props', 'models', 'audio', 'music']) {
  const filename = 'www/js/' + file + '.js';
  vm.runInContext(readFileSync(filename, 'utf8'), game, { filename });
}
for (const load of ['loadTerrainPhotos', 'loadFlipbooks', 'loadProps', 'loadUnitModels', 'loadJetModels']) {
  const before = requests.size;
  game[load]();
  if (requests.size === before) throw Error(load + ' made no asset requests');
}
for (const name of vm.runInContext('EFFECT_FILES', game)) requests.add('assets/audio/' + name + '.wav');
for (const name of vm.runInContext('[...MUSIC_MENU, ...MUSIC_FLIGHT]', game)) requests.add('assets/music/' + name + '.mp3');
for (const url of requests) {
  if (url.endsWith('.glb')) {
    const bytes = readFileSync('www/' + url);
    const model = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)));
    for (const image of model.images || []) {
      if (image.uri) requests.add(url.slice(0, url.lastIndexOf('/') + 1) + image.uri);
    }
  }
  const file = statSync('www/' + url, { throwIfNoEntry: false });
  if (!file?.isFile() || !file.size) throw Error('Missing or empty packaged asset: ' + url);
}
console.log('Verified ' + requests.size + ' packaged model, texture and sound requests');
