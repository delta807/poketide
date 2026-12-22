// Everything tunable lives here: fighters, moves, stages, pickups.
// Units: pixels and frames (60 per second). y grows downward, a fighter's origin is between its feet.
// Hitbox circles are [forward, up, radius] from that origin. Angles: 0 = forward, 90 = straight up, -90 = down.

export const TICK = 60;
export const COUNTDOWN = 150;          // frames of 3-2-1 before the fight opens
export const MATCH_SECONDS = 180;
export const RESPAWN_FRAMES = 80;
export const SPAWN_SHIELD = 130;       // frames nobody can hit you after a respawn

// A move: s startup, a active, r recovery (frames), hb hitboxes, d damage, ang launch angle,
// b base launch speed, g launch speed added per 100 damage on the target.
// Optional: every (re-hit gap for multi-hits; only the last window launches), armor [from, to] frames,
// push {f, x, y} velocity set at frame f, glide (gravity scale while active), shot (projectile id at first active frame),
// land (landing lag for air moves), pose (what the art draws).
const M = (s, a, r, hb, d, ang, b, g, more = {}) => ({ s, a, r, hb, d, ang, b, g, ...more });

export const FIGHTERS = {
  wick: {
    name: 'Wick', tag: 'Floaty firestarter', blurb: 'A paper lantern that refuses to go out. Three jumps, light as air.',
    color: '#ff8a3c', hw: 18, h: 58, weight: 0.8, run: 4.7, air: 4.9, accel: 0.55, airAccel: 0.36,
    grav: 0.42, fall: 7.6, fast: 12, jump: 11.2, airJump: 10, airJumps: 2,
    names: { spN: 'Ember', spS: 'Flare Dash', spU: 'Updraft' },
    moves: {
      jab:  M(4, 4, 9,  [[34, 30, 20]], 4, 48, 5.2, 3.5, { pose: 'jab' }),
      upL:  M(5, 5, 11, [[6, 68, 24]], 6, 88, 6.5, 5.5, { pose: 'up' }),
      downL:M(5, 4, 12, [[34, 10, 18], [-26, 10, 16]], 6, 72, 6.2, 4, { pose: 'low' }),
      nair: M(5, 8, 10, [[0, 30, 36]], 6, 45, 5.6, 5.6, { pose: 'spin', land: 6 }),
      uair: M(5, 5, 11, [[0, 72, 26]], 8, 85, 6.2, 7, { pose: 'up', land: 7 }),
      dair: M(9, 6, 14, [[4, -8, 22]], 9, -78, 6, 7, { pose: 'stomp', land: 12 }),
      hvS:  M(14, 5, 20, [[44, 32, 28], [22, 30, 20]], 14, 38, 8, 12.5, { pose: 'smash' }),
      hvU:  M(12, 6, 22, [[0, 82, 34]], 13, 90, 8, 11.5, { pose: 'smashUp' }),
      hvD:  M(10, 6, 20, [[36, 12, 24], [-36, 12, 24]], 12, 28, 7.5, 11, { pose: 'smashLow' }),
      spN:  M(14, 2, 18, [], 0, 0, 0, 0, { pose: 'cast', shot: 'ember' }),
      spS:  M(12, 16, 16, [[20, 30, 28]], 9, 45, 7, 8, { pose: 'dash', push: { f: 12, x: 11, y: -1 }, glide: 0.1 }),
      spU:  M(5, 22, 12, [[0, 40, 32]], 3, 86, 6.5, 6.5, { pose: 'rise', push: { f: 5, x: 1.5, y: -13.2 }, every: 6 }),
    },
  },
  dumple: {
    name: 'Dumple', tag: 'Heavyweight steamed bun', blurb: 'Soft outside, unreasonable inside. Slow, sturdy, hits like a cart.',
    color: '#f3dcc0', hw: 25, h: 60, weight: 1.3, run: 4.4, air: 4.2, accel: 0.48, airAccel: 0.26,
    grav: 0.58, fall: 11.8, fast: 16, jump: 12.9, airJump: 11.8, airJumps: 1,
    names: { spN: 'Steam Burst', spS: 'Belly Roll', spU: 'Hot Lid' },
    moves: {
      jab:  M(5, 4, 11, [[42, 32, 24]], 7, 45, 6.2, 4.5, { pose: 'jab' }),
      upL:  M(7, 6, 13, [[8, 70, 30]], 8, 86, 7, 6, { pose: 'up' }),
      downL:M(7, 5, 14, [[40, 12, 22]], 8, 62, 6.8, 5, { pose: 'low' }),
      nair: M(7, 14, 10, [[0, 30, 42]], 9, 45, 6.4, 6.5, { pose: 'spin', land: 8 }),
      uair: M(8, 5, 14, [[0, 76, 30]], 10, 85, 7, 7.5, { pose: 'up', land: 9 }),
      dair: M(12, 16, 16, [[0, 0, 32]], 12, -82, 7, 8, { pose: 'stomp', land: 16, push: { f: 12, x: 0, y: 11 } }),
      hvS:  M(19, 5, 24, [[54, 34, 34], [26, 32, 24]], 19, 38, 9, 14, { pose: 'smash' }),
      hvU:  M(16, 6, 25, [[0, 88, 40]], 17, 90, 9, 12.5, { pose: 'smashUp' }),
      hvD:  M(17, 5, 24, [[44, 10, 30], [-44, 10, 30]], 15, 70, 9, 11, { pose: 'smashLow' }),
      spN:  M(20, 8, 24, [[0, 32, 72]], 13, 50, 9.5, 9, { pose: 'burst', armor: [5, 27] }),
      spS:  M(14, 30, 16, [[8, 28, 34]], 11, 52, 7.5, 8, { pose: 'roll', push: { f: 14, x: 8.6, y: 0 }, armor: [14, 26] }),
      spU:  M(8, 20, 16, [[0, 56, 36]], 12, 84, 8, 8, { pose: 'rise', push: { f: 8, x: 2, y: -16.8 } }),
    },
  },
  skiv: {
    name: 'Skiv', tag: 'Fencer on a stick', blurb: 'A grill skewer with a duelist\'s ego. Fast, sharp, keeps you at arm\'s length.',
    color: '#5fd38a', hw: 15, h: 66, weight: 0.98, run: 6.1, air: 5.1, accel: 0.75, airAccel: 0.34,
    grav: 0.55, fall: 10.8, fast: 15.5, jump: 12.7, airJump: 11.4, airJumps: 1,
    names: { spN: 'Toothpick', spS: 'Lunge', spU: 'Corkscrew' },
    moves: {
      jab:  M(4, 3, 9,  [[40, 36, 17], [62, 36, 16]], 5, 42, 5.4, 4, { pose: 'jab' }),
      upL:  M(5, 5, 11, [[12, 78, 20], [4, 96, 16]], 6, 84, 6.4, 5.4, { pose: 'up' }),
      downL:M(4, 4, 11, [[36, 8, 15], [58, 6, 14]], 5, 66, 5.8, 4, { pose: 'low' }),
      nair: M(5, 8, 9,  [[26, 34, 25], [-24, 34, 24]], 7, 45, 5.4, 6, { pose: 'spin', land: 6 }),
      uair: M(5, 5, 11, [[0, 84, 20], [0, 104, 16]], 7, 85, 6, 7, { pose: 'up', land: 7 }),
      dair: M(8, 6, 14, [[2, -8, 16], [2, -28, 14]], 9, -80, 6.2, 7, { pose: 'stomp', land: 12 }),
      hvS:  M(13, 4, 21, [[50, 36, 18], [82, 36, 20]], 14, 36, 8, 12.4, { pose: 'smash' }),
      hvU:  M(12, 5, 21, [[4, 88, 24], [0, 114, 20]], 13, 88, 8, 11.4, { pose: 'smashUp' }),
      hvD:  M(9, 6, 19, [[46, 8, 20], [-46, 8, 20]], 11, 30, 7.4, 10.5, { pose: 'smashLow' }),
      spN:  M(11, 2, 17, [], 0, 0, 0, 0, { pose: 'cast', shot: 'pick' }),
      spS:  M(11, 9, 20, [[30, 36, 20], [58, 36, 18]], 10, 40, 7, 9, { pose: 'dash', push: { f: 11, x: 16, y: 0 }, glide: 0 }),
      spU:  M(6, 21, 13, [[0, 52, 28]], 2.5, 84, 6.8, 6.5, { pose: 'rise', push: { f: 6, x: 2.4, y: -15.2 }, every: 6 }),
    },
  },
  tapi: {
    name: 'Tapi', tag: 'Bubble tea trickster', blurb: 'Half ice, extra chaos. Bounces pearls off everything.',
    color: '#c79bff', hw: 18, h: 60, weight: 1.02, run: 5.2, air: 4.8, accel: 0.6, airAccel: 0.33,
    grav: 0.5, fall: 9.8, fast: 14.5, jump: 12.1, airJump: 11.2, airJumps: 1,
    names: { spN: 'Pearl Shot', spS: 'Slip Slide', spU: 'Fizz Jet' },
    moves: {
      jab:  M(5, 4, 9,  [[38, 32, 21]], 5, 46, 5.5, 4, { pose: 'jab' }),
      upL:  M(5, 5, 11, [[4, 72, 24]], 6, 88, 6.6, 5.6, { pose: 'up' }),
      downL:M(5, 6, 11, [[32, 10, 18], [48, 8, 14]], 6, 70, 6.2, 4.2, { pose: 'low' }),
      nair: M(5, 9, 9,  [[0, 30, 36]], 7, 45, 5.7, 6.2, { pose: 'spin', land: 6 }),
      uair: M(6, 5, 11, [[0, 76, 26]], 8, 85, 6.3, 7, { pose: 'up', land: 7 }),
      dair: M(9, 6, 14, [[0, -8, 22]], 10, -80, 6.4, 7.2, { pose: 'stomp', land: 12 }),
      hvS:  M(15, 5, 21, [[48, 32, 26], [24, 30, 20]], 15, 38, 8.4, 12.6, { pose: 'smash' }),
      hvU:  M(13, 6, 22, [[0, 86, 32]], 14, 90, 8.2, 11.8, { pose: 'smashUp' }),
      hvD:  M(11, 6, 20, [[38, 10, 24], [-38, 10, 24]], 12, 30, 7.6, 11, { pose: 'smashLow' }),
      spN:  M(12, 2, 16, [], 0, 0, 0, 0, { pose: 'cast', shot: 'pearl' }),
      spS:  M(9, 20, 13, [[24, 16, 24]], 8, 58, 7, 7, { pose: 'slide', push: { f: 9, x: 10.4, y: 0 } }),
      spU:  M(7, 18, 13, [[0, 4, 28]], 8, 80, 6.5, 6, { pose: 'rise', push: { f: 7, x: 1.8, y: -14.6 }, shot: 'fizz' }),
    },
  },
};
export const FIGHTER_IDS = Object.keys(FIGHTERS);

