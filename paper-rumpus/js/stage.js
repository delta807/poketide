// The paper theatre: draws the scene and acts out the events that table.js reports.
(function () {
  const PR = window.PR, St = PR.stage = {}, { S, F, L, E } = PR.art;
  const DISPLAY = '"Bowlby One",Impact,sans-serif', BODY = '"Nunito Sans",system-ui,sans-serif';
  const SIDE = PR.SIDE = [{ color: '#ff7a3d', deep: '#8c2f0c' }, { color: '#5a55cf', deep: '#2c2880' }];
  const CREAM = '#fff6e3', INK = '#3a1428';
  let cv, c, w = 0, h = 0, dpr = 1, u = 1, spread = 1, back = null, table = null;
  let T = 0, speed = 1, frozen = 0, shake = 0, bounce = 0;
  let tweens = [], bits = [], extras = [];
  const actors = new Map(), light = { x: 0, a: 0 };
  const calm = () => St.calm;
  const rnd = (a, b) => a + Math.random() * (b - a), mix = (a, b, k) => a + (b - a) * k, dir = side => side ? -1 : 1;

  // ---------- time ----------
  const ease = { out: k => 1 - (1 - k) ** 3, in: k => k * k * k, io: k => k < .5 ? 2 * k * k : 1 - 2 * (1 - k) ** 2, back: k => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2, line: k => k };
  const tween = (ms, fn, e = 'out') => new Promise(done => tweens.push({ t: T, ms, fn, e: ease[e], done }));
  const wait = ms => tween(ms, () => { });
  const to = (o, goal, ms, e) => { const from = {}; for (const k in goal) from[k] = o[k]; return tween(ms, k => { for (const g in goal) o[g] = mix(from[g], goal[g], k); }, e); };
  const freeze = ms => { if (!calm()) frozen = Math.max(frozen, ms); };
  St.hurry = on => speed = on ? 3 : 1;
  St.step = ms => { // advance and draw one frame
    if (frozen > 0) { frozen -= ms * speed; } else {
      const dt = Math.min(ms, 50) * speed; T += dt;
      const run = tweens; tweens = [];
      for (const t of run) { const k = Math.min(1, (T - t.t) / t.ms); t.fn(t.e(k)); if (k < 1) tweens.push(t); else t.done(); }
      const d = dt / 1000;
      for (const b of bits) { b.vy += b.g * d; b.x += b.vx * d; b.y += b.vy * d; b.r += b.vr * d; b.life -= d; if (b.flutter) b.x += Math.sin(T / 130 + b.f) * 40 * d; }
      bits = bits.filter(b => b.life > 0 && b.y < h + 40);
      shake *= Math.exp(-dt / 90); bounce *= Math.exp(-dt / 260);
    }
    draw();
  };

  // ---------- places ----------
  St.resize = () => {
    const r = cv.getBoundingClientRect(); if (!r.width || !r.height) return;
    w = r.width; h = r.height; dpr = Math.min(2.5, window.devicePixelRatio || 1);
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    u = Math.max(.55, Math.min(w / 372, h / 415, 2.4)); spread = Math.max(1, Math.min(1.5, h / 415 / u));
    paintBack(); if (table) for (const a of actors.values()) Object.assign(a, place(a));
  };
  const floor = () => h - 90 * u;
  const frontX = side => w / 2 - dir(side) * Math.min(w * .25, 175 * u);
  const benchAt = (side, i) => { const gap = Math.min(w * .152, 92 * u), low = i < 3; return { x: w / 2 - dir(side) * (gap * (low ? .56 + i : 1.06 + (i - 3))), y: floor() - (low ? 176 : 240) * u * spread }; };
  function place(a) {
    const f = PR.find(table, a.uid); if (!f) return {};
    return f.front ? { x: frontX(f.side), y: floor(), sc: .98 * u * (1 + f.c.grown * .1), front: true } : { ...benchAt(f.side, f.i), sc: .43 * u * (1 + f.c.grown * .06), front: false };
  }
  function actor(uid) {
    let a = actors.get(uid); if (a) return a;
    const { side, c } = PR.find(table, uid);
    a = { uid, side, puppet: c.puppet, name: c.name || PR.CREATURES[c.puppet].name, hp: c.hp, max: c.max, states: c.states.slice(), ox: 0, oy: 0, rot: 0, sx: 1, sy: 1, m: 0, hurt: 0, flash: 0, alpha: 1, label: 1, ph: uid * 1.37 };
    Object.assign(a, place(a)); actors.set(uid, a); return a;
  }
  // Put everything exactly where the table says it is (after an undo, a reload, or an animation).
  St.sync = s => {
    table = s; const live = new Set(PR.everyone(s).map(x => x.uid));
    for (const uid of [...actors.keys()]) if (!live.has(uid)) actors.delete(uid);
    for (const x of PR.everyone(s)) { const a = actor(x.uid); Object.assign(a, { puppet: x.puppet, name: x.name || PR.CREATURES[x.puppet].name, hp: x.hp, max: x.max, states: x.states.slice(), ox: 0, oy: 0, rot: 0, sx: 1, sy: 1, m: 0, hurt: 0, flash: 0, alpha: 1, label: 1 }, place(a)); }
    light.x = frontX(s.cur); light.a = 1;
  };
  St.shown = () => [...actors.values()].map(a => ({ uid: a.uid, hp: a.hp }));
  St.at = (x, y) => { // what was tapped: a creature, or an empty front spot
    let best = null, bd = 1e9;
    for (const a of actors.values()) { const rx = 58 * a.sc, d = Math.hypot((x - a.x) / rx, (y - (a.y - 45 * a.sc)) / (62 * a.sc + (a.front ? 0 : 8))); if (d < 1.15 && d < bd) { bd = d; best = { uid: a.uid }; } }
    if (!best && table) for (const side of [0, 1]) if (!table.sides[side].front && Math.abs(x - frontX(side)) < 60 * u && Math.abs(y - floor() + 50 * u) < 70 * u) best = { empty: side };
    return best;
  };

  // ---------- scenery ----------
  function paintBack() {
    back = document.createElement('canvas'); back.width = cv.width; back.height = cv.height;
    const b = back.getContext('2d'); b.scale(dpr, dpr);
    const fl = floor(), hz = fl - 40 * u;
    const g = b.createLinearGradient(0, 0, 0, hz); g.addColorStop(0, '#3fb3b4'); g.addColorStop(1, '#c4ebd0'); b.fillStyle = g; b.fillRect(0, 0, w, h);
    b.fillStyle = 'rgba(255,255,255,.13)'; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283 + .1; b.beginPath(); b.moveTo(w / 2, hz); b.arc(w / 2, hz, w + h, a, a + .26); b.fill(); }
    const hill = (y, amp, n, col, ph) => { let d = `M-20 ${h}L-20 ${y}`; for (let i = 0; i <= n; i++) { const x0 = w * (i - .5) / n, x1 = w * (i + .5) / n; d += `Q${(x0 + x1) / 2} ${y - amp * (1.2 + Math.sin(i * 2.3 + ph))} ${x1} ${y}`; } S(b, d + `L${w + 20} ${h}Z`, col, 2.5); };
    hill(hz - 78 * u * spread, 60 * u, 4, '#8fd3b0', 0); hill(hz - 34 * u * spread, 46 * u, 5, '#5dbb94', 2);
    for (const side of [0, 1]) for (const row of [1, 0]) { // the bench balconies
      const n = row ? 2 : 3, gap = Math.min(w * .152, 92 * u), p0 = benchAt(side, row ? 3 : 0), p1 = benchAt(side, row ? 4 : n - 1), x0 = Math.min(p0.x, p1.x) - gap * .5, x1 = Math.max(p0.x, p1.x) + gap * .5, y = p0.y;
      b.fillStyle = 'rgba(60,20,40,.2)'; b.fillRect(x0 + 12, y + 14, x1 - x0 - 24, row ? 54 * u : hz - y);
      for (const x of [x0 + 10, x1 - 16]) S(b, `M${x} ${y}h7V${row ? y + 60 * u : hz + 6}h-7Z`, '#a8552f', 2);
      S(b, `M${x0} ${y - 3}H${x1}L${x1 - 4} ${y + 9 * u + 12}H${x0 + 4}Z`, SIDE[side].color, 2.5);
    }
    S(b, `M-20 ${hz + 14 * u}H${w + 20}V${h + 20}H-20Z`, '#c97b45', 3);
    b.strokeStyle = 'rgba(100,40,20,.35)'; b.lineWidth = 2; for (let i = -9; i <= 9; i++) { b.beginPath(); b.moveTo(w / 2 + i * w * .07, hz + 16 * u); b.lineTo(w / 2 + i * w * .15, h); b.stroke(); }
    // curtains and valance
    const cw = Math.max(10, Math.min(w * .05, 60 * u));
    for (const s of [0, 1]) { b.save(); if (s) { b.translate(w, 0); b.scale(-1, 1); } S(b, `M-20-10H${cw * 2.2}C${cw * 1.9} ${h * .3} ${cw} ${h * .42} ${cw * .5} ${h * .56}C${cw * 1.1} ${h * .7} ${cw * .9} ${h * .9} ${cw} ${h + 10}H-20Z`, '#d2342f', 3); F(b, `M${cw * .7}-10C${cw * .8} ${h * .25} ${cw * .5} ${h * .4} ${cw * .1} ${h * .55}L-5 ${h * .5}V-10Z`, '#a9222a'); S(b, `M-10 ${h * .55}L${cw * .8} ${h * .54}V${h * .575}L-10 ${h * .58}Z`, '#ffd23f', 1.5); b.restore(); }
  }
  function valance() {
    const n = Math.max(6, Math.round(w / 70)), vw = w / n; let d = `M-10-10H${w + 10}V30`; for (let i = n; i > 0; i--) d += `Q${(i - .5) * vw} ${58 + (i % 2) * 5} ${(i - 1) * vw} 30`;
    return d + 'H-10Z';
  }
  function clouds() {
    const y = Math.min(h * .2, 130);
    [[.2, .9, 0], [.52, 1.15, 2], [.83, .8, 4]].forEach(([fx, k, p]) => {
      const x = w * fx + Math.sin(T / 2600 + p) * 10, yy = y * (.75 + k * .3) + Math.sin(T / 1900 + p) * 4;
      c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(w * fx, 0); c.lineTo(x, yy - 14 * k * u); c.stroke();
      c.save(); c.translate(x, yy); c.scale(k * u, k * u); c.rotate(Math.sin(T / 1900 + p) * .04);
      if (p === 2) { c.rotate(T / 9000); S(c, sunPath, '#ffd23f', 2.5); F(c, E(0, 0, 15), '#ffe784'); } else S(c, 'M-34 10C-44-4-26-14-18-8C-14-24 10-24 14-10C26-18 42-4 34 10Z', '#fff', 0);
      c.restore();
    });
  }
  const sunPath = (() => { let d = ''; for (let i = 0; i < 24; i++) { const r = i % 2 ? 19 : 29, a = i / 24 * 6.283; d += (i ? 'L' : 'M') + (Math.cos(a) * r).toFixed(1) + ' ' + (Math.sin(a) * r).toFixed(1); } return d + 'Z'; })();
  const EARS = ['M-14 0C-16-24 16-24 14 0Z', 'M-14 0C-16-18-14-30-10-34L-4-20H4L10-34C14-30 16-18 14 0Z', 'M-15 0C-20-14-14-22-8-22C-8-40 0-40 0-23C0-40 8-40 8-22C14-22 20-14 15 0Z', 'M-14 0C-22-8-22-20-14-18C-10-26 10-26 14-18C22-20 22-8 14 0Z'];
  function audience() {
    const n = Math.max(7, Math.round(w / 46)), gap = w / n, au = Math.min(1.1, .3 + h / 800);
    for (let i = 0; i < n; i++) { const j = Math.abs(Math.sin(T / 110 + i * 1.9)) * bounce * 15 + Math.sin(T / 900 + i) * 1.5; c.save(); c.translate(gap * (i + .5), h + 5 - j); c.scale(1.25 * au, 1.05 * au); F(c, EARS[(i * 7) % 4], i % 2 ? '#4d1029' : '#3a0b20'); c.restore(); }
  }

  // ---------- creatures ----------
  const tmp = document.createElement('canvas'); tmp.width = tmp.height = 520;
  function drawActor(a) {
    const t = T / 1000 + a.ph, k = PR.CREATURES[a.puppet], asleep = a.states.includes('asleep');
    const br = 1 + Math.sin(t * (asleep ? 1.2 : 2.4)) * (asleep ? .035 : .018), dz = a.states.includes('dizzy') ? Math.sin(t * 3) * .07 : 0;
    c.save(); c.globalAlpha = a.alpha * .28; c.fillStyle = '#3a0b20'; const lift = Math.max(.3, 1 + a.oy / (260 * u)); c.beginPath(); c.ellipse(a.x + a.ox, a.y + 2, 46 * a.sc * k.size * lift * Math.abs(a.sx), 9 * a.sc * lift, 0, 0, 7); c.fill(); c.restore();
    c.save(); c.globalAlpha = a.alpha; c.translate(a.x + a.ox, a.y + a.oy);
    c.scale(dir(a.side) * a.sc * a.sx / br ** .5, a.sc * a.sy * br);
    if (a.rot || dz) { c.translate(0, -45); c.rotate(a.rot + dz); c.translate(0, 45); }
    const pose = { t: asleep ? t * .4 : t, m: a.m, hurt: Math.max(a.hurt, asleep ? .3 : 0) };
    if (a.flash > .02) {
      const g = tmp.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, 520, 520); g.setTransform(2, 0, 0, 2, 260, 440); PR.paint(g, a.puppet, pose);
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = `rgba(255,255,255,${a.flash})`; g.fillRect(0, 0, 520, 520); c.drawImage(tmp, -130, -220, 260, 260);
    } else PR.paint(c, a.puppet, pose);
    c.restore();
    a.states.forEach((s, i) => stateMark(s, a.x + a.ox + (i - (a.states.length - 1) / 2) * 20 * a.sc, a.y + a.oy - 125 * a.sc * k.size, Math.max(.5, a.sc / u) * u, t));
  }
  function stateMark(s, x, y, k, t) {
    c.save(); c.translate(x, y); c.scale(k, k);
    if (s === 'asleep') for (let i = 0; i < 2; i++) { const f = (t * .5 + i * .5) % 1; c.globalAlpha = 1 - f; text('Z', 8 + f * 12, -f * 22, 12 + f * 9, '#fff', INK); }
    if (s === 'dizzy') for (let i = 0; i < 3; i++) { const a = t * 3 + i * 2.1; c.save(); c.translate(Math.cos(a) * 24, Math.sin(a) * 7); F(c, 'M0-7l2 5 5 0-4 3 2 6-5-4-5 4 2-6-4-3 5 0Z', '#ffd23f'); c.restore(); }
    if (s === 'poisoned') for (let i = 0; i < 3; i++) { const f = (t * .6 + i / 3) % 1; c.globalAlpha = 1 - f; S(c, E(-14 + i * 14, 10 - f * 26, 4 + f * 3), '#9b4fd0', 1.5); }
    if (s === 'burning') for (let i = 0; i < 3; i++) { const f = Math.sin(t * 9 + i * 2) * .18; c.save(); c.translate(-14 + i * 14, 14); c.scale(1, 1 + f); S(c, 'M0 0C-9-2-8-11-3-15C-3-11 0-11 1-21C8-14 9-3 0 0Z', '#ff7a3d', 1.5); F(c, 'M0-1C-4-3-3-7 0-10C4-7 4-3 0-1Z', '#ffd23f'); c.restore(); }
    c.restore();
  }
  function text(s, x, y, size, col, edge, font = DISPLAY, align = 'center') {
    c.font = `${size}px ${font}`; c.textAlign = align; c.textBaseline = 'middle'; c.lineJoin = 'round';
    if (edge) { c.strokeStyle = edge; c.lineWidth = Math.max(3, size * .22); c.strokeText(s, x, y); } c.fillStyle = col; c.fillText(s, x, y);
  }
  const pill = (x, y, ww, hh, col) => { c.fillStyle = col; c.beginPath(); c.roundRect(x, y, ww, hh, hh / 2); c.fill(); };
  function drawLabel(a) {
    if (a.label < .02) return; c.save(); c.globalAlpha = a.label * a.alpha;
    const k = Math.max(0, a.hp / a.max), col = k > .5 ? '#3aa655' : k > .25 ? '#f0a020' : '#e0312f';
    if (a.front) {
      const ww = Math.min(w * .42, 170 * u), x = a.x - ww / 2, y = a.y + 12 * u, hh = Math.max(20, 21 * u);
      pill(x - 3, y - 3, ww + 6, hh + 6, CREAM); pill(x, y, ww, hh, '#5b2a3c'); if (k > 0) pill(x, y, Math.max(hh, ww * k), hh, col);
      text(`${Math.round(a.hp)} / ${a.max}`, a.x, y + hh / 2 + 1, Math.max(14, 14 * u), '#fff', 'rgba(40,8,30,.75)');
      c.font = `800 ${Math.max(14, 14 * u)}px ${BODY}`; let n = a.name; while (n.length > 3 && c.measureText(n).width > ww + 12) n = n.slice(0, -2) + '…';
      text(n, a.x, y + hh + 13 * u, Math.max(14, 14 * u), '#fff', '#5b2115', '800 ' + Math.max(14, 14 * u) + 'px ' + BODY);
    } else {
      const fs = Math.max(13, 13 * u), ww = fs * 2.9, hh = fs + 5; pill(a.x - ww / 2 - 2, a.y + 1, ww + 4, hh + 4, CREAM); pill(a.x - ww / 2, a.y + 3, ww, hh, '#5b2a3c'); if (k > 0) pill(a.x - ww / 2, a.y + 3, Math.max(hh, ww * k), hh, col);
      text(String(Math.round(a.hp)), a.x, a.y + 4 + hh / 2, fs, '#fff', 'rgba(40,8,30,.75)');
    }
    c.restore();
  }

  // ---------- one frame ----------
  function draw() {
    if (!back) return;
    c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(back, 0, 0); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    clouds();
    c.save(); if (shake > .3 && !calm()) c.translate(Math.sin(T / 11) * shake, Math.cos(T / 9) * shake * .7);
    const fy = floor();
    if (light.a > .01) { c.fillStyle = `rgba(255,246,200,${.26 * light.a})`; c.beginPath(); c.moveTo(light.x - 12, 0); c.lineTo(light.x + 12, 0); c.lineTo(light.x + 78 * u, fy + 4); c.ellipse(light.x, fy + 4, 78 * u, 15 * u, 0, 0, Math.PI); c.closePath(); c.fill(); }
    if (table) for (const s of [0, 1]) if (!table.sides[s].front && St.slots) { c.save(); c.setLineDash([7, 7]); c.lineWidth = 3; c.strokeStyle = CREAM; c.beginPath(); c.roundRect(frontX(s) - 40 * u, fy - 98 * u, 80 * u, 98 * u, 14); c.stroke(); c.restore(); text(table.sides[s].bench.length ? '?' : '+', frontX(s), fy - 48 * u, 38 * u, CREAM); }
    const list = [...actors.values()].sort((a, b) => a.front - b.front || a.y - b.y);
    for (const e of extras) if (e.under) e.draw();
    for (const a of list) if (!a.front) { drawActor(a); drawLabel(a); }
    for (const a of list) if (a.front && !a.top) drawActor(a);
    for (const a of list) if (a.front && a.top) drawActor(a);
    for (const e of extras) if (!e.under && !e.over) e.draw();
    for (const a of list) if (a.front) drawLabel(a);
    for (const b of bits) { c.save(); c.globalAlpha = Math.min(1, b.life / .25); c.translate(b.x, b.y); c.rotate(b.r); c.scale(b.s, b.s * (b.flutter ? Math.cos(T / 90 + b.f) : 1)); SHAPE[b.shape](b.col); c.restore(); }
    c.restore();
    audience(); S(c, valance(), '#d2342f', 3); c.fillStyle = '#ffd23f'; c.fillRect(0, 26, w, 4);
    for (const e of extras) if (e.over) e.draw();
  }
  const SHAPE = {
    bit: f => F(c, 'M-5-3H5V3H-5Z', f), leaf: f => F(c, 'M-8 0C-3-7 4-7 8 0C4 7-3 7-8 0Z', f), star: f => F(c, 'M0-9l2.6 6 6.4.4-5 4.200 1.700 6.400-5.700-3.600-5.700 3.600 1.700-6.400-5-4.200 6.400-.4Z', f),
    puff: f => { c.globalAlpha *= .8; F(c, E(0, 0, 12), f); }, drop: f => F(c, 'M0-9C6 0 6 7 0 7C-6 7-6 0 0-9Z', f), heart: f => F(c, 'M0 8C-14-2-8-12 0-5C8-12 14-2 0 8Z', f),
    note: f => { F(c, E(-3, 6, 5, 4), f); L(c, 'M1 5V-11L9-8', f, 2.5); }, cog: f => { F(c, 'M-2-9H2V-6L6-8L8-4L6-2H9V2H6L8 5L5 8L2 6V9H-2V6L-6 8L-8 4L-6 2H-9V-2H-6L-8-5L-5-8L-2-6Z', f); F(c, E(0, 0, 3), CREAM); },
  };
  function burst(x, y, n, shape, cols, o = {}) {
    if (calm()) n = Math.ceil(n / 3);
    for (let i = 0; i < n; i++) { const a = o.a !== undefined ? o.a + rnd(-1, 1) * (o.arc || .3) : rnd(0, 6.283), v = rnd(.3, 1) * (o.v || 260) * u; bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.up || 0) * u, g: (o.g ?? 520) * u, r: rnd(0, 6), vr: rnd(-8, 8), s: rnd(.6, 1.2) * (o.s || 1) * u, life: rnd(.5, 1) * (o.life || .9), col: cols[i % cols.length], shape, flutter: o.flutter, f: rnd(0, 6) }); }
  }
  const PARTY = ['#ffd23f', '#e8528d', '#3c9fe0', '#64c15a', '#ff7a3d', '#fff'];
  const BITS = { brass: ['cog', ['#ffd977', '#c4801d', '#e9a92f']], bloom: ['leaf', ['#64c15a', '#ff86b3', '#3f9b46']], gale: ['bit', ['#a6dcfa', '#fff', '#3c9fe0']] };
  function add(o) { extras.push(o); return () => { extras = extras.filter(e => e !== o); }; }
  // A drawing that lives for ms; draw gets progress 0..1
  async function show(ms, fn, o = {}) { let k = 0; const off = add({ ...o, draw: () => { c.save(); fn(k); c.restore(); } }); await tween(ms, v => k = v, 'line'); off(); }
  const mid = a => [a.x + a.ox, a.y + a.oy - 48 * a.sc * PR.CREATURES[a.puppet].size];
  const buzz = p => { if (window.PTMode && !window.PTMode.vibration) return; try { navigator.vibrate && navigator.vibrate(p); } catch { } };

  // ---------- being hit ----------
  function pop(a, str, col, size = 34) { const [x, y] = mid(a), k0 = a.front ? 1 : .62; show(950, k => { const p = Math.min(1, k * 6), s = (p < 1 ? .4 + p * .9 : 1.3 - Math.min(.3, (k - .166) * 3)) * k0; c.globalAlpha = k > .75 ? (1 - k) * 4 : 1; text(str, x, y - 26 * u - k * 34 * u, size * u * s, col, INK); }); }
  function impact(hit, by, big, last = true) {
    const a = actors.get(hit.uid); if (!a) return; const [x, y] = mid(a), [shape, cols] = BITS[by ? PR.CREATURES[by.puppet].troupe : 'gale'];
    PR.sound.play(big ? 'big' : 'hit'); buzz(big ? [40, 30, 60] : 25);
    freeze(big ? 120 : 65); shake = Math.max(shake, big ? 15 : 6); bounce = Math.max(bounce, big ? 1.3 : .6);
    burst(x, y, big ? 26 : 11, shape, cols, { v: big ? 430 : 300 });
    show(180, k => { c.translate(x, y); c.scale(1 + k * (big ? 2.4 : 1.4), 1 + k * (big ? 2.4 : 1.4)); c.globalAlpha = 1 - k; F(c, 'M0-34L8-12L30-20L16-2L34 12L11 12L6 34L-5 14L-28 24L-15 4L-34-8L-11-11Z', '#fff'); });
    a.flash = 1; tween(230, k => a.flash = 1 - k); a.hurt = 1; tween(620, k => a.hurt = 1 - k, 'in');
    const push = -dir(a.side) * (big ? 34 : 17) * a.sc; tween(420, k => { const q = Math.sin(k * Math.PI) * (1 - k * .3); a.ox = push * q; a.sx = 1 - .16 * q; a.sy = 1 + .1 * q; a.rot = -.16 * q; });
    if (last) { const from = a.hp; tween(430, k => a.hp = mix(from, hit.hp, k)); pop(a, hit.amt ? '-' + hit.amt : 'No damage', hit.amt ? '#ffe45c' : '#fff', hit.amt ? (big ? 46 : 35) : 20); }
  }
  const strike = (e, me, big, last) => e.hits.forEach(x => impact(x, me, big, last));

  // ---------- the moves ----------
  const MOVES = {
    async charge(e, me, t, mv) {
      const d = dir(me.side), slow = mv.slow ? 1.5 : 1, goal = t.x - me.x - d * 74 * u;
      to(me, { m: .3 }, 200); await to(me, { ox: -24 * d * u, sx: .88, sy: 1.06, rot: -.13 }, 230 * slow); PR.sound.play('whoosh');
      await to(me, { ox: goal, sx: 1.16, sy: .92, rot: .14, m: 1, oy: t.y - me.y }, 125 * slow, 'in'); strike(e, me, e.big, true);
      await wait(70); await to(me, { ox: 0, oy: 0, sx: 1, sy: 1, rot: 0, m: 0 }, 330, 'io');
    },
    async slam(e, me, t) {
      const x0 = me.ox, x1 = t.x - me.x - dir(me.side) * 26 * u, top = 210 * u;
      await to(me, { sy: .72, sx: 1.18 }, 220); PR.sound.play('whoosh');
      await tween(430, k => { me.ox = mix(x0, x1, k); me.oy = -Math.sin(Math.min(1, k * .62) * Math.PI / 2 * 1.02) * top * (k < .62 ? 1 : 1); me.sy = 1.12; me.sx = .92; me.rot = k * .25; }, 'out');
      await wait(90); const y0 = me.oy; me.m = 1; await tween(120, k => { me.oy = mix(y0, t.y - me.y - 10 * u, k); }, 'in'); me.sy = .66; me.sx = 1.28; me.rot = 0;
      strike(e, me, true, true); ring(t.x, floor()); await wait(120);
      const xa = me.ox; to(me, { sx: 1, sy: 1, m: 0 }, 300, 'back'); await tween(380, k => { me.ox = mix(xa, 0, k); me.oy = -Math.sin(k * Math.PI) * 70 * u; }, 'io'); me.oy = 0;
    },
    async jet(e, me, t, mv) {
      const d = dir(me.side), col = mv.shape === 'steam' ? ['#fff', '#eaf6f4', '#d3ebe8'] : ['#d8a45f', '#f0cf94', '#ff86b3'];
      await to(me, { sx: 1.12, sy: 1.1, rot: -.12, ox: -14 * d * u }, 380, 'io'); PR.sound.play('steam'); to(me, { m: 1, rot: .1, ox: 6 * d * u, sx: 1, sy: 1 }, 120);
      const [x0, y0] = mid(me); let n = 0;
      await tween(620, () => { if (n++ % 2) return; const [x1, y1] = mid(t), sx = x0 + d * 46 * u; bits.push({ x: sx, y: y0 - 12 * u, vx: (x1 - sx) / .34 * rnd(.9, 1.2), vy: (y1 - y0) / .34 + rnd(-70, 70) * u, g: -60, r: rnd(0, 6), vr: 2, s: rnd(.9, 2) * u, life: .42, col: col[n % 3], shape: 'puff', f: 0 }); t.ox = Math.sin(T / 14) * 3 * u; }, 'line');
      strike(e, me, true, true); burst(...mid(t), 14, 'puff', col, { v: 190, g: -90, s: 1.7 }); await to(me, { m: 0, rot: 0, ox: 0 }, 260);
    },
    async spin(e, me, t) {
      const d = dir(me.side); PR.sound.play('whoosh'); await tween(420, k => { me.rot = k * 12.56; me.oy = -Math.sin(k * 3.14) * 24 * u; me.m = k; }, 'in'); PR.sound.play('whoosh');
      await tween(190, k => { me.ox = mix(0, t.x - me.x - d * 60 * u, k); me.oy = k * (t.y - me.y); me.rot = k * 12.56; }, 'in'); strike(e, me, true, true);
      const x = me.ox, y = me.oy; await tween(520, k => { me.ox = mix(x, 0, k); me.oy = mix(y, 0, k) - Math.abs(Math.sin(k * 6.28)) * 40 * u * (1 - k); me.rot = -(1 - k) * 6.28; me.m = 1 - k; }, 'io'); me.rot = 0;
    },
    async slash(e, me, t) {
      const d = dir(me.side); await to(me, { ox: -30 * d * u, sx: .86, m: 1 }, 300); PR.sound.play('snip');
      me.top = 1; await to(me, { ox: t.x - me.x + d * 78 * u, oy: t.y - me.y, sx: 1.4, m: 0 }, 90, 'in'); const [x, y] = mid(t);
      show(420, k => { c.translate(x, y); c.strokeStyle = '#fff'; c.lineCap = 'round'; for (const [a, o] of [[-.7, 0], [.6, .12], [-.1, .24]]) { const q = Math.max(0, Math.min(1, (k - o) * 5)); c.lineWidth = 9 * u * (1 - k); c.save(); c.rotate(a); c.beginPath(); c.moveTo(-80 * u, 0); c.lineTo((-80 + 160 * q) * u, 0); c.stroke(); c.restore(); } });
      me.sx = 1; await wait(260); PR.sound.play('snip'); strike(e, me, true, true); await wait(240); await to(me, { ox: 0, oy: 0 }, 330, 'io'); me.top = 0;
    },
    async waves(e, me, t, mv) {
      const n = mv.pulses || 3, d = dir(me.side), bell = mv.shape === 'ring';
      for (let i = 0; i < n; i++) {
        await to(me, { sx: .92, sy: 1.08 }, 110); me.m = 1; PR.sound.play(bell ? 'bell' : 'honk'); to(me, { sx: 1.1, sy: .94 }, 90); const [x, y] = mid(me);
        show(430, k => { c.globalAlpha = 1 - k; c.strokeStyle = bell ? '#ffd23f' : '#fff'; c.lineWidth = 8 * u * (1 - k * .5); for (const o of [0, 26]) { c.beginPath(); c.arc(x + d * 20 * u, y, (30 + k * 210 + o) * u, d > 0 ? -.55 : 3.14 - .55, d > 0 ? .55 : 3.14 + .55); c.stroke(); } });
        if (!bell) for (let j = 0; j < 4; j++) bits.push({ x: x + d * 40 * u, y: y - 20 * u, vx: (t.x - x) / .4 * rnd(.8, 1.1), vy: rnd(-90, 90) * u, g: 0, r: 0, vr: rnd(-3, 3), s: rnd(1, 1.7) * u, life: .45, col: PARTY[j], shape: 'note', flutter: 0, f: 0 });
        await wait(260); strike(e, me, e.big && i === n - 1, i === n - 1); to(me, { m: 0, sx: 1, sy: 1 }, 120); await wait(130);
      }
    },
    async vines(e, me, t) {
      await to(me, { sy: .8, sx: 1.1, m: .5 }, 260); PR.sound.play('whoosh'); to(me, { sy: 1.06, sx: 1, m: 1 }, 200); let g = 0;
      const off = add({ draw: () => { for (const [o, s] of [[-34, 1], [0, -1], [32, 1]]) { let d = ''; for (let i = 0; i <= 26 * g; i++) { const y = -i * 4.2, x = o * (1 - i / 34) + Math.sin(i * .55 + s) * 20 * s; d += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1); } if (!d) continue; c.save(); c.translate(t.x + t.ox, t.y + 4); c.scale(t.sc, t.sc); L(c, d, CREAM, 11); L(c, d, s > 0 ? '#3f9b46' : '#64c15a', 8); c.restore(); } } });
      await tween(420, k => g = k); await to(t, { sx: .74, sy: 1.12, hurt: .6 }, 260, 'in'); strike(e, me, true, true); await wait(300); to(me, { m: 0, sy: 1 }, 200); await tween(240, k => g = 1 - k); off();
    },
    async bite(e, me, t, mv) {
      const d = dir(me.side), goal = t.x - me.x - d * 92 * u;
      for (let i = 0; i < mv.hits; i++) { await to(me, { ox: goal - 34 * d * u, m: .2, sx: .92, rot: -.08 }, i ? 130 : 260, 'io'); me.m = 1; PR.sound.play('whoosh'); await to(me, { ox: goal, sx: 1.12, rot: .12 }, 90, 'in'); me.m = 0; strike(e, me, e.big && i === mv.hits - 1, i === mv.hits - 1); await wait(110); }
      await to(me, { ox: 0, sx: 1, rot: 0, m: 0 }, 340, 'io');
    },
    async loop(e, me, t) {
      const d = dir(me.side), r = 78 * u; PR.sound.play('wind'); me.m = .4;
      await tween(720, k => { const a = k * 6.283; me.ox = Math.sin(a) * r * d + k * 40 * d * u; me.oy = -(1 - Math.cos(a)) * r; me.rot = -a; if (Math.random() < .5) bits.push({ x: me.x + me.ox, y: me.y + me.oy - 50 * u, vx: 0, vy: 0, g: 30, r: 0, vr: 3, s: u, life: .6, col: PARTY[(k * 20 | 0) % 6], shape: 'bit', flutter: 1, f: k * 9 }); }, 'io');
      me.m = 1; await to(me, { ox: t.x - me.x - d * 56 * u, oy: t.y - me.y - 8 * u, rot: -6.283 + .3 }, 130, 'in'); me.rot += 6.283; strike(e, me, true, true); await wait(90); await to(me, { ox: 0, oy: 0, rot: 0, m: 0 }, 400, 'io');
    },
    async rain(e, me, t) {
      await to(me, { oy: -46 * u, m: 1 }, 320); let k0 = 0; const [tx, ty] = mid(t), y = ty - 120 * u;
      const off = add({ draw: () => { c.save(); c.translate(tx, y); c.scale(1.9 * k0 * u, 1.9 * k0 * u); S(c, 'M-40 12C-52-4-32-16-22-9C-16-28 12-28 16-12C30-20 50-4 40 12Z', '#6f7fb8', 2.5); F(c, 'M4 2l-9 13h7l-5 12 14-16h-7l6-9Z', '#ffd23f'); c.restore(); } });
      await tween(260, k => k0 = k, 'back'); PR.sound.play('rain'); let n = 0;
      await tween(700, () => { if (n++ % 2 === 0) bits.push({ x: tx + rnd(-64, 64) * u, y: y + 18 * u, vx: 0, vy: 420 * u, g: 700 * u, r: 0, vr: 0, s: rnd(.8, 1.3) * u, life: .3, col: ['#3c9fe0', '#a6dcfa'][n % 2], shape: 'drop', f: 0 }); t.sy = .96; }, 'line');
      strike(e, me, true, true); await tween(200, k => k0 = 1 - k); off(); await to(me, { oy: 0, m: 0 }, 300, 'io');
    },
    async whirl(e, me, t) {
      const d = dir(me.side); let x = me.x + d * 40 * u, y = me.y, g = 0; await to(me, { sx: .86, sy: 1.1, m: .3 }, 260); PR.sound.play('wind'); to(me, { sx: 1.1, sy: 1, m: 1 }, 160);
      const off = add({ draw: () => { for (let i = 0; i < 9; i++) { const yy = y - i * 19 * u * g, r = (14 + i * 7.5) * u * g, o = Math.sin(T / 90 + i * .8) * 7 * u; c.strokeStyle = i % 2 ? '#fff' : '#8ed0f5'; c.lineWidth = 9 * u; c.lineCap = 'round'; c.beginPath(); c.ellipse(x + o, yy, r, r * .3, 0, T / 90 + i, T / 90 + i + 4.6); c.stroke(); } } });
      await tween(240, k => g = k); await tween(480, k => { x = mix(me.x + d * 40 * u, t.x, k); y = mix(me.y, t.y, k); }, 'io');
      await tween(560, k => { t.sx = Math.cos(k * 25); t.oy = -Math.sin(k * 3.14) * 80 * u; t.hurt = 1; }, 'line'); t.sx = 1; t.oy = 0; strike(e, me, true, true); await tween(220, k => g = 1 - k); off(); await to(me, { sx: 1, m: 0 }, 200);
    },
  };
  const ring = (x, y) => show(380, k => { c.globalAlpha = 1 - k; c.strokeStyle = '#fff'; c.lineWidth = 9 * u * (1 - k); c.beginPath(); c.ellipse(x, y, (30 + k * 130) * u, (7 + k * 26) * u, 0, 0, 7); c.stroke(); });

  // The close-up before a big move.
  async function cutIn(me, title) {
    const k = PR.TROUPES[PR.CREATURES[me.puppet].troupe], d = dir(me.side), H = Math.min(h * .44, 250 * u), y = h * .48, sz = H / 150; let p = 0, q = 0;
    PR.sound.play('whoosh');
    const off = add({ over: 1, draw: () => {
      c.save(); c.globalAlpha = .45 * p; c.fillStyle = '#2a0618'; c.fillRect(0, 0, w, h); c.globalAlpha = 1;
      c.translate(w / 2 + (1 - p) * -d * w * 1.2 + q * d * w * 1.3, y); c.rotate(-.06 * d);
      c.fillStyle = CREAM; c.fillRect(-w, -H / 2 - 6, w * 2, H + 12); c.fillStyle = k.color; c.fillRect(-w, -H / 2, w * 2, H);
      c.beginPath(); c.rect(-w, -H / 2, w * 2, H); c.clip(); c.fillStyle = 'rgba(255,255,255,.25)'; for (let i = 0; i < 9; i++) { const x = ((i * 157 - T * .9 * d) % (w * 1.6) + w * 1.6) % (w * 1.6) - w * .8; c.fillRect(x, -H / 2 + ((i * 53) % H), 130 * u, 5 * u); }
      c.save(); c.translate(-d * w * .2, H * .62); c.scale(d * sz * 1.35, sz * 1.35); PR.paint(c, me.puppet, { t: T / 1000, m: .6, hurt: 0 }); c.restore();
      const words = title.split(' '), size = Math.min(40 * u, w * .4 / Math.max(...words.map(x => x.length)) * 1.45); words.forEach((s, i) => text(s, d * w * .23, (i - (words.length - 1) / 2) * size * 1.12, size, '#fff', k.deep)); c.restore();
    } });
    await tween(calm() ? 1 : 170, v => p = v); await wait(calm() ? 700 : 560); await tween(calm() ? 1 : 150, v => q = v, 'in'); off();
  }
  const banner = (str, col, ms = 1000) => show(ms, k => { const p = Math.min(1, k * 7), o = Math.max(0, k * 7 - 6); c.translate(w / 2, h * .27); c.scale(1, p * (1 - o)); const size = Math.min(27 * u, w / str.length * 1.35); c.font = `${size}px ${DISPLAY}`; const ww = c.measureText(str).width + 50 * u; S(c, `M${-ww / 2} ${-23 * u}H${ww / 2}L${ww / 2 - 12 * u} 0L${ww / 2} ${23 * u}H${-ww / 2}L${-ww / 2 + 12 * u} 0Z`, col, 3); text(str, 0, 1, size, '#fff', 'rgba(40,8,30,.5)'); }, { over: 1 });
  St.banner = banner;

  // ---------- acting out events ----------
  const ACT = {
    async enter(e) {
      const a = actor(e.uid), k = PR.CREATURES[a.puppet]; a.label = 0; a.sy = 0; a.sx = 1.3; PR.sound.play('pop');
      const [shape, cols] = BITS[k.troupe]; burst(a.x, a.y - 8, a.front ? 20 : 9, shape, cols, { a: -1.57, arc: 1.2, v: 330 }); burst(a.x, a.y, 8, 'puff', ['#fff'], { v: 110, g: -40, s: a.front ? 1.3 : .7, life: .5 });
      bounce = Math.max(bounce, .7); await tween(420, q => { a.sy = q; a.sx = 1.3 - .3 * q; }, 'back'); a.m = 1; tween(420, q => a.m = 1 - q); if (a.front) banner(a.name, SIDE[a.side].color, 900); await to(a, { label: 1 }, 200); await wait(180);
    },
    async attack(e) {
      const me = actors.get(e.uid), t = actors.get((e.hits[0] || {}).uid) || me, mv = PR.CREATURES[me.puppet][e.big ? 'big' : 'quick'];
      if (!e.hits.length) return ACT.bow(me);
      if (e.big) await cutIn(me, mv.name); else banner(mv.name, SIDE[me.side].color, 800);
      const helpers = [...actors.values()].filter(a => a.side === me.side && !a.front && a !== me); helpers.forEach((a, i) => tween(420, k => { a.oy = -Math.abs(Math.sin(k * 6.283)) * 15 * u; a.m = Math.sin(k * 3.14); }, 'line').then(() => a.oy = 0));
      me.top = 1; await MOVES[mv.fx](e, me, t, mv); me.top = 0; await wait(260);
    },
    async bow(me) { PR.sound.play('cheer'); bounce = 1; await to(me, { rot: .5, sy: .92 }, 280); await wait(260); await to(me, { rot: 0, sy: 1 }, 240); },
    async hit(e) { strike(e, null, false, true); await wait(560); },
    async heal(e) { const a = actors.get(e.uid), from = a.hp; PR.sound.play('heal'); burst(...mid(a), 12, 'heart', ['#ff86b3', '#fff', '#e8385f'], { up: 120, v: 130, g: -120, s: 1.1 }); pop(a, e.amt ? '+' + e.amt : 'Full', '#b6ffb0', 34); tween(400, k => { a.hp = mix(from, e.hp, k); a.sy = 1 + Math.sin(k * 3.14) * .1; }); await wait(600); },
    async state(e) { const a = actors.get(e.uid); a.states = e.on ? [...a.states, e.state] : a.states.filter(x => x !== e.state); if (e.on) { PR.sound.play('honk'); pop(a, PR.STATES[e.state], '#fff', 22); await tween(420, k => a.rot = Math.sin(k * 18) * .12 * (1 - k)); a.rot = 0; } },
    async swap(e) {
      PR.sound.play('whoosh'); const up = actors.get(e.up), dn = e.down && actors.get(e.down), hop = async a => { const o = { x: a.x, y: a.y, sc: a.sc }, g = place(a); a.label = 0; a.front = g.front; if (!g.front) a.states = []; await tween(460, k => { a.x = mix(o.x, g.x, k); a.y = mix(o.y, g.y, k); a.sc = mix(o.sc, g.sc, k); a.oy = -Math.sin(k * 3.14) * 60 * u; a.rot = (1 - k) * -.3; }, 'io'); a.oy = a.rot = 0; burst(a.x, a.y, 6, 'puff', ['#fff'], { v: 90, g: -30, s: .8, life: .4 }); to(a, { label: 1 }, 180); };
      for (const a of actors.values()) if (a !== up && a !== dn && a.side === e.side && !a.front) to(a, place(a), 300, 'io'); // the bench closes up
      await Promise.all([hop(up), dn && hop(dn)]); await wait(160);
    },
    async grow(e) {
      const a = actors.get(e.uid), { c: n } = PR.find(table, e.uid); PR.sound.play('heal'); shake = 5; tween(560, k => { a.sx = 1 + Math.sin(k * 40) * .1; a.flash = k; }, 'in'); await wait(570);
      Object.assign(a, { puppet: n.puppet, name: n.name || PR.CREATURES[n.puppet].name, hp: n.hp, max: n.max, states: [] }); const g = place(a); PR.sound.play('big'); burst(...mid(a), 30, 'star', PARTY, { v: 420 }); bounce = 1.2; banner(a.name, SIDE[a.side].color, 1000);
      const s0 = a.sc; await tween(420, k => { a.sc = mix(s0 * .7, g.sc, k); a.flash = Math.max(0, 1 - k); a.sx = 1; }, 'back'); await wait(300);
    },
    async leave(e) { const a = actors.get(e.uid); PR.sound.play('whoosh'); a.label = 0; await to(a, { oy: -h, rot: .5 }, 460, 'in'); actors.delete(e.uid); reseat(a.side); },
    async ko(e) { // a cardboard cut-out falling flat
      const a = actors.get(e.uid); if (!a) return; await wait(180); PR.sound.play('ko'); a.hurt = 1; to(a, { label: 0 }, 200); await to(a, { rot: .16 }, 260, 'io');
      await tween(300, k => { a.sy = 1 - .94 * k; a.sx = 1 + .2 * k; a.rot = .16 * (1 - k); a.hurt = 1; }, 'in'); shake = 11; bounce = 1.5; buzz(70); burst(a.x, a.y, 16, 'puff', ['#fff', '#f2dcc0'], { v: 210, g: -20, s: 1.2, life: .6, a: -1.57, arc: 1.6 }); ring(a.x, a.y);
      await wait(360); await to(a, { ox: -dir(a.side) * w * .7, alpha: 0 }, 300, 'in'); actors.delete(e.uid); reseat(a.side);
    },
    async score(e) { St.onScore && St.onScore(e); if (e.n > 0) { PR.sound.play('cheer'); bounce = 1.6; burst(e.side ? w * .85 : w * .15, 50, 18, 'star', ['#ffd23f', '#fff'], { v: 200, a: 1.57, arc: 1.3 }); } await wait(420); },
    async turn(e) { PR.sound.play('turn'); St.onTurn && St.onTurn(e); banner(table.names[e.side], SIDE[e.side].color, 950); await to(light, { x: frontX(e.side) }, 460, 'io'); },
    async win(e) { PR.sound.play('win'); bounce = 3; banner(table.names[e.side] + ' wins!', SIDE[e.side].color, 3200); for (let i = 0; i < 5; i++) { for (const x of [0, w]) burst(x, h * .7, 22, 'bit', PARTY, { a: x ? -2.1 : -1.05, arc: .45, v: 900, g: 520, flutter: 1, life: 2.6 }); const f = table.sides[e.side].front, a = f && actors.get(f.uid); if (a) tween(420, k => a.oy = -Math.sin(k * 3.14) * 50 * u, 'line'); await wait(520); } },
    async card(e) {
      const id = e.id, d = dir(e.side), pic = document.createElement('canvas'), H = Math.min(h * .4, 230 * u), W = H * .72; PR.portrait(pic, id, 160, 160); PR.sound.play(id === 'drumroll' ? 'drum' : 'whoosh'); let p = 0, q = 0, fl = 0;
      const off = add({ over: 1, draw: () => { c.save(); c.translate(mix(d > 0 ? -W : w + W, w / 2, p), h * .47 - q * h * .2); c.rotate((1 - p) * -.6 * d); const s = 1 - q * .6; c.scale(s * Math.cos(fl), s); c.globalAlpha = 1 - q; S(c, `M${-W / 2} ${-H / 2}h${W}v${H}h${-W}Z`, CREAM, 0); if (Math.cos(fl) > 0) { c.drawImage(pic, -W / 2 + 7 * u, -H / 2 + 7 * u, W - 14 * u, W - 14 * u); text(PR.CARDS[id].name, 0, H / 2 - (H - W) / 2 - 1, Math.min(21 * u, W / PR.CARDS[id].name.length * 1.3), INK); } else F(c, `M${-W / 2 + 7} ${-H / 2 + 7}h${W - 14}v${H - 14}h${-W + 14}Z`, SIDE[e.side].color); c.restore(); } });
      tween(420, k => fl = (1 - k) * 6.283); await tween(420, k => p = k, 'back'); await wait(520); tween(260, k => q = k, 'in').then(off);
      const mine = table.sides[e.side].front, foe = table.sides[1 - e.side].front, a = mine && actors.get(mine.uid), b = foe && actors.get(foe.uid);
      if (id === 'confetti') { PR.sound.play('cheer'); bounce = 2; for (const x of [0, w]) burst(x, h * .75, 34, 'bit', PARTY, { a: x ? -2.1 : -1.05, arc: .4, v: 860, flutter: 1, life: 2 }); }
      if (id === 'cocoa' && a) { PR.sound.play('heal'); burst(...mid(a), 16, 'heart', ['#ff86b3', '#fff', '#e8385f'], { up: 120, v: 150, g: -110 }); }
      if (id === 'drumroll' && a) { burst(...mid(a), 16, 'star', ['#ffd23f', '#fff'], { v: 260 }); await tween(420, k => a.oy = -Math.abs(Math.sin(k * 6.283)) * 34 * u, 'line'); a.oy = 0; }
      if (id === 'cardboard' && a) { PR.sound.play('pop'); burst(...mid(a), 14, 'cog', ['#ffd977', '#e9a92f', '#fff'], { v: 240 }); }
      if (id === 'encore') { PR.sound.play('pop'); burst(w / 2, h * .3, 18, 'bit', PARTY, { v: 300, s: 2, flutter: 1, life: 1.4 }); }
      if (id === 'pie' && b) { const x0 = a ? mid(a)[0] : w / 2, y0 = a ? mid(a)[1] : h * .4, [x1, y1] = mid(b); await show(360, k => { c.translate(mix(x0, x1, k), mix(y0, y1, k) - Math.sin(k * 3.14) * 90 * u + 20 * u); c.rotate(k * 6 * d); c.scale(.7 * u, .7 * u); PR.trickArt.pie(c); }); PR.sound.play('hit'); shake = 6; bounce = 1.4; b.hurt = 1; tween(900, k => b.hurt = 1 - k, 'in'); burst(x1, y1, 24, 'puff', ['#fffdf6', '#f6ead0'], { v: 230, g: 300, s: .8 }); }
      await wait(560);
    },
    async coin(e) { PR.sound.play('coin'); await show(1900, k => { const f = Math.min(1, k / .55), up = Math.sin(f * 3.14) * h * .32, a = f * 25.13 + (e.heads ? 0 : 3.1416), cs = Math.cos(a); c.translate(w / 2, h * .5 - up); c.save(); c.scale(1.5 * u, 1.5 * u * Math.max(.08, Math.abs(cs))); S(c, E(0, 0, 38), '#ffd23f'); F(c, E(0, 0, 30), cs > 0 ? '#ffe784' : '#e2a22e'); if (cs > 0) F(c, 'M0-22l6 14 15 1-12 10 4 15-13-8-13 8 4-15-12-10 15-1Z', '#e8528d'); else L(c, 'M-14-14L14 14M14-14L-14 14', '#8a4b12', 8); c.restore(); if (f >= 1) text(e.heads ? 'Heads!' : 'Tails!', 0, 88 * u, 36 * u, '#fff', INK); }, { over: 1 }); },
    async die(e) { PR.sound.play('drum'); await show(1800, k => { const f = Math.min(1, k / .5), n = f < 1 ? 1 + (T / 70 | 0) % 6 : e.n, B = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, 1], [-1, 1], [1, -1]], 5: [[-1, -1], [1, 1], [-1, 1], [1, -1], [0, 0]], 6: [[-1, -1], [1, 1], [-1, 1], [1, -1], [-1, 0], [1, 0]] }[n]; c.translate(mix(-60, w / 2, f), h * .5 - Math.abs(Math.sin(f * 9.42)) * 90 * u * (1 - f)); c.rotate((1 - f) * 12); c.scale(1.7 * u, 1.7 * u); S(c, 'M-24-32H24Q32-32 32-24V24Q32 32 24 32H-24Q-32 32-32 24V-24Q-32-32-24-32Z', '#fff'); for (const [x, y] of B) F(c, E(x * 17, y * 17, 6), INK); }, { over: 1 }); },
  };
  const reseat = side => { for (const a of actors.values()) if (a.side === side && !a.front) to(a, place(a), 280, 'io'); };

  // Runs a list of events one after another. `s` is the table after all of them.
  St.run = async (s, events) => { table = s; for (const e of events) await ACT[e.e](e); St.sync(s); speed = 1; };
  St.init = canvas => {
    cv = canvas; c = cv.getContext('2d'); St.calm = window.PTMode ? window.PTMode.calm : matchMedia('(prefers-reduced-motion: reduce)').matches; St.resize(); new ResizeObserver(St.resize).observe(cv);
    if (!St.manual) { let was = 0; const loop = t => { St.step(was ? t - was : 16); was = t; requestAnimationFrame(loop); }; requestAnimationFrame(loop); }
  };
})();
