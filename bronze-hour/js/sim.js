// The rules of a fight. One call to step() is one sixtieth of a second.
//
// Everything here must give the same answer on every phone, because online play replays it (see net.js):
// plain numbers, + - * / and Math.sqrt only. No clocks, no Math.random, no sin or cos, and nothing from the screen.
import { FIGHTERS } from './fighters.js';

export const IN = { F: 1, B: 2, L: 4, R: 8, A: 16, S: 32, G: 64, T: 128, D: 256, X: 512 };
const DIRS = 15;
const BUTTONS = [['X', IN.X], ['T', IN.T], ['G', IN.G], ['D', IN.D], ['S', IN.S], ['A', IN.A]];

export const RULES = {
  hp: 100, strain: 100, toll: 100,
  ring: 6.2,             // radius of the bell court
  body: 0.4,             // fighter radius
  buffer: 9,             // a press this many frames early still counts
  parry: 9,              // frames after pressing Guard in which it parries
  parryStale: 5,         // the same, when Guard was just mashed
  perfect: 4,            // pressed this close to contact is a perfect parry
  parryMiss: 14,         // stuck this long after tapping Guard at nothing
  grace: 4,              // a press this many frames AFTER contact still parries
  crack: 78,             // stagger when stance breaks
  settle: 0.12,          // strain lost each frame once left alone
  calm: 80,              // frames after guarding before strain starts to fall
  hurt: 3,               // strain from being hit, times the move's lv. On its own it never breaks a stance
  stepFrom: 2, stepTo: 14, stepLen: 23,
  escape: 14,            // frames to press Grab back and break a throw
  roundSeconds: 60,
  // Juggles. fall: gravity on a launched fighter. tire: extra gravity for each hit already taken in the air.
  // pop: how high an air hit bounces them, less popTire for each hit. drift + push * knockback: how fast they float away.
  fall: 0.0062, tire: 0.0006, pop: 0.07, popTire: 0.004, drift: 0.012, push: 0.35,
};
const FREEZE = [0, 5, 8, 12];
const SCALE = [1, 0.85, 0.7, 0.55, 0.45, 0.35, 0.3];

const FREE = { idle: 1, walk: 1, run: 1 };
const moveOf = (f) => (f.mv ? FIGHTERS[f.ch].moves[f.mv] : null);
export const totalFrames = (m) => m.su + m.ac + m.rc;

function newFighter(ch, side) {
  return {
    ch, x: side ? 1.5 : -1.5, y: 0, z: 0, vx: 0, vy: 0, vz: 0, fx: side ? -1 : 1, fz: 0,
    hp: RULES.hp, strain: 0, calm: 0, toll: 0, wins: 0,
    st: 'idle', t: 0, mv: '', dur: 0, dx: 0, dz: 0, side: 0, hit: 0, react: 0, chain: '',
    btn: '', bdir: 0, bt: 0, prev: 0, gAt: -999, gEnd: -999, win: 0, lock: 0, rip: 0, again: 0,
    combo: 0, cdmg: 0, juggle: 0, inv: 0, off: 0,
  };
}

export function newMatch({ a = 0, b = 1, grace = [RULES.grace, RULES.grace], rounds = 2, seconds = RULES.roundSeconds, practice = false } = {}) {
  return {
    frame: 0, phase: 'intro', pt: 0, round: 1, clock: seconds * 60, freeze: 0, winner: -1, last: -1,
    pend: null, cfg: { grace: [grace[0], grace[1]], rounds, seconds, practice },
    f: [newFighter(a, 0), newFighter(b, 1)],
  };
}

export function cloneState(s) {
  return { ...s, pend: s.pend ? { ...s.pend } : null, f: [{ ...s.f[0] }, { ...s.f[1] }] };
}

// Same number on two phones means the two fights still agree.
export function checksum(s) {
  let h = 2166136261;
  const mix = (n) => { h = Math.imul(h ^ (Math.round(n * 4096) | 0), 16777619); };
  mix(s.frame); mix(s.clock); mix(s.freeze); mix(s.round);
  for (const f of s.f) {
    mix(f.x); mix(f.y); mix(f.z); mix(f.fx); mix(f.fz); mix(f.hp); mix(f.strain); mix(f.toll); mix(f.t); mix(f.wins);
    for (let i = 0; i < f.st.length; i++) mix(f.st.charCodeAt(i));
  }
  return h >>> 0;
}

