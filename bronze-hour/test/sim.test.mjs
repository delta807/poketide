// What a player can count on from the rules, checked by playing through step().
import test from 'node:test';
import assert from 'node:assert/strict';
import { IN, RULES, INTRO, newMatch, step, cloneState, checksum } from '../js/sim.js';
import { FIGHTERS } from '../js/fighters.js';
import { createBot } from '../js/ai.js';

const { F, B, L, R, A, S, G, T, D, X } = IN;
const [OTTA, BRANNOC, SEFI, MARIS] = [0, 1, 2, 3];
const HEAVY = F | S, LAUNCH = B | A;

// A fight past the intro, both standing `gap` apart on the middle line. No late-press grace unless asked for.
function ring({ a = OTTA, b = MARIS, gap = 1.1, grace = [0, 0], x = 0, ...cfg } = {}) {
  const s = newMatch({ a, b, grace, ...cfg });
  for (let k = 0; k < INTRO; k++) step(s, 0, 0);
  assert.equal(s.phase, 'fight');
  s.f[0].x = x - gap / 2; s.f[1].x = x + gap / 2;
  return s;
}

// Plays two button plans, [[at, bits, frames], ...], and returns the events with the frame they came on.
function run(s, frames, one = [], two = []) {
  const out = [], bits = (plan, k) => plan.reduce((n, [at, b, len = 3]) => (k >= at && k < at + len ? n | b : n), 0);
  for (let k = 0; k < frames; k++) for (const e of step(s, bits(one, k), bits(two, k))) out.push({ ...e, at: k });
  return out;
}
const find = (ev, k, i) => ev.find((e) => e.k === k && (i === undefined || e.i === i));
const all = (ev, k, i) => ev.filter((e) => e.k === k && (i === undefined || e.i === i));

// The frame on which player 1's opening move touches a standing opponent.
function contactOf(opt, bits) {
  const e = find(run(ring(opt), 80, [[0, bits]]), 'hurt', 1);
  assert.ok(e, 'the move reaches');
  return e.at;
}

test('parry: works across its whole window, and close presses are perfect', () => {
  const at = contactOf({}, HEAVY);
  for (let early = 0; early < RULES.parry; early++) {
    const s = ring(), ev = run(s, 60, [[0, HEAVY]], [[at - early, G]]);
    const p = find(ev, 'parry', 1);
    assert.ok(p, `${early} frames early`);
    assert.equal(p.perfect, early <= RULES.perfect, `${early} frames early`);
    assert.equal(s.f[1].hp, RULES.hp);
  }
});

test('parry: too early becomes a guard while held', () => {
  const s = ring(), at = contactOf({}, HEAVY), ev = run(s, 50, [[0, HEAVY]], [[at - 16, G, 40]]);
  assert.ok(find(ev, 'block', 1)); assert.ok(!find(ev, 'parry')); assert.equal(s.f[1].hp, RULES.hp);
});

test('parry: perfect staggers and strains the attacker more than a plain one', () => {
  const at = contactOf({}, HEAVY), stats = [0, 7].map((early) => {
    const s = ring(); let f = null;
    for (let k = 0; k < 60 && !f; k++) if (find(step(s, k < 3 ? HEAVY : 0, k >= at - early && k < at - early + 3 ? G : 0), 'parry')) f = s.f;
    return { stun: f[0].dur, strain: f[0].strain, toll: f[1].toll };
  });
  for (const k of ['stun', 'strain', 'toll']) assert.ok(stats[0][k] > stats[1][k], k);
});

test('parry: a late press counts inside the grace and not after it', () => {
  const grace = [0, 4], at = contactOf({}, HEAVY);
  for (const late of [1, 2, 3, 4]) {
    const p = find(run(ring({ grace }), 60, [[0, HEAVY]], [[at + late, G]]), 'parry', 1);
    assert.ok(p, `${late} late`); assert.equal(p.perfect, false);
  }
  for (const late of [5, 6]) {
    const ev = run(ring({ grace }), 60, [[0, HEAVY]], [[at + late, G]]);
    assert.ok(!find(ev, 'parry'), `${late} late`); assert.ok(find(ev, 'hurt', 1));
  }
  assert.ok(!find(run(ring(), 60, [[0, HEAVY]], [[at + 1, G]]), 'parry'), 'no grace configured');
});

