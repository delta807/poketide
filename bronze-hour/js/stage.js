// The bell court: the mouth of one enormous upturned bell, hung above the clouds, with smaller bells ringed around it.
import * as THREE from '../vendor/three.module.min.js';
import { Shape, material, air, rgb } from './geo.js';
import { RULES } from './sim.js';

const R = RULES.ring + 0.45;
export const WEATHER = {
  dusk: { name: 'Bronze Hour', top: '#24386b', mid: '#d9694a', low: '#ffc069', ground: '#5a2f3a', sun: '#ffd9a0', dir: [-0.55, 0.2, -0.82], key: 3.1, fill: '#7f8fd0', fillK: 1.25, cloud: ['#8a4a63', '#ffb27a'] },
  storm: { name: 'Storm Watch', top: '#0d1a26', mid: '#2f6a70', low: '#a9d6c0', ground: '#13242b', sun: '#d8fff0', dir: [0.5, 0.32, -0.8], key: 2.6, fill: '#5b8fa6', fillK: 1.35, cloud: ['#1d3c47', '#79b3a8'] },
  dawn: { name: 'First Toll', top: '#5a7fc0', mid: '#e8a7b6', low: '#fff0c8', ground: '#6a5a80', sun: '#fff2d6', dir: [-0.3, 0.42, -0.86], key: 3, fill: '#a9b8ee', fillK: 1.35, cloud: ['#8f8fc4', '#ffe3d6'] },
};

function bell(shape, { at = [0, 0, 0], r = 1, h = 1.3, color = '#b87a32', shine = 1, sides = 12 }) {
  return shape.stack([[0, r], [h * 0.06, r * 0.96], [h * 0.16, r * 0.82], [h * 0.5, r * 0.6], [h * 0.85, r * 0.5], [h * 0.97, r * 0.3], [h, r * 0.12]].reverse().map(([y, a]) => [y, a]), { sides, color, shine, at, caps: false });
}

function court() {
  const s = new Shape(), N = 48;
  // Boards: three rings of segments, each a slightly different brown.
  const rings = [[0.0, 1.05], [1.13, 2.9], [2.98, 4.6], [4.68, RULES.ring - 0.25]], tones = ['#4a3550', '#5a3d4c', '#523a50', '#60424b'];
  rings.forEach(([a, b], k) => {
    const n = k ? 12 * (k + 1) : 12;
    for (let i = 0; i < n; i++) {
      const p = (i + 0.03) / n * 6.2832, q = (i + 0.97) / n * 6.2832, tint = rgb(tones[k]).map((v) => v * (0.82 + 0.3 * Math.abs(Math.sin(i * 7.3 + k * 3))));
      const at = (r, t) => [Math.cos(t) * r, 0, Math.sin(t) * r];
      s.quad(at(a, q), at(b, q), at(b, p), at(a, p), tint, 0.06);
    }
  });
  const flat = (a, b, y, color, shine, n = 72) => { for (let i = 0; i < n; i++) { const p = i / n * 6.28319, q = (i + 1) / n * 6.28319, at = (r, t) => [Math.cos(t) * r, y, Math.sin(t) * r]; s.quad(at(a, q), at(b, q), at(b, p), at(a, p), rgb(color), shine); } };
  flat(0, RULES.ring + 0.1, -0.012, '#2a1c2c', 0);
  flat(1.05, 1.13, 0.004, '#c98a3a', 0.9); flat(2.9, 2.98, 0.004, '#c98a3a', 0.9); flat(4.6, 4.68, 0.004, '#c98a3a', 0.9);
  // Twelve hour marks and a sunburst in the middle.
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * 6.28319, c = Math.cos(a), d = Math.sin(a), w = i % 3 ? 0.05 : 0.11, r0 = i % 3 ? 5.05 : 4.85;
    const p = (r, k) => [c * r - d * k, 0.005, d * r + c * k];
    s.quad(p(r0, w), p(RULES.ring - 0.35, w * 1.4), p(RULES.ring - 0.35, -w * 1.4), p(r0, -w), rgb('#d79a48'), 0.9);
    const e = (r, t) => [Math.cos(t) * r, 0.006, Math.sin(t) * r];
    s.tri(e(0.28, a + 0.26), e(0.92, a), e(0.28, a - 0.26), rgb(i % 2 ? '#a86a2c' : '#dba04c'), 0.9);
  }
  flat(0, 0.27, 0.007, '#e8b45c', 0.9, 24);
  // The lip: raised bronze, glowing where the ring ends.
  s.stack([[-0.02, RULES.ring - 0.22], [0.07, RULES.ring - 0.12], [0.1, R - 0.05], [0.02, R + 0.1], [-0.35, R + 0.05], [-0.8, R - 0.35], [-2.2, R - 1.2], [-4.6, R - 2.1], [-7.2, R - 2.7], [-8.4, R - 4.6]].map(([y, r]) => [y, r]).reverse(), { sides: N, color: '#b0702e', shine: 1, caps: false });
  for (const y of [-1.0, -1.35, -5.0, -5.4]) { const r = y > -2 ? R - 0.45 - (-(y + 0.8)) * 0.6 : R - 2.05 - (-(y + 4.6)) * 0.23; s.stack([[y - 0.08, r + 0.05], [y, r + 0.14], [y + 0.08, r + 0.07]], { sides: N, color: '#d99a48', shine: 1, caps: false }); }
  return s;
}

