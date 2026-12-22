# Stallbreakers

A casual platform brawler for two to four friends, each on their own phone. Food-stall things wake up after a night
market closes and fight over the rooftops. The fighters, stages, art, music and sounds are original and drawn or
synthesised in code. Nothing here uses PokéTide's sprites or names.

It opens from **More modes** in PokéTide's menu and also runs on its own. Inside PokéTide it follows the volume, mute,
vibration and reduced-motion settings through `../js/core/mode-shell.js`.

This folder is one mode in a modified copy of PokéTide.
**PokéTide by Mnilax (https://x.com/Mnilax). Original repository: https://github.com/Mnilax/poketide**

## Run it

No build step. Serve the folder and open it:

```sh
python3 -m http.server 8000     # then http://localhost:8000/
```

Playing with friends needs the page on an `https://` address (or `localhost`), because browsers only allow
phone-to-phone links there. Any static host works, such as GitHub Pages.

## How phones connect

One player makes a room and shares its link or four-letter code. The phones find each other through public
[Trystero](https://github.com/dmotz/trystero) matchmaking relays, then talk directly over WebRTC. There is no game
server and no account.

Two phones on some mobile networks cannot link directly. The same Wi-Fi or one phone's hotspot gets around it. For a
permanent fix, add a TURN relay in `config.js`.

The host's phone runs the real fight and sends its full state 20 times a second. The other phones run a few frames
ahead so their own presses show at once, then correct themselves. If the host leaves, the next player takes over. A
computer plays for anyone who drops out, until they return.

## Where things are

| File | What it does |
| --- | --- |
| `js/data.js` | Every fighter, move, stage and pickup. Change numbers here to rebalance. |
| `js/sim.js` | The fight rules, as one step function with no drawing or network code. `GROWTH` sets how fast fights end. |
| `js/bot.js` | Computer fighters. |
| `js/session.js` | Rooms, keeping phones in step, and host takeover. |
| `js/transport.js` | The connection between phones. |
| `js/input.js` | Touch, keyboard and gamepad. |
| `js/art.js`, `js/audio.js` | All drawing, music and sound. |
| `js/main.js` | Menus, camera, HUD and the display loop. |

`node test/sim.mjs 200 1` plays 200 computer-only fights and prints balance numbers.
`node --test test/handover.test.mjs` checks that the fight goes on when the host leaves the page.
Open two tabs with `?net=loop&lag=80&loss=0.05` to try a room on one computer with a bad connection.

## Licences

Trystero and noble-secp256k1 are MIT (`vendor/LICENSES.txt`). Lilita One and Nunito are SIL OFL (`fonts/LICENSES.txt`).
