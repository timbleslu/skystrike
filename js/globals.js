/* SKYSTRIKE — constants, shared runtime state, THREE scratch/helpers. */

// Merge shipped CONTENT_PACKS into the live pools once: FORMATIONS is extended in place; packRuntime carries
// the extended weekly-modifier pool. A rejected pack contributes nothing and never bricks load.
var packRuntime = applyContentPacks(CONTENT_PACKS, FORMATIONS, WEEKLY_MODIFIERS);
if (packRuntime.rejected.length) console.warn('[content-packs] rejected:', packRuntime.rejected);
function jetStats(j) {
  return {
    maxSpeed: 150 + j.speed * 26,
    minSpeed: 58 + j.speed * 3,
    turnRate: 0.8 + j.agility * 0.17,
    accel: 0.55 + j.accel * 0.12,
    maxHp: 45 + j.armor * 16,
    gunDmg: 6 + j.firepower * 0.95,
    missiles: Math.round(16 + j.firepower * 3),
    stealth: j.stealth,
    detect: lerp(1.32, 0.55, (j.stealth - 1) / 9),
  };
}

/** @type {import('three').Scene & { fog: import('three').FogExp2, background: import('three').Color }} */
let scene;
/** @type {import('three').PerspectiveCamera} */
let camera;
/** @type {import('three').WebGLRenderer} */
let renderer;
/** @type {import('three').Clock} */
let clock;
let sun;
let skyMat, sunDisc, ambientLight, hemiLight, starsMat, rimLight, haloA, haloB;
let timeOfDay;
const TODS = [
  // intensities are physical-light scaled (useLegacyLights = false ≈ legacy × π); fog matches the horizon
  // haze so distant land dissolves into the sky; seaK dims the biome's water colour for the light level
  { key: 'DAY',  top: 0x2a5fa8, hor: 0xa4c6d8, bot: 0x6e98ae, fog: 0x98b9cb, sun: 0xfff0d6, sunI: 4.2, amb: 0.95, hemi: 0.75, rim: 1.25, stars: 0.0,  disc: 0xfff3d0, sunY: 0.55, seaK: 1.0 },
  { key: 'DUSK', top: 0x243268, hor: 0xf09a5a, bot: 0x6a4458, fog: 0x9a6a66, sun: 0xffb060, sunI: 3.6, amb: 0.7, hemi: 0.6, rim: 1.1, stars: 0.35, disc: 0xffcf88, sunY: 0.075, seaK: 0.55 },
  { key: 'NIGHT', top: 0x02040f, hor: 0x142440, bot: 0x070d1c, fog: 0x0f1a2e, sun: 0x9fb6ff, sunI: 1.7, amb: 0.55, hemi: 0.5, rim: 0.95, stars: 1.0, disc: 0xcdd8ff, sunY: 0.6, seaK: 0.15 },
];

// Live weather modifiers (engine.js applyWeather writes; lock/radar/fog read). Default = neutral.
let weather = { type: 'clear', radarMul: 1.0, lockRangeMul: 1.0, lockSpeedMul: 1.0, fogMul: 1.0 };
let weatherSeed = 1;
const FOG_BASE = 0.000058;   // neutral FogExp2 density; weather.fogMul scales from this (matches scene init)
let rangeRun = null;
let bossRushIndex = 0;       // bosses DEFEATED so far this run (0..BOSS_RUSH_TOTAL)
let W = innerWidth, H = innerHeight;
/** @type {CanvasRenderingContext2D} */
let h2d;
/** @type {CanvasRenderingContext2D} */
let radarCtx;
let radarCanvas;
/** Which full screen shows, a key of SCREENS in nav.js. @type {string} */
let state = 'hangar';
let onboarding = false;   // first-run language-select / controls-brief screens showing
// First-run tutorial. prevShots/prevMissiles baseline the run counters so the NEXT gun/missile action is detected.
let tutorial = { active: false, step: 0, done: false, prevShots: 0, prevMissiles: 0 };
// Captured before boot writes skystrike_settings (cacheEl -> selectJet -> saveSettings), so initOnboarding's
// first-run check isn't fooled by settings saved during this same boot.
const isReturningPlayer = !!(store.get('skystrike_onboarded') || store.get('skystrike_settings'));
// Seconds flown this run. Pausing stops it, so rules and in-flight timers read this and never the real clock.
let simTime = 0;
let lastDt = 0.016, empFlash = 0;
let selectedJet, previewJet = null, platform = null;
// Hangar 3D preview. `skin` is a transient UI-only skin (owned OR not), never persisted or read by gameplay
// (createPlayer uses owned-only jetPaint), so an unowned preview can't reach a launched jet.
const PREVIEW_PITCH_MAX = Math.PI / 3;
const PREVIEW_YAW0 = 2.45;               // resting yaw: nose toward the camera at a 3/4 angle (π = head-on)
const hangarPreview = {
  skin: null,
  yaw: PREVIEW_YAW0, pitch: 0,
  zoom: 1.0,           // dollies previewCamera toward origin (0.8×–2.5×)
  dragging: false,
  spinResumeAt: 0,     // performance.now() ms after which idle spin+bob resume
  clear() { this.skin = null; this.yaw = PREVIEW_YAW0; this.pitch = 0; this.zoom = 1; this.dragging = false; this.spinResumeAt = 0; },
};
let jetGLTF = {};   // loaded glTF hero-jet templates by shape id, cloned per spawn on High tier
let special2Id = null;   // equipped SLOT-2 special (ability/jet id)

