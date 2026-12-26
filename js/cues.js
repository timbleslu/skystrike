/* SKYSTRIKE — cues.js: how the fight tells the outside what happened. A rule says `cue.explode(pos, big)` or `sound.missile()` and
   never learns what comes of it: stage.js and audio.js turn that into pictures, text and sound. boot.js connects them. Before that,
   and in unit tests, nobody is listening and every call does nothing. */

const ignore = () => {};
/** Someone who reacts to the calls in `heard` and ignores all others. @returns {any} */
export const listener = (heard = {}) => new Proxy(heard, { get: (calls, name) => calls[name] ?? ignore });

/** @type {typeof import('./stage.js').stage} */
export let cue = listener();
/** @type {typeof import('./audio.js').audio} */
export let sound = listener();
/** From now on `stage` hears every cue and `audio` every sound. */
export function listen(stage, audio = listener()) { cue = stage; sound = audio; }
