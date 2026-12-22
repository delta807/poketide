// The fighters' bodies. Each limb is one rigid faceted part, placed between two joints; the joints come from the pose by
// bending arms and legs to reach the hand and foot targets. Coats, sashes and braids are short chains that swing.
import * as THREE from '../vendor/three.module.min.js';
import { Shape, material } from './geo.js';
import { K, SIZE, STYLES, poseFor, mix, BLEND } from './anim.js';
import { FIGHTERS } from './fighters.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const BRONZE = '#c98a3a', DARKBRONZE = '#8a5a28';

// ------------------------------------------------------------------ looks. Every part is built along +y, front is +x, right is +z.
const limb = (r0, r1, len, color, o = {}) => new Shape().stack([[0, r0 * 0.8], [len * 0.12, r0], [len * 0.45, (r0 + r1) / 2 * (o.belly || 1.08)], [len * 0.92, r1], [len, r1 * 0.8]], { sides: 7, color });

const LOOKS = {
  otta: {
    size: 1.03, hipW: 0.105, shW: 0.185, spine: 0.52, arm: [0.29, 0.27], leg: [0.45, 0.45], ui: '#5b6fd6',
    build() {
      const coat = '#2f3f86', coatD = '#26336e', skin = '#d9a184', ochre = '#d99a2b', hair = '#cfd3dc', boot = '#3a2a26', red = '#a8324a';
      const torso = new Shape().stack([[-0.06, 0.15, 0.17], [0.08, 0.135, 0.155], [0.3, 0.155, 0.2], [0.46, 0.13, 0.21], [0.53, 0.07, 0.1]], { sides: 8, color: coat, turn: 0.39 })
        .stack([[0.42, 0.13, 0.15], [0.5, 0.15, 0.17], [0.57, 0.115, 0.125], [0.6, 0.08, 0.09]], { sides: 8, color: ochre }) // scarf
        .box(0.15, 0.33, 0.06, 0.03, 0.035, 0.035, BRONZE, 1).box(0.15, 0.22, 0.06, 0.03, 0.035, 0.035, BRONZE, 1).box(0.145, 0.11, 0.06, 0.03, 0.035, 0.035, BRONZE, 1)
        .stack([[0.0, 0.155, 0.175], [0.06, 0.15, 0.17]], { sides: 8, color: boot, turn: 0.39 });
      const pelvis = new Shape().stack([[-0.12, 0.12, 0.16], [0.02, 0.15, 0.175], [0.1, 0.13, 0.15]], { sides: 8, color: coatD, turn: 0.39 });
      const head = new Shape().stack([[-0.02, 0.05], [0.05, 0.055]], { sides: 6, color: skin })
        .stack([[0.02, 0.05, 0.05, 0.02], [0.07, 0.09, 0.08, 0.02], [0.16, 0.105, 0.09], [0.24, 0.095, 0.085, -0.005], [0.29, 0.05, 0.05, -0.01]], { sides: 8, color: skin, turn: 0.39 })
        .stack([[0.17, 0.112, 0.098, -0.018], [0.25, 0.112, 0.102, -0.016], [0.31, 0.06, 0.06, -0.02]], { sides: 8, color: hair, turn: 0.39 })
        .ball(-0.06, 0.34, 0, 0.055, hair).box(-0.06, 0.35, 0, 0.012, 0.012, 0.2, BRONZE, 1)
        .box(0.112, 0.145, 0, 0.03, 0.045, 0.024, skin).box(0.1, 0.175, 0.038, 0.012, 0.016, 0.026, '#1b1a24').box(0.1, 0.175, -0.038, 0.012, 0.016, 0.026, '#1b1a24')
        .box(0.102, 0.2, 0, 0.012, 0.012, 0.13, '#9aa0ad');
      for (const z of [-1, 1]) { // ringer's ear pads
        const pad = new Shape().stack([[0, 0.066], [0.03, 0.07], [0.055, 0.045]], { sides: 8, color: red });
        pad.apply(new THREE.Matrix4().makeRotationX(z * Math.PI / 2).setPosition(0, 0.16, z * 0.085)); head.add(pad);
      }
      head.stack([[0.24, 0.02, 0.118], [0.31, 0.02, 0.095], [0.325, 0.018, 0.03]], { sides: 4, color: '#6d2032' });
      const hand = new Shape().ball(0, 0.045, 0, 0.05, '#4a3630', { sy: 1.2 });
      const foot = new Shape().box(0.05, 0.045, 0, 0.23, 0.09, 0.1, boot).box(0.02, 0.0, 0, 0.27, 0.02, 0.11, '#1d1514');
      const upper = limb(0.068, 0.054, 0.29, coat), fore = limb(0.058, 0.05, 0.27, coat).stack([[0.2, 0.062], [0.27, 0.066]], { sides: 7, color: ochre });
      const weapon = new Shape().stack([[-0.72, 0.017], [1.0, 0.021]], { sides: 6, color: '#5a3b28' })
        .stack([[0.94, 0.03], [1.0, 0.05], [1.1, 0.088], [1.19, 0.1], [1.26, 0.075], [1.31, 0.03]], { sides: 8, color: BRONZE, shine: 1 })
        .stack([[0.6, 0.028], [0.64, 0.028]], { sides: 6, color: BRONZE, shine: 1 }).stack([[-0.78, 0.022], [-0.7, 0.03]], { sides: 6, color: BRONZE, shine: 1 });
      return { torso, pelvis, head, upper, fore, hand, thigh: limb(0.085, 0.062, 0.45, '#3b3f55'), shin: limb(0.066, 0.05, 0.45, boot, { belly: 1.2 }).stack([[0.0, 0.07], [0.06, 0.075]], { sides: 7, color: '#4e3932' }), foot, weapon };
    },
    cloth: [
      { from: 'hips', at: [-0.1, 0.0, -0.09], n: 5, len: 0.15, w: [0.2, 0.3], color: '#2f3f86', lining: '#b0563b' }, { from: 'hips', at: [-0.1, 0.0, 0.09], n: 5, len: 0.15, w: [0.2, 0.3], color: '#2b3a7c', lining: '#b0563b' },
      { from: 'chest', at: [-0.11, 0.0, 0.05], n: 6, len: 0.12, w: [0.1, 0.13], color: '#d99a2b' },
    ],
  },
  brannoc: {
    size: 1.12, hipW: 0.13, shW: 0.27, spine: 0.54, arm: [0.3, 0.28], leg: [0.43, 0.45], ui: '#e0653a',
    build() {
      const skin = '#7a4a32', apron = '#5d3a29', cloth = '#3a3d46', boot = '#26211f', ember = '#ff8a3a';
      const torso = new Shape().stack([[-0.06, 0.2, 0.2], [0.08, 0.2, 0.205], [0.3, 0.215, 0.275], [0.45, 0.185, 0.3], [0.55, 0.1, 0.16]], { sides: 8, color: skin, turn: 0.39 })
        .stack([[-0.07, 0.215, 0.18, 0.012], [0.1, 0.215, 0.18, 0.014], [0.33, 0.225, 0.19, 0.016], [0.4, 0.2, 0.15, 0.016]], { sides: 8, color: apron, turn: 0.39 })
        .box(0.0, 0.47, 0.13, 0.36, 0.05, 0.05, '#3f281d').box(0.0, 0.47, -0.13, 0.36, 0.05, 0.05, '#3f281d')
        .stack([[-0.03, 0.225, 0.22], [0.05, 0.22, 0.215]], { sides: 8, color: '#2e211b', turn: 0.39 }).box(0.225, 0.01, 0, 0.03, 0.09, 0.11, BRONZE, 1);
      const pelvis = new Shape().stack([[-0.14, 0.15, 0.19], [0.02, 0.19, 0.21], [0.1, 0.19, 0.2]], { sides: 8, color: cloth, turn: 0.39 });
      const head = new Shape().stack([[-0.04, 0.095], [0.05, 0.085]], { sides: 7, color: skin })
        .stack([[0.0, 0.07, 0.07, 0.03], [0.06, 0.105, 0.095, 0.02], [0.15, 0.115, 0.1], [0.23, 0.105, 0.095, -0.005], [0.285, 0.055, 0.055, -0.01]], { sides: 8, color: skin, turn: 0.39 })
        .stack([[-0.035, 0.05, 0.055, 0.075], [0.03, 0.085, 0.092, 0.05], [0.095, 0.095, 0.103, 0.034]], { sides: 7, color: '#2a1c18' }) // beard
        .stack([[0.0, 0.03, 0.034, 0.12], [-0.05, 0.02, 0.022, 0.12]].reverse(), { sides: 6, color: BRONZE, shine: 1 })
        .box(0.125, 0.135, 0, 0.035, 0.05, 0.032, skin).box(0.11, 0.17, 0.043, 0.014, 0.016, 0.03, '#140f10').box(0.11, 0.17, -0.043, 0.014, 0.016, 0.03, '#140f10').box(0.112, 0.2, 0, 0.026, 0.022, 0.16, '#2a1c18')
        .stack([[0.225, 0.123, 0.112, -0.004], [0.265, 0.12, 0.11, -0.006]], { sides: 8, color: '#241c1a', turn: 0.39 });
      // casting visor, pushed up
      head.quad([0.1, 0.25, -0.1], [0.1, 0.25, 0.1], [0.17, 0.37, 0.085], [0.17, 0.37, -0.085], [0.9, 0.35, 0.08], 0.4).quad([0.1, 0.25, 0.1], [0.1, 0.25, -0.1], [0.17, 0.37, -0.085], [0.17, 0.37, 0.085], [0.1, 0.08, 0.07], 0);
      const fist = new Shape().stack([[-0.1, 0.085], [-0.04, 0.115], [0.02, 0.125]], { sides: 7, color: DARKBRONZE, shine: 1 })
        .box(0, 0.11, 0, 0.21, 0.2, 0.22, BRONZE, 1).box(0.05, 0.225, 0, 0.13, 0.05, 0.2, DARKBRONZE, 1)
        .box(0.108, 0.1, 0, 0.01, 0.025, 0.18, ember).box(0, 0.03, 0.112, 0.15, 0.016, 0.01, ember).box(0, 0.03, -0.112, 0.15, 0.016, 0.01, ember);
      const foot = new Shape().box(0.05, 0.055, 0, 0.27, 0.11, 0.14, boot).box(0.13, 0.05, 0, 0.12, 0.1, 0.145, DARKBRONZE, 1);
      return { torso, pelvis, head, upper: limb(0.105, 0.078, 0.3, skin, { belly: 1.2 }), fore: limb(0.085, 0.072, 0.28, skin, { belly: 1.15 }).stack([[0.12, 0.092], [0.25, 0.096]], { sides: 7, color: '#3f281d' }), hand: fist, thigh: limb(0.12, 0.085, 0.43, cloth, { belly: 1.12 }), shin: limb(0.09, 0.07, 0.45, boot, { belly: 1.15 }), foot };
    },
    cloth: [{ from: 'hips', at: [0.2, 0.0, 0], n: 4, len: 0.15, w: [0.3, 0.34], color: '#5d3a29', lining: '#3f281d' }],
  },
  sefi: {
    size: 0.93, hipW: 0.09, shW: 0.165, spine: 0.49, arm: [0.27, 0.26], leg: [0.45, 0.46], ui: '#35b8a6',
    build() {
      const jacket = '#1f8a80', dark = '#18343c', skin = '#e8b894', yellow = '#f0c13a', wrap = '#d8d2c0';
      const torso = new Shape().stack([[-0.05, 0.11, 0.125], [0.08, 0.1, 0.115], [0.26, 0.125, 0.165], [0.4, 0.115, 0.18], [0.49, 0.06, 0.09]], { sides: 8, color: jacket, turn: 0.39 })
        .stack([[-0.05, 0.115, 0.13], [0.04, 0.107, 0.122]], { sides: 8, color: yellow, turn: 0.39 }).box(0.122, 0.24, 0, 0.02, 0.26, 0.02, yellow)
        .stack([[0.36, 0.14, 0.17, -0.02], [0.46, 0.14, 0.155, -0.02], [0.55, 0.1, 0.105, -0.03]], { sides: 8, color: dark });
      const pelvis = new Shape().stack([[-0.11, 0.09, 0.125], [0.0, 0.115, 0.135], [0.08, 0.1, 0.12]], { sides: 8, color: dark, turn: 0.39 });
      const head = new Shape().stack([[-0.03, 0.045], [0.05, 0.05]], { sides: 6, color: skin })
        .stack([[0.02, 0.045, 0.045, 0.025], [0.07, 0.085, 0.078, 0.016], [0.16, 0.1, 0.09], [0.24, 0.09, 0.085, -0.005]], { sides: 8, color: skin, turn: 0.39 })
        // hood swept back to two points, like a swift's tail
        .stack([[0.0, 0.1, 0.105, -0.05], [0.1, 0.122, 0.118, -0.045], [0.2, 0.128, 0.12, -0.035], [0.285, 0.1, 0.095, -0.035], [0.32, 0.04, 0.045, -0.05]], { sides: 8, color: jacket, turn: 0.39 })
        .box(0.108, 0.13, 0, 0.022, 0.03, 0.02, skin).box(0.1, 0.17, 0, 0.03, 0.05, 0.165, dark).box(0.118, 0.17, 0.04, 0.012, 0.034, 0.055, yellow, 0.6).box(0.118, 0.17, -0.04, 0.012, 0.034, 0.055, yellow, 0.6)
        .box(0.095, 0.23, 0.02, 0.03, 0.05, 0.09, '#5b3423');
      for (const z of [-1, 1]) {
        const a = [-0.08, 0.27, z * 0.03], b = [-0.12, 0.2, z * 0.1], c = [-0.14, 0.14, z * 0.05], tip = [-0.36, 0.3, z * 0.13], t = [0.012, 0.21, 0.19];
        for (const [p, q] of [[a, b], [b, c], [c, a]]) head.tri(p, q, tip, t).tri(q, p, tip, t);
      }
      const hand = new Shape().ball(0, 0.04, 0, 0.044, dark, { sy: 1.2 });
      const foot = new Shape().box(0.045, 0.04, 0, 0.21, 0.08, 0.085, yellow).box(0.03, 0.002, 0, 0.24, 0.018, 0.095, dark);
      const fork = new Shape().stack([[-0.1, 0.016], [0.13, 0.018]], { sides: 6, color: DARKBRONZE, shine: 1 }).ball(0, -0.11, 0, 0.026, BRONZE, { shine: 1 })
        .box(0, 0.15, 0, 0.13, 0.035, 0.026, BRONZE, 1).box(0.055, 0.36, 0, 0.022, 0.42, 0.026, BRONZE, 1).box(-0.055, 0.36, 0, 0.022, 0.42, 0.026, BRONZE, 1);
      return { torso, pelvis, head, upper: limb(0.058, 0.046, 0.27, jacket), fore: limb(0.046, 0.038, 0.26, dark), hand, thigh: limb(0.075, 0.055, 0.45, dark), shin: limb(0.055, 0.04, 0.46, wrap, { belly: 1.15 }).stack([[0.0, 0.058], [0.05, 0.06]], { sides: 7, color: dark }), foot, fork };
    },
    cloth: [{ from: 'chest', at: [-0.13, -0.02, -0.07], n: 5, len: 0.1, w: [0.13, 0.05], color: '#1f8a80', lining: '#f0c13a' }, { from: 'chest', at: [-0.13, -0.02, 0.07], n: 5, len: 0.1, w: [0.13, 0.05], color: '#1b7a72', lining: '#f0c13a' }],
  },
  maris: {
    size: 0.99, hipW: 0.1, shW: 0.17, spine: 0.5, arm: [0.28, 0.27], leg: [0.47, 0.47], ui: '#f0708a',
    build() {
      const coral = '#e8596a', sea = '#2c6f8e', skin = '#a8663f', hair = '#231a2c', wrap = '#f0dcc0';
      const torso = new Shape().stack([[-0.05, 0.1, 0.12], [0.07, 0.088, 0.105], [0.17, 0.1, 0.125]], { sides: 8, color: skin, turn: 0.39 })
        .stack([[0.14, 0.108, 0.13], [0.3, 0.14, 0.165], [0.42, 0.105, 0.17], [0.5, 0.055, 0.085]], { sides: 8, color: coral, turn: 0.39 })
        .stack([[0.45, 0.07, 0.09], [0.49, 0.068, 0.085]], { sides: 8, color: BRONZE, shine: 1 });
      const pelvis = new Shape().stack([[-0.12, 0.11, 0.155], [0.0, 0.13, 0.155], [0.07, 0.108, 0.125]], { sides: 8, color: sea, turn: 0.39 }).stack([[0.0, 0.138, 0.162], [0.075, 0.118, 0.135]], { sides: 8, color: coral, turn: 0.39 });
      const head = new Shape().stack([[-0.03, 0.044], [0.05, 0.048]], { sides: 6, color: skin })
        .stack([[0.02, 0.042, 0.042, 0.026], [0.07, 0.082, 0.074, 0.018], [0.16, 0.098, 0.086], [0.24, 0.09, 0.082, -0.005], [0.28, 0.045, 0.045, -0.01]], { sides: 8, color: skin, turn: 0.39 })
        .stack([[0.09, 0.085, 0.095, -0.04], [0.17, 0.108, 0.1, -0.022], [0.25, 0.108, 0.096, -0.014], [0.31, 0.06, 0.06, -0.025]], { sides: 8, color: hair, turn: 0.39 })
        .ball(-0.09, 0.3, 0, 0.06, hair).box(-0.075, 0.27, 0, 0.05, 0.022, 0.13, coral)
        .box(0.106, 0.13, 0, 0.022, 0.032, 0.02, skin).box(0.095, 0.17, 0.036, 0.012, 0.016, 0.028, '#fff3dd').box(0.095, 0.17, -0.036, 0.012, 0.016, 0.028, '#fff3dd').box(0.1, 0.169, 0.034, 0.01, 0.016, 0.012, '#1a1420').box(0.1, 0.169, -0.034, 0.01, 0.016, 0.012, '#1a1420')
        .box(0.098, 0.195, 0.036, 0.01, 0.01, 0.04, hair).box(0.098, 0.195, -0.036, 0.01, 0.01, 0.04, hair).box(0.0, 0.09, 0.092, 0.02, 0.04, 0.012, BRONZE, 1).box(0.0, 0.09, -0.092, 0.02, 0.04, 0.012, BRONZE, 1);
      const hand = new Shape().ball(0, 0.045, 0, 0.04, skin, { sy: 1.4 });
      const foot = new Shape().box(0.05, 0.03, 0, 0.2, 0.06, 0.075, skin).box(-0.02, 0.05, 0, 0.09, 0.05, 0.075, wrap);
      const shin = new Shape().stack([[0, 0.08], [0.1, 0.105], [0.24, 0.125], [0.3, 0.12]], { sides: 7, color: sea }).stack([[0.26, 0.05], [0.47, 0.036]], { sides: 6, color: skin })
        .stack([[0.39, 0.058], [0.42, 0.064], [0.45, 0.058]], { sides: 8, color: DARKBRONZE, shine: 1 });
      for (let i = 0; i < 6; i++) shin.ball(Math.cos(i * 1.047) * 0.066, 0.44, Math.sin(i * 1.047) * 0.066, 0.024, BRONZE, { sides: 5, shine: 1 });
      return { torso, pelvis, head, upper: limb(0.052, 0.042, 0.28, skin), fore: limb(0.043, 0.034, 0.27, skin).stack([[0.12, 0.048], [0.25, 0.043]], { sides: 7, color: wrap }), hand, thigh: limb(0.1, 0.092, 0.47, sea, { belly: 1.12 }), shin, foot };
    },
    cloth: [{ from: 'hips', at: [-0.08, 0.05, 0.13], n: 6, len: 0.14, w: [0.12, 0.16], color: '#e8596a', lining: '#f6b35a' }, { from: 'hips', at: [-0.1, 0.05, 0.06], n: 6, len: 0.12, w: [0.1, 0.13], color: '#d24a62', lining: '#f6b35a' }, { from: 'head', at: [-0.12, 0.28, 0], n: 7, len: 0.09, w: [0.05, 0.03], color: '#231a2c', lining: '#231a2c' }],
  },
};
export const uiColor = (ch) => LOOKS[FIGHTERS[ch].id].ui;

