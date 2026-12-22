// Real WebRTC between two browser pages, introduced by serve.mjs. Needs Playwright:  node test/rtc.check.mjs
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { createServer } from '../serve.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const server = createServer({ pollMs: 1000, staleMs: 1500 });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch();

async function open() {
  const page = await (await browser.newContext()).newPage();
  page.on('pageerror', (e) => { console.error('page error:', e.message); process.exitCode = 1; });
  await page.goto(`${base}/blank`);              // any address on the server will do; the test brings its own script
  return page;
}
const join = (page, code, ch) => page.evaluate(async ({ code, ch }) => {
  const { rtcTransport, lobby, Rollback } = await import('/js/net.js');
  const { newMatch } = await import('/js/sim.js');
  const g = window.g = { transport: rtcTransport(code), events: 0, waited: 0 };
  g.lobby = lobby(g.transport, {
    me: { name: `P${ch}`, ch },
    onStart: ({ config, me }) => {
      g.rb = new Rollback({ state: newMatch(config), me, send: (p) => g.lobby.sendPacket(p), onEvents: (_, ev) => { g.events += ev.length; } });
      let input = 0;
      g.loop = setInterval(() => {
        if (Math.random() < 0.15) input = Math.floor(Math.random() * 1024);
        g.rb.advance(input);
        g.waited += g.rb.waiting;
      }, 1000 / 60);
    },
    onPacket: (p) => g.rb?.receive(p),
    onClose: (reason) => { g.closed = reason; clearInterval(g.loop); },
  });
}, { code, ch });
const until = (page, fn) => page.waitForFunction(fn, null, { timeout: 30000 });

try {
  const [a, b, c] = [await open(), await open(), await open()];
  await join(a, 'BDGH', 1);
  await until(a, () => fetch('./signal/ping').then(() => true));
  await a.waitForTimeout(300);
  const t0 = Date.now();
  await join(b, 'BDGH', 2);
  await Promise.all([a, b].map((p) => until(p, () => g.lobby.state.them)));
  console.log(`connected in ${Date.now() - t0} ms; seats ${await a.evaluate(() => g.transport.seat)}, ${await b.evaluate(() => g.transport.seat)}`);

  await join(c, 'BDGH', 3);
  await until(c, () => g.closed === 'full');
  console.log('third player: room is full');

  await Promise.all([a, b].map((p) => p.evaluate(() => g.lobby.ready())));
  await Promise.all([a, b].map((p) => until(p, () => g.rb?.confirmed > 600)));
  const read = () => ({ mine: g.rb.mine.slice(0, 600), theirs: g.rb.theirs.slice(0, 600), sum: g.rb.sums.get(600), desync: g.rb.desync, stats: g.rb.stats, waited: g.waited, events: g.events });
  const [x, y] = await Promise.all([a, b].map((p) => p.evaluate(read)));
  assert.deepEqual(x.mine, y.theirs); assert.deepEqual(y.mine, x.theirs);
  assert.ok(x.sum); assert.equal(x.sum, y.sum); assert.equal(x.desync, null); assert.equal(y.desync, null);
  console.log(`600 frames agree; ping ${x.stats.ping.toFixed(0)} ms, max rollback ${x.stats.maxDepth}, stalled ${x.waited}, events ${x.events}/${y.events}`);

  let t1 = Date.now();
  await b.goto('about:blank');
  await until(a, () => g.closed);
  assert.equal(await a.evaluate(() => g.closed), 'left');
  console.log(`opponent navigated away: told after ${Date.now() - t1} ms`);

  // The usual way in: make a room, leave the page to send the code, come back. The seat has lapsed by then.
  const d = await open(), e = await open();
  await join(d, 'JHQX', 0);
  await d.waitForTimeout(500);
  await d.context().setOffline(true);
  await d.waitForTimeout(4000);
  await join(e, 'JHQX', 1);
  await e.waitForTimeout(500);
  assert.equal(await e.evaluate(() => g.lobby.state.them), null);
  await d.context().setOffline(false);
  await Promise.all([d, e].map((p) => until(p, () => g.lobby.state.them)));
  console.log(`host went away and came back: connected, seats ${await d.evaluate(() => g.transport.seat)}, ${await e.evaluate(() => g.transport.seat)}`);

  t1 = Date.now();
  e.goto('chrome://crash').catch(() => {});       // no goodbye at all, like a phone running out of battery
  await until(d, () => g.closed);
  assert.equal(await d.evaluate(() => g.closed), 'left');
  console.log(`opponent vanished: told after ${Date.now() - t1} ms`);
  console.log('ok');
} catch (err) {
  console.error(err);
  process.exitCode = 1;
} finally {
  await browser.close();
  server.closeAllConnections();
  server.close();
}
