// All sound is made here with WebAudio. Nothing is loaded.
(function () {
  const PR = window.PR, PT = window.PTMode; let ac, out, sfx, music, noise, timer, beat = 0; // PT: PokéTide's own settings, when it runs inside PokéTide
  const S = PR.sound = { on: !(PT && PT.muted), music: true };
  S.wake = () => { // must run from a tap
    if (!ac) {
      try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
      const k = ac.createDynamicsCompressor(), bus = kind => { const g = ac.createGain(); g.gain.value = .5 * (PT ? PT.level(kind) : 1); g.connect(k); return g; }; k.connect(ac.destination); sfx = out = bus('sfx'); music = bus('music');
      noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ac.state === 'suspended') ac.resume();
    if (!timer) timer = setInterval(tick, 210);
  };
  const env = (t, a, len, v) => { const g = ac.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + len); g.connect(out); return g; };
  function tone(type, f0, f1, len, v, wait = 0) { const t = ac.currentTime + wait, o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len); o.connect(env(t, .008, len, v)); o.start(t); o.stop(t + len + .02); }
  function hiss(f0, f1, len, v, wait = 0, q = 1) { const t = ac.currentTime + wait, n = ac.createBufferSource(), b = ac.createBiquadFilter(); n.buffer = noise; n.loop = true; b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + len); n.connect(b); b.connect(env(t, .02, len, v)); n.start(t, Math.random() * .5); n.stop(t + len + .02); }
  const FX = {
    tap: () => tone('triangle', 520, 700, .06, .15),
    pop: () => { tone('sine', 180, 720, .16, .4); hiss(1800, 5000, .12, .15); },
    whoosh: () => hiss(400, 2600, .26, .5),
    hit: () => { tone('square', 190, 55, .16, .3); hiss(2400, 500, .13, .7); },
    big: () => { tone('sawtooth', 150, 34, .42, .45); hiss(1600, 160, .4, .9); tone('sine', 78, 38, .5, .7); },
    ko: () => { [520, 440, 350, 230].forEach((f, i) => tone('square', f, f * .92, .15, .16, i * .12)); hiss(900, 200, .3, .5, .5); },
    heal: () => [523, 659, 784, 1047].forEach((f, i) => tone('sine', f, f, .22, .2, i * .07)),
    bell: () => { for (const m of [1, 2.02, 2.76, 5.4]) tone('sine', 196 * m, 195 * m, 1.3 / m ** .4, .28 / m ** .5); },
    honk: () => { tone('sawtooth', 300, 250, .24, .22); tone('square', 452, 370, .24, .14); },
    steam: () => hiss(3000, 6500, .7, .5, 0, .6),
    rain: () => hiss(5000, 2500, .9, .3, 0, .5),
    wind: () => hiss(300, 1400, .9, .8, 0, 3),
    snip: () => { hiss(6000, 7500, .05, .6); hiss(5000, 8000, .07, .7, .11); },
    drum: () => { for (let i = 0; i < 14; i++) hiss(900, 500, .05, .22 + i * .03, i * .045); tone('sine', 120, 50, .3, .6, .66); },
    cheer: () => { hiss(900, 1500, 1.1, .5, 0, .7); [660, 880, 990].forEach((f, i) => tone('triangle', f, f * 1.06, .2, .1, .1 + i * .1)); },
    coin: () => { tone('square', 988, 988, .07, .14); tone('square', 1319, 1319, .3, .14, .07); },
    turn: () => { tone('triangle', 392, 392, .12, .25); tone('triangle', 587, 587, .2, .25, .1); },
    win: () => [523, 523, 659, 784, 659, 784, 1047].forEach((f, i) => tone('square', f, f, .2, .15, i * .13)),
  };
  S.play = n => { if (S.on && ac && FX[n]) FX[n](); };
  // A small music-box waltz of our own.
  const TUNE = [67, 0, 71, 74, 0, 71, 72, 0, 76, 79, 0, 0, 77, 0, 74, 71, 0, 74, 72, 67, 64, 60, 0, 0, 69, 0, 72, 77, 0, 72, 71, 0, 74, 79, 0, 74, 76, 74, 72, 71, 69, 66, 67, 0, 62, 55, 0, 0], BASS = [43, 48, 43, 48, 41, 43, 50, 43];
  function tick() {
    if (!S.on || !S.music || !ac || document.hidden) return;
    out = music;
    const i = beat++ % 48, n = TUNE[i], hz = m => 440 * 2 ** ((m - 69) / 12);
    if (n) tone('triangle', hz(n + 12), hz(n + 12), .34, .05);
    if (i % 6 === 0) tone('sine', hz(BASS[i / 6]), hz(BASS[i / 6]), .5, .13); else if (i % 2 === 0) tone('sine', hz(BASS[(i / 6) | 0] + 19), hz(BASS[(i / 6) | 0] + 19), .16, .04);
    out = sfx;
  }
})();
