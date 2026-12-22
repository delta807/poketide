# Changes in this copy

This repository is a modified copy of PokéTide, changed by [delta807](https://github.com/delta807) since December 2026.

**PokéTide by Mnilax (https://x.com/Mnilax). Original repository: https://github.com/Mnilax/poketide**

The copy starts from original commit `9148ca1c`. [LICENSE](LICENSE), [NOTICE](NOTICE) and [THIRD_PARTY/](THIRD_PARTY/) are unchanged, and everything not listed here is the original authors' work.

## Added

| Files | What they are |
|---|---|
| `hollowhorn/`, `stallbreakers/`, `paper-rumpus/`, `bronze-hour/` | Four new games with original characters, art and music |
| `js/data/modes.js`, `js/data/lang-modes.js`, `js/ui/modes-ui.js`, `css/modes.css` | The More modes and Credits windows |
| `js/core/mode-shell.js` | Shares PokéTide's settings with the new games and leads back to the menu |
| `assets/modes/`, `assets/ui/menu-modes.png`, `assets/ui/menu-credits.png` | Covers and menu icons |

## Changed

| File | Change |
|---|---|
| `index.html`, `dev.html` | More modes and Credits tiles, their windows, a Credits link in the footer, and the new scripts |
| `js/ui/menu.js`, `js/ui/ui.js`, `js/ui/ui-v2.js` | Open the two new windows |
| `js/ui/settings-ui.js` | Shares its credit line with the Credits window |
| `js/game.js` | Esc closes the new windows. Coming back from a mode skips the start screen |
| `README.md`, `CREDITS.md` | Credit line with both links, and the new modes |