/** @type {Player | null} */
let player = null;
/** @type {Enemy[]} */
let enemies = [];
/** @type {Wingman[]} */
let wingmen = [];
/** @type {Bullet[]} */
let bullets = [];
/** @type {Bullet[]} */
const BPOOL = [];
/** @type {Missile[]} */
let missiles = [];
/** @type {Flare[]} */
let flares = [];
/** @type {Decoy[]} */
let decoys = [];
/** @type {Loot[]} */
let loots = [];
let particles = [], clouds = [];
let hitMarkers = [], dmgNumbers = [];
// JS twin of the CSS prefers-reduced-motion gate (canvas juice renders its calm fallback). Live.
const _reduceMotionMQ = matchMedia('(prefers-reduced-motion: reduce)');
let _reduceMotion = _reduceMotionMQ.matches;
_reduceMotionMQ.addEventListener('change', e => { _reduceMotion = e.matches; });
function prefersReducedMotion() { return _reduceMotion; }
let killFlash = 0;
let wave = 0, betweenWaves = true, waveTimer = 2.6;
let strikeWaveActive = false;
let bossWaveNext = 0;           // wave the next Endless boss is scheduled for (0 = uninitialized)
let bossWaveActive = false;
let lastWaveWasBoss = false;    // drives the tech-screen cadence after the wave clears
let pendingSpawns = [];          // FIFO of spawn closures, drained a few per frame to avoid wave-start hitch
const SPAWN_PER_FRAME = 2;
let camMode = 0;
let paused = false;
let bestScore = 0;
let invertY, volume, musicVolume, muted, autoLock, startWingman, rivalEnabled, groundWar;
let opMode;                  // Operations chosen in the hangar (vs Endless)
let campaignMode = false;    // a bounded campaign level's combat is live
let campaignOpId = null;
let campaignLevelIdx = -1;
let campaignWavesLeft = 0;
// Replaced on launch, including checkpoint retries. Operation-wide counters stay on run.
let sortie = null;
let campaignPlayerOpId = null; // operation the live player belongs to (null = no op player built)
let campaignBossPhases = null; // authored boss phase descriptors handed to spawnBoss → e._phaseCfg
let gunLead, aimAssist, aimStrength;  // 1..5 (5 = forcing)
let controlSensitivity, mobileControl, motionAggression, haptics, buttonOpacity, buttonLayout;
let hudScale = 1.0;               // in-flight HUD only
let uiScale = 1.0;                // every menu/overlay screen
let choosingUpgrade = false;
let difficulty;
const DIFFS = [
  { key: 'ROOKIE',  dmg: 0.6, fire: 1.35, missile: 1.5, count: -1, hp: 1.3,  desc: 'Forgiving — fewer, gentler foes & a tougher hull.' },
  { key: 'VETERAN', dmg: 1.0, fire: 1.0,  missile: 1.0, count: 0,  hp: 1.0,  desc: 'The intended challenge.' },
  { key: 'ACE',     dmg: 1.5, fire: 0.72, missile: 0.7, count: 1,  hp: 0.85, desc: 'Lethal — more foes, faster guns, fragile hull.' },
];
function freshRun(mode = 'endless') { return { mode, shots: 0, hits: 0, missiles: 0, kills: 0, ground: 0, boss: 0, missions: 0, escortKills: 0, pMissiles: 0, pGunKills: 0, pFlares: 0, lastRivalWave: 0, damageTaken: 0, sectorAceSpawned: {}, cleanWaves: 0 }; }
let run = freshRun();
let noDamageWave = false;   // set at wave start, cleared in damagePlayer; a wave cleared while true bumps run.cleanWaves

