// Online play. Three layers, each usable alone:
//   Rollback    keeps two copies of the fight in step while inputs travel
//   transports  move small objects between two phones: roomTransport, rtcTransport, loopback
//   lobby       names, fighters, ready, and an agreed start on top of any transport
//
// Everything received comes from someone else's phone, so it is checked here before anything uses it.
import { step, cloneState, checksum, newMatch, RULES } from './sim.js';
import { FIGHTERS } from './fighters.js';

const int = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi;
const noop = () => {};

// ---------------------------------------------------------------- rollback

const TICK_MS = 1000 / 60;
const RING = 64;          // saved states; must exceed maxAhead
const MAX_INPUTS = 40;    // un-acked inputs per packet
const HEAD = 8;           // packet = [seq, echo, frame, lead, ack, sumFrame, sum, start, ...inputs]
const SUM_EVERY = 60;
const DIRS = 15;

export class Rollback {
  constructor({ state, me, send, delay = 2, maxAhead = 10, onEvents = noop }) {
    this.me = me;
    this.send = send;
    this.onEvents = onEvents;
    this.delay = Math.min(Math.max(delay, 0), 8);
    // Both sides can be this far apart twice over, and all of it has to fit in one packet.
    this.maxAhead = Math.min(maxAhead, MAX_INPUTS / 2 - this.delay);

    this.frame = 0;                              // frames simulated so far
    this.mine = Array(this.delay).fill(0);       // every input of the match, by frame
    this.theirs = [];                            // the same, as far as it is confirmed
    this.states = Array(RING);                   // states[f % RING] is the fight before frame f runs
    this.states[0] = cloneState(state);
    this.used = Array(RING);                     // the remote input each frame was simulated with
    this.seen = Array(RING);                     // events already shown, per frame

    this.waiting = false;                        // stalled: nothing heard for maxAhead frames
    this.waitTicks = 0;
    this.desync = null;                          // { frame, mine, theirs } once the two fights disagree
    this.stats = { ping: 0, depth: 0, maxDepth: 0, lead: 0, skipped: 0 };

    this.tick = 0;
    this.acked = 0;
    this.rollTo = Infinity;
    this.carry = 0;
    this.lastSeq = 0;
    this.gap = 0;
    this.nextSkip = 0;
    this.sums = new Map();
    this.lastSum = 0;
    this.theirSum = null;
  }

  get state() { return this.states[this.frame % RING]; }
  // Frames up to this one can never be replayed again.
  get confirmed() { return Math.min(this.frame, this.theirs.length); }

  // Call once per 60 Hz tick. Returns the state to draw; it is never changed afterwards, so it is safe to keep.
  advance(input) {
    this.tick++;
    this.#replay();
    this.waiting = this.frame - this.theirs.length >= this.maxAhead;
    this.waitTicks = this.waiting ? this.waitTicks + 1 : 0;
    this.carry |= input & 1023 & ~DIRS;          // a tap during a skipped tick still counts
    if (!this.waiting && !this.#yield()) {
      this.mine.push(input & 1023 | this.carry);
      this.carry = 0;
      this.seen[this.frame % RING] = new Set();
      this.#simulate(this.frame);
      this.frame++;
    }
    this.#checkSums();
    this.send([this.tick, this.lastSeq, this.frame, this.gap, this.theirs.length,
      this.lastSum, this.sums.get(this.lastSum) ?? 0, this.acked, ...this.mine.slice(this.acked, this.acked + MAX_INPUTS)]);
    return this.state;
  }

