# Paper Rumpus

A companion screen for real trading card games. You play your cards at the table. Someone taps in what was played and how much damage it did, and paper puppets act it out on a toy theatre stage.

This folder is one mode in a fork of PokéTide.
**PokéTide by Mnilax (https://x.com/Mnilax). Original repository: https://github.com/Mnilax/poketide**
Paper Rumpus uses none of its art. The puppets, move names, sounds and music here are original. It opens from **More modes** in PokéTide's menu, also runs on its own, and follows PokéTide's volume, mute, vibration and reduced-motion settings through `../js/core/mode-shell.js`.

## Run it

From the repository root:

```sh
python3 -m http.server 8000
```

Open http://127.0.0.1:8000/paper-rumpus/. There is no build step.

## Where things live

| To change | Edit |
|---|---|
| Puppets, their names and moves, card types, conditions | `js/cast.js` |
| Bookkeeping: health, bench, knockouts, score | `js/table.js` |
| How a puppet looks and moves its parts | `js/art.js` |
| The stage and every attack animation | `js/stage.js` |
| Buttons and sheets | `js/ui.js` |
| Sounds and music | `js/sound.js` |

`table.js` never draws. `apply(state, action)` changes the state and returns a list of events, and `stage.js` acts those events out.

## Tests

```sh
node --test test/table.test.mjs
node test/stage.browser.mjs http://127.0.0.1:8000/paper-rumpus/ /tmp/out   # needs playwright and Chrome
```

The second one plays all 24 attacks and three long random matches in a real browser. `test/sheet.html` shows the whole cast on one page.
