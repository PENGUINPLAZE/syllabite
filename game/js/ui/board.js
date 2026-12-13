/* Low Water: the notice board  (screen "board")                            Owner: UI worker
 * ------------------------------------------------------------------------------------------------
 * #board   left: the papers for whatever is on today (LW.events.active). Right: jobs in three
 *          columns: In hand (the main line and up to three side jobs, with progress), Going (every
 *          side job on offer, with who is asking and where they stand) and Today (the two board
 *          jobs dealt by the date). The quest side opens once stop 1.1 is cleared.
 */
(function () {
  "use strict";
  var LW = window.LW, UI = LW.ui, S = LW.state, D = LW.data;

  function paper(ev) {
    var by = UI.personData(ev.by), dp = LW.events.deedProgress(ev), fx = [];
    ev.effects.forEach(function (f) {
      if (f.type === "crumbs") fx.push("+" + f.extra + " " + (f.extra === 1 ? "crumb" : "crumbs") + " for " + ({ "stray-right": "a stray answered right", "work-right": "a right answer by Work it out", "surfaced-right": "a right answer in the lighter round" })[f.for] + ", inside the daily cap");
      if (f.type === "surface") fx.push(f.name + ": an extra round, from the rail");
      if (f.type === "stock") fx.push(f.name + " is out at the Hatch");
    });
    return '<article class="lw-paper lw-paper--' + ev.kind + '"><header><span class="lw-paper-kind">' + UI.esc(ev.kind) + (LW.events.isForced(ev) ? " · tester" : "") + "</span><h3>" + UI.t(ev.name) + "</h3></header>" +
      ev.notice.map(function (n) { return "<p>" + UI.t(n) + "</p>"; }).join("") +
      (fx.length ? '<ul class="lw-plainlist lw-small">' + fx.map(function (x) { return "<li>" + UI.esc(x) + ".</li>"; }).join("") + "</ul>" : "") +
      (dp && dp.item ? '<p class="lw-rule-line">' + UI.esc(dp.item.name) + ": " + UI.t(dp.text) + " " + (S.owns(dp.item.id) ? "Done." : dp.n + " of " + dp.goal + ".") + "</p>" : "") +
      '<footer class="lw-small">' + (by ? "Pinned by " + UI.t(by.short) + ". " : "") + UI.t(ev.lasts) + ". " + UI.t(ev.returns) + "</footer></article>";
  }

  UI.screen("board", function () {
    function redraw() { UI.go("board"); }
    var owed = UI.owed();
    if (owed.length) { UI.cards(owed, redraw); return; }
    var events = LW.events.active(), said = LW.events.lines("board").map(function (l) { return UI.lineHtml(l); }).join("");
    LW.events.milestones().forEach(function (m) { LW.events.readMilestone(m); });
    var open = S.isCleared("1.1"), hand = LW.quests.inHand(), going = LW.quests.offered(), jobs = open ? LW.quests.board() : [];
    UI.slipsFolded = true;
    var sideIn = hand.filter(function (q) { return !LW.quests.isMain(q); }).length;
    var quests;
    if (!open) {
      var m = LW.quests.mainNow();
      quests = '<div class="lw-boardcol"><h2>In hand</h2>' + (m ? UI.slip(m, "hand") : "") + '<p class="lw-note">Nothing else is pinned on this side yet. Until the Sun Pans are cleared, Tam is the only one asking.</p></div>';
    } else {
      quests = '<div class="lw-boardcol"><h2>In hand <span class="lw-small">' + sideIn + " of " + LW.quests.limit + " side jobs</span></h2>" +
        (hand.length ? hand.map(function (q) { return UI.slip(q, "hand"); }).join("") : '<p class="lw-note">Nothing in hand.</p>') + "</div>" +
        '<div class="lw-boardcol"><h2>Going</h2>' + (going.length ? going.map(function (q) { return UI.slip(q, "offer"); }).join("") : '<p class="lw-note">Nobody is asking for anything just now. Clear another stop and somebody will be.</p>') + "</div>" +
        '<div class="lw-boardcol"><h2>Today</h2>' + (jobs.length ? jobs.map(function (j) {
          var p = UI.personData(j.job.giver), prog = LW.quests.progress(j.job, j.rec);
          return '<article class="lw-slip-job lw-slip-job--today' + (j.rec.done ? " is-done" : "") + '"><header><span class="lw-slip-kind">Today only · ' + (j.job.rewards.crumbs) + " crumbs</span><h3>" + UI.t(j.job.name) + '</h3><span class="lw-slip-by">' + (p ? UI.t(p.short) : "") + "</span></header>" +
            '<div class="lw-slip-ask">' + j.job.ask.map(UI.questLine).join("") + "</div>" +
            '<ol class="lw-steps">' + prog.map(function (s) { var c = LW.quests.countText(s); return '<li class="' + (s.done ? "is-done" : "") + '"><span class="lw-tickbox" aria-hidden="true">' + (s.done ? UI.icon("tick", 16) : "") + "</span><span>" + UI.t(s.text) + (c ? ' <b class="lw-count">' + c + "</b>" : "") + "</span></li>"; }).join("") + "</ol>" +
            (j.rec.done ? '<p class="lw-yours">Done</p>' : "") + "</article>";
        }).join("") : '<p class="lw-note">No board jobs today. They start once more of the island is clear.</p>') +
        '<p class="lw-small">Board jobs count from the moment they are dealt and are gone at midnight. Nothing records a missed one.</p></div>';
    }
    UI.mount('<section class="lw-sheet lw-boardscreen">' + UI.head({ kicker: "On the weigh-shed wall", title: "The notice board", back: ["jetty", "The jetty"] }) + said +
      '<div class="lw-board"><div class="lw-board-events"><h2>On today' + (LW.events.testing() ? " (tester)" : "") + "</h2>" +
      (events.length ? events.map(paper).join("") : '<p class="lw-note">Nothing pinned on this side. An ordinary tide.</p>') + "</div>" +
      '<div class="lw-board-quests">' + quests + "</div></div>" + UI.signsHtml("jetty-board") + "</section>",
      UI.slipActs(redraw), { name: "board", cls: "lw-main--wide" });
    UI.slipsFolded = false;
  });
})();
