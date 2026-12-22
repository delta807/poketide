// How phones reach each other. Two transports with the same shape:
//   id, onJoin(pid), onLeave(pid), onMessage(pid, obj), onProblem(kind), send(obj, pid?), fast(obj, pid?), close()
// send() is reliable and ordered (lobby, handovers). fast() may drop or reorder (fight updates) and never waits.
import { CONFIG } from '../config.js';

export async function openRoom(code, params) {
  return params.get('net') === 'loop' ? loopback(code, params) : webrtc(code, params);
}

const parse = data => { try { return JSON.parse(data); } catch { return null; } };

async function webrtc(code, params) {
  const { joinRoom } = await import('../vendor/trystero.js');
  const relays = params.get('relay') ? [params.get('relay')] : CONFIG.relays;
  const room = joinRoom({
    appId: CONFIG.appId, identity: 'none',
    ...(CONFIG.turn.length ? { turnConfig: CONFIG.turn } : {}),
    relayConfig: { warnOnRelayFailure: false, ...(relays.length ? { urls: relays } : { redundancy: 8 }) },
  }, 'room-' + code);
  const me = await room.getSelf();
  const reliable = room.makeAction('msg'), channels = new Map();
  const t = { id: me.peerId, onJoin() {}, onLeave() {}, onMessage() {}, onProblem() {} };

  // A second data channel on the same connection. Both ends declare it, so it needs no extra handshake.
  const openFast = pid => {
    const pc = room.getPeers()[pid]?.connection;
    if (!pc) return;
    try {
      const ch = pc.createDataChannel('fast', { negotiated: true, id: 77, ordered: false, maxRetransmits: 0 });
      ch.onmessage = e => { const m = parse(e.data); if (m) t.onMessage(pid, m); };
      channels.set(pid, ch);
    } catch { /* the reliable channel still works */ }
  };
  t.send = (obj, pid) => { reliable.send(JSON.stringify(obj), pid ? { target: pid } : undefined).catch(() => {}); };
  t.fast = (obj, pid) => {
    const data = JSON.stringify(obj);
    for (const id of pid ? [pid] : Object.keys(room.getPeers())) {
      const ch = channels.get(id);
      if (ch?.readyState === 'open') { if (ch.bufferedAmount < 32768) ch.send(data); }
      else t.send(obj, id);
    }
  };
  t.close = () => room.leave().catch(() => {});
  t.start = () => {
    reliable.onMessage((data, ctx) => { const m = typeof data === 'string' && parse(data); if (m) t.onMessage(ctx.peerId, m); });
    room.onPeerJoin(({ peerId }) => { openFast(peerId); t.onJoin(peerId); });
    room.onPeerLeave(({ peerId }) => { channels.delete(peerId); t.onLeave(peerId); });
    room.onError(e => t.onProblem(e.code));
  };
  return t;
}

// Test transport: browser tabs on one machine, with made-up lag and loss (?net=loop&lag=60&loss=0.05).
function loopback(code, params) {
  const bus = new BroadcastChannel('stallbreakers-' + code), id = Math.random().toString(36).slice(2, 10);
  const lag = +(params.get('lag') || 0), loss = +(params.get('loss') || 0), peers = new Set();
  const t = { id, onJoin() {}, onLeave() {}, onMessage() {}, onProblem() {} };
  const post = m => bus.postMessage({ ...m, from: id });
  const seen = pid => { if (!peers.has(pid)) { peers.add(pid); post({ k: 'hey', to: pid }); t.onJoin(pid); } };
  let last = 0;
  bus.onmessage = ({ data: m }) => {
    if (m.to && m.to !== id) return;
    if (m.k === 'bye') { if (peers.delete(m.from)) t.onLeave(m.from); return; }
    if (m.k === 'hey') { seen(m.from); return; }
    if (m.fast) setTimeout(() => t.onMessage(m.from, m.d), lag * (0.8 + Math.random() * 0.5));
    else { last = Math.max(last + 0.1, performance.now() + lag); setTimeout(() => t.onMessage(m.from, m.d), last - performance.now()); }
  };
  t.send = (d, to) => post({ k: 'msg', d: JSON.parse(JSON.stringify(d)), to });
  t.fast = (d, to) => { if (Math.random() >= loss) post({ k: 'msg', d, to, fast: 1 }); };
  t.close = () => { post({ k: 'bye' }); bus.close(); };
  t.start = () => post({ k: 'hey' });
  return Promise.resolve(t);
}
