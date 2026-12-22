// Every picture in the game, drawn with Canvas 2D paths. Nothing here changes the fight.
// World units, y down, a fighter's origin is between its feet and it is drawn facing right, then mirrored.
import { FIGHTERS, SHOTS, STAGES, PICKUPS } from './data.js';

const TAU = Math.PI * 2, PI = Math.PI;
const INK = '#1d1230', LINE = 2.3, RIM = 2.1;      // ink outline and player-colour rim, in units outside the shape
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const mix = (a, b, k) => a + (b - a) * k;
const smooth = k => k * k * (3 - 2 * k);
const outBack = k => { const q = k - 1; return 1 + 2.7 * q * q * q + 1.7 * q * q; };
const hash = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
function seeded(a) {
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Element colours per fighter: deep edge, main, light, hot core.
const EL = {
  wick:   { d: '#d63a1c', a: '#ff7a2e', b: '#ffc648', c: '#fff6cf' },
  dumple: { d: '#c98c62', a: '#f7d9b4', b: '#fff1dc', c: '#ffffff' },
  skiv:   { d: '#1f9a63', a: '#5fe39a', b: '#c9ffe0', c: '#ffffff' },
  tapi:   { d: '#9a4fe0', a: '#dba6ff', b: '#fae6ff', c: '#ffffff' },
};

// ---------------------------------------------------------------- path helpers
function rr(c, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
function box(c, x, y, w, h, r, fill) { c.beginPath(); rr(c, x, y, w, h, r); c.fillStyle = fill; c.fill(); }
function oval(c, x, y, rx, ry, fill, rot = 0) { if (rx <= 0 || ry <= 0) return; c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, TAU); c.fillStyle = fill; c.fill(); }
function line(c, x1, y1, x2, y2, w, col) { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.lineWidth = w; c.strokeStyle = col; c.stroke(); }

// ---------------------------------------------------------------- caches
const store = new Map();
function sprite(key, w, h, paint) {
  let c = store.get(key);
  if (!c) {
    c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
    paint(c.getContext('2d'), c.width, c.height); store.set(key, c);
  }
  return c;
}
const glowSprite = col => sprite('glow' + col, 64, 64, (c, w) => {
  const g = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
  g.addColorStop(0, col); g.addColorStop(0.35, col + '88'); g.addColorStop(1, col + '00');
  c.fillStyle = g; c.fillRect(0, 0, w, w);
});
const puffSprite = col => sprite('puff' + col, 64, 64, (c, w) => {
  const g = c.createRadialGradient(w / 2, w / 2, w * 0.1, w / 2, w / 2, w / 2);
  g.addColorStop(0, col + 'ee'); g.addColorStop(0.6, col + '99'); g.addColorStop(1, col + '00');
  c.fillStyle = g; c.fillRect(0, 0, w, w);
});
function glow(c, x, y, r, col, a) {
  if (a <= 0.01) return;
  const old = c.globalAlpha; c.globalAlpha = old * Math.min(1, a);
  c.drawImage(glowSprite(col), x - r, y - r, r * 2, r * 2); c.globalAlpha = old;
}
function puff(c, x, y, r, col, a) {
  if (a <= 0.01) return;
  const old = c.globalAlpha; c.globalAlpha = old * Math.min(1, a);
  c.drawImage(puffSprite(col), x - r, y - r, r * 2, r * 2); c.globalAlpha = old;
}

// ---------------------------------------------------------------- inked shapes
// A fighter is drawn twice: once as a player-colour rim, once for real. FLAT paints a one-colour ghost (hit flash, dodge).
let HALO = null, FLAT = null, EDGE = INK;
const plain = () => !HALO && !FLAT;
function ink(c, fill, w = LINE) {
  if (HALO) { c.strokeStyle = HALO; c.lineWidth = (w + RIM) * 2; c.stroke(); return; }
  c.strokeStyle = EDGE; c.lineWidth = w * 2; c.stroke();
  c.fillStyle = FLAT || fill; c.fill();
}
function limb(c, x1, y1, x2, y2, bend, w, col) {
  const dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy) || 1;
  c.beginPath(); c.moveTo(x1, y1);
  c.quadraticCurveTo((x1 + x2) / 2 - dy / l * bend, (y1 + y2) / 2 + dx / l * bend, x2, y2);
  if (HALO) { c.strokeStyle = HALO; c.lineWidth = w + (LINE + RIM) * 2; c.stroke(); return; }
  c.strokeStyle = EDGE; c.lineWidth = w + LINE * 2; c.stroke();
  c.strokeStyle = FLAT || col; c.lineWidth = w; c.stroke();
}
function ball(c, x, y, r, fill, light) {
  c.beginPath(); c.arc(x, y, r, 0, TAU); ink(c, fill);
  if (light && plain()) { c.beginPath(); c.arc(x, y, r * 0.66, -1.5, 0.1); c.lineWidth = r * 0.26; c.strokeStyle = light; c.stroke(); }
}
function foot(c, x, y, rx, ry, col, rot = 0) { c.beginPath(); c.ellipse(x + rx * 0.25, y - ry, rx, ry, rot, 0, TAU); ink(c, col); }
function flame(c, x, y, w, h, lean) {
  c.beginPath(); c.moveTo(x - w / 2, y);
  c.bezierCurveTo(x - w * 0.75, y - h * 0.42, x + lean * 0.3 - w * 0.1, y - h * 0.55, x + lean, y - h);
  c.bezierCurveTo(x + lean * 0.5 + w * 0.3, y - h * 0.6, x + w * 0.8, y - h * 0.4, x + w / 2, y);
  c.quadraticCurveTo(x, y + w * 0.42, x - w / 2, y); c.closePath();
}

// ---------------------------------------------------------------- faces
// Eyes come in pairs at (x -/+ gap); the far one is a touch smaller, which sells the three-quarter view.
function eyes(c, x, y, gap, rx, ry, q, kind) {
  const e = q.eye;
  c.lineCap = 'round'; c.lineJoin = 'round';
  for (let s = -1; s <= 1; s += 2) {
    const ex = x + s * gap, k = s < 0 ? 0.88 : 1, w = rx * k, h = ry * k;
    if (e === 'blink' || e === 'happy') {
      c.beginPath(); c.lineWidth = 2.5; c.strokeStyle = INK;
      if (e === 'blink') { c.moveTo(ex - w, y + 1); c.quadraticCurveTo(ex, y + h * 0.5, ex + w, y + 1); }
      else { c.moveTo(ex - w, y + h * 0.3); c.quadraticCurveTo(ex, y - h * 1.1, ex + w, y + h * 0.3); }
      c.stroke(); continue;
    }
    if (e === 'hurt') {
      c.beginPath(); c.lineWidth = 2.7; c.strokeStyle = INK;
      c.moveTo(ex + s * w, y - h * 0.62); c.lineTo(ex - s * w * 0.75, y); c.lineTo(ex + s * w, y + h * 0.62); c.stroke(); continue;
    }
    // A slanted chord across the top of the eye is the eyelid: inward for angry, outward for sad.
    let a0 = 0, a1 = TAU;
    if (e === 'angry') { if (s < 0) { a0 = -0.12; a1 = PI + 0.75; } else { a0 = -0.75; a1 = PI + 0.12; } }
    else if (e === 'sad') { if (s < 0) { a0 = -0.8; a1 = PI + 0.05; } else { a0 = -0.05; a1 = PI + 0.8; } }
    else if (e === 'cool') { a0 = -0.28; a1 = PI + 0.28; }
    const px = ex + q.lx * w * 0.36 + w * 0.12, py = y + q.ly * h * 0.3 + (e === 'open' ? 0 : h * 0.16);
    c.beginPath(); c.ellipse(ex, y, w, h, 0, a0, a1); c.closePath();
    if (kind === 'dark') {
      c.fillStyle = INK; c.fill();
      oval(c, ex + w * 0.26 + q.lx, y - h * 0.22 + (e === 'open' ? -h * 0.12 : h * 0.2), w * 0.36, h * 0.32, '#fff');
      oval(c, ex - w * 0.34 + q.lx, y + h * 0.42, w * 0.2, h * 0.16, '#d9b8ff');
    } else {
      c.strokeStyle = INK; c.lineWidth = 2.4; c.stroke(); c.fillStyle = '#fffdf6'; c.fill();
      oval(c, px, py, w * 0.56, h * 0.58, INK);
      oval(c, px + w * 0.2, py - h * 0.22, w * 0.2, h * 0.19, '#fff');
    }
    if (a1 !== TAU) {            // the lid itself, heavy enough to read as a brow
      c.beginPath(); c.moveTo(ex + Math.cos(a0) * w * 1.12, y + Math.sin(a0) * h); c.lineTo(ex + Math.cos(a1) * w * 1.12, y + Math.sin(a1) * h);
      c.lineWidth = kind === 'heavy' ? 4.2 : 3; c.strokeStyle = INK; c.stroke();
    }
  }
}
function mouth(c, x, y, w, m) {
  c.strokeStyle = INK; c.lineWidth = 2.1; c.beginPath();
  if (m === 'smile') { c.moveTo(x - w * 0.5, y - 0.6); c.quadraticCurveTo(x, y + w * 0.6, x + w * 0.5, y - 0.6); c.stroke(); }
  else if (m === 'smirk') { c.moveTo(x - w * 0.5, y + 0.8); c.quadraticCurveTo(x + w * 0.2, y + w * 0.45, x + w * 0.62, y - w * 0.28); c.stroke(); }
  else if (m === 'flat') { c.moveTo(x - w * 0.45, y); c.lineTo(x + w * 0.45, y); c.stroke(); }
  else if (m === 'frown') { c.moveTo(x - w * 0.45, y + w * 0.35); c.quadraticCurveTo(x, y - w * 0.35, x + w * 0.45, y + w * 0.35); c.stroke(); }
  else if (m === 'grit') { rr(c, x - w * 0.6, y - w * 0.3, w * 1.2, w * 0.62, 2); c.stroke(); c.fillStyle = '#fff'; c.fill(); line(c, x - w * 0.5, y, x + w * 0.5, y, 1.1, INK); line(c, x, y - w * 0.25, x, y + w * 0.25, 1.1, INK); }
  else if (m === 'ow') { c.ellipse(x, y + 0.6, w * 0.4, w * 0.5, 0, 0, TAU); c.fillStyle = '#6d1532'; c.fill(); c.stroke(); }
  else {                         // 'shout' and 'grin': an open D
    const h = m === 'shout' ? w * 0.95 : w * 0.72;
    c.moveTo(x - w * 0.62, y - w * 0.22); c.quadraticCurveTo(x, y - w * 0.08, x + w * 0.62, y - w * 0.22);
    c.bezierCurveTo(x + w * 0.62, y + h, x - w * 0.62, y + h, x - w * 0.62, y - w * 0.22); c.closePath();
    c.stroke(); c.fillStyle = '#6d1532'; c.fill(); oval(c, x + w * 0.04, y + h * 0.46, w * 0.3, h * 0.2, '#ff7d86');
  }
}

// ---------------------------------------------------------------- pose plumbing
// Hands and feet live in fighter space, so a punch lands where the hitbox is no matter what the body does.
const KEYS = ['bx', 'by', 'rot', 'sx', 'sy', 'hfx', 'hfy', 'hbx', 'hby', 'ffx', 'ffy', 'fbx', 'fby', 'lx', 'ly', 'na', 'nl', 'fist', 'fistB', 'tx', 'ty'];
const blank = () => { const q = { tum: 0, eye: 'open', mouth: 'smile', bare: false }; for (const k of KEYS) q[k] = 0; q.sx = q.sy = q.fist = q.fistB = 1; return q; };
const PV = 12;
let PX = 0, PY = 0;
function onBody(q, x, y) {
  const a = x * q.sx, b = (y + PV) * q.sy, c = Math.cos(q.rot), s = Math.sin(q.rot);
  PX = q.bx + a * c - b * s; PY = q.by - PV + a * s + b * c;
}
function enterBody(c, q) { c.translate(q.bx, q.by - PV); c.rotate(q.rot); c.scale(q.sx, q.sy); c.translate(0, PV); }
// Elbows bow outward, away from the face.
// A hand wound back or thrown overhead goes behind the body so the face always stays readable.
const tucked = q => q.hfx < 0 || (q.hfy < -50 && q.hfx < 17);
const reach = (q, x) => clamp((q.hfx - x) * 0.4 - 6, -9, -2);
function arm(c, q, sx, sy, hx, hy, bend, w, col) { onBody(q, sx, sy); limb(c, PX, PY, hx, hy, bend, w, col); }