// Projectiles. max = how many one fighter may have flying.
export const SHOTS = {
  ember: { x: 26, up: 34, vx: 5.2, vy: -0.6, grav: 0.02, r: 14, life: 95, d: 7, ang: 45, b: 5, g: 4, max: 2 },
  pick:  { x: 34, up: 38, vx: 13, vy: 0, grav: 0, r: 9, life: 42, d: 5, ang: 30, b: 4.6, g: 3, max: 2 },
  pearl: { x: 26, up: 36, vx: 6.4, vy: -3, grav: 0.36, r: 12, life: 130, d: 7, ang: 50, b: 5.2, g: 4.4, max: 2, bounce: 0.82 },
  fizz:  { x: 0, up: 0, vx: 0, vy: 5, grav: 0.1, r: 17, life: 40, d: 5, ang: -70, b: 4.5, g: 3, max: 1 },
};

// Pickups: walk over one to use it.
export const PICKUPS = [
  { id: 'tea', name: 'Iced tea', heal: 30 },
  { id: 'chili', name: 'Chili', frames: 420 },   // hits land 30% harder
  { id: 'fizzy', name: 'Fizzy pop', frames: 420 }, // 35% faster
];

// Stages. Solid platforms have thickness h; the rest can be jumped through and dropped through.
// move: { ax, ay, period, phase } swings a platform by that much either side of its place.
export const STAGES = {
  awning: {
    name: 'Awning Row', blurb: 'Rooftops over the food street.',
    blast: { l: -820, r: 820, t: -780, b: 430 },
    plats: [
      { x: 0, y: 0, w: 860, h: 70, solid: true },
      { x: -250, y: -128, w: 190 }, { x: 250, y: -128, w: 190 }, { x: 0, y: -250, w: 200 },
    ],
    spawns: [[-280, 0], [280, 0], [-100, 0], [100, 0]],
  },
  ferry: {
    name: 'Night Ferry', blurb: 'The last boat home. The decks drift.',
    blast: { l: -800, r: 800, t: -780, b: 430 },
    plats: [
      { x: 0, y: 0, w: 640, h: 60, solid: true },
      { x: -230, y: -140, w: 170, move: { ax: 0, ay: 50, period: 420, phase: 0 } },
      { x: 230, y: -140, w: 170, move: { ax: 0, ay: 50, period: 420, phase: 0.5 } },
      { x: 0, y: -262, w: 180, move: { ax: 190, ay: 0, period: 540, phase: 0 } },
    ],
    spawns: [[-220, 0], [220, 0], [-75, 0], [75, 0]],
  },
  wok: {
    name: 'Hot Wok', blurb: 'Small kitchen. Mind the steam vents.',
    blast: { l: -760, r: 760, t: -800, b: 430 },
    plats: [
      { x: 0, y: 0, w: 700, h: 80, solid: true },
      { x: 0, y: -140, w: 240 },
    ],
    vents: { xs: [-240, 240], w: 74, height: 190, period: 600, warn: 60, on: 70, lift: -15.5 },
    spawns: [[-270, 0], [270, 0], [-90, 0], [90, 0]],
  },
};
export const STAGE_IDS = Object.keys(STAGES);
