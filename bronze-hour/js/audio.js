// Bronze Hour sound. All synthesised with WebAudio: no samples, no dependencies.
// The bells and drums are computed once into small buffers at unlock, so a hit costs one or two source nodes.
//
//   const audio = createAudio();   // or createAudio(context) to render offline
//   audio.unlock();                // inside a user gesture
//   audio.play(ev, pan);           // one sim event

const MAX_VOICES = 24;
const MAX_MUSIC = 16;      // of the 24, so hits always have room
const SR = 24000;          // sample rate of the prebuilt buffers
const LOOKAHEAD = 0.25;

// Our own five-tone bronze scale, in cents above the root.
const SCALE = [0, 140, 430, 700, 840];
const ROOT = 146.83;
const note = (deg) => ROOT * 2 ** ((SCALE[((deg % 5) + 5) % 5] + 1200 * Math.floor(deg / 5)) / 1200);

export function createAudio(context) {
  let ctx = context && context.context ? context.context : context || null;
  const offline = !!(ctx && typeof ctx.startRendering === 'function');
  let ready = false, paused = false, timer = 0;
  let nodes = null, bufs = null;
  let vol = { sfx: 1, music: 1 };
  let wanted = null, seq = null;
  let seed = 0x5eed1234;
  const voices = [];
  const last = new Map();

  // Private generator: variation in sound only, never shared with the game.
  const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const jit = (amt) => 1 + (rnd() * 2 - 1) * amt;

  // ---------------------------------------------------------------- buffers

  function render(seconds, fill, peak = 0.9) {
    const n = Math.ceil(seconds * SR), buf = ctx.createBuffer(1, n, SR), d = buf.getChannelData(0);
    fill(d, n);
    let max = 1e-9;
    for (let i = 0; i < n; i++) max = Math.max(max, Math.abs(d[i]));
    const fade = Math.min(n, Math.floor(SR * 0.05));
    for (let i = 0; i < n; i++) d[i] *= (peak / max) * Math.min(1, (n - i) / fade);
    return buf;
  }

  // partials: [frequency, amplitude, decay seconds to -60 dB, beat Hz]
  function addPartials(d, partials, attack = 0.001) {
    for (const [f, a, t60, beat = 0] of partials) {
      const k = Math.exp(-6.9 / (t60 * SR)), ph = rnd() * 6.283;
      let env = a;
      for (let i = 0; i < d.length && env > 1e-4; i++) {
        const t = i / SR, rise = t < attack ? t / attack : 1;
        const b = beat ? 0.75 + 0.25 * Math.cos(6.283 * beat * t) : 1;
        d[i] += Math.sin(6.283 * f * t + ph) * env * b * rise;
        env *= k;
      }
    }
  }

  function addNoise(d, at, t60, amp, lp = 1, hp = 0) {
    const k = Math.exp(-6.9 / (t60 * SR));
    let env = amp, low = 0, slow = 0;
    for (let i = Math.floor(at * SR); i < d.length && env > 1e-4; i++) {
      low += lp * (rnd() * 2 - 1 - low);
      slow += hp * (low - slow);
      d[i] += (low - slow) * env;
      env *= k;
    }
  }

  // Church-bell style ratios: hum, prime, tierce, quint, nominal and the uneven ones above.
  const bellPartials = (f, t) => [
    [f * 0.5, 0.35, t, 0.7], [f, 1, t * 0.85, 1.6], [f * 1.183, 0.7, t * 0.7, 2.3],
    [f * 1.506, 0.45, t * 0.55], [f * 2, 0.75, t * 0.5, 3.1], [f * 2.514, 0.4, t * 0.34],
    [f * 2.662, 0.3, t * 0.3], [f * 3.011, 0.3, t * 0.24], [f * 4.166, 0.2, t * 0.14], [f * 5.433, 0.12, t * 0.08],
  ];

  function build() {
    const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const nd = noise.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = rnd() * 2 - 1;

    bufs = {
      noise,
      // the parry bell, prime at 520 Hz
      bell: render(2.6, (d) => { addPartials(d, bellPartials(520, 2.8)); addNoise(d, 0, 0.018, 1.6, 0.8, 0.2); }),
      // a cracked bell: every partial split into a sour pair, then the metal tearing
      crack: render(1.5, (d) => {
        const p = [];
        for (const [f, a, t] of bellPartials(430, 1.6)) p.push([f * 0.985, a, t * 0.8, 11], [f * 1.047, a * 0.8, t * 0.6, 17]);
        addPartials(d, p);
        for (const at of [0, 0.021, 0.055, 0.1]) addNoise(d, at, 0.05, 5 - at * 25, 0.9, 0.35);
        addPartials(d, [[2310, 0.8, 0.3, 23], [3170, 0.6, 0.22, 31], [3890, 0.4, 0.18]]);
        // driven hard, so it is dense as well as sharp
        let max = 0;
        for (const x of d) max = Math.max(max, Math.abs(x));
        for (let i = 0; i < d.length; i++) d[i] = Math.tanh(3 * d[i] / max);
      }),
      // the deep bell, prime at 196 Hz, swelling in
      toll: render(3.8, (d) => { addPartials(d, bellPartials(196, 4.4), 0.12); addNoise(d, 0, 0.05, 0.5, 0.25); }),
      // small bronze key for the music, 440 Hz
      key: render(0.9, (d) => {
        addPartials(d, [[440, 1, 0.9, 5], [440 * 2.76, 0.38, 0.3], [440 * 5.4, 0.14, 0.1], [880, 0.12, 0.45]], 0.002);
        addNoise(d, 0, 0.008, 0.5, 0.7, 0.15);
      }),
      // body blow: a falling knock with a slap on top, driven so small speakers hear it
      punch: render(0.32, (d) => {
        let ph = 0;
        for (let i = 0; i < d.length; i++) {
          const t = i / SR;
          ph += 6.283 * (175 + 330 * Math.exp(-t * 34)) / SR;
          d[i] = Math.tanh(3.5 * Math.sin(ph)) * Math.exp(-t * 17) * Math.min(1, t / 0.001);
        }
        addNoise(d, 0, 0.08, 3, 0.5, 0.12);
      }),
      drum: render(0.55, (d) => {
        let ph = 0;
        for (let i = 0; i < d.length; i++) {
          const t = i / SR;
          ph += 6.283 * (72 + 110 * Math.exp(-t * 24)) / SR;
          d[i] = (Math.sin(ph) + 0.6 * Math.sin(ph * 2.3) * Math.exp(-t * 10) + 0.4 * Math.sin(ph * 3.9) * Math.exp(-t * 16)) * Math.exp(-t * 9) * Math.min(1, t / 0.002);
        }
        addNoise(d, 0, 0.05, 2, 0.35, 0.06);
      }),
    };
  }

  // ---------------------------------------------------------------- graph

  function graph() {
    const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };

    // Last in line: a soft clip that is straight up to 0.75 and can never pass 0.97.
    const clip = ctx.createWaveShaper();
    const curve = new Float32Array(2049);
    for (let i = 0; i < curve.length; i++) {
      const x = i / 1024 - 1, a = Math.abs(x);
      curve[i] = Math.sign(x) * (a < 0.75 ? a : 0.75 + 0.22 * Math.tanh((a - 0.75) / 0.22));
    }
    clip.curve = curve;
    clip.connect(ctx.destination);

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -9; comp.knee.value = 6; comp.ratio.value = 14;
    comp.attack.value = 0.002; comp.release.value = 0.16;
    comp.connect(clip);
    const master = gain(0.74, comp);

    const conv = ctx.createConvolver();
    const n = Math.floor(ctx.sampleRate * 1.2), ir = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      let low = 0;
      for (let i = 0; i < n; i++) {
        low += 0.45 * (rnd() * 2 - 1 - low);
        d[i] = low * Math.exp(-5.8 * i / n) * (1 - i / n);
      }
    }
    conv.buffer = ir;
    conv.connect(gain(0.6, master));

    const sfx = gain(vol.sfx, master);
    sfx.connect(gain(0.22, conv));
    const music = gain(vol.music, master);
    music.connect(gain(0.18, conv));
    const duckG = gain(1, music);
    nodes = { sfx, music, duck: duckG };
  }

  // ---------------------------------------------------------------- voices

  function drop(v, at) {
    try {
      v.env.gain.cancelScheduledValues(at);
      v.env.gain.setTargetAtTime(0, at, 0.006);
      v.src.stop(Math.max(at + 0.04, v.start));
    } catch { /* already stopped */ }
  }

  // Makes room at time t. Returns false when the new sound matters less than everything playing.
  function claim(t, end, pri, isMusic) {
    for (let i = voices.length - 1; i >= 0; i--) if (voices[i].end <= ctx.currentTime) voices.splice(i, 1);
    // Judged instant by instant, since some voices are scheduled to start a little later.
    const crowded = (list, max) => {
      for (const at of [t, ...list.map((v) => v.start).filter((x) => x > t && x < end)]) {
        const on = list.filter((v) => v.start <= at && v.end > at);
        if (on.length >= max) return on;
      }
      return null;
    };
    for (;;) {
      const pool = (isMusic && crowded(voices.filter((v) => v.music), MAX_MUSIC)) || crowded(voices, MAX_VOICES);
      if (!pool) return true;
      let victim = null;
      for (const v of pool) if (!victim || v.pri < victim.pri || (v.pri === victim.pri && v.start < victim.start)) victim = v;
      if (victim.pri > pri) return false;
      drop(victim, Math.max(ctx.currentTime, t));
      voices.splice(voices.indexOf(victim), 1);
    }
  }

  // source -> [filter] -> env -> [pan] -> bus
  function voice(src, o, dur) {
    const t = o.t, end = t + dur;
    if (!claim(t, end, o.pri, o.music)) return null;
    const env = ctx.createGain(), chain = [src];
    if (o.filter) {
      const f = ctx.createBiquadFilter();
      f.type = o.filter; f.Q.value = o.q ?? 1;
      f.frequency.setValueAtTime(o.f0, t);
      if (o.f1) f.frequency.exponentialRampToValueAtTime(o.f1, t + (o.sweep ?? dur));
      chain.push(f);
    }
    chain.push(env);
    const g = env.gain, a = o.a ?? 0.002;
    g.setValueAtTime(0, t);
    g.linearRampToValueAtTime(o.g, t + a);
    if (o.hold) g.setValueAtTime(o.g, t + a + o.hold);
    if (!o.ring) g.exponentialRampToValueAtTime(o.g * 0.001, end - 0.005);
    else g.setValueAtTime(o.g, end - 0.03); // buffers carry their own decay
    g.linearRampToValueAtTime(0, end);
    if (o.pan && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, o.pan));
      chain.push(p);
    }
    for (let i = 0; i < chain.length - 1; i++) chain[i].connect(chain[i + 1]);
    chain[chain.length - 1].connect(o.bus);
    const v = { src, env, start: t, end, pri: o.pri, music: !!o.music };
    voices.push(v);
    src.onended = () => {
      for (const n of chain) n.disconnect();
      const i = voices.indexOf(v);
      if (i >= 0) voices.splice(i, 1);
    };
    return v;
  }

  // a prebuilt buffer, played at `rate`, cut at `len` seconds if given
  function hit(o, name, rate = 1, len) {
    const src = ctx.createBufferSource();
    src.buffer = bufs[name]; src.playbackRate.value = rate;
    const full = bufs[name].duration / rate, dur = len ? Math.min(len, full) : full;
    if (!voice(src, { ...o, ring: !len }, dur)) return;
    src.start(o.t); src.stop(o.t + dur);
  }

  function hiss(o, dur, type, f0, f1, q) {
    const src = ctx.createBufferSource();
    src.buffer = bufs.noise; src.loop = true;
    if (!voice(src, { ...o, filter: type, f0, f1, q }, dur)) return;
    src.start(o.t, rnd() * 0.9); src.stop(o.t + dur);
  }

  function tone(o, dur, type, f0, f1) {
    const src = ctx.createOscillator();
    src.type = type;
    src.frequency.setValueAtTime(f0, o.t);
    if (f1) src.frequency.exponentialRampToValueAtTime(f1, o.t + dur);
    if (!voice(src, o, dur)) return;
    src.start(o.t); src.stop(o.t + dur);
  }

  // ---------------------------------------------------------------- effects

  // Each gets `p(gain, extra)`, which fills in time, bus, pan and priority.
  const SFX = {
    raise: (p) => { hiss(p(0.3, { a: 0.012 }), 0.08, 'bandpass', 1500, 2400, 1.4); tone(p(0.08), 0.07, 'sine', 880 * jit(0.03)); },
    dodge: (p) => { hiss(p(0.55, { a: 0.05, sweep: 0.09 }), 0.22, 'bandpass', 450, 1700 * jit(0.1), 1.1); hiss(p(0.12, { a: 0.03 }), 0.16, 'highpass', 2600, 3400, 0.7); },
    swing: (p, e) => {
      const lv = Math.max(1, Math.min(3, e.lv | 0 || 1));
      const [g, dur, lo, hi] = [[0.5, 0.11, 1300, 3200], [0.55, 0.18, 750, 2200], [0.85, 0.29, 340, 1400]][lv - 1];
      hiss(p(g, { a: dur * 0.45, sweep: dur * 0.6 }), dur, 'bandpass', lo, hi * jit(0.08), 1.6);
      if (lv === 3) tone(p(0.18, { a: 0.08 }), 0.28, 'triangle', 130 * jit(0.04), 260);
    },
    touch: (p) => { tone(p(0.2, { a: 0.001 }), 0.04, 'triangle', 2500 * jit(0.05), 1900); },
    parry: (p, e) => {
      const r = jit(0.012);
      hit(p(e.perfect ? 1.3 : 0.7, { pri: 5 }), 'bell', r);
      hiss(p(e.perfect ? 0.5 : 0.35, { pri: 4 }), 0.05, 'highpass', 2200);
      if (!e.perfect) return;
      hit(p(0.85, { pri: 5 }), 'bell', r * 1.5); // a fifth up
      tone(p(0.6, { pri: 4, a: 0.003 }), 0.3, 'sine', 150, 46);
      hit(p(0.6, { pri: 4 }), 'punch', 0.8);
    },
    block: (p, e) => {
      const lv = Math.max(1, Math.min(3, e.lv | 0 || 1));
      hit(p(0.2 + lv * 0.09), 'bell', (0.86 - lv * 0.09) * jit(0.04), 0.09 + lv * 0.05);
      hit(p(0.25 + lv * 0.11), 'punch', (1.25 - lv * 0.12) * jit(0.04));
    },
    hurt: (p, e) => {
      const lv = Math.max(1, Math.min(3, e.lv | 0 || 1));
      if (e.armor) { // taken on the chin: dull clank, no slap
        hit(p(0.45), 'bell', 0.5 * jit(0.03), 0.14);
        hit(p(0.35, { filter: 'lowpass', f0: 700 }), 'punch', 0.9 * jit(0.04));
        return;
      }
      hit(p(0.38 + lv * 0.17), 'punch', (1.3 - lv * 0.14) * jit(0.05));
      hiss(p(0.1 + lv * 0.08), 0.03 + lv * 0.02, 'bandpass', 2600 * jit(0.1), 900, 0.8);
      if (e.counter) { hiss(p(0.6), 0.06, 'highpass', 3000, 1800); hit(p(0.3), 'bell', 1.9 * jit(0.02), 0.22); }
      if (e.ring) { hit(p(0.45, { pri: 4 }), 'bell', 0.66 * jit(0.02)); tone(p(0.45), 0.35, 'sine', 130, 48); }
      if (e.thrown) { hit(p(0.34, { t: 0.05 }), 'drum', 1.3 * jit(0.03)); hit(p(0.2, { t: 0.05 }), 'bell', 0.38, 0.5); }
    },
    crack: (p) => {
      hit(p(1.5, { pri: 5 }), 'crack', jit(0.015));
      hit(p(0.45, { pri: 4 }), 'bell', 0.93);
      hit(p(0.6, { pri: 4 }), 'punch', 1);
      hiss(p(0.9, { pri: 4 }), 0.16, 'highpass', 3200, 1200);
      tone(p(0.22, { pri: 4 }), 0.4, 'sine', 140, 42);
    },
    grab: (p) => { hiss(p(0.4, { a: 0.03 }), 0.13, 'bandpass', 900, 500, 1); hit(p(0.42, { t: 0.04 }), 'punch', 0.95 * jit(0.04)); },
    tech: (p) => {
      hit(p(0.34), 'key', 2.3 * jit(0.02), 0.12); hit(p(0.3, { t: 0.055 }), 'key', 3.1 * jit(0.02), 0.14);
      hiss(p(0.35, { a: 0.02 }), 0.14, 'bandpass', 700, 2000, 1);
    },
    clash: (p) => {
      hit(p(0.62, { pri: 4 }), 'bell', 1.18 * jit(0.02), 0.7);
      hit(p(0.45, { pri: 4 }), 'crack', 1.4 * jit(0.02), 0.25);
      hit(p(0.5), 'punch', 1.1 * jit(0.04));
    },
    feint: (p) => { hiss(p(0.45, { a: 0.05 }), 0.1, 'bandpass', 2300 * jit(0.08), 800, 2); },
    thud: (p) => {
      hit(p(0.26), 'drum', 1.1 * jit(0.05));
      hit(p(0.42), 'punch', 0.85 * jit(0.05));
      hit(p(0.3), 'bell', 0.62 * jit(0.02), 0.8); // the floor is a bell
    },
    ringout: (p) => {
      tone(p(0.3, { a: 0.05, pri: 4 }), 1.2, 'triangle', 980, 130);
      hiss(p(0.45, { a: 0.3, pri: 4 }), 1.3, 'bandpass', 1800, 220, 1.5);
      hit(p(0.28, { t: 1.0, pri: 4 }), 'toll', 0.82);
    },
    toll: (p) => {
      hit(p(0.42, { pri: 5, a: 0.05 }), 'toll', 1);
      hit(p(0.3, { pri: 4, a: 0.3 }), 'bell', 0.5654); // fifth over the deep bell
      hiss(p(0.2, { a: 0.4, pri: 3 }), 0.55, 'bandpass', 300, 1600, 1.2);
    },
    round: (p, e) => {
      if (e.why === 'ring') { hit(p(0.35, { pri: 5 }), 'toll', 0.84); tone(p(0.22, { pri: 4 }), 0.7, 'triangle', 420, 90); }
      else if (e.why === 'time') { for (const t of [0, 0.34]) hit(p(0.55, { t, pri: 5 }), 'bell', 0.75, 1.1); }
      else { hit(p(0.36, { pri: 5 }), 'toll', 1); hit(p(0.26, { pri: 4 }), 'drum', 1.1); }
      if (e.perfect) [10, 12, 13, 15].forEach((d, i) => hit(p(0.3, { t: 0.45 + i * 0.11, pri: 4 }), 'key', note(d) / 440));
    },
    go: (p) => {
      hit(p(0.3, { pri: 4 }), 'drum', 1.3);
      hit(p(0.38, { pri: 4 }), 'bell', note(8) / 520, 0.6);
      hit(p(0.5, { t: 0.13, pri: 4 }), 'bell', note(10) / 520, 1.4);
    },
    next: (p) => { hit(p(0.42, { pri: 4 }), 'bell', note(7) / 520, 1.3); hit(p(0.16, { pri: 3 }), 'drum', 1.4); },
    over: (p) => {
      [[0, 5], [0.24, 8], [0.48, 7], [0.82, 10]].forEach(([t, d]) => hit(p(0.29, { t, pri: 4 }), 'bell', note(d) / 520, 1.6));
      hit(p(0.24, { t: 0.82, pri: 4 }), 'toll', note(0) / 196);
    },
    again: (p) => { hit(p(0.3), 'key', note(10) / 440); hit(p(0.3, { t: 0.09 }), 'key', note(13) / 440); },
  };

  const UI = {
    tap: (p) => { hit(p(0.34), 'key', note(13) / 440 * jit(0.02), 0.1); },
    pick: (p) => { hit(p(0.3), 'key', note(10) / 440); hit(p(0.32, { t: 0.07 }), 'key', note(13) / 440); },
    back: (p) => { hit(p(0.24), 'key', note(10) / 440, 0.25); hit(p(0.24, { t: 0.07 }), 'key', note(7) / 440, 0.35); },
    start: (p) => {
      hit(p(0.26), 'drum', 1.35);
      [5, 8, 10].forEach((d, i) => hit(p(0.34, { t: i * 0.08 }), 'bell', note(d) / 520, 1.3));
    },
  };

  function fire(table, name, e, pan) {
    if (!ready || vol.sfx <= 0 || !Object.hasOwn(table, name)) return;
    if (!offline && (paused || ctx.state !== 'running')) { wake(); return; }
    try {
      const now = ctx.currentTime + 0.005;
      // two identical sounds in the same few milliseconds only get louder, so keep one
      const key = `${name}:${e.i ?? ''}:${e.lv ?? ''}`;
      if (now - (last.get(key) ?? -1) < 0.025) return;
      last.set(key, now);
      const p = (g, x = {}) => ({ bus: nodes.sfx, pan, pri: 3, ...x, g, t: now + (x.t || 0) });
      table[name](p, e);
    } catch (err) { console.warn('audio', name, err); }
  }

  // ---------------------------------------------------------------- music

  // Fight: 40 bars of 16 steps, then round again with the interlock shifted.
  // `core` is the slow melody (scale degrees), one tone per half bar; the two metal parts weave around it.
  const SECTIONS = [
    { name: 'A', core: [0, 0, 2, 1, 0, 0, 3, 2], lead: false, drums: 1 },
    { name: 'B', core: [3, 3, 4, 2, 5, 4, 2, 1], lead: true, drums: 2 },
    { name: 'C', core: [1, 1, 1, 1, -1, -1, 0, 0], lead: true, drums: 0 },
    { name: "A'", core: [0, 2, 2, 3, 0, 3, 4, 2], lead: true, drums: 1 },
    { name: "B'", core: [5, 4, 5, 7, 6, 4, 3, 1], lead: true, drums: 2 },
  ];
  // "hammer" plays where this is x, "anvil" fills the holes
  const WEAVE = ['x.xx.x.xx.x..x.x', 'xx.x..xx.x.xx.x.', 'x..xx.x.x.xx..x.'];
  const DRUMS = ['x.........x.....', 'x.....x.x.....x.', 'x..x..x.x.x..xx.'];
  const LEAD = { 0: 0, 6: 2, 12: 1, 22: 3, 28: 2 }; // step within two bars -> offset from the core tone

  function fightStep(tr, n, t, dt) {
    const bar = Math.floor(n / 16), s = n % 16, pass = Math.floor(bar / 40);
    const sec = SECTIONS[Math.floor(bar / 8) % 5], inSec = bar % 8, hot = tr.hot;
    const core = sec.core[inSec];
    const tone0 = s < 8 ? core : core + (inSec % 4 === 3 ? -1 : 0);
    const m = (g, x = {}) => ({ bus: tr.gain, music: true, pri: 1, ...x, g, t: t + (x.t || 0) });
    const key = (g, deg, x, len) => hit(m(g, x), 'key', note(deg) / 440, len);

    const weave = WEAVE[(Math.floor(bar / 8) + pass) % 3];
    const hammer = weave[s] === 'x';
    const sparse = sec.drums === 0 && inSec < 6 && !hot;
    if (hammer) {
      const fig = [0, 2, 1, 0][(s + inSec) % 4];
      if (!sparse || s % 4 === 0) key(s % 4 === 0 ? 0.23 : 0.16, tone0 + 5 + fig, { pan: -0.35 }, 0.42);
    } else if (!sparse && (inSec > 0 || bar % 40 > 7 || pass > 0 || s > 7)) {
      key(0.125, tone0 + 7 + [0, 1, 0, -1][(s >> 1) % 4], { pan: 0.35 }, 0.3);
    }
    if (hot && s % 2 === 1) key(0.05, tone0 + 12 + ((s >> 1) % 3), { pan: hammer ? 0.5 : -0.5 }, 0.16);

    // the gong marks the top of every four bars
    if (s === 0 && inSec % 4 === 0) hit(m(0.18, { pri: 2 }), 'toll', note(core) / 196, 2.4);
    if (sec.lead && (inSec % 4 < 2 || sec.name === "B'")) {
      const off = LEAD[(inSec % 2) * 16 + s];
      if (off !== undefined) hit(m(0.19, { pri: 2 }), 'bell', note(core + off + (pass % 2 ? 7 : 5)) / 520, 1.1);
    }

    const level = hot ? Math.max(1, sec.drums) + (sec.drums === 2 ? 0 : 1) : sec.drums;
    if (DRUMS[level][s] === 'x') hit(m(s === 0 ? 0.31 : 0.22, { pri: 2 }), 'drum', s === 0 ? 0.9 : s % 8 === 6 ? 1.45 : 1.12);
    if (inSec === 7 && s >= 12) hit(m(0.14 + (s - 12) * 0.06, { pri: 2 }), 'drum', 1.3 + (s - 12) * 0.12, 0.2); // fill
    if (sec.drums && (s % 4 === 2 || (hot && s % 2 === 1))) hiss(m(0.07), 0.05, 'highpass', 3600);
    if (hot && s % 8 === 4) hiss(m(0.16), 0.11, 'bandpass', 1800, 1500, 0.9);

    const bassAt = sec.drums ? [0, 3, 6, 10] : [0, 10];
    if (hot ? s % 2 === 0 : bassAt.includes(s)) {
      const oct = s === 6 || s === 14 ? 0 : -5;
      tone(m(0.14, { pri: 2, a: 0.006, filter: 'lowpass', f0: 1400, f1: 400 }), dt * 1.8, 'sawtooth', note(core + oct));
    }
  }

  // Menu: 32 slow bars of eight eighths. A few bells, a low drone, much air.
  const MENU_CORE = [0, 2, 1, 3, 0, 4, 2, 1];
  const MENU_LINES = [
    { 0: 5, 5: 7, 11: 6 },
    { 2: 8, 4: 7, 8: 5, 14: 3 },
    { 0: 10, 6: 8, 9: 9, 12: 7 },
    { 4: 5, 10: 3 },
  ];

  function menuStep(tr, n, t, dt) {
    const bar = Math.floor(n / 8), s = n % 8, phrase = Math.floor(bar / 8) % 4;
    const core = MENU_CORE[Math.floor(bar / 4) % 8];
    const m = (g, x = {}) => ({ bus: tr.gain, music: true, pri: 1, ...x, g, t: t + (x.t || 0) });
    const d = MENU_LINES[(phrase + (bar % 4 >= 2 ? 1 : 0)) % 4][(bar % 2) * 8 + s];
    if (d !== undefined) hit(m(0.2, { pri: 2, pan: s % 2 ? 0.25 : -0.25 }), 'bell', note(d + (core > 2 ? 1 : 0)) / 520);
    if (s === 0 && bar % 4 === 0) hit(m(0.34, { pri: 2 }), 'toll', note(core) / 196);
    if (s === 0 && bar % 2 === 0) tone(m(0.11, { a: dt * 4, hold: dt * 6 }), dt * 16, 'triangle', note(core));
    if (s === 0 && bar % 2 === 1) tone(m(0.06, { a: dt * 3 }), dt * 8, 'triangle', note(core + 3));
    if (phrase > 0 && s % 2 === 1 && (bar + s) % 3 === 0) hit(m(0.055, { pan: s > 3 ? 0.6 : -0.6 }), 'key', note(core + 10 + (s % 4)) / 440);
    if (phrase >= 2 && s === 0 && bar % 2 === 0) hit(m(0.16), 'drum', 0.75);
  }

  const stepTime = (tr) => tr.name === 'menu' ? 60 / 72 / 2 : 60 / (tr.hot ? 131 : 128) / 4;

  function tick() {
    if (!ready || !seq || (!offline && (paused || ctx.state !== 'running'))) return;
    try {
      const now = ctx.currentTime;
      if (seq.next < now - 0.05) seq.next = now + 0.05; // back from a sleeping tab: don't replay the gap
      while (seq.next < now + LOOKAHEAD) {
        const dt = stepTime(seq);
        if (vol.music > 0) (seq.name === 'menu' ? menuStep : fightStep)(seq, seq.n, seq.next, dt);
        seq.next += dt; seq.n++;
      }
    } catch (err) { console.warn('audio music', err); }
  }

  function applyMusic() {
    if (!ready) return;
    const name = wanted === 'menu' ? 'menu' : wanted ? 'fight' : null;
    const hot = wanted === 'last';
    if (seq && seq.name === name) { seq.hot = hot; return; } // fight <-> last: same tune carries on
    const now = ctx.currentTime;
    if (seq) {
      const old = seq.gain, g = old.gain;
      g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.linearRampToValueAtTime(0, now + 1.2);
      if (!offline) setTimeout(() => old.disconnect(), 6000);
      seq = null;
    }
    if (!name) return;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(1, now + 1);
    gain.connect(nodes.duck);
    seq = { name, hot, gain, n: 0, next: now + 0.06 };
    tick();
  }

  // ---------------------------------------------------------------- lifecycle

  function wake() {
    if (!ctx || offline || paused || ctx.state === 'running' || ctx.state === 'closed') return;
    try { ctx.resume()?.catch(() => {}); } catch { /* needs a gesture */ }
  }

  function unlock() {
    try {
      if (!ctx) {
        const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!AC) return;
        ctx = new AC();
      }
      if (!ready) {
        build(); graph(); ready = true;
        if (!offline) {
          timer = setInterval(tick, 60);
          // iOS drops to 'interrupted' after calls and app switches; the next touch brings it back
          for (const type of ['pointerdown', 'touchend', 'keydown']) globalThis.addEventListener?.(type, wake, { capture: true, passive: true });
        }
        applyMusic();
      }
      if (!offline) {
        paused = false;
        wake();
        const s = ctx.createBufferSource(); // older iOS wants a sound started inside the gesture
        s.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
        s.connect(ctx.destination);
        s.onended = () => s.disconnect();
        s.start();
      }
    } catch (err) { console.warn('audio unlock', err); }
  }

  function duck(amount = 0.6, seconds = 0.6) {
    if (!ready) return;
    try {
      const g = nodes.duck.gain, now = ctx.currentTime;
      const to = 1 - Math.max(0, Math.min(1, +amount || 0)), len = Math.max(0.1, +seconds || 0);
      g.cancelScheduledValues(now);
      g.setValueAtTime(g.value, now);
      g.linearRampToValueAtTime(to, now + 0.03);
      g.setValueAtTime(to, now + Math.max(0.04, len * 0.6));
      g.linearRampToValueAtTime(1, now + len);
    } catch (err) { console.warn('audio duck', err); }
  }

  function set(o = {}) {
    for (const k of ['sfx', 'music']) if (Number.isFinite(o[k])) vol[k] = Math.max(0, Math.min(1, o[k]));
    if (!ready) return;
    const now = ctx.currentTime;
    for (const k of ['sfx', 'music']) {
      const g = nodes[k].gain;
      g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.linearRampToValueAtTime(vol[k], now + 0.05);
    }
  }

  return {
    unlock,
    play: (ev, pan = 0) => { if (ev) fire(SFX, ev.k, ev, +pan || 0); },
    ui: (name) => fire(UI, name, {}, 0),
    music: (track) => {
      wanted = track === 'menu' || track === 'fight' || track === 'last' ? track : null;
      try { applyMusic(); } catch (err) { console.warn('audio music', err); }
    },
    duck,
    set,
    pause: () => {
      paused = true;
      if (ready && !offline) try { ctx.suspend()?.catch(() => {}); } catch { /* closed */ }
    },
    resume: () => { paused = false; wake(); },
    // The music scheduler. A timer drives it live; an offline render calls it by hand.
    tick,
    get voices() { return ready ? voices.filter((v) => v.start <= ctx.currentTime && v.end > ctx.currentTime).length : 0; },
  };
}
