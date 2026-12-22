import test from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as realSleep } from 'node:timers/promises';
import { IN, newMatch, step, checksum } from '../js/sim.js';
import { Rollback, loopback, lobby, roomTransport, makeCode, cleanCode, cleanName } from '../js/net.js';
import { createServer } from '../serve.mjs';

function rng(seed) {
  return () => {
    seed = seed + 0x6d2b79f5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
// Holds a direction for a while and taps buttons, roughly like thumbs do.
function thumbs(rnd) {
  let dir = 0, btn = 0, dirLeft = 0, btnLeft = 0;
  return () => {
    if (dirLeft-- <= 0) { dir = [0, IN.F, IN.F, IN.B, IN.L, IN.R, IN.F | IN.L][Math.floor(rnd() * 7)]; dirLeft = 5 + rnd() * 30; }
    if (btnLeft-- <= 0) { btn = btn ? 0 : [IN.A, IN.A, IN.S, IN.G, IN.T, IN.D, IN.X][Math.floor(rnd() * 7)]; btnLeft = btn ? 2 + rnd() * 6 : 3 + rnd() * 20; }
    return dir | btn;
  };
}

// Two sides on a fake clock. late: ms side 1 starts after side 0. slow: side 1's clock runs this much slower.
function duel(t, { net, seed = 1, late = 0, slow = 0, config = { a: 0, b: 1 }, opts = {} }) {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  const rnd = rng(seed);
  const ends = loopback({ ...net, random: rnd });
  t.mock.timers.tick(1);
  const sides = [0, 1].map((me) => {
    const side = { log: [], sums: new Map(), input: thumbs(rng(seed * 10 + me)), waited: 0, next: me * late, period: 1000 / 60 * (1 + me * slow) };
    side.rb = new Rollback({ state: newMatch(config), me, send: (p) => ends[me].send({ p }), onEvents: (f, ev) => side.log.push(...ev.map((e) => [f, e])), ...opts });
    ends[me].onMessage = ({ p }) => { side.rb.receive(p); };
    return side;
  });
  let now = 0;
  return {
    sides, link: ends.link, ends,
    run(ms, each = () => {}) {
      for (const end = now + ms; now < end; now++) {
        for (const s of sides) while (s.next <= now) {
          s.rb.advance(s.input());
          if (s.rb.waiting) s.waited++;
          for (const [f, sum] of s.rb.sums) s.sums.set(f, sum);
          s.next += s.period;
          each(s);
        }
        t.mock.timers.tick(1);
      }
    },
  };
}

// The judge: the same inputs run once, straight through, with no network.
function verify({ sides: [a, b] }, config) {
  // Inputs that came in since the last tick are only replayed on the next one.
  a.rb.advance(0); b.rb.advance(0);
  const n = Math.min(a.rb.confirmed, b.rb.confirmed);
  assert.deepEqual(a.rb.theirs.slice(0, n), b.rb.mine.slice(0, n));
  assert.deepEqual(b.rb.theirs.slice(0, n), a.rb.mine.slice(0, n));
  const s = newMatch(config), truth = [], sums = new Map();
  for (let f = 0; f < n; f++) {
    const ev = [], times = {};
    step(s, a.rb.mine[f], b.rb.mine[f], ev);
    for (const e of ev) { const k = `${f + 1}|${e.k}|${e.i ?? ''}`; times[k] = (times[k] ?? 0) + 1; truth.push(`${k}|${times[k]}`); }
    if (s.frame % 60 === 0) sums.set(s.frame, checksum(s));
  }
  const phantom = [];
  for (const side of [a, b]) {
    assert.equal(side.rb.desync, null);
    let compared = 0;
    for (const [f, sum] of side.sums) if (f <= n) { assert.equal(sum, sums.get(f), `frame ${f}`); compared++; }
    assert.equal(compared, Math.floor(n / 60));
    // confirmed state in full, not only the hash
    assert.ok(side.rb.frame - n < 60);
    assert.deepEqual(side.rb.states[n % 64], s);

    const times = {};
    const got = side.log.map(([f, e]) => { const k = `${f}|${e.k}|${e.i ?? ''}`; times[k] = (times[k] ?? 0) + 1; return `${k}|${times[k]}`; });
    const set = new Set(got), want = new Set(truth);
    for (const k of truth) assert.ok(set.has(k), `missing event ${k}`);
    assert.deepEqual(got.filter((k) => !k.endsWith('|1') && !want.has(k)), [], 'repeated event');
    phantom.push(got.filter((k) => +k.split('|')[0] <= n && !want.has(k)).length);
  }
  return { frames: n, events: truth.length, phantom, rematches: truth.filter((k) => k.includes('|next||')).length };
}

const cases = [[40, 10, 0, 1], [90, 20, 2, 3], [150, 30, 3, 0], [150, 60, 1, 2]];
for (const [latency, jitter, a, b] of cases) {
  test(`rollback: ${latency} ms one way, ${jitter} ms jitter, 10% loss, duplicates`, (t) => {
    const config = { a, b, grace: [3, 5] };
    const d = duel(t, { net: { latency, jitter, loss: 0.1, dup: 0.05 }, seed: latency + a, late: latency, config });
    d.run(75000);
    const r = verify(d, config);
    assert.ok(r.frames > 3000, `only ${r.frames} frames`);
    const [p, q] = d.sides;
    t.diagnostic(`${r.frames} frames in 4500 ticks, ${r.events} events, mispredicted ${r.phantom}, ping ${p.rb.stats.ping.toFixed(0)}, `
      + `max rollback ${p.rb.stats.maxDepth}/${q.rb.stats.maxDepth}, stalled ${p.waited}/${q.waited}, skipped ${p.rb.stats.skipped}/${q.rb.stats.skipped}`);
  });
}

test('rollback: many seeds and match-ups, with rematches', (t) => {
  let frames = 0, rematches = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const config = { a: seed % 4, b: (seed >> 2) % 4, rounds: 1 };
    const d = duel(t, { net: { latency: 60, jitter: 40, loss: 0.1 }, seed, config });
    d.run(60000);
    const r = verify(d, config);
    frames += r.frames; rematches += r.rematches;
    t.mock.timers.reset();
  }
  assert.ok(rematches > 0);
  t.diagnostic(`${frames} confirmed frames, ${rematches} rounds or rematches begun`);
});

test('rollback: a head start and a slow clock are evened out', (t) => {
  const d = duel(t, { net: { latency: 40, jitter: 5 }, late: 130, slow: 0.01 });
  d.run(10000);
  let worst = 0, waited = d.sides[0].waited;
  d.run(20000, () => { worst = Math.max(worst, Math.abs(d.sides[0].rb.frame - d.sides[1].rb.frame)); });
  assert.ok(worst <= 3, `drifted ${worst} frames`);
  assert.equal(d.sides[0].waited, waited);
  t.diagnostic(`worst gap ${worst} frames, skipped ${d.sides[0].rb.stats.skipped}/${d.sides[1].rb.stats.skipped}`);
  verify(d, { a: 0, b: 1 });
});

test('rollback: stalls in an outage, then recovers', (t) => {
  const d = duel(t, { net: { latency: 40, jitter: 10, loss: 0.05 } });
  d.run(5000);
  d.link.loss = 1;
  d.run(3000);
  for (const { rb } of d.sides) { assert.ok(rb.waiting); assert.ok(rb.waitTicks > 120); assert.ok(rb.frame - rb.theirs.length <= rb.maxAhead); }
  const stuck = d.sides[0].rb.frame;
  d.link.loss = 0.05;
  d.run(5000);
  for (const { rb } of d.sides) { assert.ok(!rb.waiting); assert.ok(rb.frame > stuck + 250); }
  verify(d, { a: 0, b: 1 });
});

test('rollback: a tap during a stall is not lost', () => {
  const rb = new Rollback({ state: newMatch(), me: 0, send() {} });
  for (let i = 0; i < 20; i++) rb.advance(0);
  assert.ok(rb.waiting);
  rb.advance(IN.A); rb.advance(0);
  const before = rb.mine.length;
  rb.receive([1, 0, 5, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  rb.advance(0);
  assert.equal(rb.mine[before], IN.A);
});

test('rollback: notices a real desync', (t) => {
  const d = duel(t, { net: { latency: 40 } });
  d.run(3000);
  const { rb } = d.sides[1];
  // Wrong in every saved state, so no rollback can heal it.
  for (const x of rb.states) if (x) x.f[0].hp -= 1;
  d.run(3000);
  assert.ok(d.sides[0].rb.desync && rb.desync);
});

test('rollback: ignores malformed packets', (t) => {
  const d = duel(t, { net: { latency: 40 } });
  d.run(2000);
  const { rb } = d.sides[0], before = JSON.stringify([rb.theirs, rb.acked, rb.lastSeq, rb.stats]);
  const good = [rb.lastSeq + 1, 1, rb.frame, 0, rb.acked, 0, 0, rb.theirs.length, 1, 2, 3];
  const bend = (i, v) => good.map((x, k) => (k === i ? v : x));
  const bad = [null, undefined, 7, 'x', {}, [], [1, 2, 3], { length: 12 }, Array(500).fill(0), bend(0, 0), bend(0, 1.5), bend(1, 1e9), bend(1, -1),
    bend(2, -5), bend(2, 1e9), bend(2, NaN), bend(3, 1e6), bend(4, -1), bend(4, 1e6), bend(5, 61), bend(5, -60), bend(5, 6e9), bend(6, '1'),
    bend(7, -1), bend(7, 1e12), bend(8, 1024), bend(8, -1), bend(8, 0.5), bend(8, null), bend(8, [1]), bend(8, Infinity)];
  for (const p of bad) assert.equal(rb.receive(p), false, JSON.stringify(p));
  assert.equal(JSON.stringify([rb.theirs, rb.acked, rb.lastSeq, rb.stats]), before);
  assert.equal(rb.receive(good), true);
});

// ---------------------------------------------------------------- lobby

function twoLobbies(ends, seen = [{}, {}], extra = [{}, {}]) {
  return ends.map((end, i) => {
    Object.assign(seen[i], { starts: [], ends: 0, packets: [], updates: [] });
    return lobby(end, {
      me: { name: ['  Ana\u202e ', 'A very long name indeed'][i], ch: i + 1 }, graceMs: [50, 500][i],
      onUpdate: (s) => seen[i].updates.push(s), onStart: (s) => seen[i].starts.push(s), onEnd: () => { seen[i].ends++; },
      onPacket: (p) => seen[i].packets.push(p), onClose: (r, text) => { seen[i].closed = r; seen[i].text = text; }, ...extra[i],
    });
  });
}

test('lobby: starts, returns, changes fighter and starts again, under 40% loss', (t) => {
  for (let seed = 1; seed <= 30; seed++) {
    t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
    const rnd = rng(seed), seen = [{}, {}];
    const ends = loopback({ latency: 60, jitter: 200, loss: 0.4, dup: 0.1, random: rnd });
    const [host, guest] = twoLobbies(ends, seen);
    const tick = (ms) => { for (let i = 0; i < ms; i += 5) t.mock.timers.tick(5); };
    tick(3000);
    assert.equal(host.state.host, true);
    assert.deepEqual(host.state.them, { name: 'A very long name', ch: 2, ready: false, grace: 6 });
    assert.deepEqual(guest.state.them, { name: 'Ana', ch: 1, ready: false, grace: 3 });

    host.ready(); tick(2000);
    assert.equal(seen[0].starts.length, 0);
    // Changing your mind at any moment must never leave one side playing alone.
    guest.ready(); tick(Math.floor(rnd() * 60) * 5); guest.ready(false); tick(Math.floor(rnd() * 60) * 5);
    if (!guest.state.playing) guest.setMe({ ch: 3 });
    guest.ready();
    tick(6000);
    assert.ok(host.state.playing && guest.state.playing);
    assert.equal(seen[0].starts.length, 1); assert.equal(seen[1].starts.length, 1);
    assert.deepEqual(seen[0].starts[0].config, seen[1].starts[0].config);
    assert.deepEqual([seen[0].starts[0].me, seen[1].starts[0].me], [0, 1]);
    assert.deepEqual(seen[0].starts[0].config.grace, [3, 6]);
    assert.equal(seen[0].starts[0].config.b, guest.state.me.ch);

    const quitter = [host, guest][seed % 2], other = [guest, host][seed % 2];
    for (let i = 0; i < 20; i++) host.sendPacket([i]);
    quitter.back(); tick(4000);
    assert.equal(seen[1 - [host, guest].indexOf(quitter)].ends, 1);
    assert.ok(!host.state.playing && !guest.state.playing && !host.state.me.ready && !guest.state.me.ready);
    assert.ok(other.setMe({ ch: 0 }) && other.setMe({ name: 'New' }));
    host.ready(); guest.ready(); tick(5000);
    assert.equal(seen[0].starts.length, 2);
    assert.deepEqual(seen[0].starts[1], { ...seen[1].starts[1], me: 0 });
    guest.close(); tick(1000);
    assert.equal(seen[0].closed, 'left');
    assert.equal(seen[1].closed, undefined);
    t.mock.timers.reset();
  }
});

test('lobby + rollback together, as the game uses them', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  const ends = loopback({ latency: 50, jitter: 20, loss: 0.1, random: rng(5) });
  const rbs = [], input = [thumbs(rng(1)), thumbs(rng(2))];
  const lobbies = ends.map((end, i) => lobby(end, {
    me: { name: 'P', ch: i },
    onStart: ({ config, me }) => { rbs[i] = new Rollback({ state: newMatch(config), me, send: (p) => lobbies[i].sendPacket(p) }); },
    onPacket: (p) => rbs[i]?.receive(p),
  }));
  t.mock.timers.tick(500);
  for (const l of lobbies) l.ready();
  for (let ms = 0; ms < 20000; ms++) { t.mock.timers.tick(1); if (ms % 17 === 0) rbs.forEach((rb, i) => rb?.advance(input[i]())); }
  const n = Math.min(rbs[0].confirmed, rbs[1].confirmed);
  assert.ok(n > 1000);
  assert.deepEqual(rbs[0].states[n % 64], rbs[1].states[n % 64]);
  assert.ok(!rbs[0].desync && !rbs[1].desync);
});

test('lobby: different rules never start; junk is ignored', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  const ends = loopback();
  const seen = {};
  const [host] = twoLobbies([ends[0]], [seen]);
  t.mock.timers.tick(10);
  const l = { n: 1, v: 'bh1-other', name: 'X', ch: 0, g: 4, r: 1, in: 0, q: 0, start: null };
  for (const bad of [{}, { l: 5 }, { l: { ...l, ch: 9 } }, { l: { ...l, ch: '1' } }, { l: { ...l, g: 60 } }, { l: { ...l, name: {} } }, { l: { ...l, r: -1 } }, { p: 3 }, { p: [] }]) ends[1].send(bad);
  t.mock.timers.tick(50);
  assert.equal(host.state.them, null);
  ends[1].send({ l }); host.ready();
  t.mock.timers.tick(1000);
  assert.equal(host.state.mismatch, true);
  assert.equal(seen.starts.length, 0);
});

test('names and codes', () => {
  assert.equal(cleanName(' \u200b\n '), 'Player');
  assert.equal(cleanName('<b>hi</b>'), '<b>hi</b>');
  assert.equal([...cleanName('🐙'.repeat(40))].length, 16);
  for (let i = 0; i < 5000; i++) assert.match(makeCode(), /^(?:([BDGHJMPQRVWXZ])(?!\1)){4}$/);
  assert.equal(cleanCode(' b-dg h'), 'BDGH');
  assert.equal(cleanCode('../x'), '');
});

// ---------------------------------------------------------------- claude.ai room, imitated from its contract

function fakeRoom(lag = 20) {
  const pages = [];
  const page = (id) => {
    const own = { id, view: new Map(), presence: {}, handlers: [] };
    const deliver = () => { const peers = own.api.peers(); own.handlers.forEach((h) => h({ peers, joined: [], left: [], updated: [] })); };
    own.api = {
      async presence(patch) {
        const next = { ...own.presence, ...patch };
        for (const k in next) if (next[k] === null) delete next[k];
        assert.ok(JSON.stringify(next).length < 4096);
        own.presence = next; own.tell();
      },
      peers: () => [...own.view.values()], onPeers(h) {
        own.handlers.push(h); setTimeout(deliver, 0);
        return () => { own.handlers.splice(own.handlers.indexOf(h), 1); };
      },
    };
    own.deliver = deliver;
    own.tell = () => { for (const p of pages) setTimeout(() => {
      p.view.set(id, Object.freeze({ peer: id, isMe: true, sameTab: p === own, kind: 'viewer', presence: structuredClone(own.presence), updatedAt: 0 }));
      p.deliver();
    }, p === own ? 0 : lag); };
    pages.push(own); for (const p of pages) p.tell();
    return own;
  };
  return { page, agent(p) { p.view.set('agent', { peer: 'agent', isMe: false, sameTab: false, kind: 'agent', presence: { s: { c: 'BDGH', g: 0, w: '' } }, updatedAt: 0 }); } };
}
const flush = async (t, ms) => { for (let i = 0; i < ms; i += 10) { t.mock.timers.tick(10); for (let k = 0; k < 4; k++) await null; } };

test('room: first two pair up, the third is told it is full, whatever the arrival order', async (t) => {
  t.after(() => { delete globalThis.claude; });
  for (const gaps of [[0, 0, 0], [0, 10, 20], [0, 1000, 5000], [0, 5000, 5400], [0, 1700, 1750], [0, 30, 1790]]) {
    for (const ids of [['a', 'b', 'c'], ['c', 'b', 'a'], ['b', 'c', 'a']]) {
      t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
      const fake = fakeRoom(), ts = [], got = [[], [], []], closed = [];
      let now = 0;
      for (let i = 0; i < 3; i++) {
        await flush(t, gaps[i] - now); now = Math.max(now, gaps[i]);
        const p = fake.page(ids[i]);
        fake.agent(p);
        globalThis.claude = { use: async () => p.api };
        ts[i] = roomTransport('BDGH');
        ts[i].onMessage = (m) => got[i].push(m);
        ts[i].onClose = (r) => { closed[i] = r; };
        await null;
      }
      await flush(t, 8000);
      const open = [0, 1, 2].filter((i) => ts[i].open), label = JSON.stringify([gaps, ids]);
      assert.equal(open.length, 2, label);
      assert.deepEqual(open.map((i) => ts[i].seat).sort(), [0, 1], label);
      assert.equal(closed[[0, 1, 2].find((i) => !open.includes(i))], 'full', label);
      if (gaps[1] >= 5000) assert.equal(ts[0].seat, 0, label);
      const [x, y] = open;
      ts[x].send({ p: [1, 2] }); ts[x].send({ l: { a: 1 } });
      await flush(t, 100);
      assert.deepEqual(got[y].at(-1), { p: [1, 2], l: { a: 1 } }, label);
      ts[x].close();
      await flush(t, 9000);
      assert.equal(closed[y], 'left', label);
      t.mock.timers.reset();
    }
  }
});

test('room: two codes on one page stay apart, and a page can move to another code', async (t) => {
  t.after(() => { delete globalThis.claude; });
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  const fake = fakeRoom(), pages = ['a', 'b', 'c', 'd'].map((id) => fake.page(id));
  const got = [[], [], [], []], closed = [];
  const enter = (i, code) => {
    globalThis.claude = { use: async () => pages[i].api };
    const x = roomTransport(code);
    got[i] = []; closed[i] = undefined;
    x.onMessage = (m) => got[i].push(m); x.onClose = (r) => { closed[i] = r; };
    return x;
  };
  const ts = ['BDGH', 'JMPQ', 'BDGH', 'JMPQ'].map((code, i) => enter(i, code));
  await flush(t, 5000);
  assert.ok(ts.every((x) => x.open));
  ts[0].send({ l: { from: 'a' } }); ts[1].send({ l: { from: 'b' } });
  await flush(t, 100);
  assert.equal(got[2].at(-1).l.from, 'a');
  assert.equal(got[3].at(-1).l.from, 'b');

  ts[0].close(); ts[1].close();
  await flush(t, 9000);
  assert.deepEqual([closed[2], closed[3]], ['left', 'left']);
  const again = [enter(0, 'RVWX'), enter(1, 'RVWX')];
  await flush(t, 5000);
  assert.ok(again.every((x) => x.open));
  assert.ok(got[0].every((m) => m.l === undefined), 'nothing is left over from the last room');
  t.mock.timers.reset();
});

test('room: missing capability is reported', async (t) => {
  t.after(() => { delete globalThis.claude; });
  globalThis.claude = { use: async () => null };
  const r = await new Promise((done) => { roomTransport('BDGH').onClose = done; });
  assert.equal(r, 'unavailable');
});

// ---------------------------------------------------------------- serve.mjs

test('serve: signalling and files', async (t) => {
  const server = createServer({ pollMs: 200, staleMs: 150 });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(() => { server.closeAllConnections(); server.close(); });
  const { port } = server.address(), base = `http://127.0.0.1:${port}`;
  const call = async (path, method = 'GET', body) => { const r = await fetch(base + path, { method, body }); return [r.status, await r.json().catch(() => null)]; };

  assert.deepEqual(await call('/signal/ping'), [200, { relay: 'bronze-hour' }]);
  const [, a] = await call('/signal/BDGH/join', 'POST');
  const waiting = call(`/signal/BDGH/poll?id=${a.id}`);
  await realSleep(30);
  const [, b] = await call('/signal/BDGH/join', 'POST');
  assert.deepEqual([a.seat, a.others, b.seat, b.others], [0, false, 1, true]);
  assert.deepEqual(await waiting, [200, [{ join: b.id }]]);
  assert.equal((await call('/signal/BDGH/join', 'POST'))[0], 409);
  await call(`/signal/BDGH/send?id=${a.id}`, 'POST', '{"sdp":1}');
  await call(`/signal/BDGH/send?id=${a.id}`, 'POST', '{"ice":2}');
  assert.deepEqual(await call(`/signal/BDGH/poll?id=${b.id}`), [200, [{ from: a.id, msg: { sdp: 1 } }, { from: a.id, msg: { ice: 2 } }]]);
  assert.deepEqual(await call(`/signal/BDGH/poll?id=${b.id}`), [200, []]);      // nothing new
  assert.equal((await call(`/signal/BDGH/send?id=${b.id}`, 'POST', '{oops'))[0], 400);
  assert.equal((await call('/signal/BDGH/poll?id=nobody'))[0], 404);
  assert.notEqual((await call(`/signal/BDGH/send?id=${b.id}`, 'POST', JSON.stringify('x'.repeat(50000))).catch(() => [0]))[0], 200);
  await realSleep(250);                                                          // both went quiet
  assert.deepEqual((await call('/signal/BDGH/join', 'POST'))[1].others, false);
  assert.equal((await call('/signal/bad/join', 'POST'))[0], 405);

  const raw = (path) => new Promise((done) => {
    import('node:http').then(({ request }) => request({ port, host: '127.0.0.1', path }, (r) => { r.resume(); done([r.statusCode, r.headers['content-type'], r.headers['cache-control']]); }).end());
  });
  assert.deepEqual(await raw('/js/sim.js'), [200, 'text/javascript; charset=utf-8', 'no-store']);
  for (const p of [/* real files one folder up */ '/../privacy.html', '/..%2fprivacy.html', '/%2e%2e/%2e%2e/LICENSE', '/js/../../LICENSE', '/.git/config', '/%00', '/js/nope.js', '/..%5cprivacy.html']) {
    assert.equal((await raw(p))[0], 404, p);
  }
  assert.equal((await raw('/%E0%A4%A'))[0], 400);
});
