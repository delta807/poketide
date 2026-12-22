/* Extra modes in the "More modes" window (js/ui/modes-ui.js). Each one is a page in its own folder.
   To add a mode: put its folder next to index.html, load ../js/core/mode-shell.js in its page, add a 640x360 cover to
   assets/modes/ and one entry here, with modes.<id>.text and modes.<id>.players in js/data/lang-modes.js.
   ready: false shows the card as "Coming soon" and does not open anything.
   saved(read) returns the line under the card as [text key, ...arguments], or null. read(key) parses one Local Storage entry. */
G.MODES = [
  { id: 'hollowhorn', name: 'Hollowhorn', path: 'hollowhorn/', ready: true,
    saved(read) {
      const best = read('hollowhorn.best') || {}, run = best.titan || best.casual;
      return run ? ['modes.best', G.U.mmss(run.time), run.grade] : null;
    } },
  { id: 'stallbreakers', name: 'Stallbreakers', path: 'stallbreakers/', ready: true,
    saved(read) {
      const wins = read('stallbreakers.wins');
      return wins ? [wins === 1 ? 'modes.win' : 'modes.wins', wins] : null;
    } },
  { id: 'paper-rumpus', name: 'Paper Rumpus', path: 'paper-rumpus/', ready: true,
    saved(read) {
      const match = (read('paper-rumpus-1') || {}).s;
      const open = match && match.winner === null && match.sides.some(side => side.front || side.bench.length);
      return open ? ['modes.match', match.sides[0].score, match.sides[1].score] : null;
    } },
  { id: 'bronze-hour', name: 'Bronze Hour', path: 'bronze-hour/', ready: false }
];
