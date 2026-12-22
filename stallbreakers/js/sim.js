// The whole fight as a pure step function: step(state, inputs) advances one 1/60 s frame.
// State is plain numbers, strings and arrays, so it can be cloned, sent to other phones and replayed.
import { FIGHTERS, SHOTS, STAGES, PICKUPS, TICK, COUNTDOWN, MATCH_SECONDS, RESPAWN_FRAMES, SPAWN_SHIELD } from './data.js';

export const B = { JUMP: 1, HIT: 2, SPECIAL: 4, DODGE: 8 };
export const NEUTRAL = 8 | (8 << 5);

// An input is one small integer: stick x and y in eighths, then the four buttons.
export function packInput(x, y, buttons) {
  const q = v => Math.max(0, Math.min(16, Math.round(v * 8) + 8));
  return q(x) | (q(y) << 5) | ((buttons & 15) << 10);
}
export const stickX = i => ((i & 31) - 8) / 8;
export const stickY = i => (((i >> 5) & 31) - 8) / 8;
export const buttons = i => (i >> 10) & 15;

// GROWTH is the master dial for how fast fights end: more = knockouts at lower damage.
const GROWTH = 1.9;
const BUFFER = 7, COYOTE = 6, CHARGE_MAX = 50, DODGE_FRAMES = 24, DODGE_CD = 34, COMBO_GAP = 40;
const rad = Math.PI / 180;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const toward = (v, to, by) => v < to ? Math.min(to, v + by) : Math.max(to, v - by);

