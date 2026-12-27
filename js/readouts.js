/* SKYSTRIKE — readouts.js: the column at the top, how the fight stands: what to do now, stars, weather, kill streak.
   The page stacks it (#column in css/flight.css), so nothing covers anything else. What moves with the world is drawn by hud.js. */
import { clamp } from './core.js';
import { game, mission, player, run, sortie } from './state.js';
import { t, tf } from './i18n.js';
import { levelRunDelta, meta, runKills, STAR_KILL_FRAC, starCondLive } from './meta.js';
import { allies, fmtClock, objectiveText, playerAGL } from './missions.js';
import { rangeRun } from './range.js';
import { lessonRun } from './lessons.js';
import { rangeReadout } from './ui-range.js';
import { star } from './ui-campaign.js';
import { g, putStyle, putText, weatherLabel } from './ui-hud.js';

/** Where the column ends, in pixels from the top of the screen. The pitch ladder begins below it. */
export let readoutsEnd = 0;

/** What to do now. Colours are names of the theme: 'ok' is --ok-rgb.
 * @typedef {{ texts: [string, string][], bar?: [number, string], pips?: [number, string][] }} Task
 * `texts`: what to do and, smaller below it, how it stands; or four in two columns. `bar` and each of `pips`: how full (0..1) and in which colour. */

const health = part => part > 0.5 ? 'ok' : part > 0.25 ? 'reward' : 'danger';

/** @returns {Task | null} */
export function taskReadout() {
  if (rangeRun) return rangeReadout();
  if (run.mode === 'bossRush') {   // the clock, and the time to beat
    const time = fmtClock(run.timeSecs || run.time), best = meta.bossRushTime;
    return { texts: best ? [[time, 'primary'], [tf('bossrush.best', { t: fmtClock(best) }), 'primary']] : [[time, 'primary']] };
  }
  if (mission?.status !== 'active') return null;
  const m = mission, p = m.params, line = objectiveText(m);
  switch (m.type) {
    case 'intercept':
      return { texts: [[line, 'primary'], [fmtClock(Math.max(0, m.timer)), m.timer <= 10 ? 'warn' : 'primary']] };
    case 'stealth': {
      const seen = clamp(p.detect || 0, 0, 1);
      return { texts: [[line, seen >= 0.6 ? 'warn' : 'primary']], bar: [seen, seen < 0.4 ? 'ok' : seen < 0.7 ? 'reward' : seen < 0.9 ? 'warn' : 'danger'] };
    }
    case 'defend': {
      const left = p._asset?.alive ? clamp(p._asset.hp / p._asset.maxHp, 0, 1) : 0;
      return { texts: [[line, 'primary'], [Math.ceil(left * 100) + '%', 'primary']], bar: [left, health(left)] };
    }
    case 'escort': {
      const trucks = allies.filter(a => !a.static), pips = /** @type {[number, string][]} */ ([]);
      for (let i = 0; i < Math.max(trucks.length, p.convoy || 0); i++) {
        const a = trucks[i], left = a?.alive ? clamp(a.hp / a.maxHp, 0, 1) : 0;
        pips.push(a?.delivered ? [1, 'reward'] : [left, a && !a.alive ? 'lost' : health(left)]);
      }
      return { texts: [[line, 'primary']], pips };
    }
    case 'penetrate': {   // height now and how seen we are by now: going down again clears only the first
      const agl = p.agl ?? playerAGL(), below = p.ceiling - Math.ceil(agl), seen = p.spotted ? 1 : p.spot;
      const pressure = seen >= 0.8 ? 'danger' : below < 0 ? 'warn' : 'ink';
      return { texts: [
        [tf('mission.penetrate.alt', { agl: Math.ceil(agl), limit: p.ceiling }), 'ink'],
        [tf(below < 0 ? 'mission.penetrate.high' : below === 0 ? 'mission.penetrate.edge' : 'mission.penetrate.low', { n: Math.abs(below) }),
          below < 0 ? 'danger' : below <= 50 ? 'reward' : 'ok'],
        [t('hud.waypoint') + ' ' + m.progress + '/' + m.target, 'primary-bright'],
        [p.spotted ? t('mission.penetrate.spotted') : tf('mission.penetrate.detect', { pct: Math.floor(seen * 100) }), pressure],
      ], bar: [seen, pressure] };
    }
  }
  return { texts: [[line, 'primary']] };
}

