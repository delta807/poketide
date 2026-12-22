/* Turns the state of the fight into a picture. Reads the simulation, never changes it. */
(function (HH) {
  const { M, V, clamp, lerp } = HH, { arcM, arcP } = HH, PI = Math.PI;
  const LAMP = [1.5, 0.55, 0.14], RUNE = [1.6, 0.42, 0.12];
  const SKIES = [
    { top: [0.10, 0.22, 0.25], mid: [0.42, 0.52, 0.40], low: [0.93, 0.74, 0.36], fog: [0.60, 0.62, 0.42], amb: [0.40, 0.46, 0.48], sunC: [0.72, 0.62, 0.42] },
    { top: [0.12, 0.13, 0.24], mid: [0.48, 0.34, 0.36], low: [0.98, 0.56, 0.28], fog: [0.62, 0.42, 0.34], amb: [0.42, 0.40, 0.48], sunC: [0.80, 0.52, 0.34] },
    { top: [0.13, 0.03, 0.10], mid: [0.44, 0.09, 0.13], low: [0.96, 0.33, 0.17], fog: [0.44, 0.13, 0.14], amb: [0.44, 0.34, 0.42], sunC: [0.90, 0.42, 0.30] },
    { top: [0.20, 0.42, 0.58], mid: [0.62, 0.74, 0.72], low: [0.92, 0.72, 0.44], fog: [0.74, 0.82, 0.70], amb: [0.56, 0.58, 0.60], sunC: [0.70, 0.62, 0.48] },
  ];

  HH.createView = (canvas) => {
    const G = HH.GL.create(canvas); if (!G) return null;
    const T = HH.paintTextures(G), X = HH.buildModels(G);
    const env = JSON.parse(JSON.stringify(SKIES[0])), cam = { x: 0, y: 0, eye: [0, 5, 30], at: [0, 8, 0], fov: 1 };
    let shake = 0, flash = 0, parts = [], ghosts = [], time = 0, scarf = null, lampsLeft = 1, freed = 0, title = 1;

    const spark = (p, n, o) => { for (let i = 0; i < n; i++) { const a = Math.random() * PI * 2, u = Math.random() * 2 - 1, s = (o.v || 6) * (0.4 + Math.random()), k = Math.sqrt(1 - u * u); parts.push({ p: p.slice(), v: [Math.cos(a) * k * s, (u * 0.7 + (o.up || 0.3)) * s, Math.sin(a) * k * s], g: o.g ?? 14, t: 0, life: (o.life || 0.5) * (0.6 + Math.random() * 0.7), s: (o.s || 0.25) * (0.6 + Math.random() * 0.8), c: o.c, kind: o.kind ?? 4, add: o.add ?? true, grow: o.grow || 0 }); } if (parts.length > 420) parts.splice(0, parts.length - 420); };
    const DUST = [0.80, 0.74, 0.56], FIRE = [1, 0.5, 0.15], HOT = [1, 0.85, 0.5];

    function event(e) {
      const p = e.x !== undefined ? arcP(e.x, e.y, (e.z ?? 0.6)) : null;
      switch (e.type) {
        case 'jump': case 'land': spark(p, 5, { c: DUST, kind: 1, add: false, v: 2.4, g: 1, life: 0.35, s: 0.32, grow: 1.5 }); break;
        case 'jump2': parts.push({ p, v: [0, -1, 0], g: 0, t: 0, life: 0.28, s: 0.35, c: HOT, kind: 2, add: true, grow: 4 }); break;
        case 'dash': spark(p, 5, { c: DUST, kind: 1, add: false, v: 2, g: 0, life: 0.3, s: 0.3, grow: 1.4 }); break;
        case 'hit': spark(p, e.big ? 16 : 9, { c: HOT, v: e.big ? 12 : 8, s: 0.32 }); parts.push({ p, v: [0, 0, 0], g: 0, t: 0, life: 0.13, s: e.big ? 2.4 : 1.5, c: [1, 0.95, 0.8], kind: 4, add: true, grow: 0 }); shake = Math.max(shake, e.big ? 0.32 : 0.14); break;
        case 'parry': spark(p, 20, { c: HOT, v: 11, s: 0.35 }); parts.push({ p, v: [0, 0, 0], g: 0, t: 0, life: 0.3, s: 0.8, c: HOT, kind: 2, add: true, grow: 9 }); shake = Math.max(shake, 0.35); break;
        case 'slam': spark(p, e.soft ? 8 : 24, { c: DUST, kind: 1, add: false, v: e.soft ? 4 : 9, g: 6, life: 0.7, s: 0.6, grow: 1.6, up: 0.5 }); shake = Math.max(shake, e.soft ? 0.3 : 0.9); if (!e.soft) parts.push({ p, v: [0, 0, 0], g: 0, t: 0, life: 0.3, s: 1, c: HOT, kind: 2, add: true, grow: 16 }); break;
        case 'boom': spark(p, 18, { c: FIRE, v: 9, kind: 1, s: 0.5, life: 0.5, grow: 0.8 }); parts.push({ p, v: [0, 0, 0], g: 0, t: 0, life: 0.2, s: 1.6, c: HOT, kind: 1, add: true, grow: 6 }); shake = Math.max(shake, e.back ? 0.7 : 0.45); break;
        case 'pop': spark(p, 5, { c: FIRE, v: 3 }); break;
        case 'spike': spark(p, 12, { c: DUST, kind: 1, add: false, v: 6, g: 8, s: 0.4, up: 0.8 }); shake = Math.max(shake, 0.25); break;
        case 'hurt': spark(p, 14, { c: [1, 0.3, 0.25], v: 9, s: 0.35 }); shake = Math.max(shake, 0.7); flash = 0.35; break;
        case 'heart': case 'respawn': spark(p, 14, { c: e.type === 'heart' ? [1, 0.4, 0.45] : HOT, v: 5, g: -3, life: 0.7 }); break;
        case 'roar': shake = Math.max(shake, 1.1); break;
        case 'break': shake = 1; flash = 0.5; spark(arcP(0, 11, -8), 40, { c: HOT, v: 18, s: 0.7, life: 0.9 }); break;
        case 'crumble': shake = 1.5; break;
        case 'dying': shake = 1.4; flash = 0.8; break;
        case 'freed': freed = 0.001; break;
      }
    }

    function update(S, dt, mode) {
      time += dt; shake = Math.max(0, shake - dt * (shake > 0.8 ? 1.6 : 1.1)); flash = Math.max(0, flash - dt * 1.8);
      for (const p of parts) { p.t += dt; p.v[1] -= p.g * dt; p.p = V.add(p.p, V.mul(p.v, dt)); p.s += p.grow * dt; }
      parts = parts.filter(p => p.t < p.life);
      const sky = SKIES[S.over === 'win' ? 3 : S.phase - 1], k = 1 - Math.exp(-dt * 0.9);
      for (const n in sky) env[n] = V.lerp(env[n], sky[n], k);
      if (freed) { freed += dt; if (Math.random() < dt * 26) parts.push({ p: arcP((Math.random() - 0.5) * 34, -2 + Math.random() * 12, -14 + Math.random() * 14), v: [(Math.random() - 0.5), 2 + Math.random() * 2, 0], g: -0.4, t: 0, life: 5, s: 0.35, c: LAMP.map(v => v / 1.6), kind: 1, add: true, grow: 0 }); }
      title += ((mode === 'title' ? 1 : 0) - title) * (1 - Math.exp(-dt * 2.6));
      const p = S.player; cam.x += (p.x - cam.x) * (1 - Math.exp(-dt * 5)); cam.y += (p.y - cam.y) * (1 - Math.exp(-dt * 3));
      if (p.dashT > 0 && Math.random() < 0.7) ghosts.push({ x: p.x, y: p.y, f: p.face, t: 0 });
      for (const g of ghosts) g.t += dt; ghosts = ghosts.filter(g => g.t < 0.22);
      const head = arcP(p.x - p.face * 0.1, p.y + 0.95, -0.05);
      if (!scarf || V.dot(V.sub(scarf[0], head), V.sub(scarf[0], head)) > 25) scarf = Array.from({ length: 6 }, () => head.slice());
      scarf[0] = head;
      for (let i = 1; i < 6; i++) { let q = V.add(scarf[i], [Math.sin(time * 6 + i) * 0.35 * dt, (-2.4 + Math.sin(time * 9 + i * 1.3) * 2.2) * dt, -0.5 * dt]); const d = V.sub(q, scarf[i - 1]); scarf[i] = V.add(scarf[i - 1], V.mul(V.norm(d), Math.min(0.34, Math.hypot(...d)))); }
    }

    function camera(S) {
      const asp = G.w / G.h, tall = asp < 1.25, dist = tall ? 14.2 : 11.7, x = clamp(cam.x, -9.5, 9.5) * 0.94, up = clamp(cam.y, 0, 7);
      cam.fov = tall ? lerp(1.16, 0.98, clamp((asp - 0.7) / 0.55, 0, 1)) : 0.96;
      const drop = S.titan.drop;
      let eye = arcP(x, 5.3 + up * 0.5, dist), at = arcP(x * 0.9, (tall ? 6.6 : 5.5) + up * 0.5 - drop * 1.2, -6);
      let e2 = arcP(Math.sin(time * 0.16) * 9, 2.6, 8.5), a2 = arcP(Math.sin(time * 0.16) * 4, 12.2, -10);
      if (!tall) { const side = V.norm(V.cross(V.sub(a2, e2), [0, 1, 0])); a2 = V.add(V.add(a2, V.mul(side, -7.5)), [0, -1, 0]); }
      eye = V.lerp(eye, e2, title); at = V.lerp(at, a2, title);
      const s = view.calm ? 0 : shake * shake * 0.42; at = V.add(at, [Math.sin(time * 71) * s, Math.sin(time * 87 + 1) * s, 0]); eye = V.add(eye, [0, Math.sin(time * 63) * s * 0.5, 0]);
      cam.eye = eye; cam.at = at; env.sun = [0.42, 0.62, 0.66]; env.sunPos = [0.42, 0.24]; env.near = 17; env.far = 95; env.max = 0.86;
    }

    function drawTitan(S) {
      const t = S.titan, breathe = Math.sin(time * 1.3) * 0.25, root = M.mul(M.T(0, -t.sink + breathe - t.drop * 2.2, 0), M.RY(t.lean * 0.22), M.RX(t.drop * 0.16));
      const hit = t.flash > 0 ? { tint: [1, 0.9, 0.7, 0.45] } : null, pulse = 0.7 + Math.sin(time * (2 + S.phase * 1.6)) * 0.3, dead = S.over === 'win';
      G.draw(X.torso, root, T.hide, hit); G.draw(X.shag, root, T.hide, hit);
      const heart = dead ? [0.2, 0.18, 0.14] : V.mul(RUNE, pulse * (0.45 + S.phase * 0.2)); G.draw(X.heart, M.mul(root, M.T(0, 0.6, 7.7), M.S(0.95 + pulse * 0.08), M.T(0, -0.6, -7.7)), T.white, { emis: heart }); G.draw(X.ribs, root, T.bone, hit);
      const sh = [-1, 1].map(s => M.mul(root, M.T(s * 13.2, 6, 1.2), M.RZ(s * -0.12)));
      sh.forEach((m, i) => { G.draw(X.shoulder, m, T.hide, hit); G.draw(i ? X.grove : X.ruin, M.mul(m, M.T(i ? 0.4 : -0.6, 4.2, 0.4), M.S(1.05)), i ? T.leaf : T.stone); });

      /* head: hangs from the neck, or lies on the wall when it is stunned */
      const d = t.drop * t.drop * (3 - 2 * t.drop), up = M.pt(root, [0, 11.2, 5]);
      const down = arcP(t.headX * (t.drop > 0 ? 1 : 0), 2.3, -13.6), pos = V.lerp(V.add(up, [0, t.jaw * 0.6, 0]), down, d);
      const yaw = lerp(t.lean * 0.55 + Math.sin(time * 0.7) * 0.04, t.headX / 18, d), pitch = lerp(0.36 - t.jaw * 0.5 + Math.sin(time * 1.3) * 0.02, 0.05, d);
      const rat = t.rattle ? Math.sin(time * 38) * 0.09 : 0, head = M.mul(M.T(...pos), M.RY(yaw), M.RX(pitch), M.RZ(rat + Math.sin(time * 0.9) * 0.02), M.S(1.3));
      G.draw(X.neck, M.limb(M.pt(root, [0, 6, 1.5]), V.add(pos, [0, -0.4, -1]), 4.6, 4.2), T.hide, hit); G.draw(X.mane, M.mul(M.T(...V.lerp(pos, M.pt(root, [0, 9.6, 3]), 0.35)), M.RY(yaw), M.S(1.25)), T.hide, hit);
      G.draw(X.skull, head, T.bone, hit); G.draw(X.jaw, M.mul(head, M.T(0, -1.25, 0.4), M.RX(0.08 + t.jaw * 0.62), M.T(0, 0, 0)), T.bone, hit); G.draw(X.antlers, head, T.bone, hit);
      const blink = t.state === 'stagger' && t.drop > 0.5 ? 0.15 : 1; if (!dead || t.sink === 0) G.draw(X.eye, head, T.white, { emis: V.mul(LAMP, blink * (1 + t.jaw * 0.5)) });
      const open = t.state === 'stagger' && t.drop > 0.6; G.draw(X.crown, head, T.white, { emis: open ? V.mul([1.8, 1.3, 0.6], 0.6 + 0.4 * Math.sin(time * 14)) : V.mul(RUNE, 0.18 + (1 - t.guard / 100) * 0.7) });
      const eyeL = M.pt(head, [-2.72, 0.95, 3.9]), eyeR = M.pt(head, [2.72, 0.95, 3.9]); if (!dead) for (const e of [eyeL, eyeR]) glow(e, 1.5 * blink, LAMP, 0.4);
      if (open) glow(M.pt(head, [0, 3.2, 3]), 3.4 + Math.sin(time * 14) * 0.5, [1, 0.7, 0.3], 0.5);
      const lamps = S.over === 'win' && freed ? 0 : X.hooks.length;
      for (let i = 0; i < lamps; i++) { const h = M.pt(head, X.hooks[i]), sw = Math.sin(time * 1.7 + i * 2) * 0.16 + rat * 4 * Math.sin(i * 3 + time * 20); lantern(M.mul(M.T(h[0], h[1], h[2]), M.RZ(sw), M.RX(sw * 0.6), M.T(0, -1.9, 0), M.S(1.12)), 0.75 + Math.sin(time * 5 + i * 1.7) * 0.12); }
      cam.mouth = M.pt(head, [0, -1.7, 8]); cam.throat = M.pt(head, [0, -1.4, 5]);
      if (t.jaw > 0.5 && t.last === 'beam') glow(cam.mouth, 2 + t.jaw * 2 + Math.sin(time * 40) * 0.4, [1, 0.55, 0.2], 0.8);

      /* arms */
      t.hands.forEach((h, i) => {
        const s = h.side, hm = M.mul(arcM(h.x, h.y - (t.sink ? t.sink : 0), h.z), M.RY(-s * 0.18 * (h.z < -2 ? 1 : 0.4)), M.RZ(h.roll), M.S(1.12));
        const wrist = M.pt(hm, [0, 0.9, -2.2]), from = M.pt(sh[i], [s * 1.2, -0.6, 1.2]), mid = V.mul(V.add(wrist, from), 0.5), len = Math.hypot(...V.sub(wrist, from)), out = Math.sqrt(Math.max(3, 100 - len * len / 4));
        const elbow = V.add(mid, V.mul(V.norm([s * 1, 0.35, -0.25]), out)), o = h.flash > 0 ? { tint: [1, 0.95, 0.8, 0.7] } : hit;
        G.draw(X.upperArm, M.limb(from, elbow, 2.5), T.hide, hit); G.draw(X.elbow, M.mul(M.T(...elbow), M.RY(s * 0.7)), T.hide, hit); G.draw(X.foreArm, M.limb(elbow, wrist, 2.15), T.hide, hit);
        G.draw(X.palm, hm, T.hide, o); G.draw(X.rune, hm, T.white, { emis: h.open ? V.mul([1.8, 1.1, 0.4], 0.65 + 0.35 * Math.sin(time * 13)) : V.mul(RUNE, h.hot ? 1 : 0.35) });
        if (h.open) glow(M.pt(hm, [0, 2.7, 0.2]), 2.5 + Math.sin(time * 13) * 0.35, [1, 0.65, 0.25], 0.55);
        const curl = h.fist * 1.35 + 0.12 + Math.sin(time * 1.1 + i) * 0.04;
        for (let f = 0; f < 4; f++) { const m = M.mul(hm, M.T(-1.42 + f * 0.95, 0.85, 1.35), M.RY((f - 1.5) * 0.13), M.RX(curl * 0.75)); G.draw(X.finger, m, T.hide, o); G.draw(X.claw, M.mul(m, M.T(0, 0, 1.45), M.RX(curl)), T.hide, o); }
        const th = M.mul(hm, M.T(-s * 1.75, 0.7, -0.5), M.RY(-s * (0.8 - h.fist * 0.5)), M.RX(curl * 0.4)); G.draw(X.finger, th, T.hide, o); G.draw(X.claw, M.mul(th, M.T(0, 0, 1.4), M.RY(s * h.fist)), T.hide, o);
      });
    }

    /* Camera-facing glow. */
    let bx, by;
    const bill = (p, s, col, a, kind, add) => { const x = V.mul(bx, s), y = V.mul(by, s); G.quad(V.sub(V.sub(p, x), y), V.sub(V.add(p, x), y), V.add(V.add(p, x), y), V.add(V.sub(p, x), y), col, a, kind, add); };
    const glow = (p, s, col, a) => bill(p, s, col.map(v => Math.min(1, v)), a, 1, true);
    const lantern = (m, k, hot) => { G.draw(X.lanternBox, m, T.metal); G.draw(X.lanternGlow, m, T.paper, { emis: V.mul(LAMP, hot ? 0.75 : 0.4 * k) }); glow(M.pt(m, [0, 0, 0]), hot ? 2 : 1.7, LAMP, 0.3 * k); };

    function drawPim(x, y, face, p, ghost) {
      const o = ghost !== undefined ? { tint: [1, 0.75, 0.4, 0.8] } : p.hurtT > 0 ? { tint: [1, 0.3, 0.2, 0.55] } : null;
      const run = p.ground ? Math.min(1, Math.abs(p.vx) / 6) : 0, ph = p.run * 1.9, sq = p.land > 0 ? 1 - p.land * 1.8 : p.vy > 6 ? 1.1 : 1, dash = p.dashT > 0;
      const base = M.mul(arcM(x, y), M.RY(face * (dash ? 1.4 : 1.02)), M.S(1.12 * (2 - sq), 1.12 * sq, 1.12 * (2 - sq)));
      const bob = run ? Math.abs(Math.sin(ph)) * 0.09 : Math.sin(time * 2.4) * 0.02, body = M.mul(base, M.T(0, 0.52 + bob, 0), M.RX(dash ? 0.75 : run * 0.24));
      for (const s of [-1, 1]) G.draw(X.pLeg, M.mul(base, M.T(s * 0.15, 0.42 + bob * 0.5, 0), M.RX(p.ground ? Math.sin(ph + (s > 0 ? PI : 0)) * 0.95 * run : s * 0.55 - 0.2)), T.cloth, o);
      G.draw(X.pBody, body, T.cloth, o); G.draw(X.pScarf, M.mul(body, M.T(0, 0.62, 0)), T.cloth, o);
      G.draw(X.pHead, M.mul(body, M.T(0, 0.66, 0.02), M.RX(p.vy > 3 ? -0.25 : dash ? -0.5 : -0.12)), T.cloth, o);
      let sw = 2.5, tw = 0.35; if (p.atkT > 0) { const k = clamp((p.atkLen - p.atkT) / 0.15, 0, 1), e = 1 - (1 - k) ** 3; sw = p.atkN === 1 ? lerp(2.4, -0.7, e) : lerp(-2.4, p.atkN === 2 ? 2.4 : 1.7, e); }
      const arm = M.mul(body, M.T(0.36, 0.42, 0), p.atkT > 0 ? M.RX(sw) : M.mul(M.RX(-0.5 - run * Math.sin(ph) * 0.4), M.RZ(tw)));
      G.draw(X.pArm, p.atkT > 0 ? M.mul(arm, M.RX(PI)) : arm, T.cloth, o); G.draw(X.pArm, M.mul(body, M.T(-0.36, 0.42, 0), M.RX(Math.sin(ph) * run * 0.9 - 0.15), M.RZ(-0.3)), T.cloth, o);
      G.draw(X.hammer, p.atkT > 0 ? M.mul(arm, M.T(0, 0.35, 0), M.S(1.18)) : M.mul(arm, M.T(0, -0.35, 0), M.RX(-1.0), M.S(1.02)), T.metal, o);
      if (ghost === undefined && p.atkT > 0) { /* swing arc */
        const e = p.atkLen - p.atkT; if (e > 0.02 && e < 0.17) { const dir = p.atkN === 1 ? -1 : 1, big = p.atkN === 2 ? 1.25 : 1, a1 = lerp(-0.7, 2.5, clamp(e / 0.15, 0, 1)), c = [0, 1.05, 0];
          for (let i = 0; i < 6; i++) { const q = a => { const w = dir > 0 ? 1.57 - a + 0.5 : a - 0.7; return [Math.cos(w) * face, Math.sin(w)]; }, A = q(a1 - i * 0.24), B = q(a1 - (i + 1) * 0.24), P = ([cx, cy], r) => arcP(x + cx * r * big, y + c[1] + cy * r * big, 0.25); G.quad(P(A, 1.1), P(A, 2.35), P(B, 2.35), P(B, 1.1), i < 2 ? [1, 0.98, 0.85] : [1, 0.8, 0.45], 0.8 - i * 0.12, 0, true); } } }
    }

    const strip = (x0, x1, y, z0, z1, col, a, kind, add, uvk = 0) => { const n = Math.max(1, Math.ceil((x1 - x0) / 1.5)); for (let i = 0; i < n; i++) { const a0 = lerp(x0, x1, i / n), a1 = lerp(x0, x1, (i + 1) / n); G.quad(arcP(a0, y, z1), arcP(a1, y, z1), arcP(a1, y, z0), arcP(a0, y, z0), col, a, kind, add, [a0 * 0.8 + uvk, 0, a1 * 0.8 + uvk, 0]); } };
    const curtain = (x0, x1, y0, y1, col, a, kind, add, uvk = 0, top = 0) => { const n = Math.max(1, Math.ceil((x1 - x0) / 1.5)); for (let i = 0; i < n; i++) { const a0 = lerp(x0, x1, i / n), a1 = lerp(x0, x1, (i + 1) / n); G.quad(arcP(a0, y0, 0), arcP(a1, y0, 0), arcP(a1, y1, 0), arcP(a0, y1, 0), col, a, kind, add, [a0 * 0.8 + uvk, 0, a1 * 0.8 + uvk + top, 0]); } };

    function drawMarks(S) {
      for (const m of S.marks) {
        const hot = m.lock, blink = hot ? (Math.sin(time * 45) > 0 ? 0.62 : 0.4) : 0.36 + Math.sin(time * 9) * 0.07, c = hot ? [1, 0.12, 0.08] : [1, 0.42, 0.12], a = Math.min(1, m.t * 5);
        if (m.kind === 'col') { curtain(m.x - m.w, m.x + m.w, m.y0, 10, c, blink * 0.55 * a, 0, true); strip(m.x - m.w, m.x + m.w, m.y0 + 0.05, -1.7, 1.7, c, blink * 1.4 * a, 0, false); }
        else if (m.kind === 'lane') { const s = -time * m.dir * 2.4; curtain(m.x0, m.x1, m.y0, m.y1, c, blink * 0.8 * a, 3, true, s); strip(m.x0, m.x1, m.y0 + 0.06, -1.7, 1.7, c, blink * 1.2 * a, 3, false, s); if (m.y0 > 0) strip(m.x0, m.x1, m.y1, -0.2, 0.2, c, blink * a, 0, true); }
        else { const w = m.w, y = m.y0 + 0.07; for (const [k, kk, al] of [[1, 2, 0.95], [0.6, 1, 0.5]]) G.quad(arcP(m.x - w * k, y, w * k), arcP(m.x + w * k, y, w * k), arcP(m.x + w * k, y, -w * k), arcP(m.x - w * k, y, -w * k), c, al * a, kk, false); if (!m.soft) curtain(m.x - w * 0.8, m.x + w * 0.8, 0, 3.2, c, 0.28 * a, 0, true); }
      }
    }

    function draw(S) {
      camera(S); G.begin(cam, env);
      bx = V.norm(V.cross(V.sub(cam.at, cam.eye), [0, 1, 0])); by = V.norm(V.cross(bx, V.sub(cam.at, cam.eye)));
      G.draw(X.far, M.T(0, 0, 0), T.rock); drawTitan(S);
      for (const g of S.ground) {
        if (g.fall > 3) continue; const f = g.fall, sag = g.dip > 0 && !g.floor ? Math.sin(g.dip * 17) * 0.14 : 0;
        const y = g.y - sag - f * f * 13 + (g.floor ? 0 : Math.sin(time * 1.2 + g.id) * 0.05), m = M.mul(M.RY((g.cx + g.dx) / 18), f ? M.mul(M.T(0, y, 18), M.RZ(f * 0.35 * (g.id % 2 ? 1 : -1)), M.RX(f * 0.2), M.T(0, 0, -18)) : M.T(0, y, 0));
        G.draw(g.floor ? (g.half > 2.6 ? X.wall6 : X.wall5) : (g.id === 6 ? X.slab42 : X.slab4), m, T.slab);
      }
      for (const s of S.spikes) if (s.t > 0) { const k = s.t < 0.08 ? s.t / 0.08 : s.t > 0.45 ? Math.max(0, 1 - (s.t - 0.45) / 0.25) : 1; G.draw(X.spike, M.mul(arcM(s.x, -3.2 * (1 - k)), M.S(1.15)), T.bone); }
      for (const l of S.lanterns) if (l.state !== 'gone') { lantern(M.mul(arcM(l.x, l.y, l.z), M.RZ(l.state === 'back' ? l.t * 22 : Math.sin(l.t * 5) * 0.2), M.S(1.05)), 1.1, true); if (l.state === 'back') parts.push({ p: arcP(l.x, l.y, l.z), v: [0, 0, 0], g: 0, t: 0, life: 0.25, s: 0.7, c: FIRE, kind: 1, add: true, grow: -1.5 }); }
      for (const h of S.hearts) { const m = M.mul(arcM(h.x, h.y + Math.sin(time * 3) * 0.12), M.RY(time * 2.4)); G.draw(X.heartItem, m, T.white, { emis: [0.35, 0.02, 0.05] }); glow(M.pt(m, [0, 0, 0]), 1.3, [1, 0.3, 0.35], 0.35); }
      for (const w of S.waves) for (let i = 0; i < 4; i++) { const q = w.x - w.d * i * 0.42, hgt = 1.3 - i * 0.28; G.quad(arcP(q - 0.3, 0, 0.9), arcP(q + 0.3, 0, 0.9), arcP(q + w.d * 0.25, hgt, 0), arcP(q - 0.1, hgt * 0.8, 0), i ? [1, 0.45, 0.12] : [1, 0.85, 0.5], 0.85 - i * 0.18, 0, true); G.quad(arcP(q - 0.3, 0, -0.9), arcP(q + 0.3, 0, -0.9), arcP(q + w.d * 0.25, hgt, 0), arcP(q - 0.1, hgt * 0.8, 0), [1, 0.5, 0.15], 0.6 - i * 0.12, 0, true); }

      const p = S.player, y = HH.Sim.under(S, p.x, p.y + 0.1);
      if (title < 0.7) {
        if (y) { const s = 0.62 * clamp(1.25 - (p.y - y.y) * 0.12, 0.4, 1); G.quad(arcP(p.x - s, y.y + 0.09, s), arcP(p.x + s, y.y + 0.09, s), arcP(p.x + s, y.y + 0.09, -s), arcP(p.x - s, y.y + 0.09, -s), [0.02, 0.02, 0.05], 0.62, 1, false); }
        for (const g of ghosts) drawPim(g.x, g.y, g.f, p, g.t);
        if (!(p.inv > 0.27 && p.hurtT <= 0 && Math.sin(time * 42) > 0.2) || S.over === 'win') {
          drawPim(p.x, p.y, p.face, p);
          for (let i = 0; i < 5; i++) { const a = scarf[i], b = scarf[i + 1]; if (Math.hypot(...V.sub(b, a)) > 0.02) G.draw(X.pCloth, M.limb(a, V.lerp(a, b, 0.95), 1 + i * 0.12, 1), T.cloth); }
        }
      }
      drawMarks(S);
      if (S.beam) { const hit = arcP(S.beam.x, 0, 0), w = 1 + Math.sin(time * 60) * 0.15, a = cam.throat, sx = V.mul(bx, 1); for (const [k, c, al] of [[1.5 * w, [1, 0.3, 0.08], 0.45], [0.95, [1, 0.62, 0.2], 0.7], [0.45, [1, 0.97, 0.8], 1]]) G.quad(V.sub(a, V.mul(sx, k * 0.6)), V.add(a, V.mul(sx, k * 0.6)), V.add(hit, V.mul(sx, k)), V.sub(hit, V.mul(sx, k)), c, al, 0, true); glow(V.add(hit, [0, 0.5, 0]), 2.6 * w, [1, 0.6, 0.2], 0.9); parts.push({ p: arcP(S.beam.x + (Math.random() - 0.5), 0.2, Math.random() * 1.4), v: [(Math.random() - 0.5) * 4, 3 + Math.random() * 5, 0], g: 6, t: 0, life: 0.6, s: 0.5, c: FIRE, kind: 1, add: true, grow: -0.4 }); }
      for (const q of parts) if (q.s > 0) bill(q.p, q.s, q.c, clamp((1 - q.t / q.life) * 1.6, 0, 1) * (q.add ? 0.95 : 0.6), q.kind, q.add);
      if (S.over !== 'win') for (let i = 0; i < 16; i++) { const s = (time * 0.05 + i * 0.137) % 1; glow(arcP(Math.sin(i * 5.1 + time * 0.13) * 16, -2 + s * 16, -6 + (i % 5) * 2.6), 0.13, [1, 0.6, 0.25], Math.sin(s * PI) * 0.9); }
      G.flushFx();
    }
    const view = {
      calm: false, G, event, update, draw, cam,
      reset() { parts = []; ghosts = []; scarf = null; freed = 0; shake = 0; },
      flash: () => flash,
      /* Where a point of the strip lands on screen, 0..1 from the top left. */
      project(x, y, z = 0) { const p = arcP(x, y, z), m = G.VP; if (!m) return null; const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; if (w < 0.1) return null; return [(M.pt(m, p)[0] / w + 1) / 2, (1 - M.pt(m, p)[1] / w) / 2]; },
    };
    return view;
  };
})(globalThis.HH = globalThis.HH || {});
