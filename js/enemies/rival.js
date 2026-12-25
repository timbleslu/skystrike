/* SKYSTRIKE — enemies/rival.js: the nemesis that returns from run to run, stronger each time. */
import { store } from '../storage.js';
import { lerp } from '../core.js';
import { varyInt } from '../random.js';
import { aceShapePool, jetNameForShape } from '../roster.js';
import { game, player, run, wingmen } from '../state.js';
import { fwdQ, t1, t2, t3 } from '../vec.js';
import { t, tf } from '../i18n.js';
import { audio } from '../audio.js';
import { terrainH } from '../engine.js';
import { animEngines } from '../models.js';
import { spawnMissile } from '../combat.js';
import { showBanner } from '../ui-hud.js';
import { aceKind, aceLabel, acePoint } from './aces.js';
import { clearLocks, enemyFlares, flyFighter, leaveTrail, livery, nearestMissileSq, removeEnemy, tickHitFlash, updateMarker } from './common.js';
import { dogfight, temper } from './fighter.js';
import { createEnemy } from './index.js';

/* ---------------- what it remembers between runs ---------------- */

const RIVAL_NAMES = ['VULTURE', 'HAVOC', 'WIDOWMAKER', 'CERBERUS', 'MANTIS', 'JACKAL', 'BARON', 'WRAITH', 'KESTREL', 'OMEN'];
const RIVAL_KEY = 'skystrike_rival';
export let rival = null;

export function rivalDue(wave, lastRivalWave, enabled) {
  return !!enabled && wave >= 5 && wave % 4 !== 0 && (wave - (lastRivalWave || 0)) >= 3;
}
export function rivalHpFor(wave, level) { return Math.round((170 + wave * 9) * Math.pow(1.3, level - 1)); }
export function rivalPayout(level) { return 150 + 100 * level; }
export function pickTrait(profile, owned) {
  const p = profile || {};
  const missiles = p.missiles || 0, gunKills = p.gunKills || 0;
  const cand = [];
  if (missiles >= gunKills && missiles > 0) cand.push('FLARE_WALL');
  if (gunKills > missiles) cand.push('SCISSORS');
  if ((p.wingmen || 0) >= 2) cand.push('HEADHUNTER');
  cand.push('VETERAN');
  for (let i = 0; i < cand.length; i++) if (owned.indexOf(cand[i]) === -1) return cand[i];
  return null;
}
export function validRival(r) {
  return !!(r && typeof r.name === 'string' && typeof r.shape === 'string' &&
    typeof r.jetName === 'string' && typeof r.level === 'number' && r.level >= 1 && r.level <= 5 &&
    Array.isArray(r.traits) && Array.isArray(r.board) && r.profile && typeof r.profile === 'object');
}
function genRival(board) {
  const pool = aceShapePool();
  const shape = pool[varyInt(0, pool.length - 1)];
  return {
    name: RIVAL_NAMES[varyInt(0, RIVAL_NAMES.length - 1)],
    shape: shape, jetName: jetNameForShape(shape),
    level: 1, traits: [], profile: { missiles: 0, gunKills: 0, flares: 0, wingmen: 0 },
    encounters: 0, board: board || []
  };
}
// Not loadHealed: an invalid blob regenerates a random nemesis but keeps the kill board.
export function loadRival() {
  try {
    const r = JSON.parse(store.get(RIVAL_KEY) || 'null');
    rival = validRival(r) ? r : genRival(r && Array.isArray(r.board) ? r.board : []);
  } catch (e) { rival = genRival([]); }
}
function saveRival() { store.set(RIVAL_KEY, JSON.stringify(rival)); }
function rivalEscaped(profile) {
  rival.level = Math.min(5, rival.level + 1);
  rival.encounters++;
  rival.profile = profile;
  if (rival.traits.length < 3) { const trait = pickTrait(profile, rival.traits); if (trait) rival.traits.push(trait); }
  saveRival();
}
function rivalDefeated(atWave) {
  rival.board.push({ name: rival.name, jetName: rival.jetName, level: rival.level, wave: atWave });
  if (rival.board.length > 10) rival.board.shift();
  const pay = rivalPayout(rival.level);
  rival = genRival(rival.board);
  saveRival();
  return pay;
}
export function rivalSpecialFor(shape) {
  if (shape === 'J20' || shape === 'J35') return 'VOLLEY';
  if (shape === 'F47') return 'FLARESTORM';
  if (shape === 'J50' || shape === 'SU57' || shape === 'SU75') return 'GHOST';
  return 'OVERDRIVE';
}

/* ---------------- in the air ---------------- */

