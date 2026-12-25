/* SKYSTRIKE — tutorial.js: the first flight's lessons (TUTORIAL_STEPS in core.js) and their card. */
import { TUTORIAL_DONE, TUTORIAL_STEPS, tutorialNext } from './core.js';
import { game, player, run } from './state.js';
import { t } from './i18n.js';
import { audio } from './audio.js';
import { el, showBanner } from './ui-hud.js';
import { returnToHangar } from './ui-flow.js';
import { isTouchEnabled } from './controls.js';

// prevShots and prevMissiles are the run's counts when a step began, so only the NEXT shot or missile completes it.
export const tutorial = { active: false, step: 0, done: false, prevShots: 0, prevMissiles: 0 };

function tutStepKey(step) {
  const base = TUTORIAL_STEPS[step];
  if (!base) return 'tut.done';
  return isTouchEnabled ? ('tut.' + base + 'Touch') : ('tut.' + base);
}
function tutArrowTarget(step) {
  if (TUTORIAL_STEPS[step] === 'throttle') return el.thr && el.thr.parentElement;
  if (TUTORIAL_STEPS[step] === 'missile') return el.missiles;
  return null;
}
function placeTutArrow(target) {
  const a = el.tutArrow;
  if (!a) return;
  if (!target) { a.classList.remove('show'); return; }
  const r = target.getBoundingClientRect();
  if (!r.width && !r.height) { a.classList.remove('show'); return; }
  const cx = r.left + r.width / 2;
  const above = r.top > 46;
  a.classList.toggle('up', !above);
  a.style.left = cx + 'px';
  a.style.top = (above ? r.top - 26 : r.bottom + 6) + 'px';
  a.classList.add('show');
}
export function renderTutorial() {
  if (!el.tut) return;
  if (!tutorial.active || tutorial.done || tutorial.step >= TUTORIAL_DONE) { el.tut.classList.remove('show'); return; }
  el.tut.classList.add('show');
  if (el.tutText) el.tutText.textContent = t(tutStepKey(tutorial.step));
  if (el.tutStep) el.tutStep.textContent = (tutorial.step + 1) + '/' + TUTORIAL_DONE;
  placeTutArrow(tutArrowTarget(tutorial.step));
}
// begin the tutorial for a new player's first run. Idempotent; baselines the run-stat counters
// so we detect the NEXT gun/missile action rather than ammo spent before this point.
export function startTutorial() {
  tutorial.active = true; tutorial.done = false; tutorial.step = 0;
  tutorial.prevShots = run.shots || 0;
  tutorial.prevMissiles = run.missiles || 0;
  if (el.tutSkip) {
    el.tutSkip.textContent = t('tut.skip');
    if (!el.tutSkip._wired) {
      el.tutSkip._wired = true;
      el.tutSkip.addEventListener('click', skipTutorial);
    }
  }
  renderTutorial();
}
// tear down: latch done, hide overlay. Persistence is shared with onboarding (skystrike_onboarded
// is already set once a new player clears the controls brief) — no extra storage key.
function endTutorial() {
  tutorial.active = false; tutorial.done = true;
  if (el.tut) el.tut.classList.remove('show');
}
function finishTutorial() {
  endTutorial();
  showBanner(t('tut.done'));
  setTimeout(() => { if (game.state === 'playing' && tutorial.done) returnToHangar(); }, 4000);
}
// Skip = abandon the tutorial and return to the hangar immediately (do NOT keep flying the tutorial waves).
// Latches tutorial.done so the start gate (ui-flow.js) won't relaunch it on the next mission.
function skipTutorial() {
  endTutorial();
  audio.ui('back');
  returnToHangar();
}
function advanceTutorial(event) {
  if (!tutorial.active || tutorial.done) return;
  const next = tutorialNext(tutorial.step, event);
  if (next === tutorial.step) return;
  tutorial.step = next;
  if (next >= TUTORIAL_DONE) { finishTutorial(); return; }
  audio.ui('select');
  renderTutorial();
}

/* Watches the flight for the current lesson; runs every simulation step. */
export function tickTutorial() {
  if (!tutorial.active || tutorial.done || !player) return;
  const step = TUTORIAL_STEPS[tutorial.step];
  if (step === 'pitch') {
    if (Math.abs(player.pitchRate || 0) > 0.25) advanceTutorial('pitched');
  } else if (step === 'throttle') {
    if ((player.throttle || 0) > 0.6) advanceTutorial('throttled');
  } else if (step === 'guns') {
    if ((run.shots || 0) > tutorial.prevShots) { tutorial.prevMissiles = run.missiles || 0; advanceTutorial('fired'); }
  } else if (step === 'missile') {
    if (player.lockedTarget && (run.missiles || 0) > tutorial.prevMissiles) advanceTutorial('missile');
  } else if (step === 'roll') {
    if (game.barrelRollAnim > 0) advanceTutorial('rolled');
  }
}
