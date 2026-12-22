/* More modes: the menu window that opens the games listed in js/data/modes.js. Each one runs on its own page and shares the
   settings through js/core/mode-shell.js. */
G.ModesUI = (() => {
  const $ = G.UI.$;
  // Set when a card is opened, so the next start in this tab skips the start screen and shows this window again. Read once.
  const AWAY = 'pt.modes.away';
  let returning = false;
  try { returning = sessionStorage.getItem(AWAY) === '1'; sessionStorage.removeItem(AWAY); } catch (e) { /* The usual start. */ }

  const read = key => { try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; } };
  /* A mode owns its save, so an entry this version cannot read only leaves its line out. */
  function savedLine(mode) {
    try { const line = mode.saved?.(read); return line ? G.L(...line) : ''; } catch (e) { return ''; }
  }

  function card(mode) {
    const el = document.createElement('button');
    el.type = 'button'; el.className = 'mode-card'; el.disabled = !mode.ready; el.dataset.mode = mode.id; el.dataset.sfx = 'confirm';
    const cover = document.createElement('img');
    cover.src = `assets/modes/${mode.id}.jpg`; cover.alt = ''; cover.width = 640; cover.height = 360; cover.draggable = false;
    const add = (tag, cls, text) => { const n = document.createElement(tag); n.className = cls; n.textContent = text; el.append(n); return n; };
    el.append(cover);
    add('b', 'mode-name', mode.name).translate = false;
    add('span', 'mode-text', G.L(`modes.${mode.id}.text`));
    add('small', 'mode-players', [G.L(`modes.${mode.id}.players`), savedLine(mode)].filter(Boolean).join(' · '));
    add('span', 'mode-go' + (mode.ready ? ' btn small gold' : ''), G.L(mode.ready ? 'modes.play' : 'modes.soon'));
    el.onclick = () => {
      G.DB.commit();
      try { sessionStorage.setItem(AWAY, '1'); } catch (e) { /* The usual start. */ }
      location.href = mode.path;
    };
    return el;
  }

  function open() {
    G.UI.show('scr-modes', true);
    $('modes-list').replaceChildren(...G.MODES.map(card));
  }
  /* Called when the menu is up after a start; does something only when the player came back from a mode. */
  function resume() { if (returning) { returning = false; open(); } }

  // The browser's Back button can bring this page back as it was left. A mode may have changed the sound since, so start again.
  addEventListener('pageshow', e => { if (e.persisted && G.UI.isOpen('scr-modes')) location.reload(); });

  return { open, resume, get returning() { return returning; } };
})();

/* Credits: who made the original game, this version, the art and the added modes. LICENSE section 2 requires the PokéTide
   credit with both links in a window that every player can open from the menu. */
G.CreditsUI = (() => {
  const FORK = 'https://github.com/delta807/poketide', FILES = FORK + '/blob/main/';
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const link = (url, text) => `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(text)}</a>`;
  const part = (key, ...rows) => `<h3>${esc(G.L(key))}</h3>` + rows.map(r => `<p>${r}</p>`).join('');

  function open() {
    G.UI.show('scr-credits', true);
    const fork = esc(G.L('credits.forkText', '\u0000')).replace('\u0000', link(FORK, 'delta807'));
    G.UI.$('credits-body').innerHTML =
      part('credits.game', G.SettingsUI.creditHtml(), esc(G.L('credits.gameText')) + ' ' + link(FILES + 'LICENSE', G.L('credits.license')) + ' · ' + link(FILES + 'NOTICE', G.L('credits.notice')))
      + part('credits.fork', fork + ' ' + link(FILES + 'FORK-CHANGES.md', G.L('credits.changes')))
      + part('credits.art', esc(G.L('html.3af0ccc372')) + link('CREDITS.md', G.L('html.0ad0828744')))
      + part('credits.modes', esc(G.L('credits.modesText')), esc(G.L('credits.modesParts')) + ' '
        + link('stallbreakers/vendor/LICENSES.txt', G.L('credits.codeLicenses')) + ' · ' + link('stallbreakers/fonts/LICENSES.txt', G.L('credits.fontLicenses')))
      + part('credits.pokemon', esc(G.L('html.7a4ad1580e')));
    // In the Telegram Mini App links open in Telegram's own browser, as in Settings > About.
    if (G.TG?.active) for (const a of G.UI.$('credits-body').querySelectorAll('a')) a.onclick = e => { e.preventDefault(); G.ContactUI.openLink(a.href); };
  }
  G.UI.$('credits-open').onclick = e => { e.preventDefault(); open(); };
  return { open };
})();
