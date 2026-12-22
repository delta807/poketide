// Stallbreakers audio: every sound is synthesised with Web Audio. All music is original.
// Importing this module does nothing; call createAudio(), then unlock() from a user gesture.

const MUSIC_LEVEL = 0.47;
const SFX_LEVEL = 1.8;
const FADE = 0.6;
const MAX_VOICES = 24;
const BURST_WINDOW = 0.06;
const BURST_MAX = 3;

const hz = (midi) => 440 * Math.pow(2, (midi - 69) / 12);
const clamp = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);

// ---------------------------------------------------------------- composition

const PC = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
const QUALITY = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], m7b5: [0, 3, 6, 10] };

// Lead bars are "NOTE.length" tokens in sequencer steps; "r" is a rest.
// Bass entries are [step, length, degree]: 1 root, 3 third, 5 fifth, 7 seventh, 8 octave.
// Drum strings have one character per step: x = hit, o = soft hit.
const TRACKS = {
  menu: {
    bpm: 82, perBeat: 4, steps: 16, swing: 0.16, gain: 1,
    chords: 'Fmaj7 Dm7 Gm7 C7 Fmaj7 Am7 Bbmaj7 C7 Bbmaj7 Am7 Gm7 Fmaj7 Dm7 G7 Gm7 C7',
    lead: [
      'A4.3 C5.3 E5.4 r.2 D5.2 C5.2', 'D5.6 A4.2 r.4 F4.2 A4.2', 'Bb4.3 D5.3 F5.4 r.2 E5.2 D5.2', 'C5.6 G4.2 r.8',
      'A4.3 C5.3 E5.4 r.2 F5.2 G5.2', 'E5.6 C5.2 r.4 A4.2 C5.2', 'D5.4 F5.4 A5.4 G5.2 F5.2', 'G5.4 E5.4 C5.4 r.4',
      'F5.6 D5.2 A4.4 Bb4.4', 'C5.6 E5.2 G5.4 E5.4', 'D5.6 Bb4.2 F4.4 G4.4', 'A4.8 r.4 C5.2 E5.2',
      'F5.4 E5.4 D5.4 A4.4', 'B4.4 D5.4 F5.4 G5.4', 'F5.6 D5.2 Bb4.4 D5.4', 'C5.4 Bb4.4 G4.4 r.4',
    ],
    bass: [[0, 6, 1], [6, 2, 5], [8, 4, 8], [12, 4, 5]],
    comp: { at: [[2, 5], [10, 4]], gain: 0.05, wave: 'keys' },
    leadVoice: { wave: 'flute', gain: 0.15, attack: 0.02 },
    bassVoice: { wave: 'bass', gain: 0.19 },
    drums: { kick: 'x.......o.......', snare: '....o.......o...', hat: '..o...o...o...oo' },
  },
  awning: {
    bpm: 108, perBeat: 4, steps: 16, swing: 0.14, gain: 1.3,
    chords: 'Em7 A7 Em7 A7 Em7 A7 Cmaj7 B7 Cmaj7 Bm7 Am7 Em7 Cmaj7 Bm7 Am7 B7',
    lead: [
      'E5.2 r.1 E5.1 G5.2 E5.2 r.2 D5.2 B4.4', 'C#5.2 r.1 E5.1 r.2 G5.2 A5.2 G5.2 E5.4', 'E5.2 r.1 E5.1 G5.2 B5.2 r.2 A5.2 G5.4', 'E5.3 C#5.3 A4.2 r.4 B4.2 D5.2',
      'E5.2 r.1 E5.1 G5.2 E5.2 r.2 D5.2 B4.4', 'C#5.2 r.1 E5.1 r.2 G5.2 A5.2 B5.2 A5.4', 'G5.3 E5.3 B4.2 C5.2 E5.2 G5.4', 'F#5.3 D#5.3 B4.2 r.8',
      'E5.4 G5.4 B5.6 G5.2', 'F#5.4 D5.4 B4.6 r.2', 'C5.4 E5.4 A5.6 G5.2', 'E5.6 D5.2 B4.4 r.4',
      'E5.4 G5.4 B5.4 C6.2 B5.2', 'A5.4 F#5.4 D5.4 r.4', 'C5.2 E5.2 G5.2 A5.2 r.2 G5.2 E5.4', 'D#5.2 F#5.2 A5.2 B5.2 r.8',
    ],
    bass: [[0, 3, 1], [3, 3, 1], [6, 2, 8], [8, 3, 1], [11, 1, 5], [12, 2, 7], [14, 2, 5]],
    comp: { at: [[4, 1], [7, 1], [10, 2], [14, 1]], gain: 0.055, wave: 'clav' },
    leadVoice: { wave: 'brass', gain: 0.115, attack: 0.008 },
    bassVoice: { wave: 'bass', gain: 0.19 },
    drums: { kick: 'x.....o.x.x.....', snare: '....x..o....x..o', hat: 'xoxoxoxoxoxoxoxo' },
  },
  ferry: {
    bpm: 72, perBeat: 3, steps: 6, unit: 'dotted', swing: 0, gain: 1.22,
    chords: 'D Bm7 G A7 D F#m7 G A7 G A F#m7 Bm7 Em7 A7 D A7',
    lead: [
      'F#5.2 A5.1 F#5.2 E5.1', 'D5.3 B4.2 D5.1', 'G5.2 A5.1 B5.2 G5.1', 'E5.3 r.2 A4.1',
      'F#5.2 A5.1 D6.2 A5.1', 'C#6.3 A5.2 F#5.1', 'B5.2 A5.1 G5.2 D5.1', 'E5.3 C#5.2 A4.1',
      'B4.2 D5.1 G5.3', 'C#5.2 E5.1 A5.3', 'A5.2 G#5.1 A5.2 C#6.1', 'B5.3 F#5.3',
      'G5.2 F#5.1 E5.2 B4.1', 'C#5.2 E5.1 G5.2 E5.1', 'F#5.3 D5.2 A4.1', 'C#5.2 B4.1 A4.3',
    ],
    bass: [[0, 2, 1], [3, 2, 5]],
    arp: { order: [0, 1, 2, 3, 2, 1], gain: 0.06, wave: 'keys' },
    leadVoice: { wave: 'reed', gain: 0.11, attack: 0.025 },
    bassVoice: { wave: 'bass', gain: 0.2 },
    drums: { kick: 'x..o..', snare: '...o..', hat: '.oo.oo' },
  },
  wok: {
    bpm: 162, perBeat: 4, steps: 16, swing: 0, gain: 1.25,
    chords: 'Dm Dm Bb A7 Dm Gm Bb A7 Gm C7 F Bb Gm Dm Em7b5 A7',
    lead: [
      'D5.2 F5.2 A5.2 F5.2 D5.2 E5.2 F5.4', 'A5.2 D6.2 A5.2 F5.2 D5.2 E5.2 D5.4', 'D5.2 F5.2 Bb5.2 F5.2 D5.2 F5.2 Bb5.4', 'A5.2 G5.2 E5.2 C#5.2 A4.2 C#5.2 E5.4',
      'D5.2 F5.2 A5.2 F5.2 D5.2 E5.2 F5.4', 'G5.2 Bb5.2 D6.2 Bb5.2 G5.2 A5.2 Bb5.4', 'F5.2 D5.2 Bb4.2 D5.2 F5.2 G5.2 F5.4', 'E5.2 C#5.2 E5.2 G5.2 A5.4 r.4',
      'Bb5.4 G5.2 D5.2 G5.4 Bb5.4', 'C6.4 G5.2 E5.2 G5.4 C6.4', 'A5.4 F5.2 C5.2 F5.4 A5.4', 'Bb5.4 F5.2 D5.2 F5.4 Bb5.4',
      'G5.2 A5.2 Bb5.2 A5.2 G5.2 D5.2 G5.4', 'F5.2 G5.2 A5.2 G5.2 F5.2 D5.2 A4.4', 'E5.2 G5.2 Bb5.2 G5.2 E5.2 G5.2 D6.4', 'C#6.2 A5.2 G5.2 E5.2 C#5.2 E5.2 A5.4',
    ],
    bass: [[0, 2, 1], [2, 2, 8], [4, 2, 5], [6, 2, 8], [8, 2, 1], [10, 2, 8], [12, 2, 5], [14, 2, 3]],
    comp: { at: [[4, 2], [12, 2]], gain: 0.045, wave: 'clav' },
    leadVoice: { wave: 'brass', gain: 0.1, attack: 0.005 },
    bassVoice: { wave: 'bass', gain: 0.17 },
    drums: { kick: 'x.....x.x.....x.', snare: '....x.......x.oo', hat: 'x.o.x.o.x.o.x.o.' },
  },
  results: {
    bpm: 124, perBeat: 4, steps: 16, swing: 0.1, gain: 1.1,
    chords: 'C Am F G C Em F G F G Em Am F G C G7',
    lead: [
      'G5.2 E5.2 G5.2 C6.4 r.2 G5.4', 'A5.2 E5.2 C5.2 E5.4 r.2 A5.4', 'F5.2 A5.2 C6.2 A5.4 r.2 F5.4', 'G5.2 A5.2 B5.2 D6.4 r.2 B5.4',
      'G5.2 E5.2 G5.2 C6.4 r.2 E6.4', 'E6.2 B5.2 G5.2 B5.4 r.2 E5.4', 'F5.2 G5.2 A5.2 C6.4 r.2 A5.4', 'B5.4 A5.4 G5.4 r.4',
      'A5.4 C6.4 A5.2 F5.2 C5.4', 'B5.4 D6.4 B5.2 G5.2 D5.4', 'G5.4 B5.4 G5.2 E5.2 B4.4', 'C6.6 B5.2 A5.4 E5.4',
      'F5.2 A5.2 C6.4 F5.2 A5.2 C6.4', 'G5.2 B5.2 D6.4 G5.2 B5.2 D6.4', 'E6.4 C6.2 G5.2 E5.2 G5.2 C6.4', 'B5.4 G5.4 F5.4 D5.4',
    ],
    bass: [[0, 4, 1], [4, 4, 5], [8, 4, 8], [12, 2, 5], [14, 2, 3]],
    comp: { at: [[2, 2], [6, 2], [10, 2], [14, 2]], gain: 0.045, wave: 'keys' },
    leadVoice: { wave: 'flute', gain: 0.13, attack: 0.008 },
    bassVoice: { wave: 'bass', gain: 0.18 },
    drums: { kick: 'x.......x.......', snare: '....x.......x...', hat: 'x.o.x.o.x.o.x.oo' },
  },
};

