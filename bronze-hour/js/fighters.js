// The four fighters: how they move and every attack they own. Pure data, read by sim.js (rules) and anim.js (poses).
//
// Move fields
//   kind   'line'  fast and straight. Sidesteps beat it.
//          'arc'   wide. Catches sidesteps, a little slower.
//          'throw' beats guard and parry. Loses to any strike, and to a sidestep.
//   su/ac/rc   startup, active and recovery frames at 60 a second
//   dmg, str   damage, and stance strain dealt when it is guarded
//   reach/wid  how far forward and how far to each side it hits, in metres
//   ob/oh      frame advantage for the attacker on block and on hit
//   kb         knockback speed.  up: launch speed (0 = stays standing).  go: metres stepped forward during startup
//   next       which button continues the string, and into what
//   feint      Guard cancels the windup
//   armor      hits up to this lv cannot stop the windup and do half damage. Above 1, only a perfect parry stops it
//   anim       pose set in anim.js.  lv: 1 light, 2 medium, 3 heavy (sound, sparks, hit stop)

const M = (o) => ({ kind: 'line', ac: 3, wid: 0.32, ob: -4, oh: 5, kb: 0.05, up: 0, go: 0.25, lv: 1, ...o });

function kit(k) {
  const moves = {
    A1: M({ su: 11, rc: 14, dmg: 5, str: 7, reach: 1, ob: -1, oh: 7, go: 0.4, next: { A: 'A2', S: 'S2' }, anim: 'jab' }),
    A2: M({ su: 11, rc: 16, dmg: 5, str: 7, reach: 1.05, ob: -3, oh: 6, go: 0.45, next: { A: 'A3', S: 'S2' }, anim: 'cross' }),
    A3: M({ su: 16, rc: 24, dmg: 10, str: 13, reach: 1.15, ob: -15, oh: 8, kb: 0.13, go: 0.7, lv: 2, anim: 'finisher' }),
    fA: M({ su: 19, rc: 21, dmg: 11, str: 13, reach: 1.15, ob: -8, oh: 7, kb: 0.1, go: 1.5, lv: 2, anim: 'lunge' }),
    bA: M({ su: 17, rc: 21, dmg: 9, str: 12, reach: 1, ob: -16, oh: 0, up: 0.145, kb: 0.012, go: 0.45, lv: 2, anim: 'rise' }),
    S1: M({ kind: 'arc', su: 17, rc: 19, dmg: 8, str: 10, reach: 1.05, wid: 1.1, ob: -6, oh: 5, go: 0.45, lv: 2, next: { S: 'S2' }, anim: 'slash' }),
    S2: M({ kind: 'arc', su: 18, rc: 26, dmg: 11, str: 14, reach: 1.1, wid: 1.15, ob: -12, oh: 6, kb: 0.13, go: 0.7, lv: 2, anim: 'backslash' }),
    fS: M({ su: 26, rc: 23, dmg: 20, str: 42, reach: 1.15, wid: 0.45, ob: 4, oh: 0, up: 0.075, kb: 0.09, go: 1.3, lv: 3, armor: 1, feint: 1, anim: 'heavy' }),
    bS: M({ kind: 'arc', su: 18, rc: 24, dmg: 11, str: 11, reach: 1.1, wid: 1.2, ob: -9, oh: 0, up: 0.052, kb: 0.035, go: 0.5, lv: 2, anim: 'sweep' }),
    D1: M({ su: 12, rc: 20, dmg: 11, str: 11, reach: 1.1, ob: -8, oh: 9, kb: 0.08, go: 0.9, lv: 2, anim: 'stepin' }),
    R: M({ kind: 'arc', su: 9, rc: 20, dmg: 15, str: 14, reach: 1.15, wid: 1, ob: -8, oh: 0, up: 0.07, kb: 0.07, go: 1.2, lv: 3, anim: 'riposte' }),
    T: M({ kind: 'throw', su: 14, ac: 3, rc: 26, dmg: 17, reach: 0.8, wid: 0.5, go: 0.35, lv: 3, anim: 'grab' }),
    X: M({ kind: 'arc', su: 24, ac: 5, rc: 38, dmg: 30, str: 55, reach: 1.2, wid: 1.2, ob: -14, oh: 0, up: 0.1, kb: 0.13, go: 1.8, lv: 3, armor: 3, anim: 'toll' }),
  };
  for (const id in k.moves) moves[id] = { ...moves[id], ...k.moves[id] };
  for (const id in moves) moves[id].id = id;
  return { ...k, moves };
}

