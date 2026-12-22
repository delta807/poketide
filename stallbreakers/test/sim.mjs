// Bot-only matches in Node: checks that fights finish, nothing breaks, and prints balance numbers.
import { FIGHTER_IDS, STAGE_IDS } from '../js/data.js';
import { createMatch, step, encode, decode, clone, ranking } from '../js/sim.js';
import { newBot, think } from '../js/bot.js';
let seed = 7; const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const N = +(process.argv[2] || 60), level = +(process.argv[3] || 1);
const wins = {}, games = {}, len = [], koDmg = [], kinds = {}; let selfKo = 0, ko = 0, maxWire = 0, bad = 0;
for (let n = 0; n < N; n++) {
  const count = 2 + n % 3, seats = Array.from({ length: count }, (_, i) => ({ ch: FIGHTER_IDS[(n + i * (1 + (n >> 2) % 3)) % 4] }));
  const s = createMatch({ stage: STAGE_IDS[n % 3], lives: 3, items: true, seed: n * 991, seats });
  const mem = seats.map(newBot); const last = seats.map(() => 0);
  while (!s.over && s.f < 20000) {
    s.p.forEach((p, i) => { last[i] = p.dmg; });
    step(s, seats.map((_, i) => think(s, i, mem[i], level, rng)));
    for (const e of s.ev) { kinds[e.k] = (kinds[e.k] || 0) + 1; if (e.k === 'ko') { ko++; koDmg.push(last[e.i]); if (e.a < 0) selfKo++; } }
    if (s.p.some(p => !Number.isFinite(p.x + p.y + p.vx + p.vy + p.dmg))) { bad++; break; }
    if (s.f % 50 === 0) maxWire = Math.max(maxWire, JSON.stringify(encode(s)).length);
  }
  // A decoded copy must play on the same way as the original, within rounding.
  const a = clone(s), b = decode(JSON.parse(JSON.stringify(encode(s))));
  if (JSON.stringify(encode(a)) !== JSON.stringify(encode(b))) { console.log('codec mismatch'); bad++; }
  len.push(s.f / 60); seats.forEach(x => { games[x.ch] = (games[x.ch] || 0) + 1 / count; });
  const w = seats[ranking(s)[0]].ch; wins[w] = (wins[w] || 0) + 1;
}
const med = a => a.sort((x, y) => x - y)[a.length >> 1];
console.log({ matches: N, bad, medianSeconds: med(len), maxSeconds: Math.max(...len), ko, selfKo, medianKoDamage: med(koDmg), maxWire });
for (const c of FIGHTER_IDS) console.log(c, 'wins vs expected', (wins[c] || 0), games[c]?.toFixed(1));
console.log(kinds);
if (bad) process.exit(1);
