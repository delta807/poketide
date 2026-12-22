// The computer opponent. It plays through the same buttons a person has and sees the fight late, as a person does.
//
//   const bot = createBot({ level: 2, seed: 7 });      // 1 easy, 2 medium, 3 hard, 4 boss
//   step(state, playerBits, bot.think(state, 1));      // call think once per tick, in every phase
//
// It works in small plans ("poke twice", "step, then strike"). A plan is a generator that yields the buttons to hold
// for each tick. New plans, reactions and hit confirms use only what the other fighter did `see` ticks ago.
import { IN, RULES, totalFrames } from './sim.js';
import { FIGHTERS } from './fighters.js';

const { F, B, L, R, A, S, G, T, D, X } = IN;

// see: reaction time in ticks.  wobble: timing error.  rest: ticks between plans.  The others are chances, 0 to 1.
//   guard: guards while resting   parry/block/step: answers to an attack seen in time   again: parries the 2nd hit of a string
//   punish: hits back after a miss   launch: picks the launcher when there is time   more: continues a string
//   tech: breaks throws   read: acts on a move the player repeats   feint: cancels a heavy
const LEVELS = [
  { see: 26, wobble: 9, rest: [38, 95], guard: 0.35, parry: 0.06, block: 0.3, step: 0.08, again: 0.03, punish: 0.12, launch: 0.1, more: 0.12, tech: 0.08, read: 0, feint: 0 },
  { see: 20, wobble: 6, rest: [20, 58], guard: 0.65, parry: 0.22, block: 0.4, step: 0.16, again: 0.14, punish: 0.45, launch: 0.4, more: 0.6, tech: 0.3, read: 0.22, feint: 0.05 },
  { see: 16, wobble: 3.5, rest: [12, 40], guard: 0.75, parry: 0.4, block: 0.34, step: 0.18, again: 0.3, punish: 0.75, launch: 0.65, more: 0.78, tech: 0.5, read: 0.45, feint: 0.2 },
  { see: 14, wobble: 2.5, rest: [8, 30], guard: 0.8, parry: 0.52, block: 0.28, step: 0.16, again: 0.42, punish: 0.9, launch: 0.8, more: 0.85, tech: 0.65, read: 0.65, feint: 0.28 },
];

// What each fighter likes to do. range: the distance they drift to. Move ids are weights among the moves that would reach.
const STYLES = {
  otta: { range: 2.2, rest: 1, A1: 3, S1: 2.5, fA: 2.5, bS: 2, fS: 1, bA: 0.4, T: 2, side: 1.2, back: 2 },
  brannoc: { range: 1.3, rest: 1, A1: 2.5, S1: 1.8, fA: 1.6, bS: 0.8, fS: 2, bA: 0.6, T: 3.2, side: 0.8, back: 0.3 },
  sefi: { range: 1.1, rest: 0.6, A1: 4.5, S1: 1.5, fA: 2.2, bS: 1.2, fS: 0.9, bA: 0.6, T: 2.4, side: 1.2, back: 0.5 },
  maris: { range: 1.6, rest: 0.9, A1: 2.5, S1: 2, fA: 1.2, bS: 1.5, fS: 0.9, bA: 0.5, T: 2, side: 3, back: 1 },
};
const PRESS = { A1: A, S1: S, fA: F | A, bA: B | A, fS: F | S, bS: B | S, T, X };
const EASY = { A1: 1, S1: 1, fA: 1, fS: 0.5, T: 0.4 };

const STUNNED = { hit: 1, air: 1, crack: 1, parried: 1, tech: 1, open: 1, fall: 1, throw: 1, feint: 1 };