// ------------------------------------------------------------------ cloth
const ribbonMat = material({ side: THREE.DoubleSide, rim: 0.35 });
class Ribbon {
  constructor(spec, size) {
    this.spec = spec; this.len = spec.len * size; this.size = size;
    this.pts = Array.from({ length: spec.n }, () => ({ p: V(), q: V() }));
    const g = this.geo = new THREE.BufferGeometry(), tris = (spec.n - 1) * 2;
    this.pos = new Float32Array(tris * 9);
    const color = new Float32Array(tris * 9), c = new THREE.Color(spec.color), d = new THREE.Color(spec.lining || spec.color);
    for (let i = 0; i < tris * 3; i++) { const t = Math.floor(i / 6) / (spec.n - 1), k = c.clone().lerp(d, t > 0.72 ? 0.85 : 0).multiplyScalar(1 - 0.12 * (Math.floor(i / 3) % 2)); color.set([k.r, k.g, k.b], i * 3); }
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(color, 3));
    g.setAttribute('shine', new THREE.BufferAttribute(new Float32Array(tris * 3), 1));
    this.mesh = new THREE.Mesh(g, ribbonMat); this.mesh.frustumCulled = false; this.mesh.castShadow = true;
    this.fresh = true;
  }
  update(anchor, back, across, floorY, wind, dt) {
    const { pts, len, spec } = this, h = Math.min(2, dt * 60);
    if (this.fresh || pts[0].p.distanceToSquared(anchor) > 4) { pts.forEach((o, i) => { o.p.copy(anchor).addScaledVector(back, 0.03 * i); o.p.y -= len * i; o.q.copy(o.p); }); this.fresh = false; }
    pts[0].p.copy(anchor);
    for (let i = 1; i < pts.length; i++) {
      const o = pts[i], vx = (o.p.x - o.q.x) * 0.9, vy = (o.p.y - o.q.y) * 0.9, vz = (o.p.z - o.q.z) * 0.9;
      o.q.copy(o.p);
      o.p.x += vx + (wind.x + back.x * 0.0022) * h; o.p.y += vy - 0.0046 * h; o.p.z += vz + (wind.z + back.z * 0.0022) * h;
    }
    for (let k = 0; k < 3; k++) for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1].p, b = pts[i].p, d = tv.subVectors(b, a), l = d.length() || 1e-4;
      if (i === 1) b.copy(a).addScaledVector(d, len / l); else { const e = (l - len) / l / 2; a.addScaledVector(d, e); b.addScaledVector(d, -e); }
      if (b.y < floorY + 0.02) b.y = floorY + 0.02;
      pts[0].p.copy(anchor);
    }
    const P = this.pos, n = pts.length; let o = 0;
    const at = (i, s) => { const w = (spec.w[0] + (spec.w[1] - spec.w[0]) * (i / (n - 1))) * this.size * 0.5 * s, p = pts[i].p; P[o++] = p.x + across.x * w; P[o++] = p.y + across.y * w; P[o++] = p.z + across.z * w; };
    for (let i = 0; i + 1 < n; i++) { at(i, -1); at(i + 1, -1); at(i + 1, 1); at(i, -1); at(i + 1, 1); at(i, 1); }
    this.geo.attributes.position.needsUpdate = true;
  }
}

