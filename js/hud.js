/* SKYSTRIKE — hud.js: canvas HUD renderer. Reads global game state, writes the 2D canvas context. No DOM. */
import { readoutsEnd } from './readouts.js';
import { clamp, DEG, lerp, nextWaypoint, resolveWeather, terrainH, TWO_PI } from './core.js';
import { enemies, game, loots, missiles, mission, player, run, weather, wingmen } from './state.js';
import { fwdOf, fwdQ, rightOf, t1, t2, t3, t4, t5, upOf } from './vec.js';
import { settings } from './prefs.js';
import { HUD, HUDFONT, prefersReducedMotion, rgba } from './theme.js';
import { feedback, hitFrom } from './feedback.js';
import { t } from './i18n.js';
import { audio } from './audio.js';
import { camera, H, h2d, radarCanvas, radarCtx, timeOfDay, W } from './engine.js';
import { allies } from './missions.js';
import { lowHull } from './combat.js';
import { projectPoint } from './ui-hud.js';
import { drawRangeSight } from './ui-range.js';

// projectPoint outs (no per-call alloc). Each call site owns one while its result is live.
const _spA = {}, _spB = {}, _spC = {}, _spRing = {}, _spEnemy = {}, _spMsl = {};
const BRACKET_CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
const EDGE_Y = 98;   // between the task and the radio
// screen-edge arrow direction toward a projected point (flipped when it's behind the camera)
function orientEdgeMarker(ctx, p, cx, cy, inset) {
  const dx = p.x - cx, dy = p.y - cy;
  const angle = p.behind ? Math.atan2(-dy, -dx) : Math.atan2(dy, dx);
  ctx.translate(cx + Math.cos(angle) * (W / 2 - (W < 600 ? 26 : inset)), cy + Math.sin(angle) * (H / 2 - EDGE_Y));
  ctx.rotate(angle);
  return angle;
}
function hudFmtDist(d) { return d >= 1000 ? (d / 1000).toFixed(1) + t('hud.km') : Math.round(d) + t('hud.m'); }
function hudOnScreen(p) { return !p.behind && p.x >= 0 && p.x <= W && p.y >= 0 && p.y <= H; }
function hpRgb(f) { return f > 0.5 ? HUD.ok : f > 0.25 ? HUD.reward : HUD.danger; }
/* Everything is drawn twice, first a little wider in the dark blue of the menus, so that it reads over white cloud and snow. */
const SHADE = 'rgba(11,27,43,0.5)';
function trace(ctx) {
  const { strokeStyle, lineWidth } = ctx;
  ctx.strokeStyle = SHADE; ctx.lineWidth = lineWidth + 2.6; ctx.stroke();
  ctx.strokeStyle = strokeStyle; ctx.lineWidth = lineWidth; ctx.stroke();
}
function box(ctx, x, y, w, h) { ctx.beginPath(); ctx.rect(x, y, w, h); trace(ctx); }
function write(ctx, text, x, y, shade = 0.8) {
  const { strokeStyle, lineWidth } = ctx;
  ctx.strokeStyle = rgba('11,27,43', shade); ctx.lineWidth = 3; ctx.lineJoin = 'round';
  ctx.strokeText(text, x, y);
  ctx.strokeStyle = strokeStyle; ctx.lineWidth = lineWidth;
  ctx.fillText(text, x, y);
}
// UI-size: scale the marker drawn next around its screen anchor (caller restores)
export function hudScaleAt(ctx, x, y, k) { ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.translate(-x, -y); }
function diamondPath(ctx, x, y, s) {
  ctx.beginPath(); ctx.moveTo(x, y - s); ctx.lineTo(x + s, y); ctx.lineTo(x, y + s); ctx.lineTo(x - s, y); ctx.closePath();
}

// Hit chevrons and floating damage numbers. drawHUD ages and draws them.
const hitMarkers = [], dmgNumbers = [];
export function clearHud() { hitMarkers.length = dmgNumbers.length = 0; }
export function spawnHitMarker() { hitMarkers.push({ t: 0.25 }); }
export function spawnDamageNumber(pos, val, crit) { dmgNumbers.push({ pos: pos.clone(), val, life: crit ? 1.1 : 0.9, crit: !!crit }); }
function drawGunPipper(ctx, sol, k) {
  const e = sol.target, ip = sol.interceptPoint;
  const pp = player.group.position;
  const sp = projectPoint(ip, _spA);
  const dist = pp.distanceTo(e.group.position);
  if (sp.behind) { player._gunSol = false; return; }

  const bsp = projectPoint(t3.copy(pp).addScaledVector(fwdOf(player.group, t2), dist), _spB);   // boresight at target range
  const edge = projectPoint(t4.copy(ip).addScaledVector(rightOf(player.group, t5), e.kind.gunRadius), _spC);
  const screenR = Math.max(8, Math.hypot(edge.x - sp.x, edge.y - sp.y));
  const sep = bsp.behind ? 1e9 : Math.hypot(sp.x - bsp.x, sp.y - bsp.y);
  const solution = sep < screenR * 1.15 && dist < 2300;

  if (!bsp.behind && sep > 5) {   // correction line from boresight to the lead point
    ctx.strokeStyle = rgba(HUD.primary, 0.22); ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(bsp.x, bsp.y); ctx.lineTo(sp.x, sp.y); trace(ctx);
  }

  const col = solution ? HUD.ok : HUD.reward;
  hudScaleAt(ctx, sp.x, sp.y, k);
  ctx.lineWidth = 2; ctx.strokeStyle = rgba(col, 0.95);
  ctx.beginPath(); ctx.arc(sp.x, sp.y, 7, 0, TWO_PI); trace(ctx);
  ctx.beginPath();
  ctx.moveTo(sp.x - 7, sp.y); ctx.lineTo(sp.x - 12, sp.y);
  ctx.moveTo(sp.x + 7, sp.y); ctx.lineTo(sp.x + 12, sp.y);
  ctx.moveTo(sp.x, sp.y - 7); ctx.lineTo(sp.x, sp.y - 12);
  ctx.moveTo(sp.x, sp.y + 7); ctx.lineTo(sp.x, sp.y + 12);
  trace(ctx);
  ctx.fillStyle = rgba(col, solution ? 0.95 : 0.55);
  ctx.beginPath(); ctx.arc(sp.x, sp.y, solution ? 3 : 2, 0, TWO_PI); ctx.fill();
  ctx.font = '12px ' + HUDFONT; ctx.textAlign = 'center'; ctx.fillStyle = rgba(col, 0.8);
  write(ctx, Math.round(dist), sp.x, sp.y + 20);
  ctx.restore();

  if (solution) {
    const s = 13 + Math.sin(performance.now() * 0.02) * 2;
    hudScaleAt(ctx, sp.x, sp.y, k);
    ctx.strokeStyle = rgba(HUD.ok, 0.9); ctx.lineWidth = 2;
    diamondPath(ctx, sp.x, sp.y, s); trace(ctx);
    ctx.fillStyle = rgba(HUD.ok, 0.95); write(ctx, t('hud.guns'), sp.x, sp.y - s - 6);
    ctx.restore();
    // "shoot now" cue ringing the central reticle
    ctx.strokeStyle = rgba(HUD.ok, 0.45 + 0.3 * Math.sin(performance.now() * 0.02)); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(W / 2, H / 2, 11 * k, 0, TWO_PI); trace(ctx);
  }
  if (solution && !player._gunSol) audio.blip(1240, 0.04, 'sine', 0.05, 1560);   // tick on acquiring a solution
  player._gunSol = solution;
  ctx.lineWidth = 2;
}

