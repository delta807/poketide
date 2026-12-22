// Computer fighters. They only look at the state and press the same buttons a person has.
import { FIGHTERS, STAGES } from './data.js';
import { B, NEUTRAL, packInput, isActive, platforms } from './sim.js';

export const newBot = () => ({ wait: 0, inp: NEUTRAL, hold: 0, rest: 0 });

// level: 0 easy, 1 normal, 2 hard
export function think(s, i, m, level, rng = Math.random) {
  const me = s.p[i];
  if (!isActive(me)) return NEUTRAL;
  if (m.hold > 0) { m.hold--; return m.inp; }
  const F = FIGHTERS[me.ch], floor = STAGES[s.stage].plats[0], half = floor.w / 2;
  const out = (x, y, b = 0, hold = 0) => { m.inp = packInput(x, y, b); m.hold = hold; return m.inp; };

  // Off the edge: get back first.
  const off = Math.abs(me.x) - half, home = me.x > 0 ? -1 : 1;
  if (off > -10 && !me.on) {
    if (me.vy > 0 && me.jumps > 0 && me.y > -40) return s.f % 8 < 4 ? out(home, 0, B.JUMP) : out(home, 0);
    if (me.y > 20 && me.jumps <= 0 && !me.upUsed && me.vy > 0) return s.f % 6 < 3 ? out(home * 0.7, -1, B.SPECIAL) : out(home * 0.7, -1);
    return out(home, 0);
  }

  const foes = s.p.filter(p => p.i !== i && isActive(p) && p.st !== 'spawn');
  if (!foes.length) return out(Math.abs(me.x) > 60 ? home * 0.6 : 0, 0);
  // Closest first, but leave someone alone who already has company, so nobody gets mobbed.
  const cost = p => Math.hypot(p.x - me.x, p.y - me.y) + (s.p.some(q => q.i !== i && q.i !== p.i && isActive(q) && Math.hypot(q.x - p.x, q.y - p.y) < 90) ? [420, 260, 80][level] : 0);
  const near = foes.reduce((a, b) => cost(a) < cost(b) ? a : b);
  const dx = near.x - me.x, dy = near.y - me.y, dist = Math.abs(dx), dir = dx >= 0 ? 1 : -1;

  // Dodge a swing or a shot that is about to land, some of the time.
  const skill = [0.03, 0.1, 0.22][level];
  const danger = (near.st === 'atk' && dist < 90 && Math.abs(dy) < 80 && near.t < 14) ||
    s.shots.some(o => o.o !== i && Math.abs(o.x - me.x) < 90 && Math.abs(o.y - me.y + 30) < 50 && (me.x - o.x) * o.vx > 0);
  if (danger && me.dodgeCd <= 0 && rng() < skill) return out(rng() < 0.5 ? -dir : 0, 0, B.DODGE, 2);

  // Easier computers step back between attacks and give people room to breathe.
  if (m.rest > 0) {
    m.rest--;
    const away = Math.abs(me.x) > half - 60 ? home : -dir;
    return out(dist < 170 ? away * 0.8 : 0, 0);
  }
  if (m.wait > 0) { m.wait--; } else {
    const reach = 34 + F.moves.jab.hb[F.moves.jab.hb.length - 1][0];
    m.wait = Math.round([42, 24, 9][level] * (0.6 + rng() * 0.8));
    if (dist < reach && Math.abs(dy) < 50) {
      if (rng() < [0.75, 0.4, 0.12][level]) m.rest = 25 + Math.floor(rng() * 50);
      const ko = near.dmg > 75 && rng() < 0.5;
      if (me.on && ko) return out(dir, 0, B.HIT, 14 + Math.floor(rng() * 14));
      const r = rng();
      return out(r < 0.55 ? dir : 0, r < 0.55 ? 0 : r < 0.8 ? -1 : 1, B.HIT, 2);
    }
    if (dist < 60 && dy < -50 && dy > -150) return out(0, -1, me.on && near.dmg > 80 ? B.HIT : B.HIT, 2);
    if (dist < 50 && dy > 60 && !me.on && Math.abs(me.x) < half - 30) return out(0, 1, B.HIT, 2);
    if (dist > 180 && Math.abs(dy) < 70 && rng() < 0.45) return out(dir * 0.2, 0, B.SPECIAL, 2);
    if (dist > 90 && dist < 200 && Math.abs(dy) < 50 && rng() < 0.3 && Math.abs(me.x + dir * 200) < half) return out(dir, 0, B.SPECIAL, 2);
  }

  // Walk toward them, hop up when they are higher, drop when they are lower.
  let x = dist > 46 ? dir : 0;
  if (Math.abs(me.x + x * 40) > half - 16 && x * me.x > 0) x = 0;
  if (dy < -70 && dist < 220 && me.vy > -2 && s.f % 24 < 3) return out(x, 0, B.JUMP, 6);
  if (dy > 70 && me.on === 2) return s.f % 20 < 4 ? out(x * 0.4, 1) : out(x * 0.4, 0);
  if (level === 0) x *= 0.75;
  return out(x, 0);
}
