// Turns a fighter's state into a pose. A pose is a flat list of numbers: where the hips, hands and feet are, in metres,
// with x forward, y up and z to the fighter's right. rig.js bends the limbs to reach.
import { FIGHTERS } from './fighters.js';

const KEYS = { hip: 0, yaw: 3, lean: 4, side: 5, look: 6, nod: 7, lh: 8, rh: 11, lf: 14, rf: 17, lp: 20, rp: 21, w: 22, spin: 25, lay: 26, two: 27, lift: 28 };
export const SIZE = 29;
export const K = KEYS;
const ZERO = new Float32Array(SIZE);

function P(base, o = {}) {
  const a = Float32Array.from(base);
  for (const k in o) { const v = o[k]; if (Array.isArray(v)) a.set(v, KEYS[k]); else a[KEYS[k]] = v; }
  return a;
}
export function mix(out, a, b, t) { for (let i = 0; i < SIZE; i++) out[i] = a[i] + (b[i] - a[i]) * t; return out; }

const ease = (t) => t * t * (3 - 2 * t);
const out = (t) => 1 - (1 - t) * (1 - t);
const into = (t) => t * t * t;
const clamp = (t) => (t < 0 ? 0 : t > 1 ? 1 : t);

// ------------------------------------------------------------------ stances
const HANDS = P(ZERO, { hip: [0, 0.86, 0], yaw: 0.75, lean: 0.1, look: 0, lh: [0.4, 1.28, -0.14], rh: [0.2, 1.2, 0.2], lf: [0.28, 0, -0.15], rf: [-0.3, 0, 0.17], rp: 0.15, w: [0.6, 0.7, 0] });
const BIG = P(HANDS, { hip: [0, 0.87, 0], yaw: 0.6, lean: 0.18, lh: [0.45, 1.12, -0.26], rh: [0.3, 1.0, 0.34], lf: [0.3, 0, -0.24], rf: [-0.3, 0, 0.27] });
const QUICK = P(HANDS, { hip: [0.02, 0.79, 0], yaw: 0.85, lean: 0.24, lh: [0.42, 1.18, -0.16], rh: [0.12, 1.02, 0.32], lf: [0.36, 0, -0.13], rf: [-0.34, 0, 0.2], rp: 0.4, w: [0.8, 0.5, 0] });
const STAFF = P(HANDS, { yaw: 0.85, lean: 0.06, rh: [0.0, 1.0, 0.26], w: [0.86, 0.42, -0.28], two: 1 });
const DANCE = P(HANDS, { hip: [-0.03, 0.88, 0], yaw: 1.0, lean: -0.03, lh: [0.42, 1.32, -0.1], rh: [-0.22, 1.12, 0.34], lf: [0.26, 0.03, -0.1], rf: [-0.24, 0, 0.12], lp: 0.55 });

