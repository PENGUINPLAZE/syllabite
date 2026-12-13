/* Low Water: start  (loaded last)                                         Owner: UI worker
 * ------------------------------------------------------------------------------------------------
 * Starts the router once the page is ready. Also leaves the sound hook: LW.sound.play(name) does
 * nothing and LW.sound.on is false. Nothing in the game makes a sound yet; a later worker can fill
 * play() in and the fight screen already calls it at "hit", "miss", "unfold", "recite", "won", "lost".
 */
(function () {
  "use strict";
  var LW = window.LW = window.LW || {};
  LW.sound = LW.sound || { on: false, play: function () {} };
  function start() { if (LW.ui && LW.ui.start) LW.ui.start(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