test('parry: tapping Guard at nothing leaves you open', () => {
  const s = ring({ gap: 1.1 });
  run(s, RULES.parry + 3, [], [[0, G]]);
  assert.equal(s.f[1].st, 'open');
  const hit = find(run(ring(), 40, [[RULES.parry + 2 - 11, A]], [[0, G], [14, G]]), 'hurt', 1);
  assert.ok(hit?.punish, 'mashing Guard does not cover it');
});

test('parry: tapping again after a block parries the second hit of a string', () => {
  for (const a of [OTTA, BRANNOC, SEFI, MARIS]) {
    const string = [[0, A], [12, A]], blocks = all(run(ring({ a }), 60, string, [[0, G, 60]]), 'block', 1);
    assert.equal(blocks.length, 2);
    const s = ring({ a }), hold = blocks[0].at + 3, ev = run(s, 60, string, [[0, G, hold], [blocks[1].at - 3, G, 20]]);
    assert.equal(all(ev, 'block').length, 1); assert.ok(find(ev, 'parry', 1), FIGHTERS[a].id); assert.equal(s.f[1].hp, RULES.hp);
  }
});

test('riposte: Strike after a parry always lands, and so does the launcher', () => {
  const at = contactOf({}, HEAVY);
  for (const [bits, mv] of [[A, 'R'], [LAUNCH, 'bA']]) {
    for (const b of [OTTA, BRANNOC, SEFI, MARIS]) {
      const hit = find(run(ring({ b }), 110, [[0, HEAVY]], [[at - 6, G], [at + 14, bits]]), 'hurt', 0);
      assert.equal(hit?.mv, mv, `${FIGHTERS[b].id} ${mv}`);
    }
  }
});

test('riposte: its window is the same length on both sides', () => {
  const at = contactOf({ b: OTTA }, HEAVY), windows = [0, 1].map((side) => {
    let out = '';
    for (let late = 6; late < 60; late++) {
      const s = ring({ b: OTTA }), foe = [[0, HEAVY]], us = [[at - 6, G], [at + late, A]];
      const ev = side ? run(s, 60 + at, us, foe) : run(s, 60 + at, foe, us);
      out += ev.some((e) => e.k === 'swing' && e.mv === 'R') ? 'R' : '.';
    }
    return out;
  });
  assert.match(windows[0], /^R+\.+$/); assert.equal(windows[0], windows[1]);
});

test('step: beats every line, loses to every arc', () => {
  for (const a of [OTTA, BRANNOC, SEFI, MARIS]) for (const [bits, id] of [[A, 'A1'], [F | A, 'fA'], [HEAVY, 'fS'], [S, 'S1'], [B | S, 'bS']]) {
    const at = contactOf({ a }, bits), m = FIGHTERS[a].moves[id];
    for (const side of [L, R]) {
      const ev = run(ring({ a }), 60, [[0, bits]], [[at - 7, D | side]]);
      assert.equal(!!find(ev, 'hurt', 1), m.kind === 'arc', `${FIGHTERS[a].id} ${id}`);
    }
  }
});

test('step: a mashed string cannot turn to follow, and the step attack punishes it', () => {
  for (const a of [OTTA, BRANNOC, SEFI, MARIS]) for (const b of [OTTA, BRANNOC, SEFI, MARIS]) {
    const mash = Array.from({ length: 10 }, (_, k) => [k * 6, A]);
    const ev = run(ring({ a, b }), 50, mash, [[5, D | L], [16, A]]);
    assert.ok(!find(ev, 'hurt', 1), `${FIGHTERS[a].id} v ${FIGHTERS[b].id}`);
    assert.equal(find(ev, 'hurt', 0)?.mv, 'D1');
  }
});