// ------------------------------------------------------------------ attacks: [windup, contact, follow-through]
const hands = (S) => ({
  jab: [P(S, { yaw: 0.5, lh: [0.16, 1.26, -0.2] }), P(S, { hip: [0.26, 0.82, 0], yaw: 1.2, lean: 0.2, lh: [1.04, 1.34, -0.02], rh: [0.2, 1.24, 0.2], lf: [0.55, 0, -0.1], rp: 0.5 })],
  cross: [P(S, { yaw: 1.2, rh: [-0.12, 1.2, 0.3], lean: 0.05 }), P(S, { hip: [0.32, 0.8, 0], yaw: -0.55, lean: 0.26, rh: [1.08, 1.3, 0.03], lh: [0.25, 1.24, -0.24], lf: [0.5, 0, -0.18], rf: [-0.26, 0, 0.14], rp: 0.8 })],
  finisher: [P(S, { hip: [-0.05, 0.74, 0], yaw: 0.1, lean: -0.05, lh: [-0.05, 0.98, -0.34], rh: [-0.05, 0.98, 0.34] }), P(S, { hip: [0.42, 0.76, 0], yaw: 0, lean: 0.4, lh: [1.08, 1.16, -0.13], rh: [1.08, 1.16, 0.13], lf: [0.68, 0, -0.18], rf: [-0.34, 0, 0.18], rp: 0.8 })],
  lunge: [P(S, { hip: [-0.1, 0.68, 0], yaw: 1.3, lean: 0.2, rh: [-0.35, 1.0, 0.35], lh: [0.4, 1.15, -0.1] }), P(S, { hip: [0.42, 0.66, 0], yaw: -0.5, lean: 0.44, rh: [1.24, 1.08, 0], lh: [-0.05, 1.0, -0.4], lf: [0.86, 0, -0.14], rf: [-0.52, 0, 0.12], rp: 1 })],
  rise: [P(S, { hip: [0, 0.56, 0], yaw: 0.5, lean: 0.5, lh: [0.4, 0.4, -0.2], rh: [0.3, 0.35, 0.22], lf: [0.4, 0, -0.18] }), P(S, { hip: [0.36, 0.96, 0], yaw: 0, lean: -0.1, lh: [0.78, 1.66, -0.12], rh: [0.8, 1.62, 0.12], lf: [0.5, 0, -0.16], rp: 0.9, lp: 0.4 }), P(S, { hip: [0.34, 0.94, 0], yaw: 0, lean: -0.22, lh: [0.4, 1.98, -0.2], rh: [0.42, 1.96, 0.2], lf: [0.5, 0, -0.16], rp: 0.9 })],
  slash: [P(S, { yaw: 1.5, lean: 0.05, rh: [-0.3, 1.34, 0.66], lh: [0.4, 1.2, -0.1] }), P(S, { hip: [0.26, 0.8, 0], yaw: 0, lean: 0.24, rh: [0.98, 1.24, 0.1], lh: [0.0, 1.1, -0.4], lf: [0.5, 0, -0.2], rp: 0.6 }), P(S, { hip: [0.26, 0.8, 0], yaw: -0.9, lean: 0.24, rh: [0.45, 1.1, -0.7], lh: [-0.2, 1.05, -0.4], lf: [0.5, 0, -0.2], rp: 0.9 })],
  backslash: [P(S, { yaw: -1.0, lean: 0.12, rh: [0.2, 1.12, -0.62], lh: [-0.1, 1.05, -0.4], lf: [0.4, 0, -0.18] }), P(S, { hip: [0.3, 0.8, 0], yaw: 0.35, lean: 0.2, rh: [1.0, 1.32, 0.14], lh: [-0.05, 1.1, -0.45], lf: [0.52, 0, -0.18] }), P(S, { hip: [0.28, 0.84, 0], yaw: 1.4, lean: 0, rh: [0.25, 1.4, 0.8], lh: [0.2, 1.15, -0.35], lf: [0.5, 0, -0.18] })],
  heavy: [P(S, { hip: [-0.08, 0.92, 0], yaw: 0.3, lean: -0.3, lh: [-0.18, 1.98, -0.1], rh: [-0.22, 1.95, 0.12], lf: [0.4, 0.3, -0.16], rf: [-0.25, 0, 0.18], w: [-0.7, 0.7, 0] }), P(S, { hip: [0.4, 0.66, 0], yaw: 0, lean: 0.75, lh: [1.02, 0.72, -0.09], rh: [1.02, 0.7, 0.09], lf: [0.74, 0, -0.2], rf: [-0.36, 0, 0.2], rp: 0.9, w: [0.8, -0.5, 0] })],
  sweep: [P(S, { hip: [0, 0.55, 0], yaw: 0.8, lean: 0.4, spin: 2.6, rf: [0.2, 0.05, 0.4], lh: [0.35, 0.6, -0.4], rh: [0, 0.8, 0.5] }), P(S, { hip: [0.1, 0.46, 0], yaw: 0.9, lean: -0.25, spin: 0, rf: [1.12, 0.06, 0.05], lf: [0.08, 0, -0.1], lh: [-0.3, 0.2, -0.45], rh: [0.3, 0.9, 0.5] }), P(S, { hip: [0.1, 0.5, 0], yaw: 0.9, lean: -0.1, spin: -1.3, rf: [0.95, 0.06, 0.1], lf: [0.08, 0, -0.1], lh: [-0.1, 0.4, -0.45], rh: [0.3, 0.9, 0.4] })],
  stepin: [P(S, { yaw: 1.2, hip: [0, 0.74, 0], rh: [-0.1, 1.05, 0.35] }), P(S, { hip: [0.4, 0.76, 0], yaw: -0.8, lean: 0.3, rh: [1.0, 1.2, 0.05], lh: [0.1, 1.15, -0.4], lf: [0.66, 0, -0.2], rp: 0.9 })],
  riposte: [P(S, { yaw: 1.4, hip: [0.05, 0.76, 0], rh: [-0.3, 1.25, 0.4], lh: [0.5, 1.3, 0] }), P(S, { hip: [0.46, 0.74, 0], yaw: -0.7, lean: 0.4, rh: [1.22, 1.26, 0], lh: [-0.2, 1.1, -0.5], lf: [0.74, 0, -0.2], rf: [-0.4, 0, 0.14], rp: 1 })],
  grab: [P(S, { yaw: 0.1, hip: [0.02, 0.76, 0], lean: 0.12, lh: [0.45, 1.3, -0.55], rh: [0.45, 1.3, 0.55] }), P(S, { hip: [0.24, 0.8, 0], yaw: 0, lean: 0.3, lh: [0.86, 1.26, -0.12], rh: [0.86, 1.26, 0.12], lf: [0.48, 0, -0.2] })],
  toll: [P(S, { hip: [-0.08, 0.58, 0], yaw: 1.7, lean: 0.35, lh: [-0.3, 0.72, 0.34], rh: [-0.42, 0.72, 0.44], spin: 6.28 }), P(S, { hip: [0.5, 0.74, 0], yaw: -0.2, lean: 0.45, lh: [1.18, 1.2, -0.12], rh: [1.2, 1.22, 0.12], lf: [0.8, 0, -0.2], rf: [-0.45, 0, 0.18], rp: 1 })],
});