function set(f, st, dur = 0) { f.st = st; f.t = 0; f.dur = dur; f.mv = ''; f.hit = 0; f.chain = ''; }

function face(f, o) {
  const dx = o.x - f.x, dz = o.z - f.z, d = Math.sqrt(dx * dx + dz * dz);
  if (d > 0.001) { f.fx = dx / d; f.fz = dz / d; }
}
const gap = (a, b) => { const x = a.x - b.x, z = a.z - b.z; return Math.sqrt(x * x + z * z); };

function startMove(f, o, id, ev, i) {
  const m = FIGHTERS[f.ch].moves[id];
  // A string that has missed carries on in a straight line, so a sidestep beats all of it. Arcs still turn.
  f.off = f.st === 'attack' && !!f.chain && !f.hit && m.kind === 'line' ? 1 : 0;
  if (!f.off) face(f, o);
  set(f, 'attack', totalFrames(m));
  f.mv = id;
  f.vx = f.vz = 0; f.rip = 0;
  if (id === 'X') { f.toll = 0; ev.push({ k: 'toll', i }); }
  ev.push({ k: 'swing', i, mv: id, lv: m.lv });
}

function pickMove(f) {
  if (f.btn === 'A') {
    if (f.rip > 0 && !(f.bdir & IN.B)) return 'R'; // Back + Strike still picks the launcher
    return f.bdir & IN.F ? 'fA' : f.bdir & IN.B ? 'bA' : 'A1';
  }
  if (f.btn === 'S') return f.bdir & IN.F ? 'fS' : f.bdir & IN.B ? 'bS' : 'S1';
  if (f.btn === 'T') return 'T';
  if (f.btn === 'X' && f.toll >= RULES.toll) return 'X';
  return '';
}

// Uses the buffered press, if there is one. Returns true when the fighter did something with it.
function act(s, i, ev) {
  const f = s.f[i], o = s.f[1 - i];
  if (!f.bt) return false;
  const btn = f.btn, dir = f.bdir;
  if (btn === 'G') {
    f.bt = 0;
    f.win = s.frame - f.gEnd < 34 ? RULES.parryStale : RULES.parry;
    const held = f.st === 'block' ? f.dur - f.t : 0;
    set(f, 'parry'); f.vx = f.vz = 0; f.lock = s.frame + held;
    ev.push({ k: 'raise', i });
    return true;
  }
  if (btn === 'D') {
    f.bt = 0;
    if (dir & IN.F) { set(f, 'dash', 15); f.dx = f.fx; f.dz = f.fz; }
    else if (dir & IN.B) { set(f, 'back', 21); f.dx = -f.fx; f.dz = -f.fz; }
    else {
      // With no direction, step toward the middle of the ring so a panic dodge never strands you on the edge.
      let side = dir & IN.L ? 1 : dir & IN.R ? -1 : 0;
      if (!side) side = f.x * f.fz - f.z * f.fx > 0 ? -1 : 1;
      set(f, 'step', RULES.stepLen); f.side = side;
    }
    ev.push({ k: 'dodge', i });
    return true;
  }
  const id = pickMove(f);
  f.bt = 0;
  if (!id) return false;
  startMove(f, o, id, ev, i);
  return true;
}

