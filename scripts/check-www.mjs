// Runs the packaged game's own loaders without downloading or decoding any model, and checks that every file they
// ask for was packaged. Asset names stay in the game, so new biomes and unit types get checked too.
import { readFileSync, statSync } from 'node:fs';
import { TextureLoader } from '../www/vendor/three.module.min.js';
import { GLTFLoader } from '../www/vendor/GLTFLoader.js';
import { EFFECT_FILES } from '../www/js/audio.js';
import { loadFlipbooks } from '../www/js/fx-flip.js';
import { loadTerrainPhotos } from '../www/js/gfx-textures.js';
import { BIOMES } from '../www/js/core.js';
import { JET_MODELS, jetModelUrl } from '../www/js/models.js';
import { MUSIC_FLIGHT, MUSIC_MENU } from '../www/js/music.js';
import { loadProps, loadUnitModels } from '../www/js/props.js';

const html = readFileSync('www/index.html', 'utf8');
const ids = new Set();
for (const [, id] of html.matchAll(/\sid="([^"]+)"/g)) {
  if (ids.has(id)) throw Error('Duplicate element ID: ' + id);
  ids.add(id);
}

const requests = new Set();
TextureLoader.prototype.load = GLTFLoader.prototype.load = url => { requests.add(url); return { userData: {} }; };
for (const load of [loadTerrainPhotos, loadFlipbooks, loadUnitModels, ...Object.keys(BIOMES).map(biome => () => loadProps(biome))]) {
  const before = requests.size;
  load();
  if (requests.size === before) throw Error((load.name || load) + ' made no asset requests');
}
for (const shape of Object.keys(JET_MODELS)) requests.add(jetModelUrl(shape));
for (const name of EFFECT_FILES) requests.add('assets/audio/' + name + '.wav');
for (const name of [...MUSIC_MENU, ...MUSIC_FLIGHT]) requests.add('assets/music/' + name + '.mp3');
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