// ---------------------------------------------------------------- the cast
const CAST = {
  wick: {
    rest: { hfx: 25, hfy: -20, hbx: -23, hby: -21, ffx: 7, ffy: -1, fbx: -6, fby: 0 },
    stride: 9, float: 1,
    front(c, q, L, H) { arm(c, q, 17, -24, q.hfx, q.hfy, reach(q, 17), 4.4, L); ball(c, q.hfx, q.hfy, 5.4 * q.fist, L, H); },
    draw(c, q, t) {
      const L = '#6a3d9a', H = '#8a55c4';
      if (!q.bare) {
        if (tucked(q)) this.front(c, q, L, H);
        arm(c, q, -16, -26, q.hbx, q.hby, 4, 4.4, L); ball(c, q.hbx, q.hby, 5 * q.fistB, L);
        arm(c, q, -5, -13, q.fbx, q.fby - 3, 2, 4.4, L); foot(c, q.fbx, q.fby, 5.6, 3.5, L);
        arm(c, q, 6, -13, q.ffx, q.ffy - 3, 2, 4.4, L); foot(c, q.ffx, q.ffy, 5.8, 3.6, L);
      }
      c.save(); enterBody(c, q);
      const sway = q.tx * 9 + Math.sin(t * 9) * 1.6, up = 15 + Math.sin(t * 13) * 1.6 - q.ty * 4;
      flame(c, 0, -53, 13, up, sway); ink(c, '#ff7a2e');
      if (plain()) { flame(c, 0.5, -53, 7, up * 0.62, sway * 0.6); c.fillStyle = '#ffe27a'; c.fill(); }
      c.beginPath(); c.moveTo(-11, -50); c.bezierCurveTo(-24, -45, -24, -19, -11, -13); c.lineTo(11, -13); c.bezierCurveTo(24, -19, 24, -45, 11, -50); c.closePath();
      ink(c, '#ff8a3c');
      if (plain()) {
        c.beginPath(); c.moveTo(-11, -50); c.bezierCurveTo(-24, -45, -24, -19, -11, -13); c.lineTo(9, -13); c.bezierCurveTo(-13, -17, -15, -45, -4, -50); c.closePath(); c.fillStyle = '#e4562b'; c.fill();
        oval(c, 4, -30, 14.5, 15.5, '#ffb046');
        const f = 1 + Math.sin(t * 11) * 0.04;
        flame(c, 4, -18, 20 * f, 29 / f, Math.sin(t * 7) * 2 + q.tx * 4); c.fillStyle = '#ffe07a'; c.fill();
        c.lineWidth = 1.7; c.strokeStyle = '#c4431f';
        for (let i = 0; i < 3; i++) {
          const y = -41 + i * 9.5, w = i === 1 ? 19.4 : 17.6;
          c.beginPath(); c.moveTo(-w, y); c.quadraticCurveTo(-w + 5, y + 2.6, -w + 10, y + 3); c.moveTo(w - 4.5, y + 2.2); c.lineTo(w, y); c.stroke();
        }
        c.beginPath(); c.moveTo(13.5, -46); c.bezierCurveTo(20, -40, 20, -28, 16.5, -21); c.lineWidth = 2; c.strokeStyle = '#ffe9a6'; c.stroke();
      }
      c.beginPath(); rr(c, -13.5, -54, 27, 6, 2.6); ink(c, '#7c2a5c');
      c.beginPath(); rr(c, -12.5, -15, 25, 5.4, 2.4); ink(c, '#7c2a5c');
      if (plain()) { line(c, -10, -52.4, 10, -52.4, 1.8, '#ffcf6b'); line(c, -9, -13.6, 9, -13.6, 1.6, '#c25a80'); }
      if (!HALO) { eyes(c, 5, -33, 6.6, 5.1, 7, q, 'lamp'); mouth(c, 6, -21.6, 7.5, q.mouth); }
      c.restore();
      if (!q.bare && !tucked(q)) this.front(c, q, L, H);
    },
  },
  dumple: {
    rest: { hfx: 33, hfy: -19, hbx: -31, hby: -21, ffx: 12, ffy: 0, fbx: -12, fby: 0 },
    stride: 10, float: 0,
    front(c, q, D) { arm(c, q, 24, -26, q.hfx, q.hfy, reach(q, 24), 8.5, D); this.fistAt(c, q.hfx, q.hfy, 9.6 * q.fist); },
    fistAt(c, x, y, r) {
      ball(c, x, y, r, '#fbe6cb', '#fffaf0');
      if (plain()) { c.beginPath(); c.arc(x, y, r * 0.98, 0.7, 2.7); c.quadraticCurveTo(x, y + r * 0.35, x + r * 0.75, y + r * 0.62); c.fillStyle = '#e3b48c'; c.fill();
        line(c, x + r * 0.1, y - r * 0.12, x + r * 0.42, y - r * 0.22, 1.6, '#b8805a'); line(c, x + r * 0.1, y + r * 0.2, x + r * 0.45, y + r * 0.14, 1.6, '#b8805a'); }
    },
    draw(c, q, t) {
      const D = '#f1d0a8';
      if (!q.bare) {
        if (tucked(q)) this.front(c, q, D);
        arm(c, q, -23, -28, q.hbx, q.hby, 4, 8.5, '#dfb088'); this.fistAt(c, q.hbx, q.hby, 9 * q.fistB);
        arm(c, q, -11, -13, q.fbx, q.fby - 4, 0, 9, '#dfb088'); foot(c, q.fbx, q.fby, 8.6, 4.8, '#a8323f');
        arm(c, q, 11, -13, q.ffx, q.ffy - 4, 0, 9, D); foot(c, q.ffx, q.ffy, 9, 5, '#d8454a');
      }
      c.save(); enterBody(c, q);
      const w = Math.sin(t * 4) * 0.5;
      c.beginPath(); c.ellipse(1 + q.tx * 3, -58.5, 6.4, 4.4, 0.15, 0, TAU); ink(c, '#fbe6cb');
      c.beginPath(); c.moveTo(-25, -19); c.bezierCurveTo(-32 - w, -42, -17, -57, 0, -58); c.bezierCurveTo(17, -57, 32 + w, -42, 25, -19); c.quadraticCurveTo(0, -11, -25, -19); c.closePath();
      ink(c, '#fdecd4');
      if (plain()) {
        c.beginPath(); c.moveTo(-25, -19); c.bezierCurveTo(-32 - w, -42, -17, -57, -3, -58); c.bezierCurveTo(-17, -48, -21, -36, -12, -24); c.quadraticCurveTo(8, -20, 26, -24); c.lineTo(25, -17); c.quadraticCurveTo(0, -11, -25, -19); c.fillStyle = '#e9bd94'; c.fill();
        c.beginPath(); c.strokeStyle = '#c78f66'; c.lineWidth = 1.9;     // the pleats, gathered into the knot
        c.moveTo(-4, -56); c.quadraticCurveTo(-13, -53, -18, -45); c.moveTo(-1, -55); c.quadraticCurveTo(-5, -50, -7, -46); c.moveTo(3, -55); c.quadraticCurveTo(7, -51, 8, -47); c.moveTo(6, -56); c.quadraticCurveTo(14, -53, 18, -47); c.stroke();
        c.beginPath(); c.moveTo(18, -48); c.quadraticCurveTo(26, -39, 25.4, -29); c.strokeStyle = '#ffffff'; c.lineWidth = 2.4; c.stroke();
      }
      c.beginPath(); rr(c, -28, -23, 56, 14, 4); ink(c, '#d99c52');
      if (plain()) {
        box(c, -28, -14, 56, 5, 3, '#a9672f'); box(c, -28, -23, 56, 4.6, 3, '#f3c67c');
        c.beginPath(); c.strokeStyle = '#8f5426'; c.lineWidth = 1.7;
        for (let x = -21; x <= 21; x += 7) { c.moveTo(x - 1.6, -18.4); c.lineTo(x + 1.6, -9.6); } c.stroke();
        box(c, 9, -24, 7, 16, 2, '#d8454a'); box(c, 10.4, -23, 2, 14, 1, '#ff8f7d');
      }
      if (!HALO) {
        if (!FLAT) { oval(c, -9, -30, 4.2, 2.8, '#f7947f'); oval(c, 19.5, -30, 3.8, 2.8, '#f7947f'); }
        eyes(c, 6, -37, 8, 4.7, 5.8, q, 'heavy'); mouth(c, 6.4, -28.4, 8, q.mouth);
      }
      c.restore();
      if (!q.bare && !tucked(q)) this.front(c, q, D);
    },
  },
  skiv: {
    rest: { hfx: 21, hfy: -29, hbx: -16, hby: -25, ffx: 9, ffy: 0, fbx: -9, fby: 0, na: -0.5, nl: 44 },
    stride: 17, float: 0,
    needle(c, q) {                                       // a long steel skewer with a ring for a pommel
      const x = q.hfx, y = q.hfy, a = q.na, l = q.nl, ca = Math.cos(a), sa = Math.sin(a), w = 1.5;
      c.beginPath(); c.arc(x - ca * 11, y - sa * 11, 3.2, 0, TAU); if (HALO) ink(c, '#fff'); else { c.lineWidth = 5.4; c.strokeStyle = INK; c.stroke(); c.lineWidth = 1.8; c.strokeStyle = FLAT || '#cfe0ff'; c.stroke(); }
      c.beginPath(); c.moveTo(x - ca * 7 - sa * w, y - sa * 7 + ca * w); c.lineTo(x + ca * l * 0.82 - sa * w, y + sa * l * 0.82 + ca * w); c.lineTo(x + ca * l, y + sa * l);
      c.lineTo(x + ca * l * 0.82 + sa * w, y + sa * l * 0.82 - ca * w); c.lineTo(x - ca * 7 + sa * w, y - sa * 7 - ca * w); c.closePath(); ink(c, '#eef6ff', 1.9);
      ball(c, x + ca * 10, y + sa * 10, 4.2, '#f0553f', '#ffc0ac');
    },
    scarf(c, q, t, dy, len, col) {
      const w = Math.sin(t * 10 + dy) * 3, tx = -len * (0.6 + Math.abs(q.tx) * 0.5) * (q.tx > 0.5 ? -1 : 1), ty = -q.ty * 15 + 10 * (1 - Math.abs(q.tx));
      onBody(q, -5, -41); const x = PX, y = PY;
      c.beginPath(); c.moveTo(x, y - 2.5); c.bezierCurveTo(x + tx * 0.35, y - 6 + ty * 0.2 + w, x + tx * 0.7, y + ty * 0.7 - w, x + tx, y + ty + dy + w);
      c.lineTo(x + tx * 0.9, y + ty + dy + 7 + w); c.bezierCurveTo(x + tx * 0.6, y + 5 + ty * 0.7 - w, x + tx * 0.35, y + 4 + ty * 0.3 + w, x, y + 3); c.closePath(); ink(c, col, 2);
    },
    front(c, q, W, G) { this.needle(c, q); arm(c, q, 6, -36, q.hfx, q.hfy, reach(q, 8), 3, W); ball(c, q.hfx, q.hfy, 4.3 * q.fist, G, '#c9ffe0'); },
    draw(c, q, t) {
      const W = '#edc585', WD = '#c08f52', G = '#3ed481', GD = '#1c9160';
      if (!q.bare) {
        this.scarf(c, q, t, 6, 27, GD);
        if (tucked(q)) this.front(c, q, W, G);
        arm(c, q, -5, -36, q.hbx, q.hby, 6, 3, WD); ball(c, q.hbx, q.hby, 4 * q.fistB, GD);
        arm(c, q, -1, -20, q.fbx, q.fby - 3, 4, 3, WD); foot(c, q.fbx, q.fby, 5.6, 2.9, GD);
        arm(c, q, 2, -20, q.ffx, q.ffy - 3, -4, 3, W); foot(c, q.ffx, q.ffy, 6, 3.1, G);
        this.scarf(c, q, t, -4, 33, G);
      }
      c.save(); enterBody(c, q);
      c.beginPath(); c.moveTo(-1.7, -12); c.lineTo(-1.7, -68); c.lineTo(0.3, -77); c.lineTo(2.3, -68); c.lineTo(2.3, -12); c.lineTo(0.3, -8); c.closePath(); ink(c, W, 2);
      const j = Math.sin(t * 5) * 0.4;
      c.beginPath(); c.ellipse(0.4 - j, -22.4, 7.8, 5, 0.06, 0, TAU); ink(c, '#f0553f', 2);
      if (plain()) { oval(c, -2.4, -21.2, 4.6, 3.2, '#bb333a', 0.06); line(c, 3, -24.8, 5, -23.8, 1.7, '#ffb09a'); }
      c.beginPath(); rr(c, -9.6 + j, -35.4, 20, 7.6, 3); ink(c, '#86dc54', 2);
      if (plain()) { box(c, -9.6 + j, -31.4, 20, 3.6, 2, '#3f9140'); line(c, 1, -33.6, 7.4, -33.6, 1.5, '#dcf9a0'); }
      c.save(); c.translate(0, -54); c.rotate(q.tx * -0.05 - 0.05);
      c.beginPath(); rr(c, -13.4, -10.5, 27.6, 21, 7); ink(c, '#f9bd62');
      if (plain()) {
        c.beginPath(); c.moveTo(-5, -10.5); c.lineTo(-7, -10.5); c.quadraticCurveTo(-13.4, -10.5, -13.4, -4); c.lineTo(-13.4, 3.6); c.quadraticCurveTo(-13.4, 10.5, -7, 10.5); c.lineTo(5, 10.5); c.quadraticCurveTo(-9, 5, -5, -10.5); c.fillStyle = '#dd8238'; c.fill();
        c.beginPath(); c.lineWidth = 2.7; c.strokeStyle = '#7d3b22'; c.moveTo(-11.4, -2); c.lineTo(-5, -9); c.moveTo(-11, 4); c.lineTo(-8.4, 1.2); c.moveTo(9.6, 9); c.lineTo(12.6, 5.4); c.stroke();
        c.beginPath(); c.moveTo(7.4, -8.6); c.quadraticCurveTo(12.4, -8.4, 12.4, -2.4); c.lineWidth = 1.9; c.strokeStyle = '#fff0bf'; c.stroke();
      }
      if (!HALO) { eyes(c, 3.4, -1.2, 6, 4.6, 5.2, q, 'sharp'); mouth(c, 5, 6.2, 5.6, q.mouth); }
      c.restore();
      c.beginPath(); rr(c, -8.6, -43.6, 18.4, 6.2, 3); ink(c, G, 2); if (plain()) line(c, -5.6, -39, 6, -38.8, 1.5, GD);
      c.restore();
      if (!q.bare && !tucked(q)) this.front(c, q, W, G);
    },
  },
  tapi: {
    rest: { hfx: 25, hfy: -20, hbx: -23, hby: -21, ffx: 8, ffy: 0, fbx: -7, fby: 0, na: -1, nl: 0 },
    stride: 11, float: 0,
    front(c, q, L) {
      if (q.nl >= 6) this.straw(c, q.hfx - Math.cos(q.na) * 9, q.hfy - Math.sin(q.na) * 9, q.na, q.nl + 9);
      arm(c, q, 15, -24, q.hfx, q.hfy, reach(q, 15), 5, L); ball(c, q.hfx, q.hfy, 5.7 * q.fist, L, '#e6ccff');
    },
    straw(c, x, y, a, l) {
      c.save(); c.translate(x, y); c.rotate(a);
      c.beginPath(); rr(c, 0, -4, l, 8, 2.6); ink(c, '#fff4fb');
      if (plain()) { c.fillStyle = '#ff5fa2'; for (let i = 4; i < l - 4; i += 11) { c.beginPath(); c.moveTo(i, -4); c.lineTo(i + 5, -4); c.lineTo(i + 8, 4); c.lineTo(i + 3, 4); c.fill(); } line(c, 2, 2.9, l - 3, 2.9, 1.7, '#d64b92'); }
      c.restore();
    },
    draw(c, q, t) {
      const L = '#a978ea', LD = '#7d4cc4';
      if (!q.bare) {
        if (tucked(q)) this.front(c, q, L);
        arm(c, q, -15, -26, q.hbx, q.hby, 4, 5, LD); ball(c, q.hbx, q.hby, 5.4 * q.fistB, LD);
        arm(c, q, -6, -9, q.fbx, q.fby - 3, 1, 5, LD); foot(c, q.fbx, q.fby, 6.4, 3.9, '#c93d80');
        arm(c, q, 6, -9, q.ffx, q.ffy - 3, 1, 5, L); foot(c, q.ffx, q.ffy, 6.8, 4, '#ff5fa2');
      }
      c.save(); enterBody(c, q);
      const slosh = clamp(q.tx * 6 - q.rot * 12, -7, 7) + Math.sin(t * 5) * 1.2, lift = clamp(q.ty, -1, 1);
      if (q.nl < 6) this.straw(c, 4, -46, -1.28 + q.tx * 0.08, 27);
      c.beginPath(); c.moveTo(-17, -50); c.bezierCurveTo(-15, -61, 15, -61, 17, -50); c.closePath(); ink(c, '#cdb4f5');
      if (plain()) { c.beginPath(); c.moveTo(-11, -52); c.quadraticCurveTo(-8, -56, -2, -56.4); c.lineWidth = 2.2; c.strokeStyle = '#ffffff'; c.stroke(); }
      c.beginPath(); c.moveTo(-18, -47); c.lineTo(18, -47); c.lineTo(13.6, -10); c.quadraticCurveTo(13, -5.6, 8.6, -5.6); c.lineTo(-8.6, -5.6); c.quadraticCurveTo(-13, -5.6, -13.6, -10); c.closePath();
      ink(c, '#f1e6ff');
      if (plain()) {
        const y = -40 + lift * 1.5;                       // tea, tilting with the swing of the body
        c.beginPath(); c.moveTo(-17, y - slosh * 0.5); c.quadraticCurveTo(-4, y - 2 + slosh * 0.3, 17, y + slosh * 0.5); c.lineTo(13, -10); c.quadraticCurveTo(12.6, -6.4, 8.6, -6.4); c.lineTo(-8.6, -6.4); c.quadraticCurveTo(-12.6, -6.4, -13, -10); c.closePath(); c.fillStyle = '#bd8bf7'; c.fill();
        c.beginPath(); c.moveTo(-17, y - slosh * 0.5); c.lineTo(-13, -10); c.quadraticCurveTo(-12.6, -6.4, -8.6, -6.4); c.lineTo(7, -6.4); c.quadraticCurveTo(-7, -10, -9, y - 1); c.closePath(); c.fillStyle = '#9259dc'; c.fill();
        for (let i = 0; i < 7; i++) {
          const jx = slosh * 0.35 * hash(i + 2), jy = Math.max(0, -lift) * 0 + Math.abs(Math.sin(t * 3.4 + i * 1.9)) * (1 + Math.abs(q.tx) * 3) + Math.max(0, lift) * (4 + 5 * hash(i)), px = i < 4 ? -8.6 + i * 5.8 : -5.8 + (i - 4) * 5.8;
          oval(c, clamp(px + jx, -10, 10.4), (i < 4 ? -10 : -14.6) - jy, 3.1, 3.1, '#3a1746');
        }
        c.beginPath(); c.moveTo(14.4, -42); c.lineTo(11.6, -16); c.lineWidth = 2.3; c.strokeStyle = '#ffffff'; c.stroke();
      }
      c.beginPath(); rr(c, -20.5, -51, 41, 6.4, 3); ink(c, '#fffaff');
      if (plain()) line(c, -16, -46.4, 16, -46.4, 1.7, '#c5a6ee');
      if (!HALO) {
        if (!FLAT) { oval(c, -6.4, -23.6, 3.2, 2, '#ff8fc0'); oval(c, 13, -23.6, 2.6, 2, '#ff8fc0'); }
        eyes(c, 4, -30, 7, 4.6, 6, q, 'dark'); mouth(c, 4, -22.6, 6.4, q.mouth);
      }
      c.restore();
      if (!q.bare && !tucked(q)) this.front(c, q, L);
    },
  },
};

function drawCast(c, ch, q, t, rim) {
  c.lineJoin = 'round'; c.lineCap = 'round';
  if (rim) { HALO = rim; CAST[ch].draw(c, q, t); HALO = null; }
  CAST[ch].draw(c, q, t);
}

// ---------------------------------------------------------------- poses
function set(q, o) { for (const k in o) q[k] = o[k]; return q; }
function restPose(q, ch) {
  for (const k of KEYS) q[k] = 0;
  q.sx = q.sy = q.fist = q.fistB = 1; q.tum = 0; q.eye = 'open'; q.mouth = 'smile'; q.lx = 0.5;
  return set(q, CAST[ch].rest);
}

function freePose(q, v, ch, t) {
  const C = CAST[ch], vx = v.vx * v.face, sp = Math.abs(vx);
  restPose(q, ch);
  if (!v.on && v.st !== 'spawn') {
    const u = clamp(v.vy / 8, -1, 1), up = Math.max(0, -u), dn = Math.max(0, u);
    q.sy = 1 + 0.1 * up + 0.05 * dn; q.sx = 1 - 0.07 * up - 0.03 * dn; q.rot = clamp(vx * 0.03, -0.2, 0.2);
    q.hfy = mix(C.rest.hfy, C.rest.hfy + 6, up) - dn * 22; q.hby = mix(C.rest.hby, C.rest.hby + 6, up) - dn * 20;
    q.hfx = C.rest.hfx + dn * 2; q.hbx = C.rest.hbx - dn * 2;
    q.ffx = 7 + dn * 4; q.ffy = -7 * up - 3; q.fbx = -7 - up * 3 - dn * 3; q.fby = up * 2 - dn * 7;
    q.ly = u * 0.8; q.eye = v.vy > 9 ? 'open' : 'open'; q.mouth = dn > 0.8 ? 'ow' : 'smile';
    if (ch === 'skiv') q.na = mix(-0.5, 0.35, up) - dn * 0.5;
    if (ch === 'wick') { q.fby += Math.sin(t * 9) * 2; q.ffy += Math.cos(t * 9) * 2; }
    return q;
  }
  if (sp > 0.7 && v.st !== 'spawn') {
    const r = clamp(sp / 5, 0.25, 1.25), ph = v.x * v.face * 0.085, s = Math.sin(ph), k = Math.cos(ph), st = C.stride * r;
    q.rot = clamp(vx * 0.035, -0.22, 0.24);
    q.by = -Math.abs(k) * 3.4 * r; q.sy = 1 + (Math.abs(k) - 0.5) * 0.07 * r; q.sx = 2 - q.sy;
    q.ffx = s * st + 2; q.ffy = -Math.max(0, k) * 9 * r; q.fbx = -s * st - 1; q.fby = -Math.max(0, -k) * 9 * r;
    q.hfx = C.rest.hfx - 3 - s * 8 * r; q.hfy = C.rest.hfy - 2 - Math.max(0, -s) * 6; q.hbx = C.rest.hbx + 3 + s * 8 * r; q.hby = C.rest.hby - 2 - Math.max(0, s) * 6;
    q.eye = 'open'; q.lx = 0.9; q.mouth = 'smile';
    if (ch === 'wick') { q.by = -4 - Math.abs(k) * 2; q.rot *= 1.4; q.ffx = -3 + s * 5; q.fbx = -11 - s * 5; q.ffy = -3 - k * 2; q.fby = -4 + k * 2; q.hfx = 12 - s * 3; q.hfy = -17; q.hbx = -24; q.hby = -26 + s * 3; }
    if (ch === 'dumple') { q.rot += s * 0.075; q.mouth = 'flat'; q.eye = 'cool'; }
    if (ch === 'skiv') { q.rot *= 1.3; q.hfx = 17 - s * 3; q.hfy = -25; q.na = 0.1 + s * 0.08; q.hbx = -20; q.hby = -28; q.eye = 'cool'; q.mouth = 'smirk'; }
    return q;
  }
  const w = Math.sin(t * (ch === 'dumple' ? 2.8 : 3.8) + (v.i || 0) * 1.3);
  q.sy = 1 + w * 0.022; q.sx = 1 - w * 0.022; q.hfy += w * 1.2; q.hby += w * 1.2;
  if (C.float) { q.by = -2.5 + w * 1.6; q.ffy = Math.min(0, w - 1); }
  if (ch === 'dumple') { q.eye = 'cool'; q.mouth = 'flat'; }
  if (ch === 'skiv') { q.eye = 'cool'; q.mouth = 'smirk'; q.na += w * 0.06; }
  const bl = (t * 0.31 + (v.i || 0) * 0.37 + ch.length * 0.11) % 1; if (bl > 0.955) q.eye = 'blink';
  return q;
}

// Wind-up pose for each attack family.
function windUp(q, ch, pose, T) {
  restPose(q, ch); q.eye = 'angry'; q.mouth = 'grit';
  const big = ch === 'dumple' ? 1.25 : 1;
  switch (pose) {
    case 'jab': set(q, { rot: -0.16, bx: -4, hfx: -12, hfy: -T[1], hbx: 16, hby: -30, ffx: 9, fbx: -10, sx: 0.96, sy: 1.02 }); break;
    case 'up': set(q, { rot: 0.1, sy: 0.84, sx: 1.12, hfx: 16, hfy: -9, hbx: -18, hby: -12, ffx: 10, fbx: -10, ly: -0.8 }); break;
    case 'low': set(q, { rot: -0.1, sy: 0.82, sx: 1.12, hfx: -14, hfy: -14, hbx: -22, hby: -20, ffx: -2, fbx: -12, ly: 0.7 }); break;
    case 'spin': set(q, { rot: -0.3, sy: 0.88, sx: 1.05, hfx: 14, hfy: -13, hbx: -12, hby: -16, ffx: 6, ffy: -8, fbx: -6, fby: -8 }); break;
    case 'stomp': set(q, { by: -6, sy: 0.9, sx: 1.06, hfx: 20, hfy: -50, hbx: -20, hby: -50, ffx: 8, ffy: -16, fbx: -8, fby: -16, ly: 0.9 }); break;
    case 'smash': set(q, { rot: -0.34, bx: -8, sy: 0.93, sx: 1.05, hfx: -26 * big, hfy: -38, hbx: 17, hby: -28, ffx: 13, fbx: -14, fist: 1.3 }); break;
    case 'smashUp': set(q, { by: 1, sy: 0.74, sx: 1.2, hfx: 20 * big, hfy: -5, hbx: -20 * big, hby: -5, ffx: 12, fbx: -12, ly: -0.9, fist: 1.2, fistB: 1.2 }); break;
    case 'smashLow': set(q, { by: -7, sy: 1.08, sx: 0.94, hfx: 13, hfy: -56, hbx: -13, hby: -56, ffx: 7, fbx: -7, ly: 0.9, fist: 1.2, fistB: 1.2 }); break;
    case 'cast': set(q, { rot: -0.2, bx: -3, hfx: 6, hfy: -30, hbx: -4, hby: -26, ffx: 10, fbx: -10, sy: 0.97 }); break;
    case 'dash': set(q, { rot: -0.24, bx: -9, sy: 0.84, sx: 1.12, hfx: -16, hfy: -24, hbx: -22, hby: -18, ffx: 10, fbx: -15 }); break;
    case 'rise': set(q, { sy: 0.74, sx: 1.18, hfx: 18, hfy: -8, hbx: -18, hby: -8, ffx: 10, fbx: -10, ly: -1 }); break;
    case 'burst': set(q, { sy: 0.8, sx: 0.9, hfx: 12, hfy: -26, hbx: -10, hby: -26, ffx: 9, fbx: -9, eye: 'blink' }); break;
    case 'roll': set(q, { rot: -0.3, bx: -6, sy: 0.82, sx: 1.1, hfx: 6, hfy: -44, hbx: -14, hby: -40, ffx: 9, fbx: -11 }); break;
    case 'slide': set(q, { rot: -0.2, bx: -7, sy: 0.88, sx: 1.08, hfx: -12, hfy: -30, hbx: -22, hby: -24, ffx: 8, fbx: -10 }); break;
  }
  if (ch === 'skiv') {
    const a = { jab: [-0.05, 34], up: [0.5, 34], low: [0.15, 34], smash: [-0.25, 38], smashUp: [0.55, 36], smashLow: [-1.4, 34], stomp: [1.2, 30], cast: [-0.9, 30], dash: [0, 36], rise: [0.6, 32], spin: [0.2, 30] }[pose];
    if (a) { q.na = a[0]; q.nl = a[1]; }
  }
  if (ch === 'tapi') {
    if (pose === 'smash') { q.na = -2.35; q.nl = 34; } else if (pose === 'smashUp') { q.na = 0.5; q.nl = 32; }
  }
  return q;
}