// Stealth: detection rings projected onto the ground (the no-go circles + the safe lane between them), plus
// each patrol's real scan wedge. Amber while sneaking, red once cover is blown.
function drawStealthThreats(ctx) {
  if (!enemies.length) return;
  const blown = game.stealthBlown;
  const col = blown ? '255,70,70' : '255,162,58';
  ctx.save(); ctx.lineWidth = 3;
  // safe-lane guide player→extraction (spawnStealthExtraction keeps that corridor clear of rings)
  const wp = !blown && mission.params.waypoints && mission.params.waypoints[0];
  if (wp) {
    const pp = player.group.position;
    const a0 = projectPoint(t2.set(pp.x, terrainH(pp.x, pp.z) + 30, pp.z), _spA);
    const a1 = projectPoint(t3.set(wp.x, terrainH(wp.x, wp.z) + 30, wp.z), _spB);
    if (!a0.behind && !a1.behind) {
      ctx.setLineDash([14, 12]); ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(120,230,160,0.32)';
      ctx.beginPath(); ctx.moveTo(a0.x, a0.y); ctx.lineTo(a1.x, a1.y); trace(ctx);
      ctx.setLineDash([]); ctx.lineWidth = 3;
    }
  }
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i]; if (!e.alive || !e.stealthThreat || !e.detectR) continue;
    const cxp = e.group.position.x, czp = e.group.position.z, gy = terrainH(cxp, czp) + 8;
    ctx.setLineDash([10, 8]); ctx.beginPath(); let started = false, anyFront = false;
    for (let s = 0; s <= 36; s++) {
      const a = s / 36 * TWO_PI;
      const sp = projectPoint(t2.set(cxp + Math.cos(a) * e.detectR, gy, czp + Math.sin(a) * e.detectR), _spRing);
      if (sp.behind) { started = false; continue; }
      anyFront = true;
      if (!started) { ctx.moveTo(sp.x, sp.y); started = true; } else ctx.lineTo(sp.x, sp.y);
    }
    if (anyFront) { ctx.strokeStyle = rgba(col, 0.85); ctx.lineWidth = 3; trace(ctx); }
    ctx.setLineDash([]);
    if (e.kind.cone && !blown) {
      const fwd = fwdQ(e.logicQuat, t3), fa = Math.atan2(fwd.x, fwd.z), len = e.detectR, half = e.kind.cone;
      const c = projectPoint(t2.set(cxp, gy, czp), _spA);
      const pl = projectPoint(t2.set(cxp + Math.sin(fa - half) * len, gy, czp + Math.cos(fa - half) * len), _spB);
      const pr = projectPoint(t2.set(cxp + Math.sin(fa + half) * len, gy, czp + Math.cos(fa + half) * len), _spC);
      if (!c.behind && !pl.behind && !pr.behind) {
        const hot = e.investigating ? 0.30 : (e.coneLOS ? 0.14 + 0.3 * e.coneLOS : 0.12);
        ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(pl.x, pl.y); ctx.lineTo(pr.x, pr.y); ctx.closePath();
        ctx.fillStyle = rgba(e.investigating ? '255,90,90' : col, hot.toFixed(2)); ctx.fill();
        ctx.strokeStyle = rgba(col, 0.45); ctx.lineWidth = 1.5; trace(ctx);
      }
    }
  }
  ctx.restore();
}

// red proximity vignette as you near a ring (pulses hard once cover is blown)
function drawStealthWarning(ctx, prox) {
  const intensity = game.stealthBlown ? 0.6 : prox;
  if (intensity <= 0.02) return;
  const pulse = 0.6 + 0.4 * Math.sin(performance.now() * 0.012);
  const a = clamp(intensity, 0, 1) * 0.45 * pulse;
  const grad = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.32, W / 2, H / 2, Math.max(W, H) * 0.62);
  grad.addColorStop(0, 'rgba(255,40,40,0)'); grad.addColorStop(1, rgba('255,40,40', a.toFixed(3)));
  ctx.save(); ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H); ctx.restore();
}

