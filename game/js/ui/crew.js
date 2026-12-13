/* Low Water: the pot stack  (screen "crew")                                Owner: UI worker
 * ------------------------------------------------------------------------------------------------
 * #crew   Salmah Daud's berth and the ferry's logbook: twenty ruled lines in the order of
 *         LW.data.crew.list. A crew member aboard has its full entry and a "Take along" button; a
 *         slice member not met shows its hint and how far along its rule is; lines 7 to 20 are blank.
 *         One crew member comes into a fight (LW.state.wear("crew", id)); "Nobody" is allowed.
 * Flags: "ui.seen.berth.<id>" (Salmah's arrival lines said).
 */
(function () {
  "use strict";
  var LW = window.LW, UI = LW.ui, S = LW.state, D = LW.data, B = LW.battle;

  UI.screen("crew", function () {
    LW.quests.onTalk("salmah-daud", "jetty-crew-pen");
    var owed = UI.owed();
    if (owed.length) { UI.cards(owed, function () { UI.go("crew"); }); return; }
    var sal = D.story.hub.salmah, fog = UI.fogged("salmah-daud");
    var said = [UI.pick(UI.lines(fog ? sal.fogged.greet : sal.clear.greet), "sal.greet")];
    if (!fog) D.crew.list.forEach(function (c) {
      if (c.slice && S.owns(c.id) && sal.arrivals && sal.arrivals[c.id] && !UI.seen("berth." + c.id)) { UI.mark("berth." + c.id); said = sal.arrivals[c.id]; }
    });
    function draw(line, focusSel) {
      if (line) said = [line];
      var act = S.worn("crew"), any = false;
      var rows = D.crew.list.map(function (c, i) {
        var no = '<span class="lw-log-no">' + (i + 1) + "</span>";
        if (!c.slice) return '<li class="lw-logline is-ruled">' + no + '<span class="lw-sr">Blank line</span></li>';
        if (!S.owns(c.id)) {
          var ce = S.checkEarn(c), prog = ce.goal > 1 || ce.progress ? " " + ce.progress + " of " + ce.goal + "." : "";
          return '<li class="lw-logline is-unmet">' + no + '<div class="lw-log-icon">' + LW.art.crewIcon(c.id, { blank: true, label: "Not met yet" }) + '</div><div class="lw-log-body"><p class="lw-small">' + UI.t(c.hint) + "</p>" +
            '<p class="lw-small lw-earnline">' + earnWords(c) + prog + (ce.gate === "island" ? " Clear a stop on its island first." : "") + "</p></div></li>";
        }
        any = true;
        var on = act === c.id, bond = S.counter("crew.bond." + c.id), bonds = "";
        (D.crew.bondAt || []).forEach(function (at, k) { if (bond >= at && c.bond && c.bond[k]) bonds += '<p class="lw-hand">' + UI.t(c.bond[k]) + "</p>"; });
        return '<li class="lw-logline is-held' + (on ? " is-on" : "") + '">' + no + '<div class="lw-log-icon">' + LW.art.crew(c.id, { pose: "idle" }) + "</div>" +
          '<div class="lw-log-body"><h3>' + UI.esc(c.name) + ' <span class="lw-small">' + UI.esc(c.species) + '</span></h3><p class="lw-small">Met: ' + UI.t(c.where) + ".</p>" +
          '<p class="lw-rule-line">' + UI.t(B.effectRule ? B.effectRule(c.effect) : c.effect.text) + "</p>" +
          '<details><summary>The entry</summary><p class="lw-small"><b>How it came aboard.</b> ' + UI.t(c.earn.text) + '</p><p class="lw-hand">' + UI.t(c.log) + "</p>" + bonds +
          '<p class="lw-small">Answered together: ' + bond + ".</p>" + (c.fact ? '<p class="lw-true"><b>True</b> ' + UI.t(c.fact) + "</p>" : "") + "</details>" +
          '<button type="button" class="lw-btn' + (on ? " lw-btn--go" : "") + '" data-act="take" data-id="' + c.id + '" aria-pressed="' + on + '">' + (on ? "Coming along" : "Take along") + "</button></div></li>";
      }).join("");
      UI.mount('<section class="lw-sheet lw-crewscreen">' + UI.head({ kicker: "The crew berth", title: "The pot stack", sub: "Crew are met by revising. They are never bought and never caught, and one of them comes into each fight.", back: ["jetty", "The jetty"] }) +
        '<div class="lw-keeper"><div class="lw-keeper-face">' + UI.person("salmah-daud", { fogged: fog, size: 130 }) + '</div><div class="lw-keeper-says" aria-live="polite">' + said.filter(Boolean).map(function (l) { return UI.lineHtml(l); }).join("") + "</div></div>" +
        (any ? '<p><button type="button" class="lw-btn" data-act="nobody" aria-pressed="' + (!act) + '">' + (!act ? "Nobody is coming along" : "Take nobody") + "</button></p>" : '<p class="lw-note">' + UI.t(D.crew.empty.boat) + " " + UI.t(D.crew.empty.logbook) + "</p>") +
        '<h2 class="lw-rule-head">The logbook</h2><ol class="lw-logbook">' + rows + "</ol></section>",
        {
          take: function (el) {
            var id = el.getAttribute("data-id");
            if (S.worn("crew") === id) return;
            S.wear("crew", id);
            draw(fog ? null : UI.pick(UI.lines(sal.clear.swap), "sal.swap"), '[data-act="take"][data-id="' + id + '"]');
          },
          nobody: function () { S.unwear("crew"); draw(fog ? null : UI.pick(UI.lines(sal.clear.nobody), "sal.nobody"), '[data-act="nobody"]'); }
        }, { name: "crew", focus: focusSel || "h1", scroll: !focusSel });
    }
    function earnWords(c) {
      var e = c.earn, n = e.n;
      switch (e.type) {
        case "stops-cleared": return "Stops cleared on its island:";
        case "notes-read": return "Stops cleared with their notes read:";
        case "set-straight": return "Different Rotes set straight:";
        case "days": return "Different days played:";
        case "strays-home": return "Strays answered right when due:";
        case "flawless": return "Fights won with nothing wrong:";
        case "chorus": return "Choruses beaten on its island:";
        case "mastered": return "Stops mastered on its island:";
      }
      return "Progress:" + (n ? "" : "");
    }
    draw();
  });
})();