  // Returns false when the packet was not believable and was ignored.
  receive(p) {
    if (!Array.isArray(p) || p.length < HEAD || p.length > HEAD + MAX_INPUTS || !p.every(Number.isInteger)) return false;
    const [seq, echo, frame, gap, ack, sumFrame, sum, start] = p;
    const count = p.length - HEAD, limit = this.mine.length + RING;
    if (seq < 1 || !int(echo, 0, this.tick) || !int(frame, 0, limit) || !int(gap, -9999, 9999) || !int(ack, 0, this.mine.length)
      || !int(sumFrame, 0, limit) || sumFrame % SUM_EVERY || !int(start, 0, limit - count)) return false;
    for (let i = HEAD; i < p.length; i++) if (!int(p[i], 0, 1023)) return false;

    this.acked = Math.max(this.acked, ack);
    if (start <= this.theirs.length) {
      for (let f = this.theirs.length; f < start + count; f++) {
        const v = p[HEAD + f - start];
        this.theirs.push(v);
        if (f < this.frame && this.used[f % RING] !== v) this.rollTo = Math.min(this.rollTo, f);
      }
    }
    if (seq <= this.lastSeq) return true;        // late or repeated: old news about timing
    this.lastSeq = seq;
    if (sumFrame) this.theirSum = [sumFrame, sum];
    if (echo) {
      const ping = (this.tick - echo) * TICK_MS;
      this.stats.ping += this.stats.ping ? (ping - this.stats.ping) * 0.1 : ping;
    }
    // Each side sees the other late by the same trip time, so half the difference is the true lead.
    this.gap = this.frame - frame;
    this.stats.lead += ((this.gap - gap) / 2 - this.stats.lead) * 0.1;
    return true;
  }

  #simulate(f) {
    const them = f < this.theirs.length ? this.theirs[f] : this.theirs.at(-1) ?? 0;
    this.used[f % RING] = them;
    const s = cloneState(this.states[f % RING]), events = [];
    if (this.me === 0) step(s, this.mine[f], them, events); else step(s, them, this.mine[f], events);
    this.states[(f + 1) % RING] = s;
    if (!events.length) return;

    // One hit can fairly send the same kind twice in a frame, so count within the frame.
    const seen = this.seen[f % RING], times = {};
    const fresh = events.filter((e) => {
      const kind = `${e.k}|${e.i ?? ''}`;
      const key = `${kind}|${times[kind] = (times[kind] ?? 0) + 1}`;
      return !seen.has(key) && seen.add(key);
    });
    if (fresh.length) this.onEvents(f + 1, fresh);
  }

  #replay() {
    this.stats.depth = Math.max(0, this.frame - this.rollTo);
    this.stats.maxDepth = Math.max(this.stats.maxDepth, this.stats.depth);
    for (let f = this.rollTo; f < this.frame; f++) this.#simulate(f);
    this.rollTo = Infinity;
  }

  // The side that is ahead gives up a tick now and then, too rarely to notice, until both are level.
  #yield() {
    if (this.stats.lead < 1 || this.tick < this.nextSkip) return false;
    this.nextSkip = this.tick + (this.stats.lead > 4 ? 6 : 20);
    this.stats.lead -= 1;
    this.stats.skipped++;
    return true;
  }

  #checkSums() {
    while (this.lastSum + SUM_EVERY <= this.confirmed) {
      this.lastSum += SUM_EVERY;
      this.sums.set(this.lastSum, checksum(this.states[this.lastSum % RING]));
      this.sums.delete(this.lastSum - SUM_EVERY * 8);
    }
    if (!this.theirSum || this.desync) return;
    const [frame, theirs] = this.theirSum, mine = this.sums.get(frame);
    if (mine !== undefined && mine !== theirs) this.desync = { frame, mine, theirs };
  }
}

// ---------------------------------------------------------------- room codes

// No vowels, nothing that looks like another letter, none of the letters that make rude words, no doubles.
const LETTERS = 'BDGHJMPQRVWXZ';
export function makeCode(random = Math.random) {
  let code = '';
  while (code.length < 4) {
    const c = LETTERS[Math.floor(random() * LETTERS.length)];
    if (c !== code.at(-1)) code += c;
  }
  return code;
}
// What someone typed, tidied up, or '' if it can't be a code.
export function cleanCode(text) {
  const code = String(text).toUpperCase().replace(/[^A-Z]/g, '');
  return code.length === 4 ? code : '';
}

// ---------------------------------------------------------------- transports
//
// { kind, open, seat, delay, send(obj), close(), onOpen(), onMessage(obj), onClose(reason) }
//   seat   0 host, 1 guest. Known once open.
//   delay  input delay in frames that suits this connection
//   send   takes { l: lobby state } or { p: packet }. Delivery is never promised: a later value replaces an earlier one.
//   close  is silent. onClose is only for things the player did not do.

export const CLOSE_TEXT = {
  full: 'That room is full. Two people are already playing in it.',
  left: 'Your opponent left.',
  unavailable: "Online play isn't available here.",
  failed: "Couldn't connect. Check that you are both online and try again.",
};