export function drawHUD(hudView) {
  const ctx = h2d, cx = W / 2, cy = H / 2, k = hudView.k;
  const reduce = prefersReducedMotion();   // gates the non-essential juice (kill flash, hit ring, lock-snap overshoot, HP pulse)
  ctx.clearRect(0, 0, W, H);
  ctx.lineWidth = 2; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';

  if (settings.hudDetail === 'full') drawHorizon(ctx, cx, cy, k);

  ctx.strokeStyle = rgba(HUD.primary, 0.9);   // central reticle
  ctx.beginPath(); ctx.arc(cx, cy, 4 * k, 0, TWO_PI);
  ctx.moveTo(cx - 15 * k, cy); ctx.lineTo(cx - 7 * k, cy); ctx.moveTo(cx + 7 * k, cy); ctx.lineTo(cx + 15 * k, cy); ctx.moveTo(cx, cy - 15 * k); ctx.lineTo(cx, cy - 7 * k);
  trace(ctx);

  const vd = t1.copy(player.vel);
  if (vd.lengthSq() > 1) {
    vd.normalize();
    const fp = projectPoint(t2.copy(player.group.position).addScaledVector(vd, 1600), _spA);
    if (!fp.behind) {   // velocity-vector marker
      ctx.strokeStyle = rgba(HUD.velvec, 0.9);
      ctx.beginPath(); ctx.arc(fp.x, fp.y, 6 * k, 0, TWO_PI);
      ctx.moveTo(fp.x - 6 * k, fp.y); ctx.lineTo(fp.x - 15 * k, fp.y); ctx.moveTo(fp.x + 6 * k, fp.y); ctx.lineTo(fp.x + 15 * k, fp.y); ctx.moveTo(fp.x, fp.y - 6 * k); ctx.lineTo(fp.x, fp.y - 13 * k);
      trace(ctx);
    }
  }

  if (mission && mission.status === 'active') {
    const wp = missionWaypoint(mission);
    if (wp) drawMissionWaypoint(ctx, cx, cy, k, reduce, wp);
    if (mission.type === 'stealth') { drawStealthThreats(ctx); drawStealthWarning(ctx, Math.max(mission.params._prox || 0, mission.params._coneLOS || 0)); }
  }
  for (let i = 0; i < allies.length; i++) if (allies[i].alive) drawAlly(ctx, allies[i], cx, cy, k);

  if (hudView.gun) drawGunPipper(ctx, hudView.gun, k);
  else player._gunSol = false;

  const lt = player.lockTarget;
  if (lt && lt.alive) drawLockReticle(ctx, lt, player.lockProgress, player.lockedTarget === lt && player.lockProgress >= 1, k, reduce);

  drawThreatReticle(ctx, cx, cy, k, reduce);
  drawMissileWarning(ctx, cx, cy, k, reduce);

  let near = null, nd = Infinity;
  for (let i = 0; i < enemies.length; i++) { const e = enemies[i]; if (!e.alive) continue; const d = player.group.position.distanceToSquared(e.group.position); if (d < nd) { nd = d; near = e; } }
  for (let i = 0; i < enemies.length; i++) if (enemies[i].alive) drawEnemy(ctx, enemies[i], cx, cy, enemies[i] === near, k);
  for (let i = 0; i < wingmen.length; i++) if (wingmen[i].alive) drawWingman(ctx, wingmen[i], cx, cy, k);

  for (let i = 0; i < loots.length; i++) {   // supply-crate markers
    const l = loots[i]; if (l.kind !== 'crate') continue;
    const sp = projectPoint(l.mesh.position, _spA);
    if (!hudOnScreen(sp)) continue;
    const s = (9 + Math.sin(performance.now() * 0.006) * 2) * k;
    ctx.strokeStyle = rgba(HUD.ok, 0.9); ctx.lineWidth = 2;
    diamondPath(ctx, sp.x, sp.y, s); trace(ctx);
    ctx.fillStyle = rgba(HUD.ok, 0.85); ctx.font = (12 * k) + 'px ' + HUDFONT; ctx.textAlign = 'center';
    write(ctx, t('hud.supply') + ' ' + Math.round(player.group.position.distanceTo(l.mesh.position)), sp.x, sp.y - s - 7 * k);
  }
  ctx.lineWidth = 2;

  // gun-hit marker: chevrons stab inward (ease-out) then fade; fresh hits get one expanding confirm ring
  for (let i = hitMarkers.length - 1; i >= 0; i--) {
    const hm = hitMarkers[i]; hm.t -= game.lastDt; const a = clamp(hm.t / 0.25, 0, 1);
    const p = 1 - a, eo = 1 - (1 - p) * (1 - p);
    const s = (reduce ? (11 + a * 9) : (20 - 9 * eo)) * k, t7 = 7 * k;
    ctx.strokeStyle = rgba('255,255,255', a); ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (const c of BRACKET_CORNERS) { ctx.moveTo(cx + c[0] * s, cy + c[1] * s); ctx.lineTo(cx + c[0] * s - c[0] * t7, cy + c[1] * s - c[1] * t7); }
    trace(ctx);
    if (!reduce && p < 0.4) {
      const rp = p / 0.4, rr = (6 + 22 * rp) * k;
      ctx.strokeStyle = rgba('255,255,255', 0.5 * (1 - rp)); ctx.lineWidth = 1.6 * k;
      ctx.beginPath(); ctx.arc(cx, cy, rr, 0, TWO_PI); trace(ctx);
    }
    if (hm.t <= 0) hitMarkers.splice(i, 1);
  }
  ctx.lineWidth = 2;

  for (let i = dmgNumbers.length - 1; i >= 0; i--) {
    const d = dmgNumbers[i]; d.life -= game.lastDt; d.pos.y += (d.crit ? 42 : 30) * game.lastDt;
    const p = projectPoint(d.pos, _spA);
    if (!p.behind) {
      const lifeMax = d.crit ? 1.1 : 0.9, a = clamp(d.life / lifeMax, 0, 1);
      const age = lifeMax - d.life;   // numbers punch in big for ~120ms, then settle
      const pop = reduce ? 1 : (age < 0.12 ? 1 + (d.crit ? 0.9 : 0.55) * (1 - age / 0.12) : 1);
      if (d.crit) { ctx.fillStyle = rgba('255,150,40', a); ctx.font = 'bold ' + ((22 + (1 - a) * 12) * pop * k) + 'px ' + HUDFONT; }
      else { ctx.fillStyle = rgba('255,230,120', a); ctx.font = 'bold ' + ((16 + (1 - a) * 7) * pop * k) + 'px ' + HUDFONT; }
      write(ctx, d.val, p.x, p.y);
    }
    if (d.life <= 0) dmgNumbers.splice(i, 1);
  }

  if (feedback.hit > 0) {   // damage-direction edge arc
    const cr = t1.set(1, 0, 0).applyQuaternion(camera.quaternion);
    const cu = t2.set(0, 1, 0).applyQuaternion(camera.quaternion);
    const cfw = t3.set(0, 0, -1).applyQuaternion(camera.quaternion);
    const dx = hitFrom.dot(cr), dy = hitFrom.dot(cu), dz = hitFrom.dot(cfw);
    const ang2 = dz < -0.2 && Math.hypot(dx, dy) < 0.35 ? Math.PI : Math.atan2(dx, dy);
    const a = feedback.hit;
    const rr = Math.min(cx, cy) * 0.72;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang2);
    ctx.strokeStyle = rgba(HUD.danger, 0.85 * a); ctx.lineWidth = 6 * k; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, 0, rr, -Math.PI / 2 - 0.36, -Math.PI / 2 + 0.36); trace(ctx);
    ctx.fillStyle = rgba(HUD.danger, 0.9 * a);
    ctx.beginPath(); ctx.moveTo(0, -rr - 7 * k); ctx.lineTo(-9 * k, -rr + 9 * k); ctx.lineTo(9 * k, -rr + 9 * k); ctx.closePath(); ctx.fill();
    ctx.lineCap = 'butt'; ctx.restore();
  }

  // LOW-HP red edge vignette. An essential threat signal: under reduced-motion it stays, just without breathing.
  if (player.hp > 0 && lowHull()) {
    const sev = clamp(1 - (player.hp / player.maxHp) / 0.3, 0, 1);
    const breathe = reduce ? 0.5 : (0.5 + 0.5 * Math.sin(performance.now() * 0.006));
    const edge = Math.max(cx, cy);
    const grad = ctx.createRadialGradient(cx, cy, edge * 0.55, cx, cy, edge);
    grad.addColorStop(0, rgba(HUD.danger, 0));
    grad.addColorStop(1, rgba(HUD.danger, 0.12 + 0.26 * sev * breathe));
    ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  }

  // KILL CONFIRM edge bloom. Reward, not survival → suppressed under reduced-motion.
  if (!reduce && feedback.kill > 0) {
    const a = clamp(feedback.kill / 0.28, 0, 1), eo = a * a;
    const edge = Math.max(cx, cy);
    const grad = ctx.createRadialGradient(cx, cy, edge * 0.4, cx, cy, edge);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(1, rgba(HUD.ok, 0.22 * eo));
    ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  }
}

