// One room: who is in it, what they picked, and keeping every phone on the same fight.
//
// One phone is the host. It runs the real fight and sends the full state about 20 times a second. Everyone else runs
// the same fight a few frames ahead so their own presses show at once, and when the host's state arrives they rewind to
// it and replay their unconfirmed presses. Because each update is the full state, a lost packet or a phone that
// slept for a while always heals on the next one. If the host leaves, the next person in line takes over.
import { createMatch, step, clone, encode, decode, ranking, NEUTRAL, buttons } from './sim.js';
import { newBot, think } from './bot.js';
import { FIGHTER_IDS, STAGE_IDS, TICK } from './data.js';
import { openRoom } from './transport.js';

export const PROTOCOL = 1;
const SEND_EVERY = 3, LEAD = 3, MAX_AHEAD = 45, KEEP = 90;
const SILENT = 30, AWAY = 300;                // frames without a guest's input before standing still / a bot fills in
const HOST_LOST_MS = 5000, OVER_FRAMES = 150;
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
export const makeCode = () => Array.from(crypto.getRandomValues(new Uint32Array(4)), n => LETTERS[n % LETTERS.length]).join('');
export const cleanCode = s => String(s || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
const cleanName = s => String(s || '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 12) || 'Player';
const pickFighter = (c, d = FIGHTER_IDS[0]) => FIGHTER_IDS.includes(c) ? c : d;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pick = a => a[Math.floor(Math.random() * a.length)];
const BOT_NAMES = ['Uncle', 'Auntie', 'Night Shift', 'Regular'];

export class Session {
  // me: { uid, name, ch }.  Callbacks: onChange() when the room changes, onEvent(ev, state) once per fight event,
  // onProblem(kind).
  constructor(me, params) {
    this.me = { uid: me.uid, name: cleanName(me.name), ch: pickFighter(me.ch) };
    this.params = params;
    this.room = null; this.code = ''; this.net = null;
    this.peers = new Map();                    // pid -> uid
    this.state = null; this.fightId = 0;
    this.onChange = () => {}; this.onEvent = () => {}; this.onProblem = () => {};
    this.closed = false; this.hostSeen = 0; this.link = { ahead: 0, waiting: false };
  }

  get isHost() { return !!this.room && this.room.host === this.me.uid; }
  get mySlot() { return this.room?.fight ? this.room.fight.who.findIndex(w => w.uid === this.me.uid) : -1; }
  get mySeat() { return this.room ? this.room.seats.findIndex(s => s && s.uid === this.me.uid) : -1; }

  // ---- opening and closing ----
  #newRoom() {
    this.room = { ep: 1, rev: 0, host: this.me.uid, phase: 'lobby', cfg: { stage: 'random', lives: 3, items: true, level: 1 }, seats: [{ uid: this.me.uid, name: this.me.name, ch: this.me.ch, bot: false }, null, null, null], watch: [], fight: null, rank: null };
  }
  solo() { this.#newRoom(); this.code = ''; this.setBots(1); }
  async create() { this.#newRoom(); this.code = makeCode(); await this.#open(); }
  async join(code) { this.code = cleanCode(code); await this.#open(); }

  async #open() {
    const net = await openRoom(this.code, this.params);
    if (this.closed) { net.close(); return; }
    this.net = net;
    net.onJoin = pid => { net.send({ t: 'hi', v: PROTOCOL, ...this.me }, pid); };
    net.onLeave = pid => this.#left(pid);
    net.onMessage = (pid, m) => { try { this.#receive(pid, m); } catch (e) { console.warn('ignored message', e); } };
    net.onProblem = kind => this.onProblem(kind);
    net.start();
  }
  close() {
    if (this.closed) return;
    if (this.net) { this.net.send({ t: 'bye' }); const n = this.net; setTimeout(() => n.close(), 150); }
    this.closed = true; this.net = null;
  }
  // The page is about to be frozen (a call, another app). A host hands the fight over right away.
  hidden() {
    if (this.net && this.isHost && this.room.phase !== 'lobby' && this.#others().length) this.net.send({ t: 'handover', s: this.state && encode(this.state) });
  }

  // ---- messages ----
  #receive(pid, m) {
    if (this.closed) return;
    if (m.i) return this.#gotInputs(pid, m.i);
    if (m.s && !m.t) return this.#gotSnapshot(pid, m.s);   // a handover carries a state too
    if (m.t === 'hi') {
      if (m.v !== PROTOCOL) { this.onProblem('version'); return; }
      this.peers.set(pid, String(m.uid));
      if (this.isHost) { this.#seat(String(m.uid), cleanName(m.name), pickFighter(m.ch)); this.#share(); }
    } else if (m.t === 'room') this.#gotRoom(m.r);
    else if (m.t === 'set' && this.isHost) {
      const uid = this.peers.get(pid), s = this.room.seats.find(s => s && s.uid === uid);
      if (s) { s.ch = pickFighter(m.ch, s.ch); s.name = cleanName(m.name); this.#share(); }
    } else if (m.t === 'bye') this.#left(pid);
    else if (m.t === 'handover' && this.room && this.peers.get(pid) === this.room.host) {
      if (m.s && this.room.fight && this.state) { const s = decode(m.s); if (s.f > this.state.f - MAX_AHEAD) this.state = s; }
      this.#succeed(this.room.host);
    }
  }

  #others() { return this.room ? this.room.seats.filter(s => s && !s.bot && s.uid !== this.me.uid && this.#online(s.uid)) : []; }
  #online(uid) { return uid === this.me.uid || [...this.peers.values()].includes(uid); }

  #seat(uid, name, ch) {
    const r = this.room, had = r.seats.find(s => s && s.uid === uid);
    if (had) { had.name = name; if (r.phase === 'lobby') had.ch = ch; return; }
    r.watch = r.watch.filter(w => w.uid !== uid);
    if (r.phase === 'fight') { r.watch.push({ uid, name, ch }); return; }
    let i = r.seats.findIndex(s => !s);
    if (i < 0) i = r.seats.findIndex(s => s.bot);
    if (i < 0) { r.watch.push({ uid, name, ch }); return; }
    r.seats[i] = { uid, name, ch, bot: false };
  }

  #left(pid) {
    const uid = this.peers.get(pid);
    this.peers.delete(pid);
    if (!uid || !this.room || this.closed || this.#online(uid)) return;
    if (uid === this.room.host) this.#succeed(uid);
    else if (this.isHost) {
      this.room.watch = this.room.watch.filter(w => w.uid !== uid);
      if (this.room.phase !== 'fight') this.room.seats = this.room.seats.map(s => s && s.uid === uid ? null : s);
      this.#share();
    }
  }

  // The host is gone: the first connected person in seat order carries on from where their own copy is.
  #succeed(gone) {
    const r = this.room, next = [...r.seats.filter(s => s && !s.bot), ...r.watch].find(s => s.uid !== gone && this.#online(s.uid));
    if (!next || next.uid !== this.me.uid) { this.hostSeen = performance.now(); return; }
    r.ep++; r.rev = 0; r.host = this.me.uid;
    if (r.phase !== 'fight') r.seats = r.seats.map(s => s && s.uid === gone && !this.#online(gone) ? null : s);
    this.#becomeHost();
    this.#share();
  }
  #becomeHost() {
    this.bots = (this.room.fight?.who || []).map(newBot);
    this.inbox = new Map(); this.recent = [];
  }

  #share() {
    this.room.rev++;
    if (this.net) this.net.send({ t: 'room', r: this.room });
    this.onChange();
  }
  #gotRoom(r) {
    const old = this.room;
    if (old && (r.ep < old.ep || (r.ep === old.ep && r.host === old.host && r.rev <= old.rev) || (r.ep === old.ep && r.host > old.host))) return;
    this.room = r; this.hostSeen = performance.now();
    if (old && old.host !== r.host) { this.snapF = 0; this.jumpF = 0; this.margin = null; }
    if (r.fight && r.fight.id !== this.fightId) this.#begin();
    if (r.phase === 'lobby') this.state = null;
    const mine = r.seats[this.mySeat];
    if (mine) this.me.ch = mine.ch;
    else if (r.phase !== 'fight' && !r.watch.some(w => w.uid === this.me.uid)) this.net.send({ t: 'hi', v: PROTOCOL, ...this.me });
    this.onChange();
  }

  // ---- lobby actions ----
  setMe({ name, ch }) {
    if (name !== undefined) this.me.name = cleanName(name);
    if (ch) this.me.ch = pickFighter(ch);
    if (!this.room) return;
    if (this.isHost) { const s = this.room.seats[this.mySeat]; if (s) { s.name = this.me.name; s.ch = this.me.ch; } this.#share(); }
    else this.net.send({ t: 'set', name: this.me.name, ch: this.me.ch });
  }
  setCfg(patch) { if (this.isHost) { Object.assign(this.room.cfg, patch); this.#share(); } }
  toggleBot(i) {
    const s = this.room.seats[i];
    if (!this.isHost || (s && !s.bot)) return;
    this.room.seats[i] = s ? null : this.#newBot(i);
    this.#share();
  }
  cycleBot(i) {
    const s = this.room.seats[i];
    if (!this.isHost || !s?.bot) return;
    s.ch = FIGHTER_IDS[(FIGHTER_IDS.indexOf(s.ch) + 1) % FIGHTER_IDS.length]; this.#share();
  }
  #newBot(i) {
    const used = this.room.seats.filter(Boolean).map(s => s.ch), free = FIGHTER_IDS.filter(c => !used.includes(c));
    return { uid: 'bot' + i, name: BOT_NAMES[i], ch: pick(free.length ? free : FIGHTER_IDS), bot: true };
  }
  setBots(n) { for (let i = 1; i <= n; i++) if (!this.room.seats[i]) this.room.seats[i] = this.#newBot(i); this.#share(); }

  canStart() { return this.isHost && this.room.seats.filter(Boolean).length >= 2; }
  start() {
    if (!this.canStart()) return;
    const r = this.room, c = r.cfg;
    const who = r.seats.map((s, seat) => s && { uid: s.uid, name: s.name, ch: s.ch, bot: s.bot, seat }).filter(Boolean);
    r.fight = { id: Math.floor(Math.random() * 1e9) + 1, stage: STAGE_IDS.includes(c.stage) ? c.stage : pick(STAGE_IDS), lives: c.lives, items: c.items, level: c.level, seed: Math.floor(Math.random() * 1e9), who };
    r.phase = 'fight'; r.rank = null;
    this.#begin(); this.#becomeHost(); this.#share();
  }
  toLobby() {
    if (!this.isHost) return;
    const r = this.room;
    r.phase = 'lobby'; r.fight = null; r.rank = null; this.state = null;
    r.seats = r.seats.map(s => s && (s.bot || this.#online(s.uid)) ? s : null);
    const waiting = r.watch; r.watch = [];
    for (const w of waiting) if (this.#online(w.uid)) this.#seat(w.uid, w.name, w.ch);
    this.#share();
  }

  // ---- the fight ----
  #begin() {
    const f = this.room.fight;
    this.fightId = f.id;
    this.state = createMatch({ stage: f.stage, lives: f.lives, items: f.items, seed: f.seed, seats: f.who });
    this.acc = 0; this.last = 0; this.rate = 1; this.history = new Map(); this.played = new Map(); this.margin = null; this.snapF = 0; this.jumpF = 0;
    this.link = { ahead: 0, waiting: false };
  }

  // Call once per display frame with the time and a function that reads the controls. Returns how far we are into the next frame.
  tick(now, readInput) {
    if (!this.state || this.room.phase !== 'fight') return 0;
    const dt = this.last ? Math.min(250, now - this.last) : 0;
    this.last = now;
    if (!this.isHost) this.#watchHost(now);
    this.acc += dt * (this.isHost ? 1 : this.rate) * TICK / 1000;
    let n = Math.min(Math.floor(this.acc), 15);
    this.acc -= Math.floor(this.acc);
    while (n-- > 0 && this.room.phase === 'fight') this.isHost ? this.#hostFrame(readInput()) : this.#guestFrame(readInput());
    return this.acc;
  }

  #hostFrame(input) {
    const s = this.state, who = this.room.fight.who, f = s.f + 1;
    const inputs = who.map((w, i) => {
      if (w.uid === this.me.uid) return input;
      if (!w.bot) {
        const q = this.inbox.get(w.uid), quiet = q ? f - q.heard : f;
        if (quiet < AWAY && (q || f < AWAY) && this.#online(w.uid)) {
          if (!q || quiet > SILENT) return NEUTRAL;
          let v = q.map.get(f) ?? q.held;
          if (q.late) { v |= q.late << 10; q.late = 0; }        // a tap that arrived late still counts
          q.held = q.map.get(f) ?? q.held; q.used.set(f, v); q.map.delete(f); q.used.delete(f - KEEP);
          return v;
        }
      }
      return think(s, i, this.bots[i], this.room.fight.level);
    });
    step(s, inputs);
    for (const e of s.ev) { this.recent.push(e); this.#play(e, s); }
    if (this.recent.length) this.recent = this.recent.filter(e => e.f > s.f - 9);
    if (this.net && s.f % SEND_EVERY === 0) {
      const enc = encode(s);
      for (const [pid, uid] of this.peers) {
        const q = this.inbox.get(uid);
        this.net.fast({ s: [this.room.ep, this.fightId, q ? q.newest - s.f : null, enc, this.recent] }, pid);
      }
    }
    if (s.over && s.f - s.over > OVER_FRAMES) {
      this.room.phase = 'results'; this.room.rank = ranking(s);
      this.room.stats = s.p.map(p => ({ kos: p.kos, falls: p.falls, dealt: Math.round(p.dealt) }));
      this.#share();
    }
  }

  #gotInputs(pid, [ep, id, newest, list]) {
    if (!this.isHost || ep !== this.room.ep || id !== this.fightId || !this.state) return;
    const uid = this.peers.get(pid);
    if (!uid || !Array.isArray(list) || !Number.isInteger(newest)) return;
    let q = this.inbox.get(uid);
    if (!q) this.inbox.set(uid, q = { map: new Map(), used: new Map(), held: NEUTRAL, late: 0, newest: 0, heard: 0 });
    const f = this.state.f;
    list.slice(-12).forEach((v, k, a) => {
      const at = newest - (a.length - 1 - k); v &= 0x3fff;
      if (at > f) { if (at < f + 120) q.map.set(at, v); }
      else if (at > q.newest) { const missed = buttons(v) & ~buttons(q.used.get(at) ?? q.held); q.late |= missed; q.held = v; }
    });
    q.newest = Math.max(q.newest, newest); q.heard = f;
  }

  #guestFrame(input) {
    const s = this.state;
    if (this.snapF && s.f - this.snapF > MAX_AHEAD) { this.link.waiting = true; return; }
    this.link.waiting = false;
    const f = s.f + 1, slot = this.mySlot;
    this.history.set(f, input); this.history.delete(f - KEEP);
    this.#advance(input, slot);
    if (slot >= 0 && f % 2 === 0) {
      const list = []; for (let k = f - 9; k <= f; k++) if (this.history.has(k)) list.push(this.history.get(k));
      const host = [...this.peers].find(([, uid]) => uid === this.room.host);
      if (host) this.net.fast({ i: [this.room.ep, this.fightId, f, list] }, host[0]);
    }
  }
  #advance(input, slot) {
    const s = this.state;
    step(s, s.p.map((p, i) => i === slot ? input : p.inp));
    for (const e of s.ev) if (e.k !== 'ko' && e.k !== 'over') this.#play(e, s);
  }

  #gotSnapshot(pid, [ep, id, margin, enc, events]) {
    if (this.isHost || !this.room || this.peers.get(pid) !== this.room.host) return;
    this.hostSeen = performance.now();
    if (ep !== this.room.ep || id !== this.fightId || this.room.phase !== 'fight' || !this.state) return;
    const snap = decode(enc);
    if (snap.f <= this.snapF) return;
    const cur = this.state, slot = this.mySlot, first = !this.snapF;
    let target = cur.f;
    // Stay just far enough ahead that our presses reach the host before it needs them. Large shortfalls are fixed with
    // one jump forward, and further reports are ignored until the host has seen presses from after that jump.
    // Being too far ahead is only ever fixed by running slower, so no press is sent twice for the same frame.
    if (slot < 0) { target = first || Math.abs(cur.f - snap.f) > 12 ? snap.f : cur.f; this.rate = 1 + clamp((snap.f - cur.f) * 0.02, -0.1, 0.1); }
    else if (margin === null) { if (first && cur.f < snap.f + LEAD) target = snap.f + LEAD; this.rate = 1; }
    else if (margin + snap.f >= this.jumpF) {
      const off = LEAD - margin;
      if (off > 8) { target = cur.f + off; this.jumpF = target; this.rate = 1; }
      else this.rate = 1 + clamp(off * 0.015, off < -15 ? -0.5 : -0.1, 0.1);
    }
    target = Math.max(snap.f, Math.min(target, snap.f + MAX_AHEAD));
    this.snapF = snap.f; this.margin = margin;
    this.state = snap;
    for (const e of events) this.#play(e, snap);
    while (this.state.f < target) this.#advance(this.history.get(this.state.f + 1) ?? NEUTRAL, slot);
    this.link.ahead = target - this.snapF;
  }

  // The same event can turn up live, in a replay and from the host. Play it once.
  #play(e, s) {
    const key = e.k + ':' + (e.i ?? e.n ?? '') + (e.k === 'fizzle' || e.k === 'bounce' ? Math.round(e.x / 60) : ''), at = this.played.get(key);
    const gap = e.k === 'ko' ? 40 : e.k === 'hit' ? 4 : 6;
    if (at !== undefined && Math.abs(e.f - at) < gap) return;
    this.played.set(key, e.f);
    this.onEvent(e, s);
  }

  #watchHost(now) {
    if (this.hostSeen && now - this.hostSeen > HOST_LOST_MS) {
      const gone = this.room.host;
      for (const [pid, uid] of this.peers) if (uid === gone) this.peers.delete(pid);
      this.hostSeen = now;
      this.#succeed(gone);
    }
  }
}
