// Sparks, shock rings, flashes, dust and the trails that show what kind of attack is coming.
import * as THREE from '../vendor/three.module.min.js';
import { FIGHTERS } from './fighters.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), tmp = V(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), UP = V(0, 1, 0), sc = V();
export const TINT = { line: '#dff1ff', arc: '#ffc24a', throw: '#ff4d5e', toll: '#ff8a4a' };

const spriteMat = (frag) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  uniforms: { c: { value: new THREE.Color() }, k: { value: 0 } },
  vertexShader: 'varying vec2 u; void main(){ u = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform vec3 c; uniform float k; varying vec2 u; void main(){ float r = length(u); float a; ${frag} gl_FragColor = vec4(c * a, a); }`,
});
const FLASH = 'float s = max(0.0, 1.0 - abs(u.x) * abs(u.y) * 60.0) * max(0.0, 1.0 - r); a = (pow(max(0.0, 1.0 - r), 3.0) * 1.3 + s * 0.9) * (1.0 - k);';
const RING = 'float w = 0.05 + 0.16 * (1.0 - k); a = smoothstep(w, 0.0, abs(r - 0.82)) * (1.0 - k) * 0.95;';

export class Fx {
  constructor(scene) {
    this.scene = scene;
    const plane = new THREE.PlaneGeometry(2, 2);
    const pool = (n, frag) => Array.from({ length: n }, () => { const m = new THREE.Mesh(plane, spriteMat(frag)); m.visible = false; m.renderOrder = 5; m.frustumCulled = false; scene.add(m); return { m, t: 1, life: 1, size: 1, grow: 0, flat: false }; });
    this.flashes = pool(8, FLASH); this.rings = pool(6, RING);
    const N = this.N = 110;
    this.shards = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.03), new THREE.MeshBasicMaterial({ color: '#fff', toneMapped: false }), N);
    this.shards.frustumCulled = false; this.shards.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3); scene.add(this.shards);
    this.s = Array.from({ length: N }, () => ({ p: V(0, -99, 0), v: V(), t: 0, life: 1, size: 1, drag: 0.94, g: 0.006 })); this.next = 0;
    this.trails = [0, 1].map(() => new Trail(scene));
    this.col = new THREE.Color();
  }
  one(list, p, color, size, life, grow = 0, flat = false) {
    const o = list.reduce((a, b) => (b.t / b.life > a.t / a.life ? b : a)); Object.assign(o, { t: 0, life, size, grow, flat });
    o.m.position.copy(p); o.m.material.uniforms.c.value.set(color); o.m.visible = true; o.m.rotation.set(0, 0, Math.random() * 0.6 - 0.3); return o;
  }
  flash(p, color, size, life = 0.16) { return this.one(this.flashes, p, color, size, life); }
  shock(p, color, size, life = 0.35, flat = false) { return this.one(this.rings, p, color, size, life, 1, flat); }
  spray(p, dir, color, n, speed, { spread = 0.8, size = 1, life = 0.45, g = 0.006 } = {}) {
    this.col.set(color);
    for (let i = 0; i < n; i++) {
      const k = this.next = (this.next + 1) % this.N, o = this.s[k];
      o.p.copy(p); o.v.set((Math.random() - 0.5) * spread, (Math.random() - 0.3) * spread, (Math.random() - 0.5) * spread).add(tmp.copy(dir).multiplyScalar(0.4 + Math.random() * 0.8)).multiplyScalar(speed);
      o.t = 0; o.life = life * (0.5 + Math.random() * 0.8); o.size = size * (0.6 + Math.random()); o.g = g; this.shards.setColorAt(k, this.col);
    }
    this.shards.instanceColor.needsUpdate = true;
  }
  update(dt, cam, slow) {
    const h = dt * 60 * slow;
    for (const list of [this.flashes, this.rings]) for (const o of list) {
      if (!o.m.visible) continue;
      o.t += dt * slow; const k = o.t / o.life; if (k >= 1) { o.m.visible = false; continue; }
      const e = 1 - (1 - k) * (1 - k); o.m.material.uniforms.k.value = k; o.m.scale.setScalar(o.size * (o.grow ? 0.15 + e * 0.85 : 0.8 + 0.35 * e));
      if (o.flat) o.m.rotation.set(-Math.PI / 2, 0, 0); else { const z = o.m.rotation.z; o.m.quaternion.copy(cam.quaternion); if (!o.grow) o.m.rotateZ(z * 0); }
    }
    for (let i = 0; i < this.N; i++) {
      const o = this.s[i]; o.t += dt * slow; const k = 1 - o.t / o.life;
      if (k <= 0) { m4.makeScale(0, 0, 0); this.shards.setMatrixAt(i, m4); continue; }
      o.v.multiplyScalar(Math.pow(o.drag, h)); o.v.y -= o.g * h; o.p.addScaledVector(o.v, h); if (o.p.y < 0.02 && o.p.x ** 2 + o.p.z ** 2 < 46) { o.p.y = 0.02; o.v.y *= -0.4; }
      const sp = o.v.length(); q.setFromUnitVectors(UP, tmp.copy(o.v).divideScalar(sp || 1)); m4.compose(o.p, q, sc.set(k * o.size, (0.6 + sp * 34) * o.size * (0.4 + k), k * o.size)); this.shards.setMatrixAt(i, m4);
    }
    this.shards.instanceMatrix.needsUpdate = true;
  }
  clear() { this.trails.forEach((t) => t.clear()); }

  // Follow the striking end of the attack while it matters.
  trail(i, fighter, f, t) {
    const tr = this.trails[i]; let on = false;
    if (f.st === 'attack') {
      const m = FIGHTERS[f.ch].moves[f.mv];
      if (m.kind !== 'throw' && t > m.su - 7 && t < m.su + m.ac + 4) {
        on = true; const id = fighter.id, w = fighter.world, left = m.anim === 'jab' || (id === 'maris' && m.anim === 'backslash');
        const [tip, root] = id === 'otta' ? [w.tip, w.haR] : id === 'maris' ? [left ? w.ftL : w.ftR, w.hips] : id === 'sefi' ? (left ? [w.tipL, w.haL] : [w.tip, w.haR]) : [left ? w.haL : w.haR, w.neck];
        tr.add(tip, root, f.mv === 'X' ? TINT.toll : TINT[m.kind], id === 'otta' ? 0.35 : id === 'sefi' ? 0.55 : 0.28);
      }
    }
    if (!on) tr.fade();
    tr.draw();
  }
}