// ------------------------------------------------------------------ body
const tv = V(), m4 = new THREE.Matrix4(), ax = V(), ay = V(), az = V();
function span(mesh, a, b, front) { // stand a part on a, pointing at b, its +x side turned toward `front`
  ay.subVectors(b, a); if (ay.lengthSq() < 1e-8) ay.set(0, 1, 0); ay.normalize();
  az.crossVectors(front, ay); if (az.lengthSq() < 1e-6) az.set(0, 0, 1); az.normalize();
  ax.crossVectors(ay, az);
  mesh.matrix.makeBasis(ax, ay, az).setPosition(a);
}
function bend(out, a, target, l1, l2, pole) { // middle joint of a two-part limb; pulls the target in if it's out of reach
  const d = tv.subVectors(target, a); let l = d.length() || 1e-4; const max = (l1 + l2) * 0.995;
  if (l > max) { target.copy(a).addScaledVector(d, max / l); l = max; }
  d.normalize();
  const x = (l1 * l1 - l2 * l2 + l * l) / (2 * l), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  ax.copy(pole).addScaledVector(d, -pole.dot(d)); if (ax.lengthSq() < 1e-6) ax.set(0, 0, 1); ax.normalize();
  return out.copy(a).addScaledVector(d, x).addScaledVector(ax, h);
}

