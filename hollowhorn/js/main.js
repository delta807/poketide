/* Ties it together: the clock, the screens and the heads-up display. */
(function (HH) {
  const $ = id => document.getElementById(id), { Sim, Input, Audio } = HH, body = document.body;
  const PT = window.PTMode; // settings and the way back when this runs inside PokéTide (js/core/mode-shell.js there)
  let view = HH.createView($('view'));
  if (!view) { $('title').innerHTML = '<h2>No 3D here</h2><p>This browser has WebGL turned off, and the fight needs it. Try another browser.</p>'; return; }
  const calm = PT ? PT.calm : matchMedia('(prefers-reduced-motion: reduce)').matches; view.calm = calm;
  /* Phones can take the graphics away from a page in the background. Pause, then build everything again. */
  let lost = false;
  $('view').addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; if (screen === 'play') pause(); });
  $('view').addEventListener('webglcontextrestored', () => { view = HH.createView($('view')); view.calm = calm; lost = false; resize(); });
  const store = { get(k) { try { return JSON.parse(localStorage.getItem('hollowhorn.' + k)); } catch (_) { return null; } }, set(k, v) { try { localStorage.setItem('hollowhorn.' + k, JSON.stringify(v)); } catch (_) { /* private mode */ } } };
  let S, screen = 'title', mode = 'casual', last = 0, acc = 0, clock = 0, endAt = 0, seen = {}, cardT = 0, tipT = 0, shown = {}, backTo = 'title';

  const TIPS = {
    slam: 'Get out from under it, then jump the shockwave', slam2: 'Two fists. Keep moving', slam3: 'Three fists. Keep moving', low: 'It is sweeping the floor. Get up high', high: 'It is sweeping up high. Get to the floor',
    lanterns: 'Hit a falling lantern to send it back', beam: 'Fire on the floor. Get up high', roots: 'Do not stand still', clap: 'Both hands. Climb to the top slab',
  };
  const say = (id, text, sec) => { $(id).textContent = text; $(id).classList.add('on'); if (id === 'card') cardT = clock + sec; else tipT = clock + sec; };
  const go = s => { screen = s; body.dataset.screen = s; resize(); Input.clear(); };

  function idle() { S = Sim.create('casual', { seed: 3 }); S.titan.state = 'fight'; S.titan.brain = (function* () { for (;;) yield; })(); }
  function start(m, opts) {
    mode = m; S = Sim.create(m, Object.assign({ seed: (Math.random() * 1e9) | 0 }, opts)); view.reset(); acc = 0; endAt = 0; shown = {}; $('nums').textContent = '';
    if (!opts) seen = {}; body.classList.toggle('nothumbs', !Input.touch && matchMedia('(hover: hover) and (pointer: fine)').matches);
    Audio.init(); Audio.duck(false); Audio.song(S.phase); go('play'); say('card', 'Hollowhorn', 2.4);
  }
  const time = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');

  function onEvent(e) {
    view.event(e); Audio.play(e);
    if (e.type === 'attack' && TIPS[e.name]) { seen[e.name] = (seen[e.name] || 0) + 1; if (seen[e.name] <= (mode === 'casual' ? 2 : 1)) say('tip', TIPS[e.name], 2.4); }
    if (e.type === 'slam' && S.titan.hands.some(h => h.open) && !(seen.open > 2)) { seen.open = (seen.open || 0) + 1; say('tip', 'It is stuck. Hit the glowing hand!', 2); }
    if (e.type === 'break') say('tip', 'It is down. Hit the skull!', 3);
    if (e.type === 'phase') say('card', e.n === 2 ? 'The wall is breaking' : 'It is furious', 2.6);
    if (e.type === 'crumble') Audio.song(S.phase);
    if (e.type === 'hit' || e.type === 'parry') number(e);
    if (e.type === 'dying') { Audio.stop(); say('card', '', 0); }
    if (e.type === 'hurt' && navigator.vibrate && !(PT && !PT.vibration)) try { navigator.vibrate(35); } catch (_) { /* not allowed here */ }
    if (e.type === 'win') endAt = clock + 0.6; if (e.type === 'lose') { Audio.stop(); endAt = clock + 1.3; }
  }
  function number(e) {
    const q = view.project(e.x, e.y + 0.8, e.z || 0); if (!q) return; const b = document.createElement('b');
    b.textContent = e.type === 'parry' ? 'Return!' : e.dmg; b.className = e.big || e.type === 'parry' ? 'big' : ''; b.style.left = Math.min(94, Math.max(6, q[0] * 100 + (Math.random() - 0.5) * 5)) + '%'; b.style.top = Math.max(14, q[1] * 100) + '%';
    b.onanimationend = () => b.remove(); $('nums').append(b); if ($('nums').childElementCount > 10) $('nums').firstChild.remove();
  }
  function finish() {
    endAt = 0;
    if (S.over === 'lose') {
      $('loseText').textContent = S.titan.hp > S.titan.maxHp * 0.1 ? `Hollowhorn has ${Math.ceil(S.titan.hp / S.titan.maxHp * 100)}% left.` : 'So close. It was nearly down.';
      $('cont').textContent = S.phase > 1 ? `Continue from phase ${S.phase}` : 'Try again'; $('over').hidden = S.phase === 1; Audio.song(0); go('lose');
    } else {
      const g = Sim.grade(S), best = store.get('best') || {}, old = best[mode], fast = !old || S.time < old.time; if (fast) { best[mode] = { time: S.time, grade: g }; store.set('best', best); }
      $('rank').textContent = g; $('winText').textContent = `${time(S.time)}, ${S.hitsTaken} ${S.hitsTaken === 1 ? 'hit' : 'hits'} taken${S.continues ? `, ${S.continues} ${S.continues === 1 ? 'continue' : 'continues'}` : ''}.${fast && old ? ' New best time.' : ''}`;
      $('tryTitan').hidden = mode === 'titan'; Audio.song(0); go('win');
    }
  }
  function bestLine() { const b = store.get('best') || {}; $('best').textContent = [['casual', 'Casual'], ['titan', 'Titan']].filter(([k]) => b[k]).map(([k, n]) => `${n} best ${time(b[k].time)}, rank ${b[k].grade}`).join('\n'); }

  function hud() {
    const p = S.player, T = S.titan, set = (k, v, fn) => { if (shown[k] !== v) { shown[k] = v; fn(v); } };
    set('hearts', p.hp + '/' + p.maxHp, () => { $('hearts').innerHTML = Array.from({ length: p.maxHp }, (_, i) => `<i class="${i < p.hp ? '' : 'off'}"></i>`).join(''); });
    set('hp', (T.hp / T.maxHp).toFixed(3), v => { $('hpNow').style.transform = $('hpLag').style.transform = `scaleX(${v})`; }); set('guard', (T.guard / 100).toFixed(2), v => { $('guardNow').style.transform = `scaleX(${v})`; });
    set('flash', view.calm ? 0 : view.flash().toFixed(2), v => { $('flash').style.opacity = v; });
    if (cardT && clock > cardT) { $('card').classList.remove('on'); cardT = 0; } if (tipT && clock > tipT) { $('tip').classList.remove('on'); tipT = 0; }
  }

  function resize() { const c = $('stage'), w = c.clientWidth, h = c.clientHeight; if (!w || !h) return; const k = 264 / Math.min(w, h); view.G.resize(Math.max(2, Math.round(w * k)), Math.max(2, Math.round(h * k))); if (screen === 'paused' && !lost) { view.update(S, 0, 'play'); view.draw(S); } }
  function frame(now) {
    requestAnimationFrame(frame); const dt = Math.min(0.1, (now - last) / 1000 || 0); last = now; if (screen === 'paused') Input.poll(); if (screen === 'paused' || lost) return; clock += dt; acc += dt;
    while (acc >= Sim.DT) { acc -= Sim.DT; Sim.step(S, screen === 'play' ? Input.read(clock) : { mx: 0 }); for (const e of S.events.splice(0)) if (screen === 'play') onEvent(e); }
    const quiet = screen === 'title' || screen === 'help'; view.update(S, dt, quiet ? 'title' : 'play'); view.draw(S); if (screen === 'play') hud(); if (endAt && clock > endAt) finish();
  }

  const setSound = v => { Audio.toggle(v); if (PT) PT.muted = !v; else store.set('sound', v); document.querySelectorAll('[data-act=sound]').forEach(b => { b.textContent = v ? 'Sound on' : 'Sound off'; }); };
  const pause = () => { if (screen === 'play' && !S.over) { go('paused'); Audio.duck(true); } else if (screen === 'paused') { go('play'); Audio.duck(false); } };
  const ACT = {
    help: () => { backTo = screen; go('help'); }, back: () => go(backTo), resume: pause, quit: () => { idle(); view.reset(); bestLine(); Audio.duck(false); Audio.song(0); go('title'); },
    again: () => start(mode), sound: () => setSound(!Audio.on), menu: () => PT.menu(), full: () => { const d = document; if (d.fullscreenElement) d.exitFullscreen(); else d.documentElement.requestFullscreen().then(() => window.screen.orientation && window.screen.orientation.lock && window.screen.orientation.lock('landscape').catch(() => {})).catch(() => {}); },
    continue: () => (S.phase > 1 ? start(mode, { phase: S.phase, hitsTaken: S.hitsTaken, continues: S.continues + 1, time: S.time }) : start(mode)),
  };
  /* Browsers send no click for a second finger, so taps are read from the finger lifting. */
  let tapped = -Infinity;
  const tap = e => { const b = e.target.closest && e.target.closest('[data-go],[data-act]'); if (!b) return;
    if (e.type === 'click') { if (performance.now() - tapped < 500) return; } else { if (e.pointerType !== 'touch' || !b.contains(document.elementFromPoint(e.clientX, e.clientY))) return; tapped = performance.now(); } Audio.init(); Audio.play({ type: 'ui' }); if (b.dataset.go) start(b.dataset.go); else ACT[b.dataset.act](); b.blur(); };
  addEventListener('click', tap); addEventListener('pointerup', tap);
  addEventListener('pointerdown', e => { if (e.pointerType === 'touch') body.classList.remove('nothumbs'); }, true);
  addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('gesturestart', e => e.preventDefault());
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (screen === 'play') pause(); Audio.suspend(true); } else Audio.suspend(false); });
 $('full').hidden = !document.fullscreenEnabled; $('toMenu').hidden = !PT;
  Input.attach({ zone: $('zone'), base: $('base'), knob: $('knob'), buttons: { jump: $('bJump'), hit: $('bHit'), dash: $('bDash') }, pause });
  new ResizeObserver(resize).observe($('stage'));
  if (PT ? PT.muted : store.get('sound') === false) setSound(false); idle(); bestLine(); resize(); requestAnimationFrame(frame);
  HH.debug = { get S() { return S; }, start };
})(globalThis.HH = globalThis.HH || {});
