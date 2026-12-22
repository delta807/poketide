// Sprite sheets in poketide's layout (8 direction rows, one column per frame).
// node sheets.mjs <creature> <outDir> [Anim,Anim...]   Writes <Anim>.png, portrait.png and <Anim>.json (geometry).
// DIRS=1 in the environment draws one row only, to check poses.
import fs from 'node:fs'; import { open, save } from './open.mjs';
const [, , name, out, only] = process.argv, dirs = (process.env.DIRS || '0,1,2,3,4,5,6,7').split(',').map(Number); const { b, p } = await open(); fs.mkdirSync(out, { recursive: true });
await p.evaluate(name => {
  const c = Cast[name], sp = c.sprite; Studio.load(c); const PITCH = 30, F = sp.box, cy = Math.round(F * .72);
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), pal = Object.values(c.mats).flatMap(m => m.ramp.map(hex)), ink = hex(c.ink);
  const pose = (a, i) => { if (a.pose) return a.pose(i / a.d.length); const k = { ...sp.base, ...a.keys[i] };
    if (a.feet) { const z = k.z || 0; k.feet = [[0, z > .1 ? .05 : 0, z * .9 + .05], [0, 0, z * .7], [0, 0, z * .35 - .05], [0, 0, z * .2 - .10]]; }
    if (a.splay) { const s = a.splay * Math.min(1, -(k.y || 0) / .4); k.feet = [[.35 * s, 0, .3 * s], [-.35 * s, 0, .25 * s], [.35 * s, 0, -.3 * s], [-.3 * s, 0, -.3 * s]]; } return c.rig(k); };
  const paint = (cv, px, w, h, X, Y) => { const g = cv.getContext('2d'), im = g.createImageData(w, h); for (let i = 0; i < w * h; i++) { const v = px[i]; if (v === 255) continue; const q = v === 254 ? ink : pal[v]; im.data.set([q[0], q[1], q[2], 255], i * 4); } g.putImageData(im, X, Y); };
  window.sheet = (anim, dirs) => {
    const a = c.anims[anim], n = a.d.length, fr = []; let x0 = F, x1 = 0, y0 = F, y1 = 0;
    const cam = { pitch: PITCH, halfH: F / 2 / sp.ppu, target: [0, (cy - F / 2) / sp.ppu / Math.cos(PITCH * Math.PI / 180), 0], dist: 9, far: 9, gap: sp.gap || .26 };
    for (let r = 0; r < 8; r++) for (let i = 0; i < n; i++) { const px = dirs.includes(r) ? Studio.sprite(pose(a, i), { ...cam, yaw: r * Math.PI / 4 }, F, F, 4) : new Uint8Array(F * F).fill(255); fr.push(px);
      for (let y = 0; y < F; y++) for (let x = 0; x < F; x++) if (px[y * F + x] !== 255) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
    const half = Math.ceil((Math.max(F / 2 - x0, x1 + 1 - F / 2) + 1) / 4) * 4, w = Math.min(F, half * 2), top = Math.max(0, y0 - 1), h = Math.min(F - top, Math.ceil((y1 + 2 - top) / 8) * 8);
    const cv = document.createElement('canvas'); cv.width = w * n; cv.height = h * 8;
    fr.forEach((px, k) => { const o = new Uint8Array(w * h).fill(255); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) o[y * w + x] = px[(y + top) * F + x + F / 2 - w / 2]; paint(cv, o, w, h, (k % n) * w, Math.floor(k / n) * h); });
    return { url: cv.toDataURL('image/png'), clipped: x0 === 0 || y0 === 0 || x1 === F - 1 || y1 === F - 1, meta: { w, h, n, r: 8, d: a.d, ax: w / 2 - .5, ay: cy - top - .5 } };
  };
  window.portrait = () => { const [x, y, z, H, bg] = sp.head, px = Studio.sprite(c.anims.Idle.pose(0), { pitch: 8, yaw: .55, halfH: H, target: [x + z * Math.sin(.55), y, z * Math.cos(.55)], dist: 9, far: 9, gap: .15 }, 40, 40, 6);
    const cv = document.createElement('canvas'); cv.width = cv.height = 40; const o = document.createElement('canvas'); o.width = o.height = 40; paint(o, px, 40, 40, 0, 0); const g = cv.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, 40, 40); g.drawImage(o, 0, 0); return cv.toDataURL('image/png'); };
}, name);
const list = only ? only.split(',') : await p.evaluate(n => Object.keys(Cast[n].anims), name);
for (const a of list) { const t = Date.now(), r = await p.evaluate(([a, d]) => sheet(a, d), [a, dirs]); save(`${out}/${a}.png`, r.url); fs.writeFileSync(`${out}/${a}.json`, JSON.stringify(r.meta)); console.log(name, a, JSON.stringify(r.meta), r.clipped ? 'CLIPPED' : '', Date.now() - t + 'ms'); }
if (!only || only.includes('Idle')) save(`${out}/portrait.png`, await p.evaluate(() => portrait()));
await b.close();
