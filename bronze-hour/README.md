# Bronze Hour

An original one-on-one 3D parry fighter for phones and computers. It has its own fighters, moves, arena and music, and uses no art from the rest of this repository.

It opens from **More modes** in PokéTide's menu and also runs on its own. Inside PokéTide it follows the volume, mute, vibration and reduced-motion settings through `../js/core/mode-shell.js`.

This folder is one mode in a modified copy of PokéTide.
**PokéTide by Mnilax (https://x.com/Mnilax). Original repository: https://github.com/Mnilax/poketide**

## Play it

```sh
node bronze-hour/serve.mjs
```

Open the address it prints. Phones on the same Wi-Fi can open the same address, and **Play a friend** then links two of them with a four-letter code. Any static server also works, PokéTide's included, but without friend matches.

| | Touch | Keys | Gamepad |
|---|---|---|---|
| Move | left thumb | arrows or WASD | stick or D-pad |
| Strike, Swing, Grab | buttons | J, K, U | A, Y, B |
| Parry (hold to block) | button | L or left Shift | shoulders |
| Dodge | button | Space | X |
| Toll | button, when full | I | right trigger |

## How it fits together

- `js/sim.js` holds the rules. One `step()` is one sixtieth of a second and gives the same answer on every device, because online play rewinds and replays it. Use only `+ - * /` and `Math.sqrt` in it.
- `js/fighters.js` holds every move as numbers. Change these to rebalance, then run `node bronze-hour/tools/balance.mjs`.
- `js/ai.js` is the computer opponent, `js/net.js` is friend matches, and `js/lessons.js` is the tutorial.
- `js/view.js`, `rig.js`, `anim.js`, `stage.js`, `fx.js` and `geo.js` draw it. `js/audio.js` makes all sound and music in code.

```sh
node --test bronze-hour/test/sim.test.mjs bronze-hour/test/net.test.mjs
```

## Credits

3D drawing by [three.js](https://threejs.org) (MIT). Lettering is Grenze and Grenze Gotisch by Omnibus-Type (OFL). Licences are in `vendor/`.
