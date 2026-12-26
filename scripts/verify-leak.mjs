/* Memory leaks between runs: starts and leaves a run eight times and fails if GPU geometry, GPU textures,
   scene materials or cloned materials keep growing. GPU counts only fall on dispose(), so an object removed
   from the scene without it shows up here. Cloned materials (foe tint, paint) are invisible to
   renderer.info, so clone and dispose are counted separately. */
import { launchGame, report } from './lib/boot.mjs';

const CYCLES = 8, SPREAD = 2;
const { page, boot, close } = await launchGame();
await boot();
await page.waitForLoadState('networkidle');   // late models would look like growth
const rows = await page.evaluate(cycles => {
  const clones = new Set(), material = THREE.Material.prototype, { clone, dispose } = material;
  material.clone = function () { const copy = clone.call(this); clones.add(copy.uuid); return copy; };
  material.dispose = function () { clones.delete(this.uuid); return dispose.call(this); };
  settings.opMode = false;
  return Array.from({ length: cycles }, () => {
    startGame(settings.selectedJet);
    stepFrames(45);
    stepFrames(2);
    returnToHangar();
    stepFrames(2);
    const materials = new Set();
    scene.traverse(o => { for (const m of [o.material].flat()) if (m) materials.add(m.uuid); });
    return { gpuGeometry: renderer.info.memory.geometries, gpuTextures: renderer.info.memory.textures,
      sceneMaterials: materials.size, clonedMaterials: clones.size };
  });
}, CYCLES);
await close();
console.table(rows);
report('leak', Object.keys(rows[0]).map(key => {
  const last = rows.slice(-3).map(row => row[key]);
  return [`${key} settles (${last.join(', ')})`, Math.max(...last) - Math.min(...last) <= SPREAD];
}));
