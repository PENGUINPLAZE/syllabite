/* Low Water: the jetty and the people on it  (screens "jetty", "tam", "kopi", "strays")   Owner: UI worker
 * ------------------------------------------------------------------------------------------------
 * #jetty    the hub: the ferry with the hand and crew aboard, today's strip, and a ticket for every
 *           place to go. Opening it hands over anything owed (new crew, parcels, finished jobs), plays
 *           at most one passing scene (story.hub.jetty) and says today's event lines.
 * #tam      Tam's bench: the next thing to do, his talk exchanges, one of his notes.
 * #kopi     the kopi stall and Wat Tulloch.
 * #strays   the rail: the stray round, and the lighter round when springs are on.
 * Flags: "ui.seen.jetty.<id>", "ui.seen.tam.<id>", "ui.seen.wat.<n>", "ui.lost" (set by a lost fight,
 * cleared here once Tam has said his line), "ui.crumbline" (the wallet has been explained).
 */
(function () {
  "use strict";
  var LW = window.LW, UI = LW.ui, S = LW.state, D = LW.data;

  function ticket(hash, icon, name, line, cls) {
    return '<li><a class="lw-ticket ' + (cls || "") + '" href="' + (hash.indexOf(".") >= 0 ? hash : "#" + hash) + '"><span class="lw-ticket-icon">' + UI.icon(icon, 34) + '</span><span class="lw-ticket-body"><b>' + UI.esc(name) + "</b><span>" + line + "</span></span></a></li>";
  }
  function nextThing() {
    var q = LW.quests.mainNow();
    if (!q) return S.getFlag("ui.hook") ? "The main line is done as far as it is built." : "Nothing asked yet.";
    return UI.t(LW.quests.stepLine(q));
  }
  UI.nextThing = nextThing;

  UI.screen("jetty", function () {
    function redraw() { UI.go("jetty"); }
    var owed = UI.owed();
    if (owed.length) { UI.cards(owed, redraw); return; }
    var hub = D.story.hub, pass = null;
    (hub.jetty || []).forEach(function (j) { if (!pass && !UI.seen("jetty." + j.id) && UI.cond(j.after) && !(j.before && UI.cond(j.before))) pass = j; });
    if (pass && !UI.jettyPassed) {
      UI.jettyPassed = true; UI.mark("jetty." + pass.id);
      UI.scene(pass.lines, { title: "On the jetty", backdrop: "jetty", fog: !S.chorusBeaten("saltworks-d1") }, redraw); return;
    }
    UI.jettyPassed = false;
    var said = LW.events.lines("jetty").map(function (l) { return UI.lineHtml(l); }).join("");
    LW.events.milestones().forEach(function (m) { LW.events.readMilestone(m); });
    var lost = S.getFlag("ui.lost");
    if (lost) { var al = UI.pick(hub.tam.afterLoss, "afterLoss"); if (al) said = UI.lineHtml(al) + said; S.setFlag("ui.lost", undefined); }
    var strip = LW.events.strip(), due = S.dueNow().length, later = S.dueLater();
    var crewIds = D.crew.list.filter(function (c) { return c.slice && S.owns(c.id); }).map(function (c) { return c.id; });
    var act = S.worn("crew"), actC = act && S.owns(act) ? UI.crewData(act) : null;
    var parcels = D.cosmetics.items.filter(function (it) { return it.slice && S.owns(it.id) && S.getFlag("cos.parcel." + it.id); });
    var pagesAll = Object.keys(D.lessons.pages).filter(function (k) { return S.profile().supplement || D.lessons.pages[k].tier !== "supplement"; }).length;
    var hand = LW.quests.inHand().length, going = LW.quests.offered().length;
    var crumbLine = "";
    if (!S.getFlag("ui.crumbline")) { crumbLine = '<p class="lw-note">' + UI.t(D.lore.crumbLine) + " Right answers pay 2. The game stops paying at 120 a day.</p>"; S.setFlag("ui.crumbline", 1); }
    var worn = UI.worn();
    UI.mount('<section class="lw-sheet lw-jetty">' + UI.head({ kicker: "The Saltworks jetty · " + UI.esc(UI.saltworks().tideStages[UI.tide()].name), title: UI.boat() }) +
      '<div class="lw-boatbox"><div class="lw-boatbox-bd" aria-hidden="true">' + LW.art.backdrop("hub", { fog: false, label: "" }) + "</div>" +
      '<div class="lw-boatbox-boat">' + LW.art.boat({ worn: { paint: worn.paint, pennant: worn.pennant, bow: worn.bow, lamp: worn.lamp }, crew: crewIds, figure: { worn: worn, pose: "stand" }, label: "The ferry " + UI.boat() + " with you" + (crewIds.length ? " and " + UI.plural(crewIds.length, "crew member") : "") + " aboard" }) + "</div></div>" +
      (crewIds.length ? "" : '<p class="lw-small">' + UI.t(D.crew.empty.boat) + "</p>") +
      '<div class="lw-today"><h2 class="lw-today-h">On today</h2><ul>' +
      (strip.length ? strip.map(function (s) { return "<li>" + UI.t(s) + "</li>"; }).join("") : "<li>Nothing pinned. An ordinary tide.</li>") +
      "<li>" + (due ? "<b>" + UI.plural(due, "stray") + "</b> on the rail, due today." : later.length ? "The rail is empty. The next stray is due " + UI.esc(later[0].on) + "." : "The rail is empty. Missed questions come back there.") + "</li>" +
      parcels.map(function (it) { return "<li>A parcel at the Hatch: <b>" + UI.esc(it.name) + "</b>.</li>"; }).join("") + "</ul></div>" +
      said + crumbLine +
      '<h2 class="lw-rule-head">Where to</h2><ul class="lw-tickets">' +
      ticket("island", "map", "The island", "Next: " + nextThing(), "lw-ticket--main") +
      ticket("board", "notice", "The notice board", hand + " in hand, " + going + " going, " + UI.plural(strip.length, "notice")) +
      ticket("tam", "quest", "Tam's bench", "He asks. You answer.") +
      ticket("strays", "tide", "The rail", due ? UI.plural(due, "stray") + " to see to" : "Nobody waiting") +
      ticket("almanac", "almanac", "The ticket locker", "The Almanac: " + S.pages().length + " of " + pagesAll + " pages") +
      ticket("hatch", "shop", "The Hatch", "Auntie Geok's slop chest" + (parcels.length ? ". " + UI.plural(parcels.length, "parcel") : "")) +
      ticket("wardrobe", "wardrobe", "The sea chest", "What you wear, what the boat wears") +
      ticket("crew", "crew", "The pot stack", actC ? actC.name + " comes along" : crewIds.length ? "Nobody picked" : "Nobody aboard yet") +
      ticket("kopi", "event", "The kopi stall", "Wat Tulloch, usually") +
      ticket("chart", "next", "The ferry", "The chart of the whole chain") +
      ticket("options", "settings", "Options", "Tier, saves, less movement") +
      ticket("../index.html", "crumb", "Syllabite", "Back to the front page") +
      "</ul>" + (S.getFlag("ui.hook") ? '<p class="lw-small"><a href="#far">How far the islands are built</a></p>' : "") +
      UI.slipsHtml("jetty-ferry") + UI.signsHtml("jetty-ferry") + "</section>", UI.slipActs(redraw), { name: "jetty" });
  });

  function holds(after) {
    if (!after) return true;
    if (after.type === "stop-cleared") return S.isCleared(after.sub);
    if (after.type === "stop-mastered") return S.isMastered(after.sub);
    if (after.type === "chorus-beaten") return S.chorusBeaten(after.district);
    return true;
  }

  UI.screen("tam", function () {
    function redraw() { UI.go("tam"); }
    LW.quests.onTalk("tam-marrow", "jetty-tam");
    var owed = UI.owed();
    if (owed.length) { UI.cards(owed, redraw); return; }
    var tam = D.story.hub.tam, q = LW.quests.mainNow();
    var fresh = tam.exchanges.filter(function (e) { return UI.cond(e.after) && !UI.seen("tam." + e.id); });
    var note = UI.pick(D.lore.tamNotes.filter(function (n) { return holds(n.after); }), "tamnote");
    UI.mount('<section class="lw-sheet lw-person-screen">' + UI.head({ kicker: "The thwart by the stove", title: "Tam's bench", back: ["jetty", "The jetty"] }) +
      '<div class="lw-keeper"><div class="lw-keeper-face">' + UI.person("tam-marrow", { size: 150 }) + '</div><div class="lw-keeper-says" id="lw-talkbox" aria-live="polite">' +
      (note ? '<p class="lw-hand lw-tamnote">' + UI.t(note.text) + '</p><p class="lw-small">From the school notebook.</p>' : "") + "</div></div>" +
      '<div class="lw-verbs"><button class="lw-btn lw-btn--go" data-act="talk">Talk' + (fresh.length ? " (something new)" : "") + "</button></div>" +
      '<h2 class="lw-rule-head">The next thing to do</h2>' + (q ? UI.slip(q, "hand") : "<p>" + nextThing() + "</p>") +
      UI.slipsHtml("jetty-tam") + UI.signsHtml("jetty-tam") + "</section>",
      Object.assign(UI.slipActs(redraw), {
        talk: function () {
          var f = tam.exchanges.filter(function (e) { return UI.cond(e.after) && !UI.seen("tam." + e.id); });
          if (f.length) { var e = f[f.length - 1]; UI.mark("tam." + e.id); UI.scene(e.lines, { title: "Tam's bench", backdrop: "ferry" }, redraw); return; }
          var idle = UI.pick(tam.idle, "tamidle");
          UI.$("#lw-talkbox").innerHTML = idle ? UI.lineHtml(idle) : "";
        }
      }), { name: "tam" });
  });

  UI.screen("kopi", function () {
    function redraw() { UI.go("kopi"); }
    LW.quests.onTalk("wat-tulloch", "jetty-kopi");
    var owed = UI.owed();
    if (owed.length) { UI.cards(owed, redraw); return; }
    var wat = D.story.hub.wat, fog = UI.fogged("wat-tulloch"), place = UI.saltworks().hub.places.filter(function (p) { return p.id === "jetty-kopi"; })[0];
    var line = UI.pick(UI.lines(fog ? wat.fogged : wat.clear), "wat");
    UI.mount('<section class="lw-sheet lw-person-screen">' + UI.head({ kicker: "On the jetty", title: "The kopi stall", sub: place ? place.blurb : "", back: ["jetty", "The jetty"] }) +
      '<div class="lw-keeper"><div class="lw-keeper-face">' + UI.person("wat-tulloch", { fogged: fog, size: 150 }) + '</div><div class="lw-keeper-says" id="lw-talkbox" aria-live="polite">' + (line ? UI.lineHtml(line) : "") + "</div></div>" +
      (fog ? "" : '<div class="lw-verbs"><button class="lw-btn" data-act="talk">Talk</button></div>') +
      UI.slipsHtml("jetty-kopi") + UI.signsHtml("jetty-kopi") + "</section>",
      Object.assign(UI.slipActs(redraw), {
        talk: function () {
          var open = (wat.talk || []).filter(function (t) { return UI.cond(t.after); }), fresh = null;
          open.forEach(function (t, i) { if (!fresh && !UI.seen("wat." + (wat.talk.indexOf(t)))) fresh = t; });
          if (fresh) { UI.mark("wat." + wat.talk.indexOf(fresh)); UI.scene(fresh.lines, { title: "The kopi stall", backdrop: "jetty" }, redraw); return; }
          var l = UI.pick(UI.lines(wat.clear), "wat"); UI.$("#lw-talkbox").innerHTML = l ? UI.lineHtml(l) : "";
        }
      }), { name: "kopi" });
  });

  UI.screen("strays", function () {
    function redraw() { UI.go("strays"); }
    var due = S.dueNow(), later = S.dueLater().filter(function (x) { return x.on > S.today(); }), sur = LW.events.surface();
    var said = LW.events.lines("rail").map(function (l) { return UI.lineHtml(l); }).join("");
    var by = {};
    due.forEach(function (id) { var q = LW.quests.question(id); if (q) by[q.stop] = (by[q.stop] || 0) + 1; });
    var list = Object.keys(by).sort().map(function (sub) { return "<tr><th>" + UI.esc(UI.placeName(sub)) + "</th><td>" + UI.plural(by[sub], "stray") + "</td></tr>"; }).join("");
    var next = later.slice(0, 4).map(function (x) { return "<tr><th>" + UI.esc(x.on) + "</th><td>" + UI.esc(UI.placeName(x.stop)) + "</td></tr>"; }).join("");
    UI.mount('<section class="lw-sheet">' + UI.head({ kicker: "The jetty rail", title: "Strays", sub: "A question you missed comes back here a day later, then three days, then seven. Three right answers and it is settled for good.", back: ["jetty", "The jetty"] }) +
      said +
      (due.length ? '<div class="lw-fightcard"><h2>' + UI.plural(due.length, "stray") + " due today</h2><table class=\"lw-ledger\">" + list + "</table>" +
        "<p>A short round, up to five at a time. Each has Hold 1. A miss costs 1 Footing and shows the explanation first.</p>" + UI.crewLine() +
        '<button class="lw-btn lw-btn--go lw-btn--big" data-act="round">Start the round</button></div>'
        : '<div class="lw-fightcard is-shut"><h2>Nobody on the rail</h2><p>' + (later.length ? "Nothing is due today." : "You have no strays. Anything you miss in a fight turns up here the next day.") + "</p></div>") +
      (next ? '<h2 class="lw-rule-head">Due back later</h2><table class="lw-ledger">' + next + "</table>" : "") +
      (sur ? '<h2 class="lw-rule-head">' + UI.esc(sur.effect.name) + '</h2><p>' + UI.t(sur.event.short) + "</p>" +
        (sur.ids.length ? "<p>Old questions you got right, asked again. Same rules as a stray round, and a miss becomes an ordinary stray.</p><button class=\"lw-btn\" data-act=\"surface\">Walk out to the lighter</button>" : "<p>" + UI.t(sur.empty) + "</p>") : "") +
      UI.slipsHtml("jetty-rail") + UI.signsHtml("jetty-rail") + "</section>",
      Object.assign(UI.slipActs(redraw), {
        round: function () { UI.fight({ spec: { kind: "strays", ids: S.dueNow() }, title: "The jetty rail", place: "Strays", backdrop: "jetty", onDone: redraw, onLost: redraw }); },
        surface: function () { UI.fight({ spec: { kind: "strays", ids: sur.ids }, title: sur.effect.name, place: "The old lighter", backdrop: "jetty", surfaced: true, onDone: redraw, onLost: redraw }); }
      }), { name: "strays" });
  });
})();