function noteToMidi(name) {
  const m = /^([A-G][#b]?)(\d)$/.exec(name);
  return 12 * (Number(m[2]) + 1) + PC[m[1]];
}

function parseChord(name) {
  const m = /^([A-G][#b]?)(.*)$/.exec(name);
  return { root: PC[m[1]], iv: QUALITY[m[2]] };
}

const fold = (pc, lo) => lo + ((((pc - lo) % 12) + 12) % 12);

// Turns a track description into a flat list of events per step.
function compile(def) {
  const chords = def.chords.split(' ').map(parseChord);
  const total = chords.length * def.steps;
  const events = Array.from({ length: total }, () => []);
  chords.forEach((chord, bar) => {
    const base = bar * def.steps;
    const at = (step, ev) => events[base + step].push(ev);
    let step = 0;
    for (const token of def.lead[bar].split(' ')) {
      const [name, len] = token.split('.');
      if (name !== 'r') at(step, { kind: 'lead', midi: noteToMidi(name), len: Number(len) });
      step += Number(len);
    }
    const bassRoot = fold(chord.root, 40);
    const degree = { 1: 0, 3: chord.iv[1], 5: chord.iv[2], 7: chord.iv[3] ?? 12, 8: 12 };
    for (const [s, len, d] of def.bass) at(s, { kind: 'bass', midi: bassRoot + degree[d], len });
    const upper = chord.iv.length > 3 ? chord.iv.slice(1) : chord.iv;
    if (def.comp) {
      for (const [s, len] of def.comp.at) {
        for (const i of upper) at(s, { kind: 'comp', midi: fold(chord.root + i, 55), len });
      }
    }
    if (def.arp) {
      const root = fold(chord.root, 55);
      const ladder = [...chord.iv, 12].slice(0, 4).map((i) => root + i);
      def.arp.order.forEach((i, s) => at(s, { kind: 'arp', midi: ladder[i], len: 1 }));
    }
    for (const [drum, pattern] of Object.entries(def.drums)) {
      for (let s = 0; s < def.steps; s++) {
        if (pattern[s] !== '.') at(s, { kind: drum, vel: pattern[s] === 'x' ? 1 : 0.5 });
      }
    }
  });
  const stepDur = 60 / def.bpm / def.perBeat;
  return { events, stepDur };
}

// ---------------------------------------------------------------- synthesis

const WAVES = {
  bass: [1, 0.7, 0.5, 0.35, 0.2, 0.12, 0.08],
  flute: [1, 0.25, 0.12, 0.04],
  reed: [1, 0.15, 0.55, 0.1, 0.25, 0.05, 0.1],
  brass: [1, 0.65, 0.45, 0.3, 0.22, 0.15, 0.1, 0.06],
  keys: [1, 0.4, 0.1, 0.15, 0.03, 0.05],
  clav: [1, 0.8, 0.2, 0.55, 0.15, 0.3, 0.1, 0.18],
};

function buildKit(ctx) {
  const waves = {};
  for (const [name, partials] of Object.entries(WAVES)) {
    const imag = new Float32Array([0, ...partials]);
    waves[name] = ctx.createPeriodicWave(new Float32Array(imag.length), imag);
  }
  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = noise.getChannelData(0);
  let seed = 0x2f6e2b1;
  for (let i = 0; i < data.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    data[i] = seed / 2147483648 - 1;
  }
  return { waves, noise };
}

// `sustain` is the level (relative to peak) a note has decayed to just before release.
function envelope(param, t, dur, peak, attack, hold, sustain = 0.002) {
  const a = Math.min(attack, dur * 0.5);
  param.setValueAtTime(0, t);
  param.linearRampToValueAtTime(peak, t + a);
  if (hold > 0) param.setValueAtTime(peak, t + a + Math.min(hold, dur - a - 0.01));
  param.exponentialRampToValueAtTime(peak * sustain, t + dur);
  param.linearRampToValueAtTime(0, t + dur + (sustain > 0.01 ? 0.04 : 0.005));
}

// A voice owns its source nodes and disconnects each chain when that source ends.
function makeVoice(ctx, kit, out, onDone) {
  const sources = [];
  let live = 0;
  const track = (src, chain, start, stop) => {
    live++;
    sources.push(src);
    src.onended = () => {
      src.disconnect();
      for (const n of chain) n.disconnect();
      if (--live === 0 && onDone) onDone();
    };
    src.stop(stop);
  };
  return {
    sources,
    tone({ t, dur, f, to, glide = dur, type = 'sine', gain, attack = 0.003, hold = 0, sustain }) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      if (kit.waves[type]) osc.setPeriodicWave(kit.waves[type]);
      else osc.type = type;
      osc.frequency.setValueAtTime(f, t);
      if (to) osc.frequency.exponentialRampToValueAtTime(to, t + glide);
      envelope(g.gain, t, dur, gain, attack, hold, sustain);
      osc.connect(g);
      g.connect(out);
      osc.start(t);
      track(osc, [g], t, t + dur + 0.05);
    },
    noise({ t, dur, filter = 'bandpass', f, to, q = 1, gain, attack = 0.002, hold = 0 }) {
      const src = ctx.createBufferSource();
      const flt = ctx.createBiquadFilter();
      const g = ctx.createGain();
      src.buffer = kit.noise;
      src.loop = true;
      flt.type = filter;
      flt.Q.value = q;
      flt.frequency.setValueAtTime(f, t);
      if (to) flt.frequency.exponentialRampToValueAtTime(to, t + dur);
      envelope(g.gain, t, dur, gain, attack, hold);
      src.connect(flt);
      flt.connect(g);
      g.connect(out);
      src.start(t, Math.random() * 0.9);
      track(src, [flt, g], t, t + dur + 0.02);
    },
  };
}

// Impact layers: a click for definition, a mid slap, and a falling thump whose
// harmonics stay audible on phone speakers.
function impact(v, t, p, { size, len }) {
  v.noise({ t, dur: 0.018, filter: 'highpass', f: 2500 * p, gain: 0.55 * size });
  v.noise({ t, dur: len * 0.55, f: 1300 * p, to: 500 * p, q: 0.8, gain: 1.1 * size });
  v.tone({ t, dur: len, f: 330 * p, to: 90 * p, glide: len * 0.6, type: 'triangle', gain: 0.62 * size });
  v.tone({ t, dur: len * 0.6, f: 210 * p, to: 70 * p, type: 'square', gain: 0.2 * size });
}

const arpeggio = (v, t, p, midis, step, dur, gain, type) =>
  midis.forEach((m, i) => v.tone({ t: t + i * step, dur, f: hz(m) * p, type, gain }));

const SFX = {
  jump: (v, t, p) => v.tone({ t, dur: 0.13, f: 300 * p, to: 640 * p, type: 'triangle', gain: 0.36 }),
  airjump: (v, t, p) => {
    v.tone({ t, dur: 0.14, f: 480 * p, to: 1000 * p, type: 'triangle', gain: 0.3 });
    v.noise({ t, dur: 0.12, f: 1800 * p, to: 4200 * p, q: 1.5, gain: 0.3 });
  },
  land: (v, t, p) => {
    v.noise({ t, dur: 0.07, filter: 'lowpass', f: 1100 * p, gain: 0.45 });
    v.tone({ t, dur: 0.08, f: 240 * p, to: 110 * p, type: 'triangle', gain: 0.34 });
  },
  swing: (v, t, p) => v.noise({ t, dur: 0.085, f: 900 * p, to: 2800 * p, q: 1.6, gain: 0.42, attack: 0.025 }),
  swingHeavy: (v, t, p) => {
    v.noise({ t, dur: 0.16, f: 450 * p, to: 2000 * p, q: 1.4, gain: 0.55, attack: 0.05 });
    v.tone({ t, dur: 0.14, f: 260 * p, to: 140 * p, type: 'triangle', gain: 0.12, attack: 0.04 });
  },
  charge: (v, t, p) => {
    v.tone({ t, dur: 0.45, f: 180 * p, to: 720 * p, type: 'brass', gain: 0.2, attack: 0.15, hold: 0.2 });
    v.tone({ t, dur: 0.45, f: 184 * p, to: 742 * p, type: 'triangle', gain: 0.17, attack: 0.15, hold: 0.2 });
  },
  special: (v, t, p) => {
    arpeggio(v, t, p, [64, 71, 76, 83], 0.045, 0.18, 0.24, 'brass');
    v.noise({ t, dur: 0.3, f: 900 * p, to: 5000 * p, q: 2, gain: 0.35, attack: 0.08 });
  },
  shoot: (v, t, p) => {
    v.tone({ t, dur: 0.14, f: 1100 * p, to: 240 * p, type: 'square', gain: 0.2 });
    v.noise({ t, dur: 0.06, f: 2400 * p, q: 1, gain: 0.35 });
  },
  bounce: (v, t, p) => v.tone({ t, dur: 0.18, f: 220 * p, to: 700 * p, glide: 0.09, type: 'flute', gain: 0.4 }),
  fizzle: (v, t, p) => {
    v.noise({ t, dur: 0.26, filter: 'highpass', f: 4000 * p, to: 900 * p, gain: 0.3 });
    v.tone({ t, dur: 0.2, f: 520 * p, to: 180 * p, type: 'triangle', gain: 0.18 });
  },
  dodge: (v, t, p) => v.noise({ t, dur: 0.14, f: 3200 * p, to: 800 * p, q: 2.5, gain: 0.65, attack: 0.02 }),
  hitLight: (v, t, p) => impact(v, t, p * 1.25, { size: 0.65, len: 0.1 }),
  hitMid: (v, t, p) => impact(v, t, p, { size: 0.9, len: 0.18 }),
  hitHeavy: (v, t, p) => {
    impact(v, t, p * 0.85, { size: 1.25, len: 0.34 });
    v.noise({ t: t + 0.025, dur: 0.3, filter: 'lowpass', f: 3000 * p, to: 300 * p, gain: 0.7 });
    v.tone({ t, dur: 0.09, f: 1500 * p, to: 200 * p, type: 'square', gain: 0.22 });
  },
  armor: (v, t, p) => {
    for (const [f, g] of [[523, 0.3], [1387, 0.22], [2217, 0.12]]) v.tone({ t, dur: 0.2, f: f * p, type: 'triangle', gain: g });
    v.noise({ t, dur: 0.025, filter: 'highpass', f: 3000, gain: 0.45 });
  },
  ko: (v, t, p) => {
    impact(v, t, p * 0.8, { size: 1.2, len: 0.4 });
    v.tone({ t: t + 0.05, dur: 0.75, f: 1200 * p, to: 110 * p, type: 'brass', gain: 0.25, hold: 0.25 });
    v.noise({ t: t + 0.03, dur: 0.8, filter: 'lowpass', f: 4500 * p, to: 250 * p, gain: 0.65, hold: 0.1 });
  },
  spawn: (v, t, p) => arpeggio(v, t, p, [67, 72, 76, 79, 84], 0.05, 0.16, 0.24, 'flute'),
  pickup: (v, t, p) => arpeggio(v, t, p, [81, 88], 0.065, 0.14, 0.28, 'keys'),
  vent: (v, t, p) => {
    v.noise({ t, dur: 0.55, f: 700 * p, to: 2600 * p, q: 0.9, gain: 0.6, attack: 0.07, hold: 0.15 });
    v.tone({ t, dur: 0.4, f: 200 * p, to: 520 * p, type: 'triangle', gain: 0.16, attack: 0.08 });
  },
  mantle: (v, t, p) => {
    v.noise({ t, dur: 0.06, f: 800 * p, q: 1.5, gain: 0.55 });
    v.tone({ t: t + 0.055, dur: 0.09, f: 320 * p, to: 500 * p, type: 'triangle', gain: 0.26 });
  },
  count: (v, t, p) => v.tone({ t, dur: 0.2, f: hz(72) * p, type: 'brass', gain: 0.32, hold: 0.06 }),
  go: (v, t, p) => {
    for (const m of [72, 76, 79, 84]) v.tone({ t, dur: 0.55, f: hz(m) * p, type: 'brass', gain: 0.17, hold: 0.22 });
    v.noise({ t, dur: 0.3, filter: 'highpass', f: 3500, gain: 0.25 });
  },
  over: (v, t, p) => {
    arpeggio(v, t, p, [79, 76, 72], 0.17, 0.24, 0.27, 'brass');
    for (const m of [60, 64, 67, 72]) v.tone({ t: t + 0.51, dur: 0.75, f: hz(m) * p, type: 'brass', gain: 0.15, hold: 0.25 });
  },
  uiTap: (v, t, p) => v.tone({ t, dur: 0.06, f: 880 * p, to: 1050 * p, type: 'keys', gain: 0.3 }),
  uiBack: (v, t, p) => v.tone({ t, dur: 0.1, f: 660 * p, to: 390 * p, type: 'keys', gain: 0.32 }),
  uiPick: (v, t, p) => arpeggio(v, t, p, [76, 83], 0.055, 0.11, 0.28, 'keys'),
  join: (v, t, p) => arpeggio(v, t, p, [69, 73, 76, 81], 0.06, 0.15, 0.26, 'keys'),
  leave: (v, t, p) => arpeggio(v, t, p, [76, 72, 69], 0.08, 0.16, 0.28, 'keys'),
};

const TUNED = new Set(['count', 'go', 'over', 'spawn', 'pickup', 'uiTap', 'uiBack', 'uiPick', 'join', 'leave', 'special']);

// Per-sound level trim, balanced by rendered loudness.
const BOOST = {
  swing: 2.4, dodge: 2, uiTap: 2, hitLight: 1.8, land: 1.6, hitMid: 1.6, uiBack: 1.6, shoot: 1.5,
  jump: 1.4, airjump: 1.4, swingHeavy: 1.4, hitHeavy: 1.4, armor: 1.4, mantle: 1.4, fizzle: 1.3, bounce: 1.2,
};

const DRUMS = {
  kick: (v, t, g) => v.tone({ t, dur: 0.11, f: 190, to: 60, type: 'triangle', gain: 0.3 * g }),
  snare: (v, t, g) => v.noise({ t, dur: 0.09, f: 1900, q: 0.9, gain: 0.2 * g }),
  hat: (v, t, g) => v.noise({ t, dur: 0.035, filter: 'highpass', f: 6500, gain: 0.085 * g }),
};

// ---------------------------------------------------------------- engine

// Options are for testing: an injected (e.g. Offline) context and a longer lookahead.
export function createAudio({ context = null, lookahead = 0.15 } = {}) {
  let ctx = null;
  let kit = null;
  let musicBus = null;
  let sfxBus = null;
  let unlocked = false;
  let paused = false;
  let timer = null;
  let wanted = null;
  let current = null;
  let players = [];
  let voices = [];
  const volume = { music: 1, sfx: 1 };

  function buildGraph() {
    kit = buildKit(ctx);
    musicBus = ctx.createGain();
    sfxBus = ctx.createGain();
    musicBus.gain.value = MUSIC_LEVEL * volume.music;
    sfxBus.gain.value = SFX_LEVEL * volume.sfx;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -10;
    comp.knee.value = 8;
    comp.ratio.value = 4;
    comp.attack.value = 0.004;
    comp.release.value = 0.18;
    const trim = ctx.createGain();
    trim.gain.value = 0.95; // offsets most of the compressor's built-in makeup gain
    // Safety soft clip: linear up to 0.7, never above 0.95.
    const clip = ctx.createWaveShaper();
    const curve = new Float32Array(2049);
    for (let i = 0; i < curve.length; i++) {
      const x = i / 1024 - 1;
      const a = Math.abs(x);
      curve[i] = Math.sign(x) * (a <= 0.7 ? a : 0.7 + 0.25 * Math.tanh((a - 0.7) / 0.25));
    }
    clip.curve = curve;
    musicBus.connect(comp);
    sfxBus.connect(comp);
    comp.connect(trim);
    trim.connect(clip);
    clip.connect(ctx.destination);
  }

  function playStep(player, t) {
    const { def, song, v } = player;
    const swung = player.step % 2 ? def.swing * song.stepDur : 0;
    for (const ev of song.events[player.step]) {
      const at = t + swung;
      if (DRUMS[ev.kind]) {
        DRUMS[ev.kind](v, at, ev.vel);
        continue;
      }
      const length = ev.len * song.stepDur;
      const f = hz(ev.midi);
      if (ev.kind === 'lead') {
        const { wave, gain, attack } = def.leadVoice;
        v.tone({ t: at, dur: length * 0.96, f, type: wave, gain, attack, hold: length * 0.45, sustain: 0.2 });
      } else if (ev.kind === 'bass') {
        const { wave, gain } = def.bassVoice;
        v.tone({ t: at, dur: length * 0.95, f, type: wave, gain, attack: 0.008, hold: length * 0.35, sustain: 0.2 });
      } else {
        const { wave, gain } = def[ev.kind];
        const dur = ev.kind === 'arp' ? song.stepDur * 1.4 : length * 0.95;
        v.tone({ t: at, dur, f, type: wave, gain, attack: 0.006, sustain: 0.03 });
      }
    }
  }

  function tick() {
    const now = ctx.currentTime;
    players = players.filter((player) => {
      if (player.endsAt !== null && now >= player.endsAt + 0.3) {
        player.out.disconnect();
        return false;
      }
      // After a stall (throttled tab, interruption) carry on from now instead of bunching up.
      if (player.next < now - 0.05) player.next = now + 0.05;
      const horizon = Math.min(now + lookahead, player.endsAt ?? Infinity);
      while (player.next < horizon) {
        playStep(player, player.next);
        player.next += player.song.stepDur;
        player.step = (player.step + 1) % player.song.events.length;
      }
      return true;
    });
    if (!players.length) stopTimer();
  }

  function startTimer() {
    if (timer === null && !paused && players.length) timer = setInterval(tick, 40);
  }

  function stopTimer() {
    if (timer !== null) clearInterval(timer);
    timer = null;
  }

  function switchMusic() {
    if (!unlocked || wanted === current) return;
    const now = ctx.currentTime;
    for (const player of players) {
      if (player.endsAt !== null) continue;
      player.endsAt = now + FADE;
      const g = player.out.gain;
      const level = clamp((now - player.startedAt) / FADE, 0, 1) * player.def.gain;
      g.cancelScheduledValues(now);
      g.setValueAtTime(level, now);
      g.linearRampToValueAtTime(0, now + FADE);
    }
    current = wanted;
    if (current) {
      const def = TRACKS[current];
      const out = ctx.createGain();
      out.gain.setValueAtTime(0, now);
      out.gain.linearRampToValueAtTime(def.gain, now + FADE);
      out.connect(musicBus);
      players.push({ def, song: compile(def), out, v: makeVoice(ctx, kit, out), step: 0, next: now + 0.05, startedAt: now, endsAt: null });
    }
    if (players.length) {
      tick();
      startTimer();
    }
  }

  function wake() {
    if (context || ctx.state === 'running' || ctx.state === 'closed') return;
    ctx.resume()?.catch(() => {});
  }

  return {
    unlock() {
      if (!ctx) {
        if (context) ctx = context;
        else {
          const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
          if (!AC) return;
          ctx = new AC();
        }
        buildGraph();
      }
      paused = false;
      wake();
      // iOS Safari only starts output once a source is played inside a gesture.
      const src = ctx.createBufferSource();
      src.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
      src.connect(ctx.destination);
      src.onended = () => src.disconnect();
      src.start(0);
      unlocked = true;
      switchMusic();
      startTimer();
    },

    sfx(name, { vol = 1, pitch = 1, pan = 0 } = {}) {
      if (!unlocked || paused || !Object.hasOwn(SFX, name) || !(vol > 0)) return;
      const now = ctx.currentTime;
      voices = voices.filter((x) => x.expires > now);
      if (voices.filter((x) => x.name === name && now - x.start < BURST_WINDOW).length >= BURST_MAX) return;
      while (voices.length >= MAX_VOICES) {
        const old = voices.shift();
        old.out.gain.setTargetAtTime(0, now, 0.01);
        for (const s of old.sources) s.stop(now + 0.05);
      }
      const out = ctx.createGain();
      out.gain.value = clamp(vol, 0, 1.5) * (BOOST[name] ?? 1);
      let panner = null;
      if (pan && ctx.createStereoPanner) {
        panner = ctx.createStereoPanner();
        panner.pan.value = clamp(pan, -1, 1);
        out.connect(panner);
        panner.connect(sfxBus);
      } else out.connect(sfxBus);
      const entry = { name, start: now, expires: now + 1.6, out };
      const v = makeVoice(ctx, kit, out, () => {
        out.disconnect();
        panner?.disconnect();
        voices = voices.filter((x) => x !== entry);
      });
      entry.sources = v.sources;
      voices.push(entry);
      const spread = TUNED.has(name) ? 0.008 : 0.05;
      const p = (pitch > 0 ? pitch : 1) * (1 + (Math.random() * 2 - 1) * spread);
      SFX[name](v, now + 0.005, p);
    },

    music(id) {
      if (id !== null && !Object.hasOwn(TRACKS, id)) return;
      wanted = id;
      switchMusic();
    },

    setVolume({ music, sfx } = {}) {
      if (Number.isFinite(music)) volume.music = clamp(music, 0, 1);
      if (Number.isFinite(sfx)) volume.sfx = clamp(sfx, 0, 1);
      if (!musicBus) return;
      musicBus.gain.setTargetAtTime(MUSIC_LEVEL * volume.music, ctx.currentTime, 0.02);
      sfxBus.gain.setTargetAtTime(SFX_LEVEL * volume.sfx, ctx.currentTime, 0.02);
    },

    suspend() {
      if (!unlocked) return;
      paused = true;
      stopTimer();
      if (!context) ctx.suspend()?.catch(() => {});
    },

    resume() {
      if (!unlocked) return;
      paused = false;
      wake();
      startTimer();
    },
  };
}