const staff = (S) => ({
  jab: [P(S, { rh: [-0.34, 1.12, 0.2], w: [1, 0.04, -0.06], yaw: 1.1 }), P(S, { hip: [0.24, 0.82, 0], yaw: 0.3, lean: 0.18, rh: [0.46, 1.22, 0.08], w: [1, 0, -0.02], lf: [0.54, 0, -0.12], rp: 0.5 })],
  cross: [P(S, { rh: [-0.28, 1.2, 0.2], w: [1, -0.12, -0.06], yaw: 1.2 }), P(S, { hip: [0.3, 0.78, 0], yaw: 0.1, lean: 0.24, rh: [0.54, 1.06, 0.06], w: [1, 0.12, 0], lf: [0.6, 0, -0.12], rp: 0.7 })],
  finisher: [P(S, { hip: [0, 0.9, 0], rh: [0.0, 1.5, 0.16], w: [-0.35, 1, 0.1], yaw: 0.7, lean: -0.1 }), P(S, { hip: [0.36, 0.76, 0], yaw: 0, lean: 0.36, rh: [0.56, 1.05, 0.05], w: [1, -0.02, 0], lf: [0.66, 0, -0.16], rp: 0.7 })],
  lunge: [P(S, { hip: [-0.14, 0.7, 0], yaw: 1.4, lean: 0.12, rh: [-0.5, 1.02, 0.2], w: [1, 0.05, -0.05] }), P(S, { hip: [0.44, 0.66, 0], yaw: 0, lean: 0.42, rh: [0.84, 1.1, 0.04], w: [1, 0.02, 0], lf: [0.9, 0, -0.14], rf: [-0.5, 0, 0.14], rp: 1 })],
  rise: [P(S, { hip: [0, 0.62, 0], yaw: 1.0, lean: 0.3, rh: [0.02, 0.86, 0.3], w: [-0.5, -0.5, 0.75] }), P(S, { hip: [0.34, 0.9, 0], yaw: 0.1, lean: 0.02, rh: [0.44, 1.12, 0.08], w: [0.9, 0.42, 0], lf: [0.54, 0, -0.15], rp: 0.6 }), P(S, { hip: [0.32, 0.92, 0], yaw: 0, lean: -0.15, rh: [0.35, 1.45, 0.06], w: [0.1, 1, -0.1], lf: [0.54, 0, -0.15], rp: 0.7 })],
  slash: [P(S, { yaw: 1.6, rh: [-0.1, 1.15, 0.36], w: [-0.55, 0.15, 0.85] }), P(S, { hip: [0.22, 0.8, 0], yaw: 0.2, lean: 0.16, rh: [0.46, 1.12, 0.12], w: [1, 0.02, 0.05], lf: [0.5, 0, -0.18] }), P(S, { hip: [0.22, 0.8, 0], yaw: -0.8, lean: 0.16, rh: [0.38, 1.08, -0.18], w: [0.15, 0, -1], lf: [0.5, 0, -0.18], rp: 0.6 })],
  backslash: [P(S, { yaw: -0.9, rh: [0.2, 1.15, -0.25], w: [-0.4, 0.1, -0.95], lf: [0.42, 0, -0.18] }), P(S, { hip: [0.28, 0.8, 0], yaw: 0.3, lean: 0.18, rh: [0.5, 1.2, 0.05], w: [1, 0.05, -0.05], lf: [0.56, 0, -0.18] }), P(S, { hip: [0.26, 0.84, 0], yaw: 1.4, rh: [0.2, 1.3, 0.4], w: [-0.1, 0.3, 1], lf: [0.54, 0, -0.18] })],
  heavy: [P(S, { hip: [-0.1, 0.94, 0], yaw: 0.6, lean: -0.28, rh: [-0.12, 1.72, 0.16], w: [-0.85, 0.5, 0.15], lf: [0.42, 0.34, -0.14] }), P(S, { hip: [0.4, 0.66, 0], yaw: 0, lean: 0.65, rh: [0.68, 0.86, 0.05], w: [1, -0.36, 0], lf: [0.76, 0, -0.18], rf: [-0.4, 0, 0.18], rp: 0.9 })],
  sweep: [P(S, { hip: [0, 0.6, 0], yaw: 1.6, lean: 0.3, rh: [0.0, 0.74, 0.4], w: [-0.5, -0.28, 0.85] }), P(S, { hip: [0.18, 0.56, 0], yaw: 0.2, lean: 0.4, rh: [0.5, 0.56, 0.12], w: [1, -0.34, 0.05], lf: [0.52, 0, -0.18], rp: 0.7 }), P(S, { hip: [0.18, 0.58, 0], yaw: -0.8, lean: 0.35, rh: [0.4, 0.56, -0.2], w: [0.2, -0.28, -1], lf: [0.52, 0, -0.18], rp: 0.8 })],
  stepin: [P(S, { hip: [0, 0.74, 0], yaw: 1.3, rh: [-0.3, 1.0, 0.25], w: [1, 0.2, 0] }), P(S, { hip: [0.36, 0.74, 0], yaw: 0, lean: 0.3, rh: [0.6, 1.12, 0.04], w: [1, 0.08, 0], lf: [0.68, 0, -0.18], rp: 0.9 })],
  riposte: [P(S, { hip: [0, 0.78, 0], yaw: 1.5, rh: [-0.2, 1.2, 0.3], w: [-0.6, 0.4, 0.7] }), P(S, { hip: [0.42, 0.74, 0], yaw: 0, lean: 0.32, rh: [0.7, 1.16, 0.04], w: [1, 0.02, 0], lf: [0.76, 0, -0.18], rf: [-0.4, 0, 0.15], rp: 1 }), P(S, { hip: [0.42, 0.76, 0], yaw: -0.7, lean: 0.25, rh: [0.55, 1.1, -0.15], w: [0.3, 0, -1], lf: [0.76, 0, -0.18], rf: [-0.4, 0, 0.15], rp: 1 })],
  grab: [P(S, { hip: [0, 0.8, 0], yaw: 0.2, rh: [0.25, 1.2, 0.3], w: [0.2, 0.3, -1] }), P(S, { hip: [0.26, 0.8, 0], yaw: 0, lean: 0.28, rh: [0.78, 1.25, 0.32], w: [0.05, 0, -1], lf: [0.5, 0, -0.18] })],
  toll: [P(S, { hip: [-0.06, 0.62, 0], yaw: 1.7, lean: 0.2, rh: [-0.2, 1.05, 0.35], w: [-0.7, 0.2, 0.7], spin: 9.42 }), P(S, { hip: [0.46, 0.72, 0], yaw: 0, lean: 0.4, rh: [0.8, 1.1, 0.04], w: [1, 0, 0], lf: [0.82, 0, -0.18], rf: [-0.44, 0, 0.18], rp: 1 })],
});