const SPECIAL_CD = {   // seconds
  'F-22':15, 'SU-57':15, 'J-20':18, 'F-35':18, 'EFT':15, 'RAFALE':18, 'TEJAS':15, 'FA18':18,
  'J-36':20, 'F-47':22, 'J-50':16,
};

// Research points (RP) come ONLY from damage/kills/assists the player personally deals — never wingmen/drones.
const TP = { dmg: 0.5, fighter: 55, drone: 12, ground: 28, bomber: 150, ace: 140, boss: 380, assistFrac: 0.4 };
let wingDmgMul = 1;

const LOCK_TIME = 1.3;
const CAM_NAMES = ['CHASE', 'CLOSE', 'COCKPIT'];

let camShake = 0;
function shakeCam(amt) { camShake = Math.max(camShake, amt); }   // strongest pending shake wins; never accumulates

const keys = {};
let mouseRight = false;
const GAME_CODES = new Set(['KeyW','KeyS','KeyA','KeyD','KeyQ','KeyE','KeyG','KeyX','KeyF','KeyR','KeyB','KeyC','KeyV','KeyT','KeyY','Digit1','Digit2','Digit3','Space','ShiftLeft','ShiftRight','ControlLeft','ControlRight']);
const down = (c) => +!!keys[c];   // 1 or 0, so opposite keys subtract
let HUDFONT = "'Share Tech Mono', monospace";

// DOM follows <html data-palette/data-skin> (CSS); the canvas HUD reads the JS `HUD` triplets + HUDFONT.
const PALETTES = {
  amber:    { primary:'255,185,56',  primaryBright:'255,211,107', danger:'255,59,59',   warn:'255,122,31',  ok:'77,255,160',  reward:'255,225,77',  velvec:'90,255,180',  ink:'207,230,214', dim:'111,145,128', rival:'255,90,42',  boss:'255,80,220' },
  cyan:     { primary:'25,240,212',  primaryBright:'11,213,255',  danger:'255,57,75',   warn:'255,140,43',  ok:'70,255,140',  reward:'255,225,77',  velvec:'0,255,170',   ink:'189,238,230', dim:'91,138,134',  rival:'255,90,42',  boss:'255,80,220' },
  phosphor: { primary:'70,255,140',  primaryBright:'150,255,185', danger:'255,120,110', warn:'205,255,120', ok:'120,255,165', reward:'185,255,140', velvec:'120,255,160', ink:'130,235,160', dim:'78,150,96',   rival:'255,150,120',boss:'180,255,120' },
  ice:      { primary:'150,210,255', primaryBright:'212,236,255', danger:'255,92,92',   warn:'255,190,90',  ok:'120,232,182', reward:'255,226,122', velvec:'150,210,255', ink:'204,222,242', dim:'122,142,168', rival:'255,122,92', boss:'200,150,255' },
  red:      { primary:'255,92,72',   primaryBright:'255,152,92',  danger:'255,40,40',   warn:'255,122,40',  ok:'255,172,62',  reward:'255,202,82',  velvec:'255,150,90',  ink:'240,182,162', dim:'152,96,82',   rival:'255,70,40',  boss:'255,80,160' },
};
const SKIN_HUDFONT = {
  standard:   "'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif",
  futuristic: "'Share Tech Mono', monospace",
  analog:     "Georgia, 'Times New Roman', serif",
  manual:     "'Courier New', Courier, monospace",
  flat:       "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  blueprint:  "'Courier New', monospace",
};
let activeSkin = 'standard';
function applyPalette(id) {
  if (!PALETTES[id]) id = 'amber';
  document.documentElement.dataset.palette = id;
  const p = PALETTES[id]; for (const k in p) HUD[k] = p[k];
  store.set('skystrike_palette', id);
}
function applySkin(id) {
  if (!SKIN_HUDFONT[id]) id = 'standard';
  activeSkin = id;
  document.documentElement.dataset.skin = id;
  HUDFONT = SKIN_HUDFONT[id];
  store.set('skystrike_skin', id);
}

// AWACS calls are cooldown-gated: awacsUses = calls spent this sector; awacsLast = simTime of each key's last call.
let awacsUses = { strike: 0, resupply: 0, jam: 0 };
let awacsLast = { strike: 0, resupply: 0, jam: 0 };
function resetAwacs() { awacsUses = { strike: 0, resupply: 0, jam: 0 }; awacsLast = { strike: 0, resupply: 0, jam: 0 }; }

