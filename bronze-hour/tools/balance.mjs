// Plays the bots against each other and prints what a balance pass needs.
//   node tools/balance.mjs [level=2] [rounds per ordered pair=150] [seed=1]
//   node tools/balance.mjs worth [level=2] [rounds=400]      what each move is worth
import { IN, RULES, INTRO, newMatch, step } from '../js/sim.js';
import { FIGHTERS } from '../js/fighters.js';
import { createBot } from '../js/ai.js';

const IDS = FIGHTERS.map((f) => f.id);
const pct = (a, b) => (b ? `${Math.round(100 * a / b)}` : '-');
const pad = (x, n) => String(x).padStart(n);

export function play(a, b, { levels = [2, 2], avoid = [[], []], seed = 1, rounds = 150, onEvent = () => {} } = {}) {
  const wins = [0, 0, 0], ends = { ko: 0, ring: 0, time: 0 }, count = {}, lengths = [];
  let s = null, bots = null, done = 0, start = 0;
  while (done < rounds) {
    if (!s || s.phase === 'over') { s = newMatch({ a, b }); bots = [0, 1].map((i) => createBot({ level: levels[i], avoid: avoid[i], seed: seed * 7919 + done * 2 + i })); }
    const ev = [];
    step(s, bots[0].think(s, 0), bots[1].think(s, 1), ev);
    if (s.phase === 'fight' && s.pt === 0) start = s.frame;
    for (const e of ev) {
      count[e.k] = (count[e.k] || 0) + 1;
      if (e.k === 'round') { done++; wins[e.win < 0 ? 2 : e.win]++; ends[e.why]++; lengths.push((s.frame - start) / 60); }
      onEvent(e, s);
    }
  }
  return { wins, ends, count, lengths };
}

// What became of each move, and what it cost: hp taken from them and lost by us within a second and a half.
function moveBook() {
  const book = IDS.map(() => ({})), best = [0, 0, 0, 0];
  let open = [null, null], recent = [];
  const row = (s, u) => (book[s.f[u.i].ch][u.mv] ??= { n: 0, hit: 0, block: 0, parry: 0, stuffed: 0, dealt: 0, taken: 0 });
  return {
    book, best,
    on(e, s) {
      if (e.k === 'swing') { open[e.i] = { i: e.i, mv: e.mv, at: s.frame }; recent = recent.filter((u) => s.frame - u.at < 90); recent.push(open[e.i]); row(s, open[e.i]).n++; }
      if (e.k === 'grab') row(s, open[e.i]).hit++;
      if (e.k === 'hurt') {
        const own = open[e.i];
        if (own && e.counter && !own.done) { row(s, own).stuffed++; own.done = 1; }
        if (!e.thrown && open[1 - e.i]) { row(s, open[1 - e.i]).hit++; open[1 - e.i].done = 1; }
        for (const u of recent) if (s.frame - u.at < 90) row(s, u)[u.i === e.i ? 'taken' : 'dealt'] += e.dmg;
        const ch = s.f[1 - e.i].ch; best[ch] = Math.max(best[ch], e.total);
      }
      if (e.k === 'block') row(s, open[1 - e.i]).block++;
      if (e.k === 'parry') row(s, open[1 - e.i]).parry++;
      if (e.k === 'next') { open = [null, null]; recent = []; }
    },
  };
}

// ---- scripted combos

// Holds each [bits, frames] pair in turn against someone who only stands there, and adds up the longest combo.
export function combo(a, b, script, { gap = 1.1, crack = false, toll = false } = {}) {
  const s = newMatch({ a, b });
  for (let k = 0; k <= INTRO; k++) step(s, 0, 0);
  s.f[0].x = -gap / 2; s.f[1].x = gap / 2;
  if (toll) s.f[0].toll = RULES.toll;
  if (crack) { s.f[1].st = 'crack'; s.f[1].t = 0; s.f[1].dur = RULES.crack; }
  let best = 0, hits = 0;
  const go = (bits) => {
    for (const e of step(s, bits, 0)) if (e.k === 'hurt' && e.i === 1 && e.total > best) { best = e.total; hits = e.combo; }
  };
  for (const [bits, n] of script) for (let k = 0; k < n; k++) go(bits);
  for (let k = 0; k < 60; k++) go(0);
  return { dmg: best, hits };
}

const { F, B, A, S, T, X } = IN;
// Press the opener, then hammer each later button until its hit comes out.
const mash = (first, ...rest) => {
  const out = [[first, 3], [0, 21]];
  for (const b of rest) for (let k = 0; k < 4; k++) out.push([b, 3], [0, 3]);
  return out;
};
const COMBOS = {
  'A A A': [[A, 3], ...Array(8).fill([[0, 3], [A, 3]]).flat()],
  'S S': [[S, 3], ...Array(6).fill([[0, 3], [S, 3]]).flat()],
  'launcher, tap A': mash(B | A, A, A, A, A),
  'launcher, tap S': mash(B | A, S, S, S),
  'launcher, A, S': mash(B | A, A, S, S),
  'heavy': [[F | S, 3], [0, 60], [A, 3]],
};