const kicks = (S) => ({
  jab: [P(S, { lf: [0.25, 0.52, -0.1], hip: [-0.02, 0.9, 0] }), P(S, { hip: [0.16, 0.9, 0], lean: -0.2, yaw: 0.9, lf: [1.1, 1.0, -0.04], rf: [-0.1, 0, 0.12], lp: -0.3, lh: [0.2, 1.3, -0.3], rh: [-0.3, 1.1, 0.4] })],
  cross: [P(S, { hip: [0.1, 0.9, 0], yaw: 0.6, rf: [0.2, 0.6, 0.15], lf: [0.14, 0, -0.08], lp: 0 }), P(S, { hip: [0.26, 0.9, 0], yaw: -0.9, lean: -0.32, rf: [1.2, 1.2, 0.02], lf: [0.1, 0, -0.08], lp: 0, lh: [-0.1, 1.1, -0.4], rh: [0.35, 1.25, 0.3] })],
  finisher: [P(S, { hip: [0.05, 0.84, 0], yaw: 1.2, spin: 4.2, rf: [0.1, 0.55, 0.3], lf: [0.12, 0, -0.06], lp: 0 }), P(S, { hip: [0.36, 0.9, 0], yaw: -1.0, spin: 0, lean: -0.42, rf: [1.36, 1.22, 0], lf: [0.2, 0, -0.06], lp: 0.4, lh: [-0.2, 1.0, -0.4], rh: [0.2, 1.3, 0.35] })],
  lunge: [P(S, { hip: [-0.08, 0.74, 0], yaw: 1.0, lean: 0.15, rf: [-0.1, 0.35, 0.15] }), P(S, { hip: [0.42, 0.88, 0], yaw: -0.4, lean: -0.26, rf: [1.42, 0.9, 0], lf: [0.22, 0, -0.08], lp: 0.4, lh: [-0.2, 1.3, -0.5], rh: [-0.1, 1.35, 0.5] })],
  rise: [P(S, { hip: [0, 0.6, 0], yaw: 0.9, lean: 0.3, rf: [-0.4, 0.05, 0.15], lh: [0.4, 0.8, -0.2], rh: [-0.2, 0.8, 0.4], lp: 0 }), P(S, { hip: [0.32, 0.96, 0], yaw: 0, lean: -0.5, rf: [1.02, 1.5, 0], lf: [0.24, 0, -0.08], lp: 0.8, lh: [-0.2, 1.0, -0.5], rh: [-0.2, 1.0, 0.5] }), P(S, { hip: [0.3, 1.02, 0], yaw: 0, lean: -0.7, rf: [0.5, 1.85, 0], lf: [0.24, 0.03, -0.08], lp: 0.9, lh: [-0.3, 0.9, -0.5], rh: [-0.3, 0.9, 0.5] })],
  slash: [P(S, { hip: [0.02, 0.88, 0], yaw: 1.5, rf: [-0.1, 0.8, 0.6], lf: [0.12, 0, -0.06], lp: 0, lean: -0.1 }), P(S, { hip: [0.2, 0.9, 0], yaw: 0, lean: -0.3, rf: [1.18, 1.22, 0.08], lf: [0.12, 0, -0.06], lp: 0.4, lh: [0, 1.3, -0.45], rh: [-0.35, 1.1, 0.4] }), P(S, { hip: [0.2, 0.9, 0], yaw: -1.0, lean: -0.15, rf: [0.55, 0.85, -0.7], lf: [0.12, 0, -0.06], lp: 0.4, lh: [-0.3, 1.2, -0.3], rh: [0.2, 1.2, 0.4] })],
  backslash: [P(S, { hip: [0.1, 0.86, 0], yaw: 0.2, spin: 4.4, lf: [0.1, 0.6, -0.4], rf: [0.05, 0, 0.1], lp: 0 }), P(S, { hip: [0.26, 0.9, 0], yaw: 0.6, spin: 0, lean: -0.34, lf: [1.24, 1.3, 0], rf: [0.12, 0, 0.1], rp: 0.4, lh: [0.2, 1.3, -0.3], rh: [-0.35, 1.0, 0.4] }), P(S, { hip: [0.26, 0.9, 0], yaw: 1.3, spin: -0.7, lean: -0.1, lf: [0.7, 0.8, 0.3], rf: [0.12, 0, 0.1], rp: 0.3 })],
  heavy: [P(S, { hip: [0.0, 0.94, 0], yaw: 0.2, lean: -0.55, rf: [0.5, 1.92, 0.02], lf: [0.02, 0, -0.08], lp: 0.6, lh: [-0.35, 1.0, -0.5], rh: [-0.35, 1.0, 0.5] }), P(S, { hip: [0.36, 0.78, 0], yaw: -0.1, lean: 0.2, rf: [1.12, 0.36, 0], lf: [0.12, 0, -0.1], lp: 0.3, lh: [0.1, 1.1, -0.55], rh: [0.1, 1.1, 0.55] }), P(S, { hip: [0.42, 0.7, 0], yaw: -0.2, lean: 0.32, rf: [0.9, 0, 0.04], lf: [0.05, 0, -0.1], lp: 0.7, lh: [0.1, 0.9, -0.5], rh: [0.2, 0.9, 0.5] })],
  sweep: hands(S).sweep,
  stepin: [P(S, { hip: [0, 0.76, 0], yaw: 1.3, rf: [-0.1, 0.3, 0.3] }), P(S, { hip: [0.36, 0.92, 0], yaw: -0.7, lean: -0.3, rf: [1.36, 1.1, 0], lf: [0.18, 0, -0.08], lp: 0.7, lh: [-0.2, 1.1, -0.45], rh: [0.1, 1.3, 0.4] })],
  riposte: [P(S, { hip: [0.02, 0.82, 0], yaw: 1.2, spin: 3.6, rf: [0.0, 0.5, 0.3], lf: [0.12, 0, -0.06] }), P(S, { hip: [0.4, 0.9, 0], yaw: -0.8, spin: 0, lean: -0.36, rf: [1.4, 1.26, 0], lf: [0.22, 0, -0.06], lp: 0.6, lh: [-0.2, 1.1, -0.5], rh: [0.1, 1.35, 0.4] })],
  grab: hands(S).grab,
  toll: [P(S, { hip: [0, 0.6, 0], yaw: 1.4, spin: 12.56, lean: 0.1, rf: [0.1, 0.4, 0.4], lh: [0.1, 1.5, -0.4], rh: [-0.1, 1.5, 0.4] }), P(S, { hip: [0.46, 1.0, 0], yaw: -0.8, spin: 0, lean: -0.4, rf: [1.5, 1.3, 0], lf: [0.3, 0.1, -0.06], lp: 0.8, lh: [-0.3, 1.2, -0.5], rh: [0, 1.4, 0.45] })],
});