function makeTransport(kind, delay, stop) {
  const t = {
    kind, delay, open: false, seat: -1, closed: false, onOpen: noop, onMessage: noop, onClose: noop, send: noop,
    close() {
      if (t.closed) return;
      t.closed = true; t.open = false;
      stop();
    },
  };
  const opened = (seat) => { t.seat = seat; t.open = true; t.onOpen(); };
  const end = (reason) => { if (!t.closed) { t.close(); t.onClose(reason); } };
  return { t, opened, end };
}

const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });

// The best transport this page can use.
export const connect = (code) => (globalThis.claude?.use ? roomTransport(code) : rtcTransport(code));

// For a page hosted as a claude.ai artifact. Named rooms can be refused there, so all matches share the page's one
// room and the code only says who is looking for whom. Everyone sees everyone's presence object, so seats are worked
// out by each page from the same facts: `s: { c, g, w }`, where c is the code, g grows with order of arrival and w is
// the peer this page wants to play. Two pages that want each other are a pair, and later arrivals are turned away.
export function roomTransport(code, { settleMs = 1800, lockMs = 400, fullMs = 2500, goneMs = 8000 } = {}) {
  let room, unlisten, order = null, want = '', partner = null, lastSeen = null;
  const timers = {};
  const cancel = (name) => { clearTimeout(timers[name]); delete timers[name]; };
  const after = (name, ms, fn) => { timers[name] ??= setTimeout(() => { delete timers[name]; fn(); }, ms); };
  const { t, opened, end } = makeTransport('room', 3, () => {
    for (const name in timers) cancel(name);
    if (typeof unlisten === 'function') unlisten();
    if (order !== null) publish({ s: null, l: null, p: null });
  });
  t.send = (obj) => { if (t.open) publish(obj); };
  const publish = (patch) => { room.presence(patch).catch(noop); };

  const claimOf = (p) => ({ id: p.peer, g: p.presence.s.g, w: p.presence.s.w, p });
  const seated = (p) => p.presence?.s?.c === code && int(p.presence.s.g, 0, 1e9);
  const look = () => {
    const viewers = room.peers().filter((p) => p.kind === 'viewer');
    return {
      self: viewers.find((p) => p.sameTab)?.peer,
      others: viewers.filter((p) => !p.sameTab && seated(p)).map(claimOf),
    };
  };

  function update() {
    if (t.closed || order === null) return;
    const { self, others } = look();
    if (!self) return;
    const wanted = others.find((o) => o.id === want);
    const mutual = wanted?.w === self;

    if (t.open) {
      if (!mutual) { after('gone', goneMs, () => end('left')); return; }
      cancel('gone');
      deliver(wanted.p);
      return;
    }
    // Wait a little before giving up: someone who reloaded stays listed for a moment.
    const taken = others.some((a) => others.some((b) => a.w === b.id && b.w === a.id));
    if (taken && !mutual) after('full', fullMs, () => end('full')); else cancel('full');

    if (!mutual) {
      const line = [...others, { id: self, g: order }].sort((a, b) => a.g - b.g || (a.id < b.id ? -1 : 1)).slice(0, 2);
      const next = !taken && line.some((o) => o.id === self) ? line.find((o) => o.id !== self)?.id ?? '' : '';
      cancel('lock');
      if (next !== want) { want = next; publish({ s: { c: code, g: order, w: want } }); update(); }
      return;
    }
    after('lock', lockMs, () => {
      partner = wanted.id;
      opened(order < wanted.g || (order === wanted.g && self < partner) ? 0 : 1);
      update();
    });
  }
  function deliver(peer) {
    if (peer === lastSeen) return;               // unchanged peers are the same object
    lastSeen = peer;
    const { l, p } = peer.presence;
    t.onMessage({ l, p });
  }

  (async () => {
    room = await globalThis.claude?.use?.('room');
    if (t.closed) return;
    if (!room) { end('unavailable'); return; }
    unlisten = room.onPeers(update, () => end('failed'));
    // Others take a second or two to show up, and joining the queue before seeing them would jump it.
    after('settle', settleMs, () => {
      order = Math.max(-1, ...look().others.map((o) => o.g)) + 1;
      publish({ s: { c: code, g: order, w: '' } });
      update();
    });
  })().catch(() => end('unavailable'));
  return t;
}