// Full-extension pose. k runs 0..1 through the active frames.
function strikePose(q, ch, pose, m, k, t, v) {
  const hb = m.hb, T = hb[0] || [28, 36, 14], X = T[0], U = T[1], R = T[2], L = hb[hb.length - 1] || T;
  restPose(q, ch); q.eye = 'angry'; q.mouth = 'shout';
  const pop = 1 + 0.12 * (1 - k), heavy = ch === 'dumple';
  switch (pose) {
    case 'jab': set(q, { rot: 0.2, bx: 6, sx: 1.07, sy: 0.96, hfx: X + R * 0.25, hfy: -U, hbx: -19, hby: -31, ffx: 15, fbx: -13, fist: heavy ? 1.45 : 1.25 }); break;
    case 'up': set(q, { rot: -0.08, by: -3, sx: 0.92, sy: 1.12, hfx: X, hfy: -U - R * 0.2, hbx: -17, hby: -17, ffx: 6, fbx: -9, ly: -1, fist: heavy ? 1.5 : 1.25 }); break;
    case 'low': set(q, { rot: -0.24, bx: -3, sy: 0.84, sx: 1.12, hfx: -15, hfy: -33, hbx: hb.length > 1 && hb[1][0] < 0 ? hb[1][0] : -20, hby: -13, ffx: X + R * 0.2, ffy: -U + 5, fbx: -9, ly: 0.5 }); break;
    case 'spin': set(q, { hfx: Math.min(R, 40) - 5, hfy: -U, hbx: -Math.min(R, 40) + 5, hby: -U, ffx: 10, ffy: -5, fbx: -10, fby: -5, sx: 1.08, sy: 0.96, fist: 1.3, fistB: 1.3 }); q.tum = TAU * smooth(k); break;
    case 'stomp': set(q, { by: -5, sx: 0.93, sy: 1.1, hfx: 19, hfy: -58, hbx: -19, hby: -58, ffx: X + 5, ffy: -U + R * 0.5, fbx: X - 6, fby: -U + R * 0.35, ly: 1 }); break;
    case 'smash': set(q, { rot: 0.32, bx: 10, sx: 1.12, sy: 0.94, hfx: X + R * 0.2, hfy: -U, hbx: -22, hby: -34, ffx: 20, fbx: -17, fist: (heavy ? 2.1 : 1.7) * pop }); break;
    case 'smashUp': set(q, { by: -6, sx: 0.88, sy: 1.2, hfx: X + (heavy ? 13 : 7), hfy: -U - R * 0.15, hbx: X - (heavy ? 13 : 7), hby: -U - R * 0.05, ffx: 7, fbx: -7, ly: -1, fist: (heavy ? 1.8 : 1.45) * pop, fistB: (heavy ? 1.7 : 1.35) * pop }); break;
    case 'smashLow': set(q, { by: 2, sx: 1.24, sy: 0.72, hfx: X, hfy: -U, hbx: -X, hby: -U, ffx: 14, fbx: -14, ly: 0.8, fist: (heavy ? 1.9 : 1.5) * pop, fistB: (heavy ? 1.8 : 1.4) * pop }); break;
    case 'cast': set(q, { rot: 0.12, bx: 4, hfx: 26, hfy: -36, hbx: 14, hby: -30, ffx: 13, fbx: -12, sx: 1.05, sy: 0.97, fist: 1.2 }); break;
    case 'dash': set(q, { rot: 0.6, bx: 2, by: -8, sx: 1.02, sy: 1.12, hfx: X + 12, hfy: -U, hbx: -17, hby: -34, ffx: -16, ffy: -10, fbx: -26, fby: -15 }); break;
    case 'rise': set(q, { by: -2, sx: 0.88, sy: 1.18, hfx: 9, hfy: -70, hbx: -9, hby: -66, ffx: 4, ffy: 4, fbx: -5, fby: 7, ly: -1, fist: 1.25, fistB: 1.2 }); break;
    case 'burst': { const b = 1.3 + 0.08 * Math.sin(k * 9); set(q, { sx: b, sy: b * 0.96, hfx: 45, hfy: -46, hbx: -43, hby: -46, ffx: 17, fbx: -17, eye: 'angry', fist: 1.3, fistB: 1.3 }); break; }
    case 'roll': set(q, { sx: 1.06, sy: 0.92, hfx: 24, hfy: -44, hbx: -22, hby: -16, ffx: 15, ffy: -4, fbx: -13, fby: -6, eye: 'angry', mouth: 'grit' }); q.tum = (t - m.s) * 0.42; break;
    case 'slide': set(q, { rot: -0.85, bx: -4, by: 3, sx: 1.04, sy: 1.02, hfx: 0, hfy: -44, hbx: -28, hby: -8, ffx: X + 12, ffy: -8, fbx: X + 4, fby: -1, eye: 'happy', mouth: 'grin' }); break;
  }
  if (ch === 'dumple' && pose === 'stomp') set(q, { by: 2, sx: 1.16, sy: 0.9, hfx: 27, hfy: -56, hbx: -27, hby: -56, ffx: 14, ffy: 0, fbx: -14, fby: 0, mouth: 'shout' });
  if (ch === 'skiv') {
    const far = (h) => h[0] + h[2] * 0.95, top = h => h[1] + h[2] * 0.9;
    switch (pose) {
      case 'jab': case 'smash': case 'dash': q.hfx = X - 4; q.na = 0; q.nl = far(L) - q.hfx; if (pose === 'dash') { q.rot = 0.42; q.hfy = -U; } break;
      case 'low': set(q, { hfx: X - 6, hfy: -13, ffx: 14, ffy: 0, bx: 4, rot: 0.3, hbx: -20, hby: -30, na: 0.1 }); q.nl = far(L) - q.hfx; break;
      case 'up': case 'smashUp': q.hfx = X * 0.6 + 3; q.hfy = -U + 14; q.na = -PI / 2 - 0.05; q.nl = top(L) - U + 14; if (pose === 'smashUp') { q.hbx = -14; q.hby = -58; q.fistB = 1; } break;
      case 'stomp': set(q, { hfx: 5, hfy: 0, ffx: 11, ffy: -18, fbx: -9, fby: -14, hbx: -16, hby: -48 }); q.na = PI / 2; q.nl = 38; break;
      case 'smashLow': set(q, { hfx: 26, hfy: -10, hbx: -26, hby: -10, na: 0.03, nl: 40, fist: 1.2, fistB: 1.2 }); break;
      case 'spin': set(q, { hfx: 22, hfy: -34, na: 0, nl: 28, hbx: -20, hby: -34 }); break;
      case 'cast': q.na = -0.1; q.nl = 26; break;
      case 'rise': set(q, { hfx: 4, hfy: -58, na: -PI / 2, nl: 34, hbx: -6, hby: -50 }); break;
    }
  }
  if (ch === 'tapi') {
    if (pose === 'smash') { q.hfx = 36; q.na = 0.06; q.nl = X + R - 36; q.fist = 1.2; }
    else if (pose === 'smashUp') { q.hfx = 5; q.hfy = -72; q.hbx = -4; q.hby = -64; q.na = -PI / 2; q.nl = U + R - 72; q.fist = q.fistB = 1.15; }
    if (pose === 'rise') { q.ffy = -2; q.fby = 0; q.mouth = 'grin'; }
  }
  if (ch === 'wick' && pose === 'rise') q.tum = 0;
  return q;
}

const tmpA = blank(), tmpB = blank();
function blend(out, a, b, k) { for (const key of KEYS) out[key] = mix(a[key], b[key], k); out.tum = 0; const e = k < 0.5 ? a : b; out.eye = e.eye; out.mouth = e.mouth; return out; }

function attackPose(q, v, ch, m, t) {
  const f = v.t, hv = v.mv.startsWith('hv');
  if (f < m.s) {
    const snap = Math.min(3, m.s * 0.4), wind = m.s - snap;
    if (f < wind) {
      windUp(tmpB, ch, m.pose, m.hb[0] || [28, 36, 14]);
      if (hv) return blend(q, tmpB, tmpB, 1);
      freePose(tmpA, { ...v, st: 'free' }, ch, t); return blend(q, tmpA, tmpB, 1 - (1 - f / wind) ** 2.4);
    }
    windUp(tmpA, ch, m.pose, m.hb[0] || [28, 36, 14]); strikePose(tmpB, ch, m.pose, m, 0, f, v);
    return blend(q, tmpA, tmpB, ((f - wind) / snap) ** 2 * 0.8);
  }
  if (f < m.s + m.a) return strikePose(q, ch, m.pose, m, (f - m.s) / m.a, f, v);
  const u = clamp((f - m.s - m.a) / m.r, 0, 1);
  strikePose(tmpA, ch, m.pose, m, 1, f, v); freePose(tmpB, { ...v, st: 'free' }, ch, t); if (tmpB.eye === 'blink') tmpB.eye = 'open';
  blend(q, tmpA, tmpB, smooth(clamp((u - 0.12) / 0.8, 0, 1)));
  if (m.pose === 'roll') q.tum = 0;
  return q;
}

// Light memory per seat: lets poses ease into each other, gives landings a squash and the scarf some lag.
const memory = new Map();
function resolvePose(v, t) {
  const ch = v.ch, F = FIGHTERS[ch], key = v.i ?? 0;
  let m = memory.get(key); if (!m) memory.set(key, m = { q: blank(), g: blank(), time: -9, ch: '', on: 1, vy: 0, landT: -9, land: 0, face: 1, tx: 0, ty: 0 });
  const g = m.g, dt = t - m.time, fresh = m.ch !== ch || !(dt > 0 && dt < 0.12);
  let ease = 26;
  switch (v.st) {
    case 'atk': attackPose(g, v, ch, F.moves[v.mv], t); ease = v.t < F.moves[v.mv].s ? 60 : 999; break;
    case 'charge': {
      freePose(tmpA, { ...v, st: 'free' }, ch, t); windUp(tmpB, ch, F.moves[v.mv].pose, F.moves[v.mv].hb[0]);
      blend(g, tmpA, tmpB, smooth(clamp((v.t + 2) / 6, 0, 1)));
      const a = 0.35 + clamp(v.chg / 50, 0, 1) * 1.7; g.bx += Math.sin(t * 95) * a; g.hfx += Math.sin(t * 95 + 1) * a; g.hbx += Math.sin(t * 95 + 2) * a; g.sy -= clamp(v.chg / 50, 0, 1) * 0.05; break;
    }
    case 'dodge': {
      const k = clamp(v.t / 24, 0, 1), dir = Math.sign(v.vx * v.face), e = Math.sin(k * PI);
      freePose(g, { ...v, vx: 0, on: 1 }, ch, t); g.eye = 'open'; g.mouth = 'flat';
      if (Math.abs(v.vx) > 1.2) { g.rot = dir * 0.5 * e; g.sy = 1 - 0.22 * e; g.sx = 1 + 0.1 * e; g.hfx = -dir * 18; g.hbx = -dir * 24; g.hfy = -30; g.hby = -22; g.ffx = dir * 14; g.fbx = dir * 4 - 6; g.by = -2 * e; }
      else { g.sx = 1 - 0.3 * e; g.sy = 1 + 0.05 * e; g.bx = -8 * e; g.rot = -0.16 * e; g.hfx = 9; g.hbx = -14; }
      break;
    }
    case 'hurt': {
      const sp = Math.hypot(v.vx, v.vy); restPose(g, ch); g.eye = 'hurt'; g.mouth = 'ow';
      set(g, { rot: -0.34, bx: -3, sx: 0.95, sy: 1.04, hfx: 24, hfy: -42, hbx: 9, hby: -48, ffx: 19, ffy: -10, fbx: 7, fby: -4 });
      if (sp > 8.5) { g.tum = -v.t * clamp(sp * 0.022, 0.18, 0.42); g.hfx = 27; g.hfy = -46; g.hbx = -26; g.hby = -42; g.ffx = 16; g.fbx = -13; g.rot = -0.1; }
      if (v.stop > 0) { g.sx = 1.12; g.sy = 0.9; }
      ease = 70; break;
    }
    case 'lag': { freePose(g, { ...v, vx: 0, on: 1 }, ch, t); const k = 1 - clamp(v.t / Math.max(1, v.stun), 0, 1); g.sy = 1 - 0.24 * k; g.sx = 1 + 0.18 * k; g.hfy += 8 * k; g.hby += 8 * k; g.ffx += 6 * k; g.fbx -= 6 * k; g.eye = 'cool'; g.mouth = 'flat'; ease = 50; break; }
    case 'mantle': { const k = clamp(v.t / 12, 0, 1), e = 1 - k; freePose(g, { ...v, vx: 0, on: 1 }, ch, t); g.rot = 0.36 * e; g.sy = 1 + 0.1 * e; g.hfx = mix(g.hfx, 21, e); g.hfy = mix(g.hfy, -46, e); g.hbx = mix(g.hbx, 11, e); g.hby = mix(g.hby, -50, e); g.ffy = -7 * Math.sin(k * PI); g.fbx = -12 * e - 5; g.eye = 'open'; g.mouth = 'grit'; break; }
    default: freePose(g, v, ch, t);
  }
  const q = m.q;
  if (fresh) { for (const k of KEYS) q[k] = g[k]; m.tx = clamp(-v.vx * v.face / 7, -1, 1); m.ty = clamp(v.vy / 8, -1, 1); m.face = v.face; m.landT = -9; }
  else {
    const e = 1 - Math.exp(-dt * ease); for (const k of KEYS) q[k] = mix(q[k], g[k], e);
    const l = 1 - Math.exp(-dt * 9); m.tx = mix(m.tx, clamp(-v.vx * v.face / 7, -1, 1), l); m.ty = mix(m.ty, clamp(v.vy / 8, -1, 1), l);
    if (v.on && !m.on) { m.landT = t; m.land = clamp(m.vy / 12, 0.25, 1); }
    m.face = v.st === 'atk' ? v.face : clamp(m.face + Math.sign(v.face - m.face) * dt * 22, -1, 1);
  }
  q.tum = g.tum; q.eye = g.eye; q.mouth = g.mouth; q.tx = m.tx; q.ty = m.ty;
  const since = (t - m.landT) * 60;
  if (since < 12 && v.on && v.st !== 'atk') { const s = Math.cos(since * 0.42) * (1 - since / 12) * m.land; q.lsx = 1 + 0.2 * s; q.lsy = 1 - 0.22 * s; } else q.lsx = q.lsy = 1;
  m.time = t; m.ch = ch; m.on = v.on; if (!v.on) m.vy = v.vy;
  q.face = Math.abs(m.face) < 0.3 ? 0.3 * v.face : m.face;
  return q;
}