function generator(seed) { // mulberry32
  let n = seed | 0;
  return () => {
    n = n + 0x6d2b79f5 | 0;
    let t = Math.imul(n ^ n >>> 15, 1 | n);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// avoid: move ids it never picks, for tools/balance.mjs to find out what a move is worth.
export function createBot({ level = 2, seed = 1, avoid = [] } = {}) {
  const lv = LEVELS[Math.max(1, Math.min(4, level)) - 1], rnd = generator(seed);
  const chance = (p) => rnd() < p;
  const between = (a, b) => a + rnd() * (b - a);
  const wobble = () => (rnd() + rnd() - 1) * lv.wobble;
  const pick = (weights) => { // [[weight, value], ...]
    let sum = 0; for (const [w] of weights) sum += w;
    let r = rnd() * sum;
    for (const [w, v] of weights) if ((r -= w) < 0) return v;
    return weights[weights.length - 1][1];
  };

  let me, moves, style;                          // our own fighter
  let o, live, last = {};                        // the other one as we see them (late), as they are, and as we saw them a tick ago
  let plan = null, was = '', tired = false;      // tired: rest before the next plan
  let seen = [], habits = [], steps = 0;         // the late picture, their latest attacks (oldest first), how much they sidestep

  // ---- judging the situation

  const gap = () => { const x = me.x - o.x, z = me.z - o.z; return Math.sqrt(x * x + z * z); };
  const far = (f, id) => { const m = FIGHTERS[f.ch].moves[id]; return m.reach + RULES.body + m.go; };
  const canHit = (id) => !avoid.includes(id) && gap() < far(me, id) - 0.12;
  // Ticks until the other fighter can act again, judged from the late picture. 0 when they already can.
  const openFor = () => {
    if (o.st === 'attack') { const m = FIGHTERS[o.ch].moves[o.mv]; return o.t >= m.su ? Math.max(0, totalFrames(m) - o.t - lv.see) : 0; }
    return o.st === 'crack' || o.st === 'parried' || o.st === 'open' ? Math.max(0, o.dur - o.t - lv.see) : 0;
  };
  // How far a point is from the edge, looking along (dx, dz).
  const room = (f, dx, dz) => { const p = f.x * dx + f.z * dz; return Math.sqrt(Math.max(0, p * p + RULES.ring * RULES.ring - f.x * f.x - f.z * f.z)) - p; };
  // The move the player leans on: three of the last four attacks. A string counts as its first hit.
  const opener = (mv) => (mv === 'A2' || mv === 'A3' ? 'A1' : mv === 'S2' ? 'S1' : mv);
  function habit() {
    const last = habits.slice(-4).map(opener);
    return last.find((mv) => last.filter((q) => q === mv).length >= 3) || '';
  }

  // ---- small plans

  function* hold(bits, n) { for (let k = 0; k < n; k++) yield bits; }
  function* tap(bits, n = 3) { yield* hold(bits, n); yield 0; }

  function* advance() {
    const want = Math.max(style.range, 1);
    if (gap() > 3.1 && chance(0.25 + level * 0.12)) { yield* tap(F | D); yield* hold(F, 12); }
    const drift = chance(0.3) ? (chance(0.5) ? L : R) : 0;
    for (let k = between(12, 45); k > 0 && gap() > want; k--) yield F | drift;
  }

  function* rest(n) {
    const near = gap() < far(o, 'fA') + 0.2, cornered = room(me, -me.fx, -me.fz) < 2.2;
    if (near && chance(lv.guard)) { yield* hold(G, n); return; }
    if (cornered && chance(0.6)) { yield* sidestep(false); return; }
    yield* hold(pick([[2, 0], [2 + style.side, L], [2 + style.side, R], [near && !cornered ? style.back + 1 : 0, B]]), n);
  }

  // Strike again and again while they fall. Anyone can do this, so every level tries.
  function* juggle() {
    for (let k = 0; k < 4; k++) {
      yield* tap(A);
      yield* hold(0, Math.max(1, 4 + Math.abs(wobble())));
      if (o.st === 'down' || o.st === 'fall') return;
    }
  }

  function* launch() {
    yield* tap(B | A);
    while (me.st === 'attack' && !me.hit) yield 0;
    // Wait to see them leave the ground before going on.
    for (let k = 0; k < lv.see + 4; k++) { if (o.st === 'air') { yield* juggle(); return; } yield 0; }
  }

  function* string(first, hits) {
    yield* tap(first);
    for (let k = 1; k < hits; k++) {
      const now = me.mv;
      while (me.st === 'attack' && !me.hit && me.t <= moves[now].su) yield 0;   // feel it land
      if (me.st !== 'attack' || !chance(me.hit ? lv.more : lv.more * 0.3)) return;
      yield* tap(first === A && chance(0.25) ? S : first);
      while (me.st === 'attack' && me.mv === now) yield 0;
    }
  }

  function* grab() {
    // Holding Back throws them behind us. Do that when the edge is closer on that side.
    const ahead = room(o, me.fx, me.fz), behind = room(me, -me.fx, -me.fz);
    yield* hold(T | (behind + 0.8 < ahead ? B : 0), 3);
    yield* hold(behind + 0.8 < ahead ? B : 0, 16);
  }

  function* sidestep(strike) {
    const out = me.x * me.x + me.z * me.z > 14;   // near the edge, a step with no direction goes inward
    yield* tap(D | (out ? 0 : chance(0.5) ? L : R));
    if (strike) { yield* hold(0, 5 + Math.abs(wobble())); yield* tap(A); }
  }

  function* feint() {
    yield* tap(F | S);
    yield* hold(0, between(5, 11));
    yield* tap(G, 2);
    yield* hold(0, 5);
    if (chance(0.5) && canHit('T')) yield* grab(); else yield* string(A, 3);
  }

  function* riposte() {
    yield* hold(0, 3 + lv.see * 0.35 + Math.abs(wobble()));
    if (level === 1 && chance(0.4)) return;
    if (me.toll >= RULES.toll && chance(0.4)) yield* tap(X);
    else if (chance(lv.launch * 0.8) && canHit('bA')) yield* launch();
    else yield* tap(A);
  }

  // Press Guard `n` ticks from now and see what happens.
  function* parryIn(n) {
    if (me.st === 'guard' || me.st === 'block') { yield* hold(G, n - 2); yield 0; yield 0; } else yield* hold(0, n);
    yield* hold(G, 12 + between(0, 10));
  }

  function* techThrow() { yield* hold(0, lv.see * 0.65 + wobble()); yield* tap(T); }

  function* getUp() {
    yield* hold(0, between(18, level === 1 ? 44 : 30));
    const way = pick([[1, L], [1, R], [1.4, G]]);
    while (me.st === 'down') yield way;
    if (chance(lv.guard)) while (me.st === 'rise') yield G; else yield* hold(0, 14);
  }

  // Blocked something: stay safe, try to parry the next hit, or hit back if they are left open.
  function* blocked() {
    const f = FIGHTERS[o.ch].moves, m = f[live.mv];   // felt, not seen, so no delay
    if (m && m.next && chance(habit() === opener(live.mv) ? lv.again + lv.read * 0.6 : lv.again)) {
      yield* hold(0, m.ac + f[m.next.A || m.next.S].su - 4 + wobble() * 0.6);
      yield* hold(G, 14);
      return;
    }
    while (me.st === 'block') {
      if (m && m.ob <= -8 && me.dur - me.t < 6 && chance(lv.punish)) { yield* moves.bA.su < -m.ob ? launch() : string(A, 3); return; }
      if (m && m.ob <= -8 && me.dur - me.t < 6) break;
      yield G;
    }
    yield* hold(G, between(4, 14));
  }

  function punish(left) {
    const can = (id, spare) => left >= moves[id].su + spare && canHit(id);
    if (me.toll >= RULES.toll && can('X', 2) && chance(0.6)) return tap(X);
    if (can('bA', 1) && chance(lv.launch)) return launch();
    if (can('fS', 2) && chance(0.5)) return tap(F | S);
    if (can('A1', 0)) return string(A, 3);
    if (can('fA', 0)) return tap(F | A);
    return null;
  }

  // Saw an attack begin. Returns a plan, or null to carry on.
  function answer() {
    const m = FIGHTERS[o.ch].moves[o.mv], eta = m.su - o.t - lv.see;   // ticks until it would land
    if (gap() > far(o, o.mv) + 0.15) { // it will miss: walk into the opening
      if (!chance(lv.punish) || !canHit('fA')) return null;
      return (function* () { yield* hold(0, Math.max(0, eta + m.ac)); const p = punish(m.rc); if (p) yield* p; })();
    }
    if (eta < 2) return null;
    if (m.kind === 'throw') return chance(lv.step) ? sidestep(true) : null;
    return pick([
      [lv.parry, () => parryIn(Math.max(0, eta - 4 + wobble()))],
      [lv.block, () => hold(G, eta + 12)],
      [m.kind === 'line' ? lv.step : 0, () => (function* () { yield* hold(0, eta - 8); yield* sidestep(true); })()],
      [Math.max(0, 1 - lv.parry - lv.block - lv.step), () => null],
    ])();
  }

  // They keep doing the same thing, so meet it.
  function read() {
    const mv = habit();
    if (!mv || !chance(lv.read) || gap() > far(o, mv) + 0.3) return null;
    if (mv === 'T') return chance(0.5) ? string(A, 3) : sidestep(true);
    if (FIGHTERS[o.ch].moves[mv].kind === 'line' && chance(0.6)) return sidestep(true);
    return parryIn(between(0, 12));
  }

  function choose() {
    if (o.st === 'down' || o.st === 'fall' || o.st === 'air') return gap() > 1.7 ? advance() : rest(10);
    const left = openFor();
    if (left > 6 && chance(o.st === 'crack' || o.st === 'parried' ? 0.4 + lv.punish : lv.punish)) {
      const p = punish(left);
      if (p) return p;
      if (left > 30) return advance();
    }
    const r = read();
    if (r) { tired = true; return r; }
    if (tired) { tired = false; return rest(between(...lv.rest) * (level === 1 ? 1 : style.rest)); }
    const edge = room(o, me.fx, me.fz) < 1.6 ? 2 : 1;        // they have their back to the drop
    const turtle = o.st === 'guard' || o.st === 'block' || o.st === 'rise';   // sitting still: grab them or crack them
    const close = gap() < far(o, 'A1');
    const w = [];
    for (const id in PRESS) {
      let v = id === 'X' ? (me.toll >= RULES.toll ? 2 : 0) : style[id] * (level === 1 ? EASY[id] || 0 : 1);
      if (id === 'T' || id === 'fS') v *= edge;
      if (id === 'T') v *= turtle ? 2.5 : 0.7;
      if (id === 'fS') v *= o.st === 'guard' && o.t > 14 || o.st === 'rise' ? 3 : level === 1 ? 1 : 0.2;
      if (id === 'S1' || id === 'bS') v *= 1 + steps;
      if (level > 1 && close && !turtle && moves[id].su > 16) v *= 0.45;   // too slow when they could jab first
      if (v && canHit(id)) w.push([v, id]);
    }
    if (gap() > style.range + 0.3 || !w.length) w.push([gap() > 2.6 ? 12 : 5, 'advance']);
    if (level > 1) w.push([style.side, 'step']);
    if (gap() < 1.6) w.push([style.back * (room(me, -me.fx, -me.fz) > 1.5 ? 1 : 0.1), 'back']);
    w.push([3, 'rest']);
    const id = pick(w);
    tired = id !== 'advance' && id !== 'back' && id !== 'fS';
    if (id === 'advance') return advance();
    if (id === 'back') return tap(B | D);
    if (id === 'step') return sidestep(canHit('D1'));
    if (id === 'rest') return rest(between(...lv.rest) * (level === 1 ? 1 : style.rest));
    if (id === 'T') return grab();
    if (id === 'bA') return launch();
    if (id === 'fS' && chance(lv.feint)) return feint();
    if (id === 'A1' || id === 'S1') return string(PRESS[id], level === 1 ? 1 : id === 'A1' ? 3 : 2);
    return tap(PRESS[id]);
  }

  function think(s, i) {
    me = s.f[i]; live = s.f[1 - i];
    moves = FIGHTERS[me.ch].moves; style = STYLES[FIGHTERS[me.ch].id];
    seen.push({ ch: live.ch, st: live.st, t: live.t, dur: live.dur, mv: live.mv, x: live.x, z: live.z });
    if (seen.length > lv.see + 1) seen.shift();
    o = seen[0];

    if (s.phase === 'over') return s.pt > 60 && s.pt % 20 < 3 ? A : 0;      // always up for a rematch
    if (s.phase !== 'fight') { plan = null; was = ''; tired = false; seen.length = 0; return 0; }

    // What just happened to us decides the plan before anything we wanted to do.
    if (me.st !== was) {
      if (me.st === 'held') plan = chance(lv.tech) ? techThrow() : null;
      else if (me.st === 'block') plan = blocked();
      else if (me.st === 'deflect') plan = riposte();
      else if (me.st === 'down') plan = getUp();
      else if (STUNNED[me.st] && me.st !== 'feint') { plan = null; tired = true; }
      was = me.st;
    }
    if (o.st === 'attack' && (o.mv !== last.mv || o.t < last.t)) { // saw a new attack begin
      habits.push(o.mv);
      if (habits.length > 8) habits.shift();
      if (me.st === 'idle' || me.st === 'walk' || me.st === 'run' || me.st === 'guard') plan = answer() || plan;
    }
    if (o.st === 'step' && last.st !== 'step') steps = Math.min(3, steps + 0.7);   // they like to step: use wide attacks
    steps *= 0.998;
    last = o;

    if (!plan) { if (STUNNED[me.st] || me.st === 'held' || me.st === 'attack') return 0; plan = choose(); }
    const next = plan.next();
    if (next.done) { plan = null; return 0; }
    return next.value;
  }

  return { think };
}
