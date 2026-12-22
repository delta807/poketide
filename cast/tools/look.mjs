// Quick look while designing: node look.mjs <creature> <out.png> [orbit,orbit,...] [size] [supersample] [pitch]
import { open, save } from './open.mjs';
const [, , name, out, orbits = '30', size = '640', ss = '1', pitch = '10', zoom = ''] = process.argv;
const { b, p } = await open(); const t0 = Date.now();
const url = await p.evaluate(async ([name, orbits, S, ss, pitch, zoom]) => {
  const c = Cast[name]; Studio.load(c); const v = c.view || {}; const cv = document.createElement('canvas'); cv.width = S * orbits.length; cv.height = S; const x = cv.getContext('2d'); x.fillStyle = v.bg || '#e9dcc6'; x.fillRect(0, 0, cv.width, S);
  for (let i = 0; i < orbits.length; i++) { const u = Studio.picture(c.hero(), { pitch, yaw: orbits[i] * Math.PI / 180, target: zoom ? zoom.slice(0, 3) : v.target || [0, .95, .1], dist: v.dist || 9, fov: zoom ? zoom[3] : v.fov || 17, far: v.far, gap: v.gap, light: v.light }, S, S, ss, v.line || 1.6 * S / 640); const im = new Image(); im.src = u; await im.decode(); x.drawImage(im, i * S, 0); }
  return cv.toDataURL('image/png');
}, [name, orbits.split(',').map(Number), +size, +ss, +pitch, zoom ? zoom.split(',').map(Number) : null]);
save(out, url); console.log('ms', Date.now() - t0); await b.close();