// ---------------------------------------------------------------- strike effects
// A swoosh is a tapered ribbon along an arc: thin at a0, fat at a1 where the hand is.
function swoosh(c, cx, cy, R, a0, a1, th, fill, ky = 1) {
  const N = 14; c.beginPath();
  for (let i = 0; i <= N * 2 + 1; i++) {
    const out = i <= N, u = out ? i / N : (N * 2 + 1 - i) / N, a = mix(a0, a1, u);
    const w = u < 0.86 ? (u / 0.86) ** 0.85 : Math.sqrt(Math.max(0, 1 - ((u - 0.86) / 0.14) ** 2)), r = R + (out ? 0.42 : -0.58) * th * w;
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r * ky; if (i) c.lineTo(x, y); else c.moveTo(x, y);
  }
  c.closePath(); c.fillStyle = fill; c.fill();
}
function sweep(c, E, cx, cy, R, a0, a1, th, k, ky = 1) {     // k: the tail catches up with the head
  const tail = mix(a0, a1, k * 0.75);
  swoosh(c, cx, cy, R, tail, a1, th, E.d, ky); swoosh(c, cx, cy, R, mix(tail, a1, 0.12), a1, th * 0.76, E.a, ky); swoosh(c, cx, cy, R + th * 0.06, mix(tail, a1, 0.35), a1, th * 0.4, E.c, ky);
}
function thrust(c, E, x0, x1, y, w, k) {
  const a = mix(x0, x1, k * 0.6);
  for (let i = 0; i < 3; i++) {
    const s = 1 - i * 0.32, xa = mix(a, x1, i * 0.18), e = x1 - i * 3;
    c.beginPath(); c.moveTo(xa, y); c.quadraticCurveTo(mix(xa, e, 0.65), y - w * s, e - w * 0.3 * s, y - w * 0.62 * s); c.quadraticCurveTo(e + w * 0.2, y, e - w * 0.3 * s, y + w * 0.62 * s); c.quadraticCurveTo(mix(xa, e, 0.65), y + w * s, xa, y);
    c.fillStyle = i === 0 ? E.d : i === 1 ? E.a : E.c; c.fill();
  }
}
function spiky(c, x, y, r, n, inner, seed, fill) {
  c.beginPath();
  for (let i = 0; i < n * 2; i++) { const a = i / (n * 2) * TAU + seed, q = i & 1 ? r * inner : r * (0.82 + 0.18 * hash(i + seed * 7)); c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
  c.closePath(); c.fillStyle = fill; c.fill();
}
// The element that fills a hitbox circle: fire, steam, steel or tea.
function element(c, ch, x, y, r, t, k) {
  const E = EL[ch], tick = Math.floor(t * 20);
  if (ch === 'wick') {
    for (let i = 0; i < 3; i++) {                        // seven tongues that all curl the same way
      const s = r * (1 - i * 0.27), n = 7, h = PI / n; c.beginPath();
      for (let j = 0; j < n; j++) {
        const a = j * h * 2 + tick * 0.5 + i * 0.3, o = s * (0.84 + 0.24 * hash(j + tick * 3 + i)), b = a + h * 2;
        if (!j) c.moveTo(x + Math.cos(a) * s * 0.66, y + Math.sin(a) * s * 0.66);
        c.quadraticCurveTo(x + Math.cos(a + h * 0.5) * s * 1.02, y + Math.sin(a + h * 0.5) * s * 1.02, x + Math.cos(a + h * 1.75) * o, y + Math.sin(a + h * 1.75) * o);
        c.quadraticCurveTo(x + Math.cos(a + h * 1.35) * s * 0.78, y + Math.sin(a + h * 1.35) * s * 0.78, x + Math.cos(b) * s * 0.66, y + Math.sin(b) * s * 0.66);
      }
      c.closePath(); c.fillStyle = i === 0 ? E.d : i === 1 ? E.a : E.b; c.fill();
    }
  } else if (ch === 'dumple') {
    for (let i = 0; i < 2; i++) {
      c.beginPath();
      for (let j = 0; j < 8; j++) { const a = j / 8 * TAU + 0.4 + tick * 0.05, d = r * 0.66, q = r * (i ? 0.27 : 0.35) * (0.9 + 0.15 * hash(j)); c.moveTo(x + Math.cos(a) * d + q, y + Math.sin(a) * d); c.arc(x + Math.cos(a) * d, y + Math.sin(a) * d - i * r * 0.04, q, 0, TAU); }
      c.moveTo(x + r * 0.7, y); c.arc(x, y, r * 0.7, 0, TAU); c.fillStyle = i ? E.b : E.d; c.fill();
    }
  } else if (ch === 'skiv') {
    spiky(c, x, y, r, 6, 0.36, 0.26 + (tick % 3) * 0.2, E.d); spiky(c, x, y, r * 0.8, 6, 0.36, 0.26 + (tick % 3) * 0.2, E.a); spiky(c, x, y, r * 0.52, 4, 0.34, 0, E.c);
  } else {
    for (let i = 0; i < 2; i++) {
      const s = i ? 0.8 : 1; c.beginPath();
      for (let j = 0; j <= 9; j++) { const a = j / 9 * TAU + 0.3, o = r * s * (0.96 + 0.06 * Math.sin(j * 5 + tick)), p = a - TAU / 18; if (!j) c.moveTo(x + Math.cos(a) * r * s * 0.7, y + Math.sin(a) * r * s * 0.7); else c.quadraticCurveTo(x + Math.cos(p) * o * 1.32, y + Math.sin(p) * o * 1.32, x + Math.cos(a) * r * s * 0.7, y + Math.sin(a) * r * s * 0.7); }
      c.fillStyle = i ? E.a : E.d; c.fill();
    }
    oval(c, x - r * 0.18, y - r * 0.26, r * 0.42, r * 0.3, E.b, -0.4);
    for (let j = 0; j < 3; j++) { const a = j * 2.1 + t * 5; oval(c, x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, 3.6, 3.6, '#3a1746'); }
  }
}

// A fireball with its tail streaming along -x.
function comet(c, E, x, y, r, tail, wob) {
  for (let i = 0; i < 3; i++) {
    const s = r * (1 - i * 0.2), l = tail * (1 - i * 0.24);
    c.beginPath(); c.arc(x, y, s, -PI / 2, PI / 2); c.bezierCurveTo(x - l * 0.35, y + s, x - l * 0.45, y + s * 0.2 + wob, x - l * 0.86, y + s * 0.5 + wob); c.quadraticCurveTo(x - l * 0.6, y + wob * 0.5, x - l, y - s * 0.1 - wob);
    c.quadraticCurveTo(x - l * 0.55, y - s * 0.3, x - l * 0.72, y - s * 0.75 + wob); c.quadraticCurveTo(x - l * 0.35, y - s * 0.9, x, y - s); c.closePath(); c.fillStyle = i === 0 ? E.d : i === 1 ? E.a : E.b; c.fill();
  }
}
function strikeArt(c, v, m, ch, t, front) {
  const f = v.t - m.s; if (f < 0) return;
  const gone = f - m.a, live = gone < 0; if (gone > 6) return;
  const k = live ? f / m.a : 1, E = EL[ch], hb = m.hb, T = hb[0] || [28, 36, 14], X = T[0], U = T[1], R = T[2], P = m.pose;
  const grow = live ? Math.min(1.08, 1.0 + f * 0.03) : 1 - gone * 0.09, old = c.globalAlpha;
  if (!live) c.globalAlpha = old * (1 - gone / 7) * 0.7;
  const el = (h, s = 1) => element(c, ch, h[0], -h[1], h[2] * s * grow, t, k);
  if (!front) switch (P) {
    case 'jab': if (ch === 'skiv') thrust(c, E, 6, hb[1][0] + hb[1][2], -U, hb[1][2] * 0.8, k); else { thrust(c, E, 0, X + R * 0.7, -U, R * 0.72, k); el(T); } break;
    case 'smash':
      if (ch === 'skiv') { thrust(c, E, -14, hb[1][0] + hb[1][2], -U, hb[1][2] * 0.95, k); }
      else { sweep(c, E, 2, -U, X + R * 0.42, -2.75, 0.18, R * 1.15, k, 0.94); el(T); } break;
    case 'up': sweep(c, E, X, -U + R + 8, R + 8, 0.75, -PI / 2 - 0.55, R * 0.95, k); if (ch === 'skiv') { sweep(c, E, 0, -U + 14, hb[1][1] + hb[1][2] - U + 6, 0.1, -PI / 2 - 0.12, 15, k); } else el(T); break;
    case 'smashUp': { const top = ch === 'skiv' ? hb[1] : T, by = -44, rad = top[1] + top[2] * 0.4 + by; sweep(c, E, 0, by, rad, 0.95, -PI / 2 - 0.5, R * 1.05, k); if (ch !== 'skiv') el(T); break; }
    case 'low': {
      const far = hb[hb.length - 1][0] > 0 ? hb[hb.length - 1] : T;
      sweep(c, E, 0, -U - 2, far[0] + far[2] * 0.6, PI * 0.98, 0.12, R * 1.1, k, 0.42);
      if (ch !== 'skiv') for (const h of hb) el(h, 0.92); break;
    }
    case 'spin': {
      const a = f * (ch === 'dumple' ? 0.55 : 0.75);
      if (ch === 'skiv') { sweep(c, E, 1, -34, 45, a, a + 3, 15, 0, 0.5); sweep(c, E, 1, -34, 45, a + PI, a + PI + 3, 15, 0, 0.5); }
      else { sweep(c, E, 0, -U, R - 8, a, a + 2.7, 16, 0); sweep(c, E, 0, -U, R - 8, a + PI, a + PI + 2.7, 16, 0); } break;
    }
    case 'stomp':
      if (ch === 'dumple') { for (let i = -1; i <= 1; i++) line(c, i * 17, -66 - Math.abs(i) * -6, i * 20, -96 - (i ? 0 : 14), 5, E.a); }
      else { c.save(); c.translate(X, -U); c.rotate(PI / 2); thrust(c, E, -46, (ch === 'skiv' ? hb[1][2] - hb[1][1] + hb[0][1] : R), 0, R * 0.75, k); c.restore(); if (ch !== 'skiv') el(T, 0.95); } break;
    case 'smashLow': for (const h of hb) { const s = Math.sign(h[0]); swoosh(c, 0, -U, Math.abs(h[0]) + R * 0.35, s > 0 ? -1.9 : -1.24, s > 0 ? 0.1 : -PI - 0.1, R * 1.1, E.d, 0.8); swoosh(c, 0, -U, Math.abs(h[0]) + R * 0.35, s > 0 ? -1.5 : -1.64, s > 0 ? 0.1 : -PI - 0.1, R * 0.66, E.b, 0.8); if (ch === 'skiv') thrust(c, E, s * 16, s * (Math.abs(h[0]) + R), -U, 8, 0); else el(h); } break;
    case 'dash':
      if (ch === 'skiv') { thrust(c, E, -52, hb[1][0] + hb[1][2], -U, 15, 0); for (let i = 0; i < 4; i++) line(c, -30 - i * 13, -14 - i * 13, -64 - i * 15 - (f % 3) * 8, -14 - i * 13, 3, i & 1 ? E.b : E.a); }
      else comet(c, E, X, -U, R * grow, 104, Math.sin(t * 34) * 5); break;
    case 'rise': riseArt(c, ch, E, T, f, t); break;
    case 'burst': {
      const g = live ? Math.min(1, 0.95 + f * 0.03) : 1 + gone * 0.03, n = 13, a0 = c.globalAlpha;
      c.globalAlpha = a0 * 0.5; oval(c, X, -U, R * g * 0.86, R * g * 0.86, E.a); c.globalAlpha = a0;
      for (let j = 0; j < 2; j++) { c.beginPath(); for (let i = 0; i < n; i++) { const a = i / n * TAU + f * 0.05, q = R * g * (j ? 0.215 : 0.265) * (0.85 + 0.3 * hash(i)), d = R * g * 0.75; c.moveTo(X + Math.cos(a) * d + q, -U + Math.sin(a) * d); c.arc(X + Math.cos(a) * d, -U + Math.sin(a) * d - j * 2, q, 0, TAU); } c.fillStyle = j ? E.c : E.d; c.fill(); }
      c.beginPath(); c.lineWidth = 4; c.strokeStyle = E.c; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + 0.2, d = R * g * 0.5; c.moveTo(X + Math.cos(a) * d, -U + Math.sin(a) * d); c.lineTo(X + Math.cos(a) * d * 1.35, -U + Math.sin(a) * d * 1.35); } c.stroke(); break;
    }
    case 'roll': { const a = f * 0.42; sweep(c, E, X * 0.5, -U - 1, R + 1, a, a + 2.4, 10, 0); sweep(c, E, X * 0.5, -U - 1, R + 1, a + PI, a + PI + 2.4, 10, 0); for (let i = 0; i < 3; i++) puff(c, -30 - i * 17, -6 - i * 3, 15 - i * 3, E.b, 0.75 - i * 0.2); break; }
    case 'slide': for (let i = 0; i < 4; i++) oval(c, -14 - i * 15, -4 - Math.abs(Math.sin(t * 14 + i)) * 7, 9 - i * 1.6, 5.4 - i, i & 1 ? E.b : E.a); el(T, 0.98); break;
  } else {
    if (P === 'cast') { const s = SHOTS[m.shot]; element(c, ch, s.x + 4, -s.up, (s.r + 5) * grow, t, k); }
    if (ch === 'skiv' && hb.length) { const far = hb[hb.length - 1], tip = { jab: [far[0] + far[2] * 0.6, -U], smash: [far[0] + far[2] * 0.4, -U], dash: [far[0] + far[2] * 0.4, -U], low: [far[0] + far[2] * 0.5, -far[1]], up: [2, -far[1] - far[2] * 0.4], smashUp: [2, -far[1] - far[2] * 0.3], stomp: [4, -far[1] + far[2] * 0.6] }[P]; if (tip) { spiky(c, tip[0], tip[1], far[2] * 0.92, 4, 0.22, 0, E.c); } }
    if (ch === 'dumple' && P === 'stomp') { for (let i = 0; i < 2; i++) { c.beginPath(); c.arc(0, -3, R - i * 4, 0.12, PI - 0.12); c.quadraticCurveTo(0, R * 0.95 - i * 3, (R - i * 4) * 0.99, 1); c.fillStyle = i ? E.c : E.d; c.fill(); } }
  }
  c.globalAlpha = old;
}
function riseArt(c, ch, E, T, f, t) {
  const X = T[0], U = T[1], R = T[2];
  if (ch === 'tapi') {                                   // foam jet out of the bottom of the cup
    for (let i = 5; i >= 0; i--) { const w = Math.sin(t * 26 + i * 1.7) * 3; oval(c, X + w, -U - 6 + i * 6.2, R * (0.5 + i * 0.085), 9 + i * 0.6, i & 1 ? E.a : E.d); }
    for (let i = 4; i >= 0; i--) { const w = Math.sin(t * 26 + i * 1.7) * 3; oval(c, X + w, -U - 8 + i * 6.2, R * (0.3 + i * 0.07), 7, i & 1 ? E.c : E.b); }
    return;
  }
  if (ch === 'dumple') {
    for (let i = 3; i >= 0; i--) puff(c, Math.sin(t * 20 + i) * 4, 6 + i * 15, 19 - i * 3, E.b, 0.8 - i * 0.16);
    sweep(c, E, X, -U, R - 5, 0.5, -PI / 2, 17, 0); sweep(c, { d: E.d, a: E.a, c: E.c }, X, -U, R - 5, PI - 0.5, PI * 1.5, 17, 0); return;
  }
  for (let i = 3; i >= 0; i--) {                          // Wick and Skiv climb inside a coil of rings
    const y = -U + R * 0.8 - ((i * 15 + f * 5) % 60), k = 1 - Math.abs(y + U) / (R * 1.5), a = f * 0.9 + i * 1.7; if (k <= 0.05) continue;
    sweep(c, E, X, y, R * (0.72 + 0.28 * k), a, a + 4.2, 12 * k + 4, 0, 0.36);
  }
  if (ch === 'wick') { c.save(); c.rotate(-PI / 2); comet(c, E, 8, 0, 16, 66, Math.sin(t * 34) * 5); c.restore(); }
  else for (let i = -1; i <= 1; i++) line(c, i * 9, 4, i * 11, 30 + (f % 3) * 7, 3.4, i ? E.a : E.b);
}

export function drawFighter(ctx, v, o) {
  const c = ctx, ch = v.ch, F = FIGHTERS[ch], t = o.time || 0, col = o.color || F.color, q = resolvePose(v, t);
  const E = EL[ch], m = v.st === 'atk' ? F.moves[v.mv] : null, sp = Math.hypot(v.vx, v.vy);
  c.save();
  c.lineJoin = 'round'; c.lineCap = 'round';
  let jx = 0, jy = 0;
  if (v.stop > 0 && v.st === 'hurt') { jx = Math.sin(t * 160 + v.stop * 2.1) * 2.2; jy = Math.cos(t * 130 + v.stop * 1.7) * 1.2; }
  c.translate(v.x + jx, v.y + jy);
  if (v.st === 'spawn') { c.translate(0, Math.sin(t * 3) * 2); drawTray(c, col, t); }
  else if (v.on) { const a = c.globalAlpha; c.globalAlpha = a * 0.34; oval(c, 0, 1.5, F.hw * 1.3, 4.2, INK); c.globalAlpha = a; }
  if (v.st === 'hurt' && sp > 9 && !(v.stop > 0)) {            // launch streaks, straight back along the flight path
    c.save(); c.translate(0, -F.h / 2); c.rotate(Math.atan2(v.vy, v.vx)); const l = clamp(sp * 5, 40, 120);
    for (let i = -2; i <= 2; i++) { const y = i * F.hw * 0.42, w = l * (0.6 + 0.4 * hash(i + 9 + Math.floor(t * 30))); c.beginPath(); c.moveTo(-6, y - 4.5); c.lineTo(-w, y); c.lineTo(-6, y + 4.5); c.closePath(); c.fillStyle = i & 1 ? '#ffffff' : col; c.globalAlpha = 0.62; c.fill(); }
    c.restore();
  }
  if (v.fizzy > 0) {
    const d = clamp(v.vx / 6, -1, 1);
    c.save(); if (Math.abs(d) > 0.25) for (let i = 0; i < 4; i++) { const y = -10 - i * 14, l = 20 + 22 * hash(i + Math.floor(t * 18)); line(c, -d * (F.hw + 6), y, -d * (F.hw + 6 + l), y, 3.4, i & 1 ? '#7df3ff' : '#d8fcff'); }
    c.lineWidth = 2; c.strokeStyle = '#a9f6ff';
    for (let i = 0; i < 6; i++) { const k = (t * 1.1 + i * 0.37) % 1; c.beginPath(); c.arc((hash(i) - 0.5) * F.hw * 3 + Math.sin(t * 5 + i) * 3, -k * (F.h + 18), 2 + 2.6 * hash(i + 4), 0, TAU); c.globalAlpha = 1 - k; c.stroke(); }
    c.restore();
  }
  if (v.chili > 0) {
    glow(c, 0, -F.h * 0.5, F.h * 1.05, '#ff3b1f', 0.62);
    for (let i = 0; i < 5; i++) { const a = (i - 2) / 2, h = 26 + 15 * Math.abs(Math.sin(t * 8 + i * 1.7)), x = a * F.hw * 1.1, y = -F.h * (0.72 - Math.abs(a) * 0.4); flame(c, x, y, 17, h, Math.sin(t * 9 + i) * 5 + a * 7); c.fillStyle = i & 1 ? '#ff8a2a' : '#ff3d25'; c.fill(); }
  }
  c.scale(q.face, 1);
  if (v.st === 'charge') {
    const k = clamp(v.chg / 50, 0, 1), pulse = 0.5 + 0.5 * Math.sin(t * (14 + k * 26));
    glow(c, q.bx, -F.h * 0.5, 38 + 34 * k + pulse * 6, ch === 'dumple' ? '#ffb870' : E.a, 0.3 + 0.55 * k);
    c.fillStyle = E.c;
    for (let i = 0; i < 7; i++) { const g = 1 - (t * (1.5 + k) + i / 7) % 1, a = i * 2.4 + t, d = 16 + g * 44; c.globalAlpha = (1 - g) * (0.4 + 0.6 * k); c.beginPath(); c.arc(Math.cos(a) * d, -F.h * 0.5 + Math.sin(a) * d, 2.6, 0, TAU); c.fill(); }
    c.globalAlpha = 1;
    if (k > 0.55) for (let i = 0; i < 3; i++) element(c, ch, q.hfx + Math.sin(t * 30 + i * 2) * 3, q.hfy + Math.cos(t * 26 + i * 2) * 3, 5 + (k - 0.55) * 24 - i, t, 0);
  }
  if (m) { if (m.shot && v.t < m.s && v.mv === 'spN') glow(c, q.hfx + 4, q.hfy, 10 + 20 * v.t / m.s, E.a, 0.9); strikeArt(c, v, m, ch, t, false); }
  c.scale(q.lsx, q.lsy);
  if (q.tum) { c.translate(0, -F.h / 2); c.rotate(q.tum); c.translate(0, F.h / 2); }
  let rim = col;
  if (v.st === 'hurt' && v.stop > 0 && v.stop % 6 >= 3) { FLAT = '#fff6e2'; rim = '#ffffff'; }
  else if (v.st === 'dodge' && v.inv > 0) { FLAT = '#e3f1ff'; EDGE = '#8fb2e8'; }
  else if (v.inv > 0 && Math.sin(t * 26) > 0) { rim = '#ffffff'; c.globalAlpha *= 0.86; }
  drawCast(c, ch, q, t, rim); FLAT = null; EDGE = INK;
  if (m) strikeArt(c, v, m, ch, t, true);
  c.restore();
}

function drawTray(c, col, t) {
  glow(c, 0, 8, 46, col, 0.7);
  c.beginPath(); c.ellipse(0, 4, 36, 7.5, 0, 0, TAU); c.lineWidth = 5; c.strokeStyle = INK; c.stroke(); c.fillStyle = '#8497bd'; c.fill();
  oval(c, 0, 1.6, 34, 5.6, '#d9e8fa'); oval(c, 0, 2.4, 25, 3.4, '#a9bddb');
  for (let i = -1; i <= 1; i++) puff(c, i * 18, 18 + Math.sin(t * 7 + i) * 3, 9, '#ffffff', 0.45);
}

// ---------------------------------------------------------------- portraits
const portraitPose = blank();
export function drawPortrait(ctx, ch, x, y, size, o = {}) {
  const c = ctx, t = o.time || 0, q = restPose(portraitPose, ch), mood = o.mood || 'idle', chip = size < 56, w = Math.sin(t * 3.6);
  q.sy = 1 + w * 0.018; q.sx = 1 - w * 0.018; q.tx = Math.sin(t * 2) * 0.15; q.bare = chip; q.by = 0; q.ly = 0;
  const lazy = (t * 0.29 + ch.length * 0.13) % 1 > 0.955;
  q.eye = ch === 'dumple' || ch === 'skiv' ? 'cool' : 'open'; q.mouth = ch === 'skiv' ? 'smirk' : ch === 'dumple' ? 'flat' : 'smile'; if (lazy) q.eye = 'blink';
  if (mood === 'happy') {
    const hop = Math.abs(Math.sin(t * 5)); q.eye = 'happy'; q.mouth = 'grin'; q.by = chip ? 0 : -hop * 5; q.sy = 1 + (hop - 0.5) * 0.08; q.sx = 2 - q.sy; q.rot = Math.sin(t * 5) * 0.06;
    q.hfy = -56 - hop * 4; q.hbx = q.hbx * 1.05; q.hby = -52 - hop * 4; q.ffy = q.fby = -hop * 5; if (ch === 'skiv') { q.na = -1.35; q.nl = 26; }
  } else if (mood === 'sad') {
    q.eye = 'sad'; q.mouth = 'frown'; q.sy = 0.92 + w * 0.01; q.sx = 1.05; q.rot = 0.09; q.ly = 0.8; q.hfy = -7; q.hby = -7; q.hfx *= 0.95; q.hbx *= 0.95; if (ch === 'skiv') { q.na = 0.9; q.nl = 12; }
  } else if (ch === 'skiv') { q.na = -1.25; q.nl = 34; q.hfx = 23; }
  else if (ch === 'dumple') { q.hfy = -26; q.hby = -26; }
  // Chips crop to the body so the face stays big; larger portraits show the whole fighter.
  const fit = chip ? { wick: [60, 0, -40], dumple: [64, 0, -36], skiv: [46, 0, -51], tapi: [60, 0, -38] }[ch] : { wick: [84, 0, -34], dumple: [84, 0, -31], skiv: [96, 4, -40], tapi: [86, 0, -36] }[ch];
  const s = size / (fit[0] * (mood === 'happy' && !chip ? 1.06 : 1)) ;
  c.save(); c.translate(x, y); if (chip) { c.beginPath(); c.rect(-size / 2, -size / 2, size, size); c.clip(); } c.scale(s, s); c.translate(-fit[1], -fit[2]);
  drawCast(c, ch, q, t, o.color || null);
  if (mood === 'sad' && !chip) { const k = (t * 0.8) % 1; c.globalAlpha = 1 - k; oval(c, 14, -26 + k * 16, 2.6, 3.6, '#8fd8ff'); }
  c.restore();
}

