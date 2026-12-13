/* Low Water: the Almanac  (screen "almanac")                               Owner: UI worker
 * ------------------------------------------------------------------------------------------------
 * #almanac          the pages, leaf by leaf (one leaf per stop), blanks for the ones not collected,
 *                   the old Keepers' margin notes
 * #almanac-glass    the sea glass jar and the postmarks (cleared and mastered stamps)
 * #almanac-people   everyone met, with their log entry
 * #almanac-crew     the crew logbook in short (the full one is at the pot stack)
 * #almanac-signs    signs read so far, and the islanders' words
 */
(function () {
  "use strict";
  var LW = window.LW, UI = LW.ui, S = LW.state, D = LW.data;
  var TABS = [["", "Pages"], ["glass", "Glass and postmarks"], ["people", "People"], ["crew", "Crew"], ["signs", "Signs and words"]];

  function tabs(cur) {
    return '<nav class="lw-tabs" aria-label="Parts of the Almanac">' + TABS.map(function (t) {
      return '<a href="#almanac' + (t[0] ? "-" + t[0] : "") + '"' + (t[0] === cur ? ' aria-current="page" class="is-on"' : "") + ">" + t[1] + "</a>";
    }).join("") + "</nav>";
  }

  function pages() {
    var L = D.lessons, supp = S.profile().supplement, book = D.lore.books.filter(function (b) { return b.island === "saltworks"; })[0] || { name: "The Book of Salt", short: "Salt" };
    var held = 0, all = 0;
    var leaves = L.order.map(function (sub) {
      var les = L.stops[sub], stop = UI.stopBySub(sub), m = D.lore.margins[sub];
      var pts = les.points.filter(function (p) { return supp || p.tier !== "supplement" || S.hasPage(p.id); });
      if (!pts.length) return "";
      var rows = pts.map(function (p) {
        var pg = L.pages[p.id]; all++;
        if (S.hasPage(p.id) && pg) {
          held++;
          return '<li class="lw-leafpage is-held"><details><summary><span class="lw-pt-id">' + UI.esc(p.id) + "</span><span>" + UI.esc(pg.heading || p.text) + (p.tier === "supplement" ? ' <span class="lw-ext">Extended</span>' : "") + "</span></summary>" +
            '<div class="lw-pagebody"><p class="lw-syll">' + UI.esc(p.text) + '</p><div class="lw-notes-html">' + pg.html + "</div>" +
            (pg.shares && pg.shares.length ? '<p class="lw-small">The same notes cover ' + pg.shares.map(UI.esc).join(", ") + ".</p>" : "") +
            '<p class="lw-small">' + UI.esc(book.short) + " " + UI.esc(p.id) + ".</p></div></details></li>";
        }
        return '<li class="lw-leafpage is-blank"><span class="lw-pt-id">' + UI.esc(p.id) + '</span><span class="lw-blankline">Blank. A Rote at ' + UI.esc(stop ? stop.place : sub) + " still has it.</span></li>";
      }).join("");
      var keeper = m ? D.lore.keepers.filter(function (k) { return k.id === m.keeper; })[0] : null;
      var margin = m && S.isCleared(sub) && (supp || m.tier !== "supplement")
        ? '<aside class="lw-margin"><p class="lw-hand">' + UI.t(m.text) + '</p><p class="lw-small">' + UI.esc(keeper ? keeper.short + ", " : "") + "Yr " + m.year + "</p></aside>" : "";
      return '<section class="lw-leaf"><header><span class="lw-leaf-no">Leaf ' + UI.esc(sub) + "</span><h2>" + UI.esc(les.title) + '</h2><span class="lw-leaf-place">' + UI.esc(stop ? stop.place : "") + "</span></header>" +
        margin + '<ul class="lw-leafpages">' + rows + "</ul></section>";
    }).join("");
    return '<p class="lw-sub">' + UI.esc(book.name) + ". " + held + " of " + all + " pages in the locker. A page is the notes for one syllabus point, and it comes from a Rote you have unfolded.</p>" +
      (held === 0 ? '<p class="lw-note">Nothing between the boards yet. Win a fight and the first sheets go in here.</p>' : "") + leaves +
      '<p class="lw-credit">' + UI.esc(L.credit) + '</p><p class="lw-small">' + UI.t(D.lore.cite) + "</p>";
  }
  function glass() {
    var set = D.lore.seaGlassSet, got = 0;
    var cells = D.lore.seaGlass.filter(function (g) { return g.slice; }).map(function (g) {
      var has = S.owns(g.own); if (has) got++;
      return '<li class="lw-jarcell' + (has ? " is-held" : "") + '"><span class="lw-glass lw-glass--big"' + (has ? ' style="background:var(' + g.ink + ')"' : "") + "></span><b>" + UI.esc(g.name) + "</b><span class=\"lw-small\">" +
        (has ? UI.t(g.from) : "Not found yet.") + "</span></li>";
    }).join("");
    var marks = D.lessons.order.map(function (sub) {
      var stop = UI.stopBySub(sub), rec = S.stop(sub);
      return '<li class="lw-postmark"><div class="lw-postmark-stamps">' +
        (rec.cleared ? LW.art.icon("stamp-cleared", { size: 64, label: "Cleared" }) : '<span class="lw-stamp-gap" aria-label="Not cleared"></span>') +
        (rec.mastered ? LW.art.icon("stamp-mastered", { size: 64, label: "Mastered" }) : '<span class="lw-stamp-gap" aria-label="Not mastered"></span>') +
        "</div><b>" + UI.esc(stop ? stop.place : sub) + '</b><span class="lw-small">' + (rec.cleared ? "cleared " + UI.esc(rec.cleared) : "not cleared") + (rec.mastered ? ", dry " + UI.esc(rec.mastered) : "") + "</span></li>";
    }).join("");
    return '<h2 class="lw-rule-head">The jar</h2><p>' + UI.t(set.jar) + '</p><ul class="lw-jar">' + cells + "</ul>" +
      (got >= 5 ? '<p class="lw-rule-line">' + UI.t(set.line) + "</p>" : '<p class="lw-small">' + got + " of 5 colours. Each piece lies at a place once something has been done there.</p>") +
      '<h2 class="lw-rule-head">Postmarks</h2><p class="lw-small">One stamp when a stop is first cleared, a second when every point at it is dry.</p><ul class="lw-postmarks">' + marks + "</ul>";
  }

  function met(p) {
    if (p.player || p.stop === "hub" || p.id === "tam-marrow") return true;
    if (p.stop) { var st = UI.stopBySub(p.stop); return !!st && (UI.seen("arrive." + st.id) || S.isCleared(p.stop)); }
    if (p.id === "ada-quoy") return UI.seen("chorus.saltworks-chorus-2.before") || S.chorusBeaten("saltworks-d2");
    return false;
  }
  function people() {
    var list = D.characters.people.filter(function (p) { return p.slice; });
    return '<p class="lw-sub">The people log. An entry is written once you have met them.</p><ul class="lw-people">' + list.map(function (p) {
      if (!met(p)) return '<li class="lw-personcard is-unmet"><div class="lw-personcard-face"></div><div><b>Not met yet</b><p class="lw-small">A line is ruled for somebody.</p></div></li>';
      var fog = UI.fogged(p.id, /^\d/.test(p.stop || "") ? p.stop : null);
      var dry = p.mastered && (/^\d/.test(p.stop || "") ? S.isMastered(p.stop) : UI.cond("mastered:district-1"));
      return '<li class="lw-personcard"><div class="lw-personcard-face">' + UI.person(p.id, { fogged: fog }) + "</div><div><b>" + UI.t(p.player ? UI.boat() : p.name) + '</b><span class="lw-role">' + UI.t(p.role) + (p.age ? ", " + p.age : "") + "</span>" +
        (fog ? '<p class="lw-small">Under the Copy. Recites.</p>' : "") + "<p>" + UI.t(p.bio) + "</p>" + (dry ? "<p>" + UI.t(p.mastered) + "</p>" : "") + "</div></li>";
    }).join("") + "</ul>";
  }

  function crew() {
    var n = 0;
    var rows = D.crew.list.map(function (c, i) {
      var has = c.slice && S.owns(c.id); if (has) n++;
      return '<li class="' + (has ? "is-held" : "") + '"><span class="lw-log-no">' + (i + 1) + "</span>" + (has ? "<b>" + UI.esc(c.name) + '</b> <span class="lw-small">' + UI.esc(c.species) + '</span><p class="lw-hand">' + UI.t(c.log) + "</p>" : (c.slice ? '<span class="lw-small">' + UI.t(c.hint) + "</span>" : "")) + "</li>";
    }).join("");
    return '<p class="lw-sub">' + (n ? n + " aboard." : UI.t(D.crew.empty.logbook)) + ' Tam keeps the log. <a href="#crew">Open it at the pot stack</a> to pick who comes along.</p><ol class="lw-logbook lw-logbook--short">' + rows + "</ol>";
  }

  function signs() {
    var by = {}, read = 0, all = D.lore.signs.length;
    D.lore.signs.forEach(function (s) { if (S.getFlag("ui.signs." + s.at)) { (by[s.at] = by[s.at] || []).push(s); read++; } });
    var h = '<p class="lw-sub">' + read + " of " + all + " signs read. A sign is read when you have stood where it hangs.</p>";
    Object.keys(by).forEach(function (at) {
      h += '<h2 class="lw-rule-head">' + UI.esc(UI.placeName(at)) + '</h2><ul class="lw-signs">' + by[at].map(function (s) {
        return '<li class="lw-sign lw-sign--' + s.kind + '"><span class="lw-sign-kind">' + UI.esc(s.kind) + "</span><p>" + UI.t(s.text) + "</p></li>";
      }).join("") + "</ul>";
    });
    if (!read) h += '<p class="lw-note">None yet. They are on the jetty and at every stop.</p>';
    h += '<h2 class="lw-rule-head">Words people use here</h2><dl class="lw-glossary">' + D.lore.glossary.map(function (g) {
      return "<dt>" + UI.esc(g.term) + "</dt><dd>" + UI.t(g.meaning) + (g.real ? ' <span class="lw-small">Real name: ' + UI.esc(g.real) + ".</span>" : "") + "</dd>";
    }).join("") + "</dl>" +
      '<h2 class="lw-rule-head">Things people say</h2><dl class="lw-glossary">' + D.lore.sayings.map(function (g) { return "<dt>" + UI.t(g.say) + "</dt><dd>" + UI.t(g.means) + "</dd>"; }).join("") + "</dl>";
    return h;
  }

  UI.screen("almanac", function (arg) {
    var cur = arg || "", body = cur === "glass" ? glass() : cur === "people" ? people() : cur === "crew" ? crew() : cur === "signs" ? signs() : pages();
    UI.mount('<section class="lw-sheet lw-almanac">' + UI.head({ kicker: "The ticket locker", title: "The Almanac", back: ["jetty", "The jetty"] }) + tabs(cur) + body + "</section>", {}, { name: "almanac" });
  });
})();