// Per-fighter touches on top of the shared sets.
const bigSet = hands(BIG);
bigSet.jab = [P(BIG, { yaw: 1.0, rh: [0, 1.1, 0.4] }), P(BIG, { hip: [0.26, 0.84, 0], yaw: 1.0, lean: 0.26, lh: [1.06, 1.26, -0.04], lf: [0.54, 0, -0.2] })];
bigSet.sweep = [P(BIG, { hip: [0, 0.84, 0], yaw: 1.0, lean: 0, rh: [0.1, 1.75, 0.35], lh: [0.5, 1.0, -0.3] }), P(BIG, { hip: [0.26, 0.5, 0], yaw: -0.3, lean: 0.8, rh: [0.92, 0.12, 0.05], lh: [0.0, 0.9, -0.55], lf: [0.62, 0, -0.26], rf: [-0.34, 0, 0.26], rp: 0.8 })];
bigSet.lunge = [P(BIG, { hip: [-0.12, 0.72, 0], yaw: 1.2, lean: 0.25, lh: [0.3, 1.1, 0], rh: [0.0, 1.1, 0.3] }), P(BIG, { hip: [0.55, 0.72, 0], yaw: 1.5, lean: 0.5, lh: [0.95, 1.3, 0.12], rh: [0.62, 1.12, 0.3], lf: [0.86, 0, -0.16], rf: [-0.44, 0, 0.2], rp: 1 })];
const quickSet = hands(QUICK);
quickSet.finisher = [P(QUICK, { yaw: -0.8, spin: 4.6, lh: [0.3, 1.1, -0.3], rh: [0.2, 1.1, -0.2] }), P(QUICK, { hip: [0.36, 0.8, 0], yaw: 0.4, spin: 0, lean: 0.16, rh: [1.12, 1.34, 0.06], lh: [-0.3, 1.2, -0.5], lf: [0.62, 0, -0.18], rp: 0.7 })];
quickSet.lunge = [P(QUICK, { hip: [-0.1, 0.56, 0], yaw: 0.4, lean: 0.55, lh: [-0.25, 0.8, -0.4], rh: [-0.25, 0.8, 0.4] }), P(QUICK, { hip: [0.44, 0.74, 0], yaw: 0, lean: 0.62, lh: [1.2, 1.16, -0.14], rh: [1.2, 1.12, 0.14], lf: [0.7, 0.05, -0.14], rf: [-0.7, 0.18, 0.14], rp: 1.3 })];

