// Opens headless Chromium with the studio and every creature loaded.
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export async function open() {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage(); p.on('console', m => console.log(m.text())); p.setDefaultTimeout(0);
  await p.addScriptTag({ path: ROOT + '/tools/studio.js' });
  for (const f of fs.readdirSync(ROOT + '/creatures')) await p.addScriptTag({ path: ROOT + '/creatures/' + f });
  return { b, p };
}
export const save = (f, url) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64')); };
