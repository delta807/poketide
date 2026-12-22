// Screens, camera, HUD and the display loop. The fight itself lives in sim.js, the room in session.js.
import { FIGHTERS, FIGHTER_IDS, STAGES, STAGE_IDS, COUNTDOWN, TICK } from './data.js';
import { createMatch, step, platforms, ventPhase, timeLeft, isActive } from './sim.js';
import { newBot, think } from './bot.js';
import { drawFighter, drawPortrait, drawBackdrop, drawStage, drawShot, drawPickup, createFx } from './art.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { Session, cleanCode } from './session.js';

// The single-file preview has no way to reach other phones, so it only offers solo play.
const online = !document.documentElement.hasAttribute('data-solo');
// Settings and the way back when this runs inside PokéTide (js/core/mode-shell.js there); undefined when it stands alone.
const PT = window.PTMode;
const COLORS = ['#ff5d73', '#4cc3ff', '#ffd23f', '#7af08a'];
const $ = s => document.querySelector(s);
const params = new URLSearchParams(location.search);
const canvas = $('#view'), ctx = canvas.getContext('2d', { alpha: false }), ui = $('#ui'), pad = $('#pad'), banner = $('#banner'), menuBtn = $('#btn-menu');
const audio = createAudio(), fx = createFx(), input = createInput(pad, $('#stick'), [...document.querySelectorAll('.pad-btn')]);

// ---- saved choices ----
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('stallbreakers.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('stallbreakers.' + k, JSON.stringify(v)); } catch { /* private mode */ } },
};
let uid;
try { uid = sessionStorage.getItem('stallbreakers.uid'); } catch { /* private mode */ }
uid ||= Math.random().toString(36).slice(2, 12);
try { sessionStorage.setItem('stallbreakers.uid', uid); } catch { /* private mode */ }
const me = { uid, name: store.get('name', ''), ch: store.get('ch', 'wick') };
let sound = PT?.muted ? { music: false, sfx: false } : store.get('sound', { music: true, sfx: true });
const applySound = () => audio.setVolume({ music: sound.music ? 0.7 * (PT?.level('music') ?? 1) : 0, sfx: sound.sfx ? PT?.level('sfx') ?? 1 : 0 });
const buzz = pattern => { if (PT?.vibration !== false) navigator.vibrate?.(pattern); };
applySound();

// Some embedded views do not allow address changes; the game works without them.
const setUrl = u => { try { history.replaceState(null, '', u); } catch { /* embedded */ } };

let session = null, screen = '', paused = false, wakeLock = null;

// ---- tiny DOM helper: text is always set as text ----
function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') n.className = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k === 'style') n.style.cssText = v;
    else if (v === true) n.setAttribute(k, ''); else if (v !== false && v != null) n.setAttribute(k, v);
  }
  n.append(...kids.flat().filter(k => k != null && k !== false));
  return n;
}
const btn = (label, onclick, cls = '', props = {}) => el('button', { class: 'btn ' + cls, onclick: e => { audio.sfx(cls.includes('ghost') ? 'uiBack' : 'uiTap'); onclick(e); }, ...props }, label);
let faces = [];                                  // live portraits on the current screen
function face(ch, color, mood = 'idle', px = 96) {
  const c = el('canvas', { width: px * 2, height: px * 2, 'aria-hidden': 'true' });
  faces.push({ c, ch, color, mood, px }); return c;
}
function show(name, ...nodes) { screen = name; faces = []; ui.replaceChildren(...nodes.map(n => typeof n === 'function' ? n() : n)); }
function toast(text, ms = 2600) { ui.parentNode.querySelector('.toast')?.remove(); const t = el('div', { class: 'toast', role: 'status' }, text); document.body.append(t); setTimeout(() => t.remove(), ms); }

