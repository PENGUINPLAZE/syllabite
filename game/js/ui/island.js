/* Low Water: the two maps  (screens "island", "chart", "far")               Owner: UI worker
 * ------------------------------------------------------------------------------------------------
 * #island   the Saltworks sheet (LW.map.renderIsland) wired to the save, the tide stage, the tier and
 *           today's events. Picking a post opens its stop, a Chorus its card, a jetty place its screen,
 *           a found thing picks it up.
 * #chart    the whole chain (LW.map.renderChart). Only the Saltworks opens; the rest say why not.
 * #far      the plain card on how far the islands are built (also shown once after Chorus 2).
 */
(function () {
  "use strict";
  var LW = window.LW, UI = LW.ui, S = LW.state, D = LW.data;
  var USE = { travel: "chart", almanac: "almanac", wardrobe: "wardrobe", crew: "crew", shop: "hatch", board: "board", strays: "strays", guide: "tam", flavour: "kopi", hub: "jetty" };
  UI.USE = USE;
  UI.stopHash = function (sub) { return "stop-" + String(sub).replace(".", "-"); };

  function pickFound(itemId) {
    var it = UI.item(itemId);
    if (!it || S.owns(itemId)) { UI.go("island"); return; }
    S.own(itemId);
    UI.card({ kicker: "Picked up", title: it.name, art: LW.art.cosmeticIcon(it.id, { rarity: UI.knots(it) }),
      body: "<p>" + UI.t(it.desc) + '</p><p class="lw-small">It is in the sea chest. Nothing was paid for it.</p>', button: "Back to the map" }, function () { UI.go("island"); });
  }

  UI.screen("island", function () {
    var sw = UI.saltworks(), stage = UI.tide(), ts = sw.tideStages[Math.min(stage, sw.tideStages.length - 1)];
    var strays = S.dueNow().length, ev = LW.events.features();
    if (strays) ev.push("strays");
    var said = LW.events.lines("map").map(function (l) { return UI.lineHtml(l); }).join("");
    UI.mount('<section class="lw-sheet lw-sheet--map">' + UI.head({ kicker: "The Saltworks · tide stage " + stage + " of 2", title: ts.name, sub: ts.card, back: ["jetty", "The jetty"] }) +
      '<div class="lw-mapbox" id="lw-map"></div>' + said +
      '<p class="lw-maplinks"><a class="lw-btn" href="#jetty">The jetty</a><a class="lw-btn" href="#chart">The chart</a><a class="lw-btn" href="#board">The notice board</a>' +
      (strays ? '<a class="lw-btn" href="#strays">' + UI.plural(strays, "stray") + " on the rail</a>" : "") + "</p></section>", {}, { name: "island", cls: "lw-main--wide" });
    LW.map.renderIsland(UI.$("#lw-map"), {
      islandId: "saltworks", tideStage: stage, tier: S.profile().tier, events: ev, motion: !UI.less(), today: S.today(),
      onPick: function (info) {
        if (info.kind === "stop") UI.go(UI.stopHash(info.sub));
        else if (info.kind === "chorus") UI.go("chorus-" + (info.district || "").replace("saltworks-d", ""));
        else if (info.kind === "hub") UI.go(USE[info.use] || "jetty");
        else if (info.kind === "found") pickFound(info.item);
      }
    });
  });

  UI.screen("chart", function () {
    var chart = D.world.chart;
    UI.mount('<section class="lw-sheet lw-sheet--map">' + UI.head({ kicker: "The chart", title: "The island chain", sub: "Ten Outer Islands, one per subject. The ferry only has one place to land so far.", back: ["jetty", "The jetty"] }) +
      '<div class="lw-mapbox" id="lw-map"></div><div class="lw-chartnote" id="lw-chartnote" role="status"><p>Pick an island to see what is there.</p></div>' +
      '<p class="lw-maplinks"><a class="lw-btn lw-btn--go" href="#island">Land at the Saltworks</a></p></section>', {}, { name: "chart", cls: "lw-main--wide" });
    LW.map.renderChart(UI.$("#lw-map"), {
      here: "saltworks", motion: !UI.less(),
      onPick: function (info) {
        var note = UI.$("#lw-chartnote"), h = "<h2>" + UI.esc(info.name || "") + "</h2>";
        if (info.kind === "island") {
          var isl = chart.islands.filter(function (i) { return i.id === info.id; })[0] || {};
          if (isl.built) { UI.go("island"); return; }
          h += "<p>" + UI.esc(isl.blurb || "") + "</p><p><b>Fogged in.</b> Nothing is built here yet. It is planned as the " + UI.esc((UI.SUBJECTS.filter(function (s) { return s[0] === isl.subject; })[0] || [0, isl.subject])[1]) + " island, with " + UI.plural(isl.choruses || 0, "district") + ".</p>";
        } else h += "<p>" + UI.esc(info.note || "") + "</p>";
        note.innerHTML = h;
      }
    });
  });

  UI.farCard = function () {
    var sw = UI.saltworks(), subs = D.lessons.order, mastered = subs.filter(function (s) { return S.isMastered(s); }).length;
    var glass = D.lore.seaGlassSet.colours.filter(function (c) { return S.owns(c); }).length;
    var crew = D.crew.list.filter(function (c) { return c.slice && S.owns(c.id); }).length, crewAll = D.crew.list.filter(function (c) { return c.slice; }).length;
    var open = LW.quests.offered().length + LW.quests.inHand().length;
    var planned = (sw.planned || []).map(function (p) { return UI.esc(p.name); });
    return { kicker: "Low water", title: "That is as far as the islands are built", cls: "lw-card--far",
      body: "<p><b>What exists.</b> The Saltworks, two districts: Chemistry topics 1 and 2, nine stops, both Choruses. You have been through all of it.</p>" +
        "<p><b>What is coming.</b> " + (planned.length ? "Ten more Saltworks districts for topics 3 to 12 (" + planned.slice(0, 3).join(", ") + " and the rest), then " : "") +
        "nine more islands, one per subject. They are designed and on the chart. None of them is built, and there is no date.</p>" +
        "<p><b>Meanwhile.</b></p><ul class=\"lw-plainlist\">" +
        "<li>Strays come back to the jetty rail on a spaced timetable. Seeing to them is the part that makes the chemistry stick.</li>" +
        "<li>Stops mastered: " + mastered + " of " + subs.length + ". A stop is mastered when every point at it is dry.</li>" +
        "<li>Jobs open or in hand: " + open + ". The notice board has two more each day.</li>" +
        "<li>Sea glass: " + glass + " of 5 colours. Crew aboard: " + crew + " of " + crewAll + ".</li></ul>",
      button: "Back to the jetty" };
  };
  UI.screen("far", function () { UI.card(UI.farCard(), function () { UI.go("jetty"); }); });
})();
