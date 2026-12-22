/* Sound and music, all synthesised. The score is original: D minor, 5 parts, thicker each phase. */
(function (HH) {
  let ac, master, music, sfx, noise, on = true, timer = 0, next = 0, step = 0, level = 0, song = null;
  const f = n => 440 * 2 ** ((n - 69) / 12);
  const vol = kind => (window.PTMode ? window.PTMode.level(kind) : 1); // PokéTide's volume sliders, 1 at their defaults

  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    ac = new C(); master = ac.createDynamicsCompressor(); const out = ac.createGain(); out.gain.value = on ? 0.8 : 0; master.connect(out); out.connect(ac.destination); master.out = out;
    music = ac.createGain(); music.gain.value = 0.34 * vol('music'); music.connect(master); sfx = ac.createGain(); sfx.gain.value = 0.75 * vol('sfx'); sfx.connect(master);
    /* Short echo, like the hall effect on the old hardware. */
    const d = ac.createDelay(0.5), fb = ac.createGain(), w = ac.createGain(), lp = ac.createBiquadFilter(); d.delayTime.value = 0.19; fb.gain.value = 0.38; w.gain.value = 0.3; lp.frequency.value = 2200; music.connect(d); sfx.connect(d); d.connect(lp); lp.connect(fb); fb.connect(d); lp.connect(w); w.connect(master);
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const a = noise.getChannelData(0); let h = 0; for (let i = 0; i < a.length; i++) { if (i % 3 === 0) h = Math.random() * 2 - 1; a[i] = h; }
  }
  function tone(t, freq, len, o = {}) {
    const g = ac.createGain(), v = o.v ?? 0.2; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + (o.a ?? 0.005)); g.gain.setValueAtTime(v, t + Math.max(o.a ?? 0.005, len * (o.hold ?? 0.1))); g.gain.exponentialRampToValueAtTime(0.0008, t + len); g.connect(o.to || sfx);
    for (const det of o.det || [0]) { const q = ac.createOscillator(); q.type = o.w || 'square'; q.frequency.setValueAtTime(freq, t); if (o.end) q.frequency.exponentialRampToValueAtTime(o.end, t + len); q.detune.value = det; q.connect(g); q.start(t); q.stop(t + len + 0.02); }
  }
  function hiss(t, len, o = {}) {
    const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; s.loop = true; b.type = o.type || 'lowpass'; b.frequency.setValueAtTime(o.f || 1000, t); if (o.end) b.frequency.exponentialRampToValueAtTime(o.end, t + len); b.Q.value = o.q || 0.8;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(o.v ?? 0.4, t + (o.a ?? 0.004)); g.gain.exponentialRampToValueAtTime(0.0008, t + len); s.connect(b); b.connect(g); g.connect(o.to || sfx); s.start(t, Math.random() * 0.5); s.stop(t + len + 0.02);
  }

  const FX = {
    jump: t => tone(t, 260, 0.13, { end: 520, v: 0.10 }), jump2: t => { tone(t, 390, 0.15, { end: 820, v: 0.10 }); }, land: t => hiss(t, 0.09, { f: 500, v: 0.18 }),
    dash: t => hiss(t, 0.2, { type: 'bandpass', f: 900, end: 3600, v: 0.35, q: 1.5 }), swing: (t, e) => hiss(t, 0.12, { type: 'bandpass', f: 2600 - e.n * 500, end: 700, v: 0.25, q: 2 }),
    hit: (t, e) => { for (const k of e.big ? [1, 2.76, 5.4] : [1.35, 3.7]) tone(t, 290 * k, e.big ? 0.8 : 0.35, { w: 'sine', v: 0.16 / k ** 0.4 }); hiss(t, 0.1, { f: 2400, v: 0.35 }); tone(t, 130, 0.12, { end: 50, w: 'triangle', v: 0.5 }); },
    parry: t => { for (const k of [1, 1.5, 2.76, 5.4]) tone(t, 440 * k, 0.9, { w: 'sine', v: 0.16 }); hiss(t, 0.08, { type: 'highpass', f: 3000, v: 0.3 }); },
    warn: t => { for (const i of [0, 0.13]) tone(t + i, 587, 0.09, { v: 0.09 }); }, lock: t => tone(t, 880, 0.14, { v: 0.11 }), tick: t => { tone(t, 146, 0.12, { w: 'sawtooth', v: 0.12 }); },
    slam: (t, e) => { const v = e.soft ? 0.35 : 0.9; tone(t, 110, 0.5, { end: 28, w: 'sine', v }); hiss(t, e.soft ? 0.3 : 0.7, { f: 900, end: 90, v: v * 0.8 }); }, whoosh: t => hiss(t, 0.7, { type: 'bandpass', f: 300, end: 1500, v: 0.7, a: 0.2, q: 1.2 }),
    spike: t => { hiss(t, 0.25, { f: 1800, end: 200, v: 0.4 }); }, boom: t => { hiss(t, 0.5, { f: 2400, end: 110, v: 0.6 }); tone(t, 150, 0.35, { end: 36, w: 'triangle', v: 0.5 }); }, rattle: t => { for (let i = 0; i < 9; i++) tone(t + i * 0.075, 1500 + (i * 677) % 900, 0.09, { w: 'triangle', v: 0.09 }); },
    charge: t => { tone(t, 60, 1.4, { end: 420, w: 'sawtooth', v: 0.18, a: 0.5, hold: 0.8, det: [-9, 9] }); }, beam: t => { hiss(t, 1.9, { type: 'bandpass', f: 700, end: 420, v: 0.8, q: 0.7, a: 0.05 }); tone(t, 90, 1.8, { w: 'sawtooth', v: 0.22, hold: 0.8, det: [-20, 0, 17] }); }, pant: t => hiss(t, 0.8, { f: 500, end: 160, v: 0.35, a: 0.2 }), rumble: t => hiss(t, 0.9, { f: 160, end: 70, v: 0.9, a: 0.2 }),
    roar: t => { for (const [b, v] of [[74, 0.3], [111, 0.2]]) tone(t, b * 1.7, 1.7, { end: b * 0.6, w: 'sawtooth', v, a: 0.12, hold: 0.45, det: [-34, -7, 21, 40] }); hiss(t, 1.6, { type: 'bandpass', f: 900, end: 260, v: 0.9, a: 0.14, q: 0.8 }); },
    hurt: t => { tone(t, 420, 0.3, { end: 110, w: 'sawtooth', v: 0.24 }); hiss(t, 0.18, { f: 1600, v: 0.35 }); }, heart: t => [74, 78, 81, 86].forEach((n, i) => tone(t + i * 0.06, f(n), 0.18, { v: 0.1 })), respawn: t => tone(t, 300, 0.3, { end: 700, w: 'triangle', v: 0.2 }),
    break: t => { FX.boom(t); FX.parry(t); tone(t + 0.1, 220, 1.2, { end: 40, w: 'sawtooth', v: 0.3, det: [-20, 20] }); }, rise: t => tone(t, 50, 0.9, { end: 130, w: 'sawtooth', v: 0.25, a: 0.2, det: [-12, 14] }), crumble: t => { for (let i = 0; i < 7; i++) hiss(t + i * 0.13, 0.4, { f: 700 - i * 60, end: 90, v: 0.6 }); },
    dying: t => { FX.roar(t); FX.break(t); }, freed: t => [62, 69, 74, 78, 81, 86, 90].forEach((n, i) => tone(t + i * 0.16, f(n), 1.6, { w: 'triangle', v: 0.13 })), lose: t => [62, 58, 55, 50].forEach((n, i) => tone(t + i * 0.22, f(n), 0.6, { w: 'sawtooth', v: 0.14, det: [-8, 8] })), ui: t => { tone(t, 587, 0.07, { v: 0.08 }); tone(t + 0.06, 880, 0.1, { v: 0.08 }); },
  };

  /* 16 steps a bar, 8 bars. Chords: Dm Bb Gm A / Dm F Eb A */
  const ROOT = [38, 34, 31, 33, 38, 41, 39, 33], CH = [[62, 65, 69], [58, 62, 65], [55, 58, 62], [57, 61, 64], [62, 65, 69], [60, 65, 69], [58, 63, 67], [57, 61, 67]];
  const LEAD = { 0: [[0, 74, 6], [6, 72, 2], [8, 69, 4], [12, 70, 4]], 1: [[0, 74, 8], [10, 77, 2], [12, 76, 4]], 2: [[0, 74, 6], [6, 70, 2], [8, 67, 8]], 3: [[0, 69, 4], [4, 73, 4], [8, 76, 8]], 4: [[0, 81, 6], [6, 77, 2], [8, 74, 4], [12, 77, 4]], 5: [[0, 79, 6], [6, 77, 2], [8, 72, 8]], 6: [[0, 75, 4], [4, 79, 4], [8, 82, 6], [14, 81, 2]], 7: [[0, 81, 8], [8, 79, 4], [12, 73, 4]] };
  function schedule() {
    if (!ac || !song) return; if (next < ac.currentTime - 0.3) next = ac.currentTime + 0.05;
    while (next < ac.currentTime + 0.22) {
      const spb = 60 / [84, 138, 144, 156][level] / 4, s = step % 16, bar = (step >> 4) % 8, t = next, to = music, c = CH[bar], r = ROOT[bar];
      if (s === 0) for (const n of c) tone(t, f(n - (level ? 0 : 12)), spb * 16.5, { w: 'sawtooth', v: level ? 0.028 : 0.05, a: spb * 3, hold: 0.8, det: [-11, 9], to });
      if (level === 0) { if (s % 4 === 0) tone(t, f(c[(s / 4 + bar) % 3] + 12), 1.4, { w: 'sine', v: 0.12, to }); if (s === 0) tone(t, f(r), spb * 15, { w: 'triangle', v: 0.3, hold: 0.6, to }); }
      else {
        const pat = level === 3 ? '1011011010110111' : '1001001010010010'; if (pat[s] === '1') tone(t, f(r + (s === 6 || s === 14 ? 12 : 0)), spb * 1.7, { w: 'sawtooth', v: 0.24, to, det: [-6, 6] });
        if (s % 8 === 0 || (level > 1 && s === 6) || (level === 3 && s % 4 === 0)) { tone(t, 150, 0.2, { end: 42, w: 'sine', v: 0.75, to }); }
        if (s % 8 === 4) { hiss(t, 0.2, { type: 'highpass', f: 1200, v: 0.32, to }); tone(t, 210, 0.1, { end: 130, w: 'triangle', v: 0.3, to }); } if (s % 2 === 0 || level === 3) hiss(t, 0.045, { type: 'highpass', f: 6500, v: s % 4 === 2 ? 0.14 : 0.07, to });
        if (bar === 7 && s >= 12) tone(t, 190 - (s - 12) * 26, 0.14, { end: 60, w: 'sine', v: 0.5, to });
        if (level > 1 && s % 2 === 0) tone(t, f(c[(s / 2) % 3] + 12), spb * 1.6, { v: 0.045, to });
        for (const [at, n, len] of LEAD[bar]) if (at === s) { tone(t, f(n), spb * len * 1.05, { w: 'sawtooth', v: 0.085, hold: 0.6, a: 0.015, det: [-7, 7], to }); if (level === 3) tone(t, f(n - 12), spb * len, { v: 0.05, hold: 0.6, to }); }
      }
      next += spb; step++;
    }
  }
  HH.Audio = {
    init, play(e) { if (ac && FX[e.type]) try { FX[e.type](ac.currentTime + 0.001, e); } catch (_) { /* a lost sound must not stop the game */ } },
    /* 0 title, 1-3 fight phases, null for silence */
    song(l) { if (l === song) return; song = l; if (l === null) return; level = l; step = 0; if (ac) next = ac.currentTime + 0.08; clearInterval(timer); song = l === 0 ? 'title' : l; timer = setInterval(schedule, 60); },
    stop() { song = null; clearInterval(timer); }, duck(v) { if (ac) music.gain.setTargetAtTime((v ? 0.1 : 0.34) * vol('music'), ac.currentTime, 0.1); },
    toggle(v) { on = v; if (ac) master.out.gain.setTargetAtTime(v ? 0.8 : 0, ac.currentTime, 0.02); }, suspend(v) { if (ac) v ? ac.suspend() : ac.resume(); }, get on() { return on; },
  };
})(globalThis.HH = globalThis.HH || {});