/** The three star goals, each as [how it stands, what it asks]. @returns {[string, string][]} 'met', 'track' (as things stand now), 'fail' or 'pending' */
export function starReadout() {
  if (rangeRun || lessonRun || run.mode === 'bossRush') return [];
  if (!game.campaignMode || !sortie) return [
    [runKills(run) / (Math.max(1, game.wave) * 4) >= STAR_KILL_FRAC ? 'met' : 'pending', t('stars.obj.kills')],
    [run.cleanWaves >= 1 ? 'met' : 'pending', t('stars.obj.noDamage')],
    [run.missions >= 1 ? 'met' : 'pending', t('stars.obj.rescue')],
  ];
  const since = levelRunDelta(run, sortie.base), elapsed = sortie.elapsed;
  since.expectedKills = since.spawned;
  return sortie.conditions.map(c => {
    const live = starCondLive(c, since, { elapsed });
    let label = tf('stars.cond.' + c.type, { n: c.n || 0 });
    if (c.type === 'fastClear' && live.state === 'track') label += ' (' + fmtClock(live.cur) + ')';
    else if ((c.type === 'killsN' || c.type === 'kills') && live.state !== 'met') label += ' (' + live.cur + '/' + live.need + ')';
    else if (c.type === 'accuracy' && since.shots > 0) label += ' (' + live.cur + '%)';
    return [live.state, label];
  });
}
/* In the standard display some things show only for a while after they have changed. */
const news = {};
export function fresh(name, value, seconds = 5) {
  const seen = news[name] ||= { value, until: 0 };
  if (seen.value !== value || run.time < seen.until - seconds) Object.assign(seen, { value, until: run.time + seconds });
  return run.time < seen.until;
}

/** Fills `box` to `part` (0..1) in a colour of the theme. */
function fill(box, [part, colour]) {
  putStyle(box.firstElementChild, 'width', (part * 100).toFixed(1) + '%');
  putStyle(box.firstElementChild, 'background', `rgb(var(--${colour}-rgb))`);
}
/** Brings `box` to `n` children, each a copy of `html`. */
function rows(box, n, html) {
  if (box.childElementCount !== n) box.innerHTML = html.repeat(n);
  return box.children;
}
export function updateReadouts() {
  const task = taskReadout(), box = g('task');
  putStyle(box, 'display', task ? '' : 'none');
  if (task) {
    const [texts, bar, pips] = box.children, lost = pips.children;
    box.classList.toggle('two', task.texts.length > 2);
    [...rows(texts, task.texts.length, '<span></span>')].forEach((node, i) => {
      putText(node, task.texts[i][0]);
      putStyle(node, 'color', `rgb(var(--${task.texts[i][1]}-rgb))`);
    });
    putStyle(bar, 'display', task.bar ? '' : 'none');
    if (task.bar) fill(bar, task.bar);
    rows(pips, task.pips?.length || 0, '<div><i></i></div>');
    task.pips?.forEach((pip, i) => { fill(lost[i], pip); lost[i].classList.toggle('lost', pip[1] === 'lost'); });
  }
  const goals = starReadout();
  putStyle(g('stars'), 'display', goals.length ? '' : 'none');
  [...rows(g('stars'), goals.length, '<div>' + star() + '<span></span></div>')].forEach((row, i) => {
    const [state, label] = goals[i];
    if (row.className !== state) row.className = state;
    putText(row.children[1], label);
  });

  g('stars').classList.toggle('now', fresh('stars', goals.map(([state]) => state).join()));

  const sky = weatherLabel();
  putText(g('weatherChip'), sky);
  g('weatherChip').classList.toggle('now', fresh('sky', sky));
  const s = player.streak, frenzy = player.frenzyMax ? clamp(player.frenzy / player.frenzyMax, 0, 1) : 0;
  putText(g('streakChip'), s?.count >= 2 ? t('hud.streak') + ' ' + s.count + ' ×' + s.mult : '');
  putText(g('frenzyChip'), frenzy ? t('hud.frenzy') + ' ×' + (1 + 0.3 * frenzy).toFixed(2) : '');
}

/** Keeps `readoutsEnd` right without asking the page for it in every frame. */
export function watchReadouts() {
  const box = g('readouts');
  new ResizeObserver(() => { readoutsEnd = box.getBoundingClientRect().bottom; }).observe(box);
}
