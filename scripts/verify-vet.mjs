/* Veterancy in the hangar: a jet at rank 3 shows the rank chip on its card and turns 3% faster.
   Picture: vet-chip.png. */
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
  return { chip: document.querySelector('#jetCard .cvet')?.textContent || '', name: t('vet.rank3'), gain: turn() / rookie };
});
await shoot('vet-chip.png', await page.$('#jetCard'));
await close();
report('vet', [
  [`the jet card shows the rank-3 chip (${r.chip.trim()})`, r.chip.includes(r.name) && r.chip.includes('❯❯❯')],
  ['rank 3 turns 3% faster', Math.abs(r.gain - 1.03) < 1e-9],
]);
