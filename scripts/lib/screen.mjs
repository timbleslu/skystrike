/* For the gates that look at the flight screen on phones: sizes to look at it in, fingers, and what is in the way of what. */
import { devices } from 'playwright';

export const PHONE = devices['iPhone 13'];
/** Width, height and what notch and home bar take away on each side. */
export const SIZES = {
  'phone upright': [390, 664],
  'phone sideways': [844, 390, { left: 47, right: 47, bottom: 21 }],
  'phone upright, whole screen': [390, 844, { top: 47, bottom: 34 }],
  'small phone upright': [375, 548],
  'small phone sideways': [667, 331],
  'tablet': [1024, 768],
};
export async function resize(page, name) {
  const [width, height, insets = {}] = SIZES[name];
  await page.setViewportSize({ width, height });
  page.devtools ||= await page.context().newCDPSession(page);
  await page.devtools.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 0, left: 0, right: 0, bottom: 0, ...insets } });
}

/** A finger comes down on the middle of `target` (a selector) or on a point [x, y] and moves by each step of `path`. Returns how to lift it. */
export async function touch(page, target, ...path) {
  page.devtools ||= await page.context().newCDPSession(page);
  const send = (type, touchPoints) => page.devtools.send('Input.dispatchTouchEvent', { type, touchPoints });
  let [x, y] = target;
  if (typeof target === 'string') {
    const box = await page.locator(target).boundingBox();
    [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  }
  await send('touchStart', [{ x, y }]);
  for (const [dx, dy] of path) await send('touchMove', [{ x: x += dx, y: y += dy }]);
  return () => send('touchEnd', []);
}

/** Lists each two things on the flight screen of which one covers the other, and each that lies under the notch or beyond the edge.
    The middle of the screen, where the pilot aims, must stay free too, except for warnings and banners and before the first flight. */
export const crowded = page => page.evaluate(() => {
  const parts = [{ name: 'the sights', round: true, x0: innerWidth / 2 - 22, y0: innerHeight / 2 - 22, x1: innerWidth / 2 + 22, y1: innerHeight / 2 + 22 }];
  const text = document.createRange();
  for (const a of document.getAnimations()) if (a.effect.getComputedTiming().endTime !== Infinity) a.finish();
  for (const node of document.querySelectorAll(`#touchControls > *, #tutCard, #btnPause, #hud .barrow, #hud .stat, #hud .big, #radar, #hud .ammo, #heatBar, .panel.br .special,
    #awacsHud, #wingSidebar > *, #pilotTag, .bosslabel, .bosstrack, #task, #stars, .hud-chip, #hud .warn, #comms.show, #banner.show, #callout.show, .ls-title, #titleStart, #title .langtog, .title-turn`)) {
    text.selectNodeContents(node);
    const box = (node.matches('#banner, .bosslabel') ? text : node).getBoundingClientRect(), style = getComputedStyle(node);
    if (!box.width || !box.height || style.visibility === 'hidden') continue;
    parts.push({ name: node.id ? '#' + node.id : `${node.className} "${node.textContent.trim().replace(/\s+/g, ' ')}"`, round: style.borderRadius === '50%', x0: box.left, y0: box.top, x1: box.right, y1: box.bottom });
  }
  const within = (part, x, y) => !part.round || Math.hypot((x - part.x0) / (part.x1 - part.x0) - 0.5, (y - part.y0) / (part.y1 - part.y0) - 0.5) < 0.5;
  const found = [];
  for (const [i, a] of parts.entries()) for (const b of parts.slice(i + 1)) {
    if (a.name === 'the sights' && /banner|callout|w_pull|w_missile|title|lang/.test(b.name)) continue;
    const x = Math.max(a.x0, b.x0), y = Math.max(a.y0, b.y0), w = Math.min(a.x1, b.x1) - x, h = Math.min(a.y1, b.y1) - y;
    if (w < 1 || h < 1) continue;
    const both = Array.from({ length: 100 }, (_, n) => [x + w * (n % 10 + 0.5) / 10, y + h * (Math.floor(n / 10) + 0.5) / 10]).some(([px, py]) => within(a, px, py) && within(b, px, py));
    if (both) found.push(`${a.name} and ${b.name}`);
  }
  const probe = document.body.appendChild(document.createElement('div'));
  probe.style.cssText = 'position:fixed;inset:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
  const safe = probe.getBoundingClientRect();
  probe.remove();
  for (const { name, x0, y0, x1, y1 } of parts) if (x0 < safe.left - 1 || y0 < safe.top - 1 || x1 > safe.right + 1 || y1 > safe.bottom + 1) found.push(name + ' off the screen');
  return found;
});