export const STYLES = {
  otta: { idle: STAFF, atk: staff(STAFF) },
  brannoc: { idle: BIG, atk: bigSet },
  sefi: { idle: QUICK, atk: quickSet },
  maris: { idle: DANCE, atk: kicks(DANCE) },
};
for (const id in STYLES) {
  const s = STYLES[id], I = s.idle, pole = id === 'otta';
  s.guard = pole
    ? P(I, { hip: [-0.06, 0.8, 0], yaw: 0.35, lean: 0.02, rh: [0.38, 0.92, 0.22], w: [0.1, 1, -0.38] })
    : P(I, { hip: [-0.06, 0.8, 0], yaw: 0.2, lean: 0.12, lh: [0.4, 1.4, -0.06], rh: [0.36, 1.3, 0.08], lp: 0, w: [0.1, 1, 0] });
  s.parry = pole
    ? P(I, { hip: [0.08, 0.8, 0], yaw: 0.1, lean: 0.08, rh: [0.55, 1.06, 0.16], w: [0.2, 1, -0.6] })
    : P(I, { hip: [0.08, 0.8, 0], yaw: 0.3, lean: 0.12, lh: [0.72, 1.4, -0.02], rh: [0.45, 1.18, 0.16], lp: 0, w: [0.3, 1, 0] });
  s.deflect = pole
    ? P(I, { hip: [0.14, 0.82, 0], yaw: 0.9, lean: -0.05, rh: [0.35, 1.3, 0.3], w: [-0.1, 0.7, 0.75] })
    : P(I, { hip: [0.14, 0.82, 0], yaw: 1.2, lean: -0.05, lh: [0.5, 1.75, 0.35], rh: [0.1, 1.05, 0.45], lp: 0, w: [-0.2, 1, 0.4] });
  s.recoil = P(I, { hip: [-0.18, 0.82, 0], yaw: 0.6, lean: -0.36, nod: -0.3, lh: [-0.25, 1.62, -0.5], rh: [-0.3, 1.5, 0.6], lp: 0, w: [-0.5, 0.8, 0.3], two: 0 });
  s.light = P(I, { hip: [-0.1, 0.84, 0], lean: -0.22, nod: -0.5, look: 0.4, lh: [0.25, 1.05, -0.3], rh: [-0.05, 1.0, 0.35], lp: 0, two: 0.5 });
  s.heavyHit = P(I, { hip: [-0.24, 0.76, 0], yaw: 0.3, lean: 0.55, nod: 0.4, lh: [0.3, 0.8, -0.2], rh: [0.25, 0.78, 0.22], lp: 0, two: 0 });
  s.air = P(I, { hip: [0, 0.6, 0], yaw: 0.2, lean: -0.3, nod: -0.4, lh: [0.3, 1.35, -0.55], rh: [0.25, 1.3, 0.55], lf: [0.45, 0.14, -0.18], rf: [0.3, 0.02, 0.2], lp: 0.5, rp: 0.6, lay: 1.2, two: 0, w: [0.3, 0.6, 0.5] });
  s.down = P(I, { hip: [-0.1, 0.16, 0], yaw: 0.1, lean: 0, lh: [0.05, 0.8, -0.6], rh: [0.1, 0.7, 0.62], lf: [0.0, -0.62, -0.16], rf: [0.24, -0.4, 0.18], lp: 0.7, rp: 0.4, lay: 1.5, two: 0, w: [0, 0.2, 1] });
  s.crouch = P(I, { hip: [-0.05, 0.42, 0], yaw: 0.5, lean: 0.6, lh: [0.35, 0.35, -0.25], rh: [0.1, 0.3, 0.35], lf: [0.25, 0, -0.16], rf: [-0.25, 0, 0.18], rp: 0.9, lp: 0 });
  s.crack = P(I, { hip: [-0.05, 0.72, 0], yaw: 0.2, lean: 0.4, nod: 0.6, lh: [0.3, 0.7, -0.3], rh: [0.2, 0.66, 0.34], lp: 0, two: 0, w: [0.6, -0.6, 0.3] });
  s.dash = P(I, { hip: [0.12, 0.72, 0], lean: 0.5, lf: [0.5, 0.05, -0.14], rf: [-0.55, 0.12, 0.14], rp: 1.1, lp: 0 });
  s.back = P(I, { hip: [-0.1, 0.74, 0], lean: 0.02, lf: [0.34, 0.12, -0.14], rf: [-0.42, 0.02, 0.17], lp: 0 });
  s.open = P(I, { hip: [0.05, 0.78, 0], lean: 0.25, lh: [0.6, 1.0, -0.35], rh: [0.45, 0.95, 0.3], lp: 0 });
  s.tech = P(I, { hip: [-0.12, 0.76, 0], yaw: 0, lean: -0.05, lh: [0.62, 1.28, -0.16], rh: [0.62, 1.28, 0.16], lp: 0, two: 0 });
  s.lift = P(I, { hip: [0, 0.8, 0], yaw: 0, lean: -0.1, lh: [0.55, 1.62, -0.14], rh: [0.55, 1.62, 0.14], lf: [0.3, 0, -0.24], rf: [-0.24, 0, 0.26], lp: 0, two: 0, w: [0.4, 0.4, 0.8] });
  s.slam = P(I, { hip: [0.18, 0.68, 0], yaw: 0, lean: 0.6, lh: [0.9, 0.66, -0.16], rh: [0.9, 0.66, 0.16], lf: [0.5, 0, -0.24], lp: 0, two: 0, w: [0.4, 0.4, 0.8] });
  s.held = P(I, { hip: [0, 0.98, 0], yaw: 0.1, lean: -0.2, nod: -0.4, lh: [0.4, 1.55, -0.12], rh: [0.4, 1.55, 0.12], lf: [0.12, 0.26, -0.16], rf: [-0.1, 0.22, 0.16], lp: 0.8, rp: 0.8, two: 0, lift: 0 });
  s.win = P(I, { hip: [0, 0.92, 0], yaw: 1.1, lean: -0.08, nod: -0.15, lh: [0.1, 0.98, -0.3], rh: [0.12, 1.95, 0.28], lf: [0.16, 0, -0.14], rf: [-0.14, 0, 0.16], lp: 0, rp: 0, two: 0, w: [0.1, 1, 0.1] });
  s.bow = P(I, { hip: [-0.05, 0.9, 0], yaw: 0.2, lean: 0.5, nod: 0.3, lh: [0.24, 1.02, -0.05], rh: [0.22, 1.0, 0.1], lf: [0.1, 0, -0.12], rf: [-0.08, 0, 0.14], lp: 0, rp: 0, two: 0, w: [0.1, 1, 0.1] });
}
// Winners each do their own thing.
STYLES.brannoc.win = P(STYLES.brannoc.win, { yaw: 0.6, lean: -0.15, lh: [0.36, 1.32, -0.04], rh: [0.36, 1.28, 0.08] });
STYLES.sefi.win = P(STYLES.sefi.win, { hip: [0, 0.62, 0], yaw: 1.0, lean: 0.2, lh: [0.3, 0.72, -0.2], rh: [0.45, 1.35, 0.1], lf: [0.32, 0, -0.2], rf: [-0.2, 0, 0.25], rp: 0.9 });
STYLES.maris.win = P(STYLES.maris.win, { hip: [0, 0.94, 0], yaw: 1.3, lean: -0.12, lh: [0.45, 1.55, -0.2], rh: [-0.35, 1.6, 0.35], lf: [0.3, 0.5, -0.05], rf: [0, 0, 0.05], lp: 0.8, rp: 0.3 });