// ---------------------------------------------------------------- projectiles and pickups
export function drawShot(ctx, shot, o) {
  const c = ctx, t = o.time || 0, r = SHOTS[shot.k].r, a = Math.atan2(shot.vy, shot.vx);
  c.save(); c.translate(shot.x, shot.y); c.lineCap = c.lineJoin = 'round';
  if (shot.life < 8) c.globalAlpha *= shot.life / 8;
  if (shot.k === 'ember') {
    glow(c, 0, 0, r * 2.6, '#ff7a2e', 0.6); c.rotate(a);
    const w = Math.sin(t * 34) * 3;
    for (let i = 0; i < 3; i++) { const s = r * (1 - i * 0.28); c.beginPath(); c.arc(0, 0, s, -PI / 2, PI / 2); c.quadraticCurveTo(-s * 1.2, s * 0.9, -s * 2.7, w); c.quadraticCurveTo(-s * 1.2, -s * 0.5, 0, -s); c.closePath(); if (!i) { c.lineWidth = 4; c.strokeStyle = '#7d1f1c'; c.stroke(); } c.fillStyle = i === 0 ? '#ff6426' : i === 1 ? '#ffb13d' : '#fff3c0'; c.fill(); }
  } else if (shot.k === 'pick') {
    c.rotate(a); c.globalAlpha *= 0.55; c.beginPath(); c.moveTo(-12, -4); c.lineTo(-58, 0); c.lineTo(-12, 4); c.fillStyle = '#5fe39a'; c.fill(); c.globalAlpha /= 0.55;
    c.beginPath(); c.moveTo(21, 0); c.lineTo(11, -2.6); c.lineTo(-15, -2.6); c.lineTo(-15, 2.6); c.lineTo(11, 2.6); c.closePath(); c.lineWidth = 4.4; c.strokeStyle = INK; c.stroke(); c.fillStyle = '#ffe2a8'; c.fill();
    c.beginPath(); for (let i = 0; i < 3; i++) { const y = Math.sin(t * 40 + i) * 1.5; c.moveTo(-12, 0); c.lineTo(-26, (i - 1) * 8 + y); c.lineTo(-20, (i - 1) * 8 + 5 + y); } c.lineWidth = 3.4; c.strokeStyle = INK; c.stroke(); c.fillStyle = '#3ed481'; c.fill();
  } else if (shot.k === 'pearl') {
    c.beginPath(); c.arc(0, 0, r + 2, 0, TAU); c.fillStyle = '#e6ccff'; c.fill(); oval(c, 0, 0, r, r, '#3a1746');
    c.save(); c.rotate(shot.x * 0.05); c.beginPath(); c.arc(0, 0, r * 0.66, 0.6, 2.2); c.lineWidth = 2.6; c.strokeStyle = '#8a4fb0'; c.stroke(); c.restore();
    oval(c, -r * 0.3, -r * 0.38, r * 0.32, r * 0.22, '#ffffff', -0.6);
  } else {
    glow(c, 0, 0, r * 2, '#b57bff', 0.5);
    for (let i = 0; i < 7; i++) { const k = i / 7 * TAU + t * 7; oval(c, Math.cos(k) * r * 0.58, Math.sin(k) * r * 0.58, r * 0.42, r * 0.42, '#8a50d8'); }
    for (let i = 0; i < 7; i++) { const k = i / 7 * TAU + t * 7; oval(c, Math.cos(k) * r * 0.52, Math.sin(k) * r * 0.52 - 1, r * 0.34, r * 0.34, i & 1 ? '#ffffff' : '#e6ccff'); }
    oval(c, 0, 0, r * 0.5, r * 0.5, '#ffffff');
  }
  c.restore();
}

function pickupBody(c, id) {
  const edge = (fill) => { c.lineWidth = 8; c.strokeStyle = '#fff6dc'; c.stroke(); c.lineWidth = 4.4; c.strokeStyle = INK; c.stroke(); c.fillStyle = fill; c.fill(); };
  if (id === 'tea') {
    c.beginPath(); c.moveTo(-10, -26); c.lineTo(10, -26); c.lineTo(7.6, 0); c.lineTo(-7.6, 0); c.closePath(); edge('#e9f7ff');
    c.beginPath(); c.moveTo(-9, -20); c.lineTo(9, -20); c.lineTo(7, -1.4); c.lineTo(-7, -1.4); c.fillStyle = '#d9822e'; c.fill();
    c.beginPath(); c.moveTo(-9, -20); c.lineTo(-3, -20); c.lineTo(-3.6, -1.4); c.lineTo(-7, -1.4); c.fillStyle = '#ad5a22'; c.fill();
    c.save(); c.translate(1.5, -14); c.rotate(0.4); box(c, -4, -4, 8, 8, 2, '#ffe7bd'); c.restore(); box(c, 0, -8, 6, 6, 1.6, '#f7c988');
    c.beginPath(); c.arc(9, -26, 6, 0, TAU); c.lineWidth = 3.6; c.strokeStyle = INK; c.stroke(); c.fillStyle = '#ffdf4f'; c.fill(); c.beginPath(); c.arc(9, -26, 3.6, 0, TAU); c.fillStyle = '#fff6b8'; c.fill();
  } else if (id === 'chili') {
    c.beginPath(); c.moveTo(-8, -22); c.bezierCurveTo(-14, -8, -4, 1, 14, -1); c.bezierCurveTo(6, -5, 7, -13, 6, -22); c.quadraticCurveTo(-1, -27, -8, -22); c.closePath(); edge('#ff3d2e');
    c.beginPath(); c.moveTo(-8, -20); c.bezierCurveTo(-13, -8, -4, 0, 10, -1); c.bezierCurveTo(-2, -4, -5, -11, -4, -21); c.fillStyle = '#c01f33'; c.fill(); line(c, 2.4, -18, 2.6, -12, 2.6, '#ffb3a0');
    c.beginPath(); c.moveTo(-9, -22); c.quadraticCurveTo(-1, -17, 7, -22); c.quadraticCurveTo(4, -27, 0, -27); c.quadraticCurveTo(1, -32, 6, -33); c.lineTo(3, -35); c.quadraticCurveTo(-4, -33, -4, -27); c.quadraticCurveTo(-8, -26, -9, -22); c.lineWidth = 3.6; c.strokeStyle = INK; c.stroke(); c.fillStyle = '#56c14f'; c.fill();
  } else {
    c.beginPath(); c.moveTo(-3.6, -33); c.lineTo(3.6, -33); c.lineTo(4, -25); c.quadraticCurveTo(9, -22, 9, -16); c.lineTo(9, -3); c.quadraticCurveTo(9, 0, 6, 0); c.lineTo(-6, 0); c.quadraticCurveTo(-9, 0, -9, -3); c.lineTo(-9, -16); c.quadraticCurveTo(-9, -22, -4, -25); c.closePath(); edge('#4fd8ee');
    c.beginPath(); c.moveTo(-4, -25); c.quadraticCurveTo(-9, -22, -9, -16); c.lineTo(-9, -3); c.quadraticCurveTo(-9, 0, -6, 0); c.lineTo(-2, 0); c.quadraticCurveTo(-5, -12, -1, -26); c.fillStyle = '#1f9fc4'; c.fill();
    box(c, -4.4, -35, 8.8, 5, 1.6, '#ffcf4a'); c.beginPath(); c.moveTo(3, -19); c.lineTo(-4, -10); c.lineTo(0, -10); c.lineTo(-2, -3); c.lineTo(6, -13); c.lineTo(1.6, -13); c.closePath(); c.fillStyle = '#fffbe0'; c.fill();
  }
}
const PICK_GLOW = ['#ffc45e', '#ff5a3c', '#5fe6ff'];
export function drawPickup(ctx, drop, o) {
  const c = ctx, t = o.time || 0; if (drop.life < 180 && Math.floor(drop.life / (drop.life < 60 ? 5 : 9)) & 1) return;
  const bob = drop.on ? -2 - Math.abs(Math.sin(t * 3.4)) * 4 : 0, id = PICKUPS[drop.k].id;
  c.save(); c.translate(drop.x, drop.y); c.lineJoin = c.lineCap = 'round';
  glow(c, 0, -15, 32 + Math.sin(t * 5) * 3, PICK_GLOW[drop.k], 0.75);
  if (!drop.on) {              // drifts down under a paper cocktail umbrella
    line(c, 0, -30, 0, -52, 2.4, '#ffe2a8'); c.beginPath(); c.moveTo(-23, -48); c.quadraticCurveTo(-14, -66, 0, -68); c.quadraticCurveTo(14, -66, 23, -48); c.quadraticCurveTo(15, -53, 8, -48); c.quadraticCurveTo(0, -53, -8, -48); c.quadraticCurveTo(-15, -53, -23, -48); c.closePath(); c.lineWidth = 4.4; c.strokeStyle = INK; c.stroke(); c.fillStyle = '#ff6f9d'; c.fill();
    c.beginPath(); c.moveTo(0, -68); c.quadraticCurveTo(-8, -60, -8, -48); c.quadraticCurveTo(0, -53, 8, -48); c.quadraticCurveTo(8, -60, 0, -68); c.fillStyle = '#ffd9e4'; c.fill();
  }
  c.translate(0, bob); c.rotate(Math.sin(t * 2.6) * 0.08);
  // The item is pre-inked once at 3x, so a drop costs one blit.
  const s = sprite('pick' + id, 150, 150, b => { b.scale(3, 3); b.translate(25, 43); b.lineJoin = b.lineCap = 'round'; pickupBody(b, id); });
  c.drawImage(s, -25, -43, 50, 50);
  c.restore();
}

// ---------------------------------------------------------------- backdrops
// Each stage is three painted layers, rendered once per size and then only blitted. Lights flicker on top.
const tint = (c, w, h, stops) => { const g = c.createLinearGradient(0, 0, 0, h); for (const [p, col] of stops) g.addColorStop(p, col); c.fillStyle = g; c.fillRect(0, 0, w, h); };
function haze(c, w, h, stops) { c.globalCompositeOperation = 'source-atop'; tint(c, w, h, stops); c.globalCompositeOperation = 'source-over'; }
function softDisc(c, x, y, r, col, a) { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(0.25, col + '99'); g.addColorStop(0.6, col + '2c'); g.addColorStop(1, col + '00'); c.globalAlpha = a; c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); c.globalAlpha = 1; }
function stars(c, R, w, h, n) { for (let i = 0; i < n; i++) { c.globalAlpha = 0.15 + R() * 0.45; const s = 0.6 + R() * 1.1; oval(c, R() * w, R() * R() * h, s, s, '#cfd4ff'); } c.globalAlpha = 1; }
function clouds(c, R, w, y0, y1, n, col, u) {
  c.fillStyle = col;
  for (let i = 0; i < n; i++) { const x = R() * w, y = mix(y0, y1, R()), l = (70 + R() * 150) * u; c.globalAlpha = 0.05 + R() * 0.08; for (let j = 0; j < 5; j++) { c.beginPath(); c.ellipse(x + (R() - 0.5) * l, y + (R() - 0.5) * 12 * u, l * (0.3 + R() * 0.35), (5 + R() * 9) * u, 0, 0, TAU); c.fill(); } }
  c.globalAlpha = 1;
}
// Invented shop marks: bowl, fish curl, skewer, star eye, drip. No letters, no brands.
const MARKS = [
  c => { c.moveTo(-26, 0); c.quadraticCurveTo(0, 44, 26, 0); c.closePath(); for (let i = -1; i <= 1; i++) { c.moveTo(i * 12, -8); c.bezierCurveTo(i * 12 - 9, -16, i * 12 + 9, -22, i * 12, -31); } },
  c => { c.moveTo(-28, 0); c.quadraticCurveTo(-6, -24, 16, 0); c.quadraticCurveTo(-6, 24, -28, 0); c.moveTo(16, 0); c.lineTo(30, -13); c.moveTo(16, 0); c.lineTo(30, 13); c.moveTo(-14, -3); c.arc(-16, -3, 2, 0, TAU); c.moveTo(-4, -11); c.quadraticCurveTo(3, 0, -4, 11); },
  c => { c.moveTo(-25, 32); c.lineTo(-17, 22); c.moveTo(20, -25); c.lineTo(27, -34); c.moveTo(-24, 12); c.lineTo(-7, 26); c.lineTo(-3, 6); c.closePath(); c.moveTo(12, 0); c.arc(1, 0, 11, 0, TAU); c.moveTo(4, -20); c.lineTo(13, -30); c.lineTo(25, -20); c.lineTo(15, -9); c.closePath(); },
  c => { c.moveTo(-30, 0); c.quadraticCurveTo(0, -30, 30, 0); c.quadraticCurveTo(0, 30, -30, 0); for (let i = 0; i < 9; i++) { const a = i / 8 * TAU, r = i & 1 ? 4 : 11; if (i) c.lineTo(Math.cos(a) * r, Math.sin(a) * r); else c.moveTo(11, 0); } },
  c => { c.moveTo(0, -30); c.bezierCurveTo(30, 6, 18, 28, 0, 28); c.bezierCurveTo(-18, 28, -30, 6, 0, -30); c.moveTo(-8, 10); c.quadraticCurveTo(-6, 19, 4, 19); },
];
function neon(c, x, y, s, k, col, frame) {
  softDisc(c, x, y, 74 * s, col, 0.3);
  c.save(); c.translate(x, y); c.scale(s, s); c.lineJoin = c.lineCap = 'round';
  if (frame) { c.beginPath(); rr(c, -38, -44, 76, 88, 14); c.fillStyle = '#160f33'; c.globalAlpha = 0.85; c.fill(); c.globalAlpha = 0.5; c.lineWidth = 2.6; c.strokeStyle = frame; c.stroke(); }
  c.beginPath(); MARKS[k % MARKS.length](c); c.strokeStyle = col;
  c.globalAlpha = 0.22; c.lineWidth = 11; c.stroke(); c.globalAlpha = 0.7; c.lineWidth = 4.4; c.stroke(); c.globalAlpha = 0.6; c.lineWidth = 1.5; c.strokeStyle = '#ffffff'; c.stroke();
  c.restore();
}
function paperLamp(c, x, y, r, col, lights, a = 0.85) {
  softDisc(c, x, y, r * 3.6, col, 0.32); c.globalAlpha = a;
  oval(c, x, y, r, r * 0.86, col); c.globalAlpha = a * 0.5; oval(c, x + r * 0.15, y + r * 0.1, r * 0.55, r * 0.5, '#ffe9ae'); c.globalAlpha = a;
  c.strokeStyle = '#3a1838'; c.lineWidth = r * 0.09; c.beginPath(); c.ellipse(x, y, r * 0.45, r * 0.86, 0, 0, TAU); c.stroke();
  c.fillStyle = '#2b1436'; c.fillRect(x - r * 0.42, y - r * 1.02, r * 0.84, r * 0.24); c.fillRect(x - r * 0.36, y + r * 0.76, r * 0.72, r * 0.22); c.globalAlpha = 1;
  lights.push([x, y, r * 3, col, lights.length * 1.7]);
}
function lampString(c, x0, y0, x1, y1, sag, n, r, cols, lights) {
  const at = k => [mix(x0, x1, k), mix(y0, y1, k) + Math.sin(k * PI) * sag];
  c.beginPath(); for (let i = 0; i <= 20; i++) { const [x, y] = at(i / 20); if (i) c.lineTo(x, y); else c.moveTo(x, y); } c.lineWidth = 1.6; c.strokeStyle = '#120b2a'; c.stroke();
  for (let i = 0; i < n; i++) { const [x, y] = at((i + 0.5) / n); paperLamp(c, x, y + r * 1.15, r, cols[i % cols.length], lights); }
}
function skyline(c, R, w, base, lo, hi, step, col, win, u) {
  for (let x = -20; x < w + 20;) {
    const bw = (step * (0.6 + R() * 0.8)) * u, bh = mix(lo, hi, R()) * u; c.fillStyle = col; c.fillRect(x, base - bh, bw + 1, bh + 400);
    if (R() > 0.6) c.fillRect(x + bw * 0.4, base - bh - 12 * u, 2.4 * u, 14 * u);
    for (let yy = base - bh + 8 * u; yy < base; yy += 10 * u) for (let xx = x + 5 * u; xx < x + bw - 6 * u; xx += 8 * u) if (R() > 0.72) { c.globalAlpha = 0.2 + R() * 0.3; c.fillStyle = win[Math.floor(R() * win.length)]; c.fillRect(xx, yy, 3.4 * u, 4.6 * u); c.globalAlpha = 1; }
    x += bw;
  }
}

