// What is on the table, kept separate from how it looks. apply(state, action) changes the state and
// returns the events that happened; stage.js acts those out. The players know the rules of the card
// game they are playing, so this only does the bookkeeping: health, places, knockouts, score, turns.
(function (root) {
  const PR = root.PR = root.PR || {};

  PR.newTable = ({ names = ['Orange side', 'Violet side'], goal = 6, bench = 5 } = {}) =>
    ({ v: 1, names, goal, bench, cur: 0, turn: 1, nextUid: 1, winner: null, sides: [{ front: null, bench: [], score: 0 }, { front: null, bench: [], score: 0 }] });

  PR.find = (s, uid) => {
    for (let side = 0; side < 2; side++) {
      const S = s.sides[side];
      if (S.front && S.front.uid === uid) return { side, c: S.front, front: true };
      const i = S.bench.findIndex(c => c.uid === uid);
      if (i >= 0) return { side, c: S.bench[i], front: false, i };
    }
    return null;
  };
  PR.everyone = s => s.sides.flatMap(S => [S.front, ...S.bench]).filter(Boolean);
  PR.hasRoom = (s, side) => !s.sides[side].front || s.sides[side].bench.length < s.bench;
  // A hit is acted out as the big move when it takes a third of the target's full health, or finishes it.
  PR.isBig = (target, dmg) => !!target && (dmg >= target.max / 3 || dmg >= target.hp);

  const num = n => Math.max(0, Math.min(9999, Math.round(+n) || 0));
  const must = x => { if (!x) throw new Error('That creature is no longer on the table'); return x; };

  function damage(s, uid, n) {
    const { side, c } = must(PR.find(s, uid)), was = c.hp;
    c.hp = Math.max(0, c.hp - num(n));
    return { uid, side, amt: num(n), was, hp: c.hp };
  }
  function clear(s, ev) {
    for (const c of PR.everyone(s).filter(c => c.hp <= 0)) {
      const { side, front, i } = PR.find(s, c.uid), S = s.sides[side];
      if (front) S.front = null; else S.bench.splice(i, 1);
      ev.push({ e: 'ko', side, uid: c.uid });
      point(s, 1 - side, 1, ev);
    }
    for (const side of [0, 1]) {
      const S = s.sides[side];
      if (!S.front && S.bench.length === 1) stepUp(s, side, 0, ev);
    }
  }
  function stepUp(s, side, i, ev) {
    const S = s.sides[side], up = S.bench[i], down = S.front;
    if (down) { S.bench[i] = down; down.states = []; } else S.bench.splice(i, 1);
    S.front = up;
    ev.push({ e: 'swap', side, up: up.uid, down: down ? down.uid : null });
  }
  function point(s, side, n, ev) {
    const S = s.sides[side]; S.score = Math.max(0, S.score + n);
    ev.push({ e: 'score', side, score: S.score, n });
    if (S.score >= s.goal && s.winner === null) { s.winner = side; ev.push({ e: 'win', side }); }
    if (S.score < s.goal && s.winner === side) s.winner = null;
  }

  const DO = {
    enter(s, a, ev) {
      if (!PR.hasRoom(s, a.side)) throw new Error('That bench is full');
      const S = s.sides[a.side], max = num(a.hp) || 10;
      const c = { uid: s.nextUid++, puppet: a.puppet, name: a.name || '', max, hp: max, states: [], grown: 0, hits: [] };
      if (S.front) S.bench.push(c); else S.front = c;
      ev.push({ e: 'enter', side: a.side, uid: c.uid, front: S.front === c });
    },
    attack(s, a, ev) {
      const { side, c } = must(PR.find(s, a.uid)), n = num(a.dmg);
      if (n) c.hits = [n, ...c.hits.filter(x => x !== n)].slice(0, 4); // printed attacks repeat, so offer them again
      ev.push({ e: 'attack', side, uid: c.uid, big: !!a.big, hits: a.targets.map(t => damage(s, t, n)) });
      clear(s, ev);
    },
    damage(s, a, ev) { ev.push({ e: 'hit', hits: [damage(s, a.uid, a.n)] }); clear(s, ev); },
    heal(s, a, ev) { const { side, c } = must(PR.find(s, a.uid)), was = c.hp; c.hp = Math.min(c.max, c.hp + num(a.n)); ev.push({ e: 'heal', side, uid: c.uid, amt: c.hp - was, hp: c.hp }); },
    state(s, a, ev) {
      const { side, c } = must(PR.find(s, a.uid)), on = !c.states.includes(a.state);
      c.states = on ? [...c.states, a.state] : c.states.filter(x => x !== a.state);
      ev.push({ e: 'state', side, uid: c.uid, state: a.state, on });
    },
    swap(s, a, ev) { const { side, i, front } = must(PR.find(s, a.uid)); if (!front) stepUp(s, side, i, ev); },
    grow(s, a, ev) { // the card on top changed: new look and health, same damage
      const { side, c } = must(PR.find(s, a.uid)), lost = c.max - c.hp;
      c.puppet = a.puppet; c.name = a.name || ''; c.max = num(a.hp) || c.max; c.hp = Math.max(1, c.max - lost); c.grown = Math.min(2, c.grown + 1); c.states = []; c.hits = [];
      ev.push({ e: 'grow', side, uid: c.uid });
    },
    leave(s, a, ev) {
      const { side, front, i } = must(PR.find(s, a.uid)), S = s.sides[side];
      if (front) S.front = null; else S.bench.splice(i, 1);
      ev.push({ e: 'leave', side, uid: a.uid }); clear(s, ev);
    },
    card(s, a, ev) { ev.push({ e: 'card', side: a.side, id: a.id }); },
    score(s, a, ev) { point(s, a.side, a.n, ev); },
    turn(s, a, ev) { s.cur = 1 - s.cur; s.turn++; ev.push({ e: 'turn', side: s.cur, turn: s.turn }); },
  };
  PR.apply = (s, a) => { const ev = []; DO[a.t](s, a, ev); return ev; };
})(typeof window === 'undefined' ? globalThis : window);
