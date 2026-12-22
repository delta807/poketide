// Short lessons. The other fighter follows a script; you do the thing a few times and move on.
import { IN, RULES } from './sim.js';

const every = (n, wait, bits, hold = 3) => (t) => { const u = t % n; return u >= wait && u < wait + hold ? bits : 0; };
const near = (s, i, d = 1.5) => { const a = s.f[i], b = s.f[1 - i]; return Math.hypot(a.x - b.x, a.z - b.z) > d ? IN.F : 0; };
// Walk back into range, then do the scripted thing.
const drill = (script, dist) => (s, i, t) => { const f = s.f[i], b = script(t); if (b) return b; return f.st === 'idle' || f.st === 'walk' ? near(s, i, dist) : 0; };

export const LESSONS = [
  { title: 'Parry', text: 'They will lunge at you. Press Parry just before it lands.', hint: 'G', need: 4, timing: true, foe: 1, bot: drill(every(130, 60, IN.F | IN.A), 1.8), done: (e) => e.k === 'parry' && e.i === 0 },
  { title: 'Hit back', text: 'Parry, then press Strike while they reel. Nothing can stop it.', hint: 'GA', need: 3, timing: true, foe: 1, bot: drill(every(140, 60, IN.F | IN.A), 1.8), done: (e) => e.k === 'hurt' && e.i === 1 && e.mv === 'R' },
  { title: 'Sidestep', text: 'Push up or down and press Dodge as they lunge, then Strike.', hint: 'DA', need: 3, foe: 0, bot: drill(every(150, 60, IN.F | IN.A), 2), done: (e, m) => { if (e.k === 'dodge' && e.i === 0) m.step = m.now; return e.k === 'hurt' && e.i === 1 && m.now - (m.step ?? -999) < 70; } },
  { title: 'Swings catch steps', text: 'They keep sidestepping. Swing is wide, so it follows them.', hint: 'S', need: 3, foe: 3, bot: (s, i, t) => (t % 46 < 3 ? IN.D | (Math.floor(t / 46) % 2 ? IN.L : IN.R) : near(s, i, 1.7) && t % 46 > 28 ? IN.F : 0), done: (e) => e.k === 'hurt' && e.i === 1 && (e.mv === 'S1' || e.mv === 'S2' || e.mv === 'bS') },
  { title: 'Grab', text: 'They are holding their guard. Step in close and press Grab.', hint: 'T', need: 2, foe: 2, bot: () => IN.G, done: (e) => e.k === 'hurt' && e.i === 1 && e.thrown },
  { title: 'Break a grab', text: 'Red hands mean a grab. Press Grab back when they catch you.', hint: 'T', need: 2, foe: 1, bot: drill(every(140, 60, IN.T), 0.95), done: (e) => e.k === 'tech' },
  { title: 'Launch', text: 'Hold back and press Strike to launch them, then keep tapping Strike.', hint: 'A', need: 2, foe: 1, bot: () => 0, done: (e) => e.k === 'hurt' && e.i === 1 && e.combo === 3 },
];

// Reads how early or late each parry press was, from the events and the frame Guard went down.
export function parryTimer() {
  let pressed = -999, hit = -999, used = true; const late = [];
  return {
    late,
    press(frame) { pressed = frame; if (!used && frame - hit <= 16) { used = true; late.push(frame - hit); return { off: frame - hit, text: `Too late by ${ms(frame - hit)}` }; } return null; },
    event(e, frame, me) {
      if (e.k === 'parry' && e.i === me) { used = true; const off = -e.since; if (off > 0) late.push(off); return { off, text: e.perfect ? 'Perfect' : off > 0 ? `Late by ${ms(off)}, still counts` : `Early by ${ms(-off)}, still counts` }; }
      if ((e.k === 'hurt' || e.k === 'block') && e.i === me) { hit = frame; const early = frame - pressed; used = early < 40; if (early < 40) return { off: -early, text: e.k === 'block' ? 'Blocked. Press a little later to parry' : `Too early by ${ms(early - RULES.parry)}` }; return { off: null, text: 'Press Parry just before it lands' }; }
      return null;
    },
    // If presses keep landing just after contact, the phone is slow, not the player.
    suggest(now) { const near = late.filter((n) => n <= 7); if (near.length < 3) return now; near.sort((a, b) => a - b); return Math.max(now, Math.min(6, near[Math.floor(near.length * 0.6)] + 1)); },
  };
}
const ms = (f) => `${Math.max(1, Math.round(f * 100 / 6))} ms`;