function control(s, i, input, ev) {
  const f = s.f[i], o = s.f[1 - i], c = FIGHTERS[f.ch];
  f.t++;
  if (f.rip > 0) f.rip--;
  if (f.inv > 0) f.inv--;
  if (f.calm > 0) f.calm--; else if (f.strain > 0 && f.st !== 'guard' && f.st !== 'crack') f.strain = Math.max(0, f.strain - RULES.settle);

  switch (f.st) {
    case 'idle': case 'walk': case 'run': {
      face(f, o);
      if (act(s, i, ev)) break;
      const fwd = input & IN.F ? 1 : input & IN.B ? -1 : 0;
      const side = input & IN.L ? 1 : input & IN.R ? -1 : 0;
      if (f.st === 'run' && fwd !== 1) { f.st = 'walk'; f.t = 0; }
      if (!fwd && !side) { if (f.st !== 'idle') set(f, 'idle'); f.vx *= 0.6; f.vz *= 0.6; break; }
      if (f.st === 'idle') set(f, 'walk');
      f.dx = fwd; f.side = side;
      const sf = (f.st === 'run' ? 0.082 : fwd > 0 ? c.walk : c.back) * fwd * (side ? 0.75 : 1);
      const ss = c.side * side * (fwd ? 0.75 : 1);
      f.vx = f.fx * sf + f.fz * ss; f.vz = f.fz * sf - f.fx * ss;
      break;
    }
    case 'dash': {
      const v = f.t < 11 ? 0.155 : 0.07;
      f.vx = f.dx * v; f.vz = f.dz * v;
      if (gap(f, o) < 1) f.vx = f.vz = 0;
      if (f.t >= 8 && act(s, i, ev)) break;
      if (f.t >= f.dur) { set(f, input & IN.F ? 'run' : 'idle'); }
      break;
    }
    case 'back': {
      const v = f.t < 12 ? 0.125 : 0.03;
      f.vx = f.dx * v; f.vz = f.dz * v;
      if (f.t >= 15 && act(s, i, ev)) break;
      if (f.t >= f.dur) set(f, 'idle');
      break;
    }
    case 'step': {
      face(f, o);
      const v = (f.t < 14 ? 0.115 : 0.03) * f.side * (c.side / 0.034 * 0.4 + 0.6);
      f.vx = f.fz * v; f.vz = -f.fx * v;
      if (f.t >= RULES.stepTo && f.bt) {
        if (f.btn === 'A') { f.bt = 0; startMove(f, o, 'D1', ev, i); break; }
        if (act(s, i, ev)) break;
      }
      if (f.t >= f.dur) set(f, 'idle');
      break;
    }
    case 'parry':
      face(f, o); f.vx *= 0.5; f.vz *= 0.5;
      if (f.t > f.win) {
        f.gEnd = s.frame;
        if (input & IN.G) set(f, 'guard'); else set(f, 'open', RULES.parryMiss);
      }
      break;
    case 'guard':
      face(f, o); f.vx = f.vz = 0;
      if (s.frame < f.lock) break; // still in block stun from the last hit
      if (f.bt && f.btn !== 'G' && act(s, i, ev)) break;
      if (!(input & IN.G)) set(f, 'idle');
      break;
    case 'block':
      f.vx *= 0.86; f.vz *= 0.86;
      if (f.t >= 4 && f.bt && f.btn === 'G' && act(s, i, ev)) break; // tap again to parry the next hit of a string
      if (f.t >= f.dur) { set(f, input & IN.G ? 'guard' : 'idle'); if (f.st === 'idle') act(s, i, ev); }
      break;
    case 'deflect':
      face(f, o); f.vx = f.vz = 0;
      if (f.t >= 5 && act(s, i, ev)) break;
      if (f.t >= f.dur) set(f, input & IN.G ? 'guard' : 'idle');
      break;
    case 'attack': {
      const m = moveOf(f);
      const locks = m.kind === 'arc' ? m.su : m.su - (m.lv > 1 ? 11 : 6);
      if (f.t < locks && !f.off) face(f, o);
      // The step forward happens in the last part of the windup, so the windup itself stays readable.
      const from = Math.max(1, m.su - 11), len = m.su - from + 1;
      const v = f.t >= from && f.t <= m.su && gap(f, o) > 0.95 ? m.go / len : 0;
      f.vx = f.fx * v; f.vz = f.fz * v;
      if (m.feint && f.bt && f.btn === 'G' && f.t < m.su - 9) { f.bt = 0; set(f, 'feint', 9); ev.push({ k: 'feint', i }); break; }
      if (m.next && f.bt && m.next[f.btn] && f.t > 3) { f.chain = m.next[f.btn]; f.bt = 0; }
      if (f.chain && f.t >= m.su + m.ac + 1) { startMove(f, o, f.chain, ev, i); break; }
      if (f.t >= f.dur) { set(f, 'idle'); act(s, i, ev); }
      break;
    }
    case 'feint': case 'open': case 'hit': case 'parried': case 'tech':
      f.vx *= 0.88; f.vz *= 0.88;
      if (f.t >= f.dur) { set(f, 'idle'); f.combo = 0; f.cdmg = 0; act(s, i, ev); }
      break;
    case 'crack':
      f.vx *= 0.9; f.vz *= 0.9;
      if (f.t >= f.dur) { set(f, 'idle'); f.combo = 0; f.cdmg = 0; }
      break;
    case 'air':
      f.vy -= RULES.fall + f.juggle * RULES.tire;
      break;
    case 'down':
      f.vx *= 0.8; f.vz *= 0.8;
      if (f.hp > 0 && (f.t >= 44 || (f.t >= 18 && (input & (DIRS | IN.G | IN.D))))) {
        f.side = input & IN.L ? 1 : input & IN.R ? -1 : 0;
        set(f, 'rise', 24); f.inv = 28; f.combo = 0; f.cdmg = 0; f.juggle = 0;
      }
      break;
    case 'rise': {
      face(f, o);
      const v = f.t < 18 ? 0.055 * f.side : 0;
      f.vx = f.fz * v; f.vz = -f.fx * v;
      if (f.t >= f.dur) { set(f, 'idle'); act(s, i, ev); }
      break;
    }
    case 'throw': { // holding someone
      f.vx = f.vz = 0;
      if (f.t === 40) {
        const m = FIGHTERS[f.ch].moves.T, back = f.react === 1 ? -1 : 1;
        if (back < 0) { // swap sides
          o.x = f.x - f.fx * 0.8; o.z = f.z - f.fz * 0.8; f.fx = -f.fx; f.fz = -f.fz;
        }
        hurt(s, 1 - i, m.dmg, ev, { lv: 3, thrown: 1 });
        set(o, 'air'); o.vx = f.fx * 0.075; o.vz = f.fz * 0.075; o.vy = 0.07; o.juggle = 3; o.y = 0.3;
        s.freeze = 8;
      }
      if (f.t >= 62) set(f, 'idle');
      break;
    }
    case 'held':
      f.vx = f.vz = 0;
      if (f.t <= RULES.escape + s.cfg.grace[i] && f.bt && f.btn === 'T') {
        f.bt = 0;
        for (const [p, q] of [[f, o], [o, f]]) { face(p, q); set(p, 'tech', 20); p.vx = -p.fx * 0.11; p.vz = -p.fz * 0.11; }
        ev.push({ k: 'tech', i, x: (f.x + o.x) / 2, z: (f.z + o.z) / 2 });
      }
      break;
    case 'fall':
      f.vy -= 0.009; f.vx *= 0.99; f.vz *= 0.99;
      break;
  }
}