let isTouchEnabled = false;
let joyActive = false, joyTouchId = null, joyBaseCenter = {x:0, y:0}, touchInput = {x:0, y:0};
let mouseFlight;
let mouseInput = { x: 0, y: 0, active: false };     // normalized pointer offset from center, -1..1
let mouseFiring = false;
let touchBtns = { gun:false, msl:false, flr:false, spc:false, thr:false, brk:false };
let flightInput = { pitch: 0, roll: 0 };           // analog axes -1..1: controls.js writes, combat.js reads + adds keyboard

const BARREL_ROLL_INVULN   = 0.4;   // s of i-frames
const BARREL_ROLL_COOLDOWN = 6.0;   // s
const BARREL_ROLL_DURATION = 0.65;  // s
const BARREL_ROLL_THRESHOLD = 0.35; // s: max gap for double-tap recognition
let barrelRollCooldown   = 0;
let barrelRollAnim       = 0;
let barrelRollRequest    = false; // set by controls on double-tap; cleared by combat
let barrelRollLastKeyTap = -999; // performance.now()/1000 of last Q/E press
let stealthBlown = false;        // cover blown → GO LOUD (ADR-0006)
let stealthExtraSpawns = 0;      // go-loud reinforcements spawned this sortie
const STEALTH_CONE_HALF = 0.62;          // rad (~36°) half-angle of a patrol's scan cone
const STEALTH_SUSPICION_RISE = 0.9;      // per s while in cone-LOS
const STEALTH_SUSPICION_DECAY = 0.4;     // per s when not seen
const STEALTH_SUSPICION_THRESHOLD = 1.0;
const STEALTH_INVESTIGATE_TIMEOUT = 4.0; // s
const STEALTH_INVESTIGATE_SPEED_MUL = 1.5;
const STEALTH_SPAWN_CAP = 6;
let barrelRollLastTouchTap = -999;
let barrelRollDir = 1;   // +1 right, -1 left
let motionInput = { beta: 0, gamma: 0, ready: false, attached: false };
let motionOffset = { beta: 0, gamma: 0 };           // captured neutral attitude (recenter)

// How combat.js INTERPRETS flightInput: 'auto' = bank-hold + world-axis yaw with pitch left manual (so diagonals
// work); 'pointer' = roll → held bank angle, auto-levels on release; 'rate' = roll → roll rate.
let controlScheme, devUnlockAll, devUnlockLevels, devUnlocked;
let gfxQuality, unitSystem;   // imperial (mph + ft) or metric (kph + m)
for (const setting of SETTINGS) setting.set(setting.def);

// Visual tier controls shadows and distance culling. Hidden enemies remain live.
let gfxTier = 'high';
const GFX_CULL_FAR = 9000, GFX_CULL_JET = 6500;   // low-tier cull radii (world units), well past radar reach
function refreshGfxTier() {
  const isTouch = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0 || 'ontouchstart' in window;
  gfxTier = resolveQuality(gfxQuality, devicePixelRatio || 1, isTouch);
  return gfxTier;
}

// Shared multi-file THREE scratch — see CLAUDE.md "Scratch vectors".
const t1 = new THREE.Vector3(), t2 = new THREE.Vector3(), t3 = new THREE.Vector3(),
      t4 = new THREE.Vector3(), t5 = new THREE.Vector3(), tA = new THREE.Vector3();
const tLead = new THREE.Vector3();   // interceptPoint `out` for hot callers (consumed immediately)
const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion();
const ZERO = new THREE.Vector3(0, 0, 0), UPV = new THREE.Vector3(0, 1, 0), ZAX = new THREE.Vector3(0, 0, 1);
const m4 = new THREE.Matrix4();

function fwdOf(o, out) { return (out || new THREE.Vector3()).set(0, 0, -1).applyQuaternion(o.quaternion); }
function rightOf(o, out) { return (out || new THREE.Vector3()).set(1, 0, 0).applyQuaternion(o.quaternion); }
function upOf(o, out) { return (out || new THREE.Vector3()).set(0, 1, 0).applyQuaternion(o.quaternion); }
function fwdQ(qq, out) { return (out || new THREE.Vector3()).set(0, 0, -1).applyQuaternion(qq); }
function dirToQuat(dir, out) { m4.lookAt(ZERO, dir, UPV); return (out || new THREE.Quaternion()).setFromRotationMatrix(m4); }
