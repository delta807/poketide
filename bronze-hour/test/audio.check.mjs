// Renders every sound and both tunes offline in Chromium and measures them.
//   node test/audio.check.mjs
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');

const src = readFileSync(new URL('../js/audio.js', import.meta.url), 'utf8');
const browser = await chromium.launch();
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'warning' || m.type() === 'error') errors.push(m.text()); });

const out = await page.evaluate(async (code) => {
  const { createAudio } = await import(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })));
  const RATE = 44100;

  function fft(re, im) {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) {
      let bit = n >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
    }
    for (let len = 2; len <= n; len <<= 1) {
      const a = -2 * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a);
      for (let i = 0; i < n; i += len) {
        for (let k = 0, cr = 1, ci = 0; k < len / 2; k++) {
          const p = i + k, q = p + len / 2, tr = re[q] * cr - im[q] * ci, ti = re[q] * ci + im[q] * cr;
          re[q] = re[p] - tr; im[q] = im[p] - ti; re[p] += tr; im[p] += ti;
          [cr, ci] = [cr * wr - ci * wi, cr * wi + ci * wr];
        }
      }
    }
  }

  function measure(buf, seconds) {
    const L = buf.getChannelData(0), R = buf.getChannelData(1);
    let peak = 0, nan = 0, end = 0;
    for (let i = 0; i < L.length; i++) {
      if (!Number.isFinite(L[i]) || !Number.isFinite(R[i])) { nan++; continue; }
      const a = Math.max(Math.abs(L[i]), Math.abs(R[i]));
      if (a > peak) peak = a;
      if (a > 0.001) end = i; // -60 dBFS
    }
    // loudest 100 ms, a fair stand-in for how loud a short sound feels
    const w = RATE / 10;
    let loud = 0, sum = 0;
    for (let i = 0, acc = 0; i < L.length; i++) {
      const s = (L[i] * L[i] + R[i] * R[i]) / 2;
      acc += s; sum += s;
      if (i >= w) acc -= (L[i - w] * L[i - w] + R[i - w] * R[i - w]) / 2;
      loud = Math.max(loud, acc / w);
    }
    let tail = 0;
    for (let i = L.length - w; i < L.length; i++) tail = Math.max(tail, Math.abs(L[i]), Math.abs(R[i]));
    // energy by band, over non-overlapping windows
    const N = 8192;
    let low = 0, mid = 0, high = 0;
    for (let at = 0; at < L.length; at += N) {
      const re = new Float64Array(N), im = new Float64Array(N);
      for (let i = 0; i < N && at + i < L.length; i++) re[i] = (L[at + i] + R[at + i]) / 2;
      fft(re, im);
      for (let k = 1; k < N / 2; k++) {
        const f = k * RATE / N, e = re[k] * re[k] + im[k] * im[k];
        if (f < 150) low += e; else if (f <= 4000) mid += e; else high += e;
      }
    }
    const tot = low + mid + high || 1;
    return {
      peak, nan, tail, loud: Math.sqrt(loud), rms: Math.sqrt(sum / (end + 1)),
      len: end / RATE, low: low / tot, mid: mid / tot, high: high / tot, seconds,
    };
  }

  // drive(audio, t) runs every `every` seconds of render time
  async function run(seconds, drive, every = 0.1) {
    const ctx = new OfflineAudioContext(2, Math.ceil(seconds * RATE), RATE);
    const audio = createAudio(ctx);
    audio.unlock(); audio.unlock();
    let most = 0;
    const call = (t) => { drive(audio, t); most = Math.max(most, audio.voices); };
    call(0);
    for (let t = every; t < seconds - 0.01; t += every) {
      const at = t;
      ctx.suspend(at).then(() => { call(at); ctx.resume(); });
    }
    return { ...measure(await ctx.startRendering(), seconds), voices: most };
  }

  const once = (fn) => (a, t) => { if (t === 0) fn(a); };
  const events = [
    { k: 'raise' }, { k: 'dodge' }, { k: 'swing', lv: 1 }, { k: 'swing', lv: 2 }, { k: 'swing', lv: 3 }, { k: 'touch' },
    { k: 'parry', perfect: false }, { k: 'parry', perfect: true },
    { k: 'block', lv: 1 }, { k: 'block', lv: 2 }, { k: 'block', lv: 3 },
    { k: 'hurt', lv: 1 }, { k: 'hurt', lv: 2 }, { k: 'hurt', lv: 3 }, { k: 'hurt', lv: 2, counter: true },
    { k: 'hurt', lv: 3, ring: true }, { k: 'hurt', lv: 3, thrown: 1 }, { k: 'hurt', lv: 1, armor: 1 },
    { k: 'crack' }, { k: 'grab' }, { k: 'tech' }, { k: 'clash' }, { k: 'feint' }, { k: 'thud' }, { k: 'ringout' }, { k: 'toll' },
    { k: 'round', why: 'ko' }, { k: 'round', why: 'ring' }, { k: 'round', why: 'time' }, { k: 'round', why: 'ko', perfect: true },
    { k: 'go' }, { k: 'next' }, { k: 'over' }, { k: 'again' },
  ];
  const name = (e) => [e.k, e.why, e.lv, e.perfect ? 'perfect' : '', e.counter ? 'counter' : '', e.ring ? 'ring' : '',
    e.thrown ? 'thrown' : '', e.armor ? 'armor' : ''].filter(Boolean).join(' ');

  const rows = [];
  for (const e of events) rows.push({ name: name(e), ...(await run(6, once((a) => a.play(e, 0)))) });
  for (const u of ['tap', 'pick', 'back', 'start']) rows.push({ name: `ui ${u}`, ...(await run(6, once((a) => a.ui(u)))) });

  const music = [];
  for (const m of ['menu', 'fight', 'last']) {
    music.push({ name: m, ...(await run(20, (a, t) => { if (t === 0) a.music(m); a.tick(); })) });
  }
  // two full passes of each tune, to catch anything that only breaks late in the form
  music.push({ name: 'fight 160s', ...(await run(160, (a, t) => { if (t === 0) a.music('fight'); a.tick(); })) });
  music.push({ name: 'menu 220s', ...(await run(220, (a, t) => { if (t === 0) a.music('menu'); a.tick(); })) });

  // worst case: the hottest music with a pile of loud events every 50 ms
  const stress = await run(8, (a, t) => {
    if (t === 0) a.music('last');
    a.tick();
    if (t < 5) for (let i = 0; i < 6; i++) a.play({ ...events[[7, 18, 25, 13, 26, 23][(i + Math.round(t * 20)) % 6]], i }, i / 3 - 1);
  }, 0.05);

  const fades = await run(8, (a, t) => {
    if (t === 0) a.music('menu');
    if (Math.abs(t - 2) < 0.01) a.music('fight');
    if (Math.abs(t - 3) < 0.01) a.duck(0.8, 0.7);
    if (Math.abs(t - 4) < 0.01) a.music('last');
    if (Math.abs(t - 5) < 0.01) a.music(null);
    a.tick();
  });
  const muted = await run(3, (a, t) => {
    if (t === 0) { a.set({ sfx: 0, music: 0 }); a.music('fight'); a.play({ k: 'crack' }); a.ui('start'); }
    a.tick();
  });

  // nothing may throw before unlock, on junk input, or without WebAudio at all
  const guard = [];
  const poke = (a) => {
    a.play({ k: 'parry' }); a.play(null); a.play({ k: 'nope' }); a.play({ k: 'constructor' }); a.ui('zzz');
    a.music('fight'); a.duck(1, 1); a.set({ sfx: 0.5 }); a.set(); a.pause(); a.resume(); a.tick(); void a.voices;
  };
  try { poke(createAudio()); } catch (e) { guard.push('before unlock: ' + e.message); }
  const AC = window.AudioContext;
  try {
    window.AudioContext = undefined; window.webkitAudioContext = undefined;
    const a = createAudio(); a.unlock(); poke(a);
  } catch (e) { guard.push('no AudioContext: ' + e.message); }
  window.AudioContext = AC;
  // a real context: unlock, play, pause, resume
  try {
    const a = createAudio(); a.unlock(); a.unlock(); a.music('menu');
    await new Promise((r) => setTimeout(r, 300));
    poke(a); a.unlock(); a.play({ k: 'junk' }); a.play({ k: 'parry', perfect: true }, 5);
    await new Promise((r) => setTimeout(r, 300));
  } catch (e) { guard.push('live: ' + e.message); }

  return { rows, music, stress, fades, muted, guard };
}, src);

