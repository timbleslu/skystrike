/* Menu layout: the settings gear stays pinned top-right while a menu scrolls and hides in flight, the "UI size" setting shrinks menu
   content without resizing the box or touching the in-flight HUD, and a menu does not hide the message that says why it refuses. */
import { launchGame, report, settleScreen } from './lib/boot.mjs';

const { page, boot, shoot, close } = await launchGame({ viewport: { width: 480, height: 560 } });
await boot();
const checks = [];

const gear = () => page.evaluate(() => {
  stepFrames(1);   // the loop shows and hides the gear
  const button = g('manualBtn'), r = button.getBoundingClientRect();
  return { shown: !button.classList.contains('hide') && r.width > 0, top: r.top, gap: innerWidth - r.right };
});
const pinned = b => b.shown && b.top <= 40 && b.gap <= 40;
const inHangar = await gear();
const scrolled = await page.evaluate(() => { const h = g('hangar'); h.scrollTop = 99999; return h.scrollTop; });
const afterScroll = await gear();
await shoot('menus-hangar-scrolled.png');
await page.evaluate(() => { g('hangar').scrollTop = 0; settings.opMode = true; openOperationsSelect(); });
const inMenu = await gear();
await shoot('menus-operations.png');
await page.evaluate(() => { returnToHangar(); settings.opMode = false; startGame(settings.selectedJet); });
const inFlight = await gear();
await page.click('#btnPause');
const paused = await page.evaluate(() => game.paused && isShown('manual'));
await page.evaluate(() => closeManual());
checks.push(
  ['the gear sits top-right in the hangar', pinned(inHangar)],
  [`it stays put when the hangar scrolls (${scrolled} px)`, scrolled > 0 && Math.abs(afterScroll.top - inHangar.top) < 2],
  ['it shows on the operations menu', pinned(inMenu)],
  ['it hides in flight', !inFlight.shown],
  ['the PAUSE button in flight pauses and opens the settings', paused],
);

await page.setViewportSize({ width: 1280, height: 860 });
const size = await page.evaluate(() => {
  returnToHangar();
  openManual(); showManualTab('settings'); showSettingsSubtab('display');
  const out = { hud: [g('setHudScale').options.length, g('lblHudScale').textContent], ui: [g('setUiScale').options.length, g('lblUiScale').textContent] };
  closeManual();
  settings.opMode = true;
  openBriefing(OPERATIONS[0].id, 0);
  const measure = scale => {
    settings.uiScale = scale;
    applyUiScale();
    const box = document.querySelector('#briefing .brief-box, #briefing .cmp-box, #briefing > div').getBoundingClientRect();
    const dense = document.querySelector('#briefing .ui-dense, #briefing .ui-dense-fill').getBoundingClientRect();
    return { box: box.width, content: dense.height };
  };
  out.full = measure(1);
  out.small = measure(0.65);
  out.hudScale = getComputedStyle(g('hud')).getPropertyValue('--hud-scale').trim();
  return out;
});
checks.push(
  ['both size settings offer 5 steps', size.hud.join() === '5,HUD size' && size.ui.join() === '5,UI size'],
  ['a smaller UI keeps the briefing box the same width', Math.abs(size.small.box - size.full.box) <= 2],
  [`and shrinks its content (${Math.round(size.full.content)} to ${Math.round(size.small.content)} px)`, size.small.content < size.full.content * 0.9],
  ['the in-flight HUD size does not move with it', ['', '1'].includes(size.hudScale)],
);

await page.evaluate(() => { returnToHangar(); settings.opMode = false; startGame(JETS.findIndex(jet => !jetUnlocked(jet.id))); });
await settleScreen(page);
const refusal = await page.evaluate(() => {
  const toast = g('toast'), box = toast.getBoundingClientRect();
  toast.style.pointerEvents = 'auto';   // or elementFromPoint looks through it
  return { state: game.state, text: toast.textContent, seen: getComputedStyle(toast).opacity === '1' && document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2) === toast };
});
checks.push([`a locked jet stays in the hangar, and the reason can be read there (${refusal.text})`, refusal.state === 'hangar' && refusal.text.length > 10 && refusal.seen]);

const start = await page.evaluate(() => {
  g('toast').classList.remove('show');
  startGame(0);
  return { state: game.state, banner: g('banner').textContent, box: g('toast').classList.contains('show'), wingmen: wingmen.length };
});
checks.push([`a flight begins with ${start.banner}, and no message box covers it`, start.state === 'playing' && start.banner === 'GET READY' && start.wingmen === 1 && !start.box]);

await close();
report('menus', checks);