const PAINT = {
  awning: [
    (c, w, h, u, L) => {
      const R = seeded(11); tint(c, w, h, [[0, '#130e36'], [0.35, '#251c58'], [0.6, '#4b2d72'], [0.74, '#74406f'], [0.8, '#4a2a62'], [1, '#1d1340']]);
      stars(c, R, w, h * 0.6, 70); const mx = w * 0.7, my = h * 0.24;
      softDisc(c, mx, my, 170 * u, '#f3b98f', 0.4); oval(c, mx, my, 36 * u, 36 * u, '#bd8a90'); c.globalAlpha = 0.3; oval(c, mx - 11 * u, my + 9 * u, 12 * u, 9 * u, '#8d6184'); oval(c, mx - 17 * u, my - 13 * u, 6 * u, 5 * u, '#8d6184'); oval(c, mx + 13 * u, my - 3 * u, 7 * u, 6 * u, '#8d6184'); c.globalAlpha = 1;
      clouds(c, R, w, h * 0.12, h * 0.6, 16, '#e7a0b4', u);
      skyline(c, R, w, h * 0.8, 40, 170, 38, '#33235f', ['#ffb768', '#7fb4e6'], u); haze(c, w, h, [[0, '#4b2d7200'], [0.55, '#5a346f22'], [0.85, '#7a416e88'], [1, '#2a1a4acc']]);
    },
    (c, w, h, u, L) => {
      const R = seeded(23), base = h * 0.86; let x = -30 * u, i = 0;
      while (x < w + 20) {
        const bw = (104 + R() * 70) * u, bh = (150 + R() * 165) * u, top = base - bh, col = i & 1 ? '#271b50' : '#2e2059';
        c.fillStyle = col; c.fillRect(x, top, bw, h); c.fillStyle = '#3d2c70'; c.fillRect(x, top, bw, 5 * u); c.fillStyle = '#1f1543'; c.fillRect(x, top + 5 * u, 7 * u, h);
        if (i % 3 === 0) { c.fillStyle = '#1f1543'; const tx = x + bw * 0.6, ty = top; c.fillRect(tx - 13 * u, ty - 20 * u, 2.6 * u, 20 * u); c.fillRect(tx + 11 * u, ty - 20 * u, 2.6 * u, 20 * u); box(c, tx - 17 * u, ty - 44 * u, 34 * u, 26 * u, 4 * u, '#2a1d55'); c.beginPath(); c.moveTo(tx - 20 * u, ty - 43 * u); c.lineTo(tx, ty - 57 * u); c.lineTo(tx + 20 * u, ty - 43 * u); c.fillStyle = '#3d2c70'; c.fill(); }
        else if (i % 3 === 1) { c.beginPath(); c.moveTo(x - 9 * u, top + 2 * u); c.quadraticCurveTo(x + bw * 0.2, top - 6 * u, x + bw * 0.5, top - 30 * u); c.quadraticCurveTo(x + bw * 0.8, top - 6 * u, x + bw + 9 * u, top + 2 * u); c.fillStyle = '#3a2a6c'; c.fill(); }
        for (let yy = top + 26 * u; yy < base - 20 * u; yy += 36 * u) for (let k = 0; k < 3; k++) { const wx = x + bw * (0.2 + k * 0.27), lit = R(); c.fillStyle = lit > 0.62 ? '#c97d50' : lit > 0.5 ? '#4f6fa8' : '#1e1542'; c.globalAlpha = lit > 0.5 ? 0.62 : 1; box(c, wx, yy, 15 * u, 19 * u, 3 * u, c.fillStyle); c.globalAlpha = 1; if (lit > 0.5) { c.fillStyle = '#271b50'; c.fillRect(wx + 6.5 * u, yy, 2 * u, 19 * u); } c.fillStyle = '#3d2c70'; c.fillRect(wx - 2 * u, yy + 19 * u, 19 * u, 3 * u); }
        const cols = ['#ff6f91', '#57d6d0', '#ffb14a', '#b98bff']; if (i % 2 === 0) { const nx = x + bw * (0.3 + R() * 0.4), ny = top + (62 + R() * 40) * u; neon(c, nx, ny, 0.72 * u, i / 2 + 1, cols[(i / 2) % 4], cols[(i / 2 + 1) % 4]); L.push([nx, ny, 66 * u, cols[(i / 2) % 4], i * 3.1, 1]); }
        x += bw + (R() > 0.6 ? 16 * u : 0); i++;
      }
      c.fillStyle = '#1a1238'; c.fillRect(w * 0.5 - 2.5 * u, h * 0.2, 5 * u, h); box(c, w * 0.5 - 13 * u, h * 0.21, 26 * u, 4 * u, 2 * u, '#1a1238'); lampString(c, -10, h * 0.18, w * 0.5 - 11 * u, h * 0.22, 56 * u, 7, 9 * u, ['#ff8f4a', '#ffbf5a'], L); lampString(c, w * 0.5 + 11 * u, h * 0.22, w + 10, h * 0.16, 60 * u, 7, 9 * u, ['#ffbf5a', '#ff7a5a'], L);
      haze(c, w, h, [[0, '#2a1f5a22'], [0.5, '#41296644'], [0.86, '#633a6eaa'], [1, '#2a1a4aee']]);
    },
    (c, w, h, u, L) => {
      const R = seeded(37), y = h * 0.8; let i = 0;
      c.fillStyle = '#17102f'; c.fillRect(0, y + 74 * u, w, h);
      for (let x = -40 * u; x < w; x += 206 * u, i++) {
        const sw = 180 * u, t = y - (i % 2) * 14 * u, A = ['#5b2c58', '#2f3a6c', '#6a3a4a'][i % 3], B = '#2a1c4c';
        c.fillStyle = '#1b1238'; c.fillRect(x + 6 * u, t + 10 * u, sw - 12 * u, h); softDisc(c, x + sw / 2, t + 48 * u, 84 * u, '#e07f3c', 0.42);
        c.fillStyle = '#1b1238'; c.fillRect(x + 8 * u, t + 66 * u, sw - 16 * u, h); c.fillStyle = '#38265f'; c.fillRect(x + 2 * u, t + 62 * u, sw - 4 * u, 6 * u);
        for (let k = 0; k < 4; k++) { const bx = x + (32 + k * 34) * u, bh = (12 + R() * 16) * u; box(c, bx, t + 62 * u - bh, 17 * u, bh, 4 * u, '#241845'); }
        for (let k = 0; k < 9; k++) { const sx = x + k * sw / 9, s2 = sw / 9; c.fillStyle = k & 1 ? B : A; c.beginPath(); c.moveTo(mix(x + 14 * u, x + sw - 14 * u, k / 9), t - 22 * u); c.lineTo(mix(x + 14 * u, x + sw - 14 * u, (k + 1) / 9), t - 22 * u); c.lineTo(sx + s2, t + 12 * u); c.arc(sx + s2 / 2, t + 12 * u, s2 / 2, 0, PI); c.lineTo(sx, t + 12 * u); c.closePath(); c.fill(); }
        c.fillStyle = '#4d3878'; c.fillRect(x + 13 * u, t - 25 * u, sw - 26 * u, 4 * u);
        paperLamp(c, x + 12 * u, t + 34 * u, 9 * u, '#ff9a4a', L, 0.8); paperLamp(c, x + sw - 12 * u, t + 34 * u, 9 * u, '#ff9a4a', L, 0.8);
        if (i === 1) { c.fillStyle = '#140d2b'; const cx = x + 60 * u, cy = t - 25 * u; c.beginPath(); c.ellipse(cx, cy - 7 * u, 15 * u, 8 * u, 0, 0, TAU); c.fill(); c.beginPath(); c.arc(cx + 14 * u, cy - 11 * u, 6.6 * u, 0, TAU); c.moveTo(cx + 9 * u, cy - 14 * u); c.lineTo(cx + 9.5 * u, cy - 23 * u); c.lineTo(cx + 14 * u, cy - 17 * u); c.lineTo(cx + 19 * u, cy - 23 * u); c.lineTo(cx + 20 * u, cy - 13 * u); c.fill(); c.beginPath(); c.moveTo(cx - 13 * u, cy - 5 * u); c.quadraticCurveTo(cx - 28 * u, cy + 2 * u, cx - 24 * u, cy + 16 * u); c.lineWidth = 4 * u; c.lineCap = 'round'; c.strokeStyle = '#140d2b'; c.stroke(); }
      }
      haze(c, w, h, [[0, '#2a1a4a00'], [0.7, '#2a1a4a22'], [1, '#150d2eee']]);
    },
  ],
  ferry: [
    (c, w, h, u, L) => {
      const R = seeded(5), hz = h * 0.6; tint(c, w, h, [[0, '#0c1236'], [0.3, '#1a2460'], [0.5, '#3b3a80'], [0.595, '#7a5488'], [0.602, '#26305f'], [0.72, '#1a2352'], [1, '#0c1130']]);
      stars(c, R, w, hz * 0.8, 90); const mx = w * 0.34, my = h * 0.27;
      softDisc(c, mx, my, 190 * u, '#ffd9a8', 0.36); oval(c, mx, my, 33 * u, 33 * u, '#b39ca8'); c.globalAlpha = 0.3; oval(c, mx + 9 * u, my - 8 * u, 9 * u, 8 * u, '#7f7098'); oval(c, mx - 13 * u, my + 8 * u, 7 * u, 6 * u, '#7f7098'); oval(c, mx + 10 * u, my + 15 * u, 5 * u, 4 * u, '#7f7098'); c.globalAlpha = 1;
      clouds(c, R, w, h * 0.16, h * 0.5, 15, '#c7a6e6', u);
      for (let k = 0; k < 2; k++) { c.beginPath(); c.moveTo(0, hz); for (let x = 0; x <= w + 30 * u; x += 30 * u) c.lineTo(x, hz - (26 - k * 14 + Math.sin(x * 0.011 / u + k * 2) * 18 + Math.sin(x * 0.029 / u) * 8) * u); c.lineTo(w, hz); c.closePath(); c.fillStyle = k ? '#2b2b62' : '#3b3674'; c.fill(); }
      for (let i = 0; i < w / (7 * u); i++) { const x = R() * w, cc = ['#ffb768', '#ff8f6a', '#8fd0ff'][i % 3]; c.globalAlpha = 0.5; oval(c, x, hz - (2 + R() * 13) * u, 1.3 * u, 1.3 * u, cc); c.globalAlpha = 0.14; c.fillStyle = cc; c.fillRect(x - 0.8 * u, hz + 2 * u, 1.6 * u, (10 + R() * 34) * u); } c.globalAlpha = 1;
      for (let i = 0; i < 26; i++) { const k = i / 26, ww = (10 + k * 60 * R() + 12) * u; c.globalAlpha = 0.24 * (1 - k * 0.6); box(c, mx - ww / 2 + (R() - 0.5) * 26 * u * k, hz + 4 * u + k * h * 0.38, ww, 2.6 * u, 1.3 * u, '#ffdcae'); } c.globalAlpha = 1;
    },
    (c, w, h, u, L) => {
      const hz = h * 0.6, deck = hz - 36 * u, A = w * 0.16, B = w * 0.86; c.strokeStyle = '#1b1f4e'; c.fillStyle = '#1b1f4e';
      c.fillRect(0, deck, w, 7 * u); for (const x of [A, B]) { c.fillRect(x - 6 * u, deck - 118 * u, 5 * u, 160 * u); c.fillRect(x + 5 * u, deck - 118 * u, 5 * u, 160 * u); for (let k = 0; k < 4; k++) c.fillRect(x - 6 * u, deck - (112 - k * 32) * u, 16 * u, 4 * u); softDisc(c, x + 2 * u, deck - 124 * u, 26 * u, '#ff6a5a', 0.7); L.push([x + 2 * u, deck - 124 * u, 20 * u, '#ff6a5a', x, 1]); }
      const cab = k => deck - 6 * u - 108 * u * (2 * k - 1) ** 2; c.beginPath(); for (let i = 0; i <= 40; i++) { const k = i / 40; c.lineTo(mix(A, B, k), cab(k)); } c.moveTo(A, cab(0)); c.lineTo(A - 260 * u, deck); c.moveTo(B, cab(1)); c.lineTo(B + 260 * u, deck); c.lineWidth = 3 * u; c.stroke();
      c.beginPath(); for (let i = 1; i < 26; i++) { const k = i / 26; c.moveTo(mix(A, B, k), cab(k)); c.lineTo(mix(A, B, k), deck); } c.lineWidth = 1 * u; c.stroke();
      for (let i = 0; i <= 26; i++) { const k = i / 26; softDisc(c, mix(A, B, k), cab(k), 8 * u, '#ffcf84', 0.7); oval(c, mix(A, B, k), cab(k), 1.7 * u, 1.7 * u, '#ffe0a6'); }
      const boat = (x, y, s, col, lamp) => { c.save(); c.translate(x, y); c.scale(s, s); c.globalAlpha = 0.35; box(c, -52, 14, 104, 5, 2, '#0c1130'); c.globalAlpha = 1; c.beginPath(); c.moveTo(-62, -8); c.quadraticCurveTo(-50, 16, -34, 16); c.lineTo(38, 16); c.quadraticCurveTo(56, 12, 66, -14); c.lineTo(48, -4); c.closePath(); c.fillStyle = col; c.fill(); box(c, -30, -26, 56, 22, 4, '#2c2a62'); box(c, -36, -32, 68, 7, 3, '#43397c'); for (let k = 0; k < 3; k++) box(c, -23 + k * 16, -20, 9, 9, 2, '#d99255'); c.restore(); paperLamp(c, x + 46 * s, y - 24 * s, 7 * s, lamp, L, 0.8); };
      boat(w * 0.63, hz + 30 * u, 0.75 * u, '#232659', '#ff9a4a'); boat(w * 0.12, hz + 56 * u, 1.05 * u, '#1e2150', '#ffc25a');
      haze(c, w, h, [[0, '#2f3a7a22'], [0.6, '#43407c66'], [1, '#141a44aa']]);
    },
    (c, w, h, u, L) => {
      for (let k = 0; k < 3; k++) { const y = h * (0.8 + k * 0.065); c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w + 20 * u; x += 12 * u) c.lineTo(x, y + Math.sin(x * 0.026 / u + k * 2.1) * 6 * u + Math.sin(x * 0.061 / u + k) * 2.6 * u); c.lineTo(w, h); c.closePath(); c.fillStyle = ['#1c2656', '#151d47', '#0f1538'][k]; c.fill(); c.strokeStyle = ['#4c5fa2', '#3c4d8e', '#2e3c78'][k]; c.globalAlpha = 0.5; c.lineWidth = 1.8 * u; c.stroke(); c.globalAlpha = 1; }
      const pier = (x, d) => { c.fillStyle = '#121436'; for (let k = 0; k < 3; k++) { const px = x + d * k * 34 * u; box(c, px - 6 * u, h * 0.62 + k * 14 * u, 12 * u, h, 4 * u, '#141638'); c.fillStyle = '#2b2d62'; c.fillRect(px - 6 * u, h * 0.62 + k * 14 * u, 12 * u, 4 * u); } c.beginPath(); c.moveTo(x, h * 0.65); c.quadraticCurveTo(x + d * 17 * u, h * 0.7, x + d * 34 * u, h * 0.66); c.quadraticCurveTo(x + d * 51 * u, h * 0.72, x + d * 68 * u, h * 0.69); c.lineWidth = 2.6 * u; c.strokeStyle = '#2b2d62'; c.stroke(); paperLamp(c, x, h * 0.62 - 12 * u, 11 * u, '#ff9a4a', L, 0.8); };
      pier(w * 0.13, 1); pier(w * 0.885, -1);
    },
  ],
  wok: [
    (c, w, h, u, L) => {
      const R = seeded(8); tint(c, w, h, [[0, '#1d1238'], [0.4, '#34204f'], [0.72, '#552b52'], [1, '#2a163a']]);
      const s = 44 * u; for (let y = 0, r = 0; y < h * 0.8; y += s * 0.62, r++) for (let x = -(r & 1) * s / 2; x < w; x += s) { const k = R(); c.globalAlpha = 0.05 + k * 0.1; box(c, x + 1.5 * u, y + 1.5 * u, s - 3 * u, s * 0.62 - 3 * u, 4 * u, k > 0.86 ? '#ff9a7a' : k > 0.5 ? '#8f6bb8' : '#5b4590'); } c.globalAlpha = 1;
      const wx = w * 0.24, wy = h * 0.34, r = 84 * u; oval(c, wx, wy, r + 11 * u, r + 11 * u, '#211440'); oval(c, wx, wy, r + 5 * u, r + 5 * u, '#5a3d7c');
      c.save(); c.beginPath(); c.arc(wx, wy, r, 0, TAU); c.clip(); c.translate(wx - r, wy - r); tint(c, r * 2, r * 2, [[0, '#121640'], [0.6, '#2f2f74'], [1, '#6a4582']]); stars(c, R, r * 2, r * 1.6, 22); softDisc(c, r * 1.3, r * 0.66, 70 * u, '#ffdba8', 0.4); oval(c, r * 1.3, r * 0.66, 17 * u, 17 * u, '#b9a0a6'); skyline(c, R, r * 2, r * 2.05, 30, 78, 26, '#221c50', ['#ffb768', '#8fd0ff'], u); c.restore();
      c.fillStyle = '#211440'; c.fillRect(wx - 3 * u, wy - r, 6 * u, r * 2); c.fillRect(wx - r, wy - 3 * u, r * 2, 6 * u);
      const hx = w * 0.72; c.fillStyle = '#291a48'; c.fillRect(hx - 40 * u, 0, 80 * u, h * 0.16); c.beginPath(); c.moveTo(hx - 44 * u, h * 0.14); c.lineTo(hx + 44 * u, h * 0.14); c.lineTo(hx + 130 * u, h * 0.34); c.lineTo(hx - 130 * u, h * 0.34); c.closePath(); c.fillStyle = '#3a2862'; c.fill(); c.beginPath(); c.moveTo(hx - 44 * u, h * 0.14); c.lineTo(hx - 10 * u, h * 0.14); c.lineTo(hx - 50 * u, h * 0.34); c.lineTo(hx - 130 * u, h * 0.34); c.closePath(); c.fillStyle = '#2c1d50'; c.fill(); box(c, hx - 136 * u, h * 0.335, 272 * u, 13 * u, 4 * u, '#573f86');
      c.beginPath(); c.moveTo(hx - 110 * u, h * 0.36); c.lineTo(hx + 110 * u, h * 0.36); c.lineTo(hx + 210 * u, h); c.lineTo(hx - 210 * u, h); c.closePath(); const g = c.createLinearGradient(0, h * 0.36, 0, h * 0.95); g.addColorStop(0, '#ffb86a30'); g.addColorStop(1, '#ffb86a00'); c.fillStyle = g; c.fill();
      haze(c, w, h, [[0, '#1d123866'], [0.3, '#34204f00'], [0.7, '#5c2f5433'], [1, '#241336cc']]);
    },
    (c, w, h, u, L) => {
      const R = seeded(19), D = '#25173f', M = '#3b2660', H = '#6a4d8f';
      const shelf = (x, y, n) => { box(c, x, y, n * 38 * u, 8 * u, 3 * u, '#4b2f58'); c.fillStyle = '#7a5272'; c.fillRect(x + 2 * u, y, n * 38 * u - 4 * u, 2 * u); c.fillStyle = D; c.fillRect(x + 14 * u, y + 8 * u, 5 * u, 16 * u); c.fillRect(x + n * 38 * u - 20 * u, y + 8 * u, 5 * u, 16 * u);
        for (let i = 0; i < n; i++) { const jx = x + (8 + i * 37) * u, k = Math.floor(R() * 3), jh = (26 + R() * 16) * u; if (k === 0) { for (let j = 0; j < 4; j++) { c.beginPath(); c.moveTo(jx, y - (8 + j * 6) * u); c.quadraticCurveTo(jx + 13 * u, y + (6 - j * 6) * u, jx + 26 * u, y - (8 + j * 6) * u); c.closePath(); c.fillStyle = j & 1 ? M : '#5d4384'; c.fill(); } } else { const cc = ['#7a3a55', '#37558a', '#7d5a3e', '#4c3b86'][Math.floor(R() * 4)]; box(c, jx + 2 * u, y - jh, 22 * u, jh, 5 * u, cc); c.globalAlpha = 0.35; box(c, jx + 17 * u, y - jh + 5 * u, 3.4 * u, jh - 10 * u, 2 * u, '#ffd9b0'); c.globalAlpha = 1; box(c, jx + 4 * u, y - jh - 6 * u, 18 * u, 7 * u, 2 * u, H); } } };
      shelf(w * 0.4, h * 0.5, 4); shelf(-8 * u, h * 0.62, 4); shelf(w * 0.86, h * 0.58, 5);
      const steamer = (x, y, n) => { for (let i = 0; i < n; i++) { box(c, x, y - (i + 1) * 21 * u, 70 * u, 20 * u, 4 * u, '#6d4650'); box(c, x, y - (i + 1) * 21 * u, 70 * u, 5 * u, 2 * u, '#94664f'); box(c, x, y - (i + 1) * 21 * u + 14 * u, 70 * u, 6 * u, 2 * u, '#4d2f42'); } c.beginPath(); c.moveTo(x, y - n * 21 * u); c.quadraticCurveTo(x + 35 * u, y - (n * 21 + 26) * u, x + 70 * u, y - n * 21 * u); c.fillStyle = '#7d5352'; c.fill(); };
      steamer(w * 0.075, h * 0.62, 3); steamer(w * 0.905, h * 0.58, 2);
      const ry = h * 0.17; c.fillStyle = '#573f86'; c.fillRect(0, ry, w, 5 * u); c.fillStyle = D; c.fillRect(0, ry + 5 * u, w, 2 * u);
      for (let x = 26 * u, i = 0; x < w; x += (62 + R() * 26) * u, i++) {
        const l = (34 + R() * 24) * u, y = ry + l, sw = i % 4; c.lineWidth = 5 * u; c.lineCap = 'round'; c.strokeStyle = M; c.beginPath(); c.moveTo(x, ry); c.lineTo(x, y); c.stroke(); c.lineWidth = 1.6 * u; c.strokeStyle = H; c.beginPath(); c.moveTo(x + 1.5 * u, ry + 6 * u); c.lineTo(x + 1.5 * u, y); c.stroke();
        if (sw === 0) { oval(c, x, y + 21 * u, 24 * u, 24 * u, M); oval(c, x + 1 * u, y + 22 * u, 19 * u, 19 * u, D); c.beginPath(); c.arc(x, y + 21 * u, 22 * u, -1.1, 0.4); c.strokeStyle = H; c.lineWidth = 2 * u; c.stroke(); }
        else if (sw === 1) { c.beginPath(); c.arc(x, y + 4 * u, 13 * u, 0, PI); c.closePath(); c.fillStyle = M; c.fill(); c.strokeStyle = H; c.lineWidth = 2 * u; c.stroke(); }
        else if (sw === 2) { c.lineWidth = 1.7 * u; c.strokeStyle = H; for (let k = -2; k <= 2; k++) { c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + k * 10 * u, y + 12 * u, x + k * 8 * u, y + 34 * u, x, y + 38 * u); c.stroke(); } }
        else { c.beginPath(); rr(c, x - 12 * u, y, 24 * u, 32 * u, 4 * u); c.fillStyle = M; c.fill(); c.fillStyle = H; c.fillRect(x + 8 * u, y + 3 * u, 4 * u, 26 * u); }
      }
      haze(c, w, h, [[0, '#2a183f55'], [0.5, '#42275566'], [1, '#2a163aee']]);
    },
    (c, w, h, u, L) => {
      const y = h * 0.83; c.fillStyle = '#170d2a'; c.fillRect(0, y + 26 * u, w, h); c.fillStyle = '#3c2652'; c.fillRect(0, y + 26 * u, w, 5 * u);
      for (const [x, s] of [[w * 0.13, 1], [w * 0.87, 1.15]]) {
        softDisc(c, x, y + 10 * u, 130 * u * s, '#ff7a34', 0.4); c.save(); c.translate(x, y); c.scale(u * s, u * s);
        c.beginPath(); c.moveTo(-88, -36); c.quadraticCurveTo(-60, 22, 0, 22); c.quadraticCurveTo(60, 22, 88, -36); c.closePath(); c.fillStyle = '#1b1130'; c.fill(); box(c, -94, -42, 188, 9, 4, '#4a3162'); c.beginPath(); c.arc(-98, -32, 11, 0, TAU); c.moveTo(109, -32); c.arc(98, -32, 11, 0, TAU); c.lineWidth = 6; c.strokeStyle = '#2b1b45'; c.stroke();
        c.beginPath(); c.moveTo(-74, -20); c.quadraticCurveTo(-48, 14, -8, 16); c.lineWidth = 5; c.strokeStyle = '#a34a34'; c.globalAlpha = 0.6; c.stroke(); c.globalAlpha = 1; box(c, -46, 22, 92, 10, 3, '#0f081f'); c.restore();
        L.push([x, y + 22 * u, 90 * u * s, '#ff7a34', x]);
      }
      haze(c, w, h, [[0, '#2a163a00'], [0.8, '#2a163a11'], [1, '#130a24ee']]);
    },
  ],
};
const DEPTH = [0.045, 0.14, 0.3], SPARE = 1.26;
const EMPTY = { awning: [0, 0.12, 0.62], ferry: [0, 0.2, 0.55], wok: [0, 0.14, 0.62] };       // share of each layer above its first paint, not worth blitting
const scenes = [];
function sceneFor(id, w, h, px) {
  let s = scenes.find(k => k.id === id && k.w === w && k.h === h && k.px === px);
  if (s) return s;
  const W = Math.ceil(w * SPARE), H = Math.ceil(h * SPARE), u = H / 490;
  s = { id, w, h, px, W, H, u, layers: PAINT[id].map((paint, i) => { const cv = document.createElement('canvas'), top = Math.floor(H * EMPTY[id][i]); cv.width = W * px; cv.height = (H - top) * px; const c = cv.getContext('2d', { alpha: i > 0 }), lights = []; c.scale(px, px); c.translate(0, -top); paint(c, W, H, u, lights); return { cv, lights, top }; }) };
  scenes.unshift(s);
  while (scenes.length > 2) for (const l of scenes.pop().layers) l.cv.width = l.cv.height = 1;    // free old sizes at once, phones are short on memory
  return s;
}

