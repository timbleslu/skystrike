/* SKYSTRIKE — pace.js: what the time between two pictures says: how far to move on, and how sharp this device can draw. */

/** The game's clock. A device that is a little too slow shows every second picture late, and movement by each single gap would
 *  jerk. So this one steps by the usual gap, plus a little of the time it still owes: movement is even and no time gets lost.
 *  @param {() => number} [now] milliseconds */
export function evenClock(now = () => performance.now()) {
  let last = now() / 1000, usual = 1 / 60, owed = 0;
  return {
    elapsedTime: 0,
    getDelta() {
      const passed = now() / 1000 - last;
      last += passed;
      let step = passed;
      if (passed < 0.06) {
        const off = owed + passed - usual;
        step = usual + off * 0.12;
        usual += off * 0.02;
        owed += passed - step;
      } else owed = 0;                   // something held the game up, and that is over
      this.elapsedTime += step;
      return step;
    },
  };
}

const SHARES = [1, 0.8, 0.65, 0.5];     // of the full width and height
const SLOW = 1 / 48, LOOK = 2;          // seconds per picture that are too many; seconds of flight before each decision
/** How much of the full width and height to draw. Ask once per picture in flight, with the seconds since the last one.
 *  Too slow for two looks: less, step by step. If even the least is no faster, something else is slow, or a phone saves power:
 *  then all of it comes back. After a minute without trouble it tries more again, because the device may only have been busy.
 *  What proves too much then is not tried a second time. */
export function sharpness() {
  let at = 0, most = 0, least = SHARES.length - 1;   // places in SHARES: now, and how far it may go up and down
  let seconds = 0, pictures = 0, longest = 0, good = 0, slow = 0, from = 0, before = 0, raised = false;
  return passed => {
    seconds += passed;
    pictures++;
    longest = Math.max(longest, passed);
    if (seconds < LOOK) return SHARES[at];
    const each = (seconds - longest) / (pictures - 1 || 1);   // without the longest: one stop doesn't make a device slow
    seconds = pictures = longest = 0;
    if (each < SLOW) {
      slow = 0;
      if (++good === 30) { good = 0; if (at > most) { at--; raised = true; } }
      return SHARES[at];
    }
    good = 0;
    if (++slow === 2) { from = at; before = each; if (raised) most = at + 1; raised = false; }
    if (slow < 2) return SHARES[at];
    if (at < least) at++;
    else if (at > from) { if (each > before * 0.85) at = least = from; from = at; }
    return SHARES[at];
  };
}