class Trail {
  constructor(scene) {
    this.n = 12; this.list = []; this.geo = new THREE.BufferGeometry(); this.pos = new Float32Array(this.n * 6 * 3); this.a = new Float32Array(this.n * 6);
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); this.geo.setAttribute('a', new THREE.BufferAttribute(this.a, 1));
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color() } },
      vertexShader: 'attribute float a; varying float v; void main(){ v = a; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 c; varying float v; void main(){ gl_FragColor = vec4(c, v * v * 0.85); }',
    });
    const mesh = new THREE.Mesh(this.geo, this.mat); mesh.frustumCulled = false; mesh.renderOrder = 4; scene.add(mesh);
  }
  add(tip, root, color, width) { this.mat.uniforms.c.value.set(color); this.list.push([tip.clone(), tip.clone().lerp(root, width)]); if (this.list.length > this.n) this.list.shift(); }
  fade() { this.list.shift(); }
  clear() { this.list.length = 0; this.draw(); }
  draw() {
    const L = this.list; this.pos.fill(0); this.a.fill(0); let o = 0, k = 0;
    const put = (v, a) => { this.pos[o++] = v.x; this.pos[o++] = v.y; this.pos[o++] = v.z; this.a[k++] = a; };
    for (let i = 0; i + 1 < L.length; i++) { const [a, b] = L[i], [c, d] = L[i + 1], u = i / L.length, w = (i + 1) / L.length; put(a, u); put(c, w); put(d, 0); put(a, u); put(d, 0); put(b, 0); }
    this.geo.attributes.position.needsUpdate = this.geo.attributes.a.needsUpdate = true;
  }
}
