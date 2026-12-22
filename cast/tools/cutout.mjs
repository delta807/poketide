// Transparent artwork: node cutout.mjs <creature> <size> <orbit> <pitch> [out]
import { open, save, ROOT } from './open.mjs';
const [, , name, size, orbit, pitch, out] = process.argv; const { b, p } = await open();
save(out || `${ROOT}/art/${name}.png`, await p.evaluate(([name, S, orbit, pitch]) => {
  const c = Cast[name], v = c.view || {}; Studio.load(c);
  return Studio.picture(c.hero(), { pitch, yaw: orbit * Math.PI / 180, target: v.target || [0, .95, .1], dist: v.dist || 9, fov: v.fov || 17, far: v.far, gap: v.gap }, S, S, 2, 3 * S / 1400);
}, [name, +size, +orbit, +pitch])); await b.close();
