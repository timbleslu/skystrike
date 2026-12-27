/* SKYSTRIKE — stage.js: what the player sees, feels and reads when the fight gives a cue (cues.js). One entry per cue; sounds are in audio.js. */
import * as THREE from '../vendor/three.module.min.js';
import { vary } from './random.js';
import { JETS } from './roster.js';
import { game, mission, player } from './state.js';
import { jetText, t, tf } from './i18n.js';
import { showLightning, showWeather } from './engine.js';
import { explode, firePdBeam, flakPuff, spawnPulseRing, spawnShockwave, spawnSmoke, spawnTrail } from './effects.js';
import { feedback, hitFrom, react } from './feedback.js';
import { objectiveText } from './missions.js';
import { killMarks, killShape } from './silhouettes.js';
import { spawnDamageNumber, spawnHitMarker } from './hud.js';
import { afterMissionIntro, radioKey, showBanner, showMissionCard, showObjective, weatherLabel } from './ui-hud.js';
import { openTechScreen } from './ui-tech.js';
import { gameOver, returnToHangar } from './ui-flow.js';
import { nextLesson } from './tutorial.js';
import { beginEnding } from './ui-campaign.js';
import { haptic } from './controls.js';
import { finishRange } from './ui-range.js';

const dust = new THREE.Vector3();

export const stage = {
  /* ---------------- in the air ---------------- */
  explode, flakPuff,
  shockwave: spawnShockwave, pulseRing: spawnPulseRing, pdBeam: firePdBeam,
  smoke: spawnSmoke, trail: spawnTrail,
  /** Rounds hit a friendly unit: now and then dust flies up from it. */
  strafed(at) { if (vary() < 0.35) spawnSmoke(dust.set(at.x + vary(-14, 14), at.y + 4, at.z + vary(-14, 14)), 0x3a3a3a, 0.8); },
  weather: showWeather, lightning: showLightning,

  /* ---------------- on the screen, in the hand ---------------- */
  haptic,
  /** Turns the screen white for a moment. @param {number} strength 0..1 */
  flash(strength) { react('flash', strength); },
  /** @param {number} strength 0..1 */
  shake(strength) { react('shake', strength); },
  gunFired() { react('muzzle', 0.045); react('recoil', 0.12); haptic(8); },
  locked() { feedback.lock = 0.42; haptic([18, 40, 18]); },
  hitMarker: spawnHitMarker, damageNumber: spawnDamageNumber,
  /** The hit finished an enemy that still had a little life left. */
  executed(pos) { spawnDamageNumber(pos, t('hud.execute'), true); },
  /** The player shot something down. @param {boolean} big @param {Enemy} e */
  kill(big, e) { killMarks.push(killShape(e)); haptic(big ? [30, 30, 30] : 20); react('shake', big ? 0.42 : 0.25); feedback.kill = big ? 0.5 : 0.28; },
  /** The player was hit. @param {import('three').Vector3} [from] */
  hurt(from) {
    feedback.damage = 0.5; react('recoil', 0.4); react('shake', 0.5); haptic(60);
    if (from) { hitFrom.copy(from).sub(player.group.position).normalize(); feedback.hit = 1; }
  },
  /** ... and got the second life that one upgrade gives. */
  survived() { feedback.damage = 0; react('flash', 0.6); showBanner(t('banner.guardianAngel')); },

  /* ---------------- text ---------------- */
  /** A line across the middle. What a fight says before it is on the screen stays silent. @param {string} key @param {Record<string, any>} [vars] */
  banner(key, vars) { if (game.state === 'playing') showBanner(tf(key, vars)); },
  ability(jetId) { showBanner(jetText(JETS.find(j => j.id === jetId), 'ability')); },
  killStreak(n) { const own = t('ks.' + n); showBanner(tf('banner.killStreak', { label: own === 'ks.' + n ? t('ks.5') : own, n })); },
  wave(n) { showBanner([tf('banner.wave', { n }), weatherLabel()].filter(Boolean).join(', ')); },
  radio: radioKey,
  missionCard: showMissionCard,
  /** The next lesson of the first flight has begun, or the last one is over. */
  lesson: nextLesson,
  /** The objective in large letters, once the title card is gone. One that has ended by then stays silent: the next announces itself. */
  objective(m, phase, total) { afterMissionIntro(() => { if (mission === m) showObjective(objectiveText(m), phase, total); }); },

  /* ---------------- another screen takes over ---------------- */
  openShop: openTechScreen,
  gameOver,
  levelOver: beginEnding,
  rangeOver: finishRange,
  lessonsOver: returnToHangar,
};
