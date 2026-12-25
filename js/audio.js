/* SKYSTRIKE — audio.js: the sound engine: cannon, engine, warnings, menu cues, and the samples in assets/audio. */
import { clamp } from './core.js';
import { settings } from './prefs.js';
import { game, weather } from './state.js';
import { camera } from './engine.js';

// Per-jet engine timbre table: baseAdd shifts the idle pitch, ratio scales the 2nd oscillator,
// lpAdd opens/closes the filter for brighter vs throatier tones.
const JET_ENG_PARAMS = {
  'FT-1':   { baseAdd:  0, ratio: 1.50, lpAdd:   0 },
  'F-22':   { baseAdd: -6, ratio: 1.48, lpAdd: -30 },
  'SU-57':  { baseAdd: 10, ratio: 1.62, lpAdd:  40 },
  'J-20':   { baseAdd:  4, ratio: 1.58, lpAdd:  20 },
  'F-35':   { baseAdd: -4, ratio: 1.44, lpAdd: -20 },
  'EFT':    { baseAdd:  8, ratio: 1.60, lpAdd:  30 },
  'RAFALE': { baseAdd:  6, ratio: 1.56, lpAdd:  20 },
  'TEJAS':  { baseAdd: -2, ratio: 1.45, lpAdd: -10 },
  'FA18':   { baseAdd:  2, ratio: 1.52, lpAdd:  10 },
  'J-36':   { baseAdd:-10, ratio: 1.40, lpAdd: -50 },
  'F-47':   { baseAdd:-12, ratio: 1.38, lpAdd: -60 },
  'J-50':   { baseAdd:  3, ratio: 1.54, lpAdd:  10 },
};
export const EFFECT_FILES = ['cannon', 'cannon-alt', 'launch', 'blast', 'flares', 'burner', 'roll', 'shield', 'impact', 'vent', 'ready', 'discharge', 'phase', 'plasma', 'servo'];
const PITCH_VARIATION = [0, -0.04, 0.025, -0.015, 0.04, 0.01];

// Borrowed specials use their own ID and sound the same in either slot.
// Each texture gets a unique cockpit signal that also works before its sample loads.
export const SPECIAL_SOUNDS = {
  'F-22':  { clip: 'plasma', rate: 0.87, from: 90, to: 680, duration: 0.49 },       // overdrive
  'SU-57': { clip: 'roll', rate: 1.45, gain: 0.35, from: 440, to: 55, duration: 0.21 },         // cobra
  'J-20':  { clip: 'discharge', rate: 0.92, gain: 0.23, from: 1660, to: 65, duration: 0.38 },  // EMP
  'F-35':  { clip: 'phase', rate: 0.84, from: 940, to: 140, duration: 0.66 },       // cloak
  EFT:     { clip: 'launch', rate: 1.17, from: 740, to: 310, duration: 0.08, pulses: 3 },  // salvo
  RAFALE:  { clip: 'discharge', rate: 1.55, from: 510, to: 1280, duration: 0.06, pulses: 5 },
  TEJAS:   { clip: 'phase', rate: 1.43, gain: 0.33, from: 1140, to: 2020, duration: 0.13, pulses: 3 },
  FA18:    { clip: 'burner', rate: 0.68, gain: 0.15, from: 310, to: 50, duration: 0.83 },        // combat trance
  'J-36':  { clip: 'launch', rate: 0.73, gain: 0.24, from: 230, to: 72, duration: 0.12, pulses: 4 },
  'F-47':  { clip: 'servo', rate: 0.74, gain: 0.37, from: 260, to: 790, duration: 0.15, pulses: 3 },
  'J-50':  { clip: 'plasma', rate: 1.29, from: 350, to: 1680, duration: 0.21, pulses: 2 },
};

