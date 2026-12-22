/*
 * The fight itself, with no drawing or sound in it, so it can also run in Node.
 *
 * Play happens on a flat strip: x runs along the wall, y is height. The renderer bends
 * that strip into an arc of radius R around the titan.
 * Everything the outside needs to react to (sounds, sparks, messages) goes out as S.events.
 */
(function (HH) {
  const { clamp, lerp } = HH;
  const DT = 1 / 60, R = 18, EDGE = 13;

  const MODES = {
    casual: { hearts: 6, pace: 0.82, hp: 2900, open: 1.25 },
    titan: { hearts: 5, pace: 1.02, hp: 3800, open: 0.95 },
  };
  const DMG = { hand: 9, head: 20, lantern: 40 };
  const GUARD = { hand: 9, lantern: 26 };

  function create(modeName, opts = {}) {
    const mode = MODES[modeName];
    const S = {
      modeName, mode, t: 0, over: null, freeze: 0, events: [], marks: [], waves: [], lanterns: [], spikes: [], hearts: [], beam: null,
      rand: HH.rng(opts.seed || 7), phase: 1, hitsTaken: opts.hitsTaken || 0, continues: opts.continues || 0, time: opts.time || 0,
      player: { x: -5, y: 0, vx: 0, vy: 0, face: 1, ground: true, coyote: 0, buf: 0, air: 1, dashT: 0, dashCd: 0, airDash: true, atkT: 0, atkN: 0, atkBuf: 0, dashBuf: 0, pitSafe: 0, comboT: 0, struck: null, inv: 0, hp: mode.hearts, maxHp: mode.hearts, hurtT: 0, drop: 0, run: 0, land: 0, safeX: -5 },
      titan: { hp: mode.hp, maxHp: mode.hp, guard: 100, state: 'intro', drop: 0, dropTo: 0, headX: 0, jaw: 0, jawTo: 0, lean: 0, flash: 0, rattle: 0, sink: 0, brain: null, bag: [], last: '',
        hands: [-1, 1].map(side => ({ side, x: side * 10, y: 0, z: -4.4, tx: side * 10, ty: 0, tz: -4.4, k: 4, roll: 0, rollTo: 0, fist: 0, fistTo: 0, open: false, hot: false, flash: 0 })) },
      ground: [
        { id: 0, floor: true, x0: -13, x1: -8, y: 0 }, { id: 1, floor: true, x0: -8, x1: -3, y: 0 }, { id: 2, floor: true, x0: -3, x1: 3, y: 0 },
        { id: 3, floor: true, x0: 3, x1: 8, y: 0 }, { id: 4, floor: true, x0: 8, x1: 13, y: 0 },
        { id: 5, x0: -9.4, x1: -5.4, y: 2.9 }, { id: 6, x0: -2.1, x1: 2.1, y: 4.9 }, { id: 7, x0: 5.4, x1: 9.4, y: 2.9 },
      ],
    };
    for (const g of S.ground) { g.alive = true; g.fall = 0; g.dx = 0; g.dip = 0; g.cx = (g.x0 + g.x1) / 2; g.half = (g.x1 - g.x0) / 2; }
    for (let p = 2; p <= (opts.phase || 1); p++) { S.phase = p; breakGround(S, p, true); S.titan.hp = mode.hp * (p === 2 ? 2 / 3 : 1 / 3); }
    S.titan.brain = brain(S);
    return S;
  }

  const emit = (S, type, d) => S.events.push(Object.assign({ type }, d));

  /* ---------- ground ---------- */
  const span = g => [g.cx + g.dx - g.half, g.cx + g.dx + g.half];
  function under(S, x, y) {
    let best = null;
    for (const g of S.ground) { const [a, b] = span(g); if (g.alive && x > a - 0.25 && x < b + 0.25 && g.y <= y + 0.01 && (!best || g.y > best.y)) best = g; }
    return best;
  }
  function floorNear(S, x, pad) {
    let best = null, bd = 1e9;
    for (const g of S.ground) if (g.floor && g.alive) { const c = clamp(x, g.x0 + pad, g.x1 - pad), d = Math.abs(c - x); if (d < bd) { bd = d; best = c; } }
    return best;
  }
  function breakGround(S, phase, now) {
    for (const id of phase === 2 ? [2] : [0, 4]) { const g = S.ground[id]; g.alive = false; g.fall = now ? 9 : 0.001; }
  }

  /* ---------- player ---------- */
  function hurt(S, dir) {
    const p = S.player;
    if (p.inv > 0 || S.over || S.titan.state === 'phase' || S.titan.state === 'dying') return false;
    p.hp--; S.hitsTaken++; p.inv = 1.5; p.pitSafe = 1.6; p.hurtT = 0.3; p.vx = dir * 9; p.vy = 8; p.ground = false; p.atkT = 0; p.dashT = 0; S.freeze = 5;
    emit(S, 'hurt', { x: p.x, y: p.y + 1 });
    if (p.hp <= 0) { S.over = 'lose'; emit(S, 'lose', {}); }
    return true;
  }
  const hits = (p, x, w, y0, y1) => Math.abs(p.x - x) < w + 0.35 && p.y < y1 && p.y + 1.5 > y0;

  function movePlayer(S, inp) {
    const p = S.player;
    for (const k of ['coyote', 'dashCd', 'inv', 'hurtT', 'drop', 'land', 'comboT', 'atkBuf', 'dashBuf', 'pitSafe']) p[k] = Math.max(0, p[k] - DT);
    p.buf = Math.max(0, p.buf - DT);
    if (S.over === 'lose') { p.vx *= 0.9; inp = { mx: 0 }; p.buf = 0; }

    if (p.dashBuf > 0 && p.dashCd <= 0 && p.hurtT <= 0 && (p.ground || p.airDash)) {
      p.dashBuf = 0; p.dashT = 0.19; p.dashCd = 0.5; p.inv = Math.max(p.inv, 0.27); p.airDash = p.ground; p.atkT = 0;
      if (Math.abs(inp.mx) > 0.2) p.face = Math.sign(inp.mx);
      emit(S, 'dash', { x: p.x, y: p.y + 0.8, face: p.face });
    }
    if (p.dashT > 0) { p.dashT -= DT; p.vx = p.face * 21; p.vy = 0; if (p.dashT <= 0) p.vx = p.face * 8; }
    else {
      const want = p.hurtT > 0 ? p.vx : inp.mx * 8.6 * (p.atkT > 0.1 && p.ground ? 0.55 : 1);
      const a = (p.ground ? 90 : 62) * DT;
      p.vx += clamp(want - p.vx, -a, a);
      if (Math.abs(inp.mx) > 0.2 && p.atkT <= 0 && p.hurtT <= 0) p.face = Math.sign(inp.mx);
      p.vy -= (p.vy > 0 && inp.jumpHeld ? 34 : p.vy > 0 ? 62 : 44) * DT;
      p.vy = Math.max(p.vy, -24);
    }
    if (p.buf > 0 && p.hurtT <= 0) {
      if (inp.down && p.ground && p.on && !p.on.floor) { p.drop = 0.22; p.ground = false; p.coyote = 0; p.buf = 0; p.vy = -3; }
      else if (p.ground || p.coyote > 0) { p.vy = 14.7; p.ground = false; p.coyote = 0; p.buf = 0; p.dashT = 0; emit(S, 'jump', { x: p.x, y: p.y }); }
      else if (p.air > 0) { p.air--; p.vy = 12.6; p.buf = 0; p.dashT = 0; emit(S, 'jump2', { x: p.x, y: p.y }); }
    }
    if (p.ground && inp.down && p.on && !p.on.floor && inp.downHeldFor > 0.18) { p.drop = 0.22; p.ground = false; p.vy = -3; }

    const y0 = p.y, was = p.ground;
    if (p.ground && p.on) p.x += p.on.vx || 0;
    p.x = clamp(p.x + p.vx * DT, -EDGE + 0.4, EDGE - 0.4);
    p.y += p.vy * DT; p.ground = false;
    if (p.vy <= 0) for (const g of S.ground) {
      const [a, b] = span(g);
      if (!g.alive || p.x < a - 0.3 || p.x > b + 0.3 || (p.drop > 0 && !g.floor)) continue;
      if (y0 >= g.y - 0.05 && p.y <= g.y) {
        p.y = g.y; if (!was && p.vy < -6) { p.land = 0.12; g.dip = 0.18; emit(S, 'land', { x: p.x, y: p.y }); }
        p.vy = 0; p.ground = true; p.on = g; p.air = 1; p.airDash = true; p.coyote = 0.1; if (g.floor) p.safeX = p.x; break;
      }
    }
    if (!p.ground) p.on = null;
    p.run += Math.abs(p.vx) * DT;
    if (p.y < -9 && S.over !== 'lose') {
      const free = S.titan.state === 'phase' || S.titan.state === 'dying';
      if (!free && p.pitSafe <= 0) { p.inv = 0; hurt(S, 0); }
      if (S.over !== 'lose') { p.x = floorNear(S, p.safeX, 1.2); p.y = 7; p.vx = 0; p.vy = 0; p.inv = Math.max(p.inv, 1.6); p.hurtT = 0; emit(S, 'respawn', { x: p.x, y: p.y }); }
    }

    if (inp.hit) p.atkBuf = 0.16;
    if (p.atkBuf > 0 && p.atkT <= 0.06 && p.hurtT <= 0 && p.dashT <= 0) {
      if (Math.abs(inp.mx) > 0.2) p.face = Math.sign(inp.mx);
      p.atkN = p.comboT > 0 ? (p.atkN + 1) % 3 : 0; p.atkT = p.atkN === 2 ? 0.36 : 0.27; p.atkLen = p.atkT; p.comboT = 0.6; p.atkBuf = 0; p.struck = new Set();
      emit(S, 'swing', { n: p.atkN });
    }
    if (p.atkT > 0) { p.atkT -= DT; const e = p.atkLen - p.atkT; if (e > 0.05 && e < 0.18) strike(S); }
  }

  function strike(S) {
    const p = S.player, T = S.titan, big = p.atkN === 2 ? 1.7 : 1;
    const x0 = p.x - 1 + (p.face > 0 ? 0 : -1.9), x1 = p.x + 1 + (p.face > 0 ? 1.9 : 0), y0 = p.y - 0.6, y1 = p.y + 3;
    const touch = (x, w, a, b) => x + w > x0 && x - w < x1 && b > y0 && a < y1;
    const fresh = o => !p.struck.has(o) && p.struck.add(o);
    for (const l of S.lanterns) if (l.state === 'fall' && touch(l.x, 0.9, l.y - 0.9, l.y + 0.9) && fresh(l)) {
      l.state = 'back'; l.t = 0; l.from = [l.x, l.y, l.z]; S.freeze = 6; if (p.vy < 3 && !p.ground) p.vy = 5; emit(S, 'parry', { x: l.x, y: l.y });
    }
    for (const h of T.hands) if (h.open && touch(h.x, 2, h.y, h.y + 3) && fresh(h)) {
      h.flash = 0.12; damage(S, DMG.hand * big, GUARD.hand * big, { x: lerp(p.x, h.x, 0.7), y: Math.max(h.y + 1, p.y + 1), big: big > 1 });
      if (!p.ground) p.vy = Math.max(p.vy, 2.5);
    }
    if (T.state === 'stagger' && T.drop > 0.8 && touch(T.headX, 3.6, 0, 6) && fresh(T)) {
      damage(S, DMG.head * big, 0, { x: lerp(p.x, T.headX, 0.6), y: p.y + 1.3, big: big > 1, crit: true });
      if (!p.ground) p.vy = Math.max(p.vy, 2.5);
    }
  }

  function damage(S, hp, guard, at) {
    const T = S.titan;
    if (T.state === 'phase' || T.state === 'dying' || S.over) return;
    const floor = S.phase === 1 ? T.maxHp * 2 / 3 : S.phase === 2 ? T.maxHp / 3 : 0;
    T.hp = Math.max(floor, T.hp - hp); T.flash = 0.1; S.freeze = Math.max(S.freeze, at.big ? 6 : 3);
    emit(S, 'hit', Object.assign({ dmg: Math.round(hp) }, at));
    if (T.hp <= floor) return void setBrain(S, S.phase === 3 ? dying(S) : nextPhase(S));
    if (guard && T.state !== 'stagger') { T.guard = Math.max(0, T.guard - guard); if (T.guard <= 0) setBrain(S, stagger(S)); }
  }

  /* ---------- titan ----------
   * Every attack is a generator that advances one tick per yield. Order inside each is always
   * the same: show where it will land, lock, strike, leave an opening. */
  function setBrain(S, gen) {
    const T = S.titan;
    S.marks.length = 0; S.beam = null; S.waves.length = 0; T.jawTo = 0; T.rattle = 0;
    for (const l of S.lanterns) if (l.state !== 'back') { l.state = 'gone'; emit(S, 'pop', { x: l.x, y: l.y }); }
    for (const h of T.hands) rest(h);
    T.brain = gen;
  }
  function rest(h) { h.open = h.hot = false; h.tx = h.side * 10; h.ty = 0; h.tz = -4.4; h.k = 4; h.rollTo = 0; h.fistTo = 0; }
  function* wait(sec, tick) { for (let t = 0; t < sec; t += DT) { if (tick) tick(t / sec); yield; } }
  const pace = S => S.mode.pace * (1 + (S.phase - 1) * 0.07);
  function mark(S, m) { m.t = 0; m.lock = 0; S.marks.push(m); return m; }
  const unmark = (S, m) => { const i = S.marks.indexOf(m); if (i >= 0) S.marks.splice(i, 1); };

  function* brain(S) {
    const T = S.titan;
    T.state = 'intro'; yield* wait(0.9);
    T.jawTo = 1; emit(S, 'roar', {}); yield* wait(1.3); T.jawTo = 0; yield* wait(0.5);
    yield* fight(S);
  }
  const DECK = {
    1: ['slam', 'low', 'lanterns', 'slam', 'high'],
    2: ['slam2', 'beam', 'lanterns', 'roots', 'high', 'slam2'],
    3: ['clap', 'slam3', 'beam', 'lanterns', 'roots', 'clap'],
  };
  function* fight(S) {
    const T = S.titan; T.state = 'fight';
    if (!T.bag.length && S.phase === 1 && !T.last) T.bag = ['lanterns', 'low', 'slam'];
    for (;;) {
      if (!T.bag.length) { T.bag = DECK[S.phase].slice(); for (let i = T.bag.length - 1; i > 0; i--) { const j = Math.floor(S.rand() * (i + 1)); [T.bag[i], T.bag[j]] = [T.bag[j], T.bag[i]]; } }
      let a = T.bag.pop(); if (a === T.last && T.bag.length) { T.bag.unshift(a); a = T.bag.pop(); }
      T.last = a; emit(S, 'attack', { name: a });
      yield* ATTACKS[a](S);
      for (const h of T.hands) rest(h);
      yield* wait([0, 0.95, 0.75, 0.55][S.phase] / S.mode.pace);
    }
  }

  const ATTACKS = {
    slam: S => slam(S, 1), slam2: S => slam(S, 2), slam3: S => slam(S, 3),
    low: S => sweep(S, 0, 2.1), high: S => sweep(S, 2.6, 8.8),
    lanterns, beam, roots, clap,
  };

  function* slam(S, n) {
    const T = S.titan, p = S.player; let prev = null;
    for (let i = 0; i < n; i++) {
      const aim = () => { const u = under(S, p.x, p.y + 1); return u && !u.floor && !S.ground.some(g => g.floor && g.alive && p.x > g.x0 && p.x < g.x1) ? { x: u.cx + u.dx, y: u.y } : { x: floorNear(S, p.x, 1), y: 0 }; };
      let a = aim();
      const h = prev ? T.hands[prev.side < 0 ? 1 : 0] : T.hands[a.x < 0 ? 0 : 1];
      h.k = 7; h.fistTo = 1; h.tz = -1.7;
      const m = mark(S, { kind: 'col', x: a.x, w: 2.2, y0: a.y, y1: 11 });
      emit(S, 'warn', {});
      yield* wait((i ? 0.62 : 0.95) / pace(S), () => { a = aim(); m.x += clamp(a.x - m.x, -0.17, 0.17); m.y0 = a.y; h.tx = m.x; h.ty = 10.5; });
      m.lock = 1; h.k = 14; h.ty = 12; emit(S, 'lock', {}); yield* wait(0.36 / S.mode.pace);
      const y1 = m.y0; h.x = m.x; h.hot = true;
      for (let y = h.y; y > y1; y -= 1.45) { h.y = h.ty = y; if (hits(p, h.x, 2, y, y + 4)) hurt(S, Math.sign(p.x - h.x) || 1); yield; }
      h.y = h.ty = y1; h.hot = false; unmark(S, m);
      if (hits(p, h.x, 2, y1, y1 + 2.4)) hurt(S, Math.sign(p.x - h.x) || 1);
      emit(S, 'slam', { x: h.x, y: y1 });
      if (y1 === 0) for (const d of [-1, 1]) S.waves.push({ x: h.x + d * 1.8, d, v: 8.2 * S.mode.pace, t: 0 });
      h.open = true;
      if (i === n - 1) { yield* wait(2.5 * S.mode.open); }
      else yield* wait(0.45);
      if (prev && prev !== h) rest(prev);
      prev = h; if (i < n - 1) setTimeoutSim(S, 0.9, () => { if (prev === h || h.ty === y1) rest(h); });
    }
  }

  function* sweep(S, y0, y1) {
    const T = S.titan, p = S.player, side = S.rand() < 0.5 ? -1 : 1, h = T.hands[side < 0 ? 0 : 1], low = y0 === 0;
    const m = mark(S, { kind: 'lane', x0: -EDGE, x1: EDGE, y0, y1, dir: -side });
    h.k = 5; h.tx = side * 15; h.ty = low ? 0 : 4.6; h.tz = -1; h.rollTo = side * 1.45; emit(S, 'warn', {});
    yield* wait(1.05 / pace(S)); m.lock = 1; emit(S, 'lock', {}); yield* wait(0.3 / S.mode.pace);
    emit(S, 'whoosh', {}); h.hot = true;
    for (let x = h.x; side * x > -11.5; x -= side * 0.52 * S.mode.pace) { h.x = h.tx = x; if (hits(p, x, 1.6, y0, y1)) hurt(S, -side); yield; }
    h.hot = false; unmark(S, m); h.tx = h.x = -side * 9.8; h.rollTo = 0; h.fistTo = 0.4;
    if (low && S.phase === 1) { h.ty = 0; h.open = true; emit(S, 'slam', { x: h.x, y: 0, soft: true }); yield* wait(1.8 * S.mode.open); }
    else yield* wait(0.3);
  }

  function* lanterns(S) {
    const T = S.titan, p = S.player, n = 3 + S.phase;
    T.rattle = 1; emit(S, 'rattle', {}); yield* wait(0.7);
    for (let i = 0; i < n; i++) {
      let x = i % 2 === 0 ? p.x : clamp(p.x + (S.rand() < 0.5 ? -1 : 1) * (3 + S.rand() * 4), -11, 11);
      const lim = S.phase === 3 ? 8.6 : 12; x = clamp(x, -lim, lim);
      const g = under(S, x, 20), y = g ? g.y : -9;
      S.lanterns.push({ state: 'drift', x, y: 15, z: -11, sx: x * 0.7, tx: x, land: y, t: 0, g, m: mark(S, { kind: 'spot', x, w: 1.6, y0: Math.max(y, 0), y1: 9, soft: true }) });
      yield* wait(0.55 / pace(S));
    }
    T.rattle = 0;
    while (S.lanterns.some(l => l.state === 'drift' || l.state === 'fall')) yield;
  }

  function* beam(S) {
    const T = S.titan, p = S.player; let dir = p.x > 0 ? 1 : -1;
    const m = mark(S, { kind: 'lane', x0: -EDGE, x1: EDGE, y0: 0, y1: 2.1, dir, fire: true });
    T.jawTo = 1; emit(S, 'charge', {}); yield* wait(1.25 / pace(S)); m.lock = 1; emit(S, 'lock', {}); yield* wait(0.25);
    for (let pass = 0; pass < (S.phase === 3 ? 2 : 1); pass++) {
      S.beam = { x: -dir * EDGE, y: 0, t: 0 }; emit(S, 'beam', {});
      while (S.beam.x * dir < EDGE) { S.beam.x += dir * 0.24 * S.mode.pace; S.beam.t += DT; if (hits(p, S.beam.x, 1.1, -1, 2.1)) hurt(S, dir); yield; }
      S.beam = null; dir = -dir; m.dir = dir; if (S.phase === 3 && !pass) yield* wait(0.55);
    }
    unmark(S, m); T.jawTo = 0.25; emit(S, 'pant', {});
    /* Out of breath: the head hangs low enough to hit from the wall. */
    const h = T.hands[p.x < 0 ? 0 : 1]; h.tx = floorNear(S, h.side * 6, 1.5); h.tz = -1.7; h.fistTo = 0.5; h.k = 8;
    yield* wait(0.45); h.open = true; emit(S, 'slam', { x: h.x, y: 0, soft: true }); yield* wait(1.9 * S.mode.open); T.jawTo = 0;
  }

  function* roots(S) {
    const p = S.player, T = S.titan, n = 4 + S.phase; for (const h of T.hands) h.fistTo = 1; emit(S, 'rumble', {});
    yield* wait(0.4);
    for (let i = 0; i < n; i++) {
      const x = floorNear(S, p.x + p.vx * 0.18, 0.6), m = mark(S, { kind: 'spot', x, w: 0.95, y0: 0, y1: 3.4 });
      S.spikes.push({ x, t: -0.72 / pace(S), m }); emit(S, 'tick', {});
      yield* wait(0.48 / pace(S));
    }
    yield* wait(1.1);
  }

  function* clap(S) {
    const T = S.titan, p = S.player;
    const ms = [-1, 1].map(d => mark(S, { kind: 'lane', x0: d < 0 ? -EDGE : 0, x1: d < 0 ? 0 : EDGE, y0: 0, y1: 3.9, dir: -d }));
    for (const h of T.hands) { h.k = 5; h.tx = h.side * 15; h.ty = 0.4; h.tz = -1; h.rollTo = h.side * 1.45; } emit(S, 'warn', {});
    yield* wait(1.35 / pace(S)); for (const m of ms) m.lock = 1; emit(S, 'lock', {}); yield* wait(0.32);
    emit(S, 'whoosh', {});
    for (let d = Math.abs(T.hands[0].x); d > 2; d -= 0.62 * S.mode.pace) { for (const h of T.hands) { h.hot = true; h.x = h.tx = h.side * d; if (hits(p, h.x, 1.7, 0, 3.9)) hurt(S, -h.side); } yield; }
    for (const m of ms) unmark(S, m);
    emit(S, 'slam', { x: 0, y: 2 });
    for (const h of T.hands) { h.hot = false; h.open = true; h.tx = h.side * 5.2; h.ty = 0; h.rollTo = 0; h.fistTo = 0.4; h.k = 6; }
    yield* wait(2.9 * S.mode.open);
  }

  const dropHeart = (S, x) => S.hearts.push({ x, y: 9, land: 2.9, t: 0 });
  function* stagger(S) {
    const T = S.titan; T.state = 'stagger'; emit(S, 'break', {}); S.freeze = 14; T.jawTo = 0.6;
    yield* wait(0.35); T.headX = S.player.x < 0 ? -3.8 : 3.8; T.dropTo = 1;
    yield* wait(0.55); emit(S, 'slam', { x: T.headX, y: 0 });
    yield* wait(5.2 * S.mode.open);
    T.dropTo = 0; T.jawTo = 0; T.guard = 100; emit(S, 'rise', {});
    if (S.modeName === 'casual' && S.player.hp < S.player.maxHp) dropHeart(S, T.headX < 0 ? -7.4 : 7.4);
    yield* wait(0.9);
    yield* fight(S);
  }

  function* nextPhase(S) {
    const T = S.titan; T.state = 'phase'; emit(S, 'phase', { n: S.phase + 1 }); T.dropTo = 0; S.freeze = 10;
    for (const h of T.hands) { h.ty = 8; h.tz = -3; h.tx = h.side * 9; h.k = 5; h.fistTo = 1; }
    yield* wait(1.0); T.jawTo = 1; emit(S, 'roar', {}); yield* wait(1.0);
    for (const h of T.hands) { h.ty = 0; h.k = 22; } yield* wait(0.16);
    S.phase++; breakGround(S, S.phase); emit(S, 'slam', { x: 0, y: 0 }); emit(S, 'crumble', {});
    T.jawTo = 0; T.guard = 100; T.bag = []; T.last = 'x'; T.headX = 0;
    dropHeart(S, S.phase === 2 ? -7.4 : 7.4); if (S.modeName === 'casual') dropHeart(S, S.phase === 2 ? 7.4 : -7.4);
    for (const h of T.hands) rest(h); yield* wait(1.5);
    yield* fight(S);
  }

  function* dying(S) {
    const T = S.titan; T.state = 'dying'; S.over = 'win'; S.freeze = 22; T.jawTo = 1; T.dropTo = 0; emit(S, 'dying', {});
    for (const h of T.hands) { h.ty = 7; h.tz = -4; h.k = 2; }
    yield* wait(2.2); emit(S, 'freed', {}); T.jawTo = 0.5;
    for (const h of T.hands) { h.ty = -14; h.k = 0.7; }
    yield* wait(4, k => { T.sink = k * k * 26; }); emit(S, 'win', {});
    for (;;) yield;
  }

  /* ---------- things in flight ---------- */
  const timers = new WeakMap();
  function setTimeoutSim(S, sec, fn) { if (!timers.has(S)) timers.set(S, []); timers.get(S).push({ t: sec, fn, brain: S.titan.brain }); }

  function moveThings(S) {
    const p = S.player, T = S.titan;
    const list = timers.get(S); if (list) for (let i = list.length - 1; i >= 0; i--) { const q = list[i]; if ((q.t -= DT) <= 0) { list.splice(i, 1); if (q.brain === T.brain) q.fn(); } }
    for (const m of S.marks) m.t += DT;
    for (const w of S.waves) {
      w.t += DT; w.x += w.d * w.v * DT * Math.min(1, w.t / 0.26);
      const g = S.ground.find(g => g.floor && g.alive && w.x >= g.x0 && w.x <= g.x1);
      if (!g) w.dead = true; else if (w.t > 0.26 && hits(p, w.x, 0.45, 0, 0.95) && hurt(S, w.d)) w.dead = true;
    }
    S.waves = S.waves.filter(w => !w.dead);

    for (const l of S.lanterns) {
      l.t += DT;
      if (l.state === 'drift') { const k = Math.min(1, l.t / 0.8); l.x = lerp(l.sx, l.tx, k); l.y = lerp(15, 11, k); l.z = lerp(-11, 0, k); if (k >= 1) l.state = 'fall'; }
      else if (l.state === 'fall') {
        l.y -= (4.6 + S.phase * 0.5) * S.mode.pace * DT; if (l.g) l.x = l.tx + (l.g.dx || 0);
        l.m.x = l.x;
        const touch = Math.abs(p.x - l.x) < 0.95 && l.y - 0.7 < p.y + 1.5 && l.y + 0.7 > p.y && p.inv <= 0 && p.atkT <= 0;
        if (l.y <= Math.max(l.land, l.g && !l.g.alive ? -9 : l.land) + 0.6 || touch) {
          l.state = 'gone'; if (l.y > -5) { emit(S, 'boom', { x: l.x, y: l.y }); if (Math.abs(p.x - l.x) < 1.6 && Math.abs(p.y + 0.7 - l.y) < 1.7) hurt(S, Math.sign(p.x - l.x) || 1); }
        }
      } else if (l.state === 'back') {
        const k = l.t / 0.55; l.x = lerp(l.from[0], T.headX, k); l.y = lerp(l.from[1], 11, k) + Math.sin(k * 3.14) * 2; l.z = lerp(l.from[2], -9, k);
        if (k >= 1) { l.state = 'gone'; emit(S, 'boom', { x: l.x, y: l.y, z: -9, back: true }); damage(S, DMG.lantern, GUARD.lantern, { x: l.x, y: 11, z: -9, big: true }); }
      }
      if (l.state === 'gone' || l.state === 'back') unmark(S, l.m);
    }
    S.lanterns = S.lanterns.filter(l => l.state !== 'gone');

    for (const s of S.spikes) {
      const b = s.t; s.t += DT;
      if (b < 0 && s.t >= 0) { unmark(S, s.m); emit(S, 'spike', { x: s.x, y: 0 }); }
      if (s.t > 0 && s.t < 0.3 && hits(p, s.x, 0.7, 0, 2.6)) hurt(S, Math.sign(p.x - s.x) || 1);
    }
    S.spikes = S.spikes.filter(s => s.t < 0.75);

    for (const h of S.hearts) {
      h.t += DT; h.y = Math.max(h.land + 0.7, h.y - 4 * DT);
      if (Math.abs(p.x - h.x) < 1.1 && Math.abs(p.y + 0.8 - h.y) < 1.5) { h.dead = true; if (p.hp < p.maxHp) p.hp++; emit(S, 'heart', { x: h.x, y: h.y }); }
    }
    S.hearts = S.hearts.filter(h => !h.dead);

    for (const g of S.ground) {
      if (g.fall > 0) g.fall += DT;
      g.dip = Math.max(0, g.dip - DT);
      if (g.id === 6 && S.phase === 3) { g.swing = (g.swing || 0) + DT; const d = Math.sin(g.swing * 0.75) * 2.6; g.vx = d - g.dx; g.dx = d; } else g.vx = 0;
    }
    for (const h of T.hands) {
      const k = Math.min(1, h.k * DT);
      if (!h.hot) { h.x += (h.tx - h.x) * k; h.y += (h.ty - h.y) * k; h.z += (h.tz - h.z) * k; }
      h.roll += (h.rollTo - h.roll) * Math.min(1, 8 * DT); h.fist += (h.fistTo - h.fist) * Math.min(1, 9 * DT); h.flash = Math.max(0, h.flash - DT);
    }
    T.drop += clamp(T.dropTo - T.drop, -DT / 0.8, DT / 0.42); T.jaw += (T.jawTo - T.jaw) * 0.12; T.flash = Math.max(0, T.flash - DT);
    T.lean += (clamp(p.x / 13, -1, 1) - T.lean) * 0.03;
    if (T.state !== 'stagger' && T.drop <= 0) T.headX *= 0.95;
  }

  /* inp: mx (-1..1), down, downHeldFor, jump, jumpHeld, hit, dash. jump, hit and dash are true on the tick they are pressed. */
  function step(S, inp) {
    if (inp.jump) S.player.buf = 0.14;
    if (inp.dash) S.player.dashBuf = 0.14;
    if (S.freeze > 0) { S.freeze--; if (inp.hit) S.player.atkBuf = 0.16; return; }
    S.t += DT; if (!S.over && S.titan.state !== 'intro') S.time += DT;
    movePlayer(S, inp);
    if (S.over !== 'lose') S.titan.brain.next();
    moveThings(S);
  }

  function grade(S) {
    const bad = S.hitsTaken + S.continues * 4 + Math.max(0, Math.floor((S.time - 150) / 45));
    return bad <= 1 ? 'S' : bad <= 4 ? 'A' : bad <= 8 ? 'B' : bad <= 14 ? 'C' : 'D';
  }
  HH.Sim = { create, step, grade, under, span, MODES, DT, R, EDGE };
})(globalThis.HH = globalThis.HH || {});
