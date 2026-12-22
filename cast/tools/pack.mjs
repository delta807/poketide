// Installs finished sheets: node pack.mjs <dir made by sheets.mjs, one folder per creature>
// Copies PNGs to assets/pokemon/<id>/ and writes js/data/cast.js (geometry + species data).
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), from = process.argv[2];
const SPECIES = JSON.parse(fs.readFileSync(REPO + '/cast/species.json'));
const ANIMS = ['Idle', 'Walk', 'Attack', 'Shoot', 'Charge', 'Hurt', 'Faint'], meta = {}, dex = [];
for (const s of SPECIES) {
  const src = `${from}/${s.id}`; if (!fs.existsSync(`${src}/Faint.png`)) { console.log('skipped, no sheets:', s.id); continue; }
  const dst = `${REPO}/assets/pokemon/${s.dex}`; fs.mkdirSync(dst, { recursive: true });
  for (const f of [...ANIMS, 'portrait']) fs.copyFileSync(`${src}/${f}.png`, `${dst}/${f}.png`);
  meta[s.dex] = { s: s.shadow, a: Object.fromEntries(ANIMS.map(a => [a, JSON.parse(fs.readFileSync(`${src}/${a}.json`))])) };
  const { id, shadow, ...d } = s; dex.push(d);
}
fs.writeFileSync(REPO + '/js/data/cast.js', `/* Original creatures drawn for this fork (cast/README.md). Written by cast/tools/pack.mjs.
   Load after sprites-meta.js. Sprites work at once through G.Sprites; nothing spawns or joins the gacha until G.addCast() runs. */
Object.assign(G.SPRITE_META, {
${Object.entries(meta).map(([k, v]) => `  ${k}: ${JSON.stringify(v)}`).join(',\n')}
});
G.CAST = [
${dex.map(d => '  ' + JSON.stringify(d)).join(',\n')}
];
/* Makes the cast ordinary species. Call it before pokedex.js data is first read, or from a mode of your own. */
G.addCast = () => { for (const c of G.CAST) if (!G.DEX_BY[c.dex]) { G.DEX.push(c); G.DEX_BY[c.dex] = c; } };
`); console.log('packed', dex.map(d => d.name).join(', '));
