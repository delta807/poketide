// Thumbs, keyboard and gamepad, all turned into one small input number per frame.
import { packInput } from './sim.js';

const KEYS = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', Space: 1, KeyJ: 2, KeyX: 2, KeyK: 4, KeyC: 4, KeyL: 8, ShiftLeft: 8, ShiftRight: 8 };
const REACH = 52;                       // how far the thumb moves for full tilt

export function createInput(pad, stick, buttons) {
  const knob = stick.firstElementChild, held = new Map(), keys = new Set();
  let sx = 0, sy = 0, enabled = false, box = null, home = [0, 0];
  let pulse = 0;                        // taps shorter than a frame still count
  const btns = buttons.map(el => ({ el, bit: +el.dataset.b, x: 0, y: 0, r: 0 }));

  function layout() {
    box = pad.getBoundingClientRect();
    for (const b of btns) { const r = b.el.getBoundingClientRect(); b.x = r.left + r.width / 2; b.y = r.top + r.height / 2; b.r = r.width / 2; }
    const wide = document.body.classList.contains('wide');
    home = wide ? [Math.min(120, box.width * 0.16), box.height - 100] : [Math.min(112, box.width * 0.27), Math.min(box.height - 84, box.height * 0.52)];
    if (![...held.values()].some(h => h.stick)) rest();
  }
  function rest() { sx = sy = 0; stick.classList.remove('on'); place(home[0], home[1]); knob.style.transform = ''; }
  function place(x, y) { stick.style.left = x + 'px'; stick.style.top = y + 'px'; }
  function nearest(x, y, slack) {
    let best = null, d = 1e9;
    for (const b of btns) { const e = Math.hypot(x - b.x, y - b.y) / (b.r * slack); if (e < 1 && e < d) { d = e; best = b; } }
    return best;
  }
  const lit = () => { for (const b of btns) b.el.classList.toggle('on', [...held.values()].some(h => h.bit === b.bit)); };

  function down(e) {
    if (!enabled) return;
    e.preventDefault();
    if (e.pointerType !== 'mouse') document.body.classList.remove('keys');
    const b = nearest(e.clientX, e.clientY, 1.4);
    if (b) { held.set(e.pointerId, { bit: b.bit }); pulse |= b.bit; lit(); return; }
    const left = e.clientX - box.left < box.width * 0.5;
    if (left && ![...held.values()].some(h => h.stick)) {
      const x = Math.max(60, e.clientX - box.left), y = Math.min(box.height - 40, e.clientY - box.top);
      held.set(e.pointerId, { stick: true, x, y }); place(x, y); stick.classList.add('on');
    }
  }
  function move(e) {
    const h = held.get(e.pointerId);
    if (!h) return;
    e.preventDefault();
    if (!h.stick) {
      const b = nearest(e.clientX, e.clientY, 1.15);
      if (b && b.bit !== h.bit) { h.bit = b.bit; pulse |= b.bit; lit(); }
      return;
    }
    let dx = e.clientX - box.left - h.x, dy = e.clientY - box.top - h.y;
    const d = Math.hypot(dx, dy);
    if (d > REACH * 1.5) {              // the ring follows a thumb that wanders off
      const k = (d - REACH * 1.5) / d; h.x += dx * k; h.y += dy * k; place(h.x, h.y); dx -= dx * k; dy -= dy * k;
    }
    const n = Math.min(1, Math.hypot(dx, dy) / REACH), a = Math.atan2(dy, dx);
    sx = n < 0.18 ? 0 : Math.cos(a) * n; sy = n < 0.18 ? 0 : Math.sin(a) * n;
    knob.style.transform = `translate(${Math.cos(a) * n * 38}px, ${Math.sin(a) * n * 38}px)`;
  }
  function up(e) { const h = held.get(e.pointerId); if (!h) return; held.delete(e.pointerId); if (h.stick) rest(); else lit(); }

  pad.addEventListener('pointerdown', down);
  addEventListener('pointermove', move, { passive: false });
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
  pad.addEventListener('contextmenu', e => e.preventDefault());
  // iOS still scrolls and zooms from touch events on some versions, even with touch-action set.
  pad.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
  document.addEventListener('gesturestart', e => e.preventDefault());

  addEventListener('keydown', e => {
    const k = KEYS[e.code];
    if (!enabled || k === undefined || e.target.tagName === 'INPUT') return;
    e.preventDefault(); document.body.classList.add('keys');
    if (!e.repeat) { keys.add(k); if (typeof k === 'number') pulse |= k; }
  });
  addEventListener('keyup', e => { const k = KEYS[e.code]; if (k !== undefined) keys.delete(k); });
  const clear = () => { held.clear(); keys.clear(); pulse = 0; rest(); lit(); };
  addEventListener('blur', clear);

  return {
    layout, clear,
    enable(on) { enabled = on; clear(); },
    read(consume) {
      let x = sx, y = sy, b = pulse;
      for (const h of held.values()) if (h.bit) b |= h.bit;
      for (const k of keys) if (typeof k === 'number') b |= k;
      if (keys.has('l') || keys.has('r')) x = keys.has('r') - keys.has('l');
      if (keys.has('u') || keys.has('d')) y = keys.has('d') - keys.has('u');
      for (const g of navigator.getGamepads?.() || []) {
        if (!g?.connected) continue;
        const on = i => g.buttons[i]?.pressed, ax = g.axes[0] || 0, ay = g.axes[1] || 0;
        if (Math.hypot(ax, ay) > 0.3) { x = ax; y = ay; }
        if (on(14)) x = -1; if (on(15)) x = 1; if (on(12)) y = -1; if (on(13)) y = 1;
        if (on(0) || on(3)) b |= 1; if (on(2)) b |= 2; if (on(1)) b |= 4; if (on(5) || on(7) || on(4) || on(6)) b |= 8;
      }
      if (consume) pulse = 0;
      return packInput(x, y, b);
    },
  };
}
