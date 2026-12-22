// The paper puppets. Each creature is a few flat pieces, drawn once to small bitmaps and then moved
// around their joints every frame (cutout animation). Feet are at 0,0, up is negative, everyone faces right.
(function () {
  const PR = window.PR, K = 3, CREAM = '#fff6e3', INK = '#3a1428';
  const paths = new Map(), parts = new Map(), art = PR.art = {};
  const P2 = d => { let p = paths.get(d); if (!p) paths.set(d, p = new Path2D(d)); return p; };

  // S: a cut piece of card, with a dropped shadow, a cream cut edge and one shaded side.
  function S(c, d, fill, edge = 3) {
    const p = P2(d);
    c.save(); c.translate(2, 3.5); c.fillStyle = 'rgba(40,8,30,.28)'; c.fill(p); c.restore();
    if (edge) { c.lineJoin = 'round'; c.lineWidth = edge; c.strokeStyle = CREAM; c.stroke(p); }
    c.fillStyle = fill; c.fill(p);
    c.save(); c.clip(p);
    const cut = new Path2D('M-4000-4000H4000V4000H-4000Z'); cut.addPath(p, new DOMMatrix([1, 0, 0, 1, -5, -6]));
    c.fillStyle = 'rgba(50,5,45,.17)'; c.fill(cut, 'evenodd'); c.restore();
  }
  const F = (c, d, fill) => { c.fillStyle = fill; c.fill(P2(d)); };            // flat printed detail
  const L = (c, d, col, w) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.stroke(P2(d)); };
  const E = (x, y, rx, ry = rx) => `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`;
  // A limb or neck: cream edge plus coloured line.
  function limb(c, d, col, w) { c.save(); c.translate(2, 3); L(c, d, 'rgba(40,8,30,.25)', w); c.restore(); L(c, d, CREAM, w + 3); L(c, d, col, w); }
  // Draws `fn` once into a bitmap covering box, then stamps it.
  function part(c, key, [x, y, w, h], fn) {
    let b = parts.get(key);
    if (!b) {
      b = document.createElement('canvas'); b.width = w * K; b.height = h * K;
      const g = b.getContext('2d'); g.scale(K, K); g.translate(-x, -y); fn(g); parts.set(key, b);
    }
    c.drawImage(b, x, y, w, h);
  }
  const at = (c, x, y, r, fn, sx = 1, sy = 1) => { c.save(); c.translate(x, y); c.rotate(r); c.scale(sx, sy); fn(); c.restore(); };
  function eye(c, x, y, r, p, brow = 0) {
    if (p.hurt > 0.15) return L(c, `M${x - r} ${y - r * .8}L${x + r * .6} ${y}L${x - r} ${y + r * .8}`, INK, r * .5);
    if ((p.t * .31) % 1 < .035) return L(c, `M${x - r} ${y}L${x + r} ${y}`, INK, r * .45);
    F(c, E(x, y, r), '#fff'); F(c, E(x + r * .3, y + r * .05, r * .58), INK); F(c, E(x + r * .05, y - r * .3, r * .2), '#fff');
    if (brow) L(c, `M${x - r * 1.1} ${y - r * 1.5}L${x + r} ${y - r * (1.5 - brow)}`, INK, r * .5);
  }
  const sin = Math.sin;

  art.kettlehog = (c, p) => {
    const j = p.m * 9 + Math.max(0, sin(p.t * 7) * 1.2);
    at(c, -46, -52, sin(p.t * 5) * .2, () => L(c, 'M0 0C-12-6-16 8-8 8C-2 8-4-2-14-4', '#8a4b12', 4.5));
    part(c, 'kh-body', [-64, -140, 150, 150], c => {
      limb(c, 'M-24-94C-24-134 20-134 20-94', '#6b2c1d', 8);
      S(c, 'M-40-24H-22V0H-42ZM18-24H36V0H16Z', '#8a4b12');
      S(c, 'M14-84L20-108L36-86Z', '#c4801d');
      S(c, 'M-50-52C-54-84-20-96 4-94C34-92 50-72 48-48C46-22 24-10 0-10C-30-10-47-24-50-52Z', '#e9a92f');
      F(c, 'M-49-44C-20-34 20-34 48-44L46-34C20-24-20-24-46-34Z', '#c4801d');
      for (const x of [-34, -16, 2, 20]) F(c, E(x, -34 + Math.abs(x + 7) * -.07, 2.4), '#ffe08a');
      S(c, 'M-24-20H-8V0H-26ZM30-20H46V0H28Z', '#a85f18');
      F(c, 'M-38-66C-34-80-22-86-12-87C-22-80-30-72-32-62Z', '#ffd977');
      S(c, 'M34-70C48-76 58-74 66-80L82-62C74-46 58-36 40-38Z', '#d08a22');
      S(c, 'M64-82L84-60L78-56L60-78Z', '#f6c45a', 2);
      F(c, E(70, -70, 2.4, 3.2), INK); F(c, E(76, -63, 2.4, 3.2), INK);
      S(c, 'M46-44L52-32L58-46Z', CREAM, 0);
    });
    at(c, -2, -91 - j, sin(p.t * 9) * .02 + p.m * .15, () => part(c, 'kh-lid', [-30, -30, 62, 40], c => { S(c, E(0, -18, 6), '#6b2c1d'); S(c, 'M-24 2C-20-14 20-14 24 2Z', '#f0b945'); }));
    eye(c, 32, -66, 7.5, p, .7);
  };

  art.winder = (c, p) => {
    part(c, 'wi-foot', [-74, -86, 150, 96], c => {
      S(c, 'M-66 0C-62-12-40-18-10-18L16-20C28-22 28-40 32-58C36-78 64-78 66-58C68-36 64-8 46 0Z', '#74bfa9');
      F(c, 'M-60 0C-40-7 20-7 48 0Z', '#4f937f');
      F(c, E(42, -44, 5, 3.5), '#f2a39b');
    });
    const s = sin(p.t * 2) * .08;
    for (const [x, r] of [[42, s - .16], [56, s + .14]]) at(c, x, -70, r, () => { limb(c, 'M0 4V-22', '#74bfa9', 6); eye(c, 0, -28, 7.5, p, .3); });
    L(c, 'M61-86' + 'V-60', '#8a4b12', 1.5);
    part(c, 'wi-tash', [40, -62, 46, 26], c => S(c, 'M62-52C56-60 46-52 42-42C52-42 58-42 62-46C68-42 74-42 80-44C76-54 68-60 62-52Z', '#fffdf6', 1));
    at(c, -14, -92, 0, () => { c.scale(Math.cos(p.t * (2 + p.m * 14)) * .9 + .1, 1); part(c, 'wi-key', [-28, -40, 58, 48], c => { S(c, 'M-4-14H4V6H-4Z', '#a85f18'); S(c, E(-12, -22, 12, 10) + E(12, -22, 12, 10), '#e9a92f'); F(c, E(-12, -22, 5, 4), '#8a4b12'); F(c, E(12, -22, 5, 4), '#8a4b12'); }); });
    at(c, -14, -50, p.m * 6.3 * .3, () => part(c, 'wi-shell', [-54, -54, 110, 112], c => {
      let d = ''; for (let i = 0; i < 12; i++) for (const [a, r] of [[-.13, 43], [-.09, 50], [.09, 50], [.13, 43]]) { const t = i / 12 * 6.283 + a; d += (d ? 'L' : 'M') + (Math.cos(t) * r).toFixed(1) + ' ' + (sin(t) * r).toFixed(1); }
      S(c, d + 'Z', '#c4801d'); F(c, E(0, 0, 38), '#f0b945');
      let sp = 'M0 0'; for (let t = 0; t < 15; t += .3) sp += 'L' + (Math.cos(t) * t * 2.25).toFixed(1) + ' ' + (sin(t) * t * 2.25).toFixed(1);
      L(c, sp, '#a85f18', 5); F(c, E(-16, -20, 6, 4), '#ffe5a0');
    }));
  };

  art.snips = (c, p) => {
    const b = sin(p.t * 2) * 1.5;
    limb(c, `M-8 ${-44 + b}L-14-22L-8-2H4`, '#8a4b12', 4.5); limb(c, `M4 ${-44 + b}L0-22L8-2H20`, '#a85f18', 4.5);
    c.save(); c.translate(0, b);
    part(c, 'sn-body', [-70, -100, 110, 66], c => {
      S(c, 'M-62-58L-34-72L-30-54Z', '#8e3b22');
      S(c, 'M-50-58C-32-92 14-88 24-66C22-42-16-34-50-58Z', '#d8713f');
    });
    at(c, 4, -70, -p.m * .7 + sin(p.t * 2) * .04, () => part(c, 'sn-wing', [-60, -16, 72, 40], c => { S(c, 'M4-6C-14-14-40-6-54 6L-38 8L-42 16L-24 14L-26 20C-4 20 10 8 4-6Z', '#8e3b22'); L(c, 'M-4 0C-18-4-30 0-40 5', '#d8713f', 2.5); }));
    limb(c, 'M14-68C34-76 8-94 26-108', '#d8713f', 11);
    for (const [r, x, y] of [[-.1, 10, -124], [.1, 8, -106]]) at(c, x, y, r - p.m * r * 5, () => L(c, E(0, 0, 10, 7.5), CREAM, 8) || L(c, E(0, 0, 10, 7.5), '#d5303e', 5));
    const o = .05 + p.m * .42 + Math.max(0, sin(p.t * 3)) * .04;
    for (const s of [1, -1]) at(c, 32, -112, s * o, () => part(c, 'sn-blade' + s, [-8, -14, 76, 28], c => S(c, `M-4 ${s * 5}L4 ${-s * 1}L62 ${s * 1}C40 ${s * 9} 16 ${s * 11}-4 ${s * 5}Z`, s > 0 ? '#b9c6cf' : '#dfe8ec', 2)));
    part(c, 'sn-head', [12, -130, 40, 38], c => { S(c, E(30, -112, 13), '#d8713f'); F(c, E(37, -110, 3), '#5c6b75'); });
    eye(c, 28, -115, 6, p, .6);
    c.restore();
  };

  art.carillon = (c, p) => {
    at(c, -48, -72, .4 + sin(p.t * 1.7) * .2, () => { limb(c, 'M0 0C-14 6-14 20-12 30', '#7a4420', 5); part(c, 'ca-tuft', [-24, 24, 24, 26], c => S(c, 'M-12 28L-20 46L-12 42L-4 46Z', '#e9a92f', 2)); });
    part(c, 'ca-legsb', [-50, -40, 100, 46], c => S(c, 'M-34-34H-14V0H-36ZM14-34H34V0H12Z', '#4f2a16'));
    at(c, 0, -52, sin(p.t * 2.2) * .22 + p.m * sin(p.t * 24) * .6, () => { limb(c, 'M0 0V30', '#6b2c1d', 5); part(c, 'ca-clap', [-14, 22, 28, 30], c => S(c, E(0, 35, 10), '#6b2c1d')); });
    at(c, 0, -110, p.m * sin(p.t * 24) * .06, () => part(c, 'ca-bell', [-64, -12, 128, 98], c => {
      S(c, 'M-10-2C-10-12 10-12 10-2Z', '#6b2c1d');
      S(c, 'M-42 66C-40 40-38 2 0 2C38 2 40 40 42 66L56 80H-56Z', '#d9952c');
      F(c, 'M-41 56H41L42 64H-42Z', '#a5631a'); F(c, 'M-34 22C-20 26 20 26 34 22L36 30C20 34-20 34-36 30Z', '#a5631a');
      F(c, 'M-28 48C-28 30-24 16-14 10C-18 22-20 36-20 48Z', '#ffd977');
      F(c, 'M0 36L4 43L12 44L6 49L8 57L0 53L-8 57L-6 49L-12 44L-4 43Z', '#ffd977');
    }));
    part(c, 'ca-legsf', [-60, -34, 120, 40], c => { S(c, 'M-50-28H-26V0H-52ZM26-28H50V0H24Z', '#7a4420'); F(c, 'M-52-7H-26V0H-52ZM24-7H50V0H24Z', INK); });
    at(c, 44, -82, sin(p.t * 1.8) * .04 - p.m * .25, () => {
      part(c, 'ca-head', [-26, -54, 76, 92], c => {
        S(c, 'M-10-16C-24-26-22-44-8-50C-12-36-4-28 6-22Z', CREAM, 1); S(c, 'M22-20C42-22 48-38 40-50C38-36 26-34 12-26Z', CREAM, 1);
        S(c, 'M-22-10L-8-16L-6-4Z', '#5e3115');
        S(c, 'M-12-14C0-28 26-24 30-6C34 10 34 24 22 28C8 32-2 22-6 10C-10 0-16-6-12-14Z', '#8f5228');
        S(c, 'M4 12C14 4 34 6 36 16C38 28 26 33 16 31C6 29 0 20 4 12Z', '#d9a27a', 1);
        F(c, E(16, 18, 2.6, 3.4), INK); F(c, E(28, 18, 2.6, 3.4), INK);
        L(c, 'M17 26C17 36 28 36 28 26', '#ffd23f', 3.5);
      });
      eye(c, 10, -4, 6, p, .8); eye(c, 23, -4, 5.5, p, -.1);
    });
  };

  art.radish = (c, p) => {
    const r = sin(p.t * 6) * 3;
    limb(c, `M-10-20L-14-10L${-18 + r}-2h9`, '#f7c9d4', 5.5); limb(c, `M8-20L10-10L${8 - r}-2h9`, '#f7c9d4', 5.5);
    at(c, 0, -70, sin(p.t * 3) * .08 - p.m * .3, () => part(c, 'ra-hair', [-40, -52, 80, 62], c => {
      S(c, 'M-4 4C-34-4-40-26-30-34C-16-32-4-16 0 2Z', '#3f9b46'); S(c, 'M4 4C34-2 38-22 30-30C14-28 4-14 0 2Z', '#3f9b46');
      S(c, 'M0 6C-14-14-10-40 2-48C14-38 14-12 0 6Z', '#64c15a'); L(c, 'M1 0V-34', '#3f9b46', 2);
    }));
    at(c, -26, -40, .5 + sin(p.t * 6) * .2, () => limb(c, 'M0 0L-12 8', '#f7c9d4', 6));
    part(c, 'ra-body', [-42, -80, 86, 78], c => {
      S(c, 'M-34-46C-36-78 34-80 36-46C36-24 16-14 2-6C-12-14-34-22-34-46Z', '#ef3f68');
      c.save(); c.clip(P2('M-34-46C-36-78 34-80 36-46C36-24 16-14 2-6C-12-14-34-22-34-46Z')); F(c, 'M-40-28C-20-20 20-20 40-28V0H-40Z', '#ffe3ea'); F(c, 'M-28-52C-26-64-18-70-10-71C-16-64-20-58-21-50Z', '#ff8ba6'); c.restore();
      S(c, 'M-20-34l12-7 4 6-12 7Z', '#f3c79b', 1);
    });
    eye(c, 6, -52, 8, p, .8); eye(c, 23, -52, 7, p, -.2);
    F(c, `M2-36C10 ${-30 + p.m * 8} 22 ${-30 + p.m * 8} 28-38C20-36 10-34 2-36Z`, INK); F(c, 'M13-35h5v4h-5Z', '#fff');
    at(c, 30, -40, -.4 - p.m * .9 + sin(p.t * 6) * .2, () => { limb(c, 'M0 0L13 4', '#f7c9d4', 6); });
  };

  art.vinewick = (c, p) => {
    const w = sin(p.t * 2) * 5, G = '#3f9b46', reach = p.m * 14;
    part(c, 'vi-coil', [-62, -46, 124, 52], c => {
      limb(c, 'M-52-6C-20 0 30 0 44-10C50-16 40-20 30-19', G, 15); limb(c, 'M-34-20C-10-14 20-14 32-20C36-28 20-32 6-30', '#54b052', 14);
      for (const [x, y, r] of [[-44, -14, -2.2], [-6, -10, -1.3], [26, -14, -.7]]) at(c, x, y, r, () => S(c, 'M0 0C6-10 18-10 24 0C18 8 6 8 0 0Z', '#7ed06a', 2));
    });
    const hx = 26 + w + reach, hy = -88 + w * .4 + reach * .6;
    limb(c, `M6-30C-26-36-24-62 0-66C16-70 14-80 ${hx - 10} ${hy + 4}`, '#64c15a', 14);
    at(c, -14, -52, -2.6 + w * .02, () => part(c, 'vi-leaf', [-4, -14, 34, 28], c => { S(c, 'M0 0C6-11 20-11 27 0C20 9 6 9 0 0Z', '#7ed06a', 2); L(c, 'M3 0H20', G, 1.6); }));
    at(c, 8, -68, .2 - w * .02, () => part(c, 'vi-leaf', [-4, -14, 34, 28], () => { }));
    at(c, hx, hy, w * .012, () => {
      part(c, 'vi-bud', [-34, -34, 40, 42], c => { S(c, 'M0 0C-24 2-32-10-28-22C-20-20-18-26-10-28C-6-20 0-20 2-10Z', '#e8528d'); S(c, 'M0 2C-16 0-20-8-17-16C-10-12-4-10 2-6Z', '#ff86b3', 1); });
      at(c, -4, 4, p.m * .5, () => part(c, 'vi-jaw', [-6, -6, 44, 22], c => S(c, 'M0-2C10 0 24 0 32-2C28 9 8 12 0-2Z', '#54b052', 2)));
      if (p.m > .2) L(c, 'M20 2C30 4 34 0 38 4M34 2L40-3', '#e8385f', 2.5);
      part(c, 'vi-head', [-18, -20, 60, 32], c => { S(c, 'M-12 0C-10-18 14-18 24-10C32-6 36 0 32 4C18 8-8 10-12 0Z', '#7ed06a'); F(c, E(28, -3, 1.6), INK); });
      eye(c, 8, -7, 6.5, p, .8);
    });
  };

  art.morel = (c, p) => {
    const b = sin(p.t * 1.8) * 1.2;
    at(c, -34, -60 + b, .35 + sin(p.t * 1.8) * .05, () => part(c, 'mo-armb', [-24, -10, 40, 54], c => S(c, 'M-8-4C6-10 12 6 6 24C4 40-16 38-16 24C-18 10-16 2-8-4Z', '#6d4029')));
    part(c, 'mo-body', [-54, -92, 110, 100], c => {
      S(c, 'M-36-12H-8V0H-40C-42-6-40-12-36-12ZM10-12H36C42-10 44-4 42 0H10Z', '#6d4029');
      S(c, 'M-42-10C-52-50-34-82 0-84C36-82 52-50 42-10C22 0-22 0-42-10Z', '#94603f');
      F(c, 'M-20-8C-28-36-12-56 8-56C30-54 38-32 30-8C16-3-6-3-20-8Z', '#e3bd8f');
      L(c, 'M-34-58C-10-46 20-46 40-58', '#e8528d', 7); S(c, 'M14-52L6-26L18-30L26-22L26-52Z', '#e8528d', 1);
    });
    c.save(); c.translate(6, b);
    part(c, 'mo-head', [-36, -170, 84, 104], c => {
      S(c, E(-22, -100, 9) + E(30, -102, 8), '#94603f');
      S(c, 'M-26-88C-28-110-8-116 6-116C26-116 36-104 34-88C32-72 18-68 4-68C-14-68-25-74-26-88Z', '#a87149');
      S(c, 'M4-86C14-92 34-90 36-80C36-70 24-68 16-69C6-70 0-78 4-86Z', '#e3bd8f', 1);
      F(c, E(27, -86, 6, 4.5), INK); L(c, 'M14-76C18-72 26-72 30-75', INK, 2);
      S(c, 'M-30-104C-26-140-6-166 8-164C26-160 38-132 38-106C22-98-16-97-30-104Z', '#d8a45f');
      for (const [x, y, r] of [[-14, -114, 6], [4, -112, 7], [22, -113, 6], [-8, -131, 5.5], [10, -132, 6.5], [25, -130, 4.5], [2, -149, 5], [15, -149, 3.6]]) F(c, E(x, y, r * .8, r), '#8a5a2b');
    });
    eye(c, -2, -93, 5.5, p, .4); eye(c, 15, -94, 5, p, -.1);
    L(c, E(-2, -93, 8.5) + E(15, -94, 8), '#e8528d', 2); L(c, 'M-10-94L-24-98', '#e8528d', 2);
    c.restore();
    at(c, 34, -58 + b, -.3 - p.m * 1.7, () => part(c, 'mo-armf', [-16, -12, 44, 58], c => { S(c, 'M-8-4C6-12 18 4 16 24C16 42-8 42-8 26C-10 12-14 2-8-4Z', '#a87149'); for (const x of [-3, 4, 11]) S(c, `M${x - 2} 34l3 9 3-9Z`, CREAM, 0); }));
  };

  art.madame = (c, p) => {
    const heads = [[-36, -88, '#b04fd0', '#e08cf2', 0], [42, -84, '#ff7a4d', '#ffb38a', 2], [4, -122, '#e8326e', '#ff82ab', 1]];
    part(c, 'ma-back', [-66, -46, 132, 52], c => { S(c, 'M-10-8C-30-40-56-38-62-26C-50-20-40-6-20 0Z', '#2f7d49'); S(c, 'M10-8C30-40 56-38 62-26C50-20 40-6 20 0Z', '#2f7d49'); });
    heads.forEach(([x, y, a, b, k]) => {
      const s = sin(p.t * 1.9 + k * 1.7), hx = x + s * 4 + p.m * 12, hy = y + s * 2.5, op = p.m * (.6 + .4 * sin(p.t * 30 + k * 2)) + Math.max(0, sin(p.t * 1.3 + k * 2)) * .08;
      limb(c, `M${x * .16}-24C${x * .2}-60 ${x * 1.1 - 12} ${y * .6} ${hx - 8} ${hy + 6}`, '#54b052', 8);
      at(c, hx, hy, s * .06, () => {
        at(c, -6, 4, op * .7, () => part(c, 'ma-jaw' + k, [-12, -8, 52, 34], c => { S(c, 'M-4 0C8 2 24-2 32 0C38 10 28 20 18 16C10 22-8 16-4 0Z', b); for (const t of [8, 16, 24]) F(c, `M${t} 1l3-6 3 6Z`, CREAM); }));
        at(c, -6, 0, -op * .45, () => part(c, 'ma-top' + k, [-28, -36, 72, 46], c => {
          S(c, 'M-10 4C-26-4-24-20-14-24C-12-34 4-34 8-26C18-32 30-24 28-16C40-14 40 0 32 3C18 8 4 2-10 4Z', a);
          F(c, 'M2 0C12-6 24-6 32 0C22 4 10 3 2 0Z', b); for (const t of [12, 20, 27]) F(c, `M${t} 1l2.5 6 2.5-6Z`, CREAM);
        }));
        eye(c, 8, -14 - op * 6, 5, p, .7); L(c, `M3 ${-19 - op * 6}l-4-3M6 ${-21 - op * 6}l-2-4`, INK, 1.8);
      });
    });
    part(c, 'ma-pot', [-46, -40, 92, 46], c => {
      S(c, 'M-30-30H30L22 0H-22Z', '#c9553b'); S(c, 'M-36-36H36V-24H-36Z', '#e2714f'); L(c, 'M-24-14C-12-8 12-8 24-14', '#ffd9a8', 3);
      for (const x of [-22, -11, 0, 11, 22]) S(c, E(x, -20 + (22 - Math.abs(x)) * .22, 4), '#fff', 0);
    });
  };

  art.stringtail = (c, p) => {
    const f = sin(p.t * 2.4) * 5, y = -26 + f;
    c.save(); c.translate(0, y);
    let d = 'M0-36', bows = [];
    for (let i = 1; i <= 24; i++) { const x = -i * 2.4, yy = -36 + i * 1.7 + sin(p.t * 5 - i * .45) * i * .33; d += `L${x.toFixed(1)} ${yy.toFixed(1)}`; if (i % 7 === 0) bows.push([x, yy, sin(p.t * 5 - i * .45)]); }
    c.save(); c.lineCap = 'round'; c.strokeStyle = CREAM; c.lineWidth = 3; const q = new Path2D(d); c.stroke(q); c.strokeStyle = '#154a86'; c.lineWidth = 1.6; c.stroke(q); c.restore();
    bows.forEach(([x, yy, r], i) => at(c, x, yy, r * .5 + .6, () => part(c, 'st-bow' + i, [-14, -10, 30, 22], c => S(c, 'M0 0L-11-7V7ZM0 0L11-7V7Z', ['#ff7a4d', '#ffd23f', '#ff7a4d'][i], 2))));
    c.rotate(.16 + sin(p.t * 2.4 + 1) * .05);
    at(c, 0, 0, sin(p.t * 3) * .04, () => part(c, 'st-ears', [-38, -132, 76, 56], c => { S(c, 'M-26-88L-30-126L-2-104Z', '#1f6fb5'); S(c, 'M26-88L30-126L2-104Z', '#2f8bd6'); F(c, 'M-22-96L-25-116L-10-104Z', '#ff9d7a'); F(c, 'M22-96L25-116L10-104Z', '#ff9d7a'); }));
    part(c, 'st-kite', [-50, -118, 100, 92], c => {
      S(c, 'M0-112L44-78L0-34L-44-78Z', '#3c9fe0');
      F(c, 'M0-112L-44-78L0-34Z', '#2a80c4'); F(c, 'M-34-70L0-34L34-70C20-74 10-66 0-60C-10-66-20-74-34-70Z', '#fffaf0');
      L(c, 'M0-108V-38M-40-78H40', 'rgba(255,255,255,.35)', 1.6);
      F(c, 'M-6-50C-2-54 6-54 9-50C7-44 2-41 1-41C-1-42-5-45-6-50Z', INK);
    });
    eye(c, -14, -76, 7.5, p, .8); eye(c, 16, -76, 7.5, p, -.8 + .8);
    if (p.m > .1) F(c, `M-6-41C0 ${-38 + p.m * 8} 4 ${-38 + p.m * 8} 9-41Z`, '#c92f4a');
    c.restore();
  };

  art.brolly = (c, p) => {
    const f = sin(p.t * 2.1) * 4;
    c.save(); c.translate(0, -8 + f);
    at(c, 0, -38, sin(p.t * 2.1) * .12, () => limb(c, 'M0-4V22C0 34-16 34-15 24', '#8a4b12', 5));
    at(c, 0, -84, 0, () => {
      part(c, 'br-can', [-70, -52, 140, 66], c => {
        S(c, 'M-3-48H3V-34H-3Z', '#8a4b12', 2);
        S(c, 'M-64 6C-58-54 58-54 64 6C54-4 42-4 32 6C22-6 10-6 0 4C-10-6-22-6-32 6C-42-4-54-4-64 6Z', '#5a55cf');
        F(c, 'M0-39C-18-30-30-10-32 6C-22-6-10-6 0 4C10-6 22-6 32 6C30-10 18-30 0-39Z', '#807cf0');
        L(c, 'M0-39C-18-30-30-10-32 6M0-39C18-30 30-10 32 6M0-39V4', '#403ba8', 2);
        for (const x of [-64, -32, 32, 64]) F(c, E(x, 7, 3), '#ffd23f');
      });
    }, 1 - sin(p.t * 4.2) * .03 - p.m * .25, 1 + sin(p.t * 4.2) * .05 + p.m * .2);
    part(c, 'br-body', [-32, -92, 64, 66], c => {
      S(c, 'M-20-66L-24-88L-6-76Z', '#4b3b63'); S(c, 'M20-66L24-88L6-76Z', '#4b3b63'); F(c, 'M-18-70L-20-81L-11-75ZM18-70L20-81L11-75Z', '#ff9dbb');
      S(c, 'M-22-58C-22-76 22-76 22-58C24-42 12-32 0-32C-12-32-24-42-22-58Z', '#6a5588'); F(c, 'M-12-44C-8-52 8-52 12-44C10-36-10-36-12-44Z', '#cdb9e6');
    });
    eye(c, -7, -61, 6.5, p, .7); eye(c, 10, -61, 6.5, p, .1);
    F(c, `M-6-49C0 ${-46 + p.m * 8} 6 ${-46 + p.m * 8} 11-49Z`, INK); F(c, 'M-3-49l2 5 2-5ZM5-49l2 5 2-5Z', '#fff');
    c.restore();
  };

  art.honkpipe = (c, p) => {
    const puff = 1 + sin(p.t * 2.6) * .03 - p.m * .1;
    limb(c, 'M-10-22V-3H2', '#f08a24', 5); limb(c, 'M10-22V-3H22', '#f08a24', 5);
    [[-34, -.62], [-22, -.36], [-9, -.12]].forEach(([x, r], i) => at(c, x, -62, r + sin(p.t * 2.6 + i) * .03, () => part(c, 'ho-pipe' + i, [-10, -62, 20, 68], c => { S(c, `M-4 4V${-42 - i * 5}H4V4Z`, '#4b2a3a'); S(c, `M-6 ${-42 - i * 5}L-7-${52 + i * 3}H7L6 ${-42 - i * 5}Z`, '#ffd23f', 2); F(c, 'M-4-22H4V-17H-4Z', '#ffd23f'); })));
    at(c, 0, -20, 0, () => part(c, 'ho-bag', [-60, -58, 106, 66], c => {
      const d = 'M-50-22C-56-50-20-54 4-50C30-48 42-34 38-18C34 2-8 6-26 0C-40-4-48-10-50-22Z';
      S(c, 'M-46-24L-60-36L-54-14Z', '#fff'); S(c, d, '#2a80c4'); c.save(); c.clip(P2(d)); c.globalAlpha = .55;
      for (let i = -60; i < 50; i += 18) { F(c, `M${i}-60h7V10h-7Z`, '#d5303e'); F(c, `M-60 ${i}h110v6h-110Z`, '#154a86'); L(c, `M${i + 12}-60V10M-60 ${i + 11}H50`, '#ffe08a', 1.2); } c.restore();
    }), 1, puff);
    c.save(); c.translate(p.m * 6, 0); const n = sin(p.t * 2.6) * 2;
    limb(c, `M24-42C42-52 22-76 ${34 + n}-96`, '#fffdf6', 13);
    at(c, 36 + n, -100, -p.m * .25, () => {
      at(c, 8, 3, p.m * .55, () => part(c, 'ho-bb', [-4, -4, 34, 14], c => S(c, 'M0-2H22C20 6 6 8 0-2Z', '#d9701a', 2)));
      at(c, 8, 1, -p.m * .25, () => part(c, 'ho-bt', [-4, -10, 38, 16], c => S(c, 'M0-7C12-6 22-3 26 2C16 5 6 5 0 3Z', '#f08a24', 2)));
      part(c, 'ho-head', [-18, -26, 36, 44], c => { S(c, E(0, 0, 13, 12), '#fffdf6'); S(c, 'M-12-7C-12-20 8-22 12-9C4-12-4-12-12-7Z', '#154a86', 2); F(c, E(-2, -19, 4), '#d5303e'); });
      eye(c, 3, -1, 5.5, p, .8);
    });
    c.restore();
  };

  art.oldvane = (c, p) => {
    const sway = sin(p.t * 1.4) * .05;
    part(c, 'ov-cloud', [-56, -26, 112, 32], c => { S(c, 'M-46 0C-58-14-36-24-26-16C-20-28 8-28 14-16C28-26 54-16 46 0Z', '#e6f4fb'); L(c, 'M-24-8C-14-16-4-8-12-4M10-8C20-16 32-8 22-4', '#9ecbe4', 3); });
    limb(c, 'M0-12V-46', '#3d4660', 6);
    c.save(); c.translate(0, -44); c.rotate(sway); c.scale(1 - Math.abs(sin(p.t * .7)) * .05, 1);
    part(c, 'ov-arrow', [-72, -14, 150, 28], c => { S(c, 'M-60-3H56V3H-60Z', '#59647f', 2); S(c, 'M52-11L72 0L52 11Z', '#ffd23f', 2); S(c, 'M-68-10H-52L-44 0L-52 10H-68L-60 0Z', '#ffd23f', 2); });
    [['#154a86', -.5], ['#2a80c4', -.16], ['#56b6ee', .18], ['#a6dcfa', .5]].forEach(([col, r], i) => at(c, -18, -30, r + sin(p.t * 2 + i * .7) * .07 - p.m * .2, () => part(c, 'ov-f' + i, [-62, -62, 72, 72], c => S(c, 'M4 6C-22 0-48-14-46-40C-44-56-26-56-26-44C-27-36-35-38-34-44C-40-32-14-20 6-8Z', col, 2))));
    part(c, 'ov-body', [-40, -90, 96, 92], c => {
      S(c, 'M-34-26C-30-46-6-46 6-52C12-64 14-80 26-82C42-82 44-66 38-56C42-34 32-8 6-4C-16-2-32-10-34-26Z', '#264a86');
      S(c, 'M12-50C24-44 32-46 38-54C40-40 34-32 30-24C24-32 14-38 12-50Z', '#56b6ee', 1);
    });
    at(c, -4, -30, sin(p.t * 2) * .08 - p.m * .9, () => part(c, 'ov-wing', [-34, -14, 48, 40], c => { S(c, 'M8-6C-6-12-22-4-28 6L-16 6L-20 14L-6 12L-6 20C8 18 16 4 8-6Z', '#3c9fe0', 2); F(c, 'M-2-4L-10 6H-4L-8 14L4 3H-2L4-4Z', '#ffd23f'); }));
    at(c, 28, -70, -p.m * .3, () => {
      part(c, 'ov-comb', [-20, -34, 50, 56], c => { S(c, 'M-12-6C-18-20-6-24-4-16C-4-30 10-28 8-16C14-26 24-16 16-8Z', '#d5303e', 2); S(c, 'M10 8C18 8 18 20 12 21C6 20 6 12 10 8Z', '#d5303e', 2); });
      at(c, 10, 2, p.m * .5, () => part(c, 'ov-bk', [-4, -8, 28, 18], c => S(c, 'M0-5L20 1L0 6Z', '#ffb02e', 2)));
      eye(c, 2, -2, 6, p, .9);
    });
    c.restore();
  };

  // Trick pictures, drawn on a 100 x 100 card window centred on 0,-50.
  const T = PR.trickArt = {
    cocoa: c => { S(c, 'M-26-60H20L14-14H-20Z', '#d5303e'); L(c, 'M20-50C40-52 38-26 16-28', CREAM, 9); L(c, 'M20-50C40-52 38-26 16-28', '#d5303e', 5); F(c, 'M-24-58H18L17-50H-23Z', '#5b2c1d'); S(c, 'M-14-62h12v9h-12ZM2-64h11v9h-11Z', '#fff', 1); L(c, 'M-10-72C-16-80-4-84-10-92M8-72C2-80 14-84 8-92', '#fff', 4); },
    cardboard: c => { S(c, 'M-34-78L6-86L36-74V-22L-4-12L-34-24Z', '#c99257'); F(c, 'M-34-78L-4-68V-12L-34-24Z', '#a87340'); F(c, 'M-34-78L6-86L36-74L-4-68Z', '#e0b27c'); F(c, 'M10-52l8 14 12-4-6 12 6 8-12-1-6 10-4-12-10-2 9-7Z', '#ffd23f'); },
    drumroll: c => { S(c, 'M-34-52H34V-20C20-10-20-10-34-20Z', '#d5303e'); L(c, 'M-34-46L-18-16L0-46L18-16L34-46', '#ffd23f', 4); S(c, E(0, -54, 35, 11), '#fff6e3'); limb(c, 'M-34-86L-6-58', '#c98b4a', 5); limb(c, 'M34-90L10-60', '#c98b4a', 5); },
    trapdoor: c => { S(c, 'M-40-34L-24-60H24L40-34Z', '#8a4b2a'); F(c, 'M-28-38L-17-56H17L28-38Z', '#1f0a18'); S(c, 'M-24-60L-30-92H18L24-60Z', '#b0683c'); L(c, 'M-14-62L-19-90M4-62L0-90', '#7a3f22', 2.5); L(c, 'M0-48V-22M-8-30L0-20L8-30', '#ffd23f', 6); },
    pie: c => { S(c, 'M-36-36H36L24-18H-24Z', '#d9952c'); S(c, 'M-34-38C-40-56-22-60-18-58C-18-76 6-78 10-66C24-72 40-56 34-38Z', '#fffdf6'); L(c, 'M-20-46C-10-54 0-44 10-52', '#e6d3ae', 3); S(c, E(0, -78, 7), '#d5303e', 2); },
    encore: c => { for (const [r, f] of [[-.3, '#3c9fe0'], [0, '#e8528d'], [.3, '#e2a22e']]) at(c, 0, -10, r, () => { S(c, 'M-17-74H17V-26H-17Z', f); F(c, 'M0-62l4 8 9 1-7 6 2 9-8-4-8 4 2-9-7-6 9-1Z', CREAM); }); },
    confetti: c => { S(c, 'M-36-20L-10-58L12-38L-28-12Z', '#5a55cf'); F(c, 'M-28-32L-20-43L0-26L-12-22Z', '#ffd23f'); [['#ff7a4d', 8, -66], ['#ffd23f', 24, -50], ['#3c9fe0', 26, -74], ['#e8528d', 36, -62], ['#64c15a', 12, -84], ['#fff', 38, -40], ['#d5303e', 40, -84]].forEach(([f, x, y], i) => at(c, x, y, i, () => F(c, 'M-5-3H5V3H-5Z', f))); },
  };

  // Paint one creature. pose: t seconds, m 0..1 mouth/attack, hurt 0..1
  PR.paint = (c, id, pose) => { c.save(); c.scale(PR.CREATURES[id].size, PR.CREATURES[id].size); art[id](c, pose); c.restore(); };
  // Card window: fills a canvas element with the picture for a card.
  PR.portrait = (cv, id, w, h) => {
    const dpr = Math.min(3, window.devicePixelRatio || 1); cv.width = w * dpr; cv.height = h * dpr;
    const c = cv.getContext('2d'); c.scale(dpr, dpr);
    const k = PR.CREATURES[id]; c.fillStyle = k ? PR.TROUPES[k.troupe].color : '#8b4fc0'; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,255,255,.16)'; for (let i = 0; i < 9; i++) { c.beginPath(); c.moveTo(w / 2, h * .95); const a = i / 9 * 6.283; c.arc(w / 2, h * .95, w * 1.5, a, a + .35); c.fill(); }
    const s = k ? h / (165 * k.size) : h / 100; c.translate(w * (k ? .47 : .5), h * .95); c.scale(s, s);
    if (k) PR.paint(c, id, { t: 1.1, m: 0, hurt: 0 }); else T[id](c);
  };
  Object.assign(art, { S, F, L, E });
})();
