// Menus, the HUD and the loop that ties rules, picture, sound and friends together.
import { FIGHTERS } from './fighters.js';
import { newMatch, step, cloneState, IN, RULES } from './sim.js';
import { createBot } from './ai.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { View, uiColor } from './view.js';
import { TINT } from './fx.js';
import { LESSONS, parryTimer } from './lessons.js';
import { Rollback, connect, lobby, makeCode, cleanCode, hasRelay } from './net.js';

const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const game = $('#game'), TICK = 1000 / 60;
const PT = window.PTMode; // settings and the way back when this runs inside PokéTide (js/core/mode-shell.js there)

const store = { ch: 2, level: 1, sfx: 0.9, music: 0.55, grace: RULES.grace, buzz: true, swap: false, nick: '', learnt: false };
try { Object.assign(store, JSON.parse(localStorage.getItem('bronze-hour') || '{}')); } catch { /* private window */ }
const save = () => { try { localStorage.setItem('bronze-hour', JSON.stringify(store)); } catch { /* private window */ } };
if (!FIGHTERS[store.ch]) store.ch = 0;

const view = new View($('#view')), audio = createAudio(), input = createInput(game);
const mix = () => { const at = (kind) => (!PT ? store[kind] : PT.muted ? 0 : store[kind] * PT.level(kind)); audio.set({ sfx: at('sfx'), music: at('music') }); };
mix();
view.calm = PT ? PT.calm : matchMedia('(prefers-reduced-motion: reduce)').matches; game.classList.toggle('calm', view.calm);
if (input.touched) game.classList.add('touch');
game.classList.toggle('swap', store.swap);

// ------------------------------------------------------------------ screens
let screen = 'title', from = 'title', menuT = 0;
const SCREENS = ['title', 'pick', 'friend', 'moves', 'options', 'stop', 'end'];
function show(id) {
  screen = id; for (const s of SCREENS) $('#' + s).hidden = s !== id;
  const playing = !!fight; $('#hud').hidden = !playing; $('#pads').hidden = !playing || !!id;
  input.enabled = playing && !id; if (!input.enabled) input.clear();
  if (!playing) { audio.music('menu'); stage(id); }
}
function stage(id) {
  if (id === 'title') { view.cast(store.ch, (store.ch + 1) % 4); view.stage.weather('dusk'); }
  else { view.cast(store.ch, null); }
}

// ------------------------------------------------------------------ the fight
let fight = null; // { mode, prev, cur, acc, me, bot, rb, ... }
const WEATHERS = ['dusk', 'storm', 'dawn'];

function begin(opts) {
  const { mode, a, b, me = 0, grace = [store.grace, 0], practice = false, weather = WEATHERS[Math.floor(Math.random() * 3)], state } = opts;
  const s = state || newMatch({ a, b, grace, practice });
  fight = { ...opts, mode, me, prev: s, cur: s, acc: 0, t: 0, lag: [100, 100], out: false, paused: false, weather };
  if (practice) { s.phase = 'fight'; s.pt = 0; }
  view.cast(s.f[0].ch, s.f[1].ch); view.stage.weather(weather); view.yaw = 0;
  [me, 1 - me].forEach((i, k) => { const p = $('#p' + k); p.querySelector('b').textContent = opts.names?.[i] || FIGHTERS[s.f[i].ch].name; p.querySelector('.hp').style.transform = p.querySelector('.lag').style.transform = 'scaleX(1)'; });
  $('#lesson').hidden = mode !== 'learn'; $('#hud').classList.toggle('learn', mode === 'learn'); $('#clock').style.visibility = practice ? 'hidden' : ''; $('#net').textContent = ''; $('#floats').replaceChildren(); $('#call').className = '';
  wins = ''; view.resize(); show(''); audio.music('fight');
  if (!practice) call(`Round ${s.round}`, FIGHTERS[s.f[0].ch].name + ' and ' + FIGHTERS[s.f[1].ch].name, 1.5);
}
function endFight() { fight = null; $$('.hint').forEach((e) => e.classList.remove('hint')); }