export class Fighter {
  constructor(ch) {
    this.ch = ch; const id = FIGHTERS[ch].id, L = this.look = LOOKS[id]; this.id = id;
    this.group = new THREE.Group(); this.body = new THREE.Group(); this.group.add(this.body);
    this.mat = material(); const parts = L.build();
    this.m = {};
    const make = (name, shape) => { const o = new THREE.Mesh(shape.geometry(), this.mat); o.castShadow = true; o.receiveShadow = true; o.matrixAutoUpdate = false; o.frustumCulled = false; this.body.add(o); this.m[name] = o; };
    for (const n of ['torso', 'pelvis', 'head']) make(n, parts[n]);
    for (const n of ['upper', 'fore', 'hand', 'thigh', 'shin', 'foot']) { make(n + 'L', parts[n]); make(n + 'R', parts[n]); }
    if (parts.weapon) make('weapon', parts.weapon);
    if (parts.fork) { make('forkL', parts.fork); make('forkR', parts.fork); }
    this.body.scale.setScalar(L.size);
    this.cloth = L.cloth.map((c) => new Ribbon(c, L.size));
    this.pose = Float32Array.from(STYLES[id].idle); this.goal = new Float32Array(SIZE); this.from = new Float32Array(SIZE);
    this.key = ''; this.lastT = 0; this.blend = 1; this.gait = 0; this.time = Math.random() * 9;
    this.j = Object.fromEntries(['hips', 'neck', 'headTop', 'shL', 'shR', 'elL', 'elR', 'haL', 'haR', 'hiL', 'hiR', 'knL', 'knR', 'ftL', 'ftR', 'tip', 'tipL', 'butt'].map((n) => [n, V()]));
    this.world = Object.fromEntries(['haL', 'haR', 'ftL', 'ftR', 'tip', 'tipL', 'neck', 'hips'].map((n) => [n, V()]));
    this.flash = this.mat.userData.flash.value;
  }
  addTo(scene) { scene.add(this.group); this.cloth.forEach((c) => scene.add(c.mesh)); return this; }
  dispose() { this.group.removeFromParent(); this.cloth.forEach((c) => { c.mesh.removeFromParent(); c.geo.dispose(); }); for (const n in this.m) this.m[n].geometry.dispose(); this.mat.dispose(); }