test('throw: beats guard and parry, loses to a strike and to a step', () => {
  const s = ring({ gap: 0.9 }), ev = run(s, 90, [[0, T]], [[0, G, 90]]);
  assert.ok(find(ev, 'grab', 0)); assert.equal(find(ev, 'hurt', 1)?.thrown, 1); assert.equal(s.f[1].hp, RULES.hp - 17);
  assert.ok(find(run(ring({ gap: 0.9 }), 60, [[0, T]], [[10, G]]), 'grab', 0), 'grabs during a parry');
  const jab = run(ring({ gap: 0.9 }), 60, [[0, T]], [[0, A]]);
  assert.ok(find(jab, 'hurt', 0)?.counter); assert.ok(!find(jab, 'grab'));
  assert.ok(!find(run(ring({ gap: 0.9 }), 60, [[0, T]], [[8, D | L]]), 'grab'));
});

test('throw: a strike landing on the same frame wins', () => {
  const s = ring({ a: OTTA, b: OTTA, gap: 0.9 }); // grab 14 frames, jab 12
  const ev = run(s, 60, [[0, T]], [[2, A]]);
  assert.ok(find(ev, 'hurt', 0)); assert.ok(!find(ev, 'grab'));
});

test('throw: pressing Grab in time breaks it, late does not', () => {
  const at = find(run(ring({ gap: 0.9 }), 40, [[0, T]], [[0, G, 40]]), 'grab').at;
  for (const [late, ok] of [[1, true], [RULES.escape, true], [RULES.escape + 3, false]]) {
    const s = ring({ gap: 0.9 }), ev = run(s, 120, [[0, T]], [[0, G, at], [at + late, T]]);
    assert.equal(!!find(ev, 'tech'), ok, `${late} frames`); assert.equal(s.f[1].hp === RULES.hp, ok);
  }
  const both = run(ring({ a: OTTA, b: OTTA, gap: 0.9 }), 40, [[0, T]], [[0, T]]);
  assert.ok(find(both, 'tech')); assert.ok(!find(both, 'grab'));
});

test('throw: holding Back throws them behind you', () => {
  for (const [bits, side] of [[0, 1], [B, -1]]) {
    const s = ring({ gap: 0.9 });
    run(s, 110, [[0, T | bits, 24]], [[0, G, 20]]);
    assert.ok((s.f[1].x - s.f[0].x) * side > 0);
  }
});

test('heavy: Guard cancels the windup, and it runs through a jab but not through a bigger hit', () => {
  const s = ring(), ev = run(s, 26, [[0, HEAVY], [10, G]]);
  assert.ok(find(ev, 'feint', 0)); assert.ok(!find(ev, 'hurt')); assert.equal(s.f[0].st, 'idle');
  const jabbed = run(ring(), 60, [[0, HEAVY]], [[4, A]]);
  assert.ok(find(jabbed, 'hurt', 0).armor); assert.equal(find(jabbed, 'hurt', 1)?.mv, 'fS');
  assert.ok(!find(run(ring(), 60, [[0, HEAVY]], [[2, S]]), 'hurt', 1));
});

test('stance: guarding too much breaks it, being hit alone never does', () => {
  const s = ring({ a: BRANNOC }), ev = run(s, 400, Array.from({ length: 6 }, (_, k) => [k * 60, HEAVY]), [[0, G, 400]]);
  const crack = find(ev, 'crack', 1);
  assert.ok(crack); assert.ok(all(ev, 'block').length >= 1);
  assert.ok(find(ev.filter((e) => e.at > crack.at), 'hurt', 1), 'and leaves them open to a hit');
  const hits = run(ring(), 1500, Array.from({ length: 60 }, (_, k) => [k * 25, A]));
  assert.ok(!find(hits, 'crack')); assert.ok(all(hits, 'hurt').length > 8);
});

test('stance: strain settles when left alone', () => {
  const s = ring(); run(s, 40, [[0, S]], [[0, G, 40]]);
  const after = s.f[1].strain; assert.ok(after > 0);
  run(s, 300); assert.ok(s.f[1].strain < after);
});