function versus(level = store.level) {
  const others = FIGHTERS.map((_, i) => i).filter((i) => i !== store.ch), b = others[Math.floor(Math.random() * others.length)];
  begin({ mode: 'fight', a: store.ch, b, bot: createBot({ level, seed: Date.now() | 0 }) });
}
function climb(floor = 0) {
  const others = FIGHTERS.map((_, i) => i).filter((i) => i !== store.ch), foe = floor < 3 ? others[(floor + store.ch) % 3] : store.ch;
  begin({ mode: 'climb', floor, a: store.ch, b: foe, weather: ['dawn', 'dusk', 'dusk', 'storm'][floor], bot: createBot({ level: Math.min(4, floor + (store.level > 1 ? store.level - 1 : 0) + 1), seed: Date.now() | 0 }) });
}
function spar() { begin({ mode: 'spar', a: store.ch, b: (store.ch + 1) % 4, practice: true, bot: createBot({ level: store.level, seed: 5 }) }); }

function learn(n = 0) {
  if (n >= LESSONS.length) { store.learnt = true; save(); endFight(); show('title'); return; }
  const L = LESSONS[n];
  begin({ mode: 'learn', n, L, a: store.ch, b: L.foe === store.ch ? (L.foe + 1) % 4 : L.foe, practice: true, grace: [store.grace, 0], weather: 'dawn', bot: { think: (s, i) => L.bot(s, i, s.frame) }, count: 0, memo: { now: 0 }, timer: parryTimer() });
  $('#lesson b').textContent = L.title; $('#lesson p').textContent = L.text; $('#lesson small').textContent = '';
  $('#lesson .pips').innerHTML = '<i></i>'.repeat(L.need); const bar = $('.timing'); bar.hidden = !L.timing;
  bar.querySelector('.win').style.cssText = `left:${pct(-RULES.parry)}%;right:${100 - pct(store.grace)}%`; bar.querySelector('.perf').style.cssText = `left:${pct(-RULES.perfect)}%;right:${100 - pct(0)}%`; bar.querySelector('.mark').hidden = true;
  $$('[data-in]').forEach((e) => e.classList.toggle('hint', L.hint.includes(e.dataset.in)));
}
const pct = (f) => Math.max(2, Math.min(98, (f + 30) / 46 * 100));
function timing(r) { if (!r) return; $('#lesson small').textContent = r.text; const m = $('.timing .mark'); m.hidden = r.off == null; if (r.off != null) m.style.left = pct(r.off) + '%'; }

input.onPress = (bit) => { if (fight?.mode === 'learn' && bit === IN.G && fight.L.timing) timing(fight.timer.press(fight.cur.frame + 1)); };

function tick() {
  const F = fight, bits = input.read(); F.t++;
  if (F.rb) { F.prev = F.cur; F.cur = F.rb.advance(bits); return; }
  F.prev = cloneState(F.cur);
  const ev = step(F.cur, bits, F.bot.think(F.cur, 1), []);
  // Against the computer nobody waits on a rematch; the end screen handles it.
  heard(ev);
}