  // f: sim state for this fighter (already interpolated x, y, z). opts.mirror flips handedness so both chests face the camera.
  update(f, t, dt, { mirror = false, frozen = false, phase = 'fight', winner = false, moved = [0, 0], wind = V(), shake = 0 } = {}) {
    if (!frozen) { this.time += dt; this.gait += Math.sqrt(moved[0] ** 2 + moved[1] ** 2) / this.look.size; }
    // A new state, or the same one starting over. Small steps back are online play correcting itself, not a restart.
    const key = f.st + f.mv;
    if (key !== this.key || (f.t <= 2 && this.lastT > 6)) { this.key = key; this.from.set(this.pose); this.blend = 0; this.span = BLEND[f.st] || 4; }
    this.lastT = f.t;
    if (!frozen) this.blend = Math.min(1, this.blend + dt * 60 / this.span);
    poseFor(this.goal, f, t, { gait: this.gait, vf: moved[0], vs: mirror ? -moved[1] : moved[1], phase, winner, time: this.time });
    if (mirror && f.st === 'step') { this.goal[K.side] *= -1; this.goal[K.spin] *= -1; }
    if (this.blend < 1) mix(this.pose, this.from, this.goal, this.blend); else this.pose.set(this.goal);
    this.solve(this.pose);
    const g = this.group;
    g.position.set(f.x, f.y, f.z); if (shake) g.position.x += shake;
    g.rotation.y = Math.atan2(-f.fz, f.fx); g.scale.z = mirror ? -1 : 1;
    g.updateMatrixWorld(true);
    for (const n in this.world) this.world[n].copy(this.j[n]).applyMatrix4(this.body.matrixWorld);
    this.drape(dt, wind);
  }

