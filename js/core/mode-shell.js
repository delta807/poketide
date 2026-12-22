/* Link between PokéTide and the modes that run on their own page (hollowhorn/, stallbreakers/, paper-rumpus/).
   Each mode page loads this file before its own scripts; index.html never does. It reads the settings the player already
   chose in PokéTide, shares the mute switch, and leads back to the menu.
   A mode folder must also run without this file, so modes test for window.PTMode before they use it. */
(() => {
  const read = key => { try { return JSON.parse(localStorage.getItem(key)) || {}; } catch (e) { return {}; } };
  const DEFAULT = { music: 0.55, sfx: 0.7 };            // the defaults of js/core/audio.js
  const settings = read('ps.settings');                 // js/core/settings.js
  const root = new URL('../../', document.currentScript.src);
  const sound = () => Object.assign({ muted: false }, DEFAULT, read('ps.audio'));

  window.PTMode = {
    // The shake setting is not read here: it is off for every new player, so it does not say that the player chose calm.
    calm: !!(settings.calm || settings.reduceMotion) || matchMedia('(prefers-reduced-motion: reduce)').matches,
    vibration: settings.vibration !== false,
    get muted() { return !!sound().muted; },
    set muted(on) { try { localStorage.setItem('ps.audio', JSON.stringify(Object.assign(sound(), { muted: !!on }))); } catch (e) { /* Private mode. */ } },
    /* Volume of 'music' or 'sfx' against PokéTide's default, so an untouched slider keeps each mode at its own mix. */
    level(kind) { return Math.max(0, Math.min(1, +sound()[kind] || 0)) / DEFAULT[kind]; },
    menu() { location.replace(root); }
  };
})();