function heard(ev) {
  const F = fight; if (!F) return;
  for (const e of ev) {
    const who = e.i ?? 0, side = (who === F.me ? -1 : 1) * 0.35; audio.play(e, e.i == null ? 0 : side);
    const note = view.event(e, F.cur); if (note) float(note);
    if (e.k === 'parry') { if (e.perfect) audio.duck(0.6, 0.7); if (e.i === F.me) buzz(e.perfect ? [18, 30, 26] : 16); }
    if (e.k === 'hurt') { if (e.i === F.me) buzz(e.lv > 1 ? 34 : 14); combo(e); }
    if (e.k === 'crack') buzz(60);
    if (e.k === 'go') { call('Fight', '', 0.8); }
    if (e.k === 'round') { audio.duck(0.7, 1.6); call(e.win < 0 ? 'Draw' : e.why === 'ring' ? 'Over the edge' : e.why === 'time' ? 'Time' : 'Down', e.perfect ? 'Untouched' : '', 1.7); }
    if (e.k === 'next') { const s = F.cur; call(s.f[0].wins === 1 && s.f[1].wins === 1 ? 'Last round' : `Round ${e.round}`, '', 1.4); if (s.f[0].wins === 1 && s.f[1].wins === 1) audio.music('last'); else if (e.round === 1) audio.music('fight'); if ($('#end').hidden === false) show(''); }
    if (e.k === 'again' && F.rb && e.i !== F.me) $('#end p').textContent = 'They want another. Press Again.';
    if (F.mode === 'learn') lesson(e);
  }
}
function lesson(e) {
  const F = fight, s = F.cur; F.memo.now = s.frame;
  if (F.L.timing) timing(F.timer.event(e, s.frame, 0));
  if (F.over || !F.L.done(e, F.memo)) return;
  F.count++; audio.ui('pick'); $$('#lesson .pips i').forEach((p, i) => p.classList.toggle('on', i < F.count));
  if (F.count < F.L.need) return;
  F.over = true; const g = F.timer.suggest(store.grace), more = g > store.grace; if (more) { store.grace = g; save(); }
  call('Good', more ? 'Late parry help turned up for this phone' : LESSONS[F.n + 1] ? 'Next: ' + LESSONS[F.n + 1].title.toLowerCase() : 'You know enough to fight', 1.6);
  setTimeout(() => { if (fight === F) learn(F.n + 1); }, 1700);
}
const buzz = (p) => { if (store.buzz && !(PT && !PT.vibration)) navigator.vibrate?.(p); };

// ------------------------------------------------------------------ HUD
let wins = '', shownClock = '';
const BELL = '<svg viewBox="0 0 20 20" class="%"><path d="M10 2c3 0 4.6 2.4 4.8 6 .2 3 .8 4.300 2.400 6H2.800c1.600-1.700 2.200-3 2.400-6C5.400 4.400 7 2 10 2zM8 16h4"/></svg>';
function hud() {
  const F = fight, s = F.cur;
  for (let k = 0; k < 2; k++) {
    const i = k ? 1 - F.me : F.me, f = s.f[i], p = $('#p' + k), hp = Math.max(0, f.hp / RULES.hp);
    p.querySelector('.hp').style.transform = `scaleX(${hp})`; p.querySelector('.lag').style.transform = `scaleX(${hp})`; p.querySelector('.bar').classList.toggle('low', hp < 0.28);
    const st = f.st === 'crack' ? 1 : f.strain / RULES.strain, bar = p.querySelector('.stance'); bar.firstChild.style.transform = `scaleX(${st})`; bar.classList.toggle('hot', st > 0.72);
  }
  const w = `${s.f[F.me].wins}${s.f[1 - F.me].wins}`;
  if (w !== wins) { wins = w; for (let k = 0; k < 2; k++) $('#p' + k + ' .wins').innerHTML = F.practice ? '' : Array.from({ length: s.cfg.rounds }, (_, i) => BELL.replace('%', i < +w[k] ? 'on' : '')).join(''); }
  const c = String(Math.max(0, Math.ceil(s.clock / 60))); if (c !== shownClock) { shownClock = c; $('#clock').textContent = c; $('#clock').classList.toggle('hot', +c <= 10); }
  $('.btn.x').classList.toggle('off', s.f[F.me].toll < RULES.toll);
  if (F.rb) $('#net').textContent = F.rb.desync ? 'The two phones disagree. Leave and start again.' : F.rb.waitTicks > 30 ? 'Waiting for your friend' : F.rb.stats.ping > 180 ? `Slow connection, ${Math.round(F.rb.stats.ping)} ms` : '';
  if (s.phase === 'over' && !F.out && s.pt > 45) finish();
  if (s.phase !== 'over') F.out = false;
}
function float({ text, cls, at }) {
  const [x, y] = view.screen(...at), el = document.createElement('span'); el.textContent = text; el.className = cls;
  el.style.left = Math.max(90, Math.min(innerWidth - 90, x)) + 'px'; el.style.top = Math.max(110, y) + 'px'; $('#floats').append(el); setTimeout(() => el.remove(), 800);
}
const comboT = [0, 0];
function combo(e) {
  if (e.combo < 2) return; const k = e.i === fight.me ? 1 : 0, el = $('#c' + k);
  el.innerHTML = `${e.combo | 0} hits<small>${Math.round(e.total)} damage</small>`; el.classList.add('on'); clearTimeout(comboT[k]); comboT[k] = setTimeout(() => el.classList.remove('on'), 1100);
}
function call(text, sub, sec) {
  const el = $('#call'); el.textContent = text; if (sub) { const s = document.createElement('small'); s.textContent = sub; el.append(s); }
  el.className = ''; void el.offsetWidth; el.style.setProperty('--d', sec + 's'); el.className = 'on';
}
function finish() {
  const F = fight, s = F.cur, won = s.winner === F.me, draw = s.winner < 0; F.out = true;
  const foe = F.names?.[1 - F.me] || FIGHTERS[s.f[1 - F.me].ch].name;
  $('#end h2').textContent = draw ? 'A draw' : won ? 'You win' : `${foe} wins`;
  let line = `${s.f[F.me].wins} to ${s.f[1 - F.me].wins}`, again = 'Again';
  if (F.mode === 'climb') { line = won ? (F.floor < 3 ? `Floor ${F.floor + 1} of 4 cleared.` : 'You rang the top bell. The tower is yours.') : `You reached floor ${F.floor + 1} of 4.`; again = won ? (F.floor < 3 ? 'Next floor' : 'Climb again') : 'Try again'; }
  $('#end p').textContent = line; $('#again').textContent = again; $('#again').disabled = false; show('end');
}