function drawWingman(ctx, w, cx, cy, k) {
  const pos = w.group.position;
  const p = projectPoint(pos, _spEnemy);
  const dist = player.group.position.distanceTo(pos);
  const col = HUD.friend;
  if (hudOnScreen(p)) {
    const s = clamp(52000 / Math.max(dist, 1), 11, 28), x = p.x, y = p.y;
    hudScaleAt(ctx, x, y, k);
    ctx.strokeStyle = rgba(col, 0.92); ctx.lineWidth = 2;
    ctx.beginPath();   // upward chevron
    ctx.moveTo(x - s, y + s * 0.55); ctx.lineTo(x, y - s * 0.7); ctx.lineTo(x + s, y + s * 0.55);
    trace(ctx);
    ctx.fillStyle = rgba(col, 0.6);
    ctx.beginPath(); ctx.arc(x, y, 2.2, 0, TWO_PI); ctx.fill();
    ctx.fillStyle = rgba(col, 0.92); ctx.font = '12px ' + HUDFONT; ctx.textAlign = 'center';
    const tag = w.forced ? ', ' + t('hud.focus') : w.defend > 0 ? ', ' + t('hud.guard') : '';
    write(ctx, w.name + tag, x, y + s * 0.55 + 12);
    ctx.restore();
  } else {
    ctx.save(); orientEdgeMarker(ctx, p, cx, cy, 48);
    ctx.strokeStyle = rgba(col, 0.85); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(-9, -7); ctx.lineTo(-9, 7); ctx.closePath(); trace(ctx);
    ctx.restore();
  }
  ctx.lineWidth = 2;
}