function hurt(s, i, dmg, ev, info) {
  const f = s.f[i], o = s.f[1 - i];
  const real = dmg * SCALE[Math.min(f.combo, SCALE.length - 1)];
  f.hp = Math.max(0, f.hp - real);
  f.combo++; f.cdmg += real;
  f.toll = Math.min(RULES.toll, f.toll + real * 0.6);
  o.toll = Math.min(RULES.toll, o.toll + real * 0.8);
  ev.push({ k: 'hurt', i, dmg: real, combo: f.combo, total: f.cdmg, x: f.x, y: f.y, z: f.z, ...info });
}

function addStrain(s, i, n, ev) {
  const f = s.f[i];
  f.strain = Math.min(RULES.strain, f.strain + n);
  f.calm = RULES.calm;
  if (f.strain < RULES.strain) return false;
  f.strain = 0;
  set(f, 'crack', RULES.crack);
  ev.push({ k: 'crack', i, x: f.x, z: f.z });
  return true;
}

function deflected(s, a, ev, since) {
  const f = s.f[a], d = s.f[1 - a], m = moveOf(f);
  const perfect = since >= 0 && since <= RULES.perfect;
  d.toll = Math.min(RULES.toll, d.toll + (perfect ? 18 : 11));
  d.strain = Math.max(0, d.strain - (perfect ? 25 : 10));
  set(d, 'deflect', 16); d.gEnd = -999;
  f.vx = -f.fx * 0.05; f.vz = -f.fz * 0.05;
  const stun = perfect ? 46 : 36;
  if (!addStrain(s, a, perfect ? 34 : 22, ev)) { set(f, 'parried', stun); d.rip = stun; }
  s.freeze = perfect ? 13 : 9;
  ev.push({ k: 'parry', i: 1 - a, perfect, since, x: (f.x + d.x) / 2, z: (f.z + d.z) / 2, lv: m.lv });
}