await browser.close();

const db = (x) => (x > 0 ? (20 * Math.log10(x)).toFixed(1) : '-inf');
const pct = (x) => Math.round(x * 100);
const table = (rows) => {
  console.log('name'.padEnd(20), 'peak  loud100ms   rms     len s  <150%  150-4k%  >4k%  voices');
  for (const r of rows) {
    console.log(r.name.padEnd(20), r.peak.toFixed(3), db(r.loud).padStart(8), db(r.rms).padStart(8),
      r.len.toFixed(2).padStart(7), String(pct(r.low)).padStart(5), String(pct(r.mid)).padStart(7),
      String(pct(r.high)).padStart(6), String(r.voices).padStart(6));
  }
};
table(out.rows);
console.log('\nmusic (len = last sample over -60 dBFS; loud and rms in dBFS)');
table([...out.music, { name: 'stress', ...out.stress }, { name: 'fades', ...out.fades }, { name: 'muted', ...out.muted }]);

const fail = [...out.guard, ...errors];
const check = (ok, msg) => { if (!ok) fail.push(msg); };
for (const r of [...out.rows, ...out.music, { name: 'stress', ...out.stress }, { name: 'fades', ...out.fades }]) {
  check(r.nan === 0, `${r.name}: NaN`);
  check(r.peak <= 1, `${r.name}: clips (${r.peak})`);
  check(r.peak > 0.005, `${r.name}: silent`);
  check(r.voices <= 24, `${r.name}: ${r.voices} voices`);
}
for (const r of out.rows) {
  check(r.tail < 0.001, `${r.name}: still sounding at ${r.seconds} s`);
  check(r.mid >= 0.6, `${r.name}: only ${pct(r.mid)}% in 150 Hz-4 kHz`);
}
check(out.fades.tail < 0.001, 'music(null) does not reach silence');
check(out.muted.peak < 1e-4, `muted still sounds (${out.muted.peak})`);

const by = Object.fromEntries(out.rows.map((r) => [r.name, r]));
const loud = (n) => 20 * Math.log10(by[n].loud);
const top = ['parry perfect', 'crack'];
const quiet = ['raise', 'touch'];
for (const r of out.rows) {
  if (!top.includes(r.name)) for (const t of top) check(loud(r.name) < loud(t), `${r.name} is as loud as ${t}`);
  if (!quiet.includes(r.name)) for (const q of quiet) check(loud(r.name) > loud(q), `${r.name} is as quiet as ${q}`);
}
check(loud('parry perfect') > loud('parry'), 'perfect parry not louder than parry');
for (const k of ['swing', 'block', 'hurt']) check(loud(`${k} 1`) < loud(`${k} 3`), `${k} weight does not rise with lv`);

console.log(fail.length ? `\nFAIL\n  ${fail.join('\n  ')}` : '\nall checks passed');
process.exit(fail.length ? 1 : 0);