// A friendly mission unit (convoy truck / outpost): box + HP pip + label on screen, edge arrow off screen;
// flashes warn-orange while being hit.
function drawAlly(ctx, a, cx, cy, k) {
  const pos = a.group.position;
  const p = projectPoint(pos, _spEnemy);
  const dist = player.group.position.distanceTo(pos);
  const hurt = run.time - a.lastHitT < 0.6;
  const col = a.delivered ? HUD.dim : hurt ? HUD.warn : HUD.friend;
  if (hudOnScreen(p)) {
    const s = clamp(70000 / Math.max(dist, 1), 10, 34) * (a.kind === 'outpost' ? 1.6 : 1), x = p.x, y = p.y;
    hudScaleAt(ctx, x, y, k);
    ctx.strokeStyle = rgba(col, 0.95); ctx.lineWidth = 2;
    box(ctx, x - s, y - s, s * 2, s * 2);
    const hpFrac = clamp(a.hp / a.maxHp, 0, 1);
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(x - s, y - s - 7, s * 2, 3);
    ctx.fillStyle = rgba(hpRgb(hpFrac), 0.95); ctx.fillRect(x - s, y - s - 7, s * 2 * hpFrac, 3);
    ctx.fillStyle = rgba(col, 0.95); ctx.font = 'bold 13px ' + HUDFONT; ctx.textAlign = 'center';
    write(ctx, a.label || '', x, y - s - 12);
    ctx.font = '12px ' + HUDFONT;
    write(ctx, hudFmtDist(dist), x, y + s + 12);
    ctx.restore();
  } else if (!a.delivered) {
    ctx.save(); orientEdgeMarker(ctx, p, cx, cy, 40);
    ctx.strokeStyle = rgba(col, 0.9); ctx.lineWidth = 2.5;
    box(ctx, -7, -7, 14, 14);
    ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(9, -5); ctx.lineTo(9, 5); ctx.closePath(); trace(ctx);
    ctx.restore();
  }
  ctx.lineWidth = 2;
}
// Objective pointer (recon/stealth waypoint, escort destination): a gated box when on screen, an edge
// arrowhead when off. Grows toward arrival (2.0×), shrinks with distance (0.6× at ~4500u).
/** @param {Mission} m */
export function missionWaypoint(m) {
  if (m.type === 'escort') return m.params.dest;
  if (m.params.waypoints) return nextWaypoint(m.params.waypoints);
}
function drawMissionWaypoint(ctx, cx, cy, k, reduce, wp) {
  const dist = Math.round(Math.hypot(wp.x - player.group.position.x, wp.y - player.group.position.y, wp.z - player.group.position.z));
  const arrive = mission.params.hitRadius || 320;
  const wpScale = lerp(0.6, 2.0, clamp((4500 - dist) / (4500 - arrive), 0, 1));
  const p = projectPoint(wp, _spA);
  const col = HUD.waypoint;
  const pulse = reduce ? 0.85 : 0.55 + 0.35 * Math.abs(Math.sin(performance.now() / 320));
  ctx.save();
  ctx.strokeStyle = rgba(col, pulse.toFixed(3)); ctx.lineWidth = 2 * k;
  if (hudOnScreen(p)) {
    const h = 15 * k * wpScale, x = p.x, y = p.y, t2 = 6 * k * wpScale;
    ctx.beginPath();
    ctx.moveTo(x - h, y - h); ctx.lineTo(x + h, y - h); ctx.lineTo(x + h, y + h); ctx.lineTo(x - h, y + h); ctx.closePath();
    trace(ctx);
    ctx.beginPath();   // corner brackets reading as a targeting gate
    for (const c of BRACKET_CORNERS) {
      const X = x + c[0] * h, Y = y + c[1] * h;
      ctx.moveTo(X, Y - c[1] * t2); ctx.lineTo(X + c[0] * t2, Y - c[1] * t2); ctx.lineTo(X + c[0] * t2, Y + c[1] * t2); ctx.lineTo(X - c[0] * t2, Y + c[1] * t2);
    }
    trace(ctx);
    ctx.fillStyle = rgba(col, 0.6);
    ctx.beginPath(); ctx.arc(x, y, 2.4 * k * wpScale, 0, TWO_PI); ctx.fill();
    const label = mission.type === 'stealth' ? t('hud.extraction') : mission.type === 'escort' ? t('hud.safeZone') : t('hud.waypoint');
    ctx.fillStyle = rgba(col, 0.85); ctx.font = (12 * k) + 'px ' + HUDFONT; ctx.textAlign = 'center';
    write(ctx, label + ' ' + dist, x, y - h - 7 * k);
  } else {
    orientEdgeMarker(ctx, p, cx, cy, 48);
    ctx.beginPath(); ctx.moveTo(24 * k, 0); ctx.lineTo(-16 * k, -13 * k); ctx.lineTo(-16 * k, 13 * k); ctx.closePath(); trace(ctx);
  }
  ctx.restore();
  ctx.lineWidth = 2;
}

// The pitch ladder lives in a centred "HUD glass" window: rungs fade out over LADDER_FADE px approaching its
// edge and are hard-clipped at it, so they never run under the readouts above it.
const LADDER_FADE = 44;
function drawHorizon(ctx, cx, cy, k) {
  const fwd = fwdOf(player.group, t1), up = upOf(player.group, t2), rgt = rightOf(player.group, t3);
  const pitch = Math.asin(clamp(fwd.y, -1, 1));
  const roll = Math.atan2(rgt.y, up.y);
  const scale = 6.2;
  const R = Math.max(60, cy - readoutsEnd - 10), off = (pitch / DEG) * scale;   // R = window half-height
  const fadeAt = (yLocal) => clamp((R - Math.abs(yLocal + off) * k) / LADDER_FADE, 0, 1);   // rotation-invariant
  ctx.save();
  ctx.beginPath(); ctx.rect(0, cy - R, W, 2 * R); ctx.clip();
  ctx.translate(cx, cy);
  ctx.scale(k, k);
  ctx.rotate(roll);
  ctx.translate(0, off);
  const ladderCol = weather.type === 'storm' ? '150,170,235' : HUD.primary;
  ctx.strokeStyle = rgba(ladderCol, 0.5); ctx.lineWidth = 2; ctx.font = '13px ' + HUDFONT; ctx.fillStyle = rgba(ladderCol, 0.9);
  ctx.globalAlpha = fadeAt(0);
  ctx.beginPath(); ctx.moveTo(-260, 0); ctx.lineTo(-70, 0); ctx.moveTo(70, 0); ctx.lineTo(260, 0);
  ctx.moveTo(-70, 0); ctx.lineTo(-70, 9); ctx.moveTo(70, 0); ctx.lineTo(70, 9);
  trace(ctx);
  ctx.lineWidth = 1.4;
  for (let a = -40; a <= 40; a += 10) {
    if (a === 0) continue;
    const y = -a * scale;
    const fa = fadeAt(y);
    if (fa <= 0) continue;
    ctx.globalAlpha = fa;
    const w = a > 0 ? 60 : 50, tick = a < 0 ? y - 6 : y + 6;
    ctx.beginPath();
    ctx.moveTo(-w, y); ctx.lineTo(-30, y); ctx.moveTo(30, y); ctx.lineTo(w, y);
    ctx.moveTo(-w, y); ctx.lineTo(-w, tick); ctx.moveTo(w, y); ctx.lineTo(w, tick);
    trace(ctx);
    ctx.textAlign = 'left'; write(ctx, (a > 0 ? '+' : '') + a, w + 5, y, 0.4);
    ctx.textAlign = 'right'; write(ctx, (a > 0 ? '+' : '') + a, -w - 5, y, 0.4);
  }
  ctx.restore();
  ctx.textAlign = 'center';
  // where the nose points, in degrees from north, below the sight
  const heading = Math.round((Math.atan2(fwd.x, -fwd.z) / DEG + 360) % 360) % 360;
  ctx.fillStyle = rgba(HUD.primary, 0.95); ctx.font = 'bold ' + 16 * k + 'px ' + HUDFONT;
  write(ctx, String(heading).padStart(3, '0') + '°', cx, cy + 128 * k);
}

