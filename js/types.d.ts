/* What the game's main objects look like. Only the type checker (npm run typecheck) and editors read this file;
   the game never loads it. When you add a field to one of these objects, add it here with a short note.
   A "?" means the field appears only once something sets it. */
import type { Group, Mesh, Object3D, Quaternion, Sprite, Vector3 } from 'three';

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
  type Jet = (typeof import('./roster.js').JETS)[number];
  type JetStats = ReturnType<typeof import('./roster.js').jetStats>;
  type EnemyType = 'fighter' | 'bomber' | 'drone' | 'ground' | 'boss';
  interface SpecialSlot { id: string | null; cd: number; max: number }

  interface Player {
    jet: Jet;
    stats: JetStats;
    group: Group;
    vel: Vector3;
    speed: number;
    throttle: number;
    pitchRate: number; yawRate: number; rollRate: number;
    highG: boolean;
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
    gunHeat?: number;            // 0..1; the gun locks at 1 and re-arms below 0.35
    gunLocked?: boolean;
    noCannon: boolean;
    firingT?: number;            // > 0 just after firing; stealth patrols notice it
    muzzleT?: number;

    lockTarget: Enemy | null;    // candidate being acquired
    lockedTarget: Enemy | null;  // fully locked
    lockProgress: number;
    lockFlash?: number;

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

    // screen feedback
    damageFlash: number; shake: number;
    hurtDir: Vector3 | null; hurtT: number;
    incoming: boolean; gpws: boolean;
    _gpwsT: number; _missT: number; _lockT: number; _trailT: number; _wakeT: number;
    _look: any; _lbPrev: boolean; _gunSol?: any;
    // barrel roll
    _brQuat0?: Quaternion; _brEnding?: boolean; _brSettle?: boolean;
  }

  interface Enemy {
    type: EnemyType;
    group: Group;
    alive: boolean;
    state: string;
    hp: number; maxHp: number;
    playerDmg?: number;          // damage the pilot dealt personally, for assist credit
    vel: Vector3;
    speed: number; turnRate: number;
    logicQuat: Quaternion;       // heading without bank; group.quaternion adds the bank
    bank: number; baseScale: number;
    marker: Sprite | null;
    callsign: string | null;
    shapeKey: string | null;     // fighter airframe, a key of SHAPES
    gkind: 'sam' | 'aaa' | 'radar' | 'truck' | null;
    archetype: string;
    aggressive: boolean; aimingPlayer: boolean; isInCloud: boolean;
    orbitSign: number;

    fireCd: number; missileCd: number; flareCd: number;
    bulletAmmo?: number; missileAmmo?: number; flareAmmo?: number;
    flares?: number;             // evasive flares, separate from flareAmmo
    gunRun: number; gunRunCd: number;
    jinkCd: number;              // until the next juke off a lock
    _jinkT?: number;             // seconds left of a hard sideways break
    _evadeLast?: number; _evadeBreakT?: number;
    pincerPartner: Enemy | null;
    sprintTimer?: number; desprintUsed?: boolean;

    hitFlash: number; trailT: number;
    lastHitT?: number;           // when the pilot last hit it
    _lastPlayerWp?: 'gun' | 'missile';
    stun?: number; stunSparkT?: number;
    burnT?: number; burnDps?: number; burnTickT?: number;

    elite?: boolean;             // an ace
    rival?: boolean;             // the named rival, who can flee and return
    noFlee?: boolean; fleeing?: boolean;
    rivalSpCd?: number; _volley?: number; _volleyT?: number; _ghostT?: number;

    // bosses: the bomber-sized 'boss', or a campaign ace with campaignBoss set
    campaignBoss?: boolean;
    finalCap?: boolean;
    phase?: number;
    phaseState?: any;
    _phaseCfg?: any[] | null;    // authored phases from the campaign level
    specialCd?: number; attack?: 'pulse' | 'barrage' | 'drones' | null;
    tele?: number; teleMax?: number;             // wind-up before a special attack
    _diving?: boolean; _chaffCd?: number; _mirrorCd?: number; _mirrorMove?: number;

    // formations
    formation?: any; formSlot?: any; formLeader?: Enemy | null;

    // campaign and mission roles
    _missionTarget?: boolean; strikeSite?: boolean; siteCore?: boolean;
    squadKey?: string; turncoat?: boolean; courier?: boolean; hostileAce?: boolean;
    aceName?: string;            // aircraft name shown for a named ace
    headhunter?: boolean; flareWall?: boolean;
    spawnPos?: Vector3; escapeDir?: Vector3;     // a bomber or courier runs from spawnPos along escapeDir
    raid?: Ally | null; raidMode?: string | null; raidExtendT?: number; raidFireCd?: number;
    raidBomber?: boolean; raidDist?: number; bombed?: boolean;
    convoy?: boolean; convoySpeed?: number; truckDir?: Vector3;
    wob?: number; droneLife?: number;
    patrol?: boolean; stealthThreat?: boolean; detectR?: number; patrolSpeed?: number; patrolAlt?: number;
    coneLOS?: number; suspicion?: number; lastSeen?: { x: number; y: number; z: number };
    investigating?: boolean; investigateT?: number;
    track?: any;                 // training range target
  }

  /** A wingman, or a CCA drone (cca) that leaves after a while (temp). */
  interface Wingman {
    group: Group;
    alive: boolean;
    name: string; jetName: string;
    shape: string;               // a key of SHAPES
    cca: boolean; temp: boolean;
    expire: number;              // seconds until a temporary wingman leaves
    rtb: number;                 // seconds until a downed wingman returns
    hp: number; maxHp: number;
    vel: Vector3; _spd: number;
    logicQuat: Quaternion; bank: number; baseScale: number;
    side: 1 | -1;                // which side of the player it holds
    target: Enemy | null; forced: Enemy | null;
    retargetCd: number; priorityCd: number;
    defend: number;
    fireCd: number; missileCd: number; flareCd: number; specialCd?: number;
    flares: number;
    sprintT: number; trailT: number; hitFlash: number;
  }

  /* ---------------- ordnance and effects ---------------- */
  interface Bullet {
    mesh: Mesh; vel: Vector3; life: number; dmg: number;
    enemy: boolean;
    ai: boolean; byCCA: boolean; // fired by a wingman / a CCA drone
    pierce: number; passed: Enemy[] | null;
    oriented: boolean;
  }
  interface Missile {
    mesh: Object3D; exhaust: Sprite | undefined;
    vel: Vector3; speed: number; maxSpeed: number;
    life: number; armed: number; dmg: number;
    enemy: boolean;
    target: Enemy | null;
    hardHome: boolean; ambush: boolean;
    resisted?: (Flare | Decoy)[];  // lures that had their one chance and failed
    decoy: Flare | null; holo?: Decoy; decoyed: boolean;
    splash?: number; splashDmg?: number;
    ai?: boolean; byCCA?: boolean; fromGround?: boolean;
    smokeT: number; trailColor: number;
  }
  interface Flare { mesh: Mesh; vel: Vector3; life: number; owner: 'player' | 'enemy'; smokeT?: number }
  interface Decoy { mesh: Group; vel: Vector3; life: number; max: number; spin: number; bobT: number }
  interface Loot { mesh: Object3D; kind: 'drop' | 'crate'; life: number; t: number; radius: number; give: { bullets: number; missiles: number; flares: number; hp: number } }

  /* ---------------- missions and campaign ---------------- */
  interface Ally {
    kind: 'truck' | 'transport' | 'outpost' | 'ship';
    group: Group; marker: Sprite;
    alive: boolean; friendly: true; air: boolean; static: boolean;
    hp: number; maxHp: number;
    label: string;
    route: { x: number; z: number }[] | null; leg: number; speed: number;
    delivered: boolean;
    hitFlash: number; smokeT: number; lastHitT: number;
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
    setup(wave: number, rng: () => number): { target: number; timer: number; params: Record<string, any> };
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
    waves: number;
    spawn: Record<string, any>;
    objectives: any[];
    starUnique: { type: string; n?: number };
    stars?: { type: string; n?: number }[];      // replaces the default stars
    noSupport?: boolean;
    squadron?: string[]; turncoat?: string;
    isBoss?: boolean;
    boss?: { shape: string; callsignKey: string; introKey: string; phases: any[] };
  }
}
