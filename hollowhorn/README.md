# Hollowhorn

A boss fight mode: one titan that fills the screen, ruined platforms to jump between, and a bell for a hammer.
It stands on its own. It shares no code, art, names or music with the rest of this repository, and nothing outside this folder was changed.

Run it from the repository root with any static server, then open `/hollowhorn/`:

```sh
python -m http.server 8000 --bind 127.0.0.1
```

| File | What it does |
|---|---|
| `js/sim.js` | The fight: movement, attacks, damage, phases. No drawing, so it also runs in Node. Tuning lives in `MODES`, `DMG`, `GUARD` and `DECK`. |
| `js/models.js`, `js/textures.js` | Every model and texture, built in code. |
| `js/gl.js`, `js/render.js` | The renderer (snapped vertices, warped textures, 15-bit dithered colour, fog) and the scene. |
| `js/audio.js` | Synthesised sound effects and music. |
| `js/input.js`, `js/main.js` | Touch, keyboard and gamepad; screens, loop and heads-up display. |
| `test/bot.js` | `node hollowhorn/test/bot.js` plays 180 fights and prints win rates, to check difficulty after a change. |
