// node test/stage.browser.mjs <page url> <out dir>   Needs playwright and Chrome.
// Drives the real page with its clock stepped by hand: plays every puppet's two moves, then a long
// random match, and checks that what is on stage always ends up matching the table.
import { createRequire } from 'node:module';
import { writeFileSync, mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright');
const [, , url, out = '.'] = process.argv; mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' });
let bad = 0; const open = async (w, h) => { const p = await b.newPage({ viewport: { width: w, height: h } }); p.on('pageerror', e => { bad++; console.log('PAGE ERROR', e.stack); }); p.on('console', m => { if (m.type() === 'error' && !/Failed to load/.test(m.text())) { bad++; console.log('CONSOLE', m.text()); } }); await p.addInitScript(() => { window.requestAnimationFrame = () => 0; }); await p.goto(url); await p.waitForTimeout(300); await p.evaluate(() => { window.flush = async (each, dt = 16) => { let n = 0; do { PR.stage.step(dt); for (let i = 0; i < 6; i++) await null; if (each) each(n); n++; } while (PR.debug.busy && n < 4000); if (n >= 4000) throw new Error('animation never finished'); return n; }; }); return p; };
const moves = async () => { const p = await open(390, 700); const r = await p.evaluate(async () => {
  const sheet = document.createElement('canvas'), W = 200, H = 280; sheet.width = W * 12; sheet.height = H * 6; const g = sheet.getContext('2d'), cv = document.getElementById('stage'), times = []; let col = 0;
  await flush(); document.querySelector('[data-do=start]').click(); await flush();
  for (const id of Object.keys(PR.CREATURES)) for (const big of [false, true]) {
    const s = PR.debug.s; for (const S of s.sides) { S.front = null; S.bench = []; } PR.debug.act({ t: 'enter', side: 0, puppet: id, hp: 90 }); PR.debug.act({ t: 'enter', side: 1, puppet: 'morel', hp: 300 }); await flush();
    PR.debug.act({ t: 'attack', uid: s.sides[0].front.uid, dmg: 30, big, targets: [s.sides[1].front.uid] }); const f = []; const n = await flush(k => { if (k % 12 === 0) f.push(createImageBitmap(cv)); });
    times.push(`${id} ${big ? 'big' : 'quick'} ${(n * .016).toFixed(1)}s`);
    if (big) { const all = await Promise.all(f), from = 5; for (let i = 0; i < 6; i++) g.drawImage(all[Math.min(all.length - 1, from + Math.round(i * (all.length - from - 6) / 5))], cv.width * 0, cv.height * .2, cv.width, cv.height * .8, col * W, i * H, W, H); col++; }
  }
  return { times, pic: sheet.toDataURL('image/jpeg', .8) }; });
  writeFileSync(out + '/moves.jpg', Buffer.from(r.pic.split(',')[1], 'base64')); console.log(r.times.join('\n')); };
const soak = async (w, h, seed) => { const p = await open(w, h); console.log(await p.evaluate(async seed => {
  let x = seed; const R = n => (x = (x * 1103515245 + 12345) & 0x7fffffff, (x >> 9) % n), P = Object.keys(PR.CREATURES); await flush(); document.querySelector('[data-do=start]').click(); await flush(); const seen = {};
  for (let i = 0; i < 110; i++) {
    const s = PR.debug.s, all = PR.everyone(s), any = all[R(all.length || 1)], k = R(11); let a = null;
    if (k < 3 || all.length < 3) { const side = R(2); if (PR.hasRoom(s, side)) a = { t: 'enter', side, puppet: P[R(12)], hp: 30 + R(20) * 10 }; }
    else if (k < 6) { const side = PR.find(s, any.uid).side, foes = [s.sides[1 - side].front, ...s.sides[1 - side].bench].filter(Boolean).slice(0, 1 + R(3)); if (foes.length) { const dmg = R(12) * 10; a = { t: 'attack', uid: any.uid, dmg, targets: foes.map(f => f.uid), big: PR.isBig(foes[0], dmg) }; } }
    else a = [{ t: 'heal', uid: any.uid, n: 20 }, { t: 'state', uid: any.uid, state: Object.keys(PR.STATES)[R(4)] }, { t: 'swap', uid: any.uid }, { t: 'grow', uid: any.uid, puppet: P[R(12)], hp: 100 }, { t: 'card', side: R(2), id: Object.keys(PR.CARDS)[R(6)] }][k - 6] || { t: 'turn' };
    if (!a) continue; seen[a.t] = (seen[a.t] || 0) + 1; PR.debug.act(a); if (R(3)) await flush(null, 40);
    if (R(9) === 0) { const u = document.querySelector('[data-do=undo]'); u && u.click(); seen.undo = (seen.undo || 0) + 1; }
    const e = document.getElementById('sheet'); if (!e.hidden) e.querySelector('[data-do=close]').click();
  }
  await flush(null, 40); const live = PR.everyone(PR.debug.s).map(c => c.uid + ':' + c.hp).sort().join(), shown = PR.stage.shown().map(a => a.uid + ':' + a.hp).sort().join();
  if (live !== shown) throw new Error('stage and table differ\n' + live + '\n' + shown);
  const t = performance.now(); for (let i = 0; i < 60; i++) PR.stage.step(16); document.getElementById('stage').getContext('2d').getImageData(0, 0, 1, 1); const ms = (performance.now() - t) / 60;
  if (!seen.attack) throw new Error('the random match never attacked');
  return JSON.stringify(seen) + ` matched, ${PR.everyone(PR.debug.s).length} creatures, ${ms.toFixed(1)} ms a frame without a GPU`;
}, seed)); };
const res = await Promise.allSettled([moves(), soak(390, 844, 11), soak(844, 390, 22), soak(1180, 820, 33)]);
for (const r of res) if (r.status === 'rejected') { bad++; console.log('FAILED', r.reason.message); }
await b.close(); console.log(bad ? bad + ' problems' : 'all good'); process.exit(bad ? 1 : 0);