// ------------------------------------------------------------------ menus
function pickUI(root, onPick) {
  root.innerHTML = FIGHTERS.map((f, i) => `<button role="radio" data-ch="${i}" style="--c:${uiColor(i)}">${f.name.split(' ')[0]}<small>${f.style}</small></button>`).join('');
  root.addEventListener('click', (e) => { const b = e.target.closest('[data-ch]'); if (!b) return; store.ch = +b.dataset.ch; save(); audio.ui('pick'); marks(); onPick?.(); });
}
function marks() {
  const f = FIGHTERS[store.ch];
  $$('#cast [data-ch], #cast2 [data-ch]').forEach((b) => b.setAttribute('aria-checked', +b.dataset.ch === store.ch));
  $$('[data-level]').forEach((b) => b.setAttribute('aria-checked', +b.dataset.level === store.level));
  $('.bio h2').textContent = f.name; $('.bio h3').textContent = `${f.role}. ${f.style}.`; $('.bio .line').textContent = f.line; $('.bio .tip').textContent = f.tip;
}
pickUI($('#cast'), () => { view.cast(store.ch, null); menuT = 0; }); pickUI($('#cast2'), () => { view.cast(store.ch, null); room?.setMe({ ch: store.ch }); });
let next = 'fight';
const START = { fight: () => versus(), climb: () => climb(), spar };
function choose(mode) { next = mode; $('#start').textContent = mode === 'climb' ? 'Climb' : mode === 'spar' ? 'Spar' : 'Fight'; marks(); menuT = 0; show('pick'); }
$('#title').addEventListener('click', (e) => {
  const go = e.target.closest('[data-go]')?.dataset.go; if (!go) return; audio.ui('tap');
  if (go === 'learn') learn(); else if (go === 'friend') openFriend(); else if (go === 'moves') { from = 'title'; moves(store.ch); show('moves'); } else if (go === 'options') { from = 'title'; options(); show('options'); } else choose(go);
});
if (PT) { $('#soundrow').hidden = $('#tomenu').hidden = false; $('#tomenu').onclick = () => PT.menu(); }
$('#levels').addEventListener('click', (e) => { const l = e.target.dataset.level; if (l) { store.level = +l; save(); marks(); audio.ui('tap'); } });
$('#start').onclick = () => { audio.ui('start'); START[next](); };
$$('[data-back]').forEach((b) => { b.onclick = () => { audio.ui('back'); if (screen === 'friend') closeRoom(); if (from === 'stop' && fight) { from = 'title'; show('stop'); } else show('title'); }; });
$('#pause').onclick = () => { if (!fight) return; if (fight.mode === 'friend') { show('stop'); $('#stop h2').textContent = 'Still fighting'; } else { fight.paused = true; $('#stop h2').textContent = 'Paused'; show('stop'); audio.pause(); } };
$('#resume').onclick = () => { fight.paused = false; audio.resume(); show(''); };
$('#movesin').onclick = () => { from = 'stop'; moves(fight.cur.f[fight.me].ch); show('moves'); };
$('#skip').onclick = () => { if (fight?.mode === 'learn') learn(fight.n + 1); };
const leave = () => { audio.resume(); if (fight?.mode === 'friend') closeRoom(); endFight(); show('title'); };
$('#leave').onclick = leave; $('#quit').onclick = leave;
$('#again').onclick = () => {
  const F = fight; audio.ui('start');
  if (F.mode === 'friend') { F.want = 8; $('#again').disabled = true; $('#end p').textContent = 'Waiting for them'; return; }
  if (F.mode === 'climb') { const won = F.cur.winner === F.me; climb(won ? (F.floor < 3 ? F.floor + 1 : 0) : F.floor); return; }
  begin({ ...F, state: null, a: F.cur.f[0].ch, b: F.cur.f[1].ch, bot: createBot({ level: store.level, seed: Date.now() | 0 }) });
};
$('#change').onclick = () => { if (fight.mode === 'friend') { room?.back(); toRoom(); } else { const m = fight.mode; endFight(); choose(m); } };

