// Connection settings. The defaults need no account and no server of your own.
export const CONFIG = {
  // Keeps your rooms apart from every other game that uses the same public matchmaking relays.
  appId: 'stallbreakers.night-market.v1',

  // Optional. Phones on some mobile networks cannot reach each other directly. A TURN relay fixes that:
  // [{ urls: 'turn:example.com:3478', username: '...', credential: '...' }]
  turn: [],

  // Optional. Matchmaking relays to use instead of the built-in public list, as wss:// addresses.
  relays: [],
};
