/* The hangar's one button and the jet on its stage. A paint that is not owned can be looked at, never flown: the button sells it
   first, and nothing is saved until it is bought. A locked jet is sold the same way. The jet turns under the finger. */
import { launchGame, report } from './lib/boot.mjs';

const { page, boot, close } = await launchGame({ viewport: { width: 1280, height: 800 } });
await boot();
await page.waitForFunction(() => jetGLTF[JETS[0].shape]);   // the drag test needs the real model
await page.evaluate(() => { meta.sp = 9999; saveMeta(); selectJet(0); stepFrames(1); });
const checks = [];

const paint = await page.evaluate(() => {
  const out = [], ok = (name, passed) => out.push([name, !!passed]);
  const jet = JETS[0].id, saved = () => store.get('skystrike_meta'), button = () => g('launch').textContent;
  const look = selector => document.querySelector('#jetMeta .jmskin' + selector).click();
  const before = saved(), wanted = document.querySelector('#jetMeta .jmskin.locked').dataset.skin;

  look('.locked');
  ok('a paint that is not owned stands on the jet', hangarPreview.skin === wanted && document.querySelector('#jetMeta .preview')?.dataset.skin === wanted);
  ok(`the button sells it (${button()})`, button() === tf('meta.buyPaint', { c: skinCost(jet, wanted) }));
  ok('nothing is bought or saved by looking', !skinOwned(jet, wanted) && saved() === before && jetPaint(JETS[0]).zones === null);
  startGame(0);
  launchLevel('sarai', 0);
  ok('no flight starts with it', launchBlocked() && game.state === 'hangar');

  look(':not(.locked)');
  ok('an owned paint is worn at once, and the button flies again', !launchBlocked() && button() === tf('hangar.selectJet', { n: JETS[0].code }));
  look('.locked');
  returnToHangar();
  ok('whoever leaves the hangar takes the owned paint along', hangarPreview.skin === null && !launchBlocked());

  look('.locked');
  g('launch').click();
  ok('bought: owned, worn and ready to fly', skinOwned(jet, wanted) && selectedSkin(jet) === wanted && !launchBlocked() && button() === tf('hangar.selectJet', { n: JETS[0].code }));

  const locked = JETS.findIndex(j => !jetUnlocked(j.id));
  selectJet(locked);
  ok(`the button sells a locked jet (${button()})`, button() === tf('meta.buyJet', { c: jetCost(JETS[locked].id) }) && launchBlocked());
  meta.sp = 0;
  g('launch').click();
  ok('not without the points', !jetUnlocked(JETS[locked].id) && g('toast').classList.contains('show'));
  meta.sp = 9999;
  g('launch').click();
  ok('bought: the campaign is one tap away', jetUnlocked(JETS[locked].id) && !launchBlocked());
  g('launch').click();
  ok('and the button leads there', currentScreen === 'campaign');
  g('campFly').click();
  ok('two taps from the hangar to the flight', game.state === 'playing' && player.jet.id === JETS[locked].id);
  return out;
});
checks.push(...paint);

await page.evaluate(() => { returnToHangar(); selectJet(0); });
await page.waitForFunction(() => !g('loadingScreen').classList.contains('show'));
const turned = await page.evaluate(() => {
  const out = [], ok = (name, passed) => out.push([name, !!passed]);
  stepFrames(2);
  const box = previewCanvas.getBoundingClientRect(), x = box.x + box.width / 2, y = box.y + box.height / 2;
  const fire = (type, x, y, target = window) => target.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, pointerId: 1, bubbles: true, cancelable: true }));
  const top = document.elementFromPoint(x, y);
  ok(`the finger reaches the jet (${top.id || top.className})`, top === previewCanvas);
  fire('pointerdown', 4, 4);
  ok('a touch beside it does not turn it', !hangarPreview.dragging);
  fire('pointerup', 4, 4);
  const { yaw } = hangarPreview;
  fire('pointerdown', x, y, previewCanvas);
  fire('pointermove', x + 100, y);
  ok('dragged sideways it turns', hangarPreview.dragging && Math.abs(hangarPreview.yaw - yaw - 1) < 0.001);
  fire('pointermove', x + 100, y + 100000);
  const down = hangarPreview.pitch;
  fire('pointermove', x + 100, y - 100000);
  ok('dragged up and down it tilts 60 degrees at most', Math.abs(down - PREVIEW_PITCH_MAX) < 1e-6 && Math.abs(hangarPreview.pitch + PREVIEW_PITCH_MAX) < 1e-6);
  const now = performance.now();
  fire('pointerup', x + 100, y);
  ok('let go, it stays so for 3 s and then turns back', !hangarPreview.dragging && hangarPreview.spinResumeAt > now + 2000);
  return out;
});
checks.push(...turned);

await close();
report('hangar', checks);