const HOW = { A1: 'Strike, up to 3 times', S1: 'Swing, twice', fA: 'Forward + Strike', bA: 'Back + Strike', fS: 'Forward + Swing', bS: 'Back + Swing', D1: 'Dodge sideways, then Strike', R: 'Parry, then Strike', T: 'Grab. Hold back to throw behind', X: 'Toll, when the bell is full' };
const WHAT = { A1: 'Quick, safe pokes', S1: 'Catches sidesteps', fA: 'Closes distance', bA: 'Launches. Keep tapping Strike', fS: 'Cracks a guard. Press Parry early to fake it', bS: 'Trips them', D1: 'Punishes a miss', R: 'Cannot be stopped', T: 'Beats Parry', X: 'Shrugs off hits and flattens them' };
const NAMES = { A1: 'Strikes', S1: 'Swings', fA: 'Lunge', bA: 'Launcher', fS: 'Heavy', bS: 'Sweep', D1: 'Step strike', R: 'Riposte', T: 'Throw' };
function moves(ch) {
  const f = FIGHTERS[ch]; $('#movecast').innerHTML = FIGHTERS.map((g, i) => `<button role="tab" data-ch="${i}" aria-selected="${i === ch}">${g.name.split(' ')[0]}</button>`).join('');
  $('#movelist tbody').innerHTML = Object.keys(HOW).map((id) => { const m = f.moves[id]; return `<tr><td><i style="background:${id === 'X' ? TINT.toll : TINT[m.kind]}"></i>${m.name || (id === 'X' ? f.tollName : NAMES[id])}</td><td>${HOW[id]}</td><td>${WHAT[id]}</td></tr>`; }).join('');
}
$('#movecast').onclick = (e) => { const c = e.target.dataset.ch; if (c != null) moves(+c); };
function options() { $('#o-sfx').value = store.sfx; $('#o-music').value = store.music; $('#o-grace').value = store.grace; $('#o-buzz').checked = store.buzz; $('#o-swap').checked = store.swap; if (PT) $('#o-sound').checked = !PT.muted; graceText(); }
const graceText = () => { $('#graceout').textContent = `${Math.round(store.grace * 100 / 6)} ms`; };
$('#options').addEventListener('input', () => {
  store.sfx = +$('#o-sfx').value; store.music = +$('#o-music').value; store.grace = +$('#o-grace').value; store.buzz = $('#o-buzz').checked; store.swap = $('#o-swap').checked;
  if (PT) PT.muted = !$('#o-sound').checked;
  mix(); game.classList.toggle('swap', store.swap); input.side = store.swap; graceText(); save();
});
input.side = store.swap;