export function drawBackdrop(ctx, stageId, o) {
  const c = ctx, t = o.time || 0, w = Math.max(1, Math.round(o.w)), h = Math.max(1, Math.round(o.h)), z = o.zoom || 0.6;
  const m = c.getTransform ? c.getTransform() : null, px = m && m.a > 1.2 ? 1.5 : 1, S = sceneFor(stageId, w, h, px);
  c.save();
  for (let i = 0; i < 3; i++) {
    const L = S.layers[i], d = DEPTH[i], k = 1 + clamp((z - 0.4) * d * 0.9, 0, 0.4), W = S.W * k, H = S.H * k;
    const x = (w - W) / 2 - clamp((o.camX || 0) * z * d, (w - W) / 2, (W - w) / 2), y = (h - H) / 2 - clamp(((o.camY || 0) + 120) * z * d, (h - H) / 2, (H - h) / 2);
    c.drawImage(L.cv, x, y + L.top * k, W, H - L.top * k);
    for (const l of L.lights) {
      const lx = x + l[0] * k, ly = y + l[1] * k, r = l[2] * k; if (lx < -r || lx > w + r || ly < -r || ly > h + r) continue;
      const f = Math.sin(t * 2.3 + l[4]) * Math.sin(t * 3.7 + l[4] * 2.1);
      glow(c, lx, ly, r, l[3], l[5] ? 0.2 + 0.12 * f - (hash(Math.floor(t * 9) + l[4]) > 0.95 ? 0.18 : 0) : 0.3 + 0.13 * f);
    }
    const u = S.u;
    if (stageId === 'ferry' && i < 2 && i === 0) {          // glints sliding on the water
      c.fillStyle = '#b9c6ff';
      for (let j = 0; j < 30; j++) { const v = hash(j), yy = y + H * (0.62 + 0.36 * v), xx = x + ((hash(j + 40) * W + t * (5 + v * 13) * u) % W), a = Math.sin(t * (1.2 + v) + j * 1.9); if (a <= 0) continue; c.globalAlpha = a * 0.3; const l = (7 + v * 26) * u; c.fillRect(xx - l / 2, yy, l, 1.6 * u); }
      c.globalAlpha = 1;
    }
    if (stageId !== 'ferry' && i === 1) for (let j = 0; j < 7; j++) {       // steam climbing between the stalls
      const v = (t * (0.045 + 0.02 * hash(j)) + hash(j + 3)) % 1, xx = x + W * (0.08 + j * 0.14) + Math.sin(t * 0.7 + j * 2 + v * 4) * 14 * u;
      puff(c, xx, y + H * (0.86 - v * 0.42), (22 + v * 58) * u, stageId === 'wok' ? '#d9a0b8' : '#a98bd0', 0.2 * Math.sin(v * PI));
    }
    if (stageId === 'wok' && i === 2) for (const [fx, s] of [[0.13, 1], [0.87, 1.15]]) for (let j = -2; j <= 2; j++) {
      const hh = (20 + 9 * Math.sin(t * 9 + j * 2 + fx * 9)) * u * s; flame(c, x + W * fx + j * 17 * u * s, y + H * 0.83 + 27 * u, 14 * u * s, hh, Math.sin(t * 7 + j) * 4 * u); c.globalAlpha = 0.5; c.fillStyle = j & 1 ? '#ff9a3c' : '#d9502c'; c.fill(); c.globalAlpha = 1;
    }
    if (stageId === 'awning' && i === 0) { c.fillStyle = '#ffffff'; for (let j = 0; j < 6; j++) { const a = Math.sin(t * 1.4 + j * 2.3); if (a > 0) { c.globalAlpha = a * 0.4; c.fillRect(x + W * hash(j + 60), y + H * 0.34 * hash(j + 70), 2 * u, 2 * u); } } c.globalAlpha = 1; }
  }
  c.restore();
}

// ---------------------------------------------------------------- platforms
// Every platform is painted once at 2x and blitted. The bright lip starts exactly at the surface and is exactly as wide.
const PAD = 60, TOPPAD = 50, DENS = 2;
function edge(c, w, a, b) { c.fillStyle = a; c.fillRect(-w / 2, 0, w, 5); c.fillStyle = b; c.fillRect(-w / 2, 5, w, 3); }
function frame(c, x, y, w, h, r) { c.beginPath(); rr(c, x, y, w, h, r); c.lineWidth = 4.4; c.strokeStyle = INK; c.stroke(); }
function legs(c, xs, y, w, col) { for (const x of xs) { const g = c.createLinearGradient(0, y, 0, y + 100); g.addColorStop(0, col); g.addColorStop(1, col + '00'); c.fillStyle = g; c.fillRect(x - w / 2, y, w, 100); } }
function cords(c, xs, len) { for (const x of xs) { const g = c.createLinearGradient(0, 0, 0, -len); g.addColorStop(0, '#c9a8d8aa'); g.addColorStop(1, '#c9a8d800'); c.fillStyle = g; c.fillRect(x - 1.1, -len, 2.2, len); } }
function valance(c, x0, x1, y, h, n, cols, shade) {
  const s = (x1 - x0) / n;
  for (let i = 0; i < n; i++) { const x = x0 + i * s; c.beginPath(); c.moveTo(x, y); c.lineTo(x + s, y); c.lineTo(x + s, y + h - s * 0.4); c.quadraticCurveTo(x + s, y + h, x + s / 2, y + h); c.quadraticCurveTo(x, y + h, x, y + h - s * 0.4); c.closePath(); c.lineWidth = 4; c.strokeStyle = INK; c.stroke(); }
  for (let i = 0; i < n; i++) { const x = x0 + i * s; c.beginPath(); c.moveTo(x, y); c.lineTo(x + s, y); c.lineTo(x + s, y + h - s * 0.4); c.quadraticCurveTo(x + s, y + h, x + s / 2, y + h); c.quadraticCurveTo(x, y + h, x, y + h - s * 0.4); c.closePath(); c.fillStyle = cols[i % 2]; c.fill(); }
  c.fillStyle = shade; c.globalAlpha = 0.32; c.fillRect(x0, y, x1 - x0, h * 0.28); c.globalAlpha = 1;
}
const DECK = {
  awning(c, w, h, i) {
    const l = -w / 2;
    if (h) {
      legs(c, [l + 60, -l - 60, l + 250, -l - 250], h - 4, 20, '#3a285f');
      frame(c, l, 0, w, 50, 5); box(c, l, 0, w, 50, 5, '#33427f');
      for (let r = 0; r < 2; r++) for (let k = 0, s = w / 33; k < 33; k++) { const x = l + k * s, y = 7 + r * 15; c.beginPath(); c.moveTo(x + 0.8, y); c.lineTo(x + s - 0.8, y); c.lineTo(x + s - 0.8, y + 8); c.quadraticCurveTo(x + s / 2, y + 21, x + 0.8, y + 8); c.closePath(); c.fillStyle = r ? '#3d5096' : '#4e66b4'; c.fill(); c.fillStyle = r ? '#5068b4' : '#7189d6'; c.fillRect(x + 4, y + 2, 3, 8); }
      box(c, l, 40, w, 10, 2, '#8a3f58'); c.fillStyle = '#b75f6a'; c.fillRect(l, 40, w, 3); valance(c, l + 5, -l - 5, 50, 22, 34, ['#d9504f', '#f0d3b0'], '#3a1838');
    } else {
      cords(c, [l + 10, -l - 10], TOPPAD); valance(c, l + 2, -l - 2, 7, 21, Math.round(w / 21) | 1, i === 3 ? ['#e8a23c', '#fbe7c4'] : i === 1 ? ['#c94f7e', '#fbdfe0'] : ['#2f9a94', '#e2f4e6'], '#3a1838'); frame(c, l, 0, w, 8, 3);
    }
    edge(c, w, '#fff0bd', '#d08a4c');
  },
  ferry(c, w, h) {
    const l = -w / 2;
    if (h) {
      const g = c.createLinearGradient(0, h, 0, h + 80); g.addColorStop(0, '#1c2450cc'); g.addColorStop(1, '#1c245000'); c.fillStyle = g; c.beginPath(); c.moveTo(l + 14, h - 2); c.lineTo(-l - 14, h - 2); c.lineTo(-l - 110, h + 80); c.lineTo(l + 110, h + 80); c.fill();
      c.fillStyle = '#4c4a86'; for (let x = l + 22; x < -l - 10; x += 42) if (Math.abs(x) > 60) c.fillRect(x, -24, 3, 24); c.fillRect(l + 22, -25, w / 2 - 82, 3); c.fillRect(63, -25, w / 2 - 82, 3);
      frame(c, l, 0, w, h, 9); box(c, l, 0, w, h, 9, '#24717c'); c.fillStyle = '#1b5766'; c.fillRect(l, 37, w, 11); c.fillStyle = '#efe0c0'; c.fillRect(l, 15, w, 4); c.fillStyle = '#358b92'; c.fillRect(l, 19, w, 3);
      c.beginPath(); rr(c, l, 46, w, 14, 9); c.fillStyle = '#b8434a'; c.fill(); c.fillRect(l, 46, w, 5); c.fillStyle = '#d9666000'; c.fillStyle = '#d96a60'; c.fillRect(l + 2, 46, w - 4, 2.4);
      for (let k = 0; k < 9; k++) { const x = l + 40 + k * (w - 80) / 8; if (k % 4 === 2) { oval(c, x, 34, 10.5, 10.5, INK); c.beginPath(); c.arc(x, 34, 6.6, 0, TAU); c.lineWidth = 4.6; c.strokeStyle = '#f6ead2'; c.stroke(); c.strokeStyle = '#e2564f'; for (let a = 0; a < 4; a++) { c.beginPath(); c.arc(x, 34, 6.6, a * PI / 2, a * PI / 2 + 0.7); c.stroke(); } } else { oval(c, x, 33, 8.2, 8.2, INK); oval(c, x, 33, 6, 6, '#f2a950'); oval(c, x - 1, 31.6, 3, 2.6, '#ffe3a0'); } }
      c.fillStyle = '#b06a3c'; c.fillRect(l, 6, w, 9); c.fillStyle = '#7f4529'; for (let x = l + 32; x < -l; x += 32) c.fillRect(x, 6, 2, 9);
    } else {
      cords(c, [l + 8, -l - 8], TOPPAD); for (const x of [l + 26, -l - 26]) { softDisc(c, x, 30, 34, '#ffb14a', 0.5); line(c, x, 12, x, 20, 2.5, INK); oval(c, x, 30, 13.4, 11.6, INK); oval(c, x, 30, 11, 9.4, '#ff9a4a'); oval(c, x + 1.5, 31, 6, 6, '#ffdc86'); c.fillStyle = '#7c2a5c'; c.fillRect(x - 5, 18.6, 10, 3.4); c.fillRect(x - 4.4, 38, 8.8, 3); }
      frame(c, l, 0, w, 15, 4); box(c, l, 0, w, 15, 4, '#b06a3c'); c.fillStyle = '#7f4529'; c.fillRect(l + 2, 11.5, w - 4, 3.5); for (let x = l + 28; x < -l; x += 28) c.fillRect(x, 6, 2, 9); c.fillStyle = '#efe0c0'; c.fillRect(l + 22, 5, 8, 10); c.fillRect(-l - 30, 5, 8, 10);
    }
    edge(c, w, '#fff0bd', '#cf8a4f');
  },
  wok(c, w, h) {
    const l = -w / 2;
    if (h) {
      legs(c, [l + 40, -l - 40], h - 4, 30, '#33214f'); frame(c, l, 0, w, h, 8); box(c, l, 0, w, h, 8, '#4a3566'); c.fillStyle = '#8fa3c6'; c.fillRect(l, 5, w, 13); c.fillStyle = '#5f7197'; c.fillRect(l, 15, w, 4); c.fillStyle = '#35244f'; c.beginPath(); rr(c, l + 6, 66, w - 12, 9, 4); c.fill();
      for (const x of [-120, 0, 120]) { box(c, x - 46, 28, 92, 32, 7, '#2a1a40'); softDisc(c, x, 46, 48, '#ff7a34', 0.75); for (let k = -3; k <= 3; k++) { flame(c, x + k * 11, 56, 8, 14 + (k & 1) * 4, 0); c.fillStyle = '#ff9238'; c.fill(); flame(c, x + k * 11, 56, 4, 8, 0); c.fillStyle = '#ffe07a'; c.fill(); } c.lineWidth = 3; c.strokeStyle = '#6b5490'; for (let k = -1; k <= 1; k++) { c.beginPath(); c.moveTo(x + k * 24, 29); c.lineTo(x + k * 24, 59); c.stroke(); } c.beginPath(); rr(c, x - 46, 28, 92, 32, 7); c.lineWidth = 3; c.strokeStyle = '#201232'; c.stroke(); }
      for (const [x, a] of [[l + 72, 0.6], [l + 152, -0.5], [-l - 152, 0.3], [-l - 72, -0.8]]) { oval(c, x, 44, 13, 13, INK); oval(c, x, 44, 10.4, 10.4, '#f0dfc6'); oval(c, x - 1, 42.4, 7, 6.4, '#fff8ea'); line(c, x, 44, x + Math.sin(a) * 8, 44 - Math.cos(a) * 8, 3, '#d9504f'); }
      for (const x of STAGES.wok.vents.xs) { const vw = STAGES.wok.vents.w; box(c, x - vw / 2, 5, vw, 13, 3, '#1c1130'); c.fillStyle = '#c4d3ea'; for (let k = 1; k < 8; k++) c.fillRect(x - vw / 2 + k * vw / 8 - 1.6, 5, 3.2, 12); }
      edge(c, w, '#eef8ff', '#a9bddb'); for (const x of STAGES.wok.vents.xs) { const vw = STAGES.wok.vents.w; c.fillStyle = '#ffb14a'; c.fillRect(x - vw / 2, 0, vw, 5); c.fillStyle = '#3a1f2e'; for (let k = 0; k < 6; k++) { const bx = x - vw / 2 + 4 + k * 12; c.beginPath(); c.moveTo(bx, 5); c.lineTo(bx + 5, 0); c.lineTo(bx + 10, 0); c.lineTo(bx + 5, 5); c.fill(); } }
    } else {
      cords(c, [l + 14, -l - 14], TOPPAD); frame(c, l, 0, w, 20, 8); box(c, l, 0, w, 20, 8, '#c98d52'); c.fillStyle = '#9a6034'; c.beginPath(); rr(c, l, 14, w, 6, 6); c.fill(); c.lineWidth = 1.6; c.strokeStyle = '#a86d3d'; for (let k = 0; k < 6; k++) { const x = l + 18 + k * 36; c.beginPath(); c.moveTo(x, 10); c.quadraticCurveTo(x + 14, 7.6, x + 27, 11); c.stroke(); } oval(c, -l - 13, 12, 4.4, 3.6, INK);
      edge(c, w, '#fff0c8', '#e0ab6c');
    }
  },
};

