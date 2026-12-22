/* Thumbs, keys and gamepads, all boiled down to one small object per tick. */
(function (HH) {
  const st = { mx: 0, down: false, jumpHeld: false }, press = { jump: 0, hit: 0, dash: 0 }, keys = new Set();
  let downAt = 0, stick = null, onPause = () => {}, letGo = () => {}, usedTouch = false, pad = {};
  const KEY = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowDown: 'd', KeyS: 'd', Space: 'jump', ArrowUp: 'jump', KeyW: 'jump', KeyK: 'jump', KeyJ: 'hit', KeyX: 'hit', KeyZ: 'jump', KeyL: 'dash', KeyC: 'dash', ShiftLeft: 'dash', ShiftRight: 'dash' };
  const fire = b => { press[b] = 1; };

  function attach({ zone, base, knob, buttons, pause }) {
    onPause = pause;
    /* The stick appears under the thumb, wherever it lands in the zone. */
    const R = 46, put = e => {
      let dx = e.clientX - stick.x, dy = e.clientY - stick.y; const d = Math.hypot(dx, dy);
      if (d > R * 1.5) { stick.x += dx * (1 - R * 1.5 / d); stick.y += dy * (1 - R * 1.5 / d); dx = e.clientX - stick.x; dy = e.clientY - stick.y; }
      const k = Math.min(1, R / (Math.hypot(dx, dy) || 1)); knob.style.transform = `translate(${dx * k}px,${dy * k}px)`;
      st.mx = Math.abs(dx) < 9 ? 0 : Math.max(-1, Math.min(1, dx / 26)); st.down = dy > 24 && dy > Math.abs(dx) * 1.1;
      const z = zone.getBoundingClientRect(); base.style.left = stick.x - z.left + 'px'; base.style.top = stick.y - z.top + 'px';
    };
    zone.addEventListener('pointerdown', e => { e.preventDefault(); usedTouch = true; if (stick) return; stick = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { zone.setPointerCapture(e.pointerId); } catch (_) {} base.classList.add('on'); put(e); });
    zone.addEventListener('pointermove', e => { if (stick && e.pointerId === stick.id) put(e); });
    letGo = () => { stick = null; st.mx = 0; st.down = false; knob.style.transform = ''; base.classList.remove('on'); base.style.left = base.style.top = ''; };
    const up = e => { if (stick && e.pointerId === stick.id) letGo(); };
    /* A thumb that stayed down through a pause picks the stick up again. */
    zone.addEventListener('pointermove', e => { if (!stick && e.pointerType === 'touch') { stick = { id: e.pointerId, x: e.clientX, y: e.clientY }; put(e); } });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) zone.addEventListener(n, up);
    for (const [name, el] of Object.entries(buttons)) {
      el.addEventListener('pointerdown', e => { e.preventDefault(); usedTouch = true; fire(name); if (name === 'jump') st.jumpHeld = true; el.classList.add('on'); try { el.setPointerCapture(e.pointerId); } catch (_) {} });
      for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, () => { if (name === 'jump') st.jumpHeld = false; el.classList.remove('on'); });
    }
    addEventListener('keydown', e => { if (e.code === 'Escape' || e.code === 'KeyP') { onPause(); return; } const k = KEY[e.code]; if (!k || (e.target.closest && e.target.closest('button') && e.code === 'Space')) return; e.preventDefault(); if (!e.repeat) { usedTouch = false; keys.add(k); if (k in press) fire(k); } });
    addEventListener('keyup', e => { const k = KEY[e.code]; if (k) keys.delete(k); });
    addEventListener('blur', () => clear());
  }
  function clear() { letGo(); keys.clear(); st.mx = 0; st.down = st.jumpHeld = false; press.jump = press.hit = press.dash = 0; }
  function gamepad() {
    const g = navigator.getGamepads && [...navigator.getGamepads()].find(Boolean); if (!g) return { mx: 0, down: false, jump: false };
    const b = i => g.buttons[i] && g.buttons[i].pressed, ax = g.axes[0] || 0, now = { jump: b(0), hit: b(2) || b(3), dash: b(1) || b(5) || b(7), start: b(9) };
    for (const k in press) if (now[k] && !pad[k]) fire(k); if (now.start && !pad.start) onPause(); pad = now;
    return { mx: b(14) ? -1 : b(15) ? 1 : Math.abs(ax) > 0.25 ? ax : 0, down: b(13) || (g.axes[1] || 0) > 0.6, jump: b(0) };
  }
  HH.Input = {
    attach, clear, get touch() { return usedTouch; },
    poll: gamepad, // while paused nothing calls read(), and Start must still resume the fight
    read(t) {
      const g = gamepad(), kx = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0), down = st.down || keys.has('d') || g.down; if (!down) downAt = t;
      const o = { mx: st.mx || kx || g.mx, down, downHeldFor: t - downAt, jump: !!press.jump, hit: !!press.hit, dash: !!press.dash, jumpHeld: st.jumpHeld || keys.has('jump') || g.jump };
      press.jump = press.hit = press.dash = 0; return o;
    },
  };
})(globalThis.HH = globalThis.HH || {});