const tmp = new Float32Array(SIZE), tmp2 = new Float32Array(SIZE);

function attack(res, S, m, t) {
  const [wind, hit, follow = hit] = S.atk[m.anim] || S.atk.jab;
  const strike = Math.max(3, Math.min(6, m.su * 0.3)), a = m.su - strike, b = m.su + m.ac + 1, total = m.su + m.ac + m.rc;
  if (t < a) {
    // Reach the windup early, then sink into it: that stillness is what a defender reads.
    const k = out(clamp(t / (a * 0.6)));
    mix(res, S.idle, wind, k);
    const hang = clamp((t - a * 0.6) / (a * 0.4));
    res[K.hip] -= 0.05 * hang; res[K.hip + 1] -= 0.02 * hang;
  } else if (t < m.su) mix(res, wind, hit, into(clamp((t - a + 1) / strike)));
  else if (t < b) mix(res, hit, follow, follow === hit ? 0 : clamp((t - m.su) / (b - m.su + 4)) * 0.8);
  else {
    const swing = follow === hit ? 0 : 6, u = t - b;
    if (u < swing) mix(res, hit, follow, 0.7 + 0.3 * (u / swing));
    else mix(res, follow, S.idle, ease(clamp((u - swing - 2) / Math.max(6, (total - b - swing) * 0.85))));
  }
  return res;
}

