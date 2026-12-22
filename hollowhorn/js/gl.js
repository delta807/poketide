/*
 * A tiny WebGL renderer that copies what made early PlayStation games look the way they did:
 * vertices snap to whole pixels, textures warp (no perspective correction), colour is cut
 * to 15 bits with a 4x4 dither, and everything fades into fog.
 */
(function (HH) {
  const { V, M } = HH;
  const VS = `
    attribute vec3 aP, aN, aC; attribute vec2 aT;
    uniform mat4 uVP, uM; uniform vec2 uRes; uniform vec3 uSun, uSunC, uAmb, uEmis, uFog; uniform vec4 uFogR;
    varying vec3 vC, vT; varying float vF;
    void main() {
      vec4 w = uM * vec4(aP, 1.0), q = uVP * w;
      vec3 n = normalize((uM * vec4(aN, 0.0)).xyz);
      float d = dot(n, uSun);
      vC = aC * (uAmb + uSunC * max(d, 0.0) + uFog * 0.35 * max(-d, 0.0)) + uEmis;
      vF = max(clamp((q.w - uFogR.x) / (uFogR.y - uFogR.x), 0.0, 1.0) * uFogR.z, clamp((-1.5 - w.y) / 13.0, 0.0, 1.0));
      if (q.w > 0.1) { vec2 g = uRes * 0.5; q.xy = floor(q.xy / q.w * g + 0.5) / g * q.w; }
      vT = vec3(aT * q.w, q.w);
      gl_Position = q;
    }`;
  const DITHER = `
    float bayer(vec2 p) { vec2 a = mod(floor(p), 4.0), h = mod(a, 2.0), l = floor(a * 0.5);
      float f = h.x * 2.0 + h.y * 3.0 - 4.0 * h.x * h.y, c = l.x * 2.0 + l.y * 3.0 - 4.0 * l.x * l.y; return (f * 4.0 + c) / 16.0 - 0.47; }
    vec3 psx(vec3 c) { return floor(clamp(c, 0.0, 1.0) * 31.0 + 0.5 + bayer(gl_FragCoord.xy)) / 31.0; }`;
  const FS = `precision highp float;
    varying vec3 vC, vT; varying float vF; uniform sampler2D uT; uniform vec3 uFog; uniform vec4 uTint;
    ${DITHER}
    void main() { vec4 x = texture2D(uT, vT.xy / vT.z); if (x.a < 0.5) discard;
      vec3 c = mix(x.rgb * vC * 2.0, uFog, vF); gl_FragColor = vec4(psx(mix(c, uTint.rgb, uTint.a)), 1.0); }`;
  const FXV = `attribute vec3 aP; attribute vec3 aT; attribute vec4 aC; uniform mat4 uVP; varying vec3 vT; varying vec4 vC;
    void main() { vT = aT; vC = aC; gl_Position = uVP * vec4(aP, 1.0); }`;
  /* Shape in vT.z: 0 flat, 1 soft disc, 2 ring, 3 hazard stripes, 4 four-point star. */
  const FXF = `precision highp float; varying vec3 vT; varying vec4 vC;
    ${DITHER}
    void main() { float a = vC.a, r = length(vT.xy), k = vT.z;
      if (k > 3.5) a *= step(abs(vT.x) * abs(vT.y) * 9.0 + r * 0.55, 0.5);
      else if (k > 2.5) a *= 0.35 + 0.65 * step(0.5, fract(vT.x));
      else if (k > 1.5) a *= step(r, 1.0) * step(0.72, r);
      else if (k > 0.5) a *= clamp((1.0 - r) * 2.2, 0.0, 1.0);
      a = floor(a * 8.0 + 0.5 + bayer(gl_FragCoord.xy)) / 8.0; if (a <= 0.01) discard;
      gl_FragColor = vec4(psx(vC.rgb), a); }`;
  const SKV = `attribute vec2 aP; varying vec2 vP; void main() { vP = aP; gl_Position = vec4(aP, 0.9999, 1.0); }`;
  const SKF = `precision highp float; varying vec2 vP; uniform vec3 uTop, uMid, uLow; uniform vec4 uCam; uniform vec2 uSunP;
    ${DITHER}
    void main() { float el = uCam.x + vP.y * uCam.y, az = uCam.z + vP.x * uCam.w;
      vec3 c = el > 0.32 ? mix(uMid, uTop, clamp((el - 0.32) / 0.5, 0.0, 1.0)) : mix(uLow, uMid, clamp(el / 0.32, 0.0, 1.0));
      float r = distance(vec2(az, el), uSunP);
      c = mix(c, uLow * 1.25 + 0.06, step(r, 0.27)); c += uLow * 0.35 * clamp(1.0 - r / 0.75, 0.0, 1.0);
      float b = sin(az * 7.0 + sin(el * 21.0) * 1.3) * 0.5 + sin(el * 46.0 + az * 3.0);
      c = mix(c, uMid * 0.72, 0.3 * step(0.55, b) * step(0.02, el));
      gl_FragColor = vec4(psx(c), 1.0); }`;

  function create(canvas) {
    const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) return null;
    const prog = (vs, fs) => {
      const p = gl.createProgram();
      for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
        const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o);
        if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o));
        gl.attachShader(p, o);
      }
      gl.linkProgram(p); const u = {}, a = {};
      for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
      for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES); i++) { const n = gl.getActiveAttrib(p, i).name; a[n] = gl.getAttribLocation(p, n); }
      return { p, u, a };
    };
    const main = prog(VS, FS), fxp = prog(FXV, FXF), sky = prog(SKV, SKF);
    const bind = (pr, buf, stride, layout) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      for (const [n, size, off] of layout) { const l = pr.a[n]; if (l === undefined) continue; gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, stride * 4, off * 4); }
    };
    const skyBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, skyBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const fxBuf = gl.createBuffer(), fxData = new Float32Array(10 * 6 * 1400);
    let fxA = [], fxB = [], VP, curTex = null;

    const G = {
      gl, w: 0, h: 0,
      resize(w, h) { if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } G.w = w; G.h = h; },
      texture(cv) {
        const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
        for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
        for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.REPEAT);
        return t;
      },
      mesh(b) { const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(b.v), gl.STATIC_DRAW); return { buf, n: b.v.length / 11 }; },
      begin(cam, env) {
        VP = M.mul(M.persp(cam.fov, G.w / G.h, 0.5, 220), M.look(cam.eye, cam.at)); G.VP = VP;
        gl.viewport(0, 0, G.w, G.h); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.DEPTH_TEST);
        gl.useProgram(sky.p); bind(sky, skyBuf, 2, [['aP', 2, 0]]);
        const d = V.norm(V.sub(cam.at, cam.eye)), hf = cam.fov / 2;
        gl.uniform3fv(sky.u.uTop, env.top); gl.uniform3fv(sky.u.uMid, env.mid); gl.uniform3fv(sky.u.uLow, env.low);
        gl.uniform4f(sky.u.uCam, Math.asin(d[1]), hf, Math.atan2(d[0], -d[2]), hf * G.w / G.h); gl.uniform2fv(sky.u.uSunP, env.sunPos);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.enable(gl.DEPTH_TEST); gl.useProgram(main.p); const u = main.u;
        gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniform2f(u.uRes, G.w, G.h); gl.uniform3fv(u.uSun, V.norm(env.sun)); gl.uniform3fv(u.uSunC, env.sunC); gl.uniform3fv(u.uAmb, env.amb);
        gl.uniform3fv(u.uFog, env.fog); gl.uniform4f(u.uFogR, env.near, env.far, env.max, 0); curTex = null; G.last = null;
      },
      draw(mesh, m, tex, o) {
        const u = main.u, e = o && o.emis, t = o && o.tint;
        if (G.last !== mesh.buf) { bind(main, mesh.buf, 11, [['aP', 3, 0], ['aN', 3, 3], ['aT', 2, 6], ['aC', 3, 8]]); G.last = mesh.buf; }
        if (curTex !== tex) { gl.bindTexture(gl.TEXTURE_2D, tex); curTex = tex; }
        gl.uniformMatrix4fv(u.uM, false, m); gl.uniform3f(u.uEmis, e ? e[0] : 0, e ? e[1] : 0, e ? e[2] : 0); gl.uniform4f(u.uTint, t ? t[0] : 0, t ? t[1] : 0, t ? t[2] : 0, t ? t[3] : 0);
        gl.drawArrays(gl.TRIANGLES, 0, mesh.n);
      },
      /* See-through quad. add=true brightens what is behind it. */
      quad(a, b, c, d, col, alpha, kind = 0, add = false, uv = [-1, -1, 1, 1]) {
        const out = add ? fxB : fxA, [r, g, bl] = col, [u0, v0, u1, v1] = uv;
        if (out.length >= fxData.length) return;
        const p = (q, u, v) => out.push(q[0], q[1], q[2], u, v, kind, r, g, bl, alpha);
        p(a, u0, v0); p(b, u1, v0); p(c, u1, v1); p(a, u0, v0); p(c, u1, v1); p(d, u0, v1);
      },
      flushFx() {
        gl.useProgram(fxp.p); gl.uniformMatrix4fv(fxp.u.uVP, false, VP); gl.enable(gl.BLEND); gl.depthMask(false);
        for (const [list, add] of [[fxA, 0], [fxB, 1]]) {
          if (!list.length) continue;
          gl.blendFunc(gl.SRC_ALPHA, add ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA); fxData.set(list);
          bind(fxp, fxBuf, 10, []); gl.bufferData(gl.ARRAY_BUFFER, fxData.subarray(0, list.length), gl.DYNAMIC_DRAW);
          bind(fxp, fxBuf, 10, [['aP', 3, 0], ['aT', 3, 3], ['aC', 4, 6]]); gl.drawArrays(gl.TRIANGLES, 0, list.length / 10);
        }
        fxA = []; fxB = []; gl.depthMask(true); gl.disable(gl.BLEND);
      },
    };
    return G;
  }

  /* ---------- mesh building ---------- */
  class Build {
    constructor() { this.v = []; this.m = null; this.map = null; }
    at(m, fn) { const o = this.m; this.m = o ? M.mul(o, m) : m; fn(this); this.m = o; return this; }
    tri(a, b, c, ua, ub, uc, col, na, nb, nc) {
      const f = this.map, m = this.m, P = p => { if (m) p = M.pt(m, p); return f ? f(p) : p; };
      a = P(a); b = P(b); c = P(c); let n = V.norm(V.cross(V.sub(b, a), V.sub(c, a)));
      const nn = q => { if (!q) return n; if (m) q = V.norm(V.sub(M.pt(m, q), M.pt(m, [0, 0, 0]))); return q; };
      if (na && V.dot(n, nn(na)) < 0) n = V.mul(n, -1);
      const cc = p => typeof col === 'function' ? col(p) : col;
      for (const [p, u, q] of [[a, ua, na], [b, ub, nb], [c, uc, nc]]) this.v.push(...p, ...(this.flat ? n : nn(q)), ...u, ...cc(p));
    }
    quad(a, b, c, d, col, rep = [1, 1], n) { this.tri(a, b, c, [0, rep[1]], [rep[0], rep[1]], [rep[0], 0], col, n, n, n); this.tri(a, c, d, [0, rep[1]], [rep[0], 0], [0, 0], col, n, n, n); }
    box(x, y, z, sx, sy, sz, col, rep = 1, taper = 1) {
      const p = (i, j, k) => [x + i * sx / 2 * (j > 0 ? taper : 1), y + j * sy / 2, z + k * sz / 2 * (j > 0 ? taper : 1)], q = (a, b, c, d, u, v, n) => this.quad(a, b, c, d, col, [u * rep, v * rep], n);
      const s = 0.3, W = sx * s, H = sy * s, D = sz * s;
      q(p(-1, -1, 1), p(1, -1, 1), p(1, 1, 1), p(-1, 1, 1), W, H, [0, 0, 1]); q(p(1, -1, -1), p(-1, -1, -1), p(-1, 1, -1), p(1, 1, -1), W, H, [0, 0, -1]);
      q(p(1, -1, 1), p(1, -1, -1), p(1, 1, -1), p(1, 1, 1), D, H, [1, 0, 0]); q(p(-1, -1, -1), p(-1, -1, 1), p(-1, 1, 1), p(-1, 1, -1), D, H, [-1, 0, 0]);
      q(p(-1, 1, 1), p(1, 1, 1), p(1, 1, -1), p(-1, 1, -1), W, D, [0, 1, 0]); q(p(-1, -1, -1), p(1, -1, -1), p(1, -1, 1), p(-1, -1, 1), W, D, [0, -1, 0]);
      return this;
    }
    /* Skins a tube over a list of equal-length point rings. */
    loft(rings, col, ru = 2, rv = 1, caps = true) {
      const mid = rings.map(r => V.mul(r.reduce(V.add), 1 / r.length)), n = rings[0].length;
      const N = (i, j) => V.norm(V.sub(rings[i][j % n], mid[i]));
      for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < n; j++) {
        const a = rings[i][j], b = rings[i][(j + 1) % n], c = rings[i + 1][(j + 1) % n], d = rings[i + 1][j], u0 = j / n * ru, u1 = (j + 1) / n * ru, v0 = i * rv, v1 = (i + 1) * rv;
        const na = N(i, j), nb = N(i, j + 1), nc = N(i + 1, j + 1), nd = N(i + 1, j);
        this.tri(a, b, c, [u0, v0], [u1, v0], [u1, v1], col, na, nb, nc); this.tri(a, c, d, [u0, v0], [u1, v1], [u0, v1], col, na, nc, nd);
      }
      if (caps) for (const [i, k] of [[0, 1], [rings.length - 1, rings.length - 2]]) { const nn = V.norm(V.sub(mid[i], mid[k])); for (let j = 0; j < n; j++) this.tri(mid[i], rings[i][j], rings[i][(j + 1) % n], [0.5, 0.5], [0, 0], [1, 0], col, nn, nn, nn); }
      return this;
    }
    /* Rings around the y axis: list of [radius, y]. */
    lathe(prof, seg, col, ru = 2, rv = 1, sz = 1) { return this.loft(prof.map(([r, y]) => Array.from({ length: seg }, (_, j) => { const a = j / seg * Math.PI * 2; return [Math.cos(a) * r, y, Math.sin(a) * r * sz]; })), col, ru, rv); }
    tube(pts, rad, seg, col, ru = 1, rv = 0.6) {
      const rings = pts.map((p, i) => {
        const d = V.norm(V.sub(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)])), x = V.norm(V.cross(Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], d)), y = V.cross(d, x), r = Array.isArray(rad) ? rad[i] : HH.lerp(rad, rad * 0.25, i / (pts.length - 1));
        return Array.from({ length: seg }, (_, j) => { const a = j / seg * Math.PI * 2; return V.add(p, V.add(V.mul(x, Math.cos(a) * r), V.mul(y, Math.sin(a) * r))); });
      });
      return this.loft(rings, col, ru, rv);
    }
    cone(a, b, r, seg, col) { return this.tube([a, V.lerp(a, b, 0.5), b], [r, r * 0.6, 0.02], seg, col); }
  }
  HH.GL = { create, Build };
})(globalThis.HH = globalThis.HH || {});
