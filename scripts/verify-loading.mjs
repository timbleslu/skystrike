/* Models are fetched when they are needed: the hangar's jet and the next ones to look at, and one biome's scenery once
   the player looks for a flight. What is not here yet flies in its drawn form and changes into the model. Downloads that fail are tried again. */
import { launchGame, report } from './lib/boot.mjs';

async function open(settings) {
  const G = await launchGame({ initScript: `localStorage.setItem('skystrike_settings', JSON.stringify(${JSON.stringify({ lang: 'EN', ...settings })}))` });
  const asked = [];
  G.page.on('request', r => { const m = r.url().match(/assets\/(?:jets|models)\/(.+)$/); if (m) asked.push(m[1]); });
  return { ...G, asked };
}
const checks = [];

async function high() {
  const { page, boot, asked, errors, close } = await open();
  await boot();
  await page.waitForFunction(() => UNIT_NAMES.every(name => UNIT_MODELS[name]) && jetGLTF.STD && jetGLTF.F22 && jetGLTF.J50);
  checks.push(['the hangar fetches no town', !asked.some(f => f.startsWith('town/'))]);
  await page.evaluate(() => goTo('quick'));
  await page.waitForFunction(() => PROPS.temperate && UNIT_NAMES.every(name => UNIT_MODELS[name]) && jetGLTF.STD && jetGLTF.F22 && jetGLTF.J50);
  const jets = asked.filter(f => !f.includes('/')), scenery = asked.filter(f => /^(town|rocks)\//.test(f)).sort();
  checks.push([`the hangar fetches its jet and the two beside it (${jets.join(' ')})`, jets.filter(f => f !== 'ordnance.glb').sort().join() === 'f22.glb,j50.glb,std.glb']);
  checks.push([`quick flight fetches one town (${scenery.join(' ')})`, scenery.join() === 'rocks/rocks.glb,town/temperate.glb']);

  const maps = await page.evaluate(() => {
    const units = new Set(), trees = new Set(Object.values(PROPS.temperate.trees).map(tree => tree.mat.map));
    for (const name of UNIT_NAMES) UNIT_MODELS[name].traverse(o => { if (o.isMesh) units.add(o.material.map); });
    return { units: units.size, trees: trees.size, decoded: [...units, ...trees].every(map => map?.image?.width > 0), kinds: Object.keys(PROPS.temperate.trees).length };
  });
  const pictures = asked.filter(f => f.endsWith('.webp'));
  checks.push(['all units share one texture, and so do the four kinds of tree', maps.units === 1 && maps.trees === 1 && maps.decoded && maps.kinds === 4]);
  checks.push([`each texture is fetched once, unused ones never (${pictures.length})`, pictures.length === 5 && new Set(pictures).size === 5]);

  // Hold one model back: the player and an ace fly the drawn jet, then change into the model.
  let release;
  const held = new Promise(done => { release = done; });
  await page.route('**/j36.glb', async r => { await held; r.continue(); });
  const drawn = await page.evaluate(() => {
    settings.devUnlockAll = true;
    startGame(JETS.findIndex(j => j.shape === 'J36'));
    window.ace = createEnemy('ace', player.group.position.clone().add(new THREE.Vector3(0, 0, -900)), { shape: 'J36' });
    stepFrames(3);
    return [player, ace].map(thing => lookOf(thing).model.userData).map(({ body, engines, form }) => ({ body: !!body, engines: engines.length, form: form.uuid }));
  });
  release();
  await page.waitForFunction(() => jetGLTF.J36);
  const worn = await page.evaluate(() => {
    stepFrames(3);
    return [player, ace].map(thing => lookOf(thing).model).map(({ children, userData: { body, engines, form, span, muzzle } }) => ({
      model: !body, engines: engines.length, form: form.uuid, parts: children.filter(o => o.isGroup).length, span,
      glow: engines[0].glow.material.color.getHex(), muzzle: children.includes(muzzle),
    })).concat({ paint: ace.kind.paint.glow });
  });
  checks.push(['a jet flies in its drawn form until its model is here', drawn.every(j => j.body && j.engines === 3)]);
  checks.push(['then it changes into the model', [0, 1].every(i => worn[i].model && worn[i].parts === 1 && worn[i].engines === 3 && worn[i].form !== drawn[i].form)]);
  checks.push(['and keeps its muzzle flash, burner colour and wing span', worn[0].muzzle && worn[1].glow === worn[2].paint && worn[0].span > 13]);

  // The first download of a jet and of a town fails.
  for (const file of ['su57.glb', 'town/tropical.glb']) {
    let first = true;
    await page.route('**/' + file, r => first ? (first = false, r.abort()) : r.continue());
  }
  errors.length = 0;
  await page.evaluate(() => { returnToHangar(); openCampaign('sarai', 0); loadJetModel('SU57'); });
  await page.waitForFunction(() => performance.getEntriesByName(location.origin + '/assets/models/veg/palm_a.glb').length);
  await page.waitForLoadState('networkidle');
  const missing = await page.evaluate(() => !PROPS.tropical && !jetGLTF.SU57);
  checks.push(['the campaign fetches the town of its act', asked.includes('town/tropical.glb') && missing]);
  await page.evaluate(() => { launchLevel('sarai', 0); loadJetModel('SU57'); });
  const again = await page.waitForFunction(() => PROPS.tropical && jetGLTF.SU57, null, { timeout: 8000 }).then(() => true, () => false);
  checks.push(['a failed download is tried again when it is needed next', again]);
  checks.push(['and causes no other error', errors.every(e => /Failed to load resource/.test(e))]);
  errors.length = 0;
  await close();
}

async function low() {
  const { page, boot, asked, close } = await open({ gfxQuality: 'low' });
  await boot();
  await page.waitForLoadState('networkidle');
  checks.push(['low quality fetches no jets, trees or towns', asked.every(f => /^(units\/|ordnance)/.test(f))]);
  await page.evaluate(() => { changeSetting('gfxQuality', 'high'); goTo('quick'); });
  await page.waitForFunction(() => PROPS.temperate && jetGLTF.STD);
  checks.push(['switching up fetches them, and the hangar shows the model', await page.evaluate(() => !previewJet.userData.body)]);
  await close();
}

await Promise.all([high(), low()]);
report('loading', checks);