export class Stage {
  constructor(scene) {
    this.scene = scene; this.time = 0; this.ringing = 0;
    const mat = this.mat = material({ rim: 0.25 });
    this.floor = new THREE.Mesh(court().geometry(), mat); this.floor.receiveShadow = true; scene.add(this.floor);

    // Bells on tall iron gallows, out past the edge.
    this.bells = [];
    for (let i = 0; i < 10; i++) {
      const a = i / 10 * 6.28319 + 0.31, d = 13.5 + (i % 3) * 2.6, g = new THREE.Group(), size = 0.9 + (i * 37 % 10) / 14;
      const post = new Shape().stack([[-26, 0.3], [4.6, 0.15]], { sides: 5, color: '#3a2a33' }).box(0.9, 4.6, 0, 2.3, 0.18, 0.2, '#3a2a33').box(0.45, 4.15, 0, 0.12, 1.1, 0.12, '#3a2a33').stack([[4.7, 0.2], [5.1, 0.02]], { sides: 5, color: '#b87a32', shine: 1 });
      const pm = new THREE.Mesh(post.geometry(), mat), swing = new THREE.Group(), s = new Shape();
      bell(s, { r: size, h: size * 1.35, at: [0, -size * 1.55, 0] }); s.stack([[-size * 0.25, 0.04], [0, 0.04]], { sides: 5, color: '#3a2a33' }); s.ball(0, -size * 1.6, 0, size * 0.18, '#7a4c22', { shine: 1 });
      const bm = new THREE.Mesh(s.geometry(), material({ rim: 0.25, side: THREE.DoubleSide })); swing.add(bm); swing.position.set(1.75, 4.52, 0);
      g.add(pm, swing); g.position.set(Math.cos(a) * d, -0.6 + (i % 4) * 0.7, Math.sin(a) * d); g.rotation.y = -a + Math.PI; scene.add(g);
      this.bells.push({ swing, amp: 0, ph: i * 1.3, k: 2.1 / Math.sqrt(size) });
    }
    // Far towers, only shapes in the haze.
    const far = new Shape();
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * 6.28319 + Math.sin(i * 5) * 0.12, d = 48 + (i * 53 % 30), x = Math.cos(a) * d, z = Math.sin(a) * d, h = 5 + (i * 29 % 12), w = 1.8 + (i % 3);
      far.stack([[-30, w * 1.3], [h - 3, w], [h - 2.6, w * 1.25], [h - 2, w * 1.25], [h - 2, w * 0.8], [h + 1, w * 0.72], [h + 1.2, w * 1.1], [h + 3.6, w * 0.1]], { sides: 6, color: '#fff', at: [x, 0, z] });
    }
    this.farMat = new THREE.MeshBasicMaterial({ color: '#a8596a' }); this.far = new THREE.Mesh(far.geometry(), this.farMat); scene.add(this.far);