function land(s, a, ev) { // attack from s.f[a] connects
  const f = s.f[a], d = s.f[1 - a], m = moveOf(f), di = 1 - a;
  f.hit = 1;
  if (d.st === 'parry' && !(m.armor > 1 && s.frame - d.gAt > RULES.perfect)) { deflected(s, a, ev, s.frame - d.gAt); return; }
  const left = m.su + m.ac + m.rc - f.t;
  if (d.st === 'guard' || d.st === 'block' || d.st === 'parry') {
    if (!addStrain(s, di, m.str, ev)) set(d, 'block', Math.max(6, left + m.ob));
    d.vx = f.fx * (0.04 + m.kb * 0.3); d.vz = f.fz * (0.04 + m.kb * 0.3);
    s.freeze = FREEZE[m.lv] - 1;
    ev.push({ k: 'block', i: di, lv: m.lv, x: (f.x + d.x) / 2, z: (f.z + d.z) / 2 });
    return;
  }
  const dm = moveOf(d);
  if (dm && dm.armor >= m.lv && d.st === 'attack' && d.t <= dm.su) {
    if (d.hp > m.dmg * 0.5) { d.combo = 0; hurt(s, di, m.dmg * 0.5, ev, { lv: 1, armor: 1 }); s.freeze = 5; d.combo = 0; d.cdmg = 0; return; }
  }
  const counter = d.st === 'attack' && d.t <= dm.su + dm.ac;
  const punish = !counter && (d.st === 'attack' || d.st === 'open' || d.st === 'parried');
  if (!(d.combo > 0 && (d.st === 'hit' || d.st === 'air' || d.st === 'crack'))) { d.combo = 0; d.cdmg = 0; }
  const cracked = d.st === 'crack', airborne = d.st === 'air';
  const ringing = f.mv === 'X';
  hurt(s, di, m.dmg * (cracked ? 1.25 : counter ? 1.2 : punish ? 1.1 : 1), ev, { lv: m.lv, counter, punish, cracked, mv: f.mv, ring: ringing });
  addStrainQuiet(d, RULES.hurt * m.lv);
  const w = FIGHTERS[d.ch].weight;
  s.freeze = FREEZE[m.lv] + (counter ? 3 : 0) + (ringing ? 10 : 0);
  if (d.hp <= 0) { set(d, 'air'); d.vy = 0.1; d.vx = f.fx * 0.09; d.vz = f.fz * 0.09; d.juggle = 9; return; }
  if (airborne) {
    d.juggle++;
    set(d, 'air'); d.vy = Math.max(0.035, RULES.pop - d.juggle * RULES.popTire) / w;
    const v = RULES.drift + m.kb * RULES.push;
    d.vx = f.fx * v; d.vz = f.fz * v;
    return;
  }
  if (m.up) {
    set(d, 'air'); d.juggle = m.up > 0.12 ? 0 : 3; d.vy = m.up / w;
    d.vx = f.fx * m.kb / w; d.vz = f.fz * m.kb / w;
    return;
  }
  face(d, f);
  set(d, 'hit', left + m.oh + (counter ? 7 : 0));
  d.react = m.lv > 1 ? 1 : 0;
  d.vx = f.fx * m.kb; d.vz = f.fz * m.kb;
}
function addStrainQuiet(f, n) { f.strain = Math.min(RULES.strain - 1, f.strain + n); f.calm = 40; }

function reaches(f, o) {
  if (f.st !== 'attack' || f.hit) return false;
  const m = moveOf(f);
  if (f.t < m.su || f.t >= m.su + m.ac) return false;
  if (o.inv > 0 || o.st === 'down' || o.st === 'rise' || o.st === 'fall' || o.st === 'held' || o.st === 'throw' || o.st === 'tech') return false;
  const dx = o.x - f.x, dz = o.z - f.z;
  const fwd = dx * f.fx + dz * f.fz, lat = Math.abs(dx * f.fz - dz * f.fx);
  if (m.kind === 'throw') {
    if (o.st === 'air' || o.st === 'hit' || o.st === 'block' || o.st === 'crack' || o.st === 'step') return false;
    return fwd > 0 && fwd <= m.reach + RULES.body && lat <= m.wid;
  }
  if (o.y > 1.7) return false;
  if (m.kind === 'line' && o.st === 'step' && o.t >= RULES.stepFrom && o.t <= RULES.stepTo) return false;
  return fwd > -0.2 && fwd <= m.reach + RULES.body && lat <= m.wid + RULES.body * 0.6;
}