function drawLockReticle(ctx, tgt, progress, locked, k, reduce) {
  const p = projectPoint(tgt.group.position, _spA);
  if (p.behind) return;
  const dist = player.group.position.distanceTo(tgt.group.position);
  const base = clamp(120000 / Math.max(dist, 1), 34, 150);
  const x = p.x, y = p.y, s = base * 0.45;
  ctx.textAlign = 'center';
  hudScaleAt(ctx, x, y, k);
  if (locked) {
    // the lock-engage snap: the box overshoots in from oversize and a shockring radiates
    const snap = feedback.lock > 0 && !reduce, fp = 1 - feedback.lock / 0.42;
    const bs = snap ? s * (1 + 0.9 * (1 - fp) * Math.cos(fp * 7.5)) : s;
    ctx.strokeStyle = rgba(HUD.danger, 1); ctx.lineWidth = 2.5;
    box(ctx, x - bs, y - bs, bs * 2, bs * 2);
    ctx.lineWidth = 2;
    for (const c of BRACKET_CORNERS) {
      ctx.beginPath(); ctx.moveTo(x + c[0] * bs, y + c[1] * bs); ctx.lineTo(x + c[0] * (bs + 8), y + c[1] * bs);
      ctx.moveTo(x + c[0] * bs, y + c[1] * bs); ctx.lineTo(x + c[0] * bs, y + c[1] * (bs + 8)); trace(ctx);
    }
    if (snap) {
      ctx.strokeStyle = rgba(HUD.danger, 0.8 * (1 - fp)); ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(x, y, bs + 6 + 60 * fp, 0, TWO_PI); trace(ctx); ctx.lineWidth = 2;
    }
    ctx.fillStyle = rgba(HUD.danger, 0.95);
    diamondPath(ctx, x, y, 6); ctx.fill();
  } else if (progress > 0.02) {
    // LOCKING: converging amber brackets + a progress ring that shifts reward→warn as the lock matures
    const o = base * (1.35 - progress * 0.9);
    ctx.strokeStyle = rgba(HUD.warn, 0.5 + progress * 0.5); ctx.lineWidth = 2;
    for (const c of BRACKET_CORNERS) {
      const px = x + c[0] * (s + o), py = y + c[1] * (s + o);
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - c[0] * 11, py); ctx.moveTo(px, py); ctx.lineTo(px, py - c[1] * 11); trace(ctx);
    }
    ctx.strokeStyle = rgba(progress < 0.6 ? HUD.reward : HUD.warn, 0.85); ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(x, y, base * 0.62, -Math.PI / 2, -Math.PI / 2 + progress * TWO_PI); trace(ctx);
  }
  ctx.restore();
}
// "Being targeted" warning: amber pulsing bracket round the centre + a chevron toward the nearest enemy with
// e.aimingPlayer set (the dogfight's gun gate). Only ALIVE enemies count, so a despawned one can't leave it stale.
function drawThreatReticle(ctx, cx, cy, k, reduce) {
  let worst = null, wd = Infinity, count = 0;
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (!e.alive || !e.aimingPlayer) continue;
    count++;
    const d = player.group.position.distanceToSquared(e.group.position);
    if (d < wd) { wd = d; worst = e; }
  }
  if (!count) return;

  const pulse = reduce ? 0.85 : 0.6 + 0.4 * Math.abs(Math.sin(performance.now() / 260));
  const col = rgba(HUD.warn, pulse.toFixed(3));
  const r = 26 * k, len = 9 * k;
  ctx.save();
  ctx.strokeStyle = col;
  ctx.lineWidth = 2 * k;
  for (const c of BRACKET_CORNERS) {
    const px = cx + c[0] * r, py = cy + c[1] * r;
    ctx.beginPath();
    ctx.moveTo(px - c[0] * len, py); ctx.lineTo(px, py); ctx.lineTo(px, py - c[1] * len);
    trace(ctx);
  }

  const wp = projectPoint(worst.group.position, _spA);
  let dx = wp.x - cx, dy = wp.y - cy;
  if (wp.behind) { dx = -dx; dy = -dy; }   // behind: point the way you must turn
  const m = Math.hypot(dx, dy);
  if (m > 1) {
    dx /= m; dy /= m;
    const cxr = cx + dx * (r + 12 * k), cyr = cy + dy * (r + 12 * k);
    const ax = -dy, ay = dx, w = 6 * k, h = 9 * k;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(cxr + dx * h, cyr + dy * h);
    ctx.lineTo(cxr + ax * w, cyr + ay * w);
    ctx.lineTo(cxr - ax * w, cyr - ay * w);
    ctx.closePath(); ctx.fill();
  }

  ctx.fillStyle = rgba(HUD.warn, 0.95);
  ctx.font = 'bold ' + (13 * k) + 'px ' + HUDFONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  write(ctx, t('hud.threat') + (count > 1 ? ' ×' + count : ''), cx, cy + r + 16 * k);
  ctx.restore();
}