// True when this page was served by serve.mjs, which can introduce two phones to each other.
export async function hasRelay() {
  try {
    const res = await fetch('./signal/ping', { cache: 'no-store', signal: AbortSignal.timeout(3000) });
    return (await res.json()).relay === 'bronze-hour';
  } catch { return false; }
}

// Phone to phone over WebRTC. The relay only passes the introductions; whoever was in the room first makes the offer.
export function rtcTransport(code, { connectMs = 20000, goneMs = 8000 } = {}) {
  let id = '', seat = -1, pc = null, peer = '', channels = [], outbox = Promise.resolve(), timer, retry, lost;
  const url = (verb) => `./signal/${code}/${verb}?id=${id}`;
  const leave = () => { if (id) navigator.sendBeacon(url('leave')); id = ''; };
  const { t, opened, end } = makeTransport('rtc', 2, () => {
    for (const x of [timer, retry, lost]) clearTimeout(x);
    removeEventListener('pagehide', hidden);
    for (const c of channels) c.close();
    pc?.close();
    leave();
  });
  // Before a match the seat is simply given up, and taken again if the page comes back.
  const hidden = () => { if (t.open) end('failed'); else leave(); };
  addEventListener('pagehide', hidden);

  t.send = (obj) => {
    const c = channels[obj.p ? 1 : 0];
    if (c?.readyState === 'open' && c.bufferedAmount < 65536) c.send(JSON.stringify(obj));
  };
  // One at a time, so that candidates never overtake the offer they belong to.
  const signal = (msg) => {
    outbox = outbox.then(() => fetch(url('send'), { method: 'POST', body: JSON.stringify(msg) })).catch(noop);
  };

  function newConnection() {
    pc?.close();
    clearTimeout(timer);
    timer = setTimeout(() => end('failed'), connectMs);
    const mine = pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
    mine.onicecandidate = (e) => { if (e.candidate && mine === pc) signal({ ice: e.candidate }); };
    mine.onconnectionstatechange = () => {
      if (mine !== pc) return;
      clearTimeout(lost);
      if (mine.connectionState === 'failed') end(t.open ? 'left' : 'failed');
      // Often only a Wi-Fi hiccup, so allow it some time to mend itself.
      if (mine.connectionState === 'disconnected' && t.open) lost = setTimeout(() => end('left'), goneMs);
    };
    channels = [
      mine.createDataChannel('lobby', { negotiated: true, id: 0 }),
      mine.createDataChannel('packets', { negotiated: true, id: 1, ordered: false, maxRetransmits: 0 }),
    ];
    for (const c of channels) {
      c.onopen = () => {
        if (mine !== pc || channels.some((x) => x.readyState !== 'open')) return;
        clearTimeout(timer);
        opened(seat);
      };
      c.onclose = () => { if (mine === pc) end(t.open ? 'left' : 'failed'); };
      c.onmessage = (e) => {
        if (!t.open || typeof e.data !== 'string' || e.data.length > 4096) return;
        let obj;
        try { obj = JSON.parse(e.data); } catch { return; }
        if (obj && typeof obj === 'object') t.onMessage(obj);
      };
    }
  }

  async function handle({ join, from, msg }) {
    if (t.open || t.closed) return;
    if (join) {
      peer = join;
      newConnection();
      await pc.setLocalDescription();
      signal({ sdp: pc.localDescription });
    } else if (msg?.sdp?.type === 'offer') {
      peer = from;
      newConnection();
      await pc.setRemoteDescription(msg.sdp);
      await pc.setLocalDescription();
      signal({ sdp: pc.localDescription });
    } else if (from === peer && msg?.sdp) await pc.setRemoteDescription(msg.sdp);
    else if (from === peer && msg?.ice) await pc.addIceCandidate(msg.ice);
  }

  async function listen() {
    let refused = 0;
    while (!t.closed) {
      try {
        if (!id) {
          const res = await fetch(url('join'), { method: 'POST' });
          if (res.status === 409) {
            if (t.open) return;
            if (++refused > 3) { end('full'); return; }
            await sleep(1500);                   // it may be our own seat from before a reload
            continue;
          }
          if (!res.ok) throw new Error(res.status);
          let others;
          ({ id, seat, others } = await res.json());
          if (t.closed) { leave(); return; }
          // No offer usually means the other phone slept through our arrival, so arrive again.
          clearTimeout(retry);
          if (others) retry = setTimeout(() => { if (!pc && !t.open) leave(); }, 6000);
        }
        // Still asked for during the match: it keeps the seats taken.
        const res = await fetch(url('poll'), { cache: 'no-store' });
        if (res.status === 404) { id = ''; continue; }  // away too long, for example to send a friend the code
        if (!res.ok) throw new Error(res.status);
        for (const m of await res.json()) await handle(m).catch(noop);
      } catch { await sleep(1000); }
    }
  }
  hasRelay().then((yes) => {
    if (t.closed) return;
    if (yes && globalThis.RTCPeerConnection) listen(); else end('unavailable');
  });
  return t;
}

