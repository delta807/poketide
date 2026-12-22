/*
 * All geometry, built in code. The titan is Hollowhorn: a shaggy giant with a bare skull
 * for a face, stolen lanterns hung in its antlers, and ruins growing on its shoulders.
 * The player is Pim, a small courier with a bell for a hammer.
 */
(function (HH) {
  const { M, V, lerp } = HH, { Build } = HH.GL, R = HH.Sim.R, PI = Math.PI;
  const BONE = [0.93, 0.87, 0.70], BONED = [0.62, 0.55, 0.44], HIDE = [0.30, 0.38, 0.40], HIDEL = [0.42, 0.50, 0.46], DARK = [0.07, 0.07, 0.08];
  const STONE = [0.72, 0.70, 0.62], MOSS = [0.46, 0.58, 0.32], IRON = [0.42, 0.45, 0.47];
  const arc = p => { const a = p[0] / R, r = R + p[2]; return [Math.sin(a) * r, p[1], Math.cos(a) * r]; };
  const shade = (col, y0, y1, lo = 0.45) => p => { const k = lerp(lo, 1, HH.clamp((p[1] - y0) / (y1 - y0), 0, 1)); return [col[0] * k, col[1] * k, col[2] * k]; };

  HH.arcM = (x, y, z = 0) => M.mul(M.RY(x / R), M.T(0, y, R + z));
  HH.arcP = (x, y, z = 0) => arc([x, y, z]);

  HH.buildModels = G => {
    const out = {}, mk = (name, fn) => { const b = new Build(); fn(b); out[name] = G.mesh(b); };
    const r = HH.rng(42), ring = (n, fn) => Array.from({ length: n }, (_, j) => fn(j / n * PI * 2, j));

    /* ----- titan: body ----- */
    const bodyR = [[-26, 13, 9, -2], [-14, 13.5, 9.5, -1], [-6, 12, 8.6, 0], [0, 13.4, 9, 0.4], [4.5, 14.2, 8.2, 0], [8, 11, 7, -0.6], [10.5, 6, 5, 0]];
    mk('torso', b => { b.loft(bodyR.map(([y, w, d, z]) => ring(14, a => [Math.cos(a) * w * (1 + (r() - 0.5) * 0.07), y + (r() - 0.5) * 0.8, z + Math.sin(a) * d])), shade(HIDE, -14, 9, 0.35), 6, 1.4); });
    mk('ribs', b => { for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const y = 4.6 - i * 2.7, w = 6.6 - i * 0.5; b.tube([[s * 0.9, y, 9.8], [s * w * 0.6, y + 0.9, 9.7], [s * w, y + 0.7, 7.6], [s * (w + 1.6), y - 0.4, 5]], [0.5, 0.62, 0.55, 0.3], 5, BONE, 1, 0.7); }
      b.tube([[0, 6, 9.6], [0, 0, 10.2], [0, -6, 9.4]], [0.8, 0.9, 0.5], 6, BONED); });
    mk('heart', b => b.at(M.T(0, 0.6, 7.7), b => b.lathe([[0.1, -3], [2.2, -1.6], [2.9, 0.4], [2.1, 2.2], [0.1, 3]], 8, [0, 0, 0])));
    mk('shag', b => { for (let i = 0; i < 74; i++) { const a = r() * PI * 2, t = r(), y = lerp(7.5, -7, t), w = 13.6, d = 8.8, x = Math.cos(a) * w, z = Math.sin(a) * d; if (z < -3 || (Math.abs(x) < 6.5 && z > 0 && y < 6)) continue;
      const k = 0.75 + r() * 0.5; b.cone([x * 0.96, y, z * 0.96], [x * 1.1, y - 4.2 * k, z * 1.08 + 0.6], 1.3 * k, 4, r() < 0.4 ? HIDEL : HIDE); } });
    mk('mane', b => { for (let k = 0; k < 3; k++) ring(13, (a, j) => { const w = 3.6 + k * 1.7, x = Math.cos(a) * w, z = Math.sin(a) * w * 0.75; b.cone([x * 0.7, 1.6 - k * 1.5, z * 0.7], [x * 1.45 + (r() - 0.5), -3.4 - k * 1.6 - r() * 1.6, z * 1.5 + 1], 1.5, 4, (j + k) % 3 ? HIDE : HIDEL); }); });
    mk('neck', b => b.lathe([[1, 0], [1.12, 0.35], [1.05, 0.7], [0.8, 1]], 9, HIDE, 4, 1.2));
    mk('shoulder', b => { b.lathe([[0.4, 5], [3.3, 4.2], [5.2, 1.8], [5.6, -0.8], [4.6, -3.6], [2, -5]], 10, shade(HIDEL, -4, 5, 0.5), 4, 1.1);
      ring(10, a => b.cone([Math.cos(a) * 4.8, 0.4, Math.sin(a) * 4.8], [Math.cos(a) * 6.3, -5.4 - r() * 1.4, Math.sin(a) * 6.3], 1.5, 4, HIDE)); });
    mk('ruin', b => { b.lathe([[1.7, 0], [1.6, 2], [1.5, 4.6]], 8, STONE, 4, 1.4); b.lathe([[1.9, 4.5], [1.9, 5.2]], 8, STONE, 4, 0.6); for (let i = 0; i < 8; i += 2) b.at(M.RY(i / 8 * PI * 2), b => b.box(1.65, 5.6, 0, 0.6, 0.9, 0.9, STONE));
      b.box(2.8, 0.7, 0.5, 2, 2.4, 1.6, STONE); b.box(-2.5, 0.2, 1, 1.5, 1.5, 1.5, STONE); b.box(0, 1.1, 1.6, 0.9, 1.7, 0.3, DARK); b.box(0.3, 3.4, 1.5, 0.45, 0.8, 0.3, [3, 2.1, 0.8]); });
    mk('grove', b => { for (const [x, z, h] of [[-1.8, 0.8, 3.4], [0.6, 1.6, 4.4], [2.3, 0, 3], [0.2, -1.4, 3.8]]) { b.tube([[x, -0.4, z], [x + 0.2, h * 0.5, z]], [0.3, 0.2], 5, BONED); b.at(M.T(x + 0.2, h * 0.4, z), b => b.lathe([[1.4, 0], [0.95, h * 0.32], [0.1, h * 0.75]], 6, MOSS)); } });

    /* ----- titan: skull ----- */
    const se = (a, w, t, bt, e = 0.72) => { const c = Math.cos(a), s = Math.sin(a), q = v => Math.sign(v) * Math.abs(v) ** e; return [q(c) * w * (s < 0 ? 0.86 : 1), q(s) * (s > 0 ? t : -bt)]; };
    mk('skull', b => {
      const S = [[-3.2, 2.4, 2.1, -1.4], [-1.6, 3.7, 3.3, -1.7], [0.8, 4.15, 3.5, -1.6], [2.4, 3.6, 2.8, -1.4], [3.8, 2.4, 1.9, -1.4], [5.8, 1.7, 1.2, -1.4], [7.9, 1.35, 0.65, -1.4], [9.2, 1.05, 0.2, -1.25], [9.7, 0.55, -0.2, -0.9]];
      b.loft(S.map(([z, w, t, bt]) => ring(14, a => { const [x, y] = se(a, w, t, bt); return [x, y, z]; })), shade(BONE, -1.8, 2.6, 0.55), 5, 0.8);
      for (const s of [-1, 1]) {
        b.at(M.mul(M.T(s * 2.55, 0.95, 3.15), M.RY(s * 0.62), M.RZ(s * -0.28)), b => { b.lathe([[0.1, -1.1], [1.25, -0.8], [1.45, 0], [1.2, 0.85], [0.1, 1.05]], 8, DARK, 1, 1, 0.55); });
        b.tube([[s * 0.7, 1.35, 5], [s * 1.9, 2.1, 4.3], [s * 3.5, 2.7, 3], [s * 4.9, 3.3, 1.4]], [0.3, 0.72, 0.7, 0.12], 6, BONE);
        b.at(M.mul(M.T(s * 0.52, 0.12, 8.9), M.RZ(s * 0.42), M.RX(-0.5)), b => b.box(0, 0, 0, 0.26, 0.62, 1.1, DARK));
        b.tube([[s * 2.5, -1.2, 3], [s * 3.5, -2.2, 4.8], [s * 3.3, -2.1, 7.2], [s * 2.5, -0.9, 8.8]], [0.72, 0.62, 0.42, 0.06], 6, BONED);
        for (let i = 0; i < 6; i++) b.cone([s * (1.75 - i * 0.14), -1.1, 4.2 + i * 0.85], [s * (1.75 - i * 0.14), -2.3 - (i % 2) * 0.5, 4.3 + i * 0.85], 0.36, 4, BONE);
        b.tube([[s * 1.2, 3.1, 0.6], [s * 1.9, 2.2, 3.1]], [0.09, 0.09], 3, DARK); b.tube([[s * 1.5, 2.7, 1.8], [s * 2.6, 2.9, 1.2]], [0.08, 0.04], 3, DARK);
      }
    });
    mk('eye', b => { for (const s of [-1, 1]) b.at(M.mul(M.T(s * 2.72, 0.95, 3.72), M.RY(s * 0.62)), b => b.lathe([[0.02, -0.45], [0.42, 0], [0.02, 0.45]], 6, [0, 0, 0])); });
    mk('crown', b => { b.at(M.mul(M.T(0, 3.05, 2.5), M.RX(0.62)), b => b.lathe([[0.05, -1.25], [0.85, 0], [0.05, 1.25]], 4, [0, 0, 0], 1, 1, 0.5)); });
    mk('jaw', b => { b.loft([[-0.6, 2.1, 0.2, -1.1], [1.6, 2.1, 0, -1.3], [4.2, 1.7, -0.2, -1.2], [7, 1.35, -0.3, -1.05], [8.3, 0.7, -0.3, -0.8]].map(([z, w, t, bt]) => ring(10, a => { const [x, y] = se(a, w, 1, -1); return [x, lerp(bt, t, (y + 1) / 2), z]; })), shade(BONED, -1.3, 0.2, 0.6), 4, 0.8);
      for (const s of [-1, 1]) for (let i = 0; i < 5; i++) b.cone([s * (1.45 - i * 0.12), -0.3, 3.6 + i * 0.9], [s * (1.4 - i * 0.12), 0.65 + (i % 2) * 0.3, 3.6 + i * 0.9], 0.3, 4, BONE);
      for (let i = 0; i < 9; i++) b.cone([(r() - 0.5) * 2.4, -1, 1 + i * 0.8], [(r() - 0.5) * 2.4, -3.6 - r() * 1.6, 0.4 + i * 0.8], 0.55, 4, i % 2 ? HIDEL : HIDE); });

    /* Antlers. Tine ends double as the hooks the lanterns hang from. */
    out.hooks = [];
    mk('antlers', b => { for (const s of [-1, 1]) {
      const main = [[2.6, 2.8, -0.6], [5.4, 4.4, -2.2], [8.8, 5.8, -2.4], [11.6, 8.2, -1.2], [12.8, 11.4, 0.4], [12.2, 14.6, 1.8]].map(p => [p[0] * s, p[1], p[2]]);
      if (s > 0) main.length = 5; b.tube(main, main.map((_, i) => lerp(1.05, 0.3, i / 5)), 6, BONED, 2, 1);
      const tines = [[1, [6.2, 8.6, 1], [5.4, 11.6, 2.4]], [2, [9.4, 9.6, 0.6], [8.6, 13, 2.2]], [2, [10.6, 4.4, 1.4], [12, 4.2, 4.2]], [3, [14.6, 8.4, 0.8], [16.6, 10.4, 2.4]], [4, [10.8, 13.2, 2.4], [9.6, 15.4, 3.6]], [1, [5, 4.6, 1.2], [5.8, 6, 3.6]]];
      tines.forEach(([i, m, e], k) => { if (i >= main.length) return; const e2 = [e[0] * s, e[1], e[2]]; b.tube([main[i], [m[0] * s, m[1], m[2]], e2], [0.55, 0.42, 0.12], 5, BONED, 1, 1); if (k !== 1) out.hooks.push(e2); });
      for (let i = 0; i < 5; i++) { const p = main[1 + i % 3]; b.cone([p[0] + (r() - 0.5) * 2, p[1] - 0.4, p[2]], [p[0] + (r() - 0.5) * 2, p[1] - 3 - r() * 2, p[2] + 0.3], 0.35, 3, MOSS); }
    } });
    mk('lanternBox', b => { b.lathe([[0.12, 1.15], [0.75, 0.75], [0.8, 0.62]], 6, IRON); b.lathe([[0.8, -0.62], [0.72, -0.8], [0.12, -0.95]], 6, IRON); for (let i = 0; i < 6; i++) b.at(M.RY(i / 6 * PI * 2), b => b.box(0.72, 0, 0, 0.1, 1.3, 0.1, IRON)); b.tube([[0, 1.1, 0], [0, 1.6, 0]], [0.06, 0.06], 3, IRON); });
    mk('lanternGlow', b => b.lathe([[0.5, -0.65], [0.66, 0], [0.5, 0.65]], 6, [0, 0, 0], 2, 1));

    /* ----- titan: arms. Limbs are one unit long and get stretched between joints. ----- */
    mk('upperArm', b => b.lathe([[1.1, 0], [1.2, 0.3], [0.95, 0.7], [0.8, 1]], 9, HIDE, 4, 1.4));
    mk('foreArm', b => { b.lathe([[0.75, 0], [1.05, 0.25], [1.1, 0.55], [0.8, 0.9], [0.72, 1]], 9, HIDE, 4, 1.3); b.lathe([[1.16, 0.58], [1.12, 0.78]], 9, IRON, 4, 1); for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2; b.cone([Math.cos(a), 0.2, Math.sin(a)], [Math.cos(a) * 1.5, 0.52, Math.sin(a) * 1.5], 0.36, 4, HIDEL); } });
    mk('elbow', b => { b.lathe([[0.2, 2], [1.7, 1.3], [2.1, 0], [1.6, -1.4], [0.2, -2]], 8, HIDEL, 3, 1); b.cone([0, 0, -1], [0, 0.6, -4.4], 0.8, 5, BONED); });
    mk('palm', b => { b.loft([[-2.3, 1.15, 0.7], [-1.4, 1.75, 1], [0.4, 2.05, 1.05], [1.4, 1.95, 0.75]].map(([z, w, h]) => ring(10, a => { const [x, y] = se(a, w, h, -h, 0.7); return [x, y + 0.8, z]; })), HIDEL, 4, 0.8);
      b.loft([[-1.8, 0.9, 0.3], [-0.2, 1.4, 0.4], [1.3, 1.6, 0.3]].map(([z, w, h]) => ring(8, a => [Math.cos(a) * w, 1.75 + Math.sin(a) * h, z])), BONE, 3, 1); for (let i = 0; i < 4; i++) b.cone([-1.35 + i * 0.9, 1.6, 1.2], [-1.5 + i * 1, 2.5, 0.7], 0.42, 5, BONE); });
    mk('rune', b => b.at(M.T(0, 2.15, -0.1), b => b.lathe([[0.05, 0.3], [0.85, 0], [0.05, -0.3]], 4, [0, 0, 0])));
    mk('finger', b => b.loft([[0, 0.5], [0.7, 0.56], [1.5, 0.42]].map(([z, w]) => ring(6, a => [Math.cos(a) * w, Math.sin(a) * w, z])), HIDEL, 2, 1));
    mk('claw', b => { b.loft([[0, 0.45], [0.8, 0.44], [1.2, 0.36]].map(([z, w]) => ring(6, a => [Math.cos(a) * w, Math.sin(a) * w, z])), HIDEL, 2, 1); b.tube([[0, 0.12, 1], [0, 0.1, 1.7], [0, -0.45, 2.4]], [0.36, 0.26, 0.03], 5, BONE); });

    /* ----- the wall ----- */
    const wall = (name, w, seed) => mk(name, b => { const q = HH.rng(seed); b.map = arc; const n = Math.round(w), s = w / n;
      for (let i = 0; i < n; i++) { const x = -w / 2 + s * (i + 0.5), d = 3.4 + q() * 0.4; b.at(M.T(0, 0, 0), b => { b.quad([x - s / 2, 0, d / 2], [x + s / 2, 0, d / 2], [x + s / 2, 0, -d / 2], [x - s / 2, 0, -d / 2], q() < 0.3 ? [0.86, 0.86, 0.72] : [0.98, 0.94, 0.82], [0.5, 1.6], [0, 1, 0]);
        b.quad([x - s / 2, -1.5, d / 2 - 0.1], [x + s / 2, -1.5, d / 2 - 0.1], [x + s / 2, 0, d / 2], [x - s / 2, 0, d / 2], STONE, [0.5, 0.6], [0, 0, 1]); });
        if (q() < 0.35) b.box(x, 0.2, -1.6, s * 0.8, 0.3 + q() * 0.7, 0.5, STONE); if (q() < 0.5) b.cone([x, -0.1, d / 2], [x + 0.2, -1 - q() * 1.6, d / 2 + 0.1], 0.3, 3, MOSS); }
      for (const e of [-1, 1]) b.quad([e * w / 2, -1.5, 1.6], [e * w / 2, -1.5, -1.6], [e * w / 2, 0, -1.6], [e * w / 2, 0, 1.6], STONE, [1, 0.6], [e, 0, 0]);
      b.box(0, -1.9, 0, w * 0.92, 0.9, 2.8, [0.55, 0.53, 0.48]); b.box(0, -12, 0, w * 0.5, 20, 2.2, [0.5, 0.48, 0.44]);
      for (const e of [-1, 1]) b.at(M.mul(M.T(e * w * 0.34, -3.4, 0), M.RZ(e * -0.75)), b => b.box(0, 0, 0, 0.9, 3.4, 2, [0.5, 0.48, 0.44])); });
    wall('wall5', 5, 11); wall('wall6', 6, 23);
    const slab = (name, w, seed) => mk(name, b => { const q = HH.rng(seed); b.map = arc; const n = 4, s = w / n; for (let i = 0; i < n; i++) { const x = -w / 2 + s * (i + 0.5); b.box(x, -0.2, 0, s * 0.98, 0.4, 2.6 + q() * 0.4, [1, 0.96, 0.82]); }
      b.box(0, -0.5, 0, w * 0.7, 0.25, 1.8, STONE); for (let i = 0; i < 5; i++) { const x = (q() - 0.5) * w; b.cone([x, -0.3, -1.1], [x, -1.2 - q() * 1.4, -1.15], 0.2, 3, MOSS); } });
    slab('slab4', 4, 5); slab('slab42', 4.2, 6);
    mk('spike', b => { for (const [x, h, t] of [[0, 3.2, 0.1], [-0.5, 2.1, -0.5], [0.55, 2.4, 0.5]]) b.tube([[x, -1, 0], [x + t * 0.4, h * 0.5, 0.1], [x + t, h, 0]], [0.5, 0.32, 0.02], 5, [0.44, 0.33, 0.24], 1, 1.4); });
    mk('rubble', b => { for (let i = 0; i < 3; i++) b.box((r() - 0.5) * 0.7, (r() - 0.5) * 0.7, (r() - 0.5) * 0.7, 0.6, 0.5, 0.6, STONE); });

    /* ----- distance ----- */
    mk('far', b => {
      for (let i = 0; i < 26; i++) { const a = PI + (i / 25 - 0.5) * 3.6, d = 78 + r() * 26, x = Math.sin(a) * d, z = Math.cos(a) * d, h = 9 + r() * 20, w = 12 + r() * 9; b.at(M.T(x, -16, z), b => b.lathe([[w, 0], [w * 0.55, h * 0.55 + 8], [0.3, h + 14]], 5, [0.36, 0.42, 0.42], 5, 3)); }
      for (let i = 0; i < 9; i++) { const a = PI + (i / 8 - 0.5) * 2.9, d = 44 + (i % 3) * 7, h = 16 + r() * 15; b.at(M.mul(M.T(Math.sin(a) * d, -14, Math.cos(a) * d), M.RY(a)), b => { b.box(0, h / 2, 0, 3.4, h, 3.4, STONE, 0.8, 0.86); b.box(0, h + 0.4, 0, 4.6, 1.2, 4.6, STONE, 0.8); if (i % 2) b.at(M.T(2.4, h + 2, 0), b => b.at(M.RZ(-0.5), b => b.box(0, 0, 0, 5, 1.4, 2.4, STONE, 0.8))); }); }
    });

    /* ----- Pim ----- */
    const SCARF = [1.35, 1.15, 0.6], CLOAK = [0.22, 0.52, 1.25], SKIN = [1.15, 0.8, 0.6], BOOT = [0.36, 0.22, 0.16], BRASS = [1.15, 0.86, 0.36];
    mk('pBody', b => { b.lathe([[0.2, 0.62], [0.27, 0.4], [0.36, 0.1], [0.42, -0.12]], 8, CLOAK, 3, 1); b.lathe([[0.3, 0.36], [0.31, 0.24]], 8, BOOT); });
    mk('pHead', b => { b.at(M.T(0, 0.33, 0), b => { b.lathe([[0.05, -0.34], [0.3, -0.24], [0.41, 0], [0.33, 0.25], [0.05, 0.36]], 9, SKIN, 1, 1);
      b.at(M.mul(M.T(0, 0.02, -0.07), M.RX(-0.1)), b => b.loft([[0.3, 0.2], [0.24, 0.44], [0, 0.52], [-0.28, 0.42], [-0.6, 0.2], [-0.95, 0.02]].map(([z, w], i) => ring(8, a => [Math.cos(a) * w, Math.sin(a) * w * 1.02 + 0.04 + (i > 3 ? -0.09 * (i - 3) ** 2 : 0), z])), CLOAK, 3, 1, false));
      for (const s of [-1, 1]) { b.box(s * 0.15, 0.0, 0.385, 0.085, 0.17, 0.06, DARK); b.box(s * 0.13, 0.05, 0.42, 0.03, 0.05, 0.02, [2, 2, 2]); } }); });
    mk('pScarf', b => b.lathe([[0.26, 0.09], [0.34, 0], [0.27, -0.1]], 8, SCARF, 3, 1));
    mk('pCloth', b => b.box(0, 0.5, 0, 0.24, 1.06, 0.05, SCARF, 4));
    mk('pLeg', b => { b.box(0, -0.13, 0, 0.17, 0.28, 0.17, BOOT); b.box(0, -0.3, 0.05, 0.21, 0.14, 0.34, BOOT); });
    mk('pArm', b => { b.box(0, -0.15, 0, 0.14, 0.32, 0.14, CLOAK); b.box(0, -0.33, 0, 0.16, 0.13, 0.16, SKIN); });
    mk('hammer', b => { b.box(0, 0.45, 0, 0.09, 1.3, 0.09, BOOT); b.at(M.mul(M.T(0, 1.12, 0), M.RX(PI / 2)), b => { b.lathe([[0.42, 0.52], [0.34, 0.3], [0.26, -0.05], [0.2, -0.32], [0.05, -0.38]], 8, BRASS, 2, 1); b.lathe([[0.45, 0.54], [0.45, 0.42]], 8, BRASS); }); });
    mk('heartItem', b => { for (const s of [-1, 1]) b.at(M.mul(M.T(s * 0.22, 0.1, 0), M.RZ(s * 0.7)), b => b.box(0, 0, 0, 0.46, 0.85, 0.36, [1.3, 0.2, 0.24])); });
    return out;
  };
})(globalThis.HH = globalThis.HH || {});