function combos() {
  console.log('\nScripted combos: damage/hits, on Otta from 1.1 m');
  const line = (name, script, opt) => console.log(name.padEnd(28), IDS.map((_, a) => { const c = combo(a, 0, script, opt); return `${c.dmg.toFixed(1)}/${c.hits}`.padStart(10); }).join(''));
  console.log(' '.repeat(28), IDS.map((n) => n.padStart(10)).join(''));
  for (const [n, c] of Object.entries(COMBOS)) line(n, c);
  line('throw', [[T, 3], [0, 60]]);
  const toll = mash(B | A, X, X, X), tollA = [...mash(B | A, A), [X, 3], [0, 3], [X, 3], [0, 3], [X, 3], [0, 40]];
  line('full toll: X', [[X, 3], [0, 60]], { toll: true });
  line('full toll: launcher, X', toll, { toll: true });
  line('full toll: launcher, A, X', tollA, { toll: true });
  line('broken stance: launcher, A', COMBOS['launcher, tap A'], { crack: true });
  line('broken stance: heavy', COMBOS.heavy, { crack: true });
  line('broken stance: X', [[X, 3], [0, 60]], { crack: true, toll: true });
  line('broken stance: launcher, X', toll, { crack: true, toll: true });
}

// ---- report

function main(level, rounds, seed) {
  const n = IDS.length, table = IDS.map(() => Array(n).fill(null)), total = {}, ends = { ko: 0, ring: 0, time: 0 }, lengths = [];
  const { book, best, on } = moveBook();
  let side = 0, all = 0;
  for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) {
    const r = play(a, b, { levels: [level, level], seed: seed + a * 4 + b, rounds, onEvent: on });
    table[a][b] = r.wins;
    for (const k in r.count) total[k] = (total[k] || 0) + r.count[k];
    for (const k in ends) ends[k] += r.ends[k];
    lengths.push(...r.lengths); side += r.wins[0]; all += r.wins[0] + r.wins[1];
  }
  const games = lengths.length;
  console.log(`Level ${level}: ${games} rounds, ${rounds} per ordered pair`);
  console.log(`\nRound win % for the row against the column (both sides pooled, 95% noise about +-${Math.round(196 * 0.5 / Math.sqrt(rounds * 2))})`);
  console.log(' '.repeat(10), IDS.map((x) => pad(x, 8)).join(''), '    all');
  for (let a = 0; a < n; a++) {
    let w = 0, g = 0;
    const cells = IDS.map((_, b) => {
      if (a === b) return pad('-', 8);
      const x = table[a][b], y = table[b][a], win = x[0] + y[1], games = win + x[1] + y[0];
      w += win; g += games;
      return pad(pct(win, games), 8);
    });
    console.log(IDS[a].padEnd(10), cells.join(''), pad(pct(w, g), 7));
  }
  lengths.sort((x, y) => x - y);
  const at = (q) => lengths[Math.floor(q * (games - 1))].toFixed(0);
  console.log(`\nLeft side wins ${pct(side, all)}%   length s: 10% ${at(0.1)}, median ${at(0.5)}, 90% ${at(0.9)}, mean ${(lengths.reduce((x, y) => x + y, 0) / games).toFixed(1)}`);
  console.log(`Ends: KO ${pct(ends.ko, games)}%  ring-out ${pct(ends.ring, games)}%  time ${pct(ends.time, games)}%`);
  console.log(`Per round: ${['parry', 'grab', 'tech', 'crack', 'toll', 'feint', 'clash', 'block', 'hurt', 'dodge'].map((k) => `${k} ${((total[k] || 0) / games).toFixed(2)}`).join('  ')}`);
  console.log(`Biggest combo seen: ${IDS.map((x, i) => `${x} ${best[i].toFixed(0)}`).join('  ')}`);
  console.log('\nMoves: share of that fighter\'s attacks %, hit/block/parried/interrupted %, net hp swing per use (dealt - taken in 1.5 s)');
  const ids = Object.keys(FIGHTERS[0].moves);
  console.log('   ', IDS.map((x) => x.padEnd(24)).join(''));
  for (const mv of ids) console.log(mv.padEnd(3), book.map((bk) => {
    const r = bk[mv], sum = Object.values(bk).reduce((x, y) => x + y.n, 0);
    return (r ? `${pad(pct(r.n, sum), 3)} ${pad(pct(r.hit, r.n), 3)}/${pad(pct(r.block, r.n), 2)}/${pad(pct(r.parry, r.n), 2)}/${pad(pct(r.stuffed, r.n), 2)} ${pad(((r.dealt - r.taken) / r.n).toFixed(1), 5)}` : '  -').padEnd(24);
  }).join(''));
  combos();
}

// Mirror matches between a bot with every move and one that never picks a given move in open play.
function worth(level, rounds) {
  console.log(`Level ${level}: round win % of the full bot against one without the move (50 = no difference, 95% noise about +-${Math.round(98 / Math.sqrt(rounds))})`);
  console.log('   ', IDS.map((x) => pad(x, 8)).join(''));
  for (const mv of ['A1', 'S1', 'fA', 'fS', 'bS', 'bA', 'D1', 'T', 'X']) {
    console.log(mv.padEnd(3), IDS.map((_, ch) => {
      const x = play(ch, ch, { levels: [level, level], avoid: [[], [mv]], rounds: rounds / 2, seed: 5 }).wins, y = play(ch, ch, { levels: [level, level], avoid: [[mv], []], rounds: rounds / 2, seed: 6 }).wins;
      return pad(pct(x[0] + y[1], x[0] + x[1] + y[0] + y[1]), 8);
    }).join(''));
  }
}

if (process.argv[1]?.endsWith('balance.mjs')) {
  const args = process.argv.slice(2);
  if (args[0] === 'worth') worth(+(args[1] ?? 2), +(args[2] ?? 400));
  else main(...[2, 150, 1].map((d, i) => +(args[i] ?? d)));
}
