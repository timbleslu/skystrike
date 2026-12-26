/* What the game's main objects look like. Only the type checker (npm run typecheck) and editors read this file;
   the game never loads it. When you add a field to one of these objects, add it here with a short note.
   A "?" means the field appears only once something sets it. */
import type { Object3D, Quaternion, Vector3 } from 'three';

declare module 'three' {
  interface Object3D {   // traverse() hands out plain Object3D; these exist on its meshes and sprites
    isMesh?: boolean;
    isSprite?: boolean;
    geometry?: any;
    material?: any;
  }
}

declare global {
  /* ---------------- page ---------------- */
  /** What g(id) returns: any element, with the fields of form controls and canvases. */
  interface PageElement extends HTMLElement {
    type: string;
    value: any;
    valueAsNumber: number;
    checked: boolean;
    disabled: boolean;
    placeholder: string;
    options: HTMLOptionsCollection;
    width: number;
    height: number;
    getContext(kind: '2d', options?: CanvasRenderingContext2DSettings): CanvasRenderingContext2D;
    _built?: boolean;   // settings panel filled in once
  }
  interface ParentNode {
    querySelector(selectors: string): PageElement | null;
    querySelectorAll(selectors: string): NodeListOf<PageElement>;
  }
  interface EventTarget { closest?(selectors: string): PageElement | null; value?: any }   // what a click or input event hit
  interface Window {
    webkitAudioContext: typeof AudioContext;
  }

  /* ---------------- aircraft ---------------- */
  /** Where a thing of the fight is and which way it points: all that the rules know of its body. Its model is up to view.js. */
  type Place = Pick<Object3D, 'position' | 'quaternion'>;
  type Jet = (typeof import('./roster.js').JETS)[number];
  type JetStats = ReturnType<typeof import('./roster.js').jetStats>;
  interface SpecialSlot { id: string | null; cd: number; max: number }   // id: the jet whose ability it is
  /** One jet's special ability and passive (specials.js). */
  interface JetSpecial {
    cooldown: number;              // seconds until it is ready again
    sound: SpecialSound;
    use(): void;                   // the player's version
    wing(w: Wingman): number;      // a wingman's version; returns how many missiles it fires on top
    passive(p: Player): void;      // what the jet is better and worse at all the time
  }
  /** A sample from assets/audio plus a cockpit signal of its own, `pulses` sweeps from one pitch to another, that also works before the sample loads. */
  interface SpecialSound { clip: string; rate: number; gain?: number; from: number; to: number; duration: number; pulses?: number }

  interface Player {
    jet: Jet;
    stats: JetStats;
    group: Place & { visible: boolean };
    vel: Vector3;
    speed: number;
    throttle: number;
    pitchRate: number; yawRate: number; rollRate: number;
    highG: boolean;
    pulling?: boolean;           // turning so hard that vapour forms at the wingtips
    afterburning?: boolean;

    hp: number; maxHp: number;
    shield: number; maxShield: number;
    shieldT: number;             // seconds until the shield starts to refill
    hpMul?: number;              // jet passive, folded into maxHp once
    invuln: number;
    cheatDeath: boolean;         // survive one lethal blow
    _cheatUsed: boolean;

    bullets: number; maxBullets: number;
    missiles: number; maxMissiles: number;
    flares: number; maxFlares: number;
    gunCd: number; missileCd: number; flareCd: number;
    gunHeat: number;             // 0..1; the gun locks at 1 and re-arms below 0.35
    gunLocked: boolean;
    noCannon: boolean;
    firingT?: number;            // > 0 just after firing; stealth patrols notice it

    lockTarget: Enemy | null;    // candidate being acquired
    lockedTarget: Enemy | null;  // fully locked
    lockProgress: number;
    acquiring: boolean;          // the seeker sees lockTarget right now

    special: SpecialSlot;
    special2: SpecialSlot;
    // seconds left on each timed effect
    overdrive: number; empBurst: number; stealthField: number; jammer: number; slow: number; vectorSurge: number;

    score: number; scoreMul: number;
    combo: number; comboTimer: number; comboDmg: number;
    killStreak: number;
    streak?: { count: number; mult: number; t: number; tierUp: boolean };
    tp: number;                  // research points
    rpMul: number; rpPerKill: number;
    tech: string[]; techRepeat: Record<string, number>;
    upgrades: string[];

    // upgrades and passives; see upgrades.js for what sets them
    gunDmgMul: number; fireRateMul: number; bulletSpeedMul: number; pierce: number;
    critChance: number; critMul: number; critChain: boolean;
    alphaMul: number; berserk: number; execThresh: number; execBlast: number;
    burnDps: number; burnTime: number; burnSpread: boolean;
    missileDmgMul: number; mslSwarm: number; mslHard: boolean; mslRefund: number; lockSpeedMul: number;
    splashRadius: number; splashDmg: number;
    chainRadius: number; chainDmg: number; chainProp: boolean;
    rktMul?: number; agmMul?: number; bellyArmor?: number;
    lifesteal: number; vampShield: number; shieldOnKill: number; overshieldCap: number; shieldRegenMul: number;
    reactive: number; dmgReduce: number; pointDefense: number; escortPD: boolean; mslEvade: number;
    flarePro: number; flakFlares: number; lootMagnet: number; gunScavenge: number;
    empKill: number; slowOnKill: number; speedMul: number; turnMul: number;
    frenzy: number; frenzyMax: number; frenzyOnKill: number;
    stealth: boolean;            // missiles cannot see the player right now

    wingOrder?: string;
    wingTarget?: Enemy | null;
    wingDmgMul: number;          // the flight's damage

    // set for a weekly challenge
    _weeklyMods?: string[];
    _weeklyEffects?: Record<string, any>;
    _weeklyAces?: boolean;
    _weeklyWavePlan?: any[];

    // warnings
    incoming: boolean; gpws: boolean;
    _gunSol?: any;
    /** A barrel roll in progress: the attitude it began with, and which way it turns. */
    barrelRoll: { from: Quaternion; side: 1 | -1 } | null;
  }

  /** The name of an enemy: a key of KINDS in enemies/index.js. */
  type KindId = import('./enemies/index.js').KindId;
  /** A number, or a [low, high] pair to draw one from. */
  type Draw = number | [number, number];

  /** How a jet dogfights; dogfightNumbers in enemies/fighter.js has the usual numbers. */
  interface Dogfight {
    range: number; near: number; wary: number;
    cruise: number; gunRunSpeed: number;
    gunRange: number; rounds: number; fireEvery: Draw; gunRunFireEvery: Draw;
    missileRange: [number, number]; missileEvery: Draw; missileCap: number;
    salvo(e: Enemy): number;     // missiles per launch
  }

  /** Everything that is the same for all enemies of one kind. Its file in enemies/ returns it. */
  interface EnemyKind {
    id: KindId;
    // looks: a model of its own, or jet airframes to pick from
    model?: 'boss' | 'bomber' | 'drone' | 'sam' | 'aaa' | 'radar' | 'truck';
    shapes?(): string[];         // keys of SHAPES
    hero?: boolean;              // flies the detailed jet model
    paint: { body?: number; emissive: number; intensity: number; glow?: number; flame?: number };
    size?: number;               // drawn this many times larger than its model
    marker?: number;             // colour of its light in the sky; none without it
    markerScale?: number;
    trail?: { color: number; opacity: number; every: number }; // one puff every so many seconds, never inside a cloud
    trails?(e: Enemy): boolean;  // is it leaving its trail now? always, if left out
    thrust?(e: Enemy): number;   // strength of its engine flames, 0..1
    pop: number;                 // how much it swells for a moment when hit
    draw?(e: Enemy, model: Object3D, dt: number): void;        // what else moves on its model in each picture; decides nothing

    // starting numbers
    hp(wave: number): number;
    speed: Draw; turnRate: Draw; // units and radians per second
    fireCd: Draw; missileCd: Draw; gunRunCd: Draw;             // seconds until the first shot, missile and gun run
    bulletAmmo: number; missileAmmo: number; flareAmmo: number;
    flares: Draw;                // flares it can spend on dodging, separate from flareAmmo
    roundDmg: number;
    dogfight?: Dogfight;

    // being hit
    gunRadius: number; missileRadius: number;
    missileKills?: boolean;      // one missile is enough
    boss?: boolean;              // has phases and a health bar; one-hit effects spare it
    elite?: boolean;             // flares early and sprints when nearly down
    ground?: boolean;
    major?: boolean;             // boss music, never hidden by draw distance
    bigBlast?: boolean;

    // reward and progress
    points: number; rp: number;
    loot: number;                // chance of a drop, 1 = always
    counts: 'kills' | 'ground' | 'boss';                       // the run counter a kill adds to
    holdsWave: boolean | 'strike';                             // must it die before the wave is clear? 'strike' = only on strike waves
    wingWeight: number;          // wingmen take the lowest distance² × this
    wingPriority?: boolean;      // wingmen send extra missiles

    // HUD
    color: string;               // a colour role of HUD (theme.js), or 'r,g,b'
    blip: number;                // size on the radar
    bracket?: 'diamond' | 'arcs';
    hudSize?: number;
    label?(e: Enemy): string | null;
    quietLabel?: boolean;        // small text
    raiding?(e: Enemy): boolean; // attacking a friendly unit right now
    cone?: number;               // half angle of the search cone the HUD draws

    // behaviour
    spawn?(opts?: any): Enemy | void;                          // arrives in its own way: place, heading, announcement
    setup?(e: Enemy, opts: any): void;                         // finishes a new one; must work at any place and without opts
    update(e: Enemy, dt: number): unknown;
    steer?(e: Enemy, dt: number, desired: Vector3, toP: Vector3, dist: number, locked: boolean): void;   // bends the dogfight's heading
    damaged?(e: Enemy): void;    // after a hit it survived
    killed?(e: Enemy): void;     // what a kill does beyond score and loot
    scoreKill?(e: Enemy): void;  // replaces the usual reward
  }
  /** What a kind's file returns. It may leave out what USUAL in enemies/index.js covers. */
  type KindSpec = Omit<EnemyKind, 'id' | UsualField> & Partial<Pick<EnemyKind, UsualField>>;
  type UsualField = 'paint' | 'speed' | 'turnRate' | 'fireCd' | 'missileCd' | 'gunRunCd' | 'bulletAmmo' | 'missileAmmo' | 'flareAmmo' | 'flares'
    | 'roundDmg' | 'missileRadius' | 'counts' | 'holdsWave' | 'wingWeight' | 'blip' | 'pop';

  interface Enemy {
    kind: EnemyKind;
    group: Place;
    alive: boolean;
    state: string;
    hp: number; maxHp: number;
    playerDmg?: number;          // damage the pilot dealt personally, for assist credit
    vel: Vector3;
    speed: number; turnRate: number;
    logicQuat: Quaternion;       // heading without bank; group.quaternion adds the bank
    bank: number;
    callsign: string | null;
    shapeKey: string | null;     // fighter airframe, a key of SHAPES
    archetype: string;
    aggressive: boolean; aimingPlayer: boolean; isInCloud: boolean;
    orbitSign: number;

    fireCd: number; missileCd: number; flareCd: number;
    bulletAmmo: number; missileAmmo: number; flareAmmo: number;
    flares: number;              // evasive flares, separate from flareAmmo
    gunRun: number; gunRunCd: number;
    jinkCd: number;              // until the next juke off a lock
    _jinkT?: number;             // seconds left of a hard sideways break
    _evadeLast?: number; _evadeBreakT?: number;
    pincerPartner: Enemy | null;
    sprintTimer?: number; desprintUsed?: boolean;

    lastHitT?: number;           // when the pilot last hit it
    _lastPlayerWp?: 'gun' | 'missile';
    stun?: number;
    burnT?: number; burnDps?: number; burnTickT?: number;

    fleeing?: boolean;           // the rival, breaking off to return in a later run
    rivalSpCd?: number; _volley?: number; _volleyT?: number; _ghostT?: number;

    // bosses
    phase?: number;
    phaseState?: any;
    _phaseCfg?: any[] | null;    // authored phases from the campaign level
    specialCd?: number; attack?: 'pulse' | 'barrage' | 'drones' | null;
    tele?: number; teleMax?: number;             // wind-up before a special attack
    _diving?: boolean; _legT?: number; _awayT?: number; _chaffCd?: number; _mirrorCd?: number; _mirrorMove?: number;

    // formations
    formation?: any;

    // campaign and mission roles
    _missionTarget?: boolean; strikeSite?: boolean;
    aceName?: string;            // aircraft name shown for a named ace
    headhunter?: boolean; flareWall?: boolean;
    spawnPos?: Vector3; escapeDir?: Vector3;     // a bomber or courier runs from spawnPos along escapeDir, a training drone flies along it
    raid?: Ally | null; raidMode?: string | null; raidExtendT?: number; raidFireCd?: number;
    raidDist?: number; bombed?: boolean;
    heading?: number;            // where a truck drives: Math.atan2(x, z)
    wob?: number; droneLife?: number;
    stealthThreat?: boolean; detectR?: number; patrolSpeed?: number; patrolAlt?: number;
    coneLOS?: number; suspicion?: number; lastSeen?: { x: number; y: number; z: number };
    investigating?: boolean; investigateT?: number;
    path?: { base: Vector3; lane: number; right: Vector3; forward: Vector3 };   // training range target
  }

  /** A wingman, or a CCA drone (cca) that leaves after a while (temp). */
  interface Wingman {
    group: Place;
    alive: boolean;
    name: string; jetName: string;
    shape: string;               // a key of SHAPES
    cca: boolean;                // a drone that leaves after a while, not a wingman
    expire: number;              // seconds until a drone leaves
    rtb: number;                 // seconds until a downed wingman returns
    hp: number; maxHp: number;
    vel: Vector3; _spd: number;
    logicQuat: Quaternion; bank: number;
    side: 1 | -1;                // which side of the player it holds
    target: Enemy | null; forced: Enemy | null;
    retargetCd: number; priorityCd: number;
    defend: number;
    fireCd: number; missileCd: number; flareCd: number; specialCd?: number;
    flares: number;
    sprintT: number;
  }

  /* ---------------- ordnance and effects ---------------- */
  interface Bullet {
    mesh: Place; vel: Vector3; life: number; dmg: number;
    enemy: boolean;
    ai: boolean; byCCA: boolean; // fired by a wingman / a CCA drone
    pierce: number; passed: Enemy[] | null;
    oriented: boolean;
  }
  interface Missile {
    mesh: Place;
    vel: Vector3; speed: number; maxSpeed: number;
    life: number; armed: number; dmg: number;
    enemy: boolean;
    target: Enemy | null;
    hardHome: boolean; ambush: boolean;
    resisted?: (Flare | Decoy)[];  // lures that had their one chance and failed
    decoy: Flare | null; holo?: Decoy; decoyed: boolean;
    splash?: number; splashDmg?: number;
    ai?: boolean; byCCA?: boolean; fromGround?: boolean;
  }
  interface Flare { mesh: Place; vel: Vector3; life: number; owner: 'player' | 'enemy' }
  interface Decoy { mesh: Place; vel: Vector3; life: number; spin: number; bobT: number }
  interface Loot { mesh: Place; kind: 'drop' | 'crate'; life: number; t: number; radius: number; give: { bullets: number; missiles: number; flares: number; hp: number } }

  /* ---------------- missions and campaign ---------------- */
  interface Ally {
    kind: 'truck' | 'transport' | 'outpost' | 'ship';
    group: Place;
    alive: boolean; friendly: true; air: boolean; static: boolean;
    hp: number; maxHp: number;
    label: string;
    route: { x: number; z: number }[] | null; leg: number; speed: number;
    delivered: boolean;
    lastHitT: number;
    _halfLoss?: boolean;
  }
  interface Mission {
    type: string;
    status: 'active' | 'won' | 'failed';
    target: number; progress: number; timer: number;
    params: Record<string, any>;
    failReason?: string;
    _hold?: number; _wpHit?: number;
  }
  /** How one mission type starts, counts and ends (MISSIONS in missions.js). */
  interface MissionRules {
    setup(wave: number): { target: number; timer: number; params: Record<string, any> };
    onKill?(e: Enemy, m: Mission): void;
    onTick?(dt: number, m: Mission): void;
    winFail?(m: Mission): Mission['status'];
  }
  /** Something a mission phase asks main.js or missions.js to spawn. */
  interface SpawnRequest {
    kind: 'props' | 'strikeSite' | 'fighters' | 'aces' | 'hostileAce' | 'bombers' | 'drones' | 'squadron' | 'courier' | 'boss';
    verb?: string;
    n?: number;
    raid?: boolean;
    size?: string;
  }
  /** What the player keeps from run to run (meta.js). The lists are by id: of a jet, a perk, an achievement, an operation ... */
  interface Meta {
    v: number;                   // META_VERSION it was saved with
    sp: number;                  // Strategic Points to spend
    jets: Record<string, boolean>; perks: Record<string, number>; ach: Record<string, boolean>;
    skins: Record<string, any>;
    sel?: Record<string, string>;                    // the skin each jet wears
    patches: Record<string, any>; veterancy: Record<string, any>;
    campaign: Record<string, any>; stars: Record<string, any>; weekly: Record<string, any>;
    callsign: string; emblem: string;
    slot2: boolean;              // a second special may be fitted
    bossRushUnlocked: boolean;
    bossRushTime: number;        // best time in seconds, 0 = none yet. bossRushBest in an old save was for five other bosses
  }
  /** The run's counters for one level alone (levelRunDelta), and what stars are measured against. */
  type LevelResult = Partial<typeof import('./state.js').run> & { expectedKills?: number };
  /** One attempt at a campaign level. */
  interface Sortie {
    snapshot: { rp: number; score: number } | null;   // what a failed attempt goes back to
    base: Record<string, number>;                     // the run's counters at launch
    checkpoint: { phase: number; counters: Record<string, number>; elapsed: number; noSupport: boolean; squadronNext: number; clean: boolean } | null;
    elapsed: number;             // seconds flown
    startPhase: number;          // objective a checkpoint resumes at
    noSupport: boolean;          // no AWACS or supply crates
    squadronNext: number;        // next named pilot of an enemy squadron
    conditions: { type: string; n?: number }[];       // its three stars
  }
  /** One act of the campaign. */
  interface Operation {
    id: string;
    biome: string;
    nameKey: string; theaterKey: string; loreKey: string;
    levels: Level[];
  }
  /** One campaign level in opmap.js; docs/level-authoring.md explains the fields. */
  interface Level {
    id: string;
    type: string;
    alt?: boolean;
    coords: { x: number; y: number };
    nameKey: string; loreKey: string; objectivesKey: string; enemyIntelKey: string; missionBlurbKey?: string;
    weather: 'clear' | 'fog' | 'storm'; tod: 0 | 1 | 2;   // sky on arrival; tod is day, dusk or night
    objectives: any[];
    starUnique: { type: string; n?: number };
    stars?: { type: string; n?: number }[];      // replaces the default stars
    noSupport?: boolean;
    squadron?: string[]; turncoat?: string;
    isBoss?: boolean;
    boss?: { shape: string; hp: number; callsignKey: string; introKey: string; phases: any[] };
  }
}