export function drawStage(ctx, stageId, plats, o) {
  const c = ctx, t = o.time || 0;
  c.save();
  for (let i = 0; i < plats.length; i++) {
    const q = plats[i], w = q.w + PAD * 2, h = TOPPAD + (q.solid ? 190 : 70);
    const s = sprite('deck' + stageId + i, w * DENS, h * DENS, b => { b.scale(DENS, DENS); b.translate(w / 2, TOPPAD); b.lineJoin = b.lineCap = 'round'; DECK[stageId](b, q.w, q.solid ? q.h : 0, i); });
    c.drawImage(s, q.x - w / 2, q.y - TOPPAD, w, h);
    if (stageId === 'awning' && q.solid) for (let k = 0; k < 13; k++) { const x = q.x - q.w / 2 + 35 + k * (q.w - 70) / 12, f = 0.75 + 0.25 * Math.sin(t * 3 + k * 1.9); glow(c, x, q.y + 45, 17, '#ffc45e', 0.55 * f); oval(c, x, q.y + 45, 3.6, 3.6, '#fff0bd'); }
    if (stageId === 'ferry' && !q.solid) for (const x of [-q.w / 2 + 26, q.w / 2 - 26]) glow(c, q.x + x, q.y + 30, 30, '#ffb14a', 0.35 + 0.12 * Math.sin(t * 4 + x));
    if (stageId === 'wok' && q.solid) for (const x of [-120, 0, 120]) glow(c, q.x + x, q.y + 46, 52, '#ff8a3c', 0.28 + 0.14 * Math.sin(t * 8 + x));
  }
  const V = STAGES[stageId].vents;
  if (V && o.vent) for (const x of V.xs) drawVent(c, x, V.w, V.height, t, o.vent);
  c.restore();
}
function drawVent(c, x, w, h, t, phase) {
  const l = x - w / 2;
  if (phase === 1) {
    const p = 0.5 + 0.5 * Math.sin(t * 22);
    glow(c, x, -4, w * 0.95, '#ff5a2a', 0.65 + 0.35 * p); c.fillStyle = p > 0.5 ? '#fff3b0' : '#ff5a2a'; c.fillRect(l, 0, w, 6);
    c.globalAlpha = 0.16 + 0.12 * p; c.fillStyle = '#ff7a34'; c.fillRect(l, -h, w, h); c.globalAlpha = 0.95;
    c.strokeStyle = '#ffd24a'; c.lineWidth = 3.4; c.setLineDash([13, 10]); c.lineDashOffset = t * 90; c.beginPath(); c.moveTo(l + 2, 0); c.lineTo(l + 2, -h); c.moveTo(l + w - 2, 0); c.lineTo(l + w - 2, -h); c.stroke(); c.setLineDash([]);
    for (let i = 0; i < 4; i++) { const y = -18 - ((t * 120 + i * h / 4) % (h - 14)), a = 1 - Math.abs(y) / h; c.beginPath(); c.moveTo(x - 20, y + 11); c.lineTo(x, y - 7); c.lineTo(x + 20, y + 11); c.lineJoin = 'miter'; c.globalAlpha = 0.35 + a * 0.65; c.lineWidth = 12; c.strokeStyle = INK; c.stroke(); c.lineWidth = 7; c.strokeStyle = '#ffd24a'; c.stroke(); }
    c.globalAlpha = 1; for (let i = 0; i < 3; i++) { const k = (t * 2 + i / 3) % 1; puff(c, l + w * (0.2 + 0.3 * i), -k * 34, 9 + k * 9, '#ffffff', 0.7 * (1 - k)); }
  } else {
    const g = store.get('ventGrad') || (() => { const n = c.createLinearGradient(0, 0, 0, -h); n.addColorStop(0, '#ffffffee'); n.addColorStop(0.5, '#dff3ffbb'); n.addColorStop(1, '#dff3ff00'); store.set('ventGrad', n); return n; })();
    glow(c, x, 0, w, '#ffb070', 0.9); c.beginPath(); c.moveTo(l + 5, 2); c.quadraticCurveTo(l + 7, -h * 0.6, l - 9, -h); c.lineTo(l + w + 9, -h); c.quadraticCurveTo(l + w - 7, -h * 0.6, l + w - 5, 2); c.closePath(); c.fillStyle = g; c.fill();
    for (let i = 0; i < 9; i++) { const k = (t * 2.3 + i / 9) % 1; puff(c, x + Math.sin(i * 2.4 + t * 9) * w * (0.16 + 0.22 * k), -k * h * 1.02, 19 + k * 22, '#ffffff', 0.85 * (1 - k * 0.8)); }
    c.lineWidth = 4; c.strokeStyle = '#ffffff'; for (let i = 0; i < 4; i++) { const k = (t * 3.4 + i * 0.27) % 1, sx = l + 10 + i * (w - 20) / 3; c.globalAlpha = 1 - k; line(c, sx, -k * h, sx, -k * h - 34, 4, '#ffffff'); } c.globalAlpha = 1;
  }
}

// ---------------------------------------------------------------- particles
const CAP = 220;
export function createFx() {
  const parts = [], pool = [];
  const fx = { shake: 0, on, step, drawBehind: c => paint(c, 1), draw: c => paint(c, 0), clear() { while (parts.length) pool.push(parts.pop()); fx.shake = 0; } };
  // k kind, l life, d delay, b drawn behind the fighters, gr growth, g gravity, dr drag, c colour, c2 second colour
  function add(k, x, y, o) {
    if (parts.length >= CAP) pool.push(parts.shift());
    const p = pool.pop() || {};
    p.k = k; p.x = x; p.y = y; p.vx = o.vx || 0; p.vy = o.vy || 0; p.l = p.max = o.l || 20; p.d = o.d || 0; p.r = o.r || 5; p.gr = o.gr || 0; p.g = o.g || 0; p.dr = o.dr || 1; p.a = o.a ?? Math.random() * TAU; p.va = o.va || 0; p.b = o.b ? 1 : 0; p.c = o.c || '#ffffff'; p.c2 = o.c2 || p.c;
    parts.push(p); return p;
  }
  const rnd = (a, b) => a + Math.random() * (b - a);
  function burst(k, n, x, y, v0, v1, o, a0 = 0, a1 = TAU) { for (let i = 0; i < n; i++) { const a = rnd(a0, a1), v = rnd(v0, v1); add(k, x, y, { ...o, vx: Math.cos(a) * v + (o.px || 0), vy: Math.sin(a) * v + (o.py || 0), r: (o.r || 5) * rnd(0.7, 1.3), l: Math.round((o.l || 20) * rnd(0.75, 1.25)) }); } }
  const dust = (x, y, n, s) => { for (let i = 0; i < n; i++) { const d = i & 1 ? 1 : -1; add('puff', x + d * rnd(4, 14), y - 3, { vx: d * rnd(1, 3.4) * s, vy: -rnd(0.1, 1), dr: 0.88, r: rnd(4, 8) * s, gr: 0.22, l: Math.round(rnd(14, 24)), c: '#e9d9f2', b: 1 }); } };

  function on(ev, s) {
    const p = ev.i >= 0 && s && s.p ? s.p[ev.i] : null, ch = p ? p.ch : 'wick', E = EL[ch], x = ev.x, y = ev.y;
    switch (ev.k) {
      case 'jump': dust(x, y, 6, 1); break;
      case 'airjump': add('ring', x, y, { r: 9, gr: 2, l: 15, c: E.b, a: 0.35, b: 1 }); burst('puff', 5, x, y, 0.6, 2, { r: 5, gr: 0.1, l: 15, c: E.b, b: 1 }, 0.3, PI - 0.3); break;
      case 'land': dust(x, y, ev.v > 11 ? 12 : ev.v > 7 ? 8 : 4, ev.v > 11 ? 1.6 : 1); if (ev.v > 11) { add('ring', x, y, { r: 14, gr: 3.4, l: 13, c: '#fff0d8', a: 0.26, b: 1 }); fx.shake = Math.max(fx.shake, 3); } break;
      case 'charge': add('ring', x, y - 30, { r: 46, gr: -2.6, l: 14, c: E.b, a: 1 }); break;
      case 'dodge': { const F = FIGHTERS[ch], dx = p ? p.vx : 0, dy = p && !p.on ? p.vy : 0; for (let i = 0; i < 3; i++) add('ghost', x + dx * i * 2.4, y + dy * i * 2.4 - F.h / 2, { r: F.hw * 1.05, gr: F.h / 2, l: 15, d: i * 2, c: E.b, b: 1, a: 0 }); dust(x, y, 4, 0.8); break; }
      case 'mantle': dust(x, y, 3, 0.7); burst('glint', 3, x, y - 30, 0.5, 1.6, { r: 5, l: 16, c: '#ffffff' }); break;
      case 'spawn': add('ring', x, y, { r: 12, gr: 3.6, l: 20, c: E.b, a: 0.4 }); burst('glint', 10, x, y - 30, 1.4, 4.4, { r: 8, dr: 0.92, l: 28, c: E.b, c2: '#ffffff' }); break;
      case 'shoot': if (ev.s === 'pick') burst('spark', 6, x, y, 3, 7, { r: 3, dr: 0.86, l: 10, c: E.b, px: (p ? p.face : 1) * 4 }); else burst(ev.s === 'ember' ? 'flame' : 'dot', 6, x, y, 1.4, 4, { r: ev.s === 'ember' ? 7 : 4, dr: 0.92, g: ev.s === 'ember' ? -0.05 : 0.2, l: 18, c: E.a, c2: E.b, px: (p ? p.face : 1) * 2 }); break;
      case 'special': special(ev, p, E, ch); break;
      case 'fizzle': if (ev.s === 'pearl') burst('dot', 5, x, y, 1, 3.4, { r: 4, g: 0.24, l: 20, c: '#6d38b8', c2: '#e6ccff' }); else if (ev.s === 'pick') burst('spark', 5, x, y, 1.5, 4, { r: 2.6, dr: 0.88, l: 11, c: '#ffe2a8' }); else burst('puff', 6, x, y, 0.6, 2.4, { r: 6, gr: 0.2, dr: 0.92, l: 18, c: ev.s === 'ember' ? '#ffb13d' : '#e6ccff' }); break;
      case 'bounce': add('ring', x, y + 10, { r: 6, gr: 1.6, l: 11, c: '#e6ccff', a: 0.36 }); burst('dot', 3, x, y + 10, 1, 2.4, { r: 2.4, g: 0.2, l: 14, c: '#b57bff', c2: '#e6ccff' }, PI, TAU); break;
      case 'vent': burst('puff', 7, x, y - 10, 1, 3.6, { r: 9, gr: 0.5, dr: 0.93, l: 22, c: '#ffffff', py: -3 }); break;
      case 'pickup': { const c = PICK_GLOW[ev.n] || '#ffffff'; add('ring', x, y, { r: 8, gr: 3, l: 18, c, a: 1 }); burst('glint', 12, x, y, 1.6, 4.6, { r: 8, dr: 0.92, l: 28, c, c2: '#ffffff', g: -0.02 }); burst(ev.n === 1 ? 'flame' : 'bub', 6, x, y, 0.8, 2, { r: 6, l: 30, g: -0.06, c, c2: '#ffffff' }); break; }
      case 'hit': hit(ev, s); break;
      case 'ko': ko(ev, s, E, ch); break;
      case 'go': break;
      case 'over': if (p) for (let i = 0; i < 40; i++) add(i % 4 ? 'confetti' : 'glint', p.x + rnd(-170, 170), p.y - rnd(190, 330), { vx: rnd(-0.8, 0.8), vy: rnd(0.5, 2), g: 0.03, dr: 0.99, va: rnd(-0.25, 0.25), r: rnd(4, 7), l: Math.round(rnd(70, 130)), d: i, c: ['#ffd24a', '#ff6f9d', '#5fe6ff', '#8bf0a0'][i & 3], c2: '#ffffff' }); break;
    }
  }
  function special(ev, p, E, ch) {
    const { x, y, mv } = ev, f = p ? p.face : 1, m = FIGHTERS[ch].moves[mv];
    if (mv === 'spU') { add('ring', x, y, { r: 10, gr: 3.2, l: 18, d: m.s, c: E.b, a: 0.3, b: 1 }); burst(ch === 'wick' ? 'flame' : ch === 'tapi' ? 'bub' : 'puff', 9, x, y - 4, 1.4, 4.4, { r: 8, dr: 0.93, l: 24, d: m.s, c: E.a, c2: E.b, b: 1 }, 0.1, PI - 0.1); }
    else if (mv === 'spS') { add('ring', x - f * 6, y - 28, { r: 10, gr: 2.6, l: 15, d: m.s, c: E.b, a: 1, b: 1 }); burst(ch === 'wick' ? 'flame' : 'puff', 7, x - f * 12, y - 14, 1, 4, { r: 8, gr: 0.1, dr: 0.92, l: 22, d: m.s, c: ch === 'wick' ? E.a : E.b, c2: E.b, b: 1, px: -f * 3 }); }
    else if (mv === 'spN') { for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; add('dot', x + Math.cos(a) * 46, y - 32 + Math.sin(a) * 46, { vx: -Math.cos(a) * 2.9, vy: -Math.sin(a) * 2.9, r: 3.4, l: 14, c: E.a, c2: E.c }); } if (ch === 'dumple') { add('ring', x, y - 32, { r: 40, gr: 5.4, l: 14, d: m.s, c: '#ffffff', a: 1 }); burst('puff', 16, x, y - 32, 4, 8, { r: 13, gr: 0.4, dr: 0.88, l: 26, d: m.s, c: '#fff1dc' }); } }
  }
  function hit(ev, s) {
    const { x, y, kb } = ev, v = s.p[ev.i], a = ev.a >= 0 ? s.p[ev.a] : null, E = EL[a ? a.ch : 'wick'], big = clamp(kb / 22, 0.22, 1.35), size = 17 + big * 25;
    if (ev.arm) { add('ring', x, y, { r: 12, gr: 2.2, l: 12, c: '#ffffff', a: 1 }); burst('spark', 5, x, y, 3, 6, { r: 3, dr: 0.85, l: 10, c: '#fff1dc' }); return; }
    add('star', x, y, { r: size, l: Math.round(8 + big * 6), c: E.a, c2: '#ffffff', a: rnd(0, TAU), va: 0.03 });
    if (kb > 9) add('ring', x, y, { r: size * 0.6, gr: 3 + big * 4, l: 11, c: '#ffffff', a: 1 });
    const dir = Math.atan2(v.vy, v.vx), n = Math.round(4 + big * 9);
    burst('spark', n, x, y, 4 + big * 3, 8 + big * 9, { r: 3 + big * 1.6, dr: 0.87, l: 13 + big * 6, c: E.b, c2: '#ffffff' }, dir - 1, dir + 1);
    burst(a && a.ch === 'wick' ? 'flame' : 'dot', Math.round(2 + big * 6), x, y, 2, 4 + big * 5, { r: 4 + big * 2, g: 0.2, dr: 0.97, l: 22 + big * 8, c: EL[v.ch].a, c2: EL[v.ch].b });
    if (kb > 13) {                                      // trail laid along the flight the launch is about to take
      const F = FIGHTERS[v.ch]; let px = v.x, py = v.y - F.h / 2, vx = v.vx, vy = v.vy; const m = Math.min(28, Math.round(kb * 1.1));
      for (let i = 0; i < m; i++) { vx *= 0.978; if (vy < 0) vy *= 0.985; vy = Math.min(14, vy + F.grav); px += vx; py += vy; if (kb > 20 || i % 2 === 0) add('puff', px + rnd(-3, 3), py + rnd(-3, 3), { d: v.stop + i, l: 20, r: 10 + big * 7 - i * 0.2, gr: 0.1, c: kb > 20 ? (i & 1 ? '#ffc766' : '#ff7a3c') : '#e9ddf5', b: 1 }); }
    }
    fx.shake = Math.min(15, Math.max(fx.shake, 1.2 + kb * 0.34));
  }
  function ko(ev, s, E, ch) {
    const b = STAGES[s.stage].blast, { x, y } = ev, dl = Math.abs(x - b.l), dr = Math.abs(b.r - x), dt = Math.abs(y - b.t), db = Math.abs(b.b - y), m = Math.min(dl, dr, dt, db);
    const ang = m === dl ? 0 : m === dr ? PI : m === dt ? PI / 2 : -PI / 2;
    add('beam', x, y, { r: 92, gr: 620, l: 46, c: E.d, c2: E.a, a: ang, b: 1 }); add('beam', x, y, { r: 50, gr: 520, l: 38, c: E.b, c2: '#ffffff', a: ang, b: 1 });
    add('star', x, y, { r: 120, l: 22, c: E.a, c2: '#ffffff', a: 0.2, va: 0.03 }); for (let i = 0; i < 3; i++) add('ring', x, y, { r: 24, gr: 9 - i * 2, l: 26 + i * 5, d: i * 4, c: i & 1 ? '#ffffff' : E.b, a: 1 });
    burst('dot', 20, x, y, 6, 20, { r: 9, g: 0.22, dr: 0.965, l: 52, c: E.a, c2: E.c }, ang - 0.62, ang + 0.62); burst('glint', 10, x, y, 5, 16, { r: 13, dr: 0.95, l: 46, c: E.b, c2: '#ffffff' }, ang - 0.8, ang + 0.8); burst('puff', 12, x, y, 3, 11, { r: 22, gr: 0.5, dr: 0.94, l: 42, c: E.b, b: 1 }, ang - 0.9, ang + 0.9);
    fx.shake = 18;
  }
  function step() {
    fx.shake = fx.shake < 0.12 ? 0 : fx.shake * 0.87;
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i]; if (p.d > 0) { p.d--; continue; }
      p.vx *= p.dr; p.vy = p.vy * p.dr + p.g; p.x += p.vx; p.y += p.vy; p.a += p.va; if (p.k !== 'beam' && p.k !== 'ghost') p.r = Math.max(0.2, p.r + p.gr); p.l--;
      if (p.l <= 0) { pool.push(p); parts[i] = parts[parts.length - 1]; parts.pop(); i--; }
    }
  }
  function paint(c, behind) {
    if (!parts.length) return;
    c.save(); c.lineCap = c.lineJoin = 'round';
    for (const p of parts) {
      if (p.b !== behind || p.d > 0) continue;
      const k = p.l / p.max, r = p.r;                    // k runs 1 -> 0
      switch (p.k) {
        case 'puff': c.globalAlpha = Math.min(1, k * 1.5) * 0.72; oval(c, p.x, p.y, r * (0.5 + k * 0.5), r * (0.5 + k * 0.5), p.c); break;
        case 'dot': { const s = r * Math.min(1, k * 2.4); c.globalAlpha = 1; oval(c, p.x, p.y, s + 1.9, s + 1.9, INK); oval(c, p.x, p.y, s, s, p.c); oval(c, p.x - s * 0.3, p.y - s * 0.3, s * 0.42, s * 0.42, p.c2); break; }
        case 'spark': c.globalAlpha = Math.min(1, k * 2); line(c, p.x, p.y, p.x - p.vx * 2.4, p.y - p.vy * 2.4, r * k + 0.6, p.c); break;
        case 'star': { const g = outBack(clamp((1 - k) * 3.4 + 0.35, 0, 1)) * (k < 0.35 ? 0.5 + k * 1.43 : 1), a = p.a; c.globalAlpha = 1; spiky(c, p.x, p.y, r * g + 3.4, 8, 0.44, a, INK); spiky(c, p.x, p.y, r * g, 8, 0.42, a, p.c); spiky(c, p.x, p.y, r * g * 0.7, 8, 0.42, a, '#fff3b8'); spiky(c, p.x, p.y, r * g * 0.42, 8, 0.5, a, p.c2); break; }
        case 'ring': c.globalAlpha = Math.min(1, k * 1.6); c.beginPath(); c.ellipse(p.x, p.y, r, r * Math.min(1, p.a), 0, 0, TAU); c.lineWidth = 1 + 6 * k; c.strokeStyle = p.c; c.stroke(); break;
        case 'flame': { const s = r * (0.35 + k * 0.65); c.globalAlpha = Math.min(1, k * 2); flame(c, p.x, p.y + s, s * 1.5, s * 2.5, -p.vx * 1.6); c.fillStyle = p.c; c.fill(); flame(c, p.x, p.y + s, s * 0.8, s * 1.4, -p.vx); c.fillStyle = p.c2; c.fill(); break; }
        case 'bub': c.globalAlpha = Math.min(1, k * 2); c.beginPath(); c.arc(p.x, p.y, r, 0, TAU); c.lineWidth = 2; c.strokeStyle = p.c2; c.stroke(); break;
        case 'glint': c.globalAlpha = 1; spiky(c, p.x, p.y, r * Math.sin(Math.min(1, k * 1.1) * PI * 0.92 + 0.15) + 0.5, 4, 0.26, p.va ? p.a : 0, k > 0.6 ? p.c2 : p.c); break;
        case 'confetti': c.globalAlpha = Math.min(1, k * 3); c.save(); c.translate(p.x, p.y); c.rotate(p.a); c.scale(1, Math.sin(p.l * 0.17)); c.fillStyle = p.c; c.fillRect(-r, -r * 0.55, r * 2, r * 1.1); c.restore(); break;
        case 'ghost': { c.globalAlpha = 0.5 * k; c.beginPath(); rr(c, p.x - r, p.y - p.gr, r * 2, p.gr * 2, r * 0.9); c.fillStyle = p.c; c.fill(); break; }
        case 'beam': {                                    // a fan of shards thrown back into the arena
          const e = 1 - (1 - k) ** 3, out = 1 - k ** 5; c.save(); c.translate(p.x, p.y); c.rotate(p.a); c.globalAlpha = Math.min(1, k * 1.8) * 0.92;
          for (let i = -2; i <= 2; i++) { const L = p.gr * out * (1 - Math.abs(i) * 0.17), wd = r * e * (0.5 - Math.abs(i) * 0.07), an = i * 0.17; c.beginPath(); c.moveTo(-40, 0); c.lineTo(Math.cos(an) * L * 0.5 - Math.sin(an) * wd, Math.sin(an) * L * 0.5 + Math.cos(an) * wd); c.lineTo(Math.cos(an) * L, Math.sin(an) * L); c.lineTo(Math.cos(an) * L * 0.5 + Math.sin(an) * wd, Math.sin(an) * L * 0.5 - Math.cos(an) * wd); c.closePath(); c.fillStyle = i & 1 ? p.c2 : p.c; c.fill(); }
          c.restore(); break;
        }
      }
    }
    c.restore();
  }
  return fx;
}
