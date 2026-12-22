// Tapping things in. Every change goes through act(), which updates the table at once and queues the show.
(function () {
  const PR = window.PR, PT = window.PTMode, St = PR.stage, $ = id => document.getElementById(id), KEY = 'paper-rumpus-1';
  const esc = s => String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m]);
  let s = null, past = [], roster = [], queue = [], running = false, demo = false, view = null, num = '', pick = {};
  const nameOf = c => c.name || PR.CREATURES[c.puppet].name;

  // ---------- saving ----------
  const save = () => { try { if (!demo) localStorage.setItem(KEY, JSON.stringify({ s, roster })); } catch { } };
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };

  // ---------- doing things ----------
  function act(a) {
    const before = JSON.stringify(s); let ev;
    try { ev = PR.apply(s, a); } catch (err) { s = JSON.parse(before); say(err.message); St.banner(err.message, '#3a0b20', 1400); return; }
    past.push(before); if (past.length > 80) past.shift();
    show(ev); save(); drawDock();
  }
  function show(ev) { queue.push({ s: JSON.parse(JSON.stringify(s)), ev }); pump(); }
  async function pump() {
    if (running) { St.hurry(queue.length > 1); return; } running = true;
    while (queue.length) { const q = queue.shift(); if (q.ev) { try { await St.run(q.s, q.ev); } catch (err) { console.error(err); St.sync(q.s); } } else St.sync(q.s); }
    running = false; St.hurry(false); if (!demo) after();
  }
  function after() { // things only the players can decide
    if (!s || view || !$('home').hidden) return;
    if (s.winner !== null && !s.toldWin) { s.toldWin = true; save(); return open('win'); }
    const side = [s.cur, 1 - s.cur].find(i => !s.sides[i].front && s.sides[i].bench.length);
    if (side !== undefined) open('stepup', { side });
  }
  function undo() { if (!past.length) return; s = JSON.parse(past.pop()); queue = [{ s: JSON.parse(JSON.stringify(s)) }]; St.hurry(true); pump(); save(); drawDock(); say('Undone'); }
  const say = t => $('live').textContent = t;

  // ---------- the bar at the bottom ----------
  const b = (label, what, cls = '', off = '') => `<button class="btn ${cls}" data-do="${what}" ${off ? 'disabled' : ''}>${label}</button>`;
  function drawDock() {
    if (demo) { $('dock').innerHTML = b('Stop the demo', 'stopdemo', 'go'); return; }
    const S = s.sides[s.cur], foe = s.sides[1 - s.cur];
    document.documentElement.style.setProperty('--side', PR.SIDE[s.cur].color);
    for (const i of [0, 1]) { $('n' + i).textContent = s.names[i]; $('s' + i).textContent = s.sides[i].score; const e = $('s' + i).parentNode; e.classList.toggle('on', s.cur === i); e.setAttribute('aria-label', `${s.names[i]}: ${s.sides[i].score} of ${s.goal}. Change score`); }
    $('dock').innerHTML = b('Attack', 'attack', 'go w2', !S.front || !(foe.front || foe.bench.length)) + b('Add creature', 'add', 'w2', !PR.hasRoom(s, s.cur)) +
      b('Swap', 'swap', '', !S.bench.length) + b('Play a card', 'cards') + b('Undo', 'undo', 'dim', !past.length) + b('End turn', 'turn', 'dim');
  }

  // ---------- sheets ----------
  const head = (t, uid) => { const f = uid && PR.find(s, uid); return `<header>${f ? `<canvas class="face" data-pic="${f.c.puppet}"></canvas>` : ''}<h2>${t}</h2><button class="x" data-do="close" aria-label="Close">×</button></header>`; };
  const pad = () => `<div class="out" id="out" aria-live="polite">${num || '0'}</div><div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 0, '00', '⌫'].map(k => `<button data-key="${k}" ${k === '⌫' ? 'aria-label="Delete"' : ''}>${k}</button>`).join('')}</div>`;
  const pics = (list, on, what) => `<div class="grid">${list.map(([v, id, label, sub]) => `<button class="pic" data-do="${what}" data-v="${v}" aria-pressed="${on(v)}"><canvas data-pic="${id}"></canvas>${esc(label)}${sub ? `<span>${sub}</span>` : ''}</button>`).join('')}</div>`;
  const creatureList = list => list.map(c => [c.uid, c.puppet, nameOf(c), `${c.hp}/${c.max}`]);
  const HP = [50, 60, 70, 80, 100, 120, 150, 200];

  const SHEETS = {
    attack() {
      const { c, side } = PR.find(s, pick.uid), foes = [s.sides[1 - side].front, ...s.sides[1 - side].bench].filter(Boolean);
      return head(`${esc(nameOf(c))} attacks`, c.uid) +
        (c.hits.length ? `<div><h3>Same as before, one tap</h3><div class="wrap">${c.hits.map(n => `<button class="chip hot" data-do="fire" data-v="${n}">${n}</button>`).join('')}</div></div>` : '') + pad() +
        (foes.length > 1 ? `<div><h3>Who gets hit</h3>${pics(creatureList(foes), v => pick.targets.includes(v), 'target')}</div>` : '') +
        `<button class="btn go" data-do="fire" id="fire"></button>`;
    },
    add() {
      const g = pick.grow && PR.find(s, pick.grow);
      return head(g ? `Grow ${esc(nameOf(g.c))}` : `New creature for ${esc(s.names[pick.side])}`) +
        (g ? '<p>Use this when a new card goes on top. Damage already taken stays.</p>' : `<div class="row">${[0, 1].map(i => `<button class="chip" data-do="side" data-v="${i}" aria-pressed="${pick.side === i}" ${PR.hasRoom(s, i) ? '' : 'disabled'}>${esc(s.names[i])}</button>`).join('')}</div>`) +
        (roster.length ? `<div><h3>Cards you've used, one tap</h3><div class="wrap">${roster.map((r, i) => `<button class="chip hot" data-do="saved" data-v="${i}">${esc(r.name || PR.CREATURES[r.puppet].name)} ${r.hp}</button>`).join('')}</div></div>` : '') +
        `<div><h3>Health printed on the card</h3><div class="wrap">${HP.map(n => `<button class="chip" data-do="hp" data-v="${n}" aria-pressed="${pick.hp === n}">${n}</button>`).join('')}</div></div>` +
        `<div class="row"><label>Or type it<input id="hp" inputmode="numeric" maxlength="4" value="${pick.hp}"></label><label>Name (optional)<input id="nm" maxlength="18" autocomplete="off" value="${esc(pick.name)}"></label></div>` +
        `<button class="btn go" data-do="enter">${g ? 'Grow' : 'Bring on'} ${esc(PR.CREATURES[pick.puppet].name)}</button>` +
        `<div><h3>Its puppet</h3>${pics(Object.keys(PR.CREATURES).map(k => [k, k, PR.CREATURES[k].name]), v => v === pick.puppet, 'puppet')}</div>`;
    },
    creature() {
      const { c, side, front } = PR.find(s, pick.uid);
      return head(`${esc(nameOf(c))} ${c.hp}/${c.max}`, c.uid) + pad() + `<div class="row"><button class="btn bad" data-do="hurt">Damage</button><button class="btn good" data-do="heal">Heal</button></div>` +
        `<div class="wrap">${Object.entries(PR.STATES).map(([k, n]) => `<button class="chip" data-do="state" data-v="${k}" aria-pressed="${c.states.includes(k)}">${n}</button>`).join('')}</div>` +
        `<div class="wrap">${front ? '' : '<button class="chip hot" data-do="front">Bring to front</button>'}${PR.everyone(s).some(x => PR.find(s, x.uid).side !== side) ? '<button class="chip hot" data-do="attackwith">Attack</button>' : ''}<button class="chip hot" data-do="grow">Grow</button><button class="chip" data-do="leave">Take off the table</button></div>`;
    },
    swap: () => head('Who comes to the front?') + pics(creatureList(s.sides[s.cur].bench), () => false, 'front'),
    stepup: () => head(`${esc(s.names[pick.side])}: who steps up?`) + pics(creatureList(s.sides[pick.side].bench), () => false, 'front'),
    cards: () => head(`${esc(s.names[s.cur])} plays a card`) + '<p>These only put on a show. To change health, tap the creature.</p>' + pics(Object.entries(PR.CARDS).map(([k, v]) => [k, k, v.name]), () => false, 'card') + '<div class="row"><button class="btn" data-do="coin">Flip a coin</button><button class="btn" data-do="die">Roll a die</button></div>',
    score: () => head(`${esc(s.names[pick.side])}: ${s.sides[pick.side].score} of ${s.goal}`) + '<p>Each knockout adds 1 by itself. Change it here if a card was worth more.</p><div class="row"><button class="btn" data-do="pts" data-v="-1">Take 1 off</button><button class="btn go" data-do="pts" data-v="1">Add 1</button></div>',
    win: () => head(`${esc(s.names[s.winner])} wins!`) + '<div class="row"><button class="btn go" data-do="again">Play again</button><button class="btn" data-do="close">Keep going</button></div>',
    menu: () => head('Menu') + `<div class="row"><button class="chip" data-do="sound" aria-pressed="${PR.sound.on}">Sound ${PR.sound.on ? 'on' : 'off'}</button><button class="chip" data-do="music" aria-pressed="${PR.sound.music}">Music ${PR.sound.music ? 'on' : 'off'}</button><button class="chip" data-do="calm" aria-pressed="${St.calm}">Calm ${St.calm ? 'on' : 'off'}</button></div>` +
      '<div class="row"><button class="btn" data-do="full">Full screen</button><button class="btn" data-do="home">New match</button></div>' +
      '<h3>How it works</h3><p>Play your card game as usual. When a creature card goes down, tap Add creature and copy its health. When it attacks, tap Attack and enter the damage. Hits worth a third of the target\'s health, or a knockout, get the big animation. Tap any creature on the stage to damage, heal, grow or move it. Tap the stage during an animation to speed it up.</p>' +
      '<h3>Credits</h3><p>Puppets, moves, sounds and music were made for Paper Rumpus. It lives in a fork of PokéTide by Mnilax (<a href="https://x.com/Mnilax">https://x.com/Mnilax</a>). Original repository: <a href="https://github.com/Mnilax/poketide">https://github.com/Mnilax/poketide</a>. This mode uses PokéTide\'s sound and motion settings, and none of its art.</p>',
  };
  function open(v, p) { if (p) pick = p; view = v; num = p && p.keep ? num : ''; render(true); }
  function render(fresh) {
    const e = $('sheet'), top = e.scrollTop; e.hidden = false; e.innerHTML = SHEETS[view](); paintPics(e); e.scrollTop = fresh ? 0 : top; if (fresh) e.focus({ preventScroll: true }); fireLabel();
  }
  const paintPics = e => e.querySelectorAll('[data-pic]').forEach(cv => PR.portrait(cv, cv.dataset.pic, 92, 92));
  function close() { view = null; $('sheet').hidden = true; if (!running) after(); }
  function fireLabel() {
    const e = $('fire'); if (!e) return; const t = pick.targets.map(u => PR.find(s, u)).filter(Boolean), big = t[0] && num && PR.isBig(t[0].c, +num), mv = PR.CREATURES[PR.find(s, pick.uid).c.puppet][big ? 'big' : 'quick'];
    e.disabled = !t.length; e.textContent = num ? `${mv.name} for ${+num}` : `${mv.name}, no damage`;
  }
  function startAttack(uid) { const { side } = PR.find(s, uid), D = s.sides[1 - side], t = D.front || D.bench[0]; open('attack', { uid, targets: t ? [t.uid] : [] }); }
  function startAdd(side) { const used = PR.everyone(s).map(c => c.puppet), free = Object.keys(PR.CREATURES).filter(k => !used.includes(k)), l = free.length ? free : Object.keys(PR.CREATURES); open('add', { side, puppet: l[Math.random() * l.length | 0], hp: 60, name: '' }); }
  function enter(o) {
    const r = { puppet: o.puppet, name: o.name.trim(), hp: Math.max(1, Math.min(9999, +o.hp || 60)) }, g = pick.grow, side = pick.side;
    roster = [r, ...roster.filter(x => x.name !== r.name || x.puppet !== r.puppet)].slice(0, 12); view = null; $('sheet').hidden = true;
    act(g ? { t: 'grow', uid: g, ...r } : { t: 'enter', side, ...r });
  }

  const DO = {
    close, undo, menu: () => open('menu'), swap: () => open('swap', {}), cards: () => open('cards', {}), turn: () => act({ t: 'turn' }),
    attack: () => startAttack(s.sides[s.cur].front.uid), add: () => startAdd(s.cur), attackwith: () => startAttack(pick.uid),
    score: d => { if (!demo) open('score', { side: +d.side }); }, pts: d => { act({ t: 'score', side: pick.side, n: +d.v }); render(); },
    fire: d => { const n = +(d.v || num || 0), t = pick.targets.map(u => PR.find(s, u)).filter(Boolean); view = null; $('sheet').hidden = true; if (t.length) act({ t: 'attack', uid: pick.uid, dmg: n, targets: t.map(x => x.c.uid), big: PR.isBig(t[0].c, n) }); say(`Attack for ${n}`); },
    target: d => { const u = +d.v; pick.targets = pick.targets.includes(u) ? pick.targets.filter(x => x !== u) : [...pick.targets, u]; render(); },
    side: d => { keepText(); pick.side = +d.v; render(); }, puppet: d => { keepText(); pick.puppet = d.v; render(); }, hp: d => { keepText(); pick.hp = +d.v; render(); },
    saved: d => enter(roster[+d.v]), enter: () => { keepText(); enter(pick); },
    hurt: () => { if (!+num) return nudge(); const u = pick.uid, n = +num; view = null; $('sheet').hidden = true; act({ t: 'damage', uid: u, n }); },
    heal: () => { if (!+num) return nudge(); const u = pick.uid, n = +num; view = null; $('sheet').hidden = true; act({ t: 'heal', uid: u, n }); },
    state: d => { act({ t: 'state', uid: pick.uid, state: d.v }); render(); },
    front: d => { const uid = +d.v || pick.uid; view = null; $('sheet').hidden = true; act({ t: 'swap', uid }); },
    grow: () => { const { c, side } = PR.find(s, pick.uid); open('add', { grow: c.uid, side, puppet: c.puppet, hp: c.max, name: c.name }); },
    leave: () => { const uid = pick.uid; view = null; $('sheet').hidden = true; act({ t: 'leave', uid }); },
    card: d => { view = null; $('sheet').hidden = true; act({ t: 'card', side: s.cur, id: d.v }); },
    coin: () => { close(); const heads = crypto.getRandomValues(new Uint8Array(1))[0] < 128; show([{ e: 'coin', heads }]); say(heads ? 'Heads' : 'Tails'); },
    die: () => { close(); let x; do x = crypto.getRandomValues(new Uint8Array(1))[0]; while (x >= 252); show([{ e: 'die', n: x % 6 + 1 }]); say('Rolled ' + (x % 6 + 1)); },
    sound: () => { PR.sound.on = !PR.sound.on; if (PT) PT.muted = !PR.sound.on; render(); }, poketide: () => PT.menu(), music: () => { PR.sound.music = !PR.sound.music; render(); }, calm: () => { St.calm = !St.calm; render(); },
    full: () => { const e = document.documentElement; try { (document.fullscreenElement ? document.exitFullscreen() : e.requestFullscreen()).catch(() => say('Full screen is not available here')); } catch { say('Full screen is not available here'); } },
    home, again: () => begin(s.names, s.goal), demo: runDemo, stopdemo: stopDemo,
    goal: d => { homeText(); pick.goal = +d.v; drawHome(); },
    start: () => { homeText(); begin([0, 1].map(i => pick.names[i].trim() || ['Orange side', 'Violet side'][i]), pick.goal); },
    resume: () => { const old = load(); s = old.s; past = []; leaveHome(); St.sync(s); drawDock(); after(); },
  };
  const keepText = () => { if ($('hp')) { pick.hp = Math.max(1, parseInt($('hp').value, 10) || 60); pick.name = $('nm').value; } };
  const nudge = () => { const o = $('out'); if (o.animate) o.animate([{ translate: '-6px' }, { translate: '6px' }, { translate: '0' }], 160); say('Enter a number first'); };

  // ---------- first screen ----------
  function drawHome() {
    const old = load().s, on = old && old.v === 1 && old.winner === null && PR.everyone(old).length;
    $('home').innerHTML = `<h1>Paper Rumpus</h1><p>Play your real cards. Tap in what happens, and the puppets fight it out.</p>` +
      `<div class="row"><label>Left player<input id="p0" maxlength="14" autocomplete="off" placeholder="Orange side" value="${esc(pick.names[0])}"></label><label>Right player<input id="p1" maxlength="14" autocomplete="off" placeholder="Violet side" value="${esc(pick.names[1])}"></label></div>` +
      `<div><b>Knockouts to win</b><div class="row">${[1, 3, 4, 6].map(n => `<button class="chip" data-do="goal" data-v="${n}" aria-pressed="${pick.goal === n}">${n}</button>`).join('')}</div></div>` +
      `<div class="row"><button class="btn go" data-do="start">Start a match</button><button class="btn" data-do="demo">Watch a demo</button></div>` + (on ? `<button class="btn dim" data-do="resume">Carry on: ${esc(old.names[0])} ${old.sides[0].score}, ${esc(old.names[1])} ${old.sides[1].score}</button>` : '') + (PT ? '<button class="btn dim" data-do="poketide">PokéTide menu</button>' : '');
  }
  const homeText = () => { if ($('p0')) pick.names = [$('p0').value, $('p1').value]; };
  const fill = (t, a, z) => { [a, z].forEach((l, side) => l.forEach(([puppet, hp, hurt]) => { PR.apply(t, { t: 'enter', side, puppet, hp }); const S = t.sides[side], c = S.bench[S.bench.length - 1] || S.front; c.hp -= hurt || 0; })); return t; };
  const sample = () => fill(PR.newTable(), [['madame', 120, 30], ['radish', 60], ['winder', 70], ['honkpipe', 90]], [['carillon', 130, 50], ['brolly', 70], ['vinewick', 60, 20], ['snips', 80]]);
  function home() { demo = false; view = null; queue = []; $('sheet').hidden = true; const n = s && !s.sample ? s.names : ['', '']; pick = { names: n.map((x, i) => x === ['Orange side', 'Violet side'][i] ? '' : x), goal: s && !s.sample ? s.goal : 6 }; $('home').hidden = false; document.body.classList.remove('demo'); drawHome(); St.slots = false; s = sample(); s.sample = true; queue = [{ s }]; St.hurry(true); drawDock(); pump(); }
  function leaveHome() { $('home').hidden = true; St.slots = true; }
  function begin(names, goal) { view = null; $('sheet').hidden = true; demo = false; leaveHome(); s = PR.newTable({ names, goal }); past = []; queue = [{ s: JSON.parse(JSON.stringify(s)) }]; St.hurry(true); pump(); drawDock(); save(); St.banner('Curtain up!', '#d2342f', 1200); }

  // ---------- the demo: a scripted match through the same code ----------
  async function runDemo() {
    homeText(); leaveHome(); demo = true; document.body.classList.add('demo'); St.slots = false; s = PR.newTable({ goal: 3 }); past = []; drawDock();
    const F = i => s.sides[i].front.uid, B = (i, k) => s.sides[i].bench[k].uid, hit = (i, dmg, ...t) => () => { const T = t.length ? t.map(k => B(1 - i, k)) : [F(1 - i)]; return { t: 'attack', uid: F(i), dmg, targets: T, big: PR.isBig(PR.find(s, T[0]).c, dmg) }; }, put = (side, puppet, hp) => () => ({ t: 'enter', side, puppet, hp }), turn = () => ({ t: 'turn' });
    const script = [put(0, 'kettlehog', 60), put(1, 'stringtail', 60), put(0, 'radish', 50), put(1, 'honkpipe', 90), hit(0, 10), turn, put(1, 'oldvane', 130), hit(1, 20), turn, () => ({ t: 'card', side: 0, id: 'pie' }), hit(0, 40), turn, () => ({ t: 'swap', uid: B(1, 0) }), () => ({ t: 'state', uid: F(0), state: 'dizzy' }), hit(1, 50), turn, () => ({ t: 'grow', uid: F(0), puppet: 'madame', hp: 120 }), hit(0, 60), turn, () => ({ t: 'heal', uid: F(1), n: 30 }), hit(1, 30), turn, hit(0, 90)];
    St.sync(JSON.parse(JSON.stringify(s)));
    for (const f of script) { if (!demo) return; let ev; try { ev = PR.apply(s, f()); } catch (e) { console.error(e); break; } await new Promise(r => setTimeout(r, 250)); if (!demo) return; await St.run(JSON.parse(JSON.stringify(s)), ev); }
    if (demo) { await new Promise(r => setTimeout(r, 900)); if (demo) stopDemo(); }
  }
  function stopDemo() { demo = false; s = null; home(); }

  // ---------- input ----------
  document.addEventListener('click', e => {
    const t = e.target.closest('button'); if (!t || t.disabled) return; PR.sound.wake(); PR.sound.play('tap');
    if (t.dataset.key) { num = t.dataset.key === '⌫' ? num.slice(0, -1) : (num + t.dataset.key).replace(/^0+(?=\d)/, '').slice(0, 4); if (num === '0') num = ''; $('out').textContent = num || '0'; fireLabel(); return; }
    const f = DO[t.dataset.do]; if (f) f(t.dataset);
  });
  document.addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT') { if (e.key === 'Enter') { const g = e.target.closest('section').querySelector('.go'); if (g) g.click(); } return; }
    if (e.key === 'Escape' && view) close();
    if ($('out') && view && /^(\d|Backspace)$/.test(e.key)) { const k = document.querySelector(`[data-key="${e.key === 'Backspace' ? '⌫' : e.key}"]`); if (k) k.click(); }
  });
  $('stage').addEventListener('pointerup', e => {
    PR.sound.wake(); if (demo || !$('home').hidden) { if (demo) St.hurry(true); return; }
    if (view) return close(); if (running) { St.hurry(true); return; }
    const r = e.currentTarget.getBoundingClientRect(), hit = St.at(e.clientX - r.left, e.clientY - r.top); if (!hit) return;
    if (hit.uid && PR.find(s, hit.uid)) open('creature', { uid: hit.uid }); else if (hit.empty !== undefined) s.sides[hit.empty].bench.length ? open('stepup', { side: hit.empty }) : startAdd(hit.empty);
  });

  PR.debug = { get s() { return s; }, act, get busy() { return running; } };
  roster = load().roster || [];
  St.init($('stage')); home();
  if (document.fonts) Promise.all([document.fonts.load('20px "Bowlby One"'), document.fonts.load('800 16px "Nunito Sans"')]).catch(() => { });
})();