function strikes(s, ev) {
  const [a, b] = s.f, ra = reaches(a, b), rb = reaches(b, a);
  if (!ra && !rb) return;
  const ta = ra && moveOf(a).kind === 'throw', tb = rb && moveOf(b).kind === 'throw';
  if (ta && tb) {
    for (const [p, q] of [[a, b], [b, a]]) { set(p, 'tech', 20); face(p, q); p.vx = -p.fx * 0.11; p.vz = -p.fz * 0.11; }
    ev.push({ k: 'tech', i: 0, x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 });
    return;
  }
  if (ra && rb && !ta && !tb) { // both land at once: heavier attack wins, equal attacks clash
    const ma = moveOf(a), mb = moveOf(b);
    if (ma.lv === mb.lv) {
      for (const p of s.f) { set(p, 'tech', 16); p.vx = -p.fx * 0.09; p.vz = -p.fz * 0.09; }
      s.freeze = 9; ev.push({ k: 'clash', x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 });
      return;
    }
    contact(s, ma.lv > mb.lv ? 0 : 1, ev); return;
  }
  // A strike always beats a throw attempt.
  if (ra && !(ta && rb)) { if (ta) grab(s, 0, ev); else contact(s, 0, ev); }
  else if (rb) { if (tb) grab(s, 1, ev); else contact(s, 1, ev); }
}

function grab(s, i, ev) {
  const f = s.f[i], o = s.f[1 - i];
  const back = f.prev & IN.B ? 1 : 0;
  set(f, 'throw', 62); f.react = back; set(o, 'held', 62);
  o.combo = 0; o.cdmg = 0;
  o.x = f.x + f.fx * 0.75; o.z = f.z + f.fz * 0.75; face(o, f);
  ev.push({ k: 'grab', i });
}

// Phones report a touch late. If the defender was free to guard, hold the picture on the moment of contact for
// a few frames and still accept their press. Hit stop hides the wait.
function contact(s, a, ev) {
  const d = s.f[1 - a], g = s.cfg.grace[1 - a];
  const ready = FREE[d.st] && s.frame - d.gEnd > 20;
  if (g > 0 && ready) {
    s.f[a].hit = 1; s.pend = { a, t: g, at: s.frame }; s.freeze = g + 1;
    ev.push({ k: 'touch', i: 1 - a });
  } else land(s, a, ev);
}

function physics(s, ev) {
  const [a, b] = s.f;
  for (let i = 0; i < 2; i++) {
    const f = s.f[i];
    f.x += f.vx; f.z += f.vz;
    if (f.st === 'air' || f.st === 'fall' || f.y > 0) f.y += f.vy;
    if (f.st === 'air' && f.y <= 0 && f.vy < 0) {
      f.y = 0; f.vy = 0; set(f, 'down'); ev.push({ k: 'thud', i, x: f.x, z: f.z });
    } else if (f.y < 0 && f.st !== 'fall') { f.y = 0; f.vy = 0; }
  }
  const solid = (f) => f.st !== 'air' && f.st !== 'down' && f.st !== 'fall' && f.st !== 'held' && f.st !== 'throw';
  if (solid(a) && solid(b)) {
    const dx = b.x - a.x, dz = b.z - a.z, d = Math.sqrt(dx * dx + dz * dz), want = RULES.body * 2;
    if (d < want) {
      const nx = d > 0.001 ? dx / d : 1, nz = d > 0.001 ? dz / d : 0, p = (want - d) / 2;
      a.x -= nx * p; a.z -= nz * p; b.x += nx * p; b.z += nz * p;
    }
  }
  for (let i = 0; i < 2; i++) {
    const f = s.f[i], r = Math.sqrt(f.x * f.x + f.z * f.z);
    if (r <= RULES.ring || f.st === 'fall') continue;
    if (f.st === 'air' && s.phase !== 'intro') {
      if (r > RULES.ring + 0.25) { set(f, 'fall'); f.vy = Math.min(f.vy, 0.02); ev.push({ k: 'ringout', i }); }
    } else { f.x *= RULES.ring / r; f.z *= RULES.ring / r; }
  }
}

function resetRound(s) {
  for (let i = 0; i < 2; i++) {
    const old = s.f[i], n = newFighter(old.ch, i);
    n.wins = old.wins; n.toll = old.toll * 0.5; n.prev = old.prev;
    s.f[i] = n;
  }
  s.phase = 'intro'; s.pt = 0; s.clock = s.cfg.seconds * 60; s.freeze = 0; s.pend = null;
}

