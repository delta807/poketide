// Thumbs, keys and gamepads, all turned into the same few bits. On screen the player is always on the left, so right is forward.
import { IN } from './sim.js';

const KEYS = {
  ArrowRight: IN.F, KeyD: IN.F, ArrowLeft: IN.B, KeyA: IN.B, ArrowUp: IN.L, KeyW: IN.L, ArrowDown: IN.R, KeyS: IN.R,
  KeyJ: IN.A, KeyK: IN.S, KeyL: IN.G, ShiftLeft: IN.G, KeyU: IN.T, Space: IN.D, KeyI: IN.X,
};
const PAD = [[0, IN.A], [3, IN.S], [1, IN.T], [2, IN.D], [5, IN.G], [4, IN.G], [7, IN.X], [12, IN.L], [13, IN.R], [14, IN.B], [15, IN.F]];

export function createInput(root) {
  const stick = root.querySelector('#stick'), knob = root.querySelector('#knob');
  const buttons = [...root.querySelectorAll('[data-in]')].map((el) => ({ el, bit: IN[el.dataset.in] }));
  let keys = 0, latched = 0, dir = 0, stickId = null, ox = 0, oy = 0;
  const thumbs = new Map(); // pointer id -> button under it
  const api = { onPress: null, enabled: false, side: false, touched: matchMedia('(pointer: coarse)').matches };

  const press = (bit) => { latched |= bit; api.onPress?.(bit); };

  // The nearest button within easy reach wins, so a thumb that lands between two still does something.
  function nearest(x, y) {
    let best = null, dist = 1e9;
    for (const b of buttons) {
      const r = b.el.getBoundingClientRect(); if (!r.width || b.el.classList.contains('off')) continue;
      const d = Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2)) - r.width / 2;
      if (d < 30 && d < dist) { dist = d; best = b; }
    }
    return best;
  }
  function aim(x, y) {
    const dx = x - ox, dy = y - oy, d = Math.hypot(dx, dy), max = 46;
    // The base follows a thumb that wanders, so reversing direction is always a short move.
    if (d > max * 1.35) { ox += dx * (1 - max * 1.35 / d); oy += dy * (1 - max * 1.35 / d); place(); }
    knob.style.transform = `translate(${dx * Math.min(1, max / (d || 1))}px,${dy * Math.min(1, max / (d || 1))}px)`;
    if (d < 13) { dir = 0; return; }
    const ax = Math.abs(dx) / d, ay = Math.abs(dy) / d;
    dir = (ax > 0.42 ? (dx > 0 ? IN.F : IN.B) : 0) | (ay > 0.5 ? (dy < 0 ? IN.L : IN.R) : 0);
  }
  const place = () => { stick.style.left = ox + 'px'; stick.style.top = oy + 'px'; };
  function home() { stick.removeAttribute('style'); knob.style.transform = ''; stick.classList.remove('live'); }

  root.addEventListener('pointerdown', (e) => {
    if (!api.enabled || e.target.closest('[data-ui]')) return;
    e.preventDefault(); if (e.pointerType === 'touch') { api.touched = true; root.classList.add('touch'); }
    const b = nearest(e.clientX, e.clientY);
    if (b) { thumbs.set(e.pointerId, b); b.el.classList.add('down'); press(b.bit); return; }
    if (stickId === null && (e.clientX < innerWidth * 0.5) !== !!api.side) { stickId = e.pointerId; ox = e.clientX; oy = e.clientY; stick.classList.add('live'); place(); aim(ox, oy); }
  });
  addEventListener('pointermove', (e) => {
    if (e.pointerId === stickId) { aim(e.clientX, e.clientY); return; }
    const was = thumbs.get(e.pointerId); if (!was) return;
    const b = nearest(e.clientX, e.clientY);
    if (b && b !== was) { was.el.classList.remove('down'); thumbs.set(e.pointerId, b); b.el.classList.add('down'); press(b.bit); }
  });
  const lift = (e) => {
    if (e.pointerId === stickId) { stickId = null; dir = 0; home(); }
    const b = thumbs.get(e.pointerId); if (b) { thumbs.delete(e.pointerId); if (![...thumbs.values()].includes(b)) b.el.classList.remove('down'); }
  };
  addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
  for (const t of ['touchstart', 'touchmove', 'contextmenu', 'dblclick', 'gesturestart']) root.addEventListener(t, (e) => { if (api.enabled && !e.target.closest('[data-ui]')) e.preventDefault(); }, { passive: false });

  addEventListener('keydown', (e) => {
    const k = KEYS[e.code]; if (!k || !api.enabled || e.metaKey || e.ctrlKey) return;
    e.preventDefault(); if (e.repeat) return;
    root.classList.remove('touch'); keys |= k; press(k);
  });
  addEventListener('keyup', (e) => { const k = KEYS[e.code]; if (k) keys &= ~k; });
  addEventListener('blur', () => api.clear());

  let padWas = 0;
  function pad() {
    let bits = 0;
    for (const p of navigator.getGamepads?.() || []) {
      if (!p) continue;
      for (const [i, bit] of PAD) if (p.buttons[i]?.pressed) bits |= bit;
      const [x = 0, y = 0] = p.axes; if (x > 0.45) bits |= IN.F; if (x < -0.45) bits |= IN.B; if (y < -0.5) bits |= IN.L; if (y > 0.5) bits |= IN.R;
    }
    const down = bits & ~padWas; padWas = bits; if (down) { press(down); root.classList.remove('touch'); }
    return bits;
  }

  // Once per tick. A tap shorter than a tick is still seen, because the press is latched until read.
  api.read = () => {
    let bits = keys | dir | pad(); for (const b of thumbs.values()) bits |= b.bit;
    if (!api.enabled) { latched = 0; return 0; }
    bits |= latched; latched = 0;
    if (bits & IN.F && bits & IN.B) bits &= ~(IN.F | IN.B);
    if (bits & IN.L && bits & IN.R) bits &= ~(IN.L | IN.R);
    return bits;
  };
  api.clear = () => { keys = latched = dir = 0; stickId = null; thumbs.clear(); buttons.forEach((b) => b.el.classList.remove('down')); home(); };
  return api;
}