// ------------------------------------------------------------------ friends
let room = null, link = null, entry = 0;
function openFriend() { from = 'title'; $('#nick').value = store.nick; $('#join').hidden = false; $('#room').hidden = true; say(''); marks(); show('friend'); }
const say = (t) => { $('#friendsay').textContent = t || ''; };
function closeRoom() { entry++; room?.close(); room = link = null; }
async function enterRoom(code, hosting) {
  store.nick = $('#nick').value.trim(); save(); closeRoom(); say('Connecting');
  const mine = entry, online = globalThis.claude?.use || await hasRelay();
  if (mine !== entry) return;                    // they went back, or tapped again, while we were asking
  if (!online) { say('Friend matches need the small server that comes with the game. On a computer on the same Wi-Fi, run "node bronze-hour/serve.mjs" and open the address it prints on both phones.'); return; }
  link = connect(code);
  room = lobby(link, {
    me: { name: store.nick || 'Player', ch: store.ch }, graceMs: store.grace * TICK,
    onUpdate: (s) => drawRoom(s, code, hosting),
    onStart({ config, me }) {
      const s = newMatch(config), st = room.state; let rb;
      const names = me === 0 ? [st.me.name, st.them?.name || 'Friend'] : [st.them?.name || 'Friend', st.me.name];
      rb = new Rollback({ state: s, me, delay: link.delay, send: (p) => room?.sendPacket(p), onEvents: (_, ev) => heard(ev) });
      begin({ mode: 'friend', me, names, rb, state: rb.state, a: config.a, b: config.b, weather: WEATHERS[(config.a + config.b) % 3] });
    },
    onPacket: (p) => fight?.rb?.receive(p),
    onEnd: () => toRoom('They went back to pick a fighter.'),
    onClose: (reason, text) => { const was = !!fight; room = link = null; if (was) endFight(); openFriend(); say(text || 'The connection closed.'); },
  });
  say(''); $('#join').hidden = true; $('#room').hidden = false; drawRoom(room.state, code, hosting);
}
function toRoom(text) { endFight(); view.cast(store.ch, null); $('#join').hidden = true; $('#room').hidden = false; show('friend'); say(text); if (room) drawRoom(room.state); }
let roomInfo = ['', false];
function drawRoom(s, code = roomInfo[0], hosting = roomInfo[1]) {
  roomInfo = [code, hosting]; $('#roomcode').textContent = code;
  $('#roomsay').textContent = s.mismatch ? 'You have different versions of the game. Reload both pages.' : s.them ? 'Pick a fighter, then both press Ready.' : hosting ? globalThis.claude?.use ? 'Tell your friend this code. They need to be invited to this page (use Share) and signed in to Claude.' : 'Tell your friend this code. They open the same page and type it in.' : 'Looking for that room';
  const card = (el, p, empty) => { el.replaceChildren(); const b = document.createElement('b'); b.textContent = p ? p.name : empty; el.append(b, p ? `${FIGHTERS[p.ch].name}${p.ready ? ', ready' : ''}` : ''); };
  card($('#meCard'), s.me, ''); card($('#themCard'), s.them, 'Waiting'); $('#ready').textContent = s.me.ready ? 'Not ready' : 'Ready'; $('#ready').disabled = !s.them || s.mismatch;
}
$('#host').onclick = () => { audio.ui('tap'); enterRoom(makeCode(), true); };
$('#enter').onclick = () => { const c = cleanCode($('#code').value); if (!c) { say('That code should be four letters.'); return; } audio.ui('tap'); enterRoom(c, false); };
$('#code').onkeydown = (e) => { if (e.key === 'Enter') $('#enter').click(); };
$('#ready').onclick = () => { audio.ui('pick'); room?.ready(!room.state.me.ready); };

// ------------------------------------------------------------------ loop
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000); last = now; advance(dt);
}
function advance(dt) {
  if (!fight) { menu(dt); return; }
  const F = fight;
  if (!F.paused) {
    // The knockout plays in slow motion. Both phones are in the same phase, so online play stays level.
    F.acc = Math.min(F.acc + dt * 1000 * (F.cur.phase === 'ko' && F.cur.pt < 45 ? 0.4 : 1), 110);
    while (F.acc >= TICK && fight === F) { F.acc -= TICK; if (F.want > 0) { F.want--; tickWant(); } else tick(); }
    if (fight !== F) return;
  }
  view.draw(F.prev, F.cur, F.paused ? 1 : F.acc / TICK, F.paused ? 0 : dt, F.me); hud();
}
// "Again" in a friend match is a Strike press inside the fight itself, so both phones restart on the same frame.
function tickWant() { const F = fight; input.read(); F.prev = F.cur; F.cur = F.rb.advance(F.want > 3 ? IN.A : 0); }

