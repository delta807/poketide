/* Every texture is painted here, at 64x64 or less, from noise and a few strokes. */
(function (HH) {
  function make(fn, size = 64, seed = 5) {
    const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'), r = HH.rng(seed);
    fn(x, size, r); return c;
  }
  const px = (x, c, a, b, w = 1, h = 1) => { x.fillStyle = c; x.fillRect(a | 0, b | 0, w, h); };
  const speckle = (x, s, r, cols, n) => { for (let i = 0; i < n; i++) px(x, cols[(r() * cols.length) | 0], r() * s, r() * s, 1 + r() * 3, 1 + r() * 2); };

  HH.paintTextures = G => {
    const T = {
      white: make((x, s) => { px(x, '#808080', 0, 0, s, s); }, 4),
      bone: make((x, s, r) => { px(x, '#8a8478', 0, 0, s, s); speckle(x, s, r, ['#969082', '#7d776b', '#a09a8c', '#8f897c'], 320);
        x.strokeStyle = '#5a5348'; for (let i = 0; i < 7; i++) { x.beginPath(); let a = r() * s, b = r() * s; x.moveTo(a, b); for (let k = 0; k < 5; k++) x.lineTo(a += r() * 10 - 5, b += r() * 9); x.stroke(); } speckle(x, s, r, ['#5f584d'], 40); }),
      hide: make((x, s, r) => { px(x, '#6f7672', 0, 0, s, s); for (let i = 0; i < 420; i++) { const a = r() * s, b = r() * s, c = ['#7f8781', '#5d6461', '#4d5452', '#8d958c', '#666d69'][(r() * 5) | 0]; for (let k = 0; k < 7; k++) px(x, c, a + (k > 3 ? 1 : 0), (b + k) % s); } }, 64, 9),
      stone: make((x, s, r) => { px(x, '#7c7c76', 0, 0, s, s); speckle(x, s, r, ['#878780', '#72726d', '#8f8f86', '#6a6a66'], 420);
        for (let j = 0; j < 4; j++) { px(x, '#4b4b48', 0, j * 16, s, 1); px(x, '#96968c', 0, j * 16 + 1, s, 1); for (let i = 0; i < 2; i++) px(x, '#4b4b48', (i * 32 + (j % 2) * 16) % s, j * 16, 1, 16); } }, 64, 3),
      slab: make((x, s, r) => { px(x, '#85857b', 0, 0, s, s); speckle(x, s, r, ['#91917f', '#7a7a72', '#6f7a5c', '#99998c'], 420); speckle(x, s, r, ['#5e7048', '#6d8052'], 70); x.strokeStyle = '#55554e'; x.strokeRect(0.5, 0.5, s, s); x.beginPath(); x.moveTo(12, 0); x.lineTo(20, 22); x.lineTo(15, 40); x.stroke(); }, 64, 8),
      rock: make((x, s, r) => { px(x, '#777', 0, 0, s, s); speckle(x, s, r, ['#828282', '#6c6c6c', '#8c8c8a', '#606062'], 500); }, 64, 4),
      paper: make((x, s, r) => { px(x, '#a09080', 0, 0, s, s); for (let i = 0; i < s; i += 5) px(x, '#7d5a4a', 0, i, s, 1); for (let i = 0; i < s; i += 8) px(x, '#6b4438', i, 0, 1, s); speckle(x, s, r, ['#b8a890'], 60); }, 32),
      cloth: make((x, s, r) => { px(x, '#828282', 0, 0, s, s); for (let i = 0; i < s; i += 2) for (let j = 0; j < s; j += 2) px(x, r() < 0.5 ? '#8c8c8c' : '#767676', i, j, 1, 2); }, 32),
      metal: make((x, s, r) => { for (let i = 0; i < s; i++) px(x, `hsl(200 6% ${42 + Math.sin(i * 0.6) * 9 + r() * 7}%)`, 0, i, s, 1); speckle(x, s, r, ['#9aa', '#566'], 30); }, 32),
      leaf: make((x, s, r) => { px(x, '#6f7f55', 0, 0, s, s); speckle(x, s, r, ['#82935f', '#5a6a45', '#93a46c'], 260); }, 32),
    };
    for (const k in T) T[k] = G.texture(T[k]);
    return T;
  };
})(globalThis.HH = globalThis.HH || {});