  solve(p) {
    const { look: L, j, m } = this, legScale = (L.leg[0] + L.leg[1]) / 0.88;
    j.hips.set(p[0], p[1] * legScale, p[2]);
    const yaw = p[K.yaw], front = this.front || (this.front = V()), right = this.right || (this.right = V()), up = this.up || (this.up = V());
    front.set(Math.cos(yaw), 0, Math.sin(yaw)); right.set(-Math.sin(yaw), 0, Math.cos(yaw));
    up.set(Math.sin(p[K.lean]), Math.cos(p[K.lean]) * Math.cos(p[K.side]), Math.sin(p[K.side])).normalize();
    j.neck.copy(j.hips).addScaledVector(up, L.spine);
    // Shoulders ride on the tilted chest.
    const fr = this.fr || (this.fr = V()), ri = this.ri || (this.ri = V());
    ri.crossVectors(front, up).normalize(); fr.crossVectors(up, ri).normalize();
    const sh = this.shc || (this.shc = V()); sh.copy(j.hips).addScaledVector(up, L.spine * 0.86);
    j.shR.copy(sh).addScaledVector(ri, L.shW); j.shL.copy(sh).addScaledVector(ri, -L.shW);
    const hf = this.hf || (this.hf = V()), hr = this.hr || (this.hr = V()), hy = yaw * 0.6; hf.set(Math.cos(hy), 0, Math.sin(hy)); hr.set(-Math.sin(hy), 0, Math.cos(hy));
    j.hiR.copy(j.hips).addScaledVector(hr, L.hipW); j.hiL.copy(j.hips).addScaledVector(hr, -L.hipW); j.hiR.y -= 0.05; j.hiL.y -= 0.05;

    // Hands. A two-handed pole pulls the left hand onto the shaft.
    const wd = this.wd || (this.wd = V()); wd.set(p[22], p[23], p[24]); if (wd.lengthSq() < 1e-4) wd.set(0, 1, 0); wd.normalize();
    j.haR.set(p[K.rh], p[K.rh + 1], p[K.rh + 2]); j.haL.set(p[K.lh], p[K.lh + 1], p[K.lh + 2]);
    const pole = this.pv || (this.pv = V());
    const arm = (s, sg) => { pole.copy(ri).multiplyScalar(sg * 0.55).addScaledVector(up, -1).addScaledVector(fr, -0.25); bend(j['el' + s], j['sh' + s], j['ha' + s], L.arm[0], L.arm[1], pole); };
    arm('R', 1);
    if (m.weapon && p[K.two] > 0) { tv.copy(j.haR).addScaledVector(wd, 0.46); j.haL.lerp(tv, p[K.two]); }
    arm('L', -1);

    const ankle = 0.085;
    j.ftL.set(p[K.lf], p[K.lf + 1] + ankle, p[K.lf + 2]); j.ftR.set(p[K.rf], p[K.rf + 1] + ankle, p[K.rf + 2]);
    if (p[K.lp] > 0) j.ftL.y += p[K.lp] * 0.09; if (p[K.rp] > 0) j.ftR.y += p[K.rp] * 0.09;
    const leg = (s, sg) => { pole.copy(hf).addScaledVector(hr, sg * 0.25); pole.y += 0.15; pole.x += 0.5; bend(j['kn' + s], j['hi' + s], j['ft' + s], L.leg[0], L.leg[1], pole); };
    leg('L', -1); leg('R', 1);

    span(m.torso, j.hips, j.neck, front); span(m.pelvis, j.hips, tv.copy(j.hips).setY(j.hips.y + 1).clone(), hf);
    const look = p[K.look], nod = p[K.nod], hd = this.hd || (this.hd = V()), hu = this.hu || (this.hu = V());
    hd.set(Math.cos(look), 0, Math.sin(look)); hu.copy(up).multiplyScalar(0.45).add(tv.set(0, 1, 0)).addScaledVector(hd, nod).normalize();
    j.headTop.copy(j.neck).add(hu); span(m.head, j.neck, j.headTop, hd);
    for (const s of ['L', 'R']) {
      span(m['upper' + s], j['sh' + s], j['el' + s], fr); span(m['fore' + s], j['el' + s], j['ha' + s], fr);
      const past = this['past' + s] || (this['past' + s] = V()); past.subVectors(j['ha' + s], j['el' + s]).normalize().add(j['ha' + s]); span(m['hand' + s], j['ha' + s], past, fr);
      span(m['thigh' + s], j['hi' + s], j['kn' + s], hf); span(m['shin' + s], j['kn' + s], j['ft' + s], hf);
      // Foot: flat on the ground, or following the shin when it's in the air.
      const ft = j['ft' + s], pitch = p[s === 'L' ? K.lp : K.rp], raised = Math.min(1, Math.max(0, (ft.y - 0.3) / 0.3));
      ay.subVectors(j['kn' + s], ft).normalize(); const fu = this['fu' + s] || (this['fu' + s] = V()); fu.set(Math.sin(pitch) , Math.cos(pitch), 0).lerp(ay, raised * 0.85).normalize();
      const toe = this['toe' + s] || (this['toe' + s] = V()); toe.copy(hf).multiplyScalar(0.5); toe.x += 0.6; if (raised > 0) toe.y += raised * 0.6;
      pole.copy(ft).addScaledVector(fu, 1); const o = m['foot' + s]; span(o, ft, pole, toe.normalize()); o.matrix.multiply(m4.makeTranslation(0, -ankle, 0));
    }
    if (m.weapon) { tv.copy(j.haR).add(wd); span(m.weapon, j.haR, tv.clone(), up); j.tip.copy(j.haR).addScaledVector(wd, 1.2); j.butt.copy(j.haR).addScaledVector(wd, -0.7); }
    if (m.forkR) for (const s of ['R', 'L']) {
      const d = this.fd || (this.fd = V()); d.subVectors(j['ha' + s], j['el' + s]).normalize().multiplyScalar(0.75).add(tv.copy(wd).multiplyScalar(0.6)).normalize();
      pole.copy(j['ha' + s]).add(d); span(m['fork' + s], j['ha' + s], pole, up); j[s === 'R' ? 'tip' : 'tipL'].copy(j['ha' + s]).addScaledVector(d, 0.55);
    }
    // Whole-body turn, tip-over and lift, all about the hips.
    const b = this.body, s = this.look.size; b.rotation.set(0, p[K.spin], p[K.lay], 'YZX');
    tv.copy(j.hips).multiplyScalar(s).applyEuler(b.rotation); b.position.copy(j.hips).multiplyScalar(s).sub(tv); b.position.y += p[K.lift];
  }

  drape(dt, wind) {
    const q = this.body.matrixWorld, n = this.nrm || (this.nrm = new THREE.Matrix4()); n.extractRotation(q);
    this.cloth.forEach((c, i) => {
      const [x, y, z] = c.spec.at, base = c.spec.from === 'hips' ? this.m.pelvis : c.spec.from === 'head' ? this.m.head : this.m.torso;
      const a = c.a || (c.a = V()), b = c.b || (c.b = V()), w = c.w || (c.w = V());
      a.set(x, y + (c.spec.from === 'chest' ? this.look.spine * 0.9 : 0), z).applyMatrix4(base.matrix).applyMatrix4(q);
      const e = base.matrix.elements, dir = Math.sign(x) || -1;
      b.set(e[0] * dir, e[1] * dir, e[2] * dir).transformDirection(q); w.set(e[8], e[9], e[10]).transformDirection(q);
      const gust = c.g || (c.g = V()); gust.copy(wind).multiplyScalar(0.7 + 0.5 * Math.sin(this.time * 3.1 + i * 1.7));
      c.update(a, b, w, 0, gust, dt);
    });
  }
}
