const { chromium } = require('playwright');
(async () => {
  const list = JSON.parse(process.argv[2]), [w, h] = (process.argv[3] || '844x390').split('x').map(Number);
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: w, height: h } }); p.on('console', m => console.log(m.text())); p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto('file://' + __dirname + '/shot.html');
  for (const [name, o] of Object.entries(list)) { console.log(name, await p.evaluate(o => shot(o), o)); await p.screenshot({ path: `/tmp/shots/${name}.png` }); }
  await b.close();
})();
