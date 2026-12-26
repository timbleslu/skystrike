// The time between two pictures: movement stays even when they come unevenly, and a slow device draws fewer pixels, but only if that helps.
import assert from 'node:assert/strict';
import { evenClock, sharpness } from '../js/pace.js';

/* What the clock makes of these gaps between pictures (in ms). */
function steps(gaps) {
  let time = 0;
  const clock = evenClock(() => time);
  const out = gaps.map(gap => { time += gap; return clock.getDelta() * 1000; });
  assert.ok(Math.abs(clock.elapsedTime * 1000 - out.reduce((a, b) => a + b)) < 1e-6);
  return out;
}
const times = (n, gap) => Array.from({ length: n }, (_, i) => typeof gap === 'function' ? gap(i) : gap);
const change = list => Math.max(...list.slice(1).map((x, i) => Math.abs(x / list[i] - 1)));
const sum = list => list.reduce((a, b) => a + b, 0);
const near = (a, b, by) => Math.abs(a - b) <= by;

const even = steps(times(300, 1000 / 60));
assert.ok(even.every(x => near(x, 1000 / 60, 1e-6)), 'even pictures: every step is the gap itself');
const late = times(300, i => i % 2 ? 1000 / 60 : 1000 / 30), smooth = steps(late).slice(60);
assert.ok(change(late) > 0.9 && change(smooth) < 0.05, `every second picture late: steps change by ${(change(smooth) * 100).toFixed(1)}%`);
assert.ok(near(sum(steps(late)), sum(late), 40), 'no time is lost on the way');
const slower = steps([...times(60, 1000 / 60), ...times(60, 1000 / 30)]);
assert.ok(slower.slice(90).every(x => near(x, 1000 / 30, 2)), 'half a second after the pictures got slower the steps fit again');
assert.ok(slower.every(x => x > 16 && x < 40), 'and never jump on the way');
assert.deepEqual(steps([1000 / 60, 400, 1000 / 60]).map(Math.round), [17, 400, 17], 'a long stop is over with the next picture');

/* Flies `seconds` on a device that needs `fixed` + `pixels` ms for a full picture and shows one every `beat` ms at most.
   Returns every change of sharpness as [second, share], and the pictures per second at the end. */
function fly(seconds, { fixed = 4, pixels, beat = 1000 / 60, stop = 0, busy = () => 0 }) {
  const sharp = sharpness(), changes = [];
  let share = 1, time = 0, gap = 0, stops = 0;
  while (time < seconds) {
    gap = Math.ceil((fixed + pixels * share * share + busy(time)) / beat - 1e-9) * beat / 1000;
    if (stop && time > (stops + 1) * 2.5) { stops++; gap = stop; }
    time += gap;
    const next = sharp(gap);
    if (next !== share) changes.push([Math.round(time), next]);
    share = next;
  }
  return { share, changes, rate: 1 / gap };
}
for (const [who, device] of Object.entries({
  'a fast device': { pixels: 9 }, 'a fast screen': { pixels: 9, beat: 1000 / 120 }, 'a screen with 50 pictures a second': { pixels: 12, beat: 20 },
  'a fast device that stops again and again while it loads': { pixels: 9, stop: 0.6 },
})) assert.deepEqual(fly(600, device).changes, [], who + ' always draws everything');

const phone = fly(600, { pixels: 24 });
assert.ok(phone.rate > 59 && phone.share < 1 && phone.changes[0][0] <= 5, 'a slow phone: smooth after a few seconds');
assert.ok(phone.changes.length <= 6 && phone.changes.at(-1)[0] < 90, 'and then it stays as it is: ' + JSON.stringify(phone.changes));
for (const pixels of [90, 900]) {
  const old = fly(600, { pixels });
  assert.ok(old.share === 0.5 && old.changes.length === 3, 'a very slow device draws the least and keeps it, because it helps: ' + JSON.stringify(old.changes));
}
for (const [who, device] of Object.entries({ 'a phone that saves power': { pixels: 9, beat: 1000 / 30 }, 'a device with a slow processor': { fixed: 40, pixels: 3 } })) {
  const { share, changes } = fly(600, device);
  assert.ok(share === 1 && changes.at(-1)[0] <= 12, who + ' has everything back after a few seconds: ' + JSON.stringify(changes));
}
const busy = fly(400, { fixed: 2, pixels: 13, busy: time => time < 30 ? 8 : 0 });
assert.ok(busy.changes.length === 4 && busy.changes[2][0] > 60 && busy.share === 1, 'a computer that was busy for a while draws everything again later: ' + JSON.stringify(busy.changes));
const battles = fly(3000, { pixels: 12, busy: time => time % 200 > 150 ? 9 : 0 });
assert.ok(battles.changes.at(-1)[0] < 1000, 'slow only in big battles: it does not go up and down for ever: ' + JSON.stringify(battles.changes));

console.log('ok - pace: even steps from uneven pictures, fewer pixels where they help');
