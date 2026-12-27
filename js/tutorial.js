/* SKYSTRIKE — tutorial.js: the first visit on the screen. The title, behind which the jet already flies, then a card for each lesson
   (lessons.js). A touch control appears together with the lesson that needs it. */
import { store } from './storage.js';
import { isReturningPlayer } from './prefs.js';
import { t, tf } from './i18n.js';
import { audio } from './audio.js';
import { goToLesson, lessonRun, LESSONS } from './lessons.js';
import { g, showBanner } from './ui-hud.js';
import { showHangar } from './ui-shell.js';
import { returnToHangar, startGame } from './ui-flow.js';
import { isTouchEnabled } from './controls.js';
import { changeSetting } from './ui-settings.js';

export let atTitle = false;                    // a first visit, before the tap that starts the lessons: nobody steers yet
export let newcomer = !isReturningPlayer;      // until the first flight is over
/* The touch control of each lesson. */
const CONTROL = { steer: 'joyBase', throttle: 'tb-thr', gun: 'tb-gun', lock: 'tb-lck', missile: 'tb-msl', roll: 'joyBase' };

/* The hangar opens. A first visit opens in the air instead, and in the language of the device. */
export function greet() {
  store.set('skystrike_onboarded', isReturningPlayer ? '1' : '0');
  if (isReturningPlayer) return showHangar();
  atTitle = true;
  document.documentElement.classList.add('at-title');
  const language = navigator.language?.slice(0, 2).toUpperCase();
  changeSetting('lang', ['ZH', 'KO'].includes(language) ? language : 'EN');
  startGame(0, 'lessons');
  g('titleStart').addEventListener('click', takeOver);
  g('tutSkip').addEventListener('click', () => { audio.ui('back'); returnToHangar(); });
  g('titleStart').focus({ preventScroll: true });
}
function takeOver() {
  if (!atTitle) return;
  atTitle = false;
  document.documentElement.classList.remove('at-title');
  store.set('skystrike_onboarded', '1');
  audio.ui('launch');
  goToLesson(0);
}

/* Shows the card and the controls of the current lesson, or puts everything back once the first flight is over. */
export function showLesson() {
  const step = lessonRun ? lessonRun.step : LESSONS.length, lesson = LESSONS[step];
  document.documentElement.classList.toggle('lessons', !!lessonRun);
  g('tutorial').classList.toggle('show', !!lesson);
  const taught = LESSONS.slice(0, step + 1).map(({ id }) => CONTROL[id]);
  for (const control of g('touchControls').children) {
    control.classList.toggle('untaught', !!lessonRun && !taught.includes(control.id));
    control.classList.toggle('use-this', control.id === CONTROL[lesson?.id]);
  }
  if (!lesson) return;
  g('tutStep').textContent = (step + 1) + '/' + LESSONS.length;
  g('tutText').textContent = tf('tut.' + lesson.id + (isTouchEnabled ? 'Touch' : ''), { button: g(CONTROL[lesson.id]).textContent.trim(), locked: t('hud.targetLocked') });
}
/* A lesson has begun, or the last one is over. */
export function nextLesson() {
  showLesson();
  if (lessonRun.step === LESSONS.length) showBanner(t('tut.done'));
  if (lessonRun.step > 0) audio.ui('select');
}
/* Back on the ground: from now on this is a player like any other. */
export function leaveLessons() {
  newcomer = false;
  showLesson();
}