export const FIGHTERS = [
  kit({
    id: 'otta', name: 'Otta Vane', role: 'Bell-ringer', style: 'Reach',
    line: 'Rang the dawn for thirty years. Now she swings the clapper.',
    tip: 'Fight at the end of your pole. Forward + Strike from far away, sweep when they step.',
    walk: 0.036, back: 0.034, side: 0.032, weight: 1, tollName: 'Dawn Peal',
    moves: {
      A1: { su: 12, dmg: 6, reach: 1.7, rc: 15, ob: -2, go: 0.25 }, A2: { su: 13, reach: 1.75, go: 0.35 }, A3: { su: 18, reach: 1.95, go: 0.5 },
      fA: { su: 17, reach: 2.1, go: 1, name: 'Long Toll' }, bA: { su: 19, reach: 1.7, name: 'Upswing' },
      S1: { su: 17, reach: 1.85, wid: 1.6, go: 0.25 }, S2: { su: 20, reach: 1.95, wid: 1.7, go: 0.4 },
      fS: { su: 28, reach: 2.05, go: 0.9, name: 'Hammer the Hour' }, bS: { su: 18, reach: 1.95, wid: 1.7, go: 0.25, name: 'Low Rope' },
      D1: { su: 13, dmg: 12, reach: 1.8, go: 0.7 }, R: { reach: 1.9, go: 0.8 }, X: { reach: 2.1, go: 1.4 },
    },
  }),
  kit({
    id: 'brannoc', name: 'Brannoc Thole', role: 'Bronze-founder', style: 'Power',
    line: 'Cast every bell in the court, then cast his own fists.',
    tip: 'Get close and make them guess. Your grab hurts most and your heavy cracks a guard.',
    walk: 0.033, back: 0.027, side: 0.027, weight: 1.06, tollName: 'Pour the Mould',
    moves: {
      A1: { su: 12, dmg: 7, str: 9 }, A2: { su: 13, dmg: 7, str: 9 }, A3: { su: 18, dmg: 13, str: 18 },
      fA: { su: 18, dmg: 13, str: 18, go: 1.7, name: 'Anvil Rush' }, bA: { su: 19, dmg: 12, name: 'Lift Hook' },
      S1: { su: 18, dmg: 10, str: 14 }, S2: { su: 20, dmg: 14, str: 18 },
      fS: { su: 28, dmg: 25, str: 55, name: 'Crackmetal' }, bS: { su: 19, dmg: 12, name: 'Floor Tremor' },
      D1: { su: 14, dmg: 13 }, R: { dmg: 18 }, T: { su: 13, dmg: 23, reach: 0.9, name: 'Crucible' }, X: { su: 27, dmg: 36, str: 70 },
    },
  }),
  kit({
    id: 'sefi', name: 'Sefi Quill', role: 'Roof-runner', style: 'Pressure',
    line: 'Tunes bells with two stolen forks. Never been caught.',
    tip: 'Stay in their face. Your Strikes are the fastest here, so mix them with grabs.',
    walk: 0.044, back: 0.037, side: 0.037, weight: 0.96, tollName: 'Perfect Fifth',
    moves: {
      A1: { su: 10, rc: 12, dmg: 4, str: 6, reach: 0.95, ob: 0, oh: 8 }, A2: { su: 9, rc: 13, dmg: 4, str: 6, reach: 1, ob: 0, oh: 7 },
      A3: { su: 14, dmg: 8, reach: 1.1, ob: -13 }, fA: { su: 17, dmg: 9, go: 1.9, ob: -4, name: 'Rooftop Dart' },
      bA: { su: 15, dmg: 10, name: 'Sharp Note' }, S1: { su: 15, dmg: 6, ob: -4 }, S2: { su: 16, dmg: 9 },
      fS: { su: 23, dmg: 16, str: 34, go: 1.5, name: 'Drop Pitch' }, bS: { su: 17, dmg: 10, name: 'Gutter Slide' },
      D1: { su: 10, dmg: 9 }, R: { su: 8, dmg: 13 }, X: { su: 20, dmg: 26, go: 2.4 },
    },
  }),
  kit({
    id: 'maris', name: 'Maris Dace', role: 'Tide-dancer', style: 'Evasion',
    line: 'Bells at her ankles. You hear her after she has gone.',
    tip: 'Sidestep, then Strike straight away. Her step attack is the best in the ring.',
    walk: 0.04, back: 0.04, side: 0.044, weight: 0.98, tollName: 'Ninth Wave',
    moves: {
      A1: { su: 12, reach: 1.15 }, A2: { su: 11, reach: 1.2 }, A3: { su: 16, dmg: 10, reach: 1.35 },
      fA: { su: 18, reach: 1.35, name: 'Skipping Stone' }, bA: { su: 17, reach: 1.15, name: 'Spring Tide' },
      S1: { su: 17, dmg: 7, reach: 1.3, wid: 1.3 }, S2: { su: 17, dmg: 11, reach: 1.35, wid: 1.4 },
      fS: { su: 25, dmg: 18, reach: 1.4, name: 'Breaker' }, bS: { su: 18, reach: 1.35, wid: 1.4, name: 'Undertow' },
      D1: { su: 11, dmg: 12, reach: 1.35, oh: 0, up: 0.08, kb: 0.06, name: 'Riptide' }, R: { reach: 1.4 }, X: { reach: 1.4, wid: 1.4 },
    },
  }),
];

export const fighterIndex = (id) => Math.max(0, FIGHTERS.findIndex((f) => f.id === id));
