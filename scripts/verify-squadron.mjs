/* What the player makes their own: colour, emblem and tail code on every jet, in both of its forms, in the hangar and in flight; the sky
   at home; how much the flight display shows. Each shows at once and is still there on the next visit. */
import { launchGame, report } from './lib/boot.mjs';

const { page, boot, close } = await launchGame({ viewport: { width: 1280, height: 800 } });
await boot();
const checks = [];

/* Each mark is a flat picture. Below five points of it there must be skin, or it hangs in the air beside a fin. */
const marks = await page.evaluate(async () => {
  const wrong = [], ray = new THREE.Raycaster();
  let seen = 0;
  const look = (jet, form) => {
    const skin = [], flat = [];
    jet.updateMatrixWorld(true);
    jet.traverse(o => { if (o.isMesh) (o.geometry.type === 'PlaneGeometry' && o.material.map?.image?.width === 256 ? flat : skin).push(o); });
    if (flat.length !== 2 && flat.length !== 4) wrong.push(`${form}: ${flat.length} marks`);
    for (const mark of flat) {
      const [x, y, n] = [0, 1, 2].map(i => new THREE.Vector3().setFromMatrixColumn(mark.matrixWorld, i)), at = new THREE.Vector3().setFromMatrixPosition(mark.matrixWorld);
      const held = [[0, 0], [0.25, 0.35], [-0.2, 0.3], [0.25, -0.35], [-0.25, -0.35]].filter(([u, v]) => {
        ray.set(at.clone().addScaledVector(x, u).addScaledVector(y, v).addScaledVector(n.normalize(), 0.5), n.clone().negate());
        return ray.intersectObjects(skin, false)[0]?.distance < 0.9;
      }).length;
      seen++;
      if (held < 4) wrong.push(`${form}: a mark hangs in the air (${held} of 5 points on the skin)`);
    }
  };
  const build = shape => buildHeroJet(0x8899aa, 0x223344, SHAPES[shape], { dress: dressForSquadron });
  for (const { shape } of JETS) {
    if (!jetGLTF[shape]) look(build(shape), shape + ' as drawn');
    loadJetModel(shape);
  }
  while (!JETS.every(jet => jetGLTF[jet.shape])) await new Promise(done => setTimeout(done, 50));
  for (const { shape } of JETS) look(build(shape), shape + ' as model');
  return { wrong, seen };
});
checks.push([`emblem and code lie on the skin of all ${marks.seen} places${marks.wrong.map(w => '\n         ' + w).join('')}`, !marks.wrong.length && marks.seen > 50]);

const colours = await page.evaluate(() => {
  const tips = jet => {   // a model has a part for them, the drawn form a stripe in its skin
    const found = new Set();
    jet.traverse(o => {
      const stripe = o.material?.userData.tip?.value;
      if (stripe?.w < 99) found.add('#' + new THREE.Color(stripe.x, stripe.y, stripe.z).getHexString());
      if (o.isMesh && /accent/i.test(o.material.name)) found.add('#' + o.material.color.getHexString());
    });
    return [...found].join();
  };
  goTo('squadron');
  stepFrames(1);
  const before = tips(previewJet), out = {};
  document.querySelector('#squadColours [data-colour="#6fe0b0"]').click();
  stepFrames(1);
  out.button = getComputedStyle(document.documentElement).getPropertyValue('--squad').trim();
  out.changed = before !== '#6fe0b0';
  out.hangar = tips(previewJet);
  goTo('hangar');
  startGame(0);
  stepFrames(2);
  out.flight = tips(lookOf(player).model);
  out.wingman = tips(lookOf(wingmen[0]).model);
  returnToHangar();
  return out;
});
checks.push([`the colour shows at once on the button, the jet, in flight and on the wingman (${Object.values(colours).join(', ')})`, colours.changed && ['button', 'hangar', 'flight', 'wingman'].every(where => colours[where] === '#6fe0b0')]);

const typed = await page.evaluate(() => {
  goTo('squadron');
  const type = (id, text) => { g(id).value = text; g(id).dispatchEvent(new Event('input', { bubbles: true })); g(id).dispatchEvent(new Event('change', { bubbles: true })); };
  type('squadName', 'Night <Owls> of the North'); type('squadCode', 'n7x');
  return [settings.squadName, settings.tailCode];
});
checks.push([`name and code take letters and digits only (${typed.join(', ')})`, typed.join() === 'Night Owls o,N7']);

const skies = await page.evaluate(() => {
  const offer = () => document.querySelectorAll('#homeSkies button:not(.locked)').length;
  const locked = offer();
  document.querySelector('#homeSkies .locked').click();
  const refused = homeSky() === 'sarai';
  for (const op of OPERATIONS.slice(0, 2)) op.levels.forEach((level, i) => campaignClearLevel(op.id, i, level.id, 1000, 1, 1));
  goTo('hangar'); goTo('squadron');
  const open = offer();
  document.querySelector('#homeSkies [data-sky=kessel]').click();
  stepFrames(1);
  return { locked, refused, open, sky: homeSky(), land: arenaBiome };
});
checks.push([`a sky at home opens with its act (${skies.locked}, then ${skies.open})`, skies.locked === 1 && skies.refused && skies.open === 2], [`and it is the sky behind the menus (${skies.land})`, skies.sky === 'kessel' && skies.land === 'desert']);

const detail = await page.evaluate(() => {
  startGame(0);
  stepFrames(70);
  const shown = () => ['tally', 'speed', 'height', 'radar', 'weapons', 'hull'].filter(id => g(id).checkVisibility({ visibilityProperty: true, opacityProperty: true })).length + document.querySelectorAll('#speed .thr, #tally .rd').values().filter(n => n.checkVisibility()).toArray().length;
  const count = {};
  for (const level of ['clean', 'standard', 'full']) { changeSetting('hudDetail', level); stepFrames(1); count[level] = shown(); }
  changeSetting('hudDetail', 'clean');
  returnToHangar();
  return count;
});
checks.push([`the flight display shows more with each level (${Object.values(detail).join(', ')})`, detail.clean < detail.standard && detail.standard < detail.full]);

await boot();
const kept = await page.evaluate(() => [settings.squadColour, settings.squadName, settings.tailCode, settings.homeSky, settings.hudDetail].join());
checks.push([`all of it is still there on the next visit (${kept})`, kept === '#6fe0b0,Night Owls o,N7,kessel,clean']);

await close();
report('squadron', checks);
