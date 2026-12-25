/* SKYSTRIKE — upgrades.js: the technology tree and the armory: what each item needs, costs and does. */
import { clamp } from './core.js';
import { buffFlight, permWingmen, spawnWingman } from './wingmen.js';

/* TECH TREE lattice: `req` = id or array (ANY owned unlocks — OR-gate); `reqAll` = ids that must ALL be owned
   (AND-gate); `x`/`y` = grid layout; `ok(p)` optionally gates to airframes; `repeat` = the points-sink.
   CORE is owned free every run. */
export const MAX_WINGMEN = 6;
/* Adds a wingman in the airframe the player picked, then repairs and up-armours the flight. */
function reinforceFlight(shape, extra) {
  if (permWingmen() < MAX_WINGMEN) spawnWingman(false, shape);
  buffFlight(extra);
}
/** @param {Player} p */
function boostWeapons(p, factor) {
  p.gunDmgMul *= factor;
  p.missileDmgMul *= factor;
}
/** @param {Player} p */
export function refillAmmo(p) {
  p.bullets = p.maxBullets;
  p.missiles = p.maxMissiles;
  p.flares = p.maxFlares;
}

export const FAM_C = { core:'#ffb938', wpn:'#ffb347', gun:'#ff9a3c', msl:'#ff7a4d', mun:'#ff5024', def:'#5dffa0', arm:'#46ff8c', prop:'#5ad1ff', ew:'#ff61cf', cmd:'#ffe14d', sc:'#ffd24d', tac:'#b76bff', wing:'#8ad0ff', sup:'#ffab61', strike:'#ff4444' };
export const TECH_TREE = [
  { id:'core', x:3, y:0, req:null, fam:'core', cost:0, sym:'\u2756', name:'CORE SYSTEMS', desc:'Boot the upgrade bus. (Owned from the start of every run.)', apply:()=>{} },
  { id:'wpn', x:1, y:1, req:'core', fam:'wpn', cost:160, sym:'\u2724', name:'WEAPONS BUS', desc:'+12% cannon AND +12% missile damage. Opens the Gunnery, Munitions and Missile branches.', apply:p=>{ boostWeapons(p, 1.12); } },
  { id:'def', x:5, y:1, req:'core', fam:'def', cost:110, sym:'\u25C8', name:'AIRFRAME BUS', desc:'+25 max HP and +12 max shield, topped up now. Opens Armour, Propulsion and EW.', apply:p=>{ p.maxHp += 25; p.hp = p.maxHp; p.maxShield += 12; p.shield = p.maxShield; } },
  { id:'cmd', x:9, y:1, req:'core', fam:'cmd', tab:'armory', cost:110, sym:'\u2605', name:'COMMAND BUS', desc:'+12% score from everything. Opens Command/Economy, Tactics and Flight.', apply:p=>{ p.scoreMul *= 1.12; } },

  // GUNNERY
  { id:'g1', x:0, y:2, req:'wpn', fam:'gun', cost:150, sym:'\u25C9', name:'HEAVY ROUNDS',     desc:'+25% cannon damage.',                                              ok:p=>!p.noCannon, apply:p=>{ p.gunDmgMul *= 1.25; } },
  { id:'g2', x:0, y:3, req:'g1',  fam:'gun', cost:280, sym:'\u25A4', name:'RAPID FEED',        desc:'+18% cannon rate of fire.',                                        ok:p=>!p.noCannon, apply:p=>{ p.fireRateMul *= 0.85; } },
  { id:'g3', x:0, y:4, req:['g2','u2'], fam:'gun', cost:450, sym:'\u2261', name:'AP PENETRATORS', desc:'Rounds punch THROUGH one extra target, and fly faster. (Reached via Gunnery OR Munitions.)', ok:p=>!p.noCannon, apply:p=>{ p.pierce += 1; p.bulletSpeedMul *= 1.2; } },
  { id:'g4', x:0, y:5, req:'g3',  fam:'gun', cost:640, sym:'\u25CE', name:'CRITICAL OPTICS',   desc:'+20% chance to land a critical hit for ×1.8 damage.',              ok:p=>!p.noCannon, apply:p=>{ p.critChance = Math.min(0.6, p.critChance + 0.2); p.critMul = Math.max(p.critMul, 1.8); } },
  { id:'g5', x:0, y:6, req:'g4',  fam:'gun', cost:980, sym:'\u2726', name:'GAUSS DRIVER',      desc:'CAPSTONE \u2014 +45% cannon damage, +1 pierce, hypervelocity rounds, and critical hits now DETONATE on impact.', ok:p=>!p.noCannon, apply:p=>{ p.gunDmgMul *= 1.45; p.pierce += 1; p.bulletSpeedMul *= 1.2; p.critChance = Math.min(0.6, p.critChance + 0.05); p.critChain = true; } },
  { id:'sv', x:1, y:6, req:['g3','u3'], fam:'gun', cost:560, sym:'\u267b', name:'BRASS SCAVENGER', desc:'BRIDGE \u2014 every kill recovers 40 cannon rounds from the wreckage, and +10% cannon damage. (Gunnery OR Munitions.)', ok:p=>!p.noCannon, apply:p=>{ p.gunScavenge += 40; p.gunDmgMul *= 1.1; } },
  { id:'g6', x:0, y:7, req:'g5', fam:'gun', cost:1180, sym:'♨', name:'INCENDIARY ROUNDS', desc:'Cannon hits set targets ABLAZE — they keep burning for heavy damage over time.', ok:p=>!p.noCannon, apply:p=>{ p.burnDps += 30; p.burnTime = Math.max(p.burnTime, 3.2); } },
  { id:'ic', x:0, y:8, req:'g6', fam:'gun', cost:1320, sym:'❋', name:'INFERNO CASCADE', desc:'CAPSTONE — a foe that BURNS TO DEATH bursts, splashing its fire onto everything nearby. +16 burn damage. The blaze never stops spreading.', ok:p=>!p.noCannon, apply:p=>{ p.burnSpread = true; p.burnDps += 16; } },

  // MUNITIONS
  { id:'u1', x:1, y:2, req:'wpn', fam:'mun', cost:170, sym:'\u229B', name:'SMART FUZING',      desc:'Every kill cooks off in a small blast, damaging nearby foes.',     apply:p=>{ p.chainRadius = Math.max(p.chainRadius, 150); p.chainDmg += 24; } },
  { id:'u2', x:1, y:3, req:'u1',  fam:'mun', cost:300, sym:'\u25C8', name:'OVERPRESSURE',      desc:'+15% cannon AND +15% missile damage.',                             apply:p=>{ boostWeapons(p, 1.15); } },
  { id:'u3', x:1, y:4, req:'u2',  fam:'mun', cost:470, sym:'\u2042', name:'CLUSTER CHARGES',   desc:'Kill blasts are much larger and hit harder.',                      apply:p=>{ p.chainRadius += 100; p.chainDmg += 22; } },
  { id:'u4', x:1, y:5, req:'u3',  fam:'mun', cost:820, sym:'\u2747', name:'CHAIN REACTION',    desc:'CAPSTONE \u2014 kill blasts DETONATE TWICE, reach further, and all your damage rises +20%. Cascading carnage.', apply:p=>{ p.chainProp = true; p.chainRadius += 70; p.chainDmg += 18; boostWeapons(p, 1.2); } },
  { id:'u5', x:1, y:7, req:'u4', fam:'mun', cost:980, sym:'⚡', name:'EMP SUBMUNITIONS', desc:'Every kill bursts an EMP that STUNS nearby foes — cutting their guns, missiles and turns for ~2s.', apply:p=>{ p.empKill = Math.max(p.empKill, 540); } },

  // MISSILES
  { id:'m1', x:2, y:2, req:'wpn', fam:'msl', cost:150, sym:'\u27B9', name:'HE WARHEADS',       desc:'+28% missile damage.',                                             apply:p=>{ p.missileDmgMul *= 1.28; } },
  { id:'m2', x:2, y:3, req:'m1',  fam:'msl', cost:280, sym:'\u25D0', name:'AESA RADAR',        desc:'Missiles lock on 30% faster.',                                     apply:p=>{ p.lockSpeedMul *= 0.7; } },
  { id:'m3', x:2, y:4, req:['m2','u2'], fam:'msl', cost:450, sym:'\u273A', name:'THERMOBARIC', desc:'Missiles burst into a damaging blast on impact. (Reached via Missiles OR Munitions.)', apply:p=>{ p.splashRadius = Math.max(p.splashRadius, 340); p.splashDmg += 24; } },
  { id:'m4', x:2, y:5, req:'m3',  fam:'msl', cost:620, sym:'\u293A', name:'AUTOLOADER',        desc:'40% chance a kill refunds a missile to the rack.',                 apply:p=>{ p.mslRefund += 0.4; } },
  { id:'m5', x:2, y:6, req:'m4',  fam:'msl', cost:860, sym:'\u2630', name:'SWARM RACK',        desc:'Each launch looses an extra free missile (specials too), and +6 to the rack.',         apply:p=>{ p.mslSwarm += 1; p.maxMissiles += 6; p.missiles = p.maxMissiles; } },
  { id:'m6', x:2, y:7, req:'m5',  fam:'msl', cost:1150, sym:'\u2723', name:'HYDRA SYSTEM',     desc:'CAPSTONE \u2014 +30% missile damage, +1 more missile per launch, every bird hard-homes, and far bigger blasts.', apply:p=>{ p.missileDmgMul *= 1.3; p.mslSwarm += 1; p.mslHard = true; p.splashRadius = Math.max(p.splashRadius, 340) + 120; p.splashDmg += 22; } },

  // CONVERGENCE SPINE — hybrid nodes that fuse branches
  { id:'dl', x:3, y:3, req:['m1','p1'], fam:'tac', cost:260, sym:'⌖', name:'DATALINK ARRAY',
    desc:'BRIDGE — sensor fusion across the airframe: missiles lock 20% faster AND +6% top speed. (Missiles OR Propulsion.)',
    apply:p=>{ p.lockSpeedMul *= 0.8; p.speedMul *= 1.06; } },
  { id:'cm', x:3, y:4, req:'dl', fam:'tac', cost:420, sym:'♫', name:'RHYTHM OF WAR',
    desc:'Combat flow state — every point of COMBO adds +2% damage, up to +30%. Keep the hits coming.',
    apply:p=>{ p.comboDmg = Math.max(p.comboDmg, 0.02); } },
  { id:'oc', x:3, y:5, reqAll:['u2','a2'], fam:'mun', cost:520, sym:'⧉', name:'OVERLOAD COUPLING',
    desc:'FUSION — requires OVERPRESSURE + AEGIS PLATING. Wires the shield into the warload: +18 max shield, and a shield-break pulse hits harder.',
    apply:p=>{ p.maxShield += 18; p.shield = Math.min(p.maxShield, p.shield + 18); p.reactive = Math.max(p.reactive, 50); } },
  { id:'sk', x:3, y:6, req:['a3','e3'], fam:'arm', cost:540, sym:'⚭', name:'SIPHON FIELD',
    desc:'BRIDGE — harvest the static of a dying machine: every kill restores 6 shield. (Armour OR EW.)',
    apply:p=>{ p.shieldOnKill += 6; } },
  { id:'omega', x:3, y:8, reqAll:['m6','a6'], fam:'core', cost:2000, sym:'Ω', name:'OMEGA PROTOCOL',
    desc:'ULTRA-CAPSTONE — requires HYDRA SYSTEM + JUGGERNAUT. The airframe transcends: +15% ALL damage, +8% damage reduction, +1 missile per launch, and every kill bends time for a moment.',
    apply:p=>{ boostWeapons(p, 1.15); p.dmgReduce = clamp(p.dmgReduce + 0.08, 0, 0.75); p.mslSwarm += 1; p.slowOnKill = Math.max(p.slowOnKill, 0.7); } },

  // ARMOUR
  { id:'a1', x:4, y:2, req:'def', fam:'arm', cost:150, sym:'\u25A3', name:'REINFORCED HULL',   desc:'+35 max HP and fully repair the airframe.',                        apply:p=>{ p.maxHp += 35; p.hp = p.maxHp; } },
  { id:'a2', x:4, y:3, req:'a1',  fam:'arm', cost:280, sym:'\u25D2', name:'AEGIS PLATING',     desc:'+22 max shield, +40% shield regen, recharged now.',                apply:p=>{ p.maxShield += 22; p.shield = p.maxShield; p.shieldRegenMul *= 1.4; } },
  { id:'a3', x:4, y:4, req:['a2','p2'], fam:'arm', cost:450, sym:'\u271A', name:'GUARDIAN SYSTEM', desc:'Take 18% less damage from all sources. (Reached via Armour OR Propulsion.)', apply:p=>{ p.dmgReduce = clamp(p.dmgReduce + 0.18, 0, 0.6); } },
  { id:'a4', x:4, y:5, req:'a3',  fam:'arm', cost:620, sym:'\u271B', name:'NANITE REPAIR',     desc:'Repair 7 HP every time you destroy something.',                    apply:p=>{ p.lifesteal += 7; } },
  { id:'a5', x:4, y:6, req:'a4',  fam:'arm', cost:860, sym:'\u29BF', name:'REACTIVE ARMOUR',   desc:'When your shield breaks it DETONATES \u2014 concussing foes and blinding incoming missiles.', apply:p=>{ p.reactive = Math.max(p.reactive, 70); } },
  { id:'a6', x:4, y:7, req:'a5',  fam:'arm', cost:1150, sym:'\u2756', name:'JUGGERNAUT',       desc:'CAPSTONE \u2014 +50 max HP, another 12% damage reduction, and overhealing now banks as bonus OVERSHIELD.', apply:p=>{ p.maxHp += 50; p.hp = p.maxHp; p.dmgReduce = clamp(p.dmgReduce + 0.12, 0, 0.7); p.vampShield = Math.max(p.vampShield, 0.5); p.overshieldCap += 60; } },

  // PROPULSION
  { id:'p1', x:5, y:2, req:'def', fam:'prop', cost:170, sym:'\u2191', name:'THRUST VECTORING', desc:'+12% turn rate \u2014 tighter, faster turns.',                     apply:p=>{ p.turnMul *= 1.12; } },
  { id:'p2', x:5, y:3, req:'p1',  fam:'prop', cost:300, sym:'\u25C7', name:'ADAPTIVE INTAKES', desc:'+14% top speed.',                                                  apply:p=>{ p.speedMul *= 1.14; } },
  { id:'p3', x:5, y:4, req:'p2',  fam:'prop', cost:480, sym:'\u2742', name:'ENERGY MANEUVER',  desc:'+12% turn rate and +8% top speed.',                                apply:p=>{ p.turnMul *= 1.12; p.speedMul *= 1.08; } },
  { id:'tk', x:5, y:5, req:['p3','e3'], fam:'tac', cost:600, sym:'\u29D6', name:'KILL CLOCK',
    desc:'BRIDGE \u2014 reflex injection on confirmed kill: the world slows for a beat every time you down something. (Propulsion OR EW.)',
    apply:p=>{ p.slowOnKill = Math.max(p.slowOnKill, 0.6); } },
  { id:'p4', x:5, y:6, req:'p3',  fam:'prop', cost:820, sym:'\u27A4', name:'SUPERCRUISE',      desc:'CAPSTONE \u2014 +18% speed, +12% turn, and a constant 6% damage reduction from sheer energy.', apply:p=>{ p.speedMul *= 1.18; p.turnMul *= 1.12; p.dmgReduce = clamp(p.dmgReduce + 0.06, 0, 0.7); } },
  { id:'p5', x:5, y:7, req:'p4', fam:'prop', cost:1080, sym:'⇈', name:'SCRAMJET CORE', desc:'+14% top speed, +10% turn rate, and a further 6% damage reduction from sheer energy.', apply:p=>{ p.speedMul *= 1.14; p.turnMul *= 1.10; p.dmgReduce = clamp(p.dmgReduce + 0.06, 0, 0.72); } },

  // ELECTRONIC WARFARE
  { id:'e1', x:6, y:2, req:'def', fam:'ew', cost:140, sym:'\u2734', name:'DECOY POD',          desc:'+4 max flares (refilled) and they burn longer.',                   apply:p=>{ p.maxFlares += 4; p.flares = p.maxFlares; p.flarePro = 1; } },
  { id:'e2', x:6, y:3, req:'e1',  fam:'ew', cost:270, sym:'\u25CC', name:'RCS COATING',        desc:'Incoming missiles lose your lock far more often.',                 apply:p=>{ p.mslEvade = clamp(p.mslEvade + 0.22, 0, 0.9); } },
  { id:'e3', x:6, y:4, req:['e2','p2'], fam:'ew', cost:430, sym:'\u21BB', name:'OVERCLOCK',    desc:'Special ability recharges 25% faster. (Reached via EW OR Propulsion.)',            apply:p=>{ p.special.max *= 0.75; } },
  { id:'fk', x:7, y:3, req:'e1', fam:'ew', cost:380, sym:'\u2749', name:'FLAK BLOOM',
    desc:'Flares are re-cored with HE \u2014 each one DETONATES as a flak burst when it burns out, shredding anything nearby. +2 max flares.',
    apply:p=>{ p.flakFlares = Math.max(p.flakFlares, 45); p.maxFlares += 2; p.flares = p.maxFlares; } },
  { id:'fz', x:7, y:5, req:['t2','e3'], fam:'tac', cost:600, sym:'✶', name:'KILL FRENZY',
    desc:'BRIDGE — every kill stokes a FRENZY: a stacking, decaying surge of fire-rate and damage. Stay on the trigger. (Tactics OR EW.)',
    apply:p=>{ p.frenzyOnKill = 1.25; p.frenzyMax = 6; } },
  { id:'e4', x:6, y:5, req:'e3',  fam:'ew', cost:620, sym:'\u2737', name:'POINT-DEFENSE LASER', desc:'An auto-laser swats incoming missiles that stray too close.',     apply:p=>{ p.pointDefense = Math.max(p.pointDefense, 0.5); } },
  { id:'e5', x:6, y:6, req:'e4',  fam:'ew', cost:840, sym:'\u29BF', name:'TRACTOR FIELD',      desc:'Supply pickups are drawn toward you from range.',                  apply:p=>{ p.lootMagnet += 420; } },
  { id:'e6', x:6, y:7, req:'e5',  fam:'ew', cost:1120, sym:'\u2742', name:'GHOST PROTOCOL',    desc:'CAPSTONE \u2014 missiles rarely hold lock, special recharges another 20% faster, and the point-defense laser fires far more aggressively.', apply:p=>{ p.mslEvade = clamp(p.mslEvade + 0.3, 0, 0.95); p.special.max *= 0.8; p.pointDefense += 0.45; } },

  // TACTICAL (3rd draftable trunk)
  { id:'tbus', x:9, y:1, req:'core', fam:'sup', cost:140, sym:'⌘', name:'TACTICAL BUS',
    desc:'+10% turn rate and +8% score. Opens the Recon, Sustain and Warlord branches.',
    apply:p=>{ p.turnMul *= 1.10; p.scoreMul *= 1.08; } },

  // RECON
  { id:'rc1', x:8, y:2, req:'tbus', fam:'sc', cost:160, sym:'◎', name:'SENSOR FUSION',
    desc:'Missiles lock 22% faster and +8% crit chance.', apply:p=>{ p.lockSpeedMul *= 0.78; p.critChance = Math.min(0.6, p.critChance + 0.08); } },
  { id:'rc2', x:8, y:3, req:'rc1', fam:'sc', cost:300, sym:'⌖', name:'TARGET MARKING',
    desc:'+18% damage to any target still at full health — punish the first pass.', apply:p=>{ p.alphaMul = Math.max(p.alphaMul, 1.18); } },
  { id:'rc3', x:8, y:4, req:['rc2','e3'], fam:'sc', cost:470, sym:'✷', name:'PREDICTIVE TRACKING',
    desc:'+12% crit chance and crits deal at least ×2.0. (Reached via Recon OR EW.)', apply:p=>{ p.critChance = Math.min(0.6, p.critChance + 0.12); p.critMul = Math.max(p.critMul, 2.0); } },
  { id:'rc4', x:8, y:5, req:'rc3', fam:'sc', cost:880, sym:'❂', name:'DEADEYE PROTOCOL',
    desc:'CAPSTONE — +15% crit chance, +15% cannon damage, and critical hits now DETONATE on impact.', apply:p=>{ p.critChance = Math.min(0.6, p.critChance + 0.15); p.gunDmgMul *= 1.15; p.critChain = true; } },

  // SUSTAIN
  { id:'ss1', x:9, y:2, req:'tbus', fam:'def', cost:150, sym:'✚', name:'COMBAT MEDIC',
    desc:'Repair 5 HP every time you destroy something.', apply:p=>{ p.lifesteal += 5; } },
  { id:'ss2', x:9, y:3, req:'ss1', fam:'def', cost:290, sym:'⦿', name:'SIPHON CELLS',
    desc:'Every kill restores 5 shield.', apply:p=>{ p.shieldOnKill += 5; } },
  { id:'ss3', x:9, y:4, req:['ss2','a3'], fam:'def', cost:470, sym:'✛', name:'REGEN MATRIX',
    desc:'+18 max shield and +40% shield regen, recharged now. (Reached via Sustain OR Armour.)', apply:p=>{ p.maxShield += 18; p.shield = p.maxShield; p.shieldRegenMul *= 1.4; } },
  { id:'ss4', x:9, y:5, req:'ss3', fam:'def', cost:900, sym:'❖', name:'PHOENIX CORE',
    desc:'CAPSTONE — +40 max HP, +8 repair per kill, and overhealing now banks as bonus OVERSHIELD.', apply:p=>{ p.maxHp += 40; p.hp = p.maxHp; p.lifesteal += 8; p.vampShield = Math.max(p.vampShield, 0.5); p.overshieldCap += 40; } },

  // WARLORD
  { id:'wl1', x:10, y:2, req:'tbus', fam:'tac', cost:170, sym:'♫', name:'BATTLE RHYTHM',
    desc:'Every point of COMBO adds +2% damage, up to +30%.', apply:p=>{ p.comboDmg = Math.max(p.comboDmg, 0.02); } },
  { id:'wl2', x:10, y:3, req:'wl1', fam:'tac', cost:300, sym:'↯', name:'ADRENAL SURGE',
    desc:'The lower your HP, the harder you hit — up to +30% damage near death.', apply:p=>{ p.berserk = Math.max(p.berserk, 0.3); } },
  { id:'wl3', x:10, y:4, req:['wl2','p3'], fam:'tac', cost:480, sym:'⧖', name:'KILL MOMENTUM',
    desc:'Each kill stokes a stacking FRENZY of fire-rate, and the world slows for a beat. (Reached via Warlord OR Propulsion.)', apply:p=>{ p.frenzyOnKill = Math.max(p.frenzyOnKill || 0, 1.2); p.frenzyMax = Math.max(p.frenzyMax || 0, 5); p.slowOnKill = Math.max(p.slowOnKill, 0.5); } },
  { id:'wl4', x:10, y:5, req:'wl3', fam:'tac', cost:900, sym:'✪', name:'CONQUEROR',
    desc:'CAPSTONE — +25% score, +10% all weapon damage, and instantly destroy any non-boss dropped below 12% health.', apply:p=>{ p.scoreMul *= 1.25; boostWeapons(p, 1.10); p.execThresh = Math.max(p.execThresh, 0.12); } },

  // WAR ROOM
  { id:'warroom', x:9, y:6, req:['ss4','wl4'], fam:'core', cost:1300, sym:'✧', name:'WAR ROOM',
    desc:'FUSION — total battlefield command: +12% all weapon damage and special ability recharges 20% faster. (Sustain OR Warlord capstone.)', apply:p=>{ boostWeapons(p, 1.12); p.special.max *= 0.8; } },

  // ECONOMY / ACE
  { id:'s1', x:8, y:2, req:'cmd', fam:'sc', tab:'armory', cost:150, sym:'\u2605', name:'ACE BONUS',          desc:'+25% score from everything.',                                      apply:p=>{ p.scoreMul *= 1.25; } },
  { id:'s2', x:8, y:3, req:'s1',  fam:'sc', tab:'armory', cost:300, sym:'\u25C9', name:'FIELD ANALYTICS',    desc:'+15% research points (RP) earned.',                                apply:p=>{ p.rpMul *= 1.15; } },
  { id:'s3', x:8, y:4, req:'s2',  fam:'sc', tab:'armory', cost:470, sym:'\u00A4', name:'BOUNTY CONTRACTS',   desc:'Every kill you land pays a flat +6 RP bounty, and restock all ammo now.', apply:p=>{ p.rpPerKill += 6; refillAmmo(p); } },
  { id:'s4', x:8, y:5, req:'s3',  fam:'sc', tab:'armory', cost:640, sym:'\u2630', name:'WAR CHEST',          desc:'+25% score, and fully restock guns, missiles & flares.',           apply:p=>{ p.scoreMul *= 1.25; refillAmmo(p); } },
  { id:'s5', x:8, y:6, req:'s4',  fam:'sc', tab:'armory', cost:980, sym:'\u2742', name:'ACE PEDIGREE',       desc:'CAPSTONE \u2014 +35% score, +20% RP, and another +6 RP bounty per kill.', apply:p=>{ p.scoreMul *= 1.35; p.rpMul *= 1.2; p.rpPerKill += 6; } },

  // TACTICS
  { id:'t1', x:9, y:2, req:'cmd', fam:'tac', tab:'armory', cost:180, sym:'\u2316', name:'MARKSMAN',          desc:'+20% damage to any target still at full health \u2014 reward the alpha strike.', apply:p=>{ p.alphaMul = Math.max(p.alphaMul, 1.2); } },
  { id:'t2', x:9, y:3, req:'t1',  fam:'tac', tab:'armory', cost:320, sym:'\u21AF', name:'ADRENALINE',        desc:'The lower your HP, the harder you hit \u2014 up to +35% damage near death.', apply:p=>{ p.berserk = Math.max(p.berserk, 0.35); } },
  { id:'t3', x:9, y:4, req:'t2',  fam:'tac', tab:'armory', cost:500, sym:'\u25BC', name:'EXECUTIONER',       desc:'Instantly destroy any non-boss dropped below 12% health.',         apply:p=>{ p.execThresh = Math.max(p.execThresh, 0.12); } },
  { id:'xb', x:9, y:6, req:'t3', fam:'tac', tab:'armory', cost:650, sym:'\u2604', name:'HEADSMAN',
    desc:'Executions detonate the victim \u2014 each EXECUTE throws a concussive blast into everything nearby.',
    apply:p=>{ p.execBlast = Math.max(p.execBlast, 60); } },
  { id:'intel', x:8, y:7, req:['s2','t1'], fam:'sc', tab:'armory', cost:420, sym:'\u2709', name:'SPOILS OF WAR',
    desc:'BRIDGE \u2014 battlefield intelligence harvest: +4 RP bounty per kill and kills repair 3 HP. (Economy OR Tactics.)',
    apply:p=>{ p.rpPerKill += 4; p.lifesteal += 3; } },
  { id:'t4', x:9, y:5, req:'t3',  fam:'tac', tab:'armory', cost:880, sym:'\u272A', name:'APEX PREDATOR',     desc:'CAPSTONE \u2014 +25% score, execute threshold rises to 18%, and once per run you SURVIVE a lethal blow at 40% HP.', apply:p=>{ p.scoreMul *= 1.25; p.cheatDeath = true; p.execThresh = Math.max(p.execThresh, 0.18); } },

  // FLIGHT / ESCORTS
  { id:'w1', x:10, y:2, req:'cmd', fam:'wing', tab:'armory', cost:300, sym:'\u25B2', name:'WING COMMANDER',  desc:'Deploy a 2nd AI escort, then repair & up-armour the flight.', ok:()=>permWingmen() < 2, apply:(p, shape)=>reinforceFlight(shape, 60) },
  { id:'w2', x:10, y:3, req:'w1',  fam:'wing', tab:'armory', cost:520, sym:'\u25B2', name:'SQUADRON',        desc:'Deploy a 3rd AI escort and heavily up-armour the flight.', ok:()=>permWingmen() < 3, apply:(p, shape)=>reinforceFlight(shape, 80) },
  { id:'w3', x:10, y:4, req:'w2',  fam:'wing', tab:'armory', cost:820, sym:'\u2742', name:'FLEET COMMANDER', desc:'CAPSTONE \u2014 +25% score, escorts hit 60% harder, flight fully repaired.', apply:p=>{ p.scoreMul *= 1.25; p.wingDmgMul *= 1.6; buffFlight(40); } },
  { id:'reserve', x:10, y:5, req:'w3', fam:'wing', tab:'armory', cost:400, costStep:240, repeat:true, sym:'\u22EF', name:'RESERVE SQUADRON',
    desc:'REPEATABLE \u2014 scramble another escort (up to ' + MAX_WINGMEN + ' in the air) and up-armour the whole flight. Cost rises each time. A bottomless place to pour spare RP.',
    apply:(p, shape)=>reinforceFlight(shape, 55) },
  { id:'gd', x:11, y:4, req:'w3', fam:'wing', tab:'armory', cost:760, sym:'⛨', name:'GUARDIAN ESCORTS', desc:'Your escorts run their OWN point-defense laser — swatting enemy missiles that stray near the flight.', apply:p=>{ p.escortPD = true; } },

  // ARMORY items (grid in the Armory tab)
  { id:'fa1', x:0, y:0, tab:'armory', req:null, fam:'sup', cost:300, sym:'⚙', name:'WEAPONS LOCKER',
    desc:'Armory vaults unsealed — +600 max cannon rounds and +20 max missiles, fully restocked now.',
    apply:p=>{ p.maxBullets += 600; p.bullets = p.maxBullets; p.maxMissiles += 20; p.missiles = p.maxMissiles; } },
  { id:'fa2', x:0, y:0, tab:'armory', req:null, fam:'sup', cost:400, sym:'⎈', name:'COMMAND AUTHORITY',
    desc:'Theater authorization clears maximum-yield ordnance — +15% all weapon damage, escorts hit 25% harder.',
    apply:p=>{ boostWeapons(p, 1.15); p.wingDmgMul *= 1.25; } },
  { id:'fa3', x:0, y:0, tab:'armory', req:null, fam:'sup', cost:450, sym:'⚡', name:'TARGETING COMPUTER',
    desc:'Combat AI pre-computes firing solutions — +25% crit chance, critical hits deal at least ×2.2 damage.',
    apply:p=>{ p.critChance = Math.min(0.6, p.critChance + 0.25); p.critMul = Math.max(p.critMul, 2.2); } },
  { id:'fa4', x:0, y:0, tab:'armory', req:null, fam:'sup', cost:500, sym:'☒', name:'BLACK MARKET STOCKPILE',
    desc:'Off-the-books logistics — +6 max flares, +10 max missiles, +400 max cannon rounds, everything restocked now.',
    apply:p=>{ p.maxFlares += 6; p.maxMissiles += 10; p.maxBullets += 400; refillAmmo(p); } },

  // STRIKE (ground-war only)
  { id:'agm1', x:12, y:2, req:'core', fam:'strike', tab:'armory', ground:true, cost:260, sym:'▼', name:'AGM RAILS',
    desc:'Air-to-ground missile rails — +75% missile damage against ground targets.',
    apply:p=>{ p.agmMul = 1.75; } },
  { id:'rkt1', x:12, y:3, req:'agm1', fam:'strike', tab:'armory', ground:true, cost:300, sym:'▼', name:'ROCKET PODS',
    desc:'Cannon fire fragments against soft ground targets — +100% gun damage vs ground.',
    apply:p=>{ p.rktMul = 2; } },
  { id:'bel1', x:12, y:4, req:'rkt1', fam:'strike', tab:'armory', ground:true, cost:280, sym:'▼', name:'BELLY ARMOR',
    desc:'Hardened underside — −35% damage from ground-launched missiles.',
    apply:p=>{ p.bellyArmor = 0.65; } },
];
export const TECH_BY_ID = Object.fromEntries(TECH_TREE.map(node => [node.id, node]));
export const TECH_TAB_NODES = TECH_TREE.filter(n => !n.tab || n.tab === 'tech');   // the rest belong to the armory
