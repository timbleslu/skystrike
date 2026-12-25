/* SKYSTRIKE — enemies/aces.js: pilots with a name, in real jets: aces, a sector's hostile ace, an enemy squadron, turncoats. */
import * as THREE from '../../vendor/three.module.min.js';
import { rand } from '../random.js';
import { aceShapePool, jetNameForShape } from '../roster.js';
import { enemies, player, sortie } from '../state.js';
import { fwdOf, t1 } from '../vec.js';
import { t, tf } from '../i18n.js';
import { audio } from '../audio.js';
import { missionNotes } from '../missions.js';
import { radioKey, showBanner } from '../ui-hud.js';
import { currentCampaignLevel } from '../waves.js';
import { airPoint, faceAlong, genCallsign, livery } from './common.js';
import { dogfight, fighterKind, temper } from './fighter.js';
import { createEnemy } from './index.js';

export function acePoint() { return airPoint(2800, 4400, -300, 600, 450, 4300); }
/** @param {Enemy} e */
export function aceLabel(e) { return e.callsign + (e.aceName ? ' · ' + e.aceName : ''); }

/** Every named pilot starts from the ace. @returns {KindSpec} */
export function aceKind() {
  return {
    ...fighterKind(), ...livery(0xffcf3a, 0x4a3300, 0.9, 0xffd24d),
    elite: true, hero: true, shapes: aceShapePool,
    hp: wave => 170 + wave * 9, turnRate: 1.5, gunRunCd: [1.5, 3], bulletAmmo: 75, missileAmmo: 2, flareAmmo: 1, flares: [2, 3],
    missileKills: false, points: 2500, rp: 140, loot: 1,
    color: 'reward', label: e => '★ ' + aceLabel(e), quietLabel: false,
    setup(e) { temper(e); e.aceName = jetNameForShape(e.shapeKey); e.callsign = genCallsign('ACE'); },
    spawn() { const e = createEnemy('ace', acePoint()); showBanner(t('banner.aceInbound')); return e; },
    update: dogfight,
  };
}

/* One named hostile ace per campaign sector type. */
const HOSTILE_ACES = {
  FURBALL:   { callsign: 'TALON',   hpMul: 1.10, turnRate: 1.55, speed: 1.08 },
  INTERCEPT: { callsign: 'BANSHEE', hpMul: 1.12, turnRate: 1.50, speed: 1.10 },
  STRIKE:    { callsign: 'REAPER',  hpMul: 1.15, turnRate: 1.45, speed: 1.05 },
  ESCORT:    { callsign: 'DAGGER',  hpMul: 1.10, turnRate: 1.52, speed: 1.07 },
  DEFEND:    { callsign: 'VIPER',   hpMul: 1.12, turnRate: 1.48, speed: 1.06 },
  ELITE:     { callsign: 'SPECTER', hpMul: 1.18, turnRate: 1.60, speed: 1.12 },
};
export function hostileAceFor(sectorType) { return HOSTILE_ACES[sectorType] || HOSTILE_ACES.FURBALL; }

/** @returns {KindSpec} */
export function hostileAceKind() {
  return {
    ...aceKind(), ...livery(0xd44fff, 0x330044, 1, 0xcc55ff, 0xcc44ff),
    gunRunCd: [1.2, 2.5], bulletAmmo: 90, missileAmmo: 3, flareAmmo: 2,
    setup(e) {
      const ace = hostileAceFor(currentCampaignLevel()?.type);
      temper(e);
      e.aceName = jetNameForShape(e.shapeKey); e.callsign = ace.callsign;
      e.turnRate = ace.turnRate; e.speed *= ace.speed;
      e.hp = e.maxHp = Math.round(e.maxHp * ace.hpMul);
    },
    spawn() {
      const e = createEnemy('hostileAce', acePoint());
      showBanner(tf('banner.hostileAceInbound', { name: e.callsign }));
      return e;
    },
  };
}

/* The enemy squadron of a campaign level: lvl.squadron = ['sable.rook', …], callsigns under 'callsign.', in turn. */
/** @returns {KindSpec} */
export function squadronAceKind() {
  return {
    ...aceKind(), ...livery(0x2a2d33, 0x05060a, 0.9, 0xff3a2a, 0xff5a3a),
    hp: () => 260, speed: [162, 221.4], turnRate: 1.55, gunRunCd: [1.2, 2.4], bulletAmmo: 110, missileAmmo: 3, flareAmmo: 3,
    setup(e) {
      const names = currentCampaignLevel()?.squadron || ['sable.lead'];
      temper(e);
      e.aceName = jetNameForShape(e.shapeKey);
      e.callsign = t('callsign.' + (sortie ? names[sortie.squadronNext++ % names.length] : names[0]));
    },
    spawn() {
      const e = createEnemy('squadronAce', acePoint());
      showBanner(tf('banner.hostileAceInbound', { name: e.callsign }));
      return e;
    },
    killed(e) { radioKey('sable', 'comms.gen.squadDown', { name: e.callsign }); },
  };
}

/* An ally who changes sides: appears behind the player's shoulder. lvl.turncoat names the flight. */
/** @returns {KindSpec} */
export function turncoatKind() {
  return {
    ...aceKind(), ...livery(0x6f7a6a, 0x101408, 0.6, 0xff7a3a),
    shapes: () => ['FA18'],
    hp: () => 210, turnRate: 1.45, gunRunCd: [0.6, 1.4], bulletAmmo: 120, missileAmmo: 2, flareAmmo: 2,
    setup(e) {
      temper(e);
      const flight = currentCampaignLevel()?.turncoat || 'hound';
      e.callsign = t('callsign.' + flight) + ' ' + (2 + enemies.filter(o => o.kind === e.kind).length);
    },
    spawn() {
      const p = player.group.position, fwd = fwdOf(player.group, t1);
      const side = rand(-1, 1) < 0 ? -1 : 1;
      const e = createEnemy('turncoat', new THREE.Vector3(p.x - fwd.x * 700 + fwd.z * side * 260, p.y + rand(-60, 120), p.z - fwd.z * 700 - fwd.x * side * 260));
      faceAlong(e, fwdOf(player.group, t1));
      showBanner(t('banner.betrayal')); audio.warn();
      return e;
    },
    killed() { if (!missionNotes._houndDown) { missionNotes._houndDown = true; radioKey('pike', 'comms.gen.houndDown'); } },
  };
}
