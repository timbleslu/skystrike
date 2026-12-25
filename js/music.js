/* SKYSTRIKE — music.js: the soundtrack. Picks the track that fits the moment, downloads it and blends it in.
   The files in assets/music come from scripts/audio/pack_music.py. */
import { isBoss } from './core.js';
import { settings } from './prefs.js';
import { enemies, game, mission, player, run } from './state.js';
import { audio } from './audio.js';
import { rangeRun } from './range.js';

// patrol, combat and boss share one tempo, so one can take over from another on a bar line.
export const MUSIC_LOOPS = {
  hangar: { bars: 24, bar: 240 / 96 },     // bar: seconds for 4 beats
  patrol: { bars: 32, bar: 240 / 144 },
  combat: { bars: 32, bar: 240 / 144 },
  boss:   { bars: 32, bar: 240 / 144 },
};
const MUSIC_PHRASE = 4;                    // bars. A loop that returns carries on from the start of the phrase it left
export const MUSIC_PAD = 0.1;                     // seconds of itself that each loop file repeats at both ends
const MUSIC_MIX = 0.5;                     // level at full music volume: below the guns and the warnings
// In order of need. A decoded loop takes about 20 MB, so only the tracks in the current list stay loaded.
export const MUSIC_MENU = ['hangar', 'patrol'];
export const MUSIC_FLIGHT = ['patrol', 'combat', 'victory', 'defeat', 'boss'];
const CONTACT_RANGE = 5000, CONTACT_HOLD = 8;   // combat music plays while a hostile is this near, and this long after

export class Soundtrack {
  constructor(ctx, out) {
    this.ctx = ctx;
    this.bus = ctx.createGain();
    this.bus.gain.value = 0;
    this.bus.connect(out);
    this.buffers = {};     // track → AudioBuffer, or null if it could not be loaded
    this.place = {};       // loop → bar to carry on from
    /** What is playing. zero: when bar 0 of a loop would have begun. until: when a sting ends.
        @type {{ name: string, source: AudioBufferSourceNode, level: GainNode, zero: number, until: number } | null} */
    this.now = null;
  }
  setVolume(v) {
    if (v === this.volume) return;
    this.volume = v;
    this.bus.gain.setTargetAtTime(v, this.ctx.currentTime, 0.12);
  }
  /* Loads these tracks one at a time and lets go of the others. */
  keep(names) {
    for (const name in this.buffers) if (!names.includes(name) && name !== this.now?.name) delete this.buffers[name];
    const next = names.find(name => !(name in this.buffers));
    if (!next || this.loading) return;
    this.loading = this.load(next).then(buffer => { this.buffers[next] = buffer; this.loading = null; });
  }
  async load(name) {
    try {
      const response = await fetch('assets/music/' + name + '.mp3', { priority: 'low' });
      return response.ok ? await this.ctx.decodeAudioData(await response.arrayBuffer()) : null;
    } catch { return null; }   // offline, or opened from disk: the game goes on without this track
  }
  start(name, at, offset, attack) {
    const source = this.ctx.createBufferSource(), level = this.ctx.createGain();
    source.buffer = this.buffers[name];
    level.gain.value = 0;
    level.gain.setTargetAtTime(1, at, attack);
    source.connect(level).connect(this.bus);
    source.start(at, offset);
    return this.now = { name, source, level, zero: 0, until: 0 };
  }
  loop(name) {
    const { bars, bar } = MUSIC_LOOPS[name], from = this.place[name] || 0;
    const old = this.now, soft = name === 'hangar' || name === 'patrol';
    let at = this.ctx.currentTime + 0.05;
    if (MUSIC_LOOPS[old?.name]?.bar === bar) at = old.zero + Math.ceil((at - old.zero) / bar) * bar;
    this.fade(at, soft ? 0.8 : 0.2);
    const { source } = this.start(name, at, MUSIC_PAD + from * bar, soft ? 0.8 : 0.01);
    source.loop = true;
    source.loopStart = MUSIC_PAD;
    source.loopEnd = MUSIC_PAD + bars * bar;
    this.now.zero = at - from * bar;
  }
  /* Plays a short piece once. */
  sting(name) {
    const at = this.ctx.currentTime + 0.02;
    this.fade(at, 0.12);
    if (this.buffers[name]) this.start(name, at, 0, 0.001).until = at + this.buffers[name].duration;
  }
  /* Ends what is playing. It has dropped by 60 dB after seven times `time`. */
  fade(at = this.ctx.currentTime, time = 0.12) {
    const old = this.now;
    if (!old) return;
    this.now = null;
    old.level.gain.setTargetAtTime(0, at, time);
    old.source.stop(at + 7 * time);
    const loop = MUSIC_LOOPS[old.name];
    if (!loop) return;
    const bar = Math.round((at - old.zero) / loop.bar);
    this.place[old.name] = (bar - bar % MUSIC_PHRASE) % loop.bars;
  }
}

/** @type {Soundtrack | null} */
export let soundtrack = null;
let lastContact = -Infinity;               // run.time when a hostile was last near

export function trackForFlight() {
  let contact = player.incoming;
  if (!rangeRun) for (const e of enemies) {
    if (!e.alive) continue;
    if (isBoss(e) || e.rival) return 'boss';
    contact ||= e.group.position.distanceTo(player.group.position) < CONTACT_RANGE;
  }
  const hidden = mission?.type === 'stealth' && !game.stealthBlown;   // slipping past a patrol is not a fight yet
  if (contact && !hidden) lastContact = run.time;
  return run.time - lastContact < CONTACT_HOLD ? 'combat' : 'patrol';
}
/* Runs every frame, in menus and while paused too. */
export function tickMusic() {
  if (audio.ctx?.state !== 'running') return;   // browsers allow no sound before the first tap, so nothing is downloaded either
  soundtrack ||= new Soundtrack(audio.ctx, audio.master);
  const flying = game.state === 'playing' && !game.campaignEnd, volume = settings.muted ? 0 : settings.musicVolume;
  soundtrack.setVolume(volume * MUSIC_MIX * (flying && game.paused ? 0.5 : flying && player.incoming ? 0.6 : 1));
  if (!flying) lastContact = -Infinity;
  if (!volume) return soundtrack.fade();
  soundtrack.keep(flying ? MUSIC_FLIGHT : MUSIC_MENU);
  const { now } = soundtrack;
  if (!flying && now && audio.ctx.currentTime < now.until) return;   // the debrief waits for the sting to end
  const name = flying ? trackForFlight() : 'hangar';
  if (name !== now?.name && soundtrack.buffers[name]) soundtrack.loop(name);
}
export function musicSting(win) { soundtrack?.sting(win ? 'victory' : 'defeat'); }
