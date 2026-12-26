/* SKYSTRIKE — boot.js: starts the game. The page loads only this file. */
import { loadSettings } from './prefs.js';
import { listen } from './cues.js';
import { audio } from './audio.js';
import { initThree } from './engine.js';
import { loadRival } from './enemies/rival.js';
import { loadMeta } from './meta.js';
import { installMenuKeys } from './nav.js';
import { cacheEl } from './ui-hud.js';
import { watchReadouts } from './readouts.js';
import { buildHangar, initPreviewDrag } from './ui-hangar.js';
import { greet } from './tutorial.js';
import { applyButtonStyle, initControls } from './controls.js';
import { loadBest } from './ui-settings.js';
import { stage } from './stage.js';
import { animate } from './main.js';

listen(stage, audio);
loadSettings();   // build terrain, shadows and jet models at the saved quality on the first pass
initThree();
cacheEl();
watchReadouts();
loadBest();
applyButtonStyle();
loadRival();
loadMeta();
buildHangar();
initPreviewDrag();
initControls();
installMenuKeys();
for (const type of ['click', 'keydown']) addEventListener(type, () => audio.init(), true);   // browsers allow no sound before the first tap or key
greet();
animate();
