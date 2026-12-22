// The puppets that stand in for your real cards, and how each one fights.
// quick / big: the move it acts out for a small hit and for a big one. fx names live in stage.js.
(function (root) {
  const PR = root.PR = root.PR || {};
  PR.TROUPES = {
    brass: { name: 'Brass', color: '#e2a22e', deep: '#8a4b12' },
    bloom: { name: 'Bloom', color: '#e8528d', deep: '#7c1c55' },
    gale: { name: 'Gale', color: '#3c9fe0', deep: '#154a86' },
  };
  PR.CREATURES = {
    kettlehog: { name: 'Kettlehog', troupe: 'brass', size: 1, quick: { name: 'Headbutt', fx: 'charge' }, big: { name: 'Full Boil', fx: 'jet', shape: 'steam' } },
    winder: { name: 'Old Winder', troupe: 'brass', size: 1, quick: { name: 'Slow Roll', fx: 'charge', slow: 1 }, big: { name: 'Wound Up', fx: 'spin' } },
    snips: { name: 'Snips', troupe: 'brass', size: 1.08, quick: { name: 'Snip', fx: 'charge' }, big: { name: 'Cut the Strings', fx: 'slash' } },
    carillon: { name: 'Grand Carillon', troupe: 'brass', size: 1.2, quick: { name: 'Stomp', fx: 'slam' }, big: { name: 'Last Bell', fx: 'waves', shape: 'ring' } },
    radish: { name: 'Scamp Radish', troupe: 'bloom', size: 1, quick: { name: 'Shin Kick', fx: 'charge' }, big: { name: 'Belly Flop', fx: 'slam' } },
    vinewick: { name: 'Vinewick', troupe: 'bloom', size: 1, quick: { name: 'Lash', fx: 'charge' }, big: { name: 'Granny Knot', fx: 'vines' } },
    morel: { name: 'Uncle Morel', troupe: 'bloom', size: 1, quick: { name: 'Big Paw', fx: 'charge', slow: 1 }, big: { name: 'Spore Cloud', fx: 'jet', shape: 'spore' } },
    madame: { name: 'Madame Snap', troupe: 'bloom', size: 1.12, quick: { name: 'Nibble', fx: 'bite', hits: 1 }, big: { name: 'Three Courses', fx: 'bite', hits: 3 } },
    stringtail: { name: 'Stringtail', troupe: 'gale', size: 1, quick: { name: 'Swoop', fx: 'charge' }, big: { name: 'Loop the Loop', fx: 'loop' } },
    brolly: { name: 'Brolly', troupe: 'gale', size: 1, quick: { name: 'Poke', fx: 'charge' }, big: { name: 'Downpour', fx: 'rain' } },
    honkpipe: { name: 'Honkpipe', troupe: 'gale', size: 1.05, quick: { name: 'Honk', fx: 'waves', shape: 'note', pulses: 1 }, big: { name: 'Wild Reel', fx: 'waves', shape: 'note' } },
    oldvane: { name: 'Old Vane', troupe: 'gale', size: 1.12, quick: { name: 'Peck', fx: 'charge' }, big: { name: 'Four Winds', fx: 'whirl' } },
  };
  // Pictures for cards that aren't creatures. They only put on a show; health changes go through the creature menu.
  PR.CARDS = {
    encore: { name: 'Drew cards' }, drumroll: { name: 'Supporter' }, cardboard: { name: 'Item' },
    cocoa: { name: 'Healing' }, pie: { name: 'Nasty trick' }, confetti: { name: 'Big moment' },
  };
  PR.STATES = { asleep: 'Asleep', poisoned: 'Poisoned', burning: 'Burning', dizzy: 'Dizzy' };
})(typeof window === 'undefined' ? globalThis : window);
