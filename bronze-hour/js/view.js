// Draws a fight: puts the bodies where the rules say they are, aims the camera, and answers events with effects.
import * as THREE from '../vendor/three.module.min.js';
import { Stage } from './stage.js';
import { Fighter, uiColor } from './rig.js';
import { Fx, TINT } from './fx.js';
import { FIGHTERS } from './fighters.js';
import { INTRO } from './sim.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const lerp = (a, b, t) => a + (b - a) * t;

export class View {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.12;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(34, 2, 0.1, 400);
    this.stage = new Stage(this.scene); this.fx = new Fx(this.scene);
    this.f = [null, null]; this.me = 0; this.yaw = 0; this.dist = 6; this.look = V(0, 1, 0); this.eye = V(0, 1.5, 6);
    this.shake = 0; this.punch = 0; this.snap = true; this.wind = V(0.0011, 0, -0.0005); this.last = [null, null]; this.jolt = [0, 0];
    this.scale = Math.min(devicePixelRatio || 1, 2); this.slowFrames = 0; this.frames = 0; this.time = 0;
    this.resize(); addEventListener('resize', () => this.resize());
  }
  resize() {
    const w = innerWidth, h = innerHeight; this.w = w; this.h = h;
    this.r.setPixelRatio(this.scale); this.r.setSize(w, h, false); this.cam.aspect = w / h;
    this.portrait = h > w * 1.05;
    // Upright phones keep the lower part of the screen for thumbs, so the fight is framed in the upper part.
    if (this.portrait) this.cam.setViewOffset(w, h, 0, h * 0.05, w, h); else this.cam.setViewOffset(w, h, w * (document.querySelector('.touch') ? 0.045 : 0), 0, w, h); // and phones on their side have buttons at the right
    this.cam.updateProjectionMatrix();
  }
  // Drop resolution, then shadows, on phones that can't keep up.
  watch(dt) {
    this.frames++; if (dt > 1 / 42) this.slowFrames++;
    if (this.frames < 90) return;
    if (this.slowFrames > 45) { if (this.scale > 1) { this.scale = Math.max(1, this.scale - 0.35); this.resize(); } else if (this.r.shadowMap.enabled && this.slowFrames > 70) { this.r.shadowMap.enabled = false; this.stage.key.castShadow = false; } }
    this.frames = this.slowFrames = 0;
  }
  cast(a, b) {
    [a, b].forEach((ch, i) => { if (this.f[i]?.ch === ch) return; this.f[i]?.dispose(); this.f[i] = ch == null ? null : new Fighter(ch).addTo(this.scene); });
    this.snap = true; this.last = [null, null]; this.fx.clear();
  }

  // prev, cur: sim states either side of now. k: how far between them.
  draw(prev, cur, k, dt, me) {
    this.time += dt; this.watch(dt); this.me = me;
    const frozen = cur.freeze > 0, slow = cur.phase === 'ko' && cur.pt < 45 ? 0.4 : 1;
    const at = [0, 1].map((i) => {
      const a = prev.f[i], b = cur.f[i], far = Math.abs(a.x - b.x) + Math.abs(a.z - b.z) > 0.6, u = far || frozen ? 1 : k;
      return { ...b, x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u), z: lerp(a.z, b.z, u), fx: b.fx, fz: b.fz };
    });
    for (let i = 0; i < 2; i++) {
      const f = at[i], body = this.f[i], l = this.last[i] || f; if (!body) continue;
      const dx = f.x - l.x, dz = f.z - l.z, jump = Math.abs(dx) + Math.abs(dz) > 0.6;
      this.jolt[i] = Math.max(0, this.jolt[i] - dt * 6); body.flash.w = Math.max(0, body.flash.w - dt * 6);
      const won = (cur.phase === 'ko' && cur.last === i && cur.pt > 40) || (cur.phase === 'over' && cur.winner === i);
      body.update(f, f.t - (frozen ? 0 : 1 - k), dt * slow, {
        mirror: i !== me, frozen: frozen && f.st !== 'idle', phase: cur.phase, winner: won && f.st === 'idle', wind: this.wind,
        moved: jump ? [0, 0] : [dx * f.fx + dz * f.fz, -(dx * f.fz - dz * f.fx)],
        shake: frozen && (f.st === 'hit' || f.st === 'air' || f.st === 'crack' || f.st === 'parried') ? Math.sin(this.time * 95) * 0.045 : 0,
      });
      this.last[i] = { x: f.x, z: f.z };
      this.fx.trail(i, body, f, f.t);
    }
    this.camera(at, cur, dt);
    this.stage.update(dt, this.look, this.cam); this.fx.update(dt, this.cam, frozen ? 0.5 : slow);
    this.r.render(this.scene, this.cam);
  }

  camera(at, s, dt) {
    const a = at[this.me], b = at[1 - this.me], c = this.cam;
    let bx = b.x, bz = b.z, ax = a.x, az = a.z;
    const lim = (x, z) => { const r = Math.hypot(x, z), m = 7; return r > m ? [x * m / r, z * m / r] : [x, z]; };
    [ax, az] = lim(ax, az); [bx, bz] = lim(bx, bz);
    const dx = bx - ax, dz = bz - az, sep = Math.hypot(dx, dz);
    if (sep > 0.35) { // camera stands to my right, so I am always on the left of the picture
      const want = Math.atan2(dz, dx); let d = want - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      this.yaw += this.snap ? d : d * (1 - Math.exp(-dt * (Math.abs(d) > 1 ? 9 : 5.5)));
    }
    let mx = (ax + bx) / 2, mz = (az + bz) / 2, top = Math.max(a.y, b.y), my = 0.98 + Math.max(0, top) * 0.5, off = 0, h = 1.35, pad = this.portrait ? 1.75 : 2.9;
    const tanH = Math.tan(c.fov * Math.PI / 360) * c.aspect; let dist = Math.max(this.portrait ? 5.6 : 4.9, (sep + pad) / (2 * tanH) + 0.4) + Math.max(0, top) * 0.5;
    if (s.phase === 'intro' && s.round === 1) { const u = Math.min(1, s.pt / (INTRO - 15)), e = 1 - (1 - u) ** 3; off = (1 - e) * 1.25; dist *= 1 + (1 - e) * 0.5; h += (1 - e) * 1.6; }
    if (s.phase === 'ko' || s.phase === 'over') {
      const w = s.phase === 'over' ? s.winner : s.last;
      if (w >= 0 && (s.pt > 45 || s.phase === 'over')) { const f = at[w]; mx = lerp(mx, f.x, 0.85); mz = lerp(mz, f.z, 0.85); dist = this.portrait ? 5.4 : 4; h = 1.0; my = 1.0; off = (w === this.me ? 0.55 : -0.55); }
      else off = 0.25;
    }
    const y = this.yaw + off, ex = mx - Math.sin(y) * dist, ez = mz + Math.cos(y) * dist, e = this.snap ? 1 : 1 - Math.exp(-dt * 7);
    this.look.set(lerp(this.look.x, mx, e), lerp(this.look.y, my, e), lerp(this.look.z, mz, e));
    this.eye.set(lerp(this.eye.x, ex, e), lerp(this.eye.y, h, e), lerp(this.eye.z, ez, e)); this.snap = false;
    this.punch *= Math.exp(-dt * 6); this.shake *= Math.exp(-dt * 9); if (this.calm) this.punch = this.shake = 0;
    c.position.copy(this.eye).lerp(this.look, this.punch);
    c.position.x += Math.sin(this.time * 71) * this.shake; c.position.y += Math.sin(this.time * 83 + 1) * this.shake;
    c.lookAt(this.look);
  }

  // A calm orbit for menus.
  pose(list, dt, { orbit = 0, dist = 4.6, x = 0, y = 1, h = 1.2 } = {}) {
    this.time += dt; this.watch(dt);
    list.forEach((o, i) => { const f = this.f[i]; if (f) f.update({ y: 0, z: 0, fx: 1, fz: 0, st: 'idle', t: 0, mv: '', dur: 1, side: 0, ch: f.ch, ...o.f }, o.f.t || 0, dt, { mirror: !!o.mirror, winner: !!o.winner, wind: this.wind }); });
    this.look.set(x, y, 0); this.eye.set(x + Math.sin(orbit) * dist, h, Math.cos(orbit) * dist); this.cam.position.copy(this.eye); this.cam.lookAt(this.look); this.snap = true;
    this.stage.update(dt, V(0, 1, 0), this.cam); this.fx.update(dt, this.cam, 1); this.r.render(this.scene, this.cam);
  }

  screen(x, y, z) { const v = V(x, y, z).project(this.cam); return [(v.x + 1) / 2 * this.w, (1 - v.y) / 2 * this.h]; }

  // One sim event. Returns a caption for the HUD to float, if it deserves one.
  event(e, s) {
    const { fx } = this, p = V(e.x ?? 0, 1.15 + (e.y || 0), e.z ?? 0), me = e.i, body = this.f[me], f = s.f[me];
    const dir = V(0, 0.4, 0); if (f) dir.set(-f.fx, 0.35, -f.fz);
    const toward = V().subVectors(this.cam.position, p).normalize();
    switch (e.k) {
      case 'swing': {
        const m = FIGHTERS[f.ch].moves[e.mv];
        // The tell: red hands for a grab, a bright glint for a heavy.
        if (m.kind === 'throw') { for (const n of ['haL', 'haR']) fx.flash(body.world[n], TINT.throw, 0.55, 0.3); body.flash.set(1, 0.25, 0.3, 0.35); }
        else if (m.lv === 3 || m.su > 22) fx.flash(body.world[body.id === 'otta' || body.id === 'sefi' ? 'tip' : 'haR'], TINT[m.kind], 0.7, 0.34);
        break;
      }
      case 'parry': {
        const c = e.perfect ? '#fff2c0' : '#ffd070', n = e.perfect ? 34 : 18;
        p.addScaledVector(toward, 0.4); fx.flash(p, c, e.perfect ? 1.25 : 0.85, 0.2); fx.shock(p, '#ffc060', e.perfect ? 2.6 : 1.6, 0.42); if (e.perfect) { fx.shock(V(e.x, 0.03, e.z), '#ffb050', 5, 0.7, true); this.stage.ring(1.6); } else this.stage.ring(0.7);
        fx.spray(p, dir.set(f.fx, 0.5, f.fz), e.perfect ? '#ffd23e' : '#ff9d2e', n, 0.13, { spread: 1.5, life: 0.6 }); this.punch = e.perfect ? 0.2 : 0.1; this.shake = 0.03; body.flash.set(1, 0.85, 0.5, 0.45);
        return { text: e.perfect ? 'Perfect parry' : 'Parry', cls: e.perfect ? 'gold big' : 'gold', at: [e.x, 2.1, e.z] };
      }
      case 'block': p.addScaledVector(toward, 0.3); fx.flash(p, '#9fc4ff', 0.5 + e.lv * 0.14, 0.13); fx.spray(p, dir, '#7fb2ff', 4 + e.lv * 2, 0.07); break;
      case 'hurt': {
        const lv = e.lv || 1, big = e.ring || lv === 3; p.addScaledVector(toward, 0.35);
        fx.flash(p, big ? '#ffb46a' : '#fff0d8', 0.6 + lv * 0.35, 0.16); fx.spray(p, dir, big ? '#ff5a2a' : '#ffd23e', 6 + lv * 6, 0.07 + lv * 0.025, { spread: 1.1 });
        if (lv > 1) fx.shock(p, '#ffcf9a', 0.5 + lv * 0.35, 0.25); this.shake = Math.max(this.shake, lv * 0.022); this.punch = Math.max(this.punch, lv * 0.025); body.flash.set(1, 0.95, 0.85, 0.5);
        if (e.ring) { this.stage.ring(3); fx.shock(V(e.x, 0.03, e.z), '#ff9a4a', 7, 0.9, true); this.punch = 0.22; }
        return e.counter ? { text: 'Counter', cls: 'hot', at: [e.x, 2.1, e.z] } : e.punish ? { text: 'Punish', cls: 'hot', at: [e.x, 2.1, e.z] } : null;
      }
      case 'crack': fx.flash(p, '#ff6a4a', 1.6, 0.3); fx.shock(p, '#ff7a5a', 2.2, 0.5); fx.spray(p, dir, '#ff4a30', 30, 0.12, { spread: 1.8, size: 1.4, life: 0.8 }); this.shake = 0.06; this.stage.ring(1); return { text: 'Stance broken', cls: 'red big', at: [e.x, 2.15, e.z] };
      case 'clash': case 'tech': fx.flash(p, '#ffffff', 1.2, 0.2); fx.shock(p, '#dfe8ff', 1.5, 0.35); fx.spray(p, V(0, 0.4, 0), '#fff', 16, 0.1, { spread: 1.8 }); this.shake = 0.03; return { text: e.k === 'tech' ? 'Grab broken' : 'Clash', cls: '', at: [e.x, 2.1, e.z] };
      case 'thud': p.y = 0.08; fx.spray(p, V(0, 0.5, 0), '#c9a08a', 12, 0.05, { spread: 2, g: 0.003 }); fx.shock(V(e.x, 0.03, e.z), '#c08a70', 1.4, 0.4, true); this.shake = Math.max(this.shake, 0.025); break;
      case 'toll': { const w = body.world.hips; fx.flash(w, TINT.toll, 2.4, 0.45); fx.shock(w, TINT.toll, 2.6, 0.6); this.punch = 0.16; this.stage.ring(1); body.flash.set(1, 0.6, 0.3, 0.8); return { text: FIGHTERS[f.ch].tollName, cls: 'gold big', at: [f.x, 2.3, f.z] }; }
      case 'ringout': this.shake = 0.03; this.stage.ring(1.2); break;
      case 'round': if (e.why === 'ko') { this.shake = 0.07; this.stage.ring(2.5); } break;
    }
    return null;
  }
}
export { uiColor };
