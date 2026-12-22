# The cast

Original creatures for this fork, free for any of its modes to use. They're designed and drawn from scratch: they aren't Pokémon, and none of the art comes from SpriteCollab.

| Id | Name | Type | Plays like | Status |
|---|---|---|---|---|
| 9001 | Coalwether | Fire | Charger. A hearth-ram with burning coil horns | Done |
| 9002 | Walloprawn | Water, Fighting | Counter-puncher. A mantis shrimp who boxes | Done |
| 9101 | Perigaunt | Water, Flying | Giant. A wading bird carrying the moon | Done |
| 9003 | Maplop | Grass, Flying | Aerial. Flies on a maple-seed propeller | Idea |
| 9004 | Dawdlebolt | Electric | Trapper. A snail with a thundercloud shell | Idea |
| 9102 | Underdawn | Ground, Fire | Giant. A star-nosed mole hunting for the sun | Idea |

## Use them in a mode

1. Add `<script defer src="js/data/cast.js"></script>` to `index.html`, after `js/data/sprites-meta.js`.
2. Draw one with `new G.Sprites.Animator(9001)`, the same as any poketide creature.
3. To let them spawn, hatch and fight as ordinary species, call `G.addCast()` as well.

Nothing in the game changes until you do step 1. The sheets are in `assets/pokemon/<id>/`, and large transparent pictures are in `cast/art/`.

To see every animation, serve the repository (`python -m http.server 8000`) and open `/cast/preview.html`.

## Change or add a creature

Each creature is one file in `creatures/`: a shape, a palette and its poses. The large art and the pixel sprites are both drawn from that file, so they always match. The tools need Node and Playwright.

```sh
node cast/tools/look.mjs coalwether out.png 0,45,180      # quick look from three angles
DIRS=1 node cast/tools/sheets.mjs coalwether build/coalwether   # check the poses in one direction
node cast/tools/sheets.mjs coalwether build/coalwether    # all eight directions, a few minutes
node cast/tools/pack.mjs build                            # install the sheets and rewrite js/data/cast.js
node cast/tools/cutout.mjs coalwether 1300 30 9           # large transparent picture
```

`pack.mjs` rewrites `js/data/cast.js` from the folders it finds, so keep every creature's sheets in the build folder. Stats, types and ids are in `species.json`.

Before you add a design, compare it with existing franchise creatures and change it if someone could call it a version of one.