// ---- layout ----
let W = 0, H = 0, DPR = 1, wide = true;
function resize() {
  const iw = innerWidth, ih = innerHeight;
  wide = iw >= ih * 1.05;
  document.body.classList.toggle('wide', wide); document.body.classList.toggle('tall', !wide);
  const padH = !wide && !pad.hidden && !document.body.classList.contains('keys') ? Math.round(Math.min(340, Math.max(236, ih * 0.4))) : 0;
  document.documentElement.style.setProperty('--pad-h', padH + 'px');
  W = iw; H = ih - padH; DPR = Math.min(2, devicePixelRatio || 1);
  canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
  canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
  input.layout();
}
addEventListener('resize', resize);
addEventListener('orientationchange', () => setTimeout(resize, 250));

// ---- what is on the canvas: the live fight, or a demo match behind the menus ----
const cam = { x: 0, y: -90, z: 0.6 };
let demo = null, seen = [], shownStage = '';
function newDemo() {
  const ids = FIGHTER_IDS.slice().sort(() => Math.random() - 0.5);
  demo = { s: createMatch({ stage: STAGE_IDS[Math.floor(Math.random() * 3)], lives: 9, items: true, seed: Date.now() | 0, seats: ids.map(ch => ({ ch })) }), bots: ids.map(newBot), acc: 0, last: 0 };
  demo.s.f = COUNTDOWN; fx.clear(); seen = [];
}
function tickDemo(now) {
  const dt = demo.last ? Math.min(100, now - demo.last) : 0; demo.last = now; demo.acc += dt * TICK / 1000;
  while (demo.acc >= 1) { demo.acc--; step(demo.s, demo.s.p.map((_, i) => think(demo.s, i, demo.bots[i], 1))); for (const e of demo.s.ev) fx.on(e, demo.s); }
  if (demo.s.over || demo.s.f > 7000) newDemo();
  return demo.acc;
}

function aimCamera(s, snap, behindMenu) {
  const b = STAGES[s.stage].blast, list = s.p.filter(isActive);
  let l = -240, r = 240, t = -230, d = 40;
  if (list.length) {
    l = Math.min(...list.map(p => p.x)); r = Math.max(...list.map(p => p.x)); t = Math.min(...list.map(p => p.y)) - 60; d = Math.max(...list.map(p => p.y));
    l = Math.max(l, b.l + 160); r = Math.min(r, b.r - 160); t = Math.max(t, b.t + 160); d = Math.min(d, b.b - 120);
  }
  const top = 58 / H, room = wide ? 1 - top : 0.94 - top;            // leave space for the HUD
  const z = Math.max(Math.min(W / 1450, H / 800), Math.min(wide ? 1 : 0.8, W / (r - l + (wide ? 520 : 240)), H * room / (d - t + (wide ? 230 : 190))));
  let x = (l + r) / 2 * 0.85, y = (t + d) / 2 * 0.9 - (wide ? 0 : 20) - (H * top * 0.5) / z;
  if (behindMenu) { if (wide) x -= W * 0.2 / z; else y += H * 0.24 / z; }      // keep the demo fight clear of the buttons
  const k = snap ? 1 : 0.07;
  cam.z += (z - cam.z) * k; cam.x += (x - cam.x) * k; cam.y += (y - cam.y) * k;
}

// Smooths what the network corrects: each fighter's picture eases to where the fight says it is.
function ease(s, alpha, guest) {
  s.p.forEach((p, i) => {
    let v = seen[i];
    if (!v || v.ch !== p.ch) v = seen[i] = { ch: p.ch, x: p.x, y: p.y, ex: 0, ey: 0, f: s.f };
    const fly = p.stop > 0 ? 0 : alpha, tx = p.x + p.vx * fly, ty = p.y + (p.on ? 0 : p.vy * fly);
    if (guest) {
      const jump = Math.hypot(tx - v.x, ty - v.y);
      if (jump > 220 || !isActive(p)) { v.ex = v.ey = 0; v.x = tx; v.y = ty; }
      else { const k = Math.min(1, 0.45 + jump / 90); v.x += (tx - v.x) * k; v.y += (ty - v.y) * k; }
    } else { v.x = tx; v.y = ty; }
  });
}

