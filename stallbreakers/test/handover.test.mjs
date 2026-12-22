// Three phones in one room, over the loopback transport: node --test stallbreakers/test/handover.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { Session } from '../js/session.js';
import { NEUTRAL } from '../js/sim.js';

test('a host that leaves the page hands the fight over at once', async t => {
  const params = new URLSearchParams('net=loop&lag=5');
  const [host, next, third] = ['a', 'b', 'c'].map(uid => new Session({ uid, name: uid }, params));
  t.after(async () => { for (const s of [host, next, third]) s.close(); await wait(200); });
  await host.create(); await next.join(host.code); await wait(60); await third.join(host.code); await wait(100);
  const play = async (phones, ms) => { for (const end = performance.now() + ms; performance.now() < end; await wait(8)) for (const s of phones) s.tick(performance.now(), () => NEUTRAL); };

  host.start(); await wait(40); await play([host, next, third], 500);
  const left = host.state.f;
  assert.ok(left > 10 && next.state.f > 10, 'the fight is running on every phone');

  host.hidden(); await play([next, third], 400);          // far less than the five seconds a silent host gets
  assert.equal(next.isHost, true);
  assert.equal(third.room.host, 'b');
  assert.equal(next.room.phase, 'fight');
  assert.ok(next.state.f > left && third.state.f > left, 'the fight went on');
  assert.equal(host.isHost, false, 'the old host follows when it comes back');
});
