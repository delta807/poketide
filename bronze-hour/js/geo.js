// Small faceted shapes with colour baked into the corners, and the one material that lights everything.
import * as THREE from '../vendor/three.module.min.js';

const col = new THREE.Color();
export const rgb = (hex) => { col.set(hex); return [col.r, col.g, col.b]; };

// Collects triangles. shine: 0 cloth and skin, 1 polished bronze.
export class Shape {
  constructor() { this.p = []; this.c = []; this.s = []; }
  tri(a, b, c, color, shine = 0) {
    this.p.push(...a, ...b, ...c);
    for (let i = 0; i < 3; i++) { this.c.push(...color); this.s.push(shine); }
    return this;
  }
  quad(a, b, c, d, color, shine) { return this.tri(a, b, c, color, shine).tri(a, c, d, color, shine); }
  // Rings stacked along y: [y, radiusX, radiusZ, offsetX, offsetZ, colour]. The base of every limb, head and bell.
  stack(rings, { sides = 7, color = '#fff', shine = 0, turn = 0, at = [0, 0, 0], caps = true, dark = 0.8 } = {}) {
    const pts = rings.map(([y, rx, rz = rx, ox = 0, oz = 0]) => Array.from({ length: sides }, (_, i) => {
      const a = turn + (i / sides) * Math.PI * 2;
      return [at[0] + ox + Math.cos(a) * rx, at[1] + y, at[2] + oz + Math.sin(a) * rz];
    }));
    const up = rings[rings.length - 1][0] >= rings[0][0];
    for (let r = 0; r + 1 < rings.length; r++) {
      const base = rgb(rings[r][5] || color);
      for (let i = 0; i < sides; i++) {
        const j = (i + 1) % sides, [a, b, c, d] = [pts[r][i], pts[r + 1][i], pts[r + 1][j], pts[r][j]];
        const k = shine ? 1 : dark + (1 - dark) * (0.5 + 0.5 * Math.sin(i * 2.4 + r * 1.7)); // facets differ a little, like cut card
        const tint = base.map((v) => v * k);
        if (up) this.quad(a, b, c, d, tint, shine); else this.quad(d, c, b, a, tint, shine);
      }
    }
    if (caps) {
      for (const [ring, flip, r] of [[pts[0], up, 0], [pts[pts.length - 1], !up, rings.length - 1]]) {
        const tint = rgb(rings[r][5] || color).map((v) => v * 0.92);
        for (let i = 1; i + 1 < sides; i++) flip ? this.tri(ring[0], ring[i], ring[i + 1], tint, shine) : this.tri(ring[0], ring[i + 1], ring[i], tint, shine);
      }
    }
    return this;
  }
  ball(x, y, z, r, color, { sides = 7, shine = 0, sy = 1, sx = 1, sz = 1 } = {}) {
    const rings = [-0.95, -0.6, 0, 0.6, 0.95].map((t) => { const q = Math.sqrt(1 - t * t) * r; return [t * r * sy, q * sx, q * sz]; });
    return this.stack(rings, { sides, color, shine, at: [x, y, z] });
  }
  box(x, y, z, w, h, d, color, shine = 0) {
    const [a, b, c] = [w / 2, h / 2, d / 2], base = rgb(color), v = (i, j, k) => [x + i * a, y + j * b, z + k * c];
    const f = (p, q, r, s, m) => this.quad(p, q, r, s, base.map((n) => n * m), shine);
    f(v(-1, -1, 1), v(1, -1, 1), v(1, 1, 1), v(-1, 1, 1), 1); f(v(1, -1, -1), v(-1, -1, -1), v(-1, 1, -1), v(1, 1, -1), 0.92);
    f(v(1, -1, 1), v(1, -1, -1), v(1, 1, -1), v(1, 1, 1), 0.96); f(v(-1, -1, -1), v(-1, -1, 1), v(-1, 1, 1), v(-1, 1, -1), 0.88);
    f(v(-1, 1, 1), v(1, 1, 1), v(1, 1, -1), v(-1, 1, -1), 1.05); f(v(-1, -1, -1), v(1, -1, -1), v(1, -1, 1), v(-1, -1, 1), 0.7);
    return this;
  }
  // Turn everything added so far.
  apply(matrix) {
    const v = new THREE.Vector3();
    for (let i = 0; i < this.p.length; i += 3) { v.set(this.p[i], this.p[i + 1], this.p[i + 2]).applyMatrix4(matrix); this.p[i] = v.x; this.p[i + 1] = v.y; this.p[i + 2] = v.z; }
    return this;
  }
  add(other) { for (const k of ['p', 'c', 's']) for (const v of other[k]) this[k].push(v); return this; }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('shine', new THREE.Float32BufferAttribute(this.s, 1));
    g.computeVertexNormals();
    return g;
  }
}

// Light and sky colours shared by every material, so a change of weather is one assignment.
export const air = {
  uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uLow: { value: new THREE.Color() },
  uGround: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3(1, 0.3, 0) }, uSunCol: { value: new THREE.Color() },
};

export function material({ rim = 0.55, side = THREE.FrontSide } = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side });
  m.userData.flash = { value: new THREE.Vector4(1, 1, 1, 0) };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, air, { uFlash: m.userData.flash, uRim: { value: rim } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float shine; varying float vShine; varying vec3 vW;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvShine = shine; vW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying float vShine; varying vec3 vW; uniform vec3 uTop, uMid, uLow, uGround, uSunDir, uSunCol; uniform vec4 uFlash; uniform float uRim;`)
      .replace('#include <opaque_fragment>', `
        vec3 wn = inverseTransformDirection(normal, viewMatrix), wv = normalize(cameraPosition - vW), rf = reflect(-wv, wn);
        float fres = pow(1.0 - max(dot(wn, wv), 0.0), 3.0);
        vec3 env = mix(uGround, uLow, smoothstep(-0.35, 0.02, rf.y));
        env = mix(env, uMid, smoothstep(0.02, 0.3, rf.y)); env = mix(env, uTop, smoothstep(0.3, 0.9, rf.y));
        float glint = pow(max(dot(rf, uSunDir), 0.0), 24.0);
        env = mix(env, vec3(dot(env, vec3(0.3, 0.55, 0.15))), 0.55); // keep bronze yellow under a red sky
        vec3 metal = diffuseColor.rgb * (env * 2.1 + uSunCol * glint * 3.0) + outgoingLight * 0.3;
        outgoingLight = mix(outgoingLight, metal, vShine);
        outgoingLight += mix(uLow, uSunCol, 0.4) * fres * uRim * smoothstep(-0.4, 0.5, wn.y + 0.2);
        outgoingLight = mix(outgoingLight, uFlash.rgb, uFlash.a);
        #include <opaque_fragment>`);
  };
  return m;
}