// RWR-style inbound missile warning: a spike toward each undecoyed enemy missile; pulse quickens when one is close.
function drawMissileWarning(ctx, cx, cy, k, reduce) {
  let count = 0, nearD2 = Infinity;
  for (let i = 0; i < missiles.length; i++) {
    const m = missiles[i];
    if (!m.enemy || m.decoyed) continue;
    count++;
    const d2 = player.group.position.distanceToSquared(m.mesh.position);
    if (d2 < nearD2) nearD2 = d2;
  }
  if (!count) return;
  const nearestDist = Math.sqrt(nearD2);
  const pulse = reduce ? 0.9 : 0.65 + 0.35 * Math.abs(Math.sin(performance.now() / (nearestDist < 380 ? 90 : 210)));
  const col = rgba(HUD.danger, pulse.toFixed(3));
  const r = 46 * k, spikeLen = 11 * k;
  ctx.save();
  ctx.strokeStyle = rgba(HUD.danger, (pulse * 0.38).toFixed(3));
  ctx.lineWidth = 1 * k;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, TWO_PI); trace(ctx);

  ctx.lineWidth = 1.8 * k;
  ctx.strokeStyle = col; ctx.fillStyle = col;
  let drawn = 0;
  for (let i = 0; i < missiles.length && drawn < 8; i++) {   // cap 8 spikes for readability
    const m = missiles[i];
    if (!m.enemy || m.decoyed) continue;
    drawn++;
    const mp = projectPoint(m.mesh.position, _spMsl);
    let dx = mp.x - cx, dy = mp.y - cy;
    if (mp.behind) { dx = -dx; dy = -dy; }
    const mlen = Math.hypot(dx, dy); if (mlen < 1) continue;
    dx /= mlen; dy /= mlen;
    ctx.beginPath();
    ctx.moveTo(cx + dx * r, cy + dy * r);
    ctx.lineTo(cx + dx * (r + spikeLen), cy + dy * (r + spikeLen));
    trace(ctx);
    const ax = -dy, ay = dx, hw = 3.5 * k, hl = 5.5 * k;   // arrowhead
    ctx.beginPath();
    ctx.moveTo(cx + dx * (r + spikeLen + hl), cy + dy * (r + spikeLen + hl));
    ctx.lineTo(cx + dx * (r + spikeLen) + ax * hw, cy + dy * (r + spikeLen) + ay * hw);
    ctx.lineTo(cx + dx * (r + spikeLen) - ax * hw, cy + dy * (r + spikeLen) - ay * hw);
    ctx.closePath(); ctx.fill();
  }

  ctx.font = 'bold ' + (13 * k) + 'px ' + HUDFONT;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  write(ctx, hudFmtDist(nearestDist) + (count > 1 ? '  ×' + count : ''), cx, cy + r + 14 * k);
  ctx.restore();
}

/* One colour per enemy, the same in the sky and on the radar. */
/** @param {EnemyKind} kind */
function contactColor(kind) { return HUD[kind.color] || kind.color; }
/** @param {Enemy} e */
function drawEnemy(ctx, e, cx, cy, isNear, k) {
  const kind = e.kind, pos = e.group.position;
  const p = projectPoint(pos, _spEnemy);
  const dist = player.group.position.distanceTo(pos);
  const locked = player.lockedTarget === e;
  const onScreen = hudOnScreen(p);

  if (kind.bracket === 'arcs') {
    if (onScreen) drawRangeSight(ctx, p, dist, k, locked);
    return;
  }
  const raiding = kind.raiding?.(e);
  const col = raiding ? HUD.warn : contactColor(kind);
  if (kind.bracket === 'diamond') {   // light, so a swarm stays readable
    if (!onScreen) return;
    const s = clamp(60000 / Math.max(dist, 1), 9, 34), x = p.x, y = p.y;
    hudScaleAt(ctx, x, y, k);
    ctx.strokeStyle = rgba(col, locked || isNear ? 1 : 0.82); ctx.lineWidth = locked ? 2.4 : 1.6;
    diamondPath(ctx, x, y, s); trace(ctx);
    ctx.fillStyle = rgba(col, 0.5); ctx.beginPath(); ctx.arc(x, y, 2.4, 0, TWO_PI); ctx.fill();
    ctx.restore(); ctx.lineWidth = 2;
    return;
  }

  if (onScreen) {
    const size = clamp(90000 / Math.max(dist, 1), 24, 110) * (kind.hudSize || 1), aimed = player.lockTarget === e;
    const s = size / 2, x = p.x, y = p.y, c = Math.max(7, s * 0.32);
    hudScaleAt(ctx, x, y, k);
    // The one that is aimed at, bosses and raiders have name, health and distance. Any other has a mark above it and its distance.
    if (!(aimed || kind.boss || raiding)) {
      ctx.strokeStyle = rgba(col, 1); ctx.fillStyle = rgba(col, isNear ? 1 : 0.9); ctx.lineWidth = 1;
      const top = y - s * 0.55 - 4, w = isNear ? 7 : 5.5;
      ctx.beginPath(); ctx.moveTo(x - w, top - w * 1.3); ctx.lineTo(x + w, top - w * 1.3); ctx.lineTo(x, top); ctx.closePath(); trace(ctx); ctx.fill();
      ctx.font = (isNear ? 'bold ' : '') + '12px ' + HUDFONT;
      write(ctx, hudFmtDist(dist), x, top - w * 1.3 - 9);
      ctx.restore(); ctx.lineWidth = 2;
      return;
    }
    if (!(aimed && player.lockProgress > 0.02)) {   // the lock draws a box of its own
      ctx.strokeStyle = rgba(col, 1); ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (const q of BRACKET_CORNERS) {
        const X = x + q[0] * s, Y = y + q[1] * s;
        ctx.moveTo(X, Y - q[1] * c); ctx.lineTo(X, Y); ctx.lineTo(X - q[0] * c, Y);
      }
      trace(ctx);
    }
    const hpFrac = clamp(e.hp / e.maxHp, 0, 1), bar = Math.max(size, 60), by = y - Math.max(s, 27) - 14;
    ctx.fillStyle = 'rgba(11,27,43,0.65)'; ctx.fillRect(x - bar / 2 - 1, by - 1, bar + 2, 5);
    ctx.fillStyle = rgba(hpRgb(hpFrac), 1); ctx.fillRect(x - bar / 2, by, bar * hpFrac, 3);
    ctx.fillStyle = rgba(col, 1); ctx.font = 'bold 13px ' + HUDFONT;
    write(ctx, [kind.label?.(e), hudFmtDist(dist)].filter(Boolean).join('  '), x, by - 10);
    ctx.restore();
  } else {
    ctx.save();
    const ang = orientEdgeMarker(ctx, p, cx, cy, 64);
    ctx.fillStyle = rgba(col, isNear || raiding ? 1 : 0.9);
    const bg = isNear ? 1.4 : raiding ? 1.25 : 1;
    ctx.beginPath(); ctx.moveTo(17 * bg, 0); ctx.lineTo(-11 * bg, -9 * bg); ctx.lineTo(-11 * bg, 9 * bg); ctx.closePath(); ctx.fill();
    ctx.restore();
    if (!isNear && !raiding) return;
    ctx.fillStyle = rgba(col, 0.85); ctx.font = '12px ' + HUDFONT; ctx.textAlign = 'center';
    write(ctx, hudFmtDist(dist), cx + Math.cos(ang) * (W / 2 - (W < 600 ? 64 : 110)), cy + Math.sin(ang) * (H / 2 - EDGE_Y));
  }
}