function menu(dt) {
  menuT += dt; const narrow = innerHeight > innerWidth;
  if (screen === 'title') {
    const t = (menuT * 60) % 420, a = FIGHTERS[store.ch], b = FIGHTERS[(store.ch + 1) % 4], act = (f, from, mv) => { const m = f.moves[mv], u = t - from; return u >= 0 && u < m.su + m.ac + m.rc ? { st: 'attack', mv, t: u } : { st: 'idle', t }; };
    const parry = t > 118 && t < 130 ? { st: 'parry', t: t - 118 } : t >= 130 && t < 146 ? { st: 'deflect', t: t - 130, dur: 16 } : null;
    const la = act(a, 100, 'fA'), hit = t >= 130 && t < 175 ? { st: 'parried', t: t - 130, dur: 46 } : null;
    const x = narrow ? 0 : 1.55, gap = 0.95 + (t < 100 || t > 300 ? 0.35 : 0);
    if (t >= 130 && lastMenu < 130) { const p = [x, 1.3, 0.35]; view.fx.flash({ x: p[0], y: p[1], z: p[2], isVector3: true }, '#fff2c0', 1.8, 0.26); view.fx.shock({ x: p[0], y: p[1], z: p[2] }, '#ffc060', 2.4, 0.45); view.stage.ring(1); }
    lastMenu = t;
    view.pose([{ f: { x: x - gap, ...(hit || la) } }, { mirror: true, f: { x: x + gap, fx: -1, ...(parry || (t > 150 ? act(b, 152, 'A3') : { st: 'idle', t })) } }], dt, { orbit: Math.sin(menuT * 0.13) * 0.32, dist: narrow ? 11.5 : 6.2, x: narrow ? 0 : 0.35, y: narrow ? 0.35 : 1.15, h: 1.1 });
  } else {
    const m = FIGHTERS[store.ch].moves, seq = ['A1', 'A2', 'A3', 'S1', 'S2', 'fS', 'X'], t = (menuT * 60) % 760; let u = t - 70, st = { st: 'idle', t };
    for (const id of seq) { const d = m[id], len = d.su + d.ac + d.rc + (id === 'A1' || id === 'A2' || id === 'S1' ? -d.rc + 2 : 34); if (u >= 0 && u < len) { st = u < d.su + d.ac + d.rc ? { st: 'attack', mv: id, t: u } : st; break; } u -= len; }
    view.pose([{ f: { x: narrow ? 0 : 1.05, fz: 0.0, ...st } }], dt, { orbit: 0.35 + Math.sin(menuT * 0.3) * 0.25, dist: narrow ? 6.4 : 4.6, x: narrow ? 0 : 0.25, y: narrow ? 0.75 : 0.95, h: 1.15 });
  }
}
let lastMenu = 0;

const wake = () => audio.unlock(); for (const e of ['pointerup', 'keydown', 'touchend']) addEventListener(e, wake, { passive: true });
document.addEventListener('visibilitychange', () => { if (document.hidden) { audio.pause(); if (fight && fight.mode !== 'friend' && fight.cur.phase !== 'over' && !fight.paused) $('#pause').click(); } else if (!fight?.paused) audio.resume(); });
addEventListener('keydown', (e) => { if (e.code === 'Escape' && fight && screen !== 'end') { if (screen === '') $('#pause').click(); else if (screen === 'stop') $('#resume').click(); } });

show('title');
// For automated checks: drive the game a step at a time with the drawing loop stopped.
if (new URLSearchParams(location.search).has('lab')) window.lab = { advance, view, input, begin, get fight() { return fight; }, versus, learn, choose, show, store, step, IN, createBot };
else requestAnimationFrame(frame);
requestAnimationFrame(() => { $('#load').classList.add('gone'); });