test('launcher: tapping Strike at any easy rhythm lands a juggle for every fighter', () => {
  for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) for (const gap of [0.85, 1.1, 1.4]) for (const every of [6, 8, 10, 12]) {
    const s = ring({ a, b, gap }); let hits = 0, total = 0, down = false;
    for (let k = 0; k < 200 && !down; k++) {
      for (const e of step(s, k < 3 ? LAUNCH : k > 20 && k % every < 3 ? A : 0, 0)) {
        if (e.k === 'hurt' && e.i === 1) { hits = e.combo; total = e.total; }
        if (e.k === 'thud') down = true;
      }
    }
    const who = `${FIGHTERS[a].id} on ${FIGHTERS[b].id}, gap ${gap}, every ${every}: ${hits} hits, ${total.toFixed(1)}`;
    assert.ok(down && hits >= 3, who); assert.ok(total >= 16 && total <= 32, who);
  }
});

test('ring-out: only in the air', () => {
  // Struck and shoved on the ground at the very edge: stays in.
  const s = ring({ a: BRANNOC, b: SEFI, x: 5.7 });
  const ground = run(s, 300, [[0, A], [12, A], [25, A], [100, A], [112, A], [125, A]], []);
  assert.ok(all(ground, 'hurt', 1).length >= 3); assert.ok(!find(ground, 'ringout'));
  assert.ok(Math.hypot(s.f[1].x, s.f[1].z) <= RULES.ring + 1e-9);
  // Walking and dodging cannot leave either.
  const w = ring({ x: 5 }); run(w, 200, [], [[0, B, 60], [70, B | D], [100, B | D]]);
  assert.equal(w.phase, 'fight'); assert.ok(w.f[1].x <= RULES.ring + 1e-9);
  // Launched there: out, and the round is lost.
  const o = ring({ x: 5.5 }), air = run(o, 90, [[0, HEAVY]]);
  assert.ok(find(air, 'ringout', 1)); assert.deepEqual([find(air, 'round').win, find(air, 'round').why], [0, 'ring']);
});

test('time: the healthier fighter wins, level health is a draw', () => {
  for (const [hp, win] of [[[50, 40], 0], [[40, 50], 1], [[40, 40], -1]]) {
    const s = ring({ seconds: 2 }); s.f[0].hp = hp[0]; s.f[1].hp = hp[1];
    const r = find(run(s, 130), 'round');
    assert.equal(r.win, win); assert.equal(r.why, 'time');
  }
});

test('match: ends after two rounds and starts again only when both ask', () => {
  const s = ring({ a: BRANNOC });
  for (let k = 0; k < 20000 && s.phase !== 'over'; k++) { s.f[1].hp = Math.min(s.f[1].hp, 5); step(s, k % 40 < 3 ? F | A : F, 0); }
  assert.equal(s.phase, 'over'); assert.equal(s.winner, 0); assert.equal(s.f[0].wins, 2);
  run(s, 60); run(s, 60, [[0, A]]);
  assert.equal(s.phase, 'over');
  const ev = run(s, 5, [], [[0, A]]);
  assert.ok(find(ev, 'next'));
  assert.deepEqual([s.phase, s.round, s.f[0].wins, s.f[0].hp, s.f[1].hp, s.f[0].toll], ['intro', 1, 0, 100, 100, 0]);
  run(s, INTRO); assert.equal(s.phase, 'fight');
});

test('both sides can win, for every fighter, and bots finish their matches', () => {
  for (let ch = 0; ch < 4; ch++) {
    const won = [0, 0];
    for (let seed = 1; seed <= 12; seed++) {
      const s = newMatch({ a: ch, b: ch, rounds: 1 }), bots = [createBot({ level: 2, seed }), createBot({ level: 2, seed: seed + 100 })];
      for (let k = 0; k < 20000 && s.phase !== 'over'; k++) step(s, bots[0].think(s, 0), bots[1].think(s, 1));
      assert.equal(s.phase, 'over'); if (s.winner >= 0) won[s.winner]++;
    }
    assert.ok(won[0] > 0 && won[1] > 0, `${FIGHTERS[ch].id} ${won}`);
  }
});