export function drawRadar() {
  const ctx = radarCtx, w = radarCanvas.width / 2, cx = w / 2, cy = w / 2, R = w / 2 - 5;   // two pixels each, for sharp screens
  ctx.setTransform(2, 0, 0, 2, 0, 0);
  ctx.clearRect(0, 0, w, w);

  const fwd = fwdOf(player.group, t1);
  const fx = fwd.x, fz = fwd.z, fl = Math.hypot(fx, fz) || 1;
  const Fx = fx / fl, Fz = fz / fl, Rx = -Fz, Rz = Fx;
  const range = 6500;
  // weather + night shorten detection: contacts beyond detR drop off the scope entirely
  const detR = range * resolveWeather(weather.type, timeOfDay).radarMul;
  const detR2 = detR * detR;

  ctx.fillStyle = 'rgba(11,27,43,0.42)';
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, TWO_PI); ctx.fill();
  ctx.fillStyle = rgba(HUD.primary, 0.1);   // what lies in front of the jet
  ctx.beginPath(); ctx.moveTo(cx, cy);
  ctx.arc(cx, cy, R, -Math.PI / 2 - 0.5, -Math.PI / 2 + 0.5); ctx.closePath(); ctx.fill();
  ctx.lineWidth = 1;
  for (const [r, a] of [[R / 2, 0.3], [R, 0.6]]) { ctx.strokeStyle = rgba(HUD.primary, a); ctx.beginPath(); ctx.arc(cx, cy, r, 0, TWO_PI); ctx.stroke(); }

  function plot(pos, rgb, sz, sq, ring) {
    const dx = pos.x - player.group.position.x, dz = pos.z - player.group.position.z;
    const ahead = dx * Fx + dz * Fz, right = dx * Rx + dz * Rz;
    let px = right / range * R, py = -ahead / range * R;
    const dlen = Math.hypot(px, py);
    if (dlen > R) { px = px / dlen * R; py = py / dlen * R; }
    const X = cx + px, Y = cy + py;
    const dy = pos.y - player.group.position.y;
    if (Math.abs(dy) > 120) {   // altitude tick
      ctx.strokeStyle = rgba(rgb, 0.6); ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(X, Y); ctx.lineTo(X, Y + (dy > 0 ? -7 : 7)); ctx.stroke();
    }
    ctx.fillStyle = 'rgb(' + rgb + ')';
    if (sq) ctx.fillRect(X - sz, Y - sz, sz * 2, sz * 2);
    else { ctx.beginPath(); ctx.arc(X, Y, sz, 0, TWO_PI); ctx.fill(); }
    if (ring) { ctx.strokeStyle = rgba(HUD.reward, 0.95); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(X, Y, sz + 3, 0, TWO_PI); ctx.stroke(); }
  }
  // stealth detection rings, under the blips
  const blown = game.stealthBlown;
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i]; if (!e.alive || !e.stealthThreat || !e.detectR) continue;
    const dx = e.group.position.x - player.group.position.x, dz = e.group.position.z - player.group.position.z;
    const ahead = dx * Fx + dz * Fz, right = dx * Rx + dz * Rz;
    ctx.fillStyle = blown ? 'rgba(255,70,70,0.14)' : 'rgba(255,162,58,0.16)';
    ctx.strokeStyle = blown ? 'rgba(255,70,70,0.7)' : 'rgba(255,162,58,0.7)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(cx + right / range * R, cy - ahead / range * R, e.detectR / range * R, 0, TWO_PI); ctx.fill(); ctx.stroke();
  }
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i]; if (!e.alive || e.isInCloud) continue;
    const ep = e.group.position;
    const rdx = ep.x - player.group.position.x, rdz = ep.z - player.group.position.z;
    if (detR < range && rdx * rdx + rdz * rdz > detR2) continue;
    plot(ep, contactColor(e.kind), e.kind.blip, e.kind.ground, player.lockedTarget === e);
  }
  for (let i = 0; i < missiles.length; i++) if (missiles[i].enemy) plot(missiles[i].mesh.position, '255,255,255', 2);
  for (let i = 0; i < wingmen.length; i++) if (wingmen[i].alive) plot(wingmen[i].group.position, HUD.friend, 4, true);
  for (let i = 0; i < allies.length; i++) { const a = allies[i]; if (a.alive && !a.delivered) plot(a.group.position, HUD.friend, a.kind === 'outpost' ? 6 : 4, true); }
  if (mission && mission.status === 'active') {   // current objective point (orange ringed)
    const wp = missionWaypoint(mission);
    if (wp) plot(wp, HUD.waypoint, 3, false, true);
  }
  for (let i = 0; i < loots.length; i++) { const isC = loots[i].kind === 'crate'; plot(loots[i].mesh.position, HUD.ok, isC ? 4 : 3, isC); }
  ctx.fillStyle = rgba(HUD.primary, 1); ctx.beginPath();
  ctx.moveTo(cx, cy - 8); ctx.lineTo(cx - 6, cy + 6); ctx.lineTo(cx + 6, cy + 6); ctx.closePath(); ctx.fill();
}