function draw(s, alpha, now, names, guest) {
  const time = now / 1000;
  aimCamera(s, shownStage !== s.stage, !names); shownStage = s.stage;
  ease(s, alpha, guest);
  const shake = PT?.calm ? 0 : fx.shake * 0.4, sx = (Math.random() - 0.5) * shake * 2, sy = (Math.random() - 0.5) * shake * 2;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  drawBackdrop(ctx, s.stage, { w: W, h: H, time, camX: cam.x, camY: cam.y, zoom: cam.z });
  ctx.save();
  ctx.translate(W / 2 + sx, H / 2 + sy); ctx.scale(cam.z, cam.z); ctx.translate(-cam.x, -cam.y);
  drawStage(ctx, s.stage, platforms(s.stage, s.f), { time, vent: ventPhase(s.stage, s.f) });
  fx.drawBehind(ctx);
  for (const o of s.drops) drawPickup(ctx, o, { time });
  s.p.forEach((p, i) => { if (isActive(p)) drawFighter(ctx, { ...p, x: seen[i].x, y: seen[i].y, t: p.t + (p.stop > 0 ? 0 : alpha) }, { time, color: COLORS[i] }); });
  for (const o of s.shots) drawShot(ctx, { ...o, x: o.x + o.vx * alpha, y: o.y + o.vy * alpha }, { time });
  fx.draw(ctx);
  ctx.restore();
  if (names) hud(s, names, time);
}

