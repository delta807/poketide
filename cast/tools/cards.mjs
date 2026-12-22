// Picture cards for people: node cards.mjs <outDir>. Reads art/*.png, writes one PNG per creature.
import fs from 'node:fs'; import { createRequire } from 'node:module'; import { ROOT } from './open.mjs';
const { chromium } = createRequire(import.meta.url)('playwright'); const out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
const data = f => 'data:' + (f.endsWith('png') ? 'image/png' : 'font/ttf') + ';base64,' + fs.readFileSync(f).toString('base64');
const R = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(77);
const dots = (n, f) => Array.from({ length: n }, f).join('');
const smoke = (x, y, s, w) => `<path d="M${x} ${y} c ${40 * s} ${-70} ${-60 * s} ${-120} ${-10 * s} ${-200} s ${90 * s} ${-110} ${20 * s} ${-230} s ${-70 * s} ${-90} ${10 * s} ${-190}" fill="none" stroke="#f4dfc4" stroke-linecap="round" stroke-width="${w}" opacity=".20"/>`;
export const CARDS = {
  coalwether: { name: 'Coalwether', tag: 'Fire', job: 'Playable · charger', bg: '#173a44', fg: '#fbe9cd', hi: '#ffab3d', at: [20, -30, 1160],
    story: 'Shepherds on the cold coast keep one Coalwether per flock. The sheep sleep in a ring around it, and nobody gets up at night to feed the fire.',
    moves: [['Headlong', 'Lowers its head and runs until something stops it.'], ['Thick Weather', 'Shakes its fleece and hides the fight in smoke.'], ['Burn Down', 'Spends a whole horn on one enormous hit.']],
    back: `<circle cx="600" cy="560" r="455" fill="#e2683a"/><circle cx="600" cy="560" r="455" fill="none" stroke="#f7a04b" stroke-width="10" stroke-dasharray="2 34" stroke-linecap="round"/>
      <path d="M0 905 q150 -70 330 -30 t380 -10 t490 -30 V1500 H0Z" fill="#10282f"/>${dots(46, () => `<circle cx="${R() * 1200}" cy="${R() * 860}" r="${2 + R() * 4}" fill="#fbe9cd" opacity="${.25 + R() * .5}"/>`)}`,
    front: smoke(505, 125, 1, 30) + smoke(770, 108, -.8, 24) + dots(16, () => `<circle cx="${230 + R() * 760}" cy="${560 + R() * 330}" r="${3 + R() * 5}" fill="${R() > .5 ? '#ffcf5a' : '#ff8a2a'}"/>`), shade: [600, 948, 380, 44] },
  walloprawn: { name: 'Walloprawn', tag: 'Water', job: 'Playable · counter-puncher', bg: '#f6c9a0', fg: '#1c2242', hi: '#d5324f', at: [30, 5, 1110],
    story: 'Walloprawn was asked to leave the harbour aquarium for breaking the glass. It has since been asked to leave three more.',
    moves: [['One, Two', 'The second punch lands where you dodged to.'], ['Boil', 'Punches so hard the water bubbles, then pops a beat later.'], ['Sixteen Colours', 'Sees the hit coming and answers it.']],
    back: `<path d="M0 0H1200V1500H0Z" fill="#f6c9a0"/><circle cx="600" cy="540" r="450" fill="#fbe6c4"/>${dots(5, (_, i) => `<path d="M-60 ${780 + i * 46} ${'q 50 -42 100 0 t 100 0 '.repeat(7)}" fill="none" stroke="#2f8ed8" stroke-width="${16 - i * 2}" opacity="${.9 - i * .13}"/>`)}`,
    front: dots(15, () => { const r = 8 + R() * 26, x = R() > .5 ? 60 + R() * 210 : 930 + R() * 210, y = 120 + R() * 620; return `<circle cx="${x}" cy="${y}" r="${r}" fill="#ffffff" opacity=".45"/><circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#1c5f9c" stroke-width="4"/><circle cx="${x - r * .35}" cy="${y - r * .35}" r="${r * .2}" fill="#fff"/>`; }), shade: [620, 985, 330, 34] },
  perigaunt: { name: 'Perigaunt', tag: 'Tide', job: 'Giant · boss', bg: '#0d1433', fg: '#eef2ff', hi: '#ffd98a', at: [-45, -75, 1320],
    story: 'One winter the moon went missing. Perigaunt had it, and has been wading ever since, looking for somewhere deep enough to put it down.',
    moves: [['Plumb Line', 'Drops its beak like a spear. While it’s stuck, climb the neck.'], ['Spring Tide', 'Opens its wings and the sea rises two platforms.'], ['New Moon', 'Shuts them, and everything goes dark but its eye.']],
    back: `<defs><radialGradient id="m"><stop offset="0" stop-color="#fff3cf" stop-opacity=".75"/><stop offset=".35" stop-color="#9fb4f0" stop-opacity=".35"/><stop offset="1" stop-color="#3b52a8" stop-opacity="0"/></radialGradient><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a2760"/><stop offset="1" stop-color="#4a63b4"/></linearGradient></defs>
      <path d="M0 0H1200V900H0Z" fill="url(#s)"/>${dots(70, () => `<circle cx="${R() * 1200}" cy="${R() * 720}" r="${1 + R() * 2.6}" fill="#fff" opacity="${.3 + R() * .6}"/>`)}<circle cx="590" cy="520" r="640" fill="url(#m)"/>
      <path d="M0 872 l70 -26 90 10 60 -34 80 20 70 60 H0Z M860 900 l60 -34 100 -8 70 -30 110 14 V900Z" fill="#131c4a"/>${dots(9, () => `<rect x="${R() > .5 ? 40 + R() * 260 : 930 + R() * 240}" y="${872 + R() * 14}" width="6" height="7" fill="#ffd98a"/>`)}
      <path d="M0 895H1200V1500H0Z" fill="#0d1433"/>`,
    front: `<path d="M0 985 ${'q 40 -20 80 0 t 80 0 '.repeat(8)} V1500 H0Z" fill="#0d1433"/>${dots(7, (_, i) => `<rect x="${330 - i * 22 + R() * 40}" y="${925 + i * 13}" width="${130 + i * 22 - R() * 60}" height="5" rx="2" fill="#ffe9b0" opacity="${.65 - i * .08}"/>`)}
      <g transform="translate(960 935)"><path d="M0 26 h74 l-14 22 h-46z" fill="#e2683a"/><path d="M34 22 V-34 L70 16Z" fill="#fbe9cd"/><path d="M30 22 V-22 L8 18Z" fill="#d9c7a8"/></g>`, shade: null },
  maplop: { name: 'Maplop', tag: 'Grass', job: 'Playable · high-flyer', bg: '#f7e3b0', fg: '#25301c', hi: '#c13a24', at: [-40, -66, 1270],
    story: 'Every autumn a few of the maple seeds in Orrin Wood take off instead of coming down. By spring they have learned to steer, more or less.',
    moves: [['Whirl', 'Spins up its seed and hangs in the air until it gets dizzy.'], ['Cog Kick', 'Winds its hip gears and lets both feet go at once.'], ['Leaf Blower', 'Tips the propeller forward and blows you off the edge.']],
    back: `<path d="M0 0H1200V1500H0Z" fill="#f7e3b0"/><circle cx="600" cy="520" r="452" fill="#8fcbd6"/><path d="M196 720 q100 -60 210 -20 t230 -10 t200 0 t166 40 A452 452 0 0 1 196 720Z" fill="#dc7a34"/><path d="M230 780 q120 -50 240 -14 t260 -6 t236 10 A452 452 0 0 1 230 780Z" fill="#b8452a"/>
      ${dots(3, (_, i) => `<ellipse cx="${[330, 800, 640][i]}" cy="${[250, 330, 180][i]}" rx="${[90, 70, 50][i]}" ry="${[20, 16, 12][i]}" fill="#d9f0f0" opacity=".8"/>`)}`,
    front: dots(13, () => { const x = 70 + R() * 1060, y = 90 + R() * 800, a = R() * 360, k = .7 + R() * .8; return Math.abs(x - 600) < 330 ? '' : `<g transform="translate(${x} ${y}) rotate(${a}) scale(${k})"><path d="M0 0 C14 -16 46 -18 62 -4 C48 8 18 10 0 0Z" fill="${R() > .5 ? '#dc4a2c' : '#f6a935'}"/><circle r="7" fill="#8f3a12"/></g>`; }), shade: null },
  dawdlebolt: { name: 'Dawdlebolt', tag: 'Electric', job: 'Playable · trapper', bg: '#2b3355', fg: '#f6efe0', hi: '#ffd83d', at: [75, 20, 1060],
    story: 'It sets out for the next village every spring. People see it coming and still have time to eat lunch, wash up and bring the laundry in.',
    moves: [['Slow Front', 'Its trail stays wet, and stings whoever steps in it.'], ['Count the Seconds', 'Lightning now. The thunder that hurts comes later.'], ['Rod', 'Lightning hits it, and for one second nothing is faster.']],
    back: `<path d="M0 0H1200V1500H0Z" fill="#2b3355"/><circle cx="600" cy="540" r="455" fill="#e7a23c"/><circle cx="600" cy="540" r="455" fill="none" stroke="#ffd98a" stroke-width="8" stroke-dasharray="60 26"/>${dots(60, () => { const x = R() * 1240, y = R() * 940, l = 24 + R() * 34; return `<path d="M${x} ${y} l${-l * .32} ${l}" stroke="#9ad6f8" stroke-width="5" stroke-linecap="round" opacity="${.25 + R() * .4}"/>`; })}
      <path d="M0 950 q160 -40 340 -14 t420 0 t440 -10 V1500H0Z" fill="#1c223e"/><ellipse cx="250" cy="962" rx="230" ry="17" fill="#5b83b8" opacity=".5"/><ellipse cx="190" cy="958" rx="110" ry="6" fill="#d6ecfa" opacity=".55"/>`,
    front: '', shade: [600, 938, 420, 30] },
  underdawn: { name: 'Underdawn', tag: 'Bedrock', job: 'Giant · boss', bg: '#24122e', fg: '#fff0dc', hi: '#ffb338', at: [-56, -52, 1300],
    story: 'Miners once followed a light down a shaft for eleven days, sure that it was morning. On the twelfth day it turned round and sniffed them.',
    moves: [['First Light', 'Opens its nose, and a sunrise sweeps across the arena.'], ['Undermine', 'Digs out the platforms one by one. Climb the ledges on its back.'], ['Nightfall', 'Shuts its nose tight. Follow the glow to find it.']],
    back: `<defs><radialGradient id="u"><stop offset="0" stop-color="#ffd98a" stop-opacity=".95"/><stop offset=".35" stop-color="#f2803a" stop-opacity=".55"/><stop offset="1" stop-color="#7a2c4a" stop-opacity="0"/></radialGradient></defs><path d="M0 0H1200V1500H0Z" fill="#4a1f42"/>
      <path d="M0 0H1200V118 q-90 34 -190 10 t-210 26 t-230 -20 t-220 22 t-200 -14 T0 150Z" fill="#24122e"/><path d="M0 210 q160 40 330 6 t420 10 t450 -16 V300 q-220 34 -440 6 t-420 14 t-340 -10Z" fill="#5c2848"/><path d="M0 420 q200 40 420 8 t780 0 V470 q-300 30 -560 6 t-640 6Z" fill="#6a3048"/>
      <circle cx="795" cy="545" r="620" fill="url(#u)"/>${dots(34, () => `<path d="M${R() * 1200} ${R() * 880} l${5 + R() * 9} ${4 + R() * 6} l${-6 - R() * 7} ${5 + R() * 6}z" fill="#ffcf6a" opacity="${.3 + R() * .5}"/>`)}
      <path d="M0 880 l120 -16 90 14 160 -20 210 16 190 -10 200 14 230 -16 V1500H0Z" fill="#24122e"/>`,
    front: '', shade: [590, 905, 470, 26] },
};
const html = (id, c) => `<style>@font-face{font-family:Pix;src:url(${data(ROOT + '/../assets/fonts/PixelifySans.ttf')});font-weight:400 700}@font-face{font-family:Nun;src:url(${data(ROOT + '/../assets/fonts/Nunito.ttf')});font-weight:200 1000}
*{margin:0;box-sizing:border-box}body{width:1200px;height:1500px;background:${c.bg};color:${c.fg};font-family:Nun;position:relative;overflow:hidden}svg,img{position:absolute;left:0;top:0}
.t{position:absolute;left:64px;right:64px;top:1026px}.h{display:flex;align-items:baseline;justify-content:space-between}h1{font:1000 104px/1 Nun;letter-spacing:-3px}.j{font:800 30px Nun;text-align:right}.j b{color:${c.hi}}
p{font:600 31px/1.36 Nun;margin:14px 0 22px;text-wrap:pretty}.m{display:grid;grid-template-columns:repeat(3,1fr);gap:28px;border-top:4px solid ${c.fg};padding-top:18px}.m b{display:block;font:900 33px/1.1 Nun;color:${c.hi};margin-bottom:6px}.m span{font:600 25px/1.3 Nun;display:block;text-wrap:pretty}</style>
<svg width="1200" height="1500" viewBox="0 0 1200 1500">${c.back}${c.shade ? `<ellipse cx="${c.shade[0]}" cy="${c.shade[1]}" rx="${c.shade[2]}" ry="${c.shade[3]}" fill="#000" opacity=".28"/>` : ''}</svg>
<img src="${data(`${ROOT}/art/${id}.png`)}" style="left:${c.at[0]}px;top:${c.at[1]}px;width:${c.at[2]}px"><svg width="1200" height="1500" viewBox="0 0 1200 1500">${c.front}</svg>
<div class="t"><div class="h"><h1>${c.name}</h1><div class="j"><b>${c.tag}</b><br>${c.job}</div></div><p>${c.story}</p><div class="m">${c.moves.map(m => `<div><b>${m[0]}</b><span>${m[1]}</span></div>`).join('')}</div></div>`;
if (process.argv[1].endsWith('cards.mjs')) { const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1200, height: 1500 } });
  for (const [id, c] of Object.entries(CARDS)) { if (!fs.existsSync(`${ROOT}/art/${id}.png`)) continue; await p.setContent(html(id, c)); await p.evaluate(() => document.fonts.ready); await p.screenshot({ path: `${out}/${id}.png` }); } await b.close(); }