function rand(s) {                      // mulberry32, kept in the state so replays match
  s.seed = (s.seed + 0x6D2B79F5) | 0;
  let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

// cfg: { stage, lives, items, seed, seats: [{ ch }] }
export function createMatch(cfg) {
  const stage = STAGES[cfg.stage];
  const spawns = stage.spawns;
  return {
    f: 0, seed: cfg.seed | 0, stage: cfg.stage, items: cfg.items ? 1 : 0,
    over: 0, winner: -1, nextItem: COUNTDOWN + 420, uid: 1,
    p: cfg.seats.map((seat, i) => ({
      i, ch: seat.ch, x: spawns[i][0], y: spawns[i][1], vx: 0, vy: 0,
      face: spawns[i][0] < 0 ? 1 : -1, on: 0, jumps: FIGHTERS[seat.ch].airJumps,
      dmg: 0, lives: cfg.lives, st: 'free', t: 0, mv: '', hit: 0, chg: 0, stun: 0, stop: 0, inv: 0,
      dodgeCd: 0, upUsed: 0, coy: 0, jb: 0, hb: 0, sb: 0, db: 0, prev: NEUTRAL, inp: NEUTRAL,
      drop: 0, fast: 0, chili: 0, fizzy: 0, by: -1, byT: 0, combo: 0, comboT: 0, cut: 0,
      kos: 0, falls: 0, dealt: 0, outAt: 0, mx: 0, my: 0,
    })),
    shots: [], drops: [], ev: [],
  };
}

export const timeLeft = s => Math.max(0, MATCH_SECONDS * TICK - Math.max(0, s.f - COUNTDOWN));

export function platformAt(plat, f) {
  if (!plat.move) return { x: plat.x, y: plat.y, w: plat.w, h: plat.h || 0, solid: !!plat.solid, dx: 0, dy: 0 };
  const m = plat.move;
  const at = k => Math.sin(((k / m.period) + m.phase) * Math.PI * 2);
  const a = at(f), b = at(f - 1);
  return { x: plat.x + m.ax * a, y: plat.y + m.ay * a, w: plat.w, h: plat.h || 0, solid: !!plat.solid, dx: m.ax * (a - b), dy: m.ay * (a - b) };
}
export const platforms = (stageId, f) => STAGES[stageId].plats.map(p => platformAt(p, f));

// 0 = quiet, 1 = warning, 2 = blowing
export function ventPhase(stageId, f) {
  const v = STAGES[stageId].vents;
  if (!v || f < COUNTDOWN) return 0;
  const t = (f - COUNTDOWN) % v.period, start = v.period - v.warn - v.on;
  return t < start ? 0 : t < start + v.warn ? 1 : 2;
}

export const isActive = p => p.st !== 'dead' && p.st !== 'out';
const emit = (s, k, o) => { s.ev.push({ k, f: s.f, ...o }); };

function setState(p, st) { p.st = st; p.t = 0; }

function startMove(s, p, key) {
  p.mv = key; p.hit = 0; p.chg = 0; setState(p, 'atk');
  if (key === 'spU') p.upUsed = 1;
  emit(s, key.startsWith('sp') ? 'special' : 'swing', { i: p.i, x: p.x, y: p.y, mv: key, ch: p.ch });
}

function doJump(s, p, F) {
  const ground = p.on || p.coy > 0;
  if (!ground && p.jumps <= 0) return false;
  p.vy = -(ground ? F.jump : F.airJump);
  const x = stickX(p.inp);
  if (!ground) { p.jumps--; if (Math.abs(x) > 0.3) p.vx = x * F.air; }
  p.on = 0; p.coy = 0; p.jb = 0; p.fast = 0; p.cut = 1;
  setState(p, 'free');
  emit(s, ground ? 'jump' : 'airjump', { i: p.i, x: p.x, y: p.y });
  return true;
}

function chooseAttack(p) {
  const x = stickX(p.inp), y = stickY(p.inp), up = y < -0.5 && -y >= Math.abs(x) * 0.8, down = y > 0.5 && y >= Math.abs(x) * 0.8;
  if (Math.abs(x) > 0.3 && p.on) p.face = x > 0 ? 1 : -1;
  if (p.on) return up ? 'upL' : down ? 'downL' : 'jab';
  return up ? 'uair' : down ? 'dair' : 'nair';
}
function chooseSpecial(p) {
  const x = stickX(p.inp), y = stickY(p.inp);
  if (y < -0.5 && -y >= Math.abs(x) * 0.8) return p.upUsed ? '' : 'spU';
  if (Math.abs(x) > 0.4) { p.face = x > 0 ? 1 : -1; return 'spS'; }
  return 'spN';
}

function control(s, p, inp) {
  const F = FIGHTERS[p.ch];
  p.prev = p.inp; p.inp = inp;
  const now = buttons(inp), pressed = now & ~buttons(p.prev);
  p.jb = pressed & B.JUMP ? BUFFER : Math.max(0, p.jb - 1);
  p.hb = pressed & B.HIT ? BUFFER : Math.max(0, p.hb - 1);
  p.sb = pressed & B.SPECIAL ? BUFFER : Math.max(0, p.sb - 1);
  p.db = pressed & B.DODGE ? BUFFER : Math.max(0, p.db - 1);
  const x = stickX(inp), y = stickY(inp), speed = p.fizzy > 0 ? 1.35 : 1;

  if (p.st === 'spawn') {
    if (p.t > 100 || (p.t > 20 && (now || Math.abs(x) > 0.4 || y > 0.4))) setState(p, 'free');
    else return;
  }
  if (p.st === 'mantle') return;

  if (p.st === 'hurt') {
    if (p.t >= p.stun) { setState(p, 'free'); }
    else { p.vx += x * F.airAccel * 0.35; return; }
  }

  if (p.st === 'dodge') {
    if (p.t >= DODGE_FRAMES) setState(p, 'free'); else return;
  }
  if (p.st === 'lag') { if (p.t >= p.stun) setState(p, 'free'); else { p.vx = toward(p.vx, 0, 0.7); return; } }

  if (p.st === 'charge') {
    p.vx = toward(p.vx, 0, 0.8); p.chg++;
    if (!(now & B.HIT) || p.chg >= CHARGE_MAX) {
      const c = p.chg; startMove(s, p, p.mv); p.chg = c;
    }
    return;
  }

  if (p.st === 'atk') {
    const m = F.moves[p.mv], total = m.s + m.a + m.r;
    // Holding the hit button through a ground attack's startup turns it into a charged heavy.
    if (p.on && p.t === m.s - 1 && (now & B.HIT) && (p.mv === 'jab' || p.mv === 'upL' || p.mv === 'downL')) {
      p.mv = { jab: 'hvS', upL: 'hvU', downL: 'hvD' }[p.mv];
      setState(p, 'charge'); p.chg = 0;
      emit(s, 'charge', { i: p.i, x: p.x, y: p.y });
      return;
    }
    if (m.push && p.t === m.push.f) {
      const steer = p.mv === 'spU' ? x * 3.2 : 0;
      p.vx = p.face * m.push.x + steer; p.vy = m.push.y;
      if (m.push.y < 0) p.on = 0;
      p.fast = 0;
    }
    if (m.shot && p.t === m.s) fire(s, p, m.shot);
    if (p.t >= total) setState(p, 'free');
    else {
      if (p.on && !m.push) p.vx = toward(p.vx, 0, 0.55);
      else if (p.on) { if (p.t > m.s + m.a) p.vx = toward(p.vx, 0, 0.9); }
      else if (!m.push || p.t > m.s + m.a) p.vx = clamp(p.vx + x * F.airAccel * 0.8, -Math.max(F.air, Math.abs(p.vx)), Math.max(F.air, Math.abs(p.vx)));
      // A landed hit lets you jump out of the recovery, so attacks chain.
      if (p.hit && p.t > m.s + m.a && p.jb > 0) doJump(s, p, F);
      return;
    }
  }

  // Free to act.
  if (p.db > 0 && p.dodgeCd <= 0) {
    p.db = 0; setState(p, 'dodge'); p.dodgeCd = DODGE_FRAMES + DODGE_CD;
    p.inv = Math.max(p.inv, 17);
    if (p.on) p.vx = Math.abs(x) > 0.3 ? Math.sign(x) * 8.6 : 0;
    else { p.vx = x * 8.4; p.vy = y * 7.4; p.fast = 0; }
    emit(s, 'dodge', { i: p.i, x: p.x, y: p.y });
    return;
  }
  if (p.sb > 0) {
    const key = chooseSpecial(p);
    p.sb = 0;
    if (key) { startMove(s, p, key); return; }
  }
  if (p.hb > 0) { p.hb = 0; startMove(s, p, chooseAttack(p)); return; }
  if (p.jb > 0 && doJump(s, p, F)) return;

  if (p.on) {
    if (Math.abs(x) > 0.2) { p.vx = toward(p.vx, x * F.run * speed, F.accel * (Math.sign(x) !== Math.sign(p.vx) ? 2 : 1)); p.face = x > 0 ? 1 : -1; }
    else p.vx = toward(p.vx, 0, 0.6);
    if (y > 0.7 && p.on === 2 && stickY(p.prev) <= 0.7) { p.drop = 12; p.on = 0; p.vy = 2; }
  } else {
    if (Math.abs(x) > 0.2) p.vx = Math.abs(p.vx) > F.air * speed && Math.sign(p.vx) === Math.sign(x) ? p.vx * 0.985 : toward(p.vx, x * F.air * speed, F.airAccel * speed);
    else p.vx *= 0.985;
    if (p.cut && p.vy < -4 && !(now & B.JUMP)) { p.vy *= 0.55; p.cut = 0; }   // short hop
    if (y > 0.7 && p.vy > -1 && !p.fast) { p.fast = 1; p.vy = Math.max(p.vy, F.fast * 0.7); }
  }
}

function fire(s, p, kind) {
  const S = SHOTS[kind];
  if (s.shots.filter(o => o.o === p.i && o.k === kind).length >= S.max) return;
  s.shots.push({ id: s.uid++, k: kind, o: p.i, x: p.x + p.face * S.x, y: p.y - S.up, vx: p.face * S.vx, vy: S.vy, life: S.life, face: p.face, pow: p.chili > 0 ? 1 : 0 });
  emit(s, 'shoot', { i: p.i, x: p.x, y: p.y - S.up, s: kind });
}

function land(s, p, kind) {
  const F = FIGHTERS[p.ch], hard = p.vy;
  p.vy = 0; p.on = kind; p.jumps = F.airJumps; p.upUsed = 0; p.fast = 0; p.cut = 0;
  if (p.st === 'atk' && F.moves[p.mv].land) { p.stun = F.moves[p.mv].land; setState(p, 'lag'); }
  if (p.st === 'spawn') setState(p, 'free');
  if (hard > 3) emit(s, 'land', { i: p.i, x: p.x, y: p.y, v: hard });
}

function physics(s, p, plats) {
  const F = FIGHTERS[p.ch];
  if (p.st === 'spawn') return;
  if (p.st === 'mantle') {
    const k = Math.min(1, p.t / 12);
    p.x += (p.mx - p.x) * k * 0.6; p.y += (p.my - p.y) * k * 0.8; p.vx = 0; p.vy = 0;
    if (p.t >= 12) { p.x = p.mx; p.y = p.my; setState(p, 'free'); land(s, p, 1); }
    return;
  }
  // Ride whatever we are standing on.
  if (p.on) {
    const under = plats.find(q => Math.abs(p.x - q.x) <= q.w / 2 + F.hw * 0.6 && Math.abs(p.y - (q.y - q.dy)) < 3);
    if (under) { p.x += under.dx; p.y = under.y; p.coy = COYOTE; p.on = under.solid ? 1 : 2; }
    else { p.on = 0; }
  } else if (p.coy > 0) p.coy--;

  if (!p.on) {
    let g = F.grav, cap = p.fast ? F.fast : F.fall;
    if (p.st === 'atk') {
      const m = F.moves[p.mv];
      if (m.glide !== undefined && p.t >= m.s && p.t < m.s + m.a) { g *= m.glide; if (m.glide === 0) p.vy = 0; }
      if (m.push && m.push.y > 0) cap = Math.max(cap, m.push.y);
    }
    if (p.st === 'dodge') { g *= 0.35; p.vx *= 0.94; p.vy *= 0.94; }
    if (p.st === 'hurt') { p.vx *= Math.abs(p.vx) > 7 ? 0.978 : 0.94;        // small knocks stop short, big ones carry
      cap = Math.max(cap, 14); if (p.vy < 0) p.vy *= 0.985; }
    p.vy = p.vy > cap ? toward(p.vy, cap, 1) : Math.min(cap, p.vy + g);
  } else if (p.st === 'hurt') p.vx *= 0.9;
  else if (p.st === 'dodge') p.vx *= 0.955;

  const px = p.x, py = p.y;
  p.x += p.vx; p.y += p.vy;

  for (const q of plats) {
    const half = q.w / 2, inX = Math.abs(p.x - q.x) < half + F.hw * 0.6, top = q.y;
    if (inX && p.vy >= 0 && !p.on && py <= top - q.dy + 1 && p.y >= top && !(p.drop > 0 && !q.solid)) {
      p.y = top;
      if (p.st === 'hurt' && p.vy > 7 && p.t < p.stun) {        // bounce when launched into the floor
        p.vy = -p.vy * 0.55; emit(s, 'land', { i: p.i, x: p.x, y: p.y, v: 12 });
      } else land(s, p, q.solid ? 1 : 2);
      continue;
    }
    if (!q.solid || p.on) continue;
    const bottom = top + q.h, head = p.y - F.h;
    if (p.y > top + 4 && head < bottom && Math.abs(p.x - q.x) < half + F.hw) {
      if (py - F.h >= bottom - 1 && p.vy < 0) { p.y = bottom + F.h; p.vy = 0; }          // bumped the underside
      else { const side = px < q.x ? -1 : 1; p.x = q.x + side * (half + F.hw); if (p.vx * side < 0) p.vx = p.st === 'hurt' ? -p.vx * 0.5 : 0; }
    }
    // Climb the lip automatically when close to it, so a near miss on a touch screen is still a save.
    const side = p.x < q.x ? -1 : 1, gap = (p.x - q.x) * side - half, x = stickX(p.inp);
    const canClimb = p.st === 'free' || (p.st === 'atk' && p.mv === 'spU' && p.t > 8);
    if (canClimb && gap > 0 && gap < F.hw + 22 && p.y > top + 2 && p.y < top + F.h + 8 && p.vy > -3 && x * side < 0.4 && stickY(p.inp) < 0.6) {
      p.mx = q.x + side * (half - 24); p.my = top; p.face = -side; p.inv = Math.max(p.inv, 16);
      setState(p, 'mantle'); emit(s, 'mantle', { i: p.i, x: p.x, y: p.y });
      return;
    }
  }

  const V = STAGES[s.stage].vents;
  if (V && ventPhase(s.stage, s.f) === 2 && p.y > -V.height && p.y <= 2 && V.xs.some(v => Math.abs(p.x - v) < V.w / 2)) {
    if (p.vy > -8) emit(s, 'vent', { i: p.i, x: p.x, y: p.y });
    p.on = 0; p.vy = V.lift; p.coy = 0; p.jumps = Math.max(p.jumps, 1); p.upUsed = 0;
    if (p.st === 'charge' || p.st === 'lag') setState(p, 'free');
  }
}

export const hurtBox = p => { const F = FIGHTERS[p.ch]; return { x: p.x, y: p.y - F.h / 2, hw: F.hw + 2, hh: F.h / 2 }; };
function circleHits(cx, cy, r, p) {
  const h = hurtBox(p), dx = Math.max(Math.abs(cx - h.x) - h.hw, 0), dy = Math.max(Math.abs(cy - h.y) - h.hh, 0);
  return dx * dx + dy * dy < r * r;
}

// Is a move's hitbox live this frame, and which re-hit window is it in?
export function moveWindow(p) {
  if (p.st !== 'atk') return null;
  const m = FIGHTERS[p.ch].moves[p.mv];
  if (!m.hb.length || p.t < m.s || p.t >= m.s + m.a) return null;
  const n = m.every ? Math.floor((p.t - m.s) / m.every) : 0;
  const last = !m.every || p.t - m.s + m.every >= m.a;
  return { m, n, last };
}

function strike(s, v, a, o) {
  // o: { d, ang, b, g, dir, x, y, stop (attacker freezes too), light }
  const F = FIGHTERS[v.ch], power = a && a.chili > 0 || o.pow ? 1.3 : 1;
  const d = o.d * (o.mult || 1) * power;
  v.dmg = Math.min(999, v.dmg + d);
  if (a) { a.dealt += d; v.by = a.i; v.byT = 360; }
  const m = v.st === 'atk' ? F.moves[v.mv] : null;
  const armored = m && m.armor && v.t >= m.armor[0] && v.t < m.armor[1] && d < 16;
  let kb = (o.b + o.g * GROWTH * v.dmg / 100) * (o.mult ? 0.55 + o.mult * 0.45 : 1) * (power > 1 ? 1.12 : 1) / (0.45 + 0.55 * F.weight);
  kb *= 0.68 + 0.32 * Math.min(1, v.dmg / 60);          // early hits nudge, they do not throw
  if (o.light) kb = Math.min(kb, 4.2);
  const freeze = Math.round(clamp(3 + d * 0.42, 3, 11)) + (kb > 20 ? 5 : 0);
  if (o.stop && a) a.stop = Math.max(a.stop, freeze);
  emit(s, 'hit', { i: v.i, a: a ? a.i : -1, x: o.x, y: o.y, d: Math.round(d), kb: Math.round(kb * 10) / 10, arm: armored ? 1 : 0, dir: o.dir });
  if (armored) { v.stop = Math.max(v.stop, 4); return; }
  // Lean: the stick bends your flight a little, up to 14 degrees.
  let vx = Math.cos(o.ang * rad) * o.dir, vy = -Math.sin(o.ang * rad);
  const ix = stickX(v.inp), iy = stickY(v.inp), cross = vx * iy - vy * ix;
  const turn = clamp(cross, -1, 1) * 14 * rad, c = Math.cos(turn), sn = Math.sin(turn);
  [vx, vy] = [vx * c - vy * sn, vx * sn + vy * c];
  if (v.on && vy > 0.1) vy = -Math.abs(vy) * 0.8;         // spiked into the ground: pop up instead
  v.vx = vx * kb; v.vy = vy * kb;
  v.combo = v.comboT > 0 ? v.combo + 1 : 0;
  v.stun = Math.round(clamp((7 + kb * 1.75) * Math.max(0.45, 1 - v.combo * 0.09), 6, 62));
  v.comboT = v.stun + COMBO_GAP;
  v.stop = freeze; v.on = 0; v.coy = 0; v.upUsed = 0; v.jumps = Math.max(v.jumps, 1); v.fast = 0; v.chg = 0; v.cut = 0;
  if (Math.abs(vx) > 0.05) v.face = vx > 0 ? -1 : 1;
  setState(v, 'hurt');
}

function hits(s) {
  for (const a of s.p) {
    if (!isActive(a) || a.stop > 0) continue;
    const w = moveWindow(a);
    if (!w) continue;
    const bitBase = w.m.every ? w.n * 4 : 0;
    for (const v of s.p) {
      if (v === a || !isActive(v) || v.inv > 0 || v.st === 'spawn') continue;
      const bit = 1 << (bitBase % 28 + v.i);
      if (a.hit & bit) continue;
      const box = w.m.hb.find(([x, up, r]) => circleHits(a.x + a.face * x, a.y - up, r, v));
      if (!box) continue;
      a.hit |= bit;
      const all = w.m.hb.length > 1 && box[0] < 0;
      const dir = all ? -a.face : a.mv === 'nair' || a.mv === 'spN' ? (v.x >= a.x ? 1 : -1) : a.face;
      const mult = a.mv.startsWith('hv') ? 1 + 0.5 * a.chg / CHARGE_MAX : 0;
      strike(s, v, a, { d: w.m.d, ang: w.m.ang, b: w.m.b, g: w.m.g, mult, dir, stop: true, light: !w.last, x: (a.x + a.face * box[0] + v.x) / 2, y: (a.y - box[1] + v.y - 30) / 2 });
      if (!w.last) { v.vx = a.vx; v.vy = Math.min(a.vy, -3); }
    }
  }
}

function stepShots(s, plats) {
  s.shots = s.shots.filter(o => {
    const S = SHOTS[o.k], py = o.y;
    o.vy += S.grav; o.x += o.vx; o.y += o.vy;
    if (--o.life <= 0) { emit(s, 'fizzle', { x: o.x, y: o.y, s: o.k }); return false; }
    for (const q of plats) {
      if (Math.abs(o.x - q.x) > q.w / 2) continue;
      if (o.vy > 0 && py + S.r <= q.y + 4 && o.y + S.r >= q.y) {
        if (!S.bounce) { if (q.solid) { emit(s, 'fizzle', { x: o.x, y: o.y, s: o.k }); return false; } continue; }
        o.y = q.y - S.r; o.vy = -Math.abs(o.vy) * S.bounce; emit(s, 'bounce', { x: o.x, y: o.y });
      } else if (q.solid && o.y > q.y && o.y < q.y + q.h) { emit(s, 'fizzle', { x: o.x, y: o.y, s: o.k }); return false; }
    }
    for (const v of s.p) {
      if (v.i === o.o || !isActive(v) || v.inv > 0 || v.st === 'spawn' || !circleHits(o.x, o.y, S.r, v)) continue;
      strike(s, v, s.p[o.o], { d: S.d, ang: S.ang, b: S.b, g: S.g, dir: o.vx === 0 ? (v.x >= o.x ? 1 : -1) : Math.sign(o.vx), pow: o.pow, x: o.x, y: o.y });
      return false;
    }
    return true;
  });
}

function stepDrops(s, plats) {
  if (s.items && s.f >= s.nextItem) {
    s.nextItem = s.f + 480 + Math.floor(rand(s) * 300);
    if (s.drops.length < 2) {
      const q = plats[Math.floor(rand(s) * plats.length)];
      const kind = Math.floor(rand(s) * PICKUPS.length);
      s.drops.push({ id: s.uid++, k: kind, x: q.x + (rand(s) - 0.5) * q.w * 0.7, y: q.y - 320, vy: 0, on: 0, life: 900 });
    }
  }
  s.drops = s.drops.filter(o => {
    const q = plats.find(q => Math.abs(o.x - q.x) < q.w / 2 && (o.on ? Math.abs(o.y - (q.y - q.dy)) < 2 : o.y <= q.y - q.dy + 1 && o.y + o.vy + 1 >= q.y));
    if (q) { o.x += o.on ? q.dx : 0; o.y = q.y; o.on = 1; o.vy = 0; } else { o.on = 0; o.vy = Math.min(3, o.vy + 0.2); o.y += o.vy; }
    if (--o.life <= 0 || o.y > STAGES[s.stage].blast.b) return false;
    for (const p of s.p) {
      if (!isActive(p) || p.st === 'spawn' || !circleHits(o.x, o.y - 14, 18, p)) continue;
      const K = PICKUPS[o.k];
      if (K.heal) p.dmg = Math.max(0, p.dmg - K.heal); else p[K.id] = K.frames;
      emit(s, 'pickup', { i: p.i, x: o.x, y: o.y - 14, n: o.k });
      return false;
    }
    return true;
  });
}

function knockOuts(s) {
  const b = STAGES[s.stage].blast;
  for (const p of s.p) {
    if (!isActive(p) || p.st === 'spawn') continue;
    const mid = p.y - 30;
    if (p.x > b.l && p.x < b.r && mid < b.b && (mid > b.t || p.st !== 'hurt')) continue;
    p.lives--; p.falls++;
    const by = p.byT > 0 && p.by >= 0 ? p.by : -1;
    if (by >= 0) s.p[by].kos++;
    emit(s, 'ko', { i: p.i, a: by, x: clamp(p.x, b.l, b.r), y: clamp(mid, b.t, b.b), left: p.lives });
    p.vx = p.vy = 0; p.dmg = 0; p.chili = p.fizzy = 0; p.by = -1; p.byT = 0; p.stop = 0; p.chg = 0;
    p.outAt = s.f;
    setState(p, p.lives > 0 ? 'dead' : 'out');
  }
}

function respawn(s, p) {
  if (p.st !== 'dead' || p.t < RESPAWN_FRAMES) return;
  const F = FIGHTERS[p.ch];
  p.x = [-90, 90, -30, 30][p.i]; p.y = -330; p.vx = p.vy = 0; p.on = 0; p.jumps = F.airJumps; p.upUsed = 0; p.fast = 0;
  p.inv = SPAWN_SHIELD; p.face = p.x < 0 ? 1 : -1;
  setState(p, 'spawn'); emit(s, 'spawn', { i: p.i, x: p.x, y: p.y });
}

function checkEnd(s) {
  if (s.over) return;
  const alive = s.p.filter(p => p.lives > 0);
  if (s.p.length > 1 && alive.length > 1 && timeLeft(s) > 0) return;
  if (s.p.length === 1 && alive.length === 1 && timeLeft(s) > 0) return;
  s.over = s.f;
  s.winner = ranking(s)[0];
  emit(s, 'over', { i: s.winner });
}

// Best first: lives left, then who lasted longest, then least damage.
export function ranking(s) {
  return s.p.slice().sort((a, b) => b.lives - a.lives || b.outAt * (b.lives <= 0) - a.outAt * (a.lives <= 0) || a.dmg - b.dmg || b.kos - a.kos || a.i - b.i).map(p => p.i);
}

export function step(s, inputs) {
  s.f++; s.ev = [];
  const plats = platforms(s.stage, s.f), open = s.f > COUNTDOWN && !s.over;
  if (s.f === COUNTDOWN) emit(s, 'go', {});
  else if (s.f < COUNTDOWN && s.f % 50 === 1) emit(s, 'count', { n: 3 - Math.floor(s.f / 50) });

  for (const p of s.p) {
    if (p.st === 'out') continue;
    if (p.stop > 0) {            // hitstop: frozen, but still listening so presses are not lost
      p.stop--;
      const inp = open ? inputs[p.i] ?? NEUTRAL : NEUTRAL, pressed = buttons(inp) & ~buttons(p.inp);
      if (pressed & B.JUMP) p.jb = BUFFER; if (pressed & B.HIT) p.hb = BUFFER;
      if (pressed & B.SPECIAL) p.sb = BUFFER; if (pressed & B.DODGE) p.db = BUFFER;
      p.prev = p.inp; p.inp = inp;
      continue;
    }
    p.t++;
    if (p.inv > 0) p.inv--; if (p.dodgeCd > 0) p.dodgeCd--; if (p.drop > 0) p.drop--;
    if (p.chili > 0) p.chili--; if (p.fizzy > 0) p.fizzy--; if (p.byT > 0) p.byT--; if (p.comboT > 0) p.comboT--;
    if (p.st === 'dead') { respawn(s, p); continue; }
    control(s, p, open ? inputs[p.i] ?? NEUTRAL : NEUTRAL);
    physics(s, p, plats);
  }
  hits(s);
  stepShots(s, plats);
  if (open) stepDrops(s, plats);
  knockOuts(s);
  checkEnd(s);
  return s;
}

export function clone(s) {
  return { ...s, p: s.p.map(p => ({ ...p })), shots: s.shots.map(o => ({ ...o })), drops: s.drops.map(o => ({ ...o })), ev: [] };
}

// Compact wire form: arrays in a fixed field order, numbers rounded to 1/100.
const P = ['i','ch','x','y','vx','vy','face','on','jumps','dmg','lives','st','t','mv','hit','chg','stun','stop','inv','dodgeCd','upUsed','coy','jb','hb','sb','db','prev','inp','drop','fast','chili','fizzy','by','byT','combo','comboT','cut','kos','falls','dealt','outAt','mx','my'];
const O = ['id','k','o','x','y','vx','vy','life','face','pow'];
const D = ['id','k','x','y','vy','on','life'];
const S = ['f','seed','stage','items','over','winner','nextItem','uid'];
const r2 = v => typeof v === 'number' ? Math.round(v * 100) / 100 : v;
const pack = (o, keys) => keys.map(k => r2(o[k]));
const unpack = (a, keys) => { const o = {}; keys.forEach((k, i) => { o[k] = a[i]; }); return o; };
export const encode = s => [pack(s, S), s.p.map(p => pack(p, P)), s.shots.map(o => pack(o, O)), s.drops.map(o => pack(o, D))];
export const decode = a => ({ ...unpack(a[0], S), p: a[1].map(x => unpack(x, P)), shots: a[2].map(x => unpack(x, O)), drops: a[3].map(x => unpack(x, D)), ev: [] });