export class AudioEngine {
  constructor() {
    this.on = false;
    this.voices = {};
  }
  init() {
    if (this.ctx) { this.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    this.ctx = new C();
    this.master = this.ctx.createGain();
    this.master.gain.value = settings.muted ? 0 : settings.volume;
    this.master.connect(this.ctx.destination);
    const b = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuf = b;
    this.on = true;
    // Browsers keep sound off until the first tap or key, and a hidden tab must not go on playing.
    for (const type of ['click', 'keydown']) addEventListener(type, () => this.resume());
    document.addEventListener('visibilitychange', () => document.hidden ? this.ctx.suspend() : this.resume());
    this.startEngine();
    this.effects = {};
    for (const name of EFFECT_FILES) this.loadEffect(name);
    this.resume();
  }
  async loadEffect(name) {
    try {
      const response = await fetch('assets/audio/' + name + '.wav');
      if (!response.ok) return;
      this.effects[name] = await this.ctx.decodeAudioData(await response.arrayBuffer());
    } catch {
      // Local file URLs and some embedded browsers block fetch. Keep the synthesized cues.
    }
  }
  // Separate cooldowns keep a distant volley from masking the player's next shot.
  // Vary pitch without drawing from the game's random stream.
  sample(name, channel, gain, rate, spacing, position) {
    const buffer = this.effects?.[name];
    if (!buffer) return false;
    const now = this.ctx.currentTime;
    const voice = this.voices[channel] ||= { next: 0, take: 0 };
    if (!this.master.gain.value || now < voice.next) return true;
    voice.next = now + spacing;
    const source = this.ctx.createBufferSource(), level = this.ctx.createGain();
    source.buffer = buffer;
    source.playbackRate.value = rate + PITCH_VARIATION[voice.take];
    voice.take = (voice.take + 1) % PITCH_VARIATION.length;
    source.connect(level);
    // Keep cockpit cues centered. Pan external events along the camera's right
    // axis and retain a quiet floor for distant threats, even on mono speakers.
    /** @type {AudioNode} */
    let output = level;
    if (position && camera) {
      const dx = position.x - camera.position.x, dy = position.y - camera.position.y, dz = position.z - camera.position.z;
      const distance = Math.hypot(dx, dy, dz);
      gain *= 0.25 + 0.75 / (1 + distance / 1000);
      if (distance && this.ctx.createStereoPanner) {
        const right = camera.matrixWorld.elements;
        const panner = this.ctx.createStereoPanner();
        output = level.connect(panner);
        panner.pan.value = 0.85 * (dx * right[0] + dy * right[1] + dz * right[2]) / distance;
      }
    }
    level.gain.value = gain;
    output.connect(this.master);
    source.start();
    return true;
  }
  resume() { if (this.ctx && this.ctx.state !== 'running') this.ctx.resume(); }
  setMaster(v) { if (this.master) this.master.gain.value = v; }
  noise() { const s = this.ctx.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true; s.start(); return s; }
  startEngine() {
    const ctx = this.ctx;
    this.engGain = ctx.createGain(); this.engGain.gain.value = 0;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 360;
    const o1 = ctx.createOscillator(); o1.type = 'triangle'; o1.frequency.value = 56;
    const o2 = ctx.createOscillator(); o2.type = 'sawtooth'; o2.frequency.value = 86; o2.detune.value = 6;
    const og2 = ctx.createGain(); og2.gain.value = 0.45;
    const n = this.noise(); const ng = ctx.createGain(); ng.gain.value = 0.05;
    const nbp = ctx.createBiquadFilter(); nbp.type = 'bandpass'; nbp.frequency.value = 300; nbp.Q.value = 0.6;
    o1.connect(lp); o2.connect(og2); og2.connect(lp); lp.connect(this.engGain);
    n.connect(nbp); nbp.connect(ng); ng.connect(this.engGain);
    this.engGain.connect(this.master);
    o1.start(); o2.start();
    this.eO1 = o1; this.eO2 = o2; this.eLP = lp;
  }
  // Ramp the engine hum to silence on flight exit. Oscillators are KEPT running (not .stop()'d) —
  // setEngineJet ramps engGain back up on the next flight. Without this, the hum HOLDS at
  // its last value whenever the flight loop stops driving it.
  stopEngine() {
    if (!this.engineActive) return;
    this.engineActive = false;
    this.engGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.12);
  }
  setEngineJet(jetId, thr, sf) {
    if (!this.on || game.paused || game.state !== 'playing') return;
    this.engineActive = true;
    const p = JET_ENG_PARAMS[jetId] || JET_ENG_PARAMS['FT-1'];
    const t = this.ctx.currentTime;
    this.engGain.gain.setTargetAtTime(0.028 + thr * 0.042, t, 0.2);
    const f = 48 + p.baseAdd + thr * 56 + sf * 28;
    this.eO1.frequency.setTargetAtTime(f, t, 0.2);
    this.eO2.frequency.setTargetAtTime(f * p.ratio, t, 0.2);
    this.eLP.frequency.setTargetAtTime(240 + p.lpAdd + thr * 480 + sf * 220, t, 0.2);
  }
  // enveloped oscillator: starts at t0 on f0 (ramping to f1 by t0+fT when f1 is set), gain 0 → peak at t0+atk →
  // silent at t0+end, stopped at t0+stop. Times are relative to t0.
  tone(type, t0, f0, f1, fT, peak, atk, end, stop) {
    const ctx = this.ctx, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t0);
    if (f1) o.frequency.exponentialRampToValueAtTime(f1, t0 + fT);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + end);
    o.connect(g); g.connect(this.master); o.start(t0); o.stop(t0 + stop);
  }
  lockTone() {   // rising sweep, then a held lock tone
    if (!this.on) return;
    const now = this.ctx.currentTime;
    this.tone('sine', now, 300, 1600, 0.30, 0.13, 0.005, 0.32, 0.35);
    this.tone('sine', now + 0.28, 1800, 0, 0, 0.15, 0.02, 0.18, 0.22);
  }
  killSfx() {
    if (!this.on) return;
    this.burst(0.18, 0.28, 'bandpass', 1800, 400);
    this.tone('sawtooth', this.ctx.currentTime, 160, 30, 0.45, 0.12, 0.008, 0.48, 0.52);
  }
  blip(freq, dur, type, gain, slideTo) {
    if (!this.on) return;
    this.tone(type || 'square', this.ctx.currentTime, freq, slideTo && Math.max(20, slideTo), dur,
      gain || 0.2, 0.004, dur, dur + 0.03);
  }
  burst(dur, gain, ftype, ffreq, fslide) {
    if (!this.on) return;
    const ctx = this.ctx, s = this.noise(), g = ctx.createGain(), f = ctx.createBiquadFilter();
    f.type = ftype || 'lowpass'; f.frequency.value = ffreq || 1000;
    if (fslide) f.frequency.exponentialRampToValueAtTime(Math.max(40, fslide), ctx.currentTime + dur);
    g.gain.value = gain || 0.4;
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    s.connect(f); f.connect(g); g.connect(this.master);
    s.stop(ctx.currentTime + dur);
  }
  gun() {
    const alternate = this.effects?.['cannon-alt'] && this.voices.pilot?.take % 3 === 1;
    if (!this.sample(alternate ? 'cannon-alt' : 'cannon', 'pilot', 0.24, 1, 0.025)) this.blip(880, 0.05, 'square', 0.10, 480);
  }
  enemyGun(position) {
    if (!this.sample('cannon', 'enemy', 0.085, 0.78, 0.065, position)) this.blip(440, 0.05, 'sawtooth', 0.05, 280);
  }
  missile(own = false, position) {
    if (this.sample('launch', own ? 'release' : 'incoming', own ? 0.36 : 0.14, own ? 1 : 0.82, 0.12, position)) return;
    this.burst(0.5, 0.22, 'lowpass', 1300, 220);
    this.blip(300, 0.5, 'sawtooth', 0.10, 80);
  }
  explode(big, position) {
    if (this.sample('blast', big ? 'boom' : 'pop', big ? 0.42 : 0.18, big ? 0.95 : 1.48, 0.15, position)) return;
    this.burst(big ? 0.95 : 0.45, big ? 0.55 : 0.38, 'lowpass', big ? 1600 : 1200, 60);
    this.blip(big ? 85 : 140, 0.4, 'sine', 0.14, 38);
  }
  critical() {
    if (!this.on) return;
    const now = this.ctx.currentTime;
    this.tone('triangle', now, 580, 410, 0.13, 0.16, 0.008, 0.17, 0.2);
    this.tone('triangle', now + 0.18, 410, 260, 0.22, 0.16, 0.008, 0.26, 0.3);
  }
  ground()   { this.blip(420, 0.24, 'square', 0.11, 1100); }
  incoming() { this.blip(900, 0.1, 'square', 0.13); }
  warn()     { this.blip(720, 0.12, 'square', 0.12); }
  hit()      { this.blip(1300, 0.04, 'square', 0.08, 1700); }
  command(order) {
    const target = { ENGAGE: 1420, COVER: 960, REGROUP: 470, FREE: 680, strike: 1750, resupply: 1140, jam: 320 };
    this.radio();
    this.blip(810, 0.17, 'triangle', 0.085, target[order]);
  }
  special(id, position) {
    if (!this.on || !this.master.gain.value) return;
    const cue = SPECIAL_SOUNDS[id];
    if (!cue) return;
    const { clip, rate, gain = 0.29, from, to, duration, pulses = 1 } = cue;
    if (position) { // distant specials share one quiet channel without the cockpit signal
      this.sample(clip, 'externalSpecial', gain * 0.45, rate, 0.24, position);
      return;
    }
    this.sample(clip, id, gain, rate, 0.25);
    const now = this.ctx.currentTime;
    for (let i = 0; i < pulses; i++) {
      const start = now + i * (duration + 0.025);
      this.tone('triangle', start, from, to, duration * 0.7, 0.12, 0.007, duration, duration + 0.02);
    }
  }
  specialReady(slot) { this.blip(slot === 1 ? 650 : 870, 0.16, 'sine', 0.055, slot === 1 ? 1060 : 1410); }

  // A short tactile click for controls, softer sweeps for navigation. No hover sounds.
  ui(action = 'select') {
    if (!this.on || !this.master.gain.value) return;
    this.resume();
    const now = this.ctx.currentTime;
    if (this.lastAction === action && now < this.nextAction) return;
    this.lastAction = action;
    this.nextAction = now + (action === 'deny' ? 0.24 : 0.045);
    const sweep = (from, to, length, delay = 0, gain = 0.075) =>
      this.tone('sine', now + delay, from, to, length * 0.7, gain, 0.003, length, length + 0.01);
    const click = rate => this.sample('servo', 'switch', 0.16, rate, 0.04);
    switch (action) {
      case 'open':   sweep(360, 940, 0.12); break;
      case 'back':   sweep(720, 290, 0.11); break;
      case 'tab':    sweep(1010, 770, 0.055); break;
      case 'on':     click(1.7); sweep(710, 1210, 0.07); break;
      case 'off':    click(1.2); sweep(620, 390, 0.08); break;
      case 'adjust': sweep(880, 920, 0.04, 0, 0.045); break;
      case 'jet':    click(0.85); sweep(190, 480, 0.17); break;
      case 'paint':  sweep(1200, 1850, 0.09, 0, 0.05); break;
      case 'equip':  click(1); sweep(540, 860, 0.12, 0.045); break;
      case 'buy':    click(1.35); sweep(680, 920, 0.09); sweep(1350, 1610, 0.21, 0.085); break;
      case 'deny':   sweep(250, 150, 0.09); sweep(210, 120, 0.11, 0.085); break;
      case 'reroll': for (let i = 0; i < 3; i++) sweep(440 + i * 170, 990, 0.065, i * 0.06); break;
      case 'map':    sweep(570, 1250, 0.14); sweep(1180, 840, 0.16, 0.11, 0.04); break;
      case 'launch': click(0.76); sweep(180, 840, 0.29); sweep(860, 1340, 0.15, 0.18); break;
      default:       sweep(640, 890, 0.065);
    }
  }
  flare(position) {
    if (position && this.sample('flares', 'escort', 0.12, 0.88, 0.25, position)) return;
    if (!this.sample('flares', 'flare', 0.32, 1, 0.1)) this.burst(0.3, 0.18, 'highpass', 900, 2200);
  }
  power()    { this.blip(280, 0.35, 'triangle', 0.14, 920); }
  pickup(crate) {
    if (crate) this.sample('servo', 'supply', 0.24, 0.95, 0.12);
    this.blip(crate ? 420 : 780, 0.18, 'sine', 0.09, crate ? 1100 : 1480);
  }
  ping()     { this.blip(1046, 0.09, 'sine', 0.12, 1568); }
  radio()    { this.burst(0.07, 0.07, 'bandpass', 2600, 1700); this.blip(1320, 0.05, 'square', 0.035, 1050); }
  stamp(win) { if (win) { this.blip(392, 0.22, 'triangle', 0.14, 392); this.blip(523, 0.5, 'triangle', 0.12, 523); } else { this.blip(220, 0.5, 'sawtooth', 0.10, 110); } }
  hurt(hadShield, shieldLeft) {
    if (hadShield && !shieldLeft && this.sample('shield', 'shield', 0.33, 1, 0.25)) return;
    if (!hadShield && this.sample('impact', 'hull', 0.32, 1, 0.075)) return;
    this.burst(0.25, 0.3, 'lowpass', 700, 120);
  }
  overheat() { if (!this.sample('vent', 'heat', 0.27, 1, 0.4)) this.warn(); }
  rearm() { if (!this.sample('ready', 'ready', 0.33, 1, 0.4)) this.ping(); }
  empty() { if (!this.sample('ready', 'dry', 0.16, 0.62, 0.45)) this.ui(); }
  roll() { this.sample('roll', 'roll', 0.28, 1, 0.4); }
  boost() { this.sample('burner', 'boost', 0.17, 1, 1.2); }

  // Built once and kept alive (an ambience like the engine voice) — gated by gain in setRain(), never
  // re-created, so it can't leak voices over a long session.
  _ensureRainBed() {
    if (!this.on || this.rainGain) return;
    const ctx = this.ctx;
    this.rainGain = ctx.createGain(); this.rainGain.gain.value = 0;
    const n = this.noise();
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass';  lp.frequency.value = 1400; lp.Q.value = 0.4;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1100; bp.Q.value = 0.5;
    const lfo = ctx.createOscillator(); lfo.type = 'sine'; lfo.frequency.value = 0.13;
    const lfoGain = ctx.createGain(); lfoGain.gain.value = 320;
    lfo.connect(lfoGain); lfoGain.connect(lp.frequency); lfo.start();
    n.connect(lp); lp.connect(bp); bp.connect(this.rainGain); this.rainGain.connect(this.master);
  }
  setRain(active) {
    if (!this.on || active === this._rainOn) return;
    this._rainOn = active;
    if (active) this._ensureRainBed();
    if (!this.rainGain) return;
    const t = this.ctx.currentTime;
    this.rainGain.gain.setTargetAtTime(active ? 0.06 : 0, t, 0.5);
  }
  tickAmbience() {
    if (!this.on) return;
    const flying = game.state === 'playing' && !game.paused;
    if (!flying) this.stopEngine();
    this.setRain(flying && weather.type === 'storm');
  }
  thunder(intensity) {
    if (!this.on) return;
    const ctx = this.ctx, now = ctx.currentTime;
    const k = clamp(intensity || 0, 0, 1);
    const rs = this.noise(), rg = ctx.createGain(), rf = ctx.createBiquadFilter();
    rf.type = 'lowpass'; rf.frequency.setValueAtTime(420, now);
    rf.frequency.exponentialRampToValueAtTime(90, now + 1.3);
    rg.gain.setValueAtTime(0.0001, now);
    rg.gain.linearRampToValueAtTime(0.10 + 0.22 * k, now + 0.05);
    rg.gain.exponentialRampToValueAtTime(0.0001, now + 1.4);
    rs.connect(rf); rf.connect(rg); rg.connect(this.master);
    rs.stop(now + 1.5);
    this.tone('sine', now, 70, 30, 0.9, 0.10 + 0.18 * k, 0.04, 1.0, 1.05);
    const delay = 0.12 + (1 - k) * 0.5;
    const cStart = now + delay;
    const cs = this.noise(), cg = ctx.createGain(), cf = ctx.createBiquadFilter();
    cf.type = 'bandpass'; cf.Q.value = 0.7;
    cf.frequency.setValueAtTime(1200 + 2200 * k, cStart);
    cf.frequency.exponentialRampToValueAtTime(400, cStart + 0.35);
    cg.gain.setValueAtTime(0.0001, cStart);
    cg.gain.linearRampToValueAtTime(0.06 + 0.26 * k, cStart + 0.006);
    cg.gain.exponentialRampToValueAtTime(0.0001, cStart + 0.4);
    cs.connect(cf); cf.connect(cg); cg.connect(this.master);
    cs.stop(cStart + 0.5);
  }
}
export const audio = new AudioEngine();
