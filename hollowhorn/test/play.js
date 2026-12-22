/* Opens the real page as a phone, taps the real buttons and takes pictures. node test/play.js 844x390 name */
const { chromium } = require('playwright');
(async () => {
  const [w, h] = process.argv[2].split('x').map(Number), n = process.argv[3], url = process.argv[4] || 'http://127.0.0.1:8000/hollowhorn/';
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }), p = await c.newPage();
  p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => m.type() === 'error' && console.log('console', m.text()));
  const shot = s => p.screenshot({ path: `/tmp/shots/${n}-${s}.jpg`, type: 'jpeg', quality: 80, scale: 'css' });
  p.on('response', r => r.status() >= 400 && console.log(r.status(), r.url())); await p.goto(url); await p.waitForTimeout(1500); await shot('title');
  await p.tap('[data-act=help]'); await p.waitForTimeout(200); await shot('help'); await p.tap('[data-act=back]');
  await p.tap('[data-go=casual]'); await p.waitForTimeout(400);
  const x0 = await p.evaluate(() => HH.debug.S.player.x), cdp = await c.newCDPSession(p), z = await p.locator('#base').boundingBox(), cx = z.x + z.width / 2, cy = z.y + z.height / 2;
  const J = await p.locator('#bJump').boundingBox(), jp = { x: J.x + J.width / 2, y: J.y + J.height / 2, id: 2 }, T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
  await T('touchStart', [{ x: cx, y: cy, id: 1 }]); await T('touchMove', [{ x: cx + 40, y: cy, id: 1 }]); await p.waitForTimeout(500);
  const x1 = await p.evaluate(() => HH.debug.S.player.x); await T('touchStart', [{ x: cx + 40, y: cy, id: 1 }, jp]);
  const y = await p.evaluate(async () => { let m = 0; for (let i = 0; i < 40; i++) { await new Promise(requestAnimationFrame); m = Math.max(m, HH.debug.S.player.y); } return m; }); await T('touchEnd', []);
  await p.tap('#bHit'); await p.waitForTimeout(60); await shot('play'); console.log(n, 'moved', x0.toFixed(1), '->', x1.toFixed(1), 'jump height', y.toFixed(1));
  await p.waitForFunction(() => HH.debug.S.marks.length, null, { timeout: 20000 }); await p.waitForTimeout(500); await shot('warn');
  await p.tap('#pause'); await p.waitForTimeout(200); await shot('pause'); await p.tap('[data-act=resume]');
  await p.evaluate(() => { HH.debug.S.player.hp = 1; HH.debug.S.player.inv = 0; HH.debug.S.titan.hands.forEach(h => 0); }); 
  await p.waitForFunction(() => document.body.dataset.screen === 'lose', null, { timeout: 60000 }).then(() => shot('lose')).catch(() => console.log('no lose'));
  await p.tap('[data-act=quit]:visible'); await p.tap('[data-go=casual]'); await p.waitForTimeout(300);
  await p.evaluate(() => { const S = HH.debug.S; S.phase = 3; S.titan.hp = 30; S.titan.guard = 5; S.lanterns.push({ state: 'back', t: 0.4, from: [0, 5, 0], x: 0, y: 5, z: 0 }); });
  await p.waitForFunction(() => document.body.dataset.screen === 'win', null, { timeout: 60000 }).then(() => p.waitForTimeout(300)).then(() => shot('win')).catch(() => console.log('no win'));
  await b.close();
})();
