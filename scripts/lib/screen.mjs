/* For the gates that look at a screen as the player sees it: phone sizes, fingers, what is in the way of what in flight, and what is wrong with a menu. */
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
  const seen = node => node.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const text = document.createRange();
  for (const a of document.getAnimations()) if (a.effect.getComputedTiming().endTime !== Infinity) a.finish();
  if (!seen(document.querySelector('#h2d'))) parts.pop();
  for (const node of document.querySelectorAll(`#touchControls > *, #tutCard, #btnPause, #tally > *, #speed, #height, #radar, #weapons > .row, #hull, #wingSidebar > *, .bosslabel, .bosstrack,
    #task, #stars, #chips > span, #hud .warn, #comms.show, #banner.show, #callout.show, #missionIntro.show > *, #outroStamp.show > *, #title h1, #titleStart, #title .pick, .title-turn`)) {
    text.selectNodeContents(node);
    const box = (node.matches('#banner, .bosslabel, #missionIntro *, #outroStamp *') ? text : node).getBoundingClientRect(), style = getComputedStyle(node), line = node.getBoundingClientRect();
    if (!box.width || !box.height || !seen(node)) continue;
    parts.push({ name: node.id ? '#' + node.id : `${node.className} "${node.textContent.trim().replace(/\s+/g, ' ')}"`, round: style.borderRadius === '50%', x0: box.left, y0: Math.max(box.top, line.top), x1: box.right, y1: Math.min(box.bottom, line.bottom) });
  }
  const within = (part, x, y) => !part.round || Math.hypot((x - part.x0) / (part.x1 - part.x0) - 0.5, (y - part.y0) / (part.y1 - part.y0) - 0.5) < 0.5;
  const found = [];
  for (const [i, a] of parts.entries()) for (const b of parts.slice(i + 1)) {
    if (a.name === 'the sights' && /banner|callout|w_pull|w_missile|outro/.test(b.name)) continue;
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

/** Lists what is wrong with the open menu (a selector): each text beyond the edge or under the notch, cut off by the box around it, over
    another text or behind something, each two buttons that overlap, and each box that scrolls sideways. */
export const menuFlaws = (page, menu) => page.evaluate(menu => {
  for (const a of document.getAnimations()) if (a.effect.getComputedTiming().endTime !== Infinity) a.finish();
  const probe = document.body.appendChild(document.createElement('div'));
  probe.style.cssText = 'position:fixed;inset:0 max(4px, env(safe-area-inset-right)) 0 max(4px, env(safe-area-inset-left))';
  const safe = probe.getBoundingClientRect();
  probe.remove();
  const label = node => `${node.id ? '#' + node.id : node.classList[0] ? '.' + node.classList[0] : node.localName} "${node.textContent.trim().replace(/\s+/g, ' ').slice(0, 24)}"`;
  const found = new Set(), texts = [], buttons = [], range = document.createRange(), root = document.querySelector(menu);
  /** What the boxes around a node leave to see of a part of it. Says when a box cuts it off where no scrolling brings it back. */
  const visible = (node, part) => {
    const seen = { node, x0: part.left, y0: part.top, x1: part.right, y1: part.bottom };
    let scrolls = false;
    for (let around = node; around && around !== document.body; around = around.parentElement) {
      const { overflowX, overflowY } = getComputedStyle(around);
      if (overflowX === 'visible' && overflowY === 'visible') continue;
      const edge = around.getBoundingClientRect();
      scrolls ||= /auto|scroll/.test(overflowY);
      seen.cut ||= (overflowX === 'hidden' && (part.left < edge.left - 1 || part.right > edge.right + 1) || !scrolls && (part.top < edge.top - 3 || part.bottom > edge.bottom + 3)) && around;
      Object.assign(seen, { x0: Math.max(seen.x0, edge.left), y0: Math.max(seen.y0, edge.top), x1: Math.min(seen.x1, edge.right), y1: Math.min(seen.y1, edge.bottom) });
    }
    return seen;
  };
  const taps = node => { const style = getComputedStyle(node); return style.cursor === 'pointer' && style.pointerEvents !== 'none'; };
  for (const node of [root, ...root.querySelectorAll('*:not(svg, svg *, [aria-hidden=true])')]) {
    const style = getComputedStyle(node), box = node.getBoundingClientRect();
    if (!box.width || !box.height || style.visibility === 'hidden' || Number(style.opacity) < 0.05) continue;
    const pans = node.closest('#techgrid');   // the tree is larger than the screen and is dragged
    if (!pans && /auto|scroll/.test(style.overflowX) && node.scrollWidth > node.clientWidth + 1) found.add(`${label(node)} scrolls sideways`);
    if (taps(node) && !taps(node.parentElement)) buttons.push(visible(node, box));
    for (const text of node.childNodes) {
      if (text.nodeType !== 3 || !text.data.trim()) continue;
      range.selectNodeContents(text);
      for (const line of range.getClientRects()) {
        const seen = visible(node, line);
        if (seen.cut) found.add(`${label(node)} is cut off by ${label(seen.cut)}`);
        if (seen.x1 - seen.x0 < 2 || seen.y1 - seen.y0 < 4) continue;
        if (!pans && (line.left < safe.left - 0.5 || line.right > safe.right + 0.5)) found.add(`${label(node)} at the edge`);
        const air = (seen.y1 - seen.y0) * 0.18;   // a line is a little higher than its letters
        texts.push({ ...seen, y0: seen.y0 + air, y1: seen.y1 - air });
      }
    }
  }
  /** What is pinned to the screen covers what scrolls below it. That is fine as long as the player can scroll it into the open. */
  const pinned = (top, box) => {
    for (let node = top; node && node !== box; node = node.parentElement) if (/sticky|fixed/.test(getComputedStyle(node).position)) return true;
    return !box.contains(top);
  };
  const canMove = (node, top, y) => {
    for (let box = node.parentElement; box; box = box.parentElement) {
      if (!/auto|scroll/.test(getComputedStyle(box).overflowY) || !pinned(top, box)) continue;
      const around = box.getBoundingClientRect(), cover = top?.getBoundingClientRect();
      const fromAbove = cover ? cover.top + cover.bottom < around.top + around.bottom : y < 0;
      if (fromAbove ? box.scrollTop > 1 : box.scrollTop + box.clientHeight < box.scrollHeight - 1) return true;
    }
    return false;
  };
  const related = (a, b) => a.contains(b) || b.contains(a);
  for (const things of [texts, buttons]) for (const [i, a] of things.entries()) for (const b of things.slice(i + 1)) {
    const x0 = Math.max(a.x0, b.x0), x1 = Math.min(a.x1, b.x1), y0 = Math.max(a.y0, b.y0), y1 = Math.min(a.y1, b.y1);
    if (x1 - x0 <= 1.5 || y1 - y0 <= 1.5 || a.node === b.node) continue;
    const x = (x0 + x1) / 2, y = (y0 + y1) / 2, top = document.elementFromPoint(x, y);
    if (!top || !canMove(related(b.node, top) ? a.node : b.node, top, y)) found.add(`${label(a.node)} over ${label(b.node)}`);
  }
  for (const line of texts) for (const part of [0.08, 0.5, 0.92]) {
    const x = line.x0 + (line.x1 - line.x0) * part, y = (line.y0 + line.y1) / 2, top = document.elementFromPoint(x, y);   // none beyond the edge of the screen
    if (!(top && (top.localName === 'canvas' || related(top, line.node))) && !canMove(line.node, top, y)) found.add(`${label(line.node)} behind ${top ? label(top) : 'the edge of the screen'}`);
  }
  return [...found];
}, menu);