// Two joined transports in one page, for tests and for playing against yourself.
// Change the returned `link` at any time, e.g. link.loss = 1 for an outage.
export function loopback({ latency = 0, jitter = 0, loss = 0, dup = 0, random = Math.random } = {}) {
  const link = { latency, jitter, loss, dup };
  const ends = [0, 1].map(() => makeTransport('loopback', 2, noop));
  ends.forEach(({ t }, seat) => {
    const other = ends[1 - seat];
    const post = (text) => setTimeout(() => { if (other.t.open) other.t.onMessage(JSON.parse(text)); }, link.latency + random() * link.jitter);
    t.send = (obj) => {
      if (!t.open) return;
      if (random() >= link.loss) post(JSON.stringify(obj));
      if (random() < link.dup) post(JSON.stringify(obj));
    };
    const close = t.close;
    t.close = () => { if (!t.closed) { close(); setTimeout(() => other.end('left'), link.latency); } };
    setTimeout(() => { if (!t.closed) ends[seat].opened(seat); }, 0);
  });
  return Object.assign(ends.map((e) => e.t), { link });
}

// ---------------------------------------------------------------- lobby

// Two phones can only fight if they run the same rules, so the version is what the rules actually do.
let known;
export function version() {
  if (known) return known;
  let h = 2166136261;
  const mix = (n) => { h = Math.imul(h ^ n, 16777619); };
  for (const c of JSON.stringify([RULES, FIGHTERS])) mix(c.charCodeAt(0));
  let seed = 1;
  const rnd = () => (seed = Math.imul(seed, 1103515245) + 12345 & 0x7fffffff) >> 12;
  for (let a = 0; a < 4; a++) {
    const s = newMatch({ a, b: (a + 1) % 4 });
    let x = 0, y = 0;
    for (let f = 0; f < 900; f++) {
      if (f % 7 === 0) { x = rnd() & 1023; y = rnd() & 1023; }
      step(s, x, y);
      if (f % 50 === 0) mix(checksum(s));
    }
  }
  return known = `bh1-${(h >>> 0).toString(36)}`;
}