// gait: distance walked so far, so feet land where the ground is. vf, vs: speed forward and to the right.
export function poseFor(res, f, t, { gait = 0, vf = 0, vs = 0, phase = 'fight', winner = false, time = 0 } = {}) {
  const S = STYLES[FIGHTERS[f.ch].id], I = S.idle;
  const breathe = Math.sin(time * 2.6 + f.ch) * 0.012;
  res.set(I);
  res[K.hip + 1] += breathe; res[K.lh + 1] += breathe * 1.6; res[K.rh + 1] += breathe * 1.4;
  switch (f.st) {
    case 'idle':
      if (phase === 'intro') { const k = t < 60 ? ease(clamp((t - 12) / 18)) : 1 - ease(clamp((t - 66) / 22)); mix(res, I, S.bow, clamp(k)); if (t < 12) res[K.nod] += 0; }
      else if (winner) mix(res, I, S.win, ease(clamp((t - 14) / 24)));
      break;
    case 'walk': case 'run': {
      const run = f.st === 'run', sp = Math.sqrt(vf * vf + vs * vs) || 1, dx = vf / sp, dz = vs / sp;
      const ph = gait * (run ? 3.4 : 4.6), amp = run ? 0.42 : 0.17, lift = run ? 0.26 : 0.09;
      for (const [k, o] of [[K.lf, 0], [K.rf, Math.PI]]) {
        const s = Math.sin(ph + o), c = Math.cos(ph + o);
        if (run) { res[k] = 0.05; res[k + 2] *= 0.6; }
        res[k] += dx * s * amp; res[k + 2] += dz * s * amp; res[k + 1] += Math.max(0, c) * lift;
      }
      res[K.hip + 1] += Math.abs(Math.sin(ph)) * 0.025 - (run ? 0.06 : 0.01);
      res[K.lean] += dx * (run ? 0.42 : 0.06); res[K.side] += dz * 0.08;
      if (run) { res[K.lh] += Math.sin(ph + Math.PI) * 0.2; res[K.rh] += Math.sin(ph) * 0.2; res[K.lp] = 0; }
      break;
    }
    case 'dash': mix(res, I, S.dash, Math.sin(clamp(t / f.dur) * Math.PI * 0.8)); break;
    case 'back': mix(res, I, S.back, Math.sin(clamp(t / f.dur) * Math.PI)); res[K.lift] = Math.sin(clamp(t / 14) * Math.PI) * 0.1; break;
    case 'step': {
      const u = clamp(t / 16), k = Math.sin(u * Math.PI), d = -f.side; // side: 1 = own left
      res[K.hip + 1] -= 0.13 * k; res[K.side] += 0.42 * d * k; res[K.spin] = -d * 0.5 * k;
      const lead = d > 0 ? K.rf : K.lf, trail = d > 0 ? K.lf : K.rf;
      res[lead + 2] += d * 0.32 * Math.sin(clamp(u * 1.6) * Math.PI); res[lead + 1] += 0.16 * Math.sin(clamp(u * 1.8) * Math.PI);
      res[trail + 2] -= d * 0.3 * k; res[trail + 1] += 0.12 * Math.sin(clamp(u * 1.8 - 0.8) * Math.PI);
      break;
    }
    case 'parry': mix(res, I, S.parry, out(clamp(t / 3))); break;
    case 'guard': mix(res, S.parry, S.guard, out(clamp(t / 5))); break;
    case 'block': { const k = Math.exp(-t * 0.16); mix(res, S.guard, S.guard, 0); res[K.hip] -= 0.16 * k; res[K.lean] -= 0.24 * k; res[K.lh] -= 0.1 * k; res[K.rh] -= 0.1 * k; break; }
    case 'deflect': mix(res, S.parry, S.deflect, out(clamp(t / 4))); if (t > 9) { tmp2.set(res); mix(res, tmp2, I, ease(clamp((t - 9) / 8))); } break;
    case 'open': mix(res, S.open, I, ease(clamp(t / f.dur))); break;
    case 'feint': mix(res, I, S.dash, 0.25 * (1 - clamp(t / f.dur))); break;
    case 'attack': attack(res, S, FIGHTERS[f.ch].moves[f.mv], t); break;
    case 'parried': {
      const k = t < 5 ? out(t / 5) : 1 - ease(clamp((t - f.dur * 0.55) / (f.dur * 0.45)));
      mix(res, I, S.recoil, k); res[K.side] += Math.sin(t * 0.32) * 0.1 * k; break;
    }
    case 'hit': {
      const H = f.react ? S.heavyHit : S.light, k = t < 3 ? out(t / 3) : 1 - ease(clamp((t - f.dur * 0.4) / (f.dur * 0.6)));
      mix(res, I, H, k); break;
    }
    case 'crack': {
      const k = t < 6 ? out(t / 6) : 1 - ease(clamp((t - f.dur + 14) / 14));
      mix(res, I, t < 10 ? S.recoil : S.crack, k);
      if (t >= 10) { mix(tmp, S.recoil, S.crack, ease(clamp((t - 10) / 12))); mix(res, I, tmp, k); }
      res[K.side] += Math.sin(t * 0.13) * 0.22 * k; res[K.hip + 2] += Math.sin(t * 0.13) * 0.08 * k; res[K.look] += Math.sin(t * 0.17) * 0.5 * k;
      break;
    }
    case 'air': { mix(res, S.recoil, S.air, out(clamp(t / 7))); res[K.lay] = 0.2 + 1.15 * out(clamp(t / 16)); const w = Math.sin(t * 0.4) * 0.08; res[K.lh + 1] += w; res[K.rh + 1] -= w; break; }
    case 'down': mix(res, S.air, S.down, out(clamp(t / 6))); res[K.lift] = Math.max(0, Math.sin(clamp(t / 11) * Math.PI)) * 0.1; break;
    case 'rise': if (t < 12) mix(res, S.down, S.crouch, ease(t / 12)); else mix(res, S.crouch, I, ease(clamp((t - 12) / 12))); break;
    case 'throw':
      if (t < 12) mix(res, S.atk.grab[1], S.atk.grab[1], 0);
      else if (t < 36) mix(res, S.atk.grab[1], S.lift, ease(clamp((t - 12) / 14)));
      else if (t < 46) mix(res, S.lift, S.slam, into(clamp((t - 35) / 5)));
      else mix(res, S.slam, I, ease(clamp((t - 46) / 16)));
      break;
    case 'held': mix(res, I, S.held, out(clamp(t / 12))); res[K.lift] = 0.34 * ease(clamp((t - 12) / 14)); if (t > 12) { res[K.lf] += Math.sin(t * 0.5) * 0.1; res[K.rf] -= Math.sin(t * 0.5) * 0.1; } break;
    case 'tech': mix(res, S.tech, I, ease(clamp((t - 5) / 14))); break;
    case 'fall': res.set(S.air); res[K.lay] = 1.35 + t * 0.03; { const w = Math.sin(t * 0.45) * 0.25; res[K.lh + 1] += w; res[K.rh + 1] -= w; res[K.lf] += w; res[K.rf] -= w; } break;
  }
  return res;
}
// How many frames a state takes to blend in from whatever was on screen before.
export const BLEND = { attack: 3, parry: 1, block: 1, hit: 1, parried: 1, air: 2, held: 3, throw: 3, step: 3, dash: 3, back: 3, down: 2, crack: 1, deflect: 1, idle: 7, walk: 6, run: 5, rise: 2, guard: 3 };