function judge(s, ev) {
  const [a, b] = s.f;
  if (s.cfg.practice) {
    for (const f of s.f) {
      if (f.st === 'fall' && f.t > 50) { const w = f.toll; Object.assign(f, newFighter(f.ch, f === b ? 1 : 0)); f.toll = w; const o = f === a ? b : a; if (o.st !== 'fall') { f.x = -o.x * 0.3; f.z = -o.z * 0.3; } }
      if (FREE[f.st] && f.t > 30) f.hp = Math.min(RULES.hp, f.hp + 2);
      if (f.hp <= 0) f.hp = 1;
    }
    return;
  }
  s.clock--;
  const outA = a.hp <= 0 || a.st === 'fall', outB = b.hp <= 0 || b.st === 'fall';
  let done = outA || outB, win = outA && outB ? -1 : outA ? 1 : 0, why = a.st === 'fall' || b.st === 'fall' ? 'ring' : 'ko';
  if (!done && s.clock <= 0) { done = true; why = 'time'; win = a.hp > b.hp ? 0 : b.hp > a.hp ? 1 : -1; }
  if (!done) return;
  s.phase = 'ko'; s.pt = 0; s.last = win;
  if (win >= 0) s.f[win].wins++;
  ev.push({ k: 'round', win, why, perfect: win >= 0 && s.f[win].hp >= RULES.hp });
}

export const INTRO = 110;
const KO = 190;

// Advance one frame. ia and ib are IN bits, relative to each fighter: F is always toward the other one.
export function step(s, ia, ib, ev = []) {
  s.frame++;
  const inputs = s.phase === 'fight' ? [ia, ib] : [0, 0];
  const raw = [ia, ib];

  for (let i = 0; i < 2; i++) {
    const f = s.f[i], inp = inputs[i], down = inp & ~f.prev;
    if (f.bt > 0 && s.freeze === 0) f.bt--;
    for (const [name, bit] of BUTTONS) {
      if (down & bit) { f.btn = name; f.bdir = inp & DIRS; f.bt = RULES.buffer; if (name === 'G') f.gAt = s.frame; break; }
    }
    f.prev = raw[i];
  }

  if (s.freeze > 0) {
    s.freeze--;
    if (s.pend) {
      const { a, at } = s.pend, d = s.f[1 - a];
      if (d.bt && d.btn === 'G' && d.gAt === s.frame) { d.bt = 0; s.pend = null; deflected(s, a, ev, at - s.frame); }
      else if (--s.pend.t <= 0) { s.pend = null; land(s, a, ev); }
    }
    return ev;
  }

  s.pt++;
  if (s.phase === 'intro') {
    for (const f of s.f) f.t++;
    if (s.pt === INTRO - 1) ev.push({ k: 'go' });
    if (s.pt >= INTRO) { s.phase = 'fight'; s.pt = 0; }
    return ev;
  }
  if (s.phase === 'over') {
    // A rematch is part of the fight, so both phones agree on the frame it starts.
    for (let i = 0; i < 2; i++) { const f = s.f[i]; f.t++; if (s.pt > 40 && raw[i] & IN.A && !f.again) { f.again = 1; ev.push({ k: 'again', i }); } }
    if (s.f[0].again && s.f[1].again) {
      s.f = [newFighter(s.f[0].ch, 0), newFighter(s.f[1].ch, 1)];
      s.round = 1; s.winner = -1; s.last = -1; resetRound(s); ev.push({ k: 'next', round: 1 });
    }
    return ev;
  }

  // Whoever is being held goes first, so that a throw plays out the same from either side.
  const first = s.f[0].st === 'throw' ? 1 : 0;
  control(s, first, inputs[first], ev);
  control(s, 1 - first, inputs[1 - first], ev);
  physics(s, ev);
  if (s.phase === 'fight') { strikes(s, ev); judge(s, ev); }
  else if (s.phase === 'ko' && s.pt >= KO) {
    const top = Math.max(s.f[0].wins, s.f[1].wins);
    if (top >= s.cfg.rounds || s.round >= 5) {
      s.phase = 'over'; s.pt = 0; s.winner = s.f[0].wins === s.f[1].wins ? -1 : s.f[0].wins > s.f[1].wins ? 0 : 1;
      ev.push({ k: 'over', win: s.winner });
    } else { s.round++; resetRound(s); ev.push({ k: 'next', round: s.round }); }
  }
  return ev;
}