// Control characters and invisible direction marks could garble the other player's screen.
export const cleanName = (name) =>
  Array.from(String(name ?? '').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').trim()).slice(0, 16).join('').trim() || 'Player';

const COUNT = 1e9;
function readLobbyState(l) {
  if (!l || typeof l !== 'object' || typeof l.v !== 'string' || typeof l.name !== 'string') return null;
  if (!int(l.n, 1, COUNT) || !int(l.ch, 0, FIGHTERS.length - 1) || !int(l.g, 2, 6)) return null;
  if (!int(l.r, 0, COUNT) || !int(l.in, 0, COUNT) || !int(l.q, 0, COUNT)) return null;
  const s = l.start;
  const good = s && int(s.m, 1, COUNT) && int(s.r, 1, COUNT) && [s.a, s.b].every((c) => int(c, 0, FIGHTERS.length - 1))
    && Array.isArray(s.grace) && s.grace.length === 2 && s.grace.every((g) => int(g, 2, 6)) && int(s.rounds, 1, 5);
  return {
    n: l.n, v: l.v.slice(0, 24), name: cleanName(l.name.slice(0, 200)), ch: l.ch, g: l.g, r: l.r, in: l.in, q: l.q,
    start: good ? { m: s.m, r: s.r, a: s.a, b: s.b, grace: [s.grace[0], s.grace[1]], rounds: s.rounds } : null,
  };
}

// Both sides keep sending their whole lobby state, so a lost message only costs a moment.
//   r      0, or a number that is new each time this player readies up
//   start  host only: the match on offer, as an answer to one particular r of the guest
//   in     the last match the guest accepted.  q: the last match this player walked out of
export function lobby(transport, {
  me, graceMs = RULES.grace * TICK_MS, rounds = 2,
  onUpdate = noop, onStart = noop, onEnd = noop, onPacket = noop, onClose = noop,
}) {
  const mine = {
    n: 0, v: version(), name: cleanName(me.name), ch: int(me.ch, 0, FIGHTERS.length - 1) ? me.ch : 0,
    g: Math.min(6, Math.max(2, Math.round(graceMs / TICK_MS) || 0)), r: 0, in: 0, q: 0, start: null,
  };
  let them = null, match = 0, readies = 0, offers = 0, shown = '';

  const view = (l) => ({ name: l.name, ch: l.ch, ready: l.r > 0, grace: l.g });
  const state = () => ({
    open: transport.open, host: transport.seat === 0, me: view(mine), them: them && view(them),
    playing: match > 0, mismatch: !!them && them.v !== mine.v,
  });
  const send = () => { if (transport.open) { mine.n++; transport.send({ l: mine }); } };
  const show = () => {
    const s = state(), text = JSON.stringify(s);
    if (text !== shown) { shown = text; onUpdate(s); }
  };
  const changed = () => { settle(); send(); show(); };
  const leaveMatch = () => { mine.q = match; match = 0; mine.r = 0; };

  function begin({ m, a, b, grace, rounds }) {
    match = m; mine.r = 0; mine.start = null;
    send(); show();
    onStart({ config: { a, b, grace, rounds }, me: transport.seat });
  }

  // Moves this side forward as far as what it knows allows.
  function settle() {
    if (!them || !transport.open) return;
    if (match) {
      if (them.q >= match) { leaveMatch(); onEnd(); }
      return;
    }
    if (them.v !== mine.v) return;
    if (transport.seat === 1) {
      const s = them.start;
      if (s && mine.r && s.r === mine.r && s.m > mine.in) { mine.in = s.m; begin(s); }
      return;
    }
    const offer = mine.start;
    if (offer && them.in === offer.m) {
      if (them.q >= offer.m) mine.start = null; else begin(offer);
      return;
    }
    if (offer && them.r !== offer.r) mine.start = null; // the guest can never take it up now
    if (!mine.start && mine.r && them.r) {
      mine.start = { m: ++offers, r: them.r, a: mine.ch, b: them.ch, grace: [mine.g, them.g], rounds };
    }
  }

  transport.onOpen = changed;
  transport.onMessage = ({ l, p }) => {
    const next = l && readLobbyState(l);
    if (next && next.n > (them?.n ?? 0)) {
      const offered = mine.start;
      them = next;
      settle();
      if (mine.start !== offered) send();
      show();
    }
    if (match && Array.isArray(p) && p.length < 64 && p[0] === match) onPacket(p.slice(1));
  };
  transport.onClose = (reason) => { clearInterval(timer); show(); onClose(reason, CLOSE_TEXT[reason]); };
  const timer = setInterval(send, 250);
  if (transport.open) queueMicrotask(changed);

  return {
    get state() { return state(); },
    // Changing anything un-readies you. Ignored (returns false) once a match is on offer or under way.
    setMe({ name = mine.name, ch = mine.ch }) {
      if (match || mine.start || !int(ch, 0, FIGHTERS.length - 1)) return false;
      mine.name = cleanName(name); mine.ch = ch; mine.r = 0;
      changed();
      return true;
    },
    ready(yes = true) {
      if (match || mine.start || yes === mine.r > 0) return;
      mine.r = yes ? ++readies : 0;
      changed();
    },
    sendPacket(p) { if (match) transport.send({ p: [match, ...p] }); },
    // Leaves the match; the other side gets onEnd. Both are then back in the lobby, not ready.
    back() { if (match) { leaveMatch(); changed(); } },
    close() { clearInterval(timer); transport.close(); },
  };
}