// ---- HUD ----
const chips = new Map();
function chip(ch, color, mood) {                 // small portraits are drawn once and reused
  const key = ch + color + mood;
  if (!chips.has(key)) { const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d'); g.scale(96 / 38, 96 / 38); drawPortrait(g, ch, 19, 19, 38, { time: 0.4, mood, color }); chips.set(key, c); }
  return chips.get(key);
}
function outlined(text, x, y, size, fill, align = 'left', font = 'Lilita') {
  ctx.font = `${font === 'Lilita' ? 400 : 900} ${size}px ${font}, sans-serif`; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(3, size * 0.22); ctx.strokeStyle = '#1d1230'; ctx.strokeText(text, x, y); ctx.fillStyle = fill; ctx.fillText(text, x, y);
}
const heatColor = d => d < 40 ? '#fff3dc' : d < 80 ? '#ffd23f' : d < 120 ? '#ff9a3c' : '#ff5d5d';
const inset = () => { const c = getComputedStyle(document.documentElement); return { t: parseFloat(c.getPropertyValue('--st')) || 0, l: parseFloat(c.getPropertyValue('--sl')) || 0, r: parseFloat(c.getPropertyValue('--sr')) || 0 }; };
let safe = { t: 0, l: 0, r: 0 };
function pill(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function hud(s, who, time) {
  const n = s.p.length, usable = W - safe.l - safe.r - (wide ? 150 : 64) - 12, w = Math.min(wide ? 138 : 120, usable / n - 6), y = 8 + safe.t, h = 44;
  let x = safe.l + 10;
  const mine = session?.mySlot ?? -1;
  s.p.forEach((p, i) => {
    const out = p.st === 'out', c = COLORS[i];
    ctx.globalAlpha = out ? 0.45 : 1;
    pill(x, y, w, h, 13); ctx.fillStyle = '#1d1230c8'; ctx.fill(); ctx.lineWidth = i === mine ? 3 : 2; ctx.strokeStyle = i === mine ? '#fff' : c; ctx.stroke();
    const tight = w < 92, im = tight ? 26 : 36;
    ctx.drawImage(chip(p.ch, c, out ? 'sad' : 'idle'), x + 4, y + (h - im) / 2, im, im);
    const tx = x + im + 8;
    outlined(out ? 'OUT' : Math.round(p.dmg) + '\u00b0', tx, y + 16, tight ? 17 : 21, out ? '#c9b8ea' : heatColor(p.dmg));
    for (let k = 0; k < Math.min(p.lives, 5); k++) { ctx.beginPath(); ctx.arc(tx + 5 + k * 11, y + 34, 4, 0, 7); ctx.fillStyle = c; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#1d1230'; ctx.stroke(); }
    ctx.globalAlpha = 1; x += w + 6;
  });
  const left = Math.ceil(timeLeft(s) / TICK), clock = Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
  if (wide) outlined(clock, W - safe.r - 88, y + 22, 24, left <= 10 && time % 1 < 0.5 ? '#ff5d5d' : '#fff3dc', 'center');
  else outlined(clock, W / 2, y + h + 18, 22, left <= 10 && time % 1 < 0.5 ? '#ff5d5d' : '#fff3dc', 'center');

  // Name tags, plus a bubble for anyone off the screen.
  s.p.forEach((p, i) => {
    if (!isActive(p)) return;
    const px = W / 2 + (seen[i].x - cam.x) * cam.z, py = H / 2 + (seen[i].y - cam.y) * cam.z, m = 30;
    if (px < -8 || px > W + 8 || py < 4 || py - 60 * cam.z > H) {
      const bx = Math.max(m + safe.l, Math.min(W - m - safe.r, px)), by = Math.max(m + 66 + safe.t, Math.min(H - m, py));
      ctx.beginPath(); ctx.arc(bx, by, 21, 0, 7); ctx.fillStyle = '#1d1230d9'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = COLORS[i]; ctx.stroke();
      ctx.drawImage(chip(p.ch, COLORS[i], 'sad'), bx - 16, by - 16, 32, 32);
    } else outlined(i === mine ? 'YOU' : who[i].name, px, py - (FIGHTERS[p.ch].h + 30) * cam.z - 4, 13, i === mine ? '#fff' : COLORS[i], 'center', 'Nunito');
  });
}

// ---- fight events: effects, sound, buzz ----
function say(text, cls = 'show') { banner.className = ''; banner.textContent = text; void banner.offsetWidth; banner.className = cls; }
function onEvent(e, s) {
  fx.on(e, s);
  const pan = e.x === undefined ? 0 : Math.max(-0.8, Math.min(0.8, (e.x - cam.x) / 700)), mine = session && e.i === session.mySlot;
  const play = (n, o = {}) => audio.sfx(n, { pan, ...o });
  switch (e.k) {
    case 'count': say(e.n > 0 ? String(e.n) : ''); play('count'); break;
    case 'go': say('Service!'); play('go'); break;
    case 'jump': case 'airjump': play(e.k, { vol: mine ? 0.8 : 0.4 }); break;
    case 'land': if (e.v > 7) play('land', { vol: Math.min(1, e.v / 14) }); break;
    case 'swing': play('swing', { vol: mine ? 0.9 : 0.55 }); break;
    case 'hit':
      if (e.arm) play('armor'); else play(e.kb > 15 ? 'hitHeavy' : e.kb > 8 ? 'hitMid' : 'hitLight');
      if (session && (mine || e.a === session.mySlot)) buzz(e.kb > 15 ? 45 : 16);
      break;
    case 'ko': play('ko'); if (mine) buzz([60, 40, 90]); break;
    case 'over': say(session?.mySlot === e.i ? 'You win!' : 'Closing time!'); play('over'); break;
    case 'pickup': case 'charge': case 'special': case 'shoot': case 'bounce': case 'fizzle': case 'dodge': case 'mantle': case 'vent': case 'spawn': play(e.k, { vol: mine || e.i === undefined ? 0.9 : 0.6 }); break;
  }
}

// ---- main loop ----
let fxAcc = 0, lastNow = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = lastNow ? Math.min(100, now - lastNow) : 16; lastNow = now;
  fxAcc += dt * TICK / 1000;
  while (fxAcc >= 1) { fxAcc--; if (!paused) fx.step(); }
  const fighting = session?.state && session.room;
  if (fighting) {
    if (!paused) session.tick(now, () => input.read(true)); else session.last = now;
    if (session.state) {
      draw(session.state, paused || session.room.phase !== 'fight' ? 0 : session.acc, now, session.room.fight?.who, !session.isHost);
      const waiting = session.link.waiting && session.room.phase === 'fight';
      if (waiting !== banner.classList.contains('stay')) { if (waiting) say('Waiting for the host\u2026', 'stay'); else banner.className = ''; }
    }
  } else {
    if (!demo) newDemo();
    draw(demo.s, tickDemo(now), now, null, false);
  }
  for (const f of faces) {
    const g = f.c.getContext('2d'); g.setTransform(2, 0, 0, 2, 0, 0); g.clearRect(0, 0, f.px, f.px);
    drawPortrait(g, f.ch, f.px / 2, f.px / 2, f.px * 0.94, { time: now / 1000, mood: f.mood, color: f.color });
  }
}

// ---- screens ----
function home() {
  leave(); setUrl(location.pathname + location.search); audio.music('menu'); setFight(false);
  show('home', el('section', { class: 'screen clear home' },
    el('h1', {}, 'Stall', el('br'), 'breakers'),
    el('p', { class: 'tag' }, 'The night market is closed. The food is not.'),
    el('div', { class: 'stack' },
      online && btn('Play with friends', () => named(hostRoom), 'main'),
      online && btn('Join a room', () => joinScreen()),
      btn('Play solo', () => { me.name ||= 'You'; startSolo(); }, online ? '' : 'main'),
      el('div', { class: 'foot' }, btn('How to play', howTo, 'ghost small'), btn(soundLabel(), toggleSound, 'ghost small'), PT && btn('PokéTide menu', () => PT.menu(), 'ghost small')))));
}
const soundLabel = () => sound.music ? 'Sound on' : sound.sfx ? 'Effects only' : 'Sound off';
function toggleSound(e) {
  sound = sound.music ? { music: false, sfx: true } : sound.sfx ? { music: false, sfx: false } : { music: true, sfx: true };
  if (PT) PT.muted = !sound.sfx;                 // silence is PokéTide's shared mute, so it is not stored here as well
  if (!PT || sound.sfx) store.set('sound', sound);
  applySound(); e.target.textContent = soundLabel();
}
function howTo() {
  const line = (color, title, text) => el('div', {}, el('i', { style: 'background:' + color }), el('span', {}, el('b', {}, title + ' '), text));
  show('how', el('section', { class: 'screen center' }, el('div', { class: 'card how-card' },
    el('h2', {}, 'How to play'),
    el('p', {}, 'Hits raise your heat. The hotter you are, the further you fly. Leave the screen and you lose a life.'),
    el('div', { class: 'how' },
      line('#fff3dc', 'Left thumb', 'moves you. Push down on a thin platform to drop through it.'),
      line('#5fd38a', 'Jump', 'again in the air for a second jump.'),
      line('#ff5d5d', 'Hit', 'with a direction for different moves. Hold it to wind up a big one.'),
      line('#ffb347', 'Special', 'on its own shoots or bursts, sideways dashes, and up saves you from a fall.'),
      line('#8fd4ff', 'Dodge', 'slips through anything for a moment.')),
    el('p', { class: 'credits' }, 'On a computer: arrow keys, Space to jump, J hit, K special, L dodge. Uses Trystero (MIT) for phone-to-phone links and the Lilita One and Nunito fonts (SIL OFL).'),
    btn('Got it', home, 'main'))));
}
function named(next) {
  if (me.name) return next();
  const box = el('input', { maxlength: 12, placeholder: 'Your name', autocomplete: 'off', 'aria-label': 'Your name', enterkeyhint: 'go' });
  const go = () => { me.name = box.value.trim() || 'Player'; store.set('name', me.name); next(); };
  box.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
  show('name', el('section', { class: 'screen center' }, el('div', { class: 'card' }, el('h2', {}, 'What do your friends call you?'), box, btn('Continue', go, 'main'), btn('Back', home, 'ghost small'))));
  box.focus();
}
function joinScreen(code = '') {
  const box = el('input', { class: 'code-in', maxlength: 4, placeholder: 'ABCD', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', 'aria-label': 'Room code', enterkeyhint: 'go', value: code });
  const go = () => { const c = cleanCode(box.value); if (c.length < 4) { toast('Room codes have four letters'); return; } named(() => joinRoom(c)); };
  box.addEventListener('input', () => { box.value = cleanCode(box.value); });
  box.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
  show('join', el('section', { class: 'screen center' }, el('div', { class: 'card' }, el('h2', {}, 'Type the room code'), box, btn('Join', go, 'main'), btn('Back', home, 'ghost small'))));
  if (!code) box.focus();
}
function busy(text, sub) {
  show('busy', el('section', { class: 'screen center' }, el('div', { class: 'card' }, el('h2', {}, text), sub && el('p', {}, sub), btn('Cancel', home, 'ghost small'))));
}
function stuck(title, text, again) {
  leave();
  show('stuck', el('section', { class: 'screen center' }, el('div', { class: 'card' }, el('h2', {}, title), el('p', {}, text), again && btn('Try again', again, 'main'), btn('Back', home, 'ghost small'))));
}

function newSession() {
  leave();
  const s = session = new Session(me, params);
  s.onEvent = onEvent; s.onChange = () => { if (session === s) roomChanged(); };
  s.onProblem = kind => {
    if (session !== s) return;
    if (kind === 'version') toast('Someone has a different version. Ask them to refresh.');
    else if (kind === 'peer-connect-failed') {
      if (s.room) toast('A friend found the room but could not connect. Try the same Wi-Fi or a hotspot.', 6000);
      else s.blocked = true;
    }
  };
  return s;
}
function leave() { if (session) { session.close(); session = null; } paused = false; }
async function hostRoom() {
  const s = newSession(); busy('Setting up your room\u2026');
  try { await s.create(); } catch (e) { console.error(e); if (session === s) stuck('Could not open a room', 'Check that you are online, then try again.', hostRoom); return; }
  if (session === s) { setUrl('#' + s.code); roomChanged(); }
}
async function joinRoom(code) {
  const s = newSession(); busy('Looking for room ' + code + '\u2026', 'This can take a few seconds.');
  setUrl('#' + code);
  const again = () => joinRoom(code);
  setTimeout(() => {
    if (session !== s || s.room) return;
    if (s.blocked || s.peers.size) stuck('Found the room, but could not connect', 'Your networks will not talk to each other directly. Join the same Wi-Fi, or share a hotspot from one phone, then try again.', again);
    else stuck('No room called ' + code, 'Check the code, and make sure the friend who made the room still has the game open on their screen.', again);
  }, 30000);
  try { await s.join(code); } catch (e) { console.error(e); if (session === s) stuck('Could not connect', 'Check that you are online, then try again.', again); }
}
function startSolo() { const s = newSession(); s.isSolo = true; s.solo(); roomChanged(); }

let phase = '';
function roomChanged() {
  const r = session?.room;
  if (!r) return;
  if (r.phase === 'fight') {
    if (phase !== 'fight' + r.fight.id) { phase = 'fight' + r.fight.id; seen = []; shownStage = ''; fx.clear(); show('fight'); setFight(true); audio.music(r.fight.stage); }
    return;
  }
  if (r.phase === 'results') { if (phase !== 'results' + r.fight.id) { phase = 'results' + r.fight.id; setFight(false); audio.music('results'); if (r.rank[0] === session.mySlot) store.set('wins', store.get('wins', 0) + 1); } results(); return; }
  if (phase !== 'lobby') { phase = 'lobby'; setFight(false); audio.music('menu'); }
  lobby();
}

function setFight(on) {
  pad.hidden = !on; menuBtn.hidden = !on; if (!on) { banner.className = ''; phase = on ? phase : phase.startsWith('fight') ? '' : phase; }
  input.enable(on); safe = inset(); resize();
  if (on) navigator.wakeLock?.request('screen').then(l => { wakeLock = l; }).catch(() => {}); else { wakeLock?.release().catch(() => {}); wakeLock = null; }
}

async function invite() {
  const url = location.origin + location.pathname + location.search + '#' + session.code;
  try { if (navigator.share && matchMedia('(pointer: coarse)').matches) { await navigator.share({ title: 'Stallbreakers', text: 'Fight me at the night market. Room ' + session.code, url }); return; } } catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(url); toast('Link copied. Send it to your friends.'); } catch { toast('Tell your friends the code: ' + session.code, 5000); }
}

function stepper(label, value, back, next, off) {
  return el('div', { class: 'opt' }, el('span', {}, label), off ? el('b', {}, value) : el('div', { class: 'step' },
    el('button', { onclick: () => { audio.sfx('uiTap'); back(); }, 'aria-label': label + ': previous' }, '\u2039'), el('b', {}, value), el('button', { onclick: () => { audio.sfx('uiTap'); next(); }, 'aria-label': label + ': next' }, '\u203a')));
}
function lobby() {
  const s = session, r = s.room, host = s.isHost, c = r.cfg, mySeat = s.mySeat, scroll = ui.querySelector('.screen')?.scrollTop || 0;
  const seats = () => r.seats.map((p, i) => {
    const color = COLORS[i];
    if (!p) return host ? el('button', { class: 'seat empty', onclick: () => { audio.sfx('uiTap'); s.toggleBot(i); } }, el('span', { class: 'plus' }, '+'), el('small', {}, 'Add a computer')) : el('div', { class: 'seat empty' }, el('small', {}, 'Open spot'));
    const mine = i === mySeat, sub = p.bot ? (host ? 'Tap to remove' : 'Computer') : p.uid === r.host && !s.isSolo ? 'Host' : FIGHTERS[p.ch].name;
    return el(host && p.bot ? 'button' : 'div', { class: 'seat', style: '--c:' + color, onclick: host && p.bot ? () => { audio.sfx('uiBack'); s.toggleBot(i); } : () => {} }, face(p.ch, color, 'idle', 82), el('span', { class: 'who' }, mine ? 'You' : p.name), el('small', {}, sub));
  });
  const picker = () => FIGHTER_IDS.map(ch => el('button', { class: 'pick', 'aria-pressed': String(ch === s.me.ch), 'aria-label': FIGHTERS[ch].name, onclick: () => { audio.sfx('uiPick'); me.ch = ch; store.set('ch', ch); s.setMe({ ch }); if (!host) lobby(); } }, face(ch, null, 'idle', 56)));
  const stages = ['random', ...STAGE_IDS], turn = (list, v, d) => list[(list.indexOf(v) + d + list.length) % list.length];
  const F = FIGHTERS[s.me.ch], ready = r.seats.filter(Boolean).length >= 2;
  const cycle = (label, key, list, name) => stepper(label, name(c[key]), () => s.setCfg({ [key]: turn(list, c[key], -1) }), () => s.setCfg({ [key]: turn(list, c[key], 1) }), !host);
  show('lobby', () => el('section', { class: 'screen lobby' },
    el('div', { class: 'row top' },
      btn('Leave', home, 'ghost small'),
      s.isSolo ? el('h2', {}, 'Solo') : el('span', { class: 'code', 'aria-label': 'Room code ' + s.code }, s.code),
      s.isSolo ? el('span', { style: 'width:80px' }) : btn('Invite', invite, 'small main')),
    el('div', { class: 'lobby-body' },
      el('div', { style: 'display:grid;gap:10px;align-content:start' },
        el('div', { class: 'seats' }, seats()),
        el('div', { class: 'picker' }, picker()),
        el('p', { class: 'about' }, el('b', {}, F.name + '. '), F.blurb)),
      el('div', { class: 'panel' },
        cycle('Stage', 'stage', stages, v => v === 'random' ? 'Surprise me' : STAGES[v].name),
        cycle('Lives', 'lives', [1, 2, 3, 4, 5], String),
        cycle('Pickups', 'items', [true, false], v => v ? 'On' : 'Off'),
        r.seats.some(p => p?.bot) && cycle('Computers', 'level', [0, 1, 2], v => ['Sleepy', 'Peckish', 'Hangry'][v]))),
    el('div', { class: 'lobby-foot' }, host ? btn(ready ? 'Fight!' : 'Waiting for a friend', () => s.start(), 'main', { disabled: !ready }) : el('p', { class: 'grow', style: 'text-align:center' }, mySeat < 0 ? 'The table is full. You can watch this one.' : 'Waiting for the host to start\u2026'))));
  ui.querySelector('.screen').scrollTop = scroll;
}

function results() {
  const s = session, r = s.room, who = r.fight.who;
  show('results', () => el('section', { class: 'screen results' },
    el('h2', { style: 'font-size:34px;color:var(--lantern)' }, r.rank[0] === s.mySlot ? 'You win!' : who[r.rank[0]].name + ' wins!'),
    el('div', { class: 'podium' }, r.rank.map((i, place) => el('div', { class: 'rank', style: '--c:' + COLORS[i] }, face(who[i].ch, COLORS[i], place === 0 ? 'happy' : 'sad', place === 0 ? 112 : 84), el('b', {}, i === s.mySlot ? 'You' : who[i].name), el('small', {}, r.stats[i].kos + (r.stats[i].kos === 1 ? ' knockout' : ' knockouts')), el('small', {}, r.stats[i].dealt + '\u00b0 dealt')))),
    s.isHost ? el('div', { class: 'row' }, btn('Fight again', () => { s.toLobby(); s.start(); }, 'main'), btn('Change fighters', () => s.toLobby())) : el('p', {}, 'Waiting for the host\u2026'),
    btn('Leave', home, 'ghost small')));
}

function pauseMenu() {
  if (session?.isSolo) paused = true;
  input.enable(false);
  const back = () => { paused = false; show('fight'); input.enable(true); };
  show('pause', el('section', { class: 'screen center' }, el('div', { class: 'card' }, el('h2', {}, session.isSolo ? 'Paused' : 'The fight goes on'),
    btn('Keep fighting', back, 'main'), btn(soundLabel(), toggleSound, 'small'),
    session.isHost && btn('End this fight', () => { paused = false; session.toLobby(); }, 'small'),
    btn('Leave', home, 'ghost small'))));
}
menuBtn.addEventListener('click', () => { audio.sfx('uiTap'); pauseMenu(); });

for (const t of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(t, () => audio.unlock(), { passive: true });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { audio.suspend(); input.clear(); session?.hidden(); if (session?.isSolo && session.room.phase === 'fight' && !paused) pauseMenu(); }
  else { audio.resume(); if (session?.room?.phase === 'fight') navigator.wakeLock?.request('screen').then(l => { wakeLock = l; }).catch(() => {}); }
});
addEventListener('pagehide', e => { if (!e.persisted) session?.close(); });
addEventListener('hashchange', () => { const c = cleanCode(location.hash.slice(1)); if (online && c.length === 4 && c !== session?.code) named(() => joinRoom(c)); });

resize(); requestAnimationFrame(frame);
const invited = cleanCode(location.hash.slice(1));
if (online && invited.length === 4) named(() => joinRoom(invited)); else home();
if (params.has('test')) window.game = { get session() { return session; }, get screen() { return screen; }, input, cam };
