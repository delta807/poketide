// node --test test/table.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import '../js/cast.js';
import '../js/table.js';
const PR = globalThis.PR;
const setup = (n = [3, 3], o) => { const s = PR.newTable(o); n.forEach((k, side) => { for (let i = 0; i < k; i++) PR.apply(s, { t: 'enter', side, puppet: 'radish', hp: 60 }); }); return s; };
const kinds = ev => ev.map(e => e.e).join(' ');

test('the first creature goes in front, the rest fill the bench, then it is full', () => {
  const s = setup([6, 0]);
  assert.equal(s.sides[0].bench.length, 5); assert.equal(PR.hasRoom(s, 0), false);
  assert.throws(() => PR.apply(s, { t: 'enter', side: 0, puppet: 'radish', hp: 60 }));
});
test('an attack takes health off and is remembered for next time', () => {
  const s = setup(), me = s.sides[0].front, foe = s.sides[1].front;
  PR.apply(s, { t: 'attack', uid: me.uid, dmg: 20, targets: [foe.uid] });
  PR.apply(s, { t: 'attack', uid: me.uid, dmg: 30, targets: [foe.uid] });
  assert.equal(foe.hp, 10); assert.deepEqual(me.hits, [30, 20]);
});
test('a knockout scores for the other side and leaves the front for the owner to fill', () => {
  const s = setup(), foe = s.sides[1].front.uid;
  assert.equal(kinds(PR.apply(s, { t: 'attack', uid: s.sides[0].front.uid, dmg: 90, targets: [foe] })), 'attack ko score');
  assert.equal(s.sides[0].score, 1); assert.equal(s.sides[1].front, null); assert.equal(s.sides[1].bench.length, 2);
  PR.apply(s, { t: 'swap', uid: s.sides[1].bench[1].uid });
  assert.ok(s.sides[1].front); assert.equal(s.sides[1].bench.length, 1);
});
test('the only creature left on the bench steps up by itself', () => {
  const s = setup([1, 2]);
  assert.equal(kinds(PR.apply(s, { t: 'damage', uid: s.sides[1].front.uid, n: 60 })), 'hit ko score swap');
});
test('one attack can hit several creatures and win', () => {
  const s = setup([1, 3], { goal: 2 }), S = s.sides[1];
  const ev = PR.apply(s, { t: 'attack', uid: s.sides[0].front.uid, dmg: 60, targets: [S.front.uid, S.bench[0].uid] });
  assert.equal(s.winner, 0); assert.equal(ev.filter(e => e.e === 'win').length, 1); assert.ok(S.front);
});
test('growing keeps the damage already taken; healing stops at full', () => {
  const s = setup(), c = s.sides[0].front;
  PR.apply(s, { t: 'damage', uid: c.uid, n: 40 }); PR.apply(s, { t: 'grow', uid: c.uid, puppet: 'madame', hp: 120 });
  assert.equal(c.hp, 80); PR.apply(s, { t: 'heal', uid: c.uid, n: 500 }); assert.equal(c.hp, 120);
});
test('leaving the table scores nothing; swapping out clears conditions', () => {
  const s = setup(), c = s.sides[0].front;
  PR.apply(s, { t: 'state', uid: c.uid, state: 'asleep' }); assert.deepEqual(c.states, ['asleep']);
  PR.apply(s, { t: 'swap', uid: s.sides[0].bench[0].uid }); assert.deepEqual(c.states, []);
  PR.apply(s, { t: 'leave', uid: c.uid }); assert.equal(s.sides[1].score, 0); assert.equal(PR.find(s, c.uid), null);
});
test('odd numbers cannot break it', () => {
  const s = setup(), f = s.sides[1].front;
  for (const n of [NaN, -5, '', 'abc']) PR.apply(s, { t: 'damage', uid: f.uid, n });
  assert.equal(f.hp, 60); PR.apply(s, { t: 'score', side: 0, n: -1 }); assert.equal(s.sides[0].score, 0);
});