test('bot: same seed gives the same fight, and it lets go of buttons between presses', () => {
  const play = () => {
    const s = newMatch({ a: 1, b: 2 }), b = [createBot({ level: 3, seed: 9 }), createBot({ level: 1, seed: 4 })], log = [];
    let held = 0, most = 0;
    for (let k = 0; k < 6000; k++) {
      const x = b[0].think(s, 0), y = b[1].think(s, 1);
      held = x & (A | S | T | D | X) ? held + 1 : 0; most = Math.max(most, held);
      step(s, x, y); log.push(x, y);
    }
    assert.ok(most <= 4, `held ${most}`);
    return checksum(s) + log.join();
  };
  assert.equal(play(), play());
});

// ---- random play

function rng(seed) { return () => { seed = Math.imul(seed ^ seed >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; return ((seed ^ seed >>> 13) >>> 0) / 4294967296; }; }
function thumbs(rnd) {
  let dir = 0, btn = 0, dl = 0, bl = 0;
  return () => {
    if (dl-- <= 0) { dir = [0, F, F, F, B, L, R, F | L, B | R][Math.floor(rnd() * 9)]; dl = 4 + rnd() * 30; }
    if (bl-- <= 0) { btn = btn ? 0 : [A, A, A, S, S, G, T, D, X][Math.floor(rnd() * 9)]; bl = btn ? 2 + rnd() * 16 : 2 + rnd() * 16; }
    return dir | btn;
  };
}

test('random play: numbers stay sane, clones replay the same', () => {
  const rnd = rng(77);
  for (let m = 0; m < 16; m++) {
    const s = newMatch({ a: m % 4, b: m >> 2 }), p = thumbs(rnd), q = thumbs(rnd); let twin = null, inputs = [];
    for (let k = 0; k < 15000; k++) {
      const x = p(), y = q();
      if (k % 500 === 0) { if (twin) { for (const [u, v] of inputs) step(twin, u, v); assert.deepEqual(twin, s); } twin = cloneState(s); inputs = []; }
      inputs.push([x, y]); step(s, x, y);
      for (const f of s.f) {
        for (const key in f) if (typeof f[key] === 'number') assert.ok(Number.isFinite(f[key]), `${key} at ${k}`);
        assert.ok(f.hp >= 0 && f.hp <= RULES.hp && f.strain >= 0 && f.strain <= RULES.strain && f.toll >= 0 && f.toll <= RULES.toll);
        assert.ok(Math.abs(f.fx * f.fx + f.fz * f.fz - 1) < 1e-6);
        if (f.st !== 'air' && f.st !== 'fall') assert.ok(Math.sqrt(f.x * f.x + f.z * f.z) < RULES.ring + 1, `${f.st} outside at ${k}`);
      }
    }
  }
});

test('symmetry: swapping sides swaps the result exactly', () => {
  const rnd = rng(5), turned = { x: -1, z: -1, vx: -1, vz: -1, fx: -1, fz: -1, dx: 1, dz: 1 };
  for (let m = 0; m < 24; m++) {
    const a = m % 4, b = (m >> 2) % 4, s = newMatch({ a, b }), t = newMatch({ a: b, b: a }), p = thumbs(rnd), q = thumbs(rnd);
    for (let k = 0; k < 8000; k++) {
      const x = p(), y = q(); step(s, x, y); step(t, y, x);
      for (const i of [0, 1]) for (const key of ['st', 't', 'mv', 'hp', 'strain', 'toll', 'x', 'y', 'z', 'fx', 'fz', 'wins']) {
        const u = s.f[i][key], v = t.f[1 - i][key];
        const same = typeof u === 'number' ? Math.abs(u - v * (turned[key] || 1)) < 1e-9 : u === v;
        assert.ok(same, `match ${m} frame ${k}: ${key} ${u} against ${v} (${s.f[i].st} / ${s.f[1 - i].st})`);
      }
    }
  }
});
