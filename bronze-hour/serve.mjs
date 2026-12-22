// Serves the game to phones on the same Wi-Fi, and introduces two of them to each other for online play.
//   node bronze-hour/serve.mjs [port]
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const TYPES = {
  html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8',
  css: 'text/css; charset=utf-8', json: 'application/json', webmanifest: 'application/manifest+json', md: 'text/plain; charset=utf-8',
  svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', ico: 'image/x-icon',
  woff2: 'font/woff2', wasm: 'application/wasm', glb: 'model/gltf-binary', mp3: 'audio/mpeg', ogg: 'audio/ogg', wav: 'audio/wav',
};
const MAX_BODY = 16384, MAX_QUEUE = 64, MAX_ROOMS = 500;

function reply(res, status, data) {
  res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
  res.end(JSON.stringify(data));
}

async function file(req, res, pathname) {
  const full = path.join(ROOT, pathname);
  const inside = full === ROOT + path.sep || full.startsWith(ROOT + path.sep);
  if (!inside || pathname.includes('\0') || /[\\/]\./.test(pathname)) return reply(res, 404, { error: 'not found' });
  try {
    const target = (await stat(full)).isDirectory() ? path.join(full, 'index.html') : full;
    const body = await readFile(target);
    res.writeHead(200, {
      'content-type': TYPES[path.extname(target).slice(1).toLowerCase()] ?? 'application/octet-stream',
      'content-length': body.length, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff',
    });
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch { reply(res, 404, { error: 'not found' }); }
}

async function readBody(req) {
  let text = '';
  for await (const chunk of req.setEncoding('utf8')) {
    text += chunk;
    if (text.length > MAX_BODY) return undefined;
  }
  try { return JSON.parse(text); } catch { return undefined; }
}

export function createServer({ pollMs = 25000, staleMs = 5000 } = {}) {
  const rooms = new Map();  // code -> [host, guest], each { id, queue, waiting, seen } or undefined

  // A player holds a seat while a poll is open, or for a few seconds after the last one.
  function seats(code) {
    const room = rooms.get(code) ?? [];
    for (const s of [0, 1]) if (room[s] && !room[s].waiting && Date.now() - room[s].seen > staleMs) room[s] = undefined;
    if (!room[0] && !room[1]) rooms.delete(code);
    return room;
  }
  const flush = (p) => { const { waiting } = p; p.waiting = null; p.seen = Date.now(); waiting?.(p.queue.splice(0)); };
  const push = (p, msg) => { if (p.queue.length < MAX_QUEUE) p.queue.push(msg); if (p.waiting) flush(p); };

  async function signal(req, res, code, verb, id) {
    const room = seats(code);
    if (verb === 'join' && req.method === 'POST') {
      const seat = [0, 1].find((s) => !room[s]);
      if (seat === undefined) return reply(res, 409, { error: 'room is full' });
      if (!rooms.has(code) && rooms.size >= MAX_ROOMS) return reply(res, 503, { error: 'too many rooms' });
      const p = { id: randomBytes(9).toString('base64url'), queue: [], waiting: null, seen: Date.now() };
      room[seat] = p;
      rooms.set(code, room);
      if (room[1 - seat]) push(room[1 - seat], { join: p.id });
      return reply(res, 200, { id: p.id, seat, others: !!room[1 - seat] });
    }
    const seat = room.findIndex((p) => p && p.id === id);
    if (seat < 0) return reply(res, 404, { error: 'not in this room' });
    const me = room[seat];
    if (verb === 'poll' && req.method === 'GET') {
      if (me.waiting) flush(me);
      const timer = setTimeout(() => flush(me), pollMs);
      const answer = me.waiting = (msgs) => { clearTimeout(timer); reply(res, 200, msgs); };
      res.on('close', () => { if (me.waiting === answer) { clearTimeout(timer); me.waiting = null; me.seen = Date.now(); } });
      if (me.queue.length) flush(me);
      return;
    }
    if (verb === 'send' && req.method === 'POST') {
      const msg = await readBody(req);
      if (msg === undefined) return reply(res, 400, { error: 'bad message' });
      const other = seats(code)[1 - seat];
      if (other) push(other, { from: id, msg });
      return reply(res, 200, { delivered: !!other });
    }
    if (verb === 'leave' && req.method === 'POST') {
      flush(me);
      room[seat] = undefined;
      seats(code);
      return reply(res, 200, {});
    }
    reply(res, 405, { error: 'not allowed' });
  }

  const server = http.createServer((req, res) => {
    let url, pathname;
    try { url = new URL(req.url, 'http://x'); pathname = decodeURIComponent(url.pathname); } catch { return reply(res, 400, { error: 'bad url' }); }
    if (pathname === '/signal/ping') return reply(res, 200, { relay: 'bronze-hour' });
    const m = /^\/signal\/([A-Z]{4})\/(\w+)$/.exec(pathname);
    if (m) return signal(req, res, m[1], m[2], url.searchParams.get('id')).catch(() => res.destroy());
    if (req.method !== 'GET' && req.method !== 'HEAD') return reply(res, 405, { error: 'not allowed' });
    file(req, res, pathname);
  });
  const sweep = setInterval(() => { for (const code of [...rooms.keys()]) seats(code); }, 30000).unref();
  server.on('close', () => clearInterval(sweep));
  return server;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.argv[2] ?? 8321);
  createServer()
    .on('error', (e) => { console.error(e.code === 'EADDRINUSE' ? `Port ${port} is busy. Try: node bronze-hour/serve.mjs ${port + 1}` : e.message); process.exit(1); })
    .listen(port, () => {
      const lan = Object.values(networkInterfaces()).flat().filter((n) => n.family === 'IPv4' && !n.internal);
      console.log(`Bronze Hour\n  on this computer   http://localhost:${port}/`);
      for (const n of lan) console.log(`  on the same Wi-Fi  http://${n.address}:${port}/`);
    });
}