    this.noise = noiseTexture();
    const sky = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { ...air, uN: { value: this.noise }, uT: { value: 0 } },
      vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }',
      fragmentShader: `uniform vec3 uTop, uMid, uLow, uSunDir, uSunCol; uniform sampler2D uN; uniform float uT; varying vec3 d;
        void main(){ vec3 v = normalize(d); float h = v.y;
          vec3 c = mix(uLow, uMid, smoothstep(-0.02, 0.2, h)); c = mix(c, uTop, smoothstep(0.12, 0.62, h));
          float s = max(dot(v, uSunDir), 0.0); c += uSunCol * (pow(s, 7.0) * 0.28 + pow(s, 60.0) * 0.4);
          c = mix(c, uSunCol * 1.5, smoothstep(0.9915, 0.9925, s));
          vec2 uv = vec2(atan(v.z, v.x) * 0.95, h * 5.0 - 0.3); float n = texture2D(uN, uv * vec2(0.6, 0.5) + uT * 0.002).r * 0.65 + texture2D(uN, uv * vec2(1.6, 1.7) - uT * 0.003).r * 0.35;
          float band = smoothstep(0.5, 0.72, n) * smoothstep(0.0, 0.08, h) * smoothstep(0.75, 0.2, h);
          c = mix(c, mix(uMid, uSunCol, 0.35 + 0.65 * pow(s, 3.0)), band * 0.6);
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), sky); this.sky.frustumCulled = false; this.sky.renderOrder = -10; scene.add(this.sky);

    const sea = this.sea = new THREE.ShaderMaterial({
      uniforms: { ...air, uN: { value: this.noise }, uT: { value: 0 }, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() } },
      vertexShader: 'varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position, 1.0); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
      fragmentShader: `uniform sampler2D uN; uniform float uT; uniform vec3 uA, uB, uLow, uSunDir, uSunCol; varying vec3 w;
        void main(){ vec2 p = w.xz * 0.012; float a = texture2D(uN, p + uT * 0.0015).r, b = texture2D(uN, p * 2.7 - uT * 0.003).r, n = a * 0.68 + b * 0.32;
          float n2 = texture2D(uN, p + uSunDir.xz * -0.02 + uT * 0.0015).r * 0.68 + b * 0.32;
          float lit = clamp((n - n2) * 5.0 + 0.45, 0.0, 1.0) * smoothstep(0.3, 0.7, n);
          vec3 c = mix(uA, uB, lit); vec3 dir = normalize(w - cameraPosition); float far = smoothstep(20.0, 150.0, length(w - cameraPosition));
          c = mix(c, uLow, far); c += uSunCol * pow(max(dot(dir, uSunDir), 0.0), 9.0) * 0.4;
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), sea); plane.rotation.x = -Math.PI / 2; plane.position.y = -11; scene.add(plane);

    // Embers and dust in the light.
    const n = 70, pos = new Float32Array(n * 3); this.motes = Array.from({ length: n }, (_, i) => ({ a: i * 2.4, r: 1 + (i * 0.618 % 1) * 9, y: (i * 0.377 % 1) * 5, s: 0.2 + (i * 0.73 % 1) * 0.4 }));
    this.moteGeo = new THREE.BufferGeometry(); this.moteGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.moteMat = new THREE.PointsMaterial({ size: 0.035, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending });
    this.moteMesh = new THREE.Points(this.moteGeo, this.moteMat); this.moteMesh.frustumCulled = false; scene.add(this.moteMesh);

    this.key = new THREE.DirectionalLight('#fff', 3); this.key.castShadow = true;
    const c = this.key.shadow.camera; c.left = c.bottom = -4.5; c.right = c.top = 4.5; c.near = 1; c.far = 30; this.key.shadow.mapSize.set(1024, 1024); this.key.shadow.bias = -0.002; this.key.shadow.normalBias = 0.03;
    this.fill = new THREE.HemisphereLight('#fff', '#fff', 1);
    this.front = new THREE.DirectionalLight('#fff', 2.1); // follows the camera so faces are never lost against the sun
    scene.add(this.key, this.key.target, this.fill, this.front, this.front.target);
    this.weather('dusk');
  }
  weather(id) {
    const w = this.w = WEATHER[id] || WEATHER.dusk;
    air.uTop.value.set(w.top); air.uMid.value.set(w.mid); air.uLow.value.set(w.low); air.uGround.value.set(w.ground); air.uSunCol.value.set(w.sun); air.uSunDir.value.set(...w.dir).normalize();
    this.key.color.set(w.sun); this.key.intensity = w.key; this.fill.color.set(w.fill); this.fill.groundColor.set(w.ground); this.fill.intensity = w.fillK; this.front.color.set(w.low).lerp(new THREE.Color('#ffffff'), 0.55);
    this.sea.uniforms.uA.value.set(w.cloud[0]); this.sea.uniforms.uB.value.set(w.cloud[1]);
    this.farMat.color.set(w.mid).lerp(new THREE.Color(w.low), 0.45); this.moteMat.color.set(w.sun);
  }
  ring(power = 1) { for (const b of this.bells) b.amp = Math.min(0.5, b.amp + 0.16 * power); this.ringing = 1; }
  update(dt, mid, cam) {
    const t = this.time += dt;
    this.sky.material.uniforms.uT.value = t; this.sea.uniforms.uT.value = t;
    for (const b of this.bells) { b.amp *= Math.exp(-dt * 0.55); b.swing.rotation.x = Math.sin(t * b.k + b.ph) * (0.03 + b.amp); }
    const p = this.moteGeo.attributes.position.array;
    this.motes.forEach((m, i) => { const a = m.a + t * 0.04; p[i * 3] = Math.cos(a) * m.r; p[i * 3 + 1] = (m.y + t * m.s * 0.4) % 5; p[i * 3 + 2] = Math.sin(a) * m.r; });
    this.moteGeo.attributes.position.needsUpdate = true;
    // Shadow light sits higher than the visible sun, or shadows would run off the court.
    const d = air.uSunDir.value; this.key.target.position.set(mid.x, 0, mid.z); this.key.position.set(mid.x + d.x * 7, 9, mid.z + d.z * 7);
    this.front.target.position.set(mid.x, 1, mid.z); this.front.position.copy(cam.position); this.front.position.y += 2;
  }
}

function noiseTexture() {
  const n = 128, data = new Uint8Array(n * n * 4), grid = (s) => { const g = Array.from({ length: s * s }, () => Math.random()); return (x, y) => { const fx = x * s / n, fy = y * s / n, i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j, U = u * u * (3 - 2 * u), W = v * v * (3 - 2 * v), q = (a, b) => g[(b % s) * s + (a % s)]; return (q(i, j) * (1 - U) + q(i + 1, j) * U) * (1 - W) + (q(i, j + 1) * (1 - U) + q(i + 1, j + 1) * U) * W; }; };
  const o = [grid(5), grid(11), grid(23), grid(47)];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = o[0](x, y) * 0.5 + o[1](x, y) * 0.27 + o[2](x, y) * 0.15 + o[3](x, y) * 0.08; const k = (y * n + x) * 4; data[k] = data[k + 1] = data[k + 2] = Math.min(255, Math.max(0, (v - 0.2) * 1.6 * 255)); data[k + 3] = 255; }
  const t = new THREE.DataTexture(data, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}