const BODY_GLOW = 1, SPECIAL_GLOW = 2.2;
/** @returns {KindSpec} */
export function rivalKind() {
  return {
    ...aceKind(), ...livery(0xff5a2a, 0x551100, BODY_GLOW, 0xff5a2a, 0xff7a3a),
    major: true, shapes: () => [rival.shape],
    hp: wave => rivalHpFor(wave, rival.level), turnRate: 1.55, gunRunCd: [1.2, 2.5], bulletAmmo: 120, missileAmmo: 3, flareAmmo: 2,
    color: 'rival', label: e => '☠ ' + aceLabel(e) + ' · ' + t('hud.lv') + rival.level,
    setup(e) {
      temper(e);
      e.callsign = rival.name; e.aceName = rival.jetName;
      e.rivalSpCd = 6;
      const has = trait => rival.traits.includes(trait);
      if (has('FLARE_WALL')) { e.flareAmmo = 4; e.flareWall = true; }
      if (has('SCISSORS')) e.turnRate *= 1.25;
      if (has('HEADHUNTER')) e.headhunter = true;
      if (has('VETERAN')) { e.hp = e.maxHp = Math.round(e.maxHp * 1.2); e.turnRate *= 1.1; }
    },
    spawn() {
      const e = createEnemy('rival', acePoint());
      showBanner(tf('banner.rivalOnStation', { name: rival.name, lvl: rival.level }));
      return e;
    },
    update(e, dt) {
      if (!e.fleeing && e.hp / e.maxHp < 0.2) { e.fleeing = true; showBanner(tf('banner.rivalBreaksOff', { name: e.callsign })); }
      if (e._ghostT > 0) e._ghostT -= dt;
      e.marker.visible = !(e._ghostT > 0);
      if (e.fleeing) return flee(e, dt);
      e.rivalSpCd -= dt;
      if (e.rivalSpCd <= 0) { e.rivalSpCd = 12; useSpecial(e); }
      if (e._volley > 0) {
        e._volleyT -= dt;
        if (e._volleyT <= 0 && e.missileAmmo > 0) {
          const dir = t1.copy(player.group.position).sub(e.group.position).normalize();
          spawnMissile(t2.copy(e.group.position), dir, null, true, 1);
          e._volley--; e._volleyT = 0.3; audio.missile(false, e.group.position);
        }
      }
      dogfight(e, dt);
    },
    killed() {
      const pay = rivalDefeated(game.wave);
      player.tp += pay;
      showBanner(tf('banner.rivalDown', { rp: pay }));
    },
  };
}
/** @param {Enemy} e */
function useSpecial(e) {
  const kind = rivalSpecialFor(e.shapeKey), body = e.group.userData.body;
  if (body) { body.emissiveIntensity = SPECIAL_GLOW; setTimeout(() => { body.emissiveIntensity = BODY_GLOW; }, 500); }
  if (kind === 'OVERDRIVE') { e.sprintTimer = 4; audio.special('F-22', e.group.position); }
  else if (kind === 'VOLLEY') { e._volley = 3; e._volleyT = 0; }
  else if (kind === 'FLARESTORM') { enemyFlares(e); enemyFlares(e); enemyFlares(e); }
  else if (kind === 'GHOST') { e._ghostT = 3; clearLocks(e); audio.special('F-35', e.group.position); }
}

const FLEE_SPEED = 625;
/* Escape run: burn away from the player, flare against missiles, vanish past 5000u.
   It is all the rival does until it is gone or dead. */
/** @param {Enemy} e */
function flee(e, dt) {
  const away = t2.copy(e.group.position).sub(player.group.position);
  const dist = away.length();
  away.multiplyScalar(1 / Math.max(dist, 0.001)); away.y = Math.max(away.y, 0.05);
  if (e.group.position.y - terrainH(e.group.position.x, e.group.position.z) < 220) away.y = Math.max(away.y, 0.45);
  away.normalize();
  e.aimingPlayer = false;
  e.speed = lerp(e.speed, FLEE_SPEED, dt * 2);
  flyFighter(e, away, fwdQ(e.logicQuat, t3), 1.4, dt);
  animEngines(e.group, 1);
  leaveTrail(e, dt);
  e.flareCd -= dt;
  if (e.flareCd <= 0 && e.flareAmmo > 0 && nearestMissileSq(e) < Infinity) { enemyFlares(e); e.flareCd = 1.6; }
  updateMarker(e);
  tickHitFlash(e, dt, 0.14);
  if (dist > 5000) {
    removeEnemy(e);
    rivalEscaped({ missiles: run.pMissiles, gunKills: run.pGunKills, flares: run.pFlares, wingmen: wingmen.length });
    showBanner(tf('banner.rivalWithdraws', { name: e.callsign }));
  }
}
