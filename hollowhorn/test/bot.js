/* Plays the fight without a screen to check it can be won and how long it takes.
 * skill 0..1: how reliably the bot reads a warning. Usage: node test/bot.js */
require('../js/math.js'); require('../js/sim.js');
const { Sim } = HH;
function play(mode, skill, seed, log) {
  const S = Sim.create(mode, { seed }), r = HH.rng(seed * 31 + 5), seen = new Map(); let held = false, hf = 0, thinkX = 0, count = {};
  const plat = (id) => { const g = S.ground[id]; return { x: g.cx + g.dx, y: g.y, g }; };
  while (!S.over && S.t < 900) {
    const p = S.player, T = S.titan, inp = { mx: 0, jump: false, jumpHeld: held, hit: false, dash: false, down: false, downHeldFor: 0 };
    const read = o => { if (!seen.has(o)) seen.set(o, r() < skill); return seen.get(o); };
    let goal = null, up = null, jump = false;
    const open = T.hands.filter(h => h.open).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0];
    if (T.state === 'stagger' && T.drop > 0.5) { goal = T.headX - Math.sign(T.headX - p.x || 1) * 2; if (Math.abs(p.x - T.headX) < 4.5) inp.hit = r() < 0.5; if (Math.abs(p.x - T.headX) < 2.4) goal = p.x; }
    else if (open) { goal = open.x - Math.sign(open.x - p.x || 1) * 2; if (Math.abs(open.x - p.x) < 3.5) { inp.hit = r() < 0.45; goal = p.x; p.face !== Math.sign(open.x - p.x) && (goal = open.x); } }
    for (const m of S.marks) if (read(m)) {
      if (m.kind === 'col' && Math.abs(m.x - p.x) < 3.4) goal = p.x + (p.x > m.x ? 1 : -1) * (p.x > 9 && p.x > m.x ? -8 : p.x < -9 && p.x < m.x ? -8 : 5);
      if (m.kind === 'spot' && Math.abs(m.x - p.x) < m.w + 0.7) goal = p.x + (m.x >= p.x ? -4 : 4) * (Math.abs(p.x) > 9 ? -Math.sign((m.x >= p.x ? -1 : 1) * p.x) : 1);
      if (m.kind === 'lane' && m.y0 === 0) { const c = m.y1 > 3 ? [plat(6)] : [plat(5), plat(6), plat(7)]; up = c.sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0]; }
      if (m.kind === 'lane' && m.y0 > 0 && p.y > 1) inp.down = true;
    }
    for (const w of S.waves) if (Math.abs(w.x - p.x) < 2.2 && p.y < 1 && read(w)) jump = true;
    if (up) { goal = up.x; if (Math.abs(up.x - p.x) < 3 && p.y < up.y - 0.1 && !(p.on && p.on.id >= 5 && p.y >= up.y - 0.1)) jump = true; }
    for (const h of T.hands) if (h.hot && T.last === 'low' && Math.abs(h.x - p.x) < 5.5 && p.y < 2.2) jump = true;
    if (goal === null) goal = p.x > 7 ? 5 : p.x < -7 ? -5 : p.x + Math.sin(S.t) * 2;
    if (Math.abs(goal - p.x) > 0.4) inp.mx = Math.sign(goal - p.x);
    if (inp.mx && p.ground && !Sim.under(S, p.x + inp.mx * 0.9, p.y + 0.1)) jump = true;
    if (!p.ground && p.vy < 1 && p.air && (!Sim.under(S, p.x, p.y) || (up && p.y < up.y))) jump = true;
    if (inp.down) { inp.downHeldFor = 0.3; }
    if (jump && !held) { inp.jump = true; held = true; hf = 14; } else if (held && --hf <= 0) held = false;
    inp.jumpHeld = held; const hp = p.hp;
    Sim.step(S, inp);
    if (p.hp < hp) count[T.last] = (count[T.last] || 0) + 1;
    S.events.length = 0;
  }
  return { over: S.over, t: S.time | 0, phase: S.phase, hits: S.hitsTaken, count, hp: S.titan.hp | 0 };
}
if (require.main === module) for (const mode of ['casual', 'titan']) for (const skill of [0.5, 0.75, 0.95]) {
  const rs = Array.from({ length: 30 }, (_, i) => play(mode, skill, i + 1)), w = rs.filter(r => r.over === 'win'), c = {};
  rs.forEach(r => Object.entries(r.count).forEach(([k, v]) => c[k] = (c[k] || 0) + v));
  console.log(mode, skill, `won ${w.length}/30`, 'avg win', w.length && (w.reduce((a, r) => a + r.t, 0) / w.length | 0) + 's', 'hits', (rs.reduce((a, r) => a + r.hits, 0) / 30).toFixed(1), 'stuck', rs.filter(r => !r.over).length, JSON.stringify(c));
}
module.exports = play;
