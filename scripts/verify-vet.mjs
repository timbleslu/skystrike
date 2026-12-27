/* Veterancy in the hangar: a jet at rank 3 has the rank beside its role and turns 3% faster.
   Picture: vet.png. */
import { launchGame, report } from './lib/boot.mjs';

const { page, boot, shoot, close } = await launchGame({ viewport: { width: 1280, height: 900 } });
await boot();
const r = await page.evaluate(() => {
  const jet = { id: JETS[settings.selectedJet].id };
  const turn = () => { const p = { jet, stats: { turnRate: 1 }, turnMul: 1 }; applyMetaPerks(p); return p.turnMul; };
  meta.veterancy = {};
  const rookie = turn();
  meta.veterancy[jet.id] = VET_THRESHOLDS[2];
  renderJetCard(settings.selectedJet);
  return { chip: g('jetVet')?.textContent || '', name: t('vet.rank3'), gain: turn() / rookie };
});
await shoot('vet.png', await page.$('#jetWho'));
await close();
report('vet', [
  [`the hangar shows rank 3 (${r.chip})`, r.chip.includes(r.name)],
  ['rank 3 turns 3% faster', Math.abs(r.gain - 1.03) < 1e-9],
]);
