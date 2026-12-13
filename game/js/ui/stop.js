/* Low Water: a stop, its notes, a Chorus  (screens "stop", "notes", "chorus")   Owner: UI worker
 * ------------------------------------------------------------------------------------------------
 * #stop-2-4     the place, the person (fogged or clear), Talk, Ask why, Read the notes, the fight
 *               card (what it will ask, crew, jobs it can move), how dry each syllabus point is,
 *               signs, jobs on offer, things lying about. First visit plays the `arrive` scene; the
 *               first win plays `cleared`; the first visit after mastering plays `mastered`.
 * #notes-2-4    In one minute, Common mistakes, the syllabus points. Opening it is recorded.
 * #chorus-1     the district's Chorus: what gates it, the before and after scenes, the tide card,
 *               and after Chorus 2 the hook and the "as far as it is built" card.
 * Helpers other screens use: LW.ui.signsHtml(placeId), LW.ui.slipsHtml(placeId), LW.ui.slipActs(redraw).
 * Flags: "ui.seen.arrive.<id>", ".cleared.<id>", ".mastered.<id>", ".chorus.<id>.before" / ".after",
 * "ui.talk.<id>" (where the Talk verb has got to), "ui.signs.<placeId>" (signs read), "glass.<id>".
 */
(function () {
  "use strict";
  var LW = window.LW, UI = LW.ui, S = LW.state, D = LW.data, B = LW.battle;

  UI.signsHtml = function (placeId) {
    var stage = UI.tide();
    var signs = D.lore.signs.filter(function (s) { return s.at === placeId && !(s.minStage > stage); });
    if (!signs.length) return "";
    if (S.hasSlot() && !S.getFlag("ui.signs." + placeId)) S.setFlag("ui.signs." + placeId, S.today());
    return '<h2 class="lw-rule-head">Signs here</h2><ul class="lw-signs">' + signs.map(function (s) {
      return '<li class="lw-sign lw-sign--' + s.kind + '"><span class="lw-sign-kind">' + UI.esc(s.kind) + "</span><p>" + UI.t(s.text) + "</p></li>";
    }).join("") + "</ul>";
  };

  function slip(q, mode) {
    var p = UI.personData(q.giver), prog = LW.quests.progress(q);
    var steps = '<ol class="lw-steps">' + prog.map(function (s) {
      var c = LW.quests.countText(s);
      return '<li class="' + (s.done ? "is-done" : s.current ? "is-current" : "") + '"><span class="lw-tickbox" aria-hidden="true">' + (s.done ? UI.icon("tick", 16) : "") + "</span><span>" +
        (s.done ? '<span class="lw-sr">Done: </span>' : "") + UI.t(s.text) + (c ? ' <b class="lw-count">' + c + "</b>" : "") + (s.carry ? ' <em class="lw-small">Carrying: ' + UI.t(s.carry) + ".</em>" : "") +
        (s.alt ? '<br><span class="lw-small">' + UI.t(s.alt.text) + " " + LW.quests.countText(s.alt) + "</span>" : "") + "</span></li>";
    }).join("") + "</ol>";
    var btn = "";
    if (mode === "offer") btn = LW.quests.canTake()
      ? '<button class="lw-btn lw-btn--go" data-act="take" data-id="' + q.id + '">Take it</button>'
      : '<p class="lw-small">Three jobs in hand already. Put one back on the board to take this.</p>';
    if (mode === "hand" && !LW.quests.isMain(q)) btn = '<button class="lw-btn lw-btn--quiet" data-act="putback" data-id="' + q.id + '">Put it back on the board</button>';
    var rw = q.rewards || {}, pay = [];
    if (rw.crumbs) pay.push(UI.plural(rw.crumbs, "crumb"));
    (rw.items || []).forEach(function (id) { var it = UI.item(id); if (it) pay.push(it.name); });
    return '<article class="lw-slip-job lw-slip-job--' + mode + '"><header><span class="lw-slip-kind">' + (LW.quests.isMain(q) ? "Main line" : q.tier === "extended" ? "Job, Extended" : "Job") +
      "</span><h3>" + UI.t(q.name) + '</h3><span class="lw-slip-by">' + (p ? UI.t(p.short) : "") + ", " + UI.esc(UI.placeName(q.at)) + "</span></header>" +
      (mode === "offer" || mode === "hand" ? '<details class="lw-slip-more"' + (mode === "offer" && !UI.slipsFolded ? " open" : "") + '><summary>What ' + (p ? UI.t(p.short) : "they") + " said</summary>" : "") +
      '<div class="lw-slip-ask">' + q.ask.map(UI.questLine).join("") + "</div>" + (mode === "offer" || mode === "hand" ? "</details>" : "") + steps +
      (pay.length ? '<p class="lw-small">Pays ' + UI.esc(pay.join(" and ")) + ".</p>" : "") + btn + "</article>";
  }
  UI.slip = slip;
  /* jobs on offer at a place, and jobs in hand whose giver stands there */
  UI.slipsHtml = function (placeId) {
    var offer = LW.quests.offeredAt(placeId), hand = LW.quests.inHand().filter(function (q) { return q.at === placeId; });
    var changes = LW.quests.changesAt(placeId);
    var h = "";
    if (offer.length || hand.length) h += '<h2 class="lw-rule-head">Jobs here</h2><div class="lw-slips">' + hand.map(function (q) { return slip(q, "hand"); }).join("") + offer.map(function (q) { return slip(q, "offer"); }).join("") + "</div>";
    if (changes.length) h += '<h2 class="lw-rule-head">Changed since you came</h2><ul class="lw-plainlist">' + changes.map(function (c) { return "<li>" + UI.t(c) + "</li>"; }).join("") + "</ul>";
    return h;
  };
  UI.slipActs = function (redraw) {
    return {
      take: function (el) { LW.quests.take(el.getAttribute("data-id")); UI.cards(UI.owed(), redraw); },
      putback: function (el) { LW.quests.putBack(el.getAttribute("data-id")); redraw(); }
    };
  };

  function counts(sub, allowSupp) {
    var supp = S.profile().supplement || allowSupp, c = { ask: 0, work: 0, explain: 0, setstraight: 0 };
    D.questions.forEach(function (q) { if (q.stop === sub && (supp || q.tier !== "supplement")) c[B.moveFor(q.kind)]++; });
    return c;
  }
  function crewLine() {
    var id = S.worn("crew"), c = id && S.owns(id) ? UI.crewData(id) : null;
    var any = D.crew.list.some(function (x) { return x.slice && S.owns(x.id); });
    return '<p class="lw-crewpick">' + (c ? "<b>" + UI.esc(c.name) + "</b> comes along. " + UI.t(LW.battle.effectRule ? LW.battle.effectRule(c.effect) : c.effect.text) : UI.t(D.crew.empty.battle)) +
      (any ? ' <a href="#crew">Change</a>' : "") + "</p>";
  }
  UI.crewLine = crewLine;

  function people(stop) {
    var st = D.story.stops[stop.id], ids = st ? [st.who] : [];
    D.characters.people.forEach(function (p) { if (p.slice && (p.stop === stop.sub || (p.alsoAt || []).indexOf(stop.sub) >= 0) && ids.indexOf(p.id) < 0) ids.push(p.id); });
    return ids;
  }

  UI.screen("stop", function (arg) {
    var sub = String(arg || "").replace("-", "."), stop = UI.stopBySub(sub);
    if (!stop) { UI.go("island"); return; }
    var st = D.story.stops[stop.id] || {}, who = st.who, d = LW.quests.districtOfStop(sub), les = D.lessons.stops[sub];
    var open = S.stopOpen(sub), cleared = S.isCleared(sub), mastered = S.isMastered(sub), prof = S.profile();
    var side = stop.tier === "supplement" && !prof.supplement;
    function redraw() { UI.go(UI.stopHash(sub)); }

    if (open && !UI.seen("arrive." + stop.id) && !cleared && st.arrive) {
      UI.mark("arrive." + stop.id);
      UI.scene(st.arrive, { title: stop.place, backdrop: stop.id, fog: true, sub: sub }, redraw); return;
    }
    if (mastered && !UI.seen("mastered." + stop.id) && st.mastered) {
      UI.mark("mastered." + stop.id);
      UI.scene(st.mastered, { title: stop.place + ", dry", backdrop: stop.id, fog: false, sub: sub }, redraw); return;
    }
    var done = LW.quests.check();
    if (done.done.length || done.jobs.length) { UI.cards(done.done.map(function (q) { return UI.questDoneCard(q); }).concat(done.jobs.map(function (q) { return UI.questDoneCard(q, true); })), redraw); return; }

    var p = UI.personData(who), fog = !cleared;
    var c = counts(sub, side), total = c.ask + c.work + c.explain + c.setstraight;
    var pts = S.stopPoints(sub);
    var rows = pts.filter(function (x) { return x.inScope || prof.supplement || side; }).map(function (x) {
      var pg = D.lessons.pages[x.id] || {};
      return "<tr><th>" + UI.esc(x.id) + (x.tier === "supplement" ? ' <span class="lw-ext">Ext</span>' : "") + "</th><td>" + UI.esc(pg.text || "") + "</td><td class=\"lw-dry\">" +
        (x.hasQuestions ? UI.meter(x.id + ", " + UI.masteryWord(x.level), x.level, 4, "lw-meter--dry") + "<span>" + UI.masteryWord(x.level) + "</span>" : "<span>no questions yet</span>") +
        "</td><td>" + (x.page ? '<span class="lw-pagechip" title="Page held">' + UI.icon("page", 18) + '<span class="lw-sr">page held</span></span>' : '<span class="lw-small">no page</span>') + "</td></tr>";
    }).join("");

    var questLines = LW.quests.inHand().filter(function (q) { return LW.quests.affects(q, { stop: sub }); }).map(function (q) {
      var g = UI.personData(q.giver); return "<li><b>" + (g ? UI.t(g.short) : "") + ":</b> " + UI.t(LW.quests.stepLine(q)) + "</li>";
    }).join("");
    LW.quests.board().forEach(function (j) { if (!j.rec.done && LW.quests.affects(j.job, { stop: sub }, j.rec)) questLines += "<li><b>Board:</b> " + UI.t(LW.quests.stepLine(j.job, j.rec)) + "</li>"; });

    var fightCard;
    if (!open) {
      var need = (stop.after || []).filter(function (id) { var s2 = UI.stopById(id); return s2 && !S.isCleared(s2.sub); }).map(function (id) { return UI.stopById(id).place; });
      fightCard = '<div class="lw-fightcard is-shut"><h2>Not open yet</h2><p>' + (need.length ? "Clear " + UI.esc(need.join(" and ")) + " first." : "The tide has to drop first. Beat the Chorus at " + UI.esc((UI.district(d.opensAfter) || { chorus: {} }).chorus.place || "the last district") + ".") + "</p></div>";
    } else if (!total) {
      fightCard = '<div class="lw-fightcard is-shut"><h2>Nothing to ask here</h2><p>No questions are written for this stop in your tier.</p></div>';
    } else {
      fightCard = '<div class="lw-fightcard"><h2>' + (cleared ? "Go again" : "Two Rotes on the " + UI.esc(stop.landmark.replace(/-/g, " "))) + "</h2>" +
        (side ? '<p class="lw-note">This is an Extended post. Core papers do not ask metallic bonding. You can walk it anyway, and nothing on the main path waits for it.</p>' : "") +
        '<p class="lw-asks"><span>It can ask:</span> <b>' + c.ask + "</b> by Ask · <b>" + c.work + "</b> by Work it out · <b>" + c.explain + "</b> by Explain · <b>" + c.setstraight + "</b> by Set straight</p>" +
        crewLine() + (questLines ? '<ul class="lw-plainlist lw-jobsline">' + questLines + "</ul>" : "") +
        '<button class="lw-btn lw-btn--go lw-btn--big" data-act="fight">' + (cleared ? "Go again" : "Start the fight") + "</button></div>";
    }

    var whyBtns = "";
    if (cleared) {
      UI.lines((st.why || []).map(function (w, i) { return { tier: w.tier === "supplement" ? "supplement" : null, i: i, q: w.q }; })).forEach(function (w) {
        whyBtns += '<button class="lw-btn" data-act="why" data-i="' + w.i + '">' + UI.t(w.q) + "</button>";
      });
    }
    var glass = D.lore.seaGlass.filter(function (g) {
      if (!g.slice || !g.find || g.find.ref !== stop.id || S.getFlag("glass." + g.id)) return false;
      return g.find.type === "stop-cleared" ? cleared : g.find.type === "stop-mastered" ? mastered : false;
    });
    var found = D.cosmetics.items.filter(function (it) { return it.slice && it.source.type === "found" && it.source.near === sub && !S.owns(it.id) && S.checkEarn(it).met; });
    var lying = glass.map(function (g) { return '<li><span class="lw-glass" style="background:var(' + g.ink + ')"></span> A piece of ' + UI.esc(g.name.toLowerCase()) + ' sea glass. <button class="lw-btn" data-act="glass" data-id="' + g.id + '">Pick it up</button></li>'; }).join("") +
      found.map(function (it) { return "<li>" + UI.esc(it.name) + ', lying off the path. <button class="lw-btn" data-act="found" data-id="' + it.id + '">Pick it up</button></li>'; }).join("");

    var smell = D.lore.smells && D.lore.smells[stop.id];
    UI.mount('<section class="lw-sheet lw-stop' + (fog ? " is-fogged" : "") + '">' +
      UI.head({ kicker: "Stop " + sub + " · " + (d ? d.name : "") + (stop.kind === "side" ? " · side post" : ""), title: stop.place, sub: stop.title, back: ["island", "The map"] }) +
      '<div class="lw-place"><div class="lw-place-bd" aria-hidden="true">' + LW.art.backdrop(stop.id, { fog: fog, label: "" }) + "</div>" +
      (p ? '<div class="lw-place-who">' + UI.person(who, { fogged: UI.fogged(who, sub) }) + "</div>" : "") +
      '<div class="lw-stamps">' + (mastered ? LW.art.icon("stamp-mastered", { size: 72, label: "Mastered" }) : cleared ? LW.art.icon("stamp-cleared", { size: 72, label: "Cleared" }) : "") + "</div></div>" +
      '<p class="lw-place-line">' + UI.t(cleared ? stop.cleared : stop.fogged) + "</p>" +
      (p ? '<p class="lw-place-person"><b>' + UI.t(p.name) + "</b>, " + UI.t(p.role) + ". " + (UI.fogged(who, sub) ? "Under the Copy: reciting." : "") + "</p>" : "") +
      '<div class="lw-verbs">' + (p && open ? '<button class="lw-btn" data-act="talk">Talk</button>' : "") +
      (p && open && !cleared ? '<button class="lw-btn" data-act="fogwhy">Ask why</button>' : "") +
      '<a class="lw-btn" href="#notes-' + sub.replace(".", "-") + '">Read the notes</a></div>' +
      (whyBtns ? '<div class="lw-whys"><span class="lw-kicker">Ask why</span>' + whyBtns + "</div>" : "") +
      '<div id="lw-talkbox" class="lw-talkbox" aria-live="polite"></div>' +
      fightCard +
      (lying ? '<h2 class="lw-rule-head">Lying about</h2><ul class="lw-plainlist lw-lying">' + lying + "</ul>" : "") +
      UI.slipsHtml(stop.id) +
      '<h2 class="lw-rule-head">How dry it is</h2><p class="lw-small">One line per syllabus point. A point dries as you answer it right, and gets damp again when you miss.</p>' +
      '<div class="lw-table"><table class="lw-points"><thead><tr><th>Point</th><th>The syllabus says</th><th>Now</th><th>Page</th></tr></thead><tbody>' + rows + "</tbody></table></div>" +
      '<p class="lw-credit">' + UI.esc(D.lessons.credit) + "</p>" +
      UI.signsHtml(stop.id) +
      (smell ? '<p class="lw-small lw-smell">' + UI.t(smell) + "</p>" : "") +
      "</section>",
      Object.assign(UI.slipActs(redraw), {
        fight: function () {
          var spec = { kind: "stop", stop: sub, slips: prof.supplement || side ? stop.slips : stop.slipsCore };
          if (side) spec.allowSupplement = true;
          UI.fight({ spec: spec, title: "Stop " + sub + " · " + stop.title, place: stop.place, backdrop: stop.id, sub: sub,
            onDone: function (result, paid) {
              if (result && result.won && paid && paid.firstClear && st.cleared && !UI.seen("cleared." + stop.id)) {
                UI.mark("cleared." + stop.id);
                var clear = {}; clear[who] = true;
                UI.scene(st.cleared, { title: stop.place, backdrop: stop.id, fog: false, sub: sub, clear: clear }, function () { UI.cards(UI.owed(), redraw); });
              } else redraw();
            } });
        },
        talk: function () {
          people(stop).forEach(function (id) { LW.quests.onTalk(id, stop.id); });
          var owed = UI.owed();
          if (owed.length) { UI.cards(owed, redraw); return; }
          var box = UI.$("#lw-talkbox");
          if (!cleared) { box.innerHTML = UI.linesHtml((st.arrive || []).filter(function (l) { return !l.aside; })); return; }
          var units = [], lines = UI.lines(st.talk || []);
          for (var i = 0; i < lines.length; i++) { if (lines[i].who === "stage" && lines[i + 1]) { units.push([lines[i], lines[i + 1]]); i++; } else units.push([lines[i]]); }
          if (!units.length) { box.innerHTML = '<p class="lw-stage">Busy. A nod, and back to work.</p>'; return; }
          var at = (S.getFlag("ui.talk." + stop.id, 0) || 0) % units.length;
          S.setFlag("ui.talk." + stop.id, at + 1);
          box.innerHTML = units[at].map(function (l) { return UI.lineHtml(l); }).join("");
        },
        fogwhy: function () { UI.scene(st.fogWhy, { title: stop.place, backdrop: stop.id, fog: true, sub: sub }, redraw); },
        why: function (el) {
          var w = st.why[+el.getAttribute("data-i")];
          UI.$("#lw-talkbox").innerHTML = '<p class="lw-kicker">' + UI.t(w.q) + "</p>" + UI.linesHtml(w.a);
          UI.$("#lw-talkbox").scrollIntoView({ block: "nearest" });
        },
        glass: function (el) {
          var g = D.lore.seaGlass.filter(function (x) { return x.id === el.getAttribute("data-id"); })[0];
          UI.pickGlass(g, redraw);
        },
        found: function (el) {
          var it = UI.item(el.getAttribute("data-id")); S.own(it.id);
          UI.card({ kicker: "Picked up", title: it.name, art: LW.art.cosmeticIcon(it.id, { rarity: UI.knots(it) }), body: "<p>" + UI.t(it.desc) + "</p>" }, redraw);
        }
      }), { name: "stop" });
  });

  UI.pickGlass = function (g, done) {
    S.own(g.own); S.setFlag("glass." + g.id, S.today());
    var set = D.lore.seaGlassSet, full = set.colours.every(function (c) { return S.ownedCount(c) >= 1; });
    var extra = "";
    if (full && S.badge(set.badge)) extra = '<p class="lw-rule-line">' + UI.t(set.line) + "</p>";
    UI.card({ kicker: "Sea glass", title: g.name, art: '<span class="lw-glass lw-glass--big" style="background:var(' + g.ink + ')"></span>',
      body: "<p>" + UI.t(g.find.text) + '</p><p class="lw-small">' + UI.t(g.from) + " It goes in the jar. It buys nothing.</p>" + extra }, done);
  };

  UI.screen("notes", function (arg) {
    var sub = String(arg || "").replace("-", "."), les = D.lessons.stops[sub], stop = UI.stopBySub(sub);
    if (!les) { UI.go("island"); return; }
    S.markNotesRead(sub); LW.quests.onNotes(sub);
    var owed = UI.owed();
    if (owed.length) { UI.cards(owed, function () { UI.go("notes-" + sub.replace(".", "-")); }); return; }
    var supp = S.profile().supplement;
    var pts = les.points.map(function (p) {
      var out = p.tier === "supplement" && !supp;
      return '<li class="' + (out ? "is-out" : "") + '"><span class="lw-pt-id">' + UI.esc(p.id) + "</span><span>" + UI.esc(p.text) + (p.tier === "supplement" ? ' <span class="lw-ext">Extended</span>' : "") +
        (S.hasPage(p.id) ? ' <a class="lw-small" href="#almanac">page held</a>' : "") + "</span></li>";
    }).join("");
    UI.mount('<section class="lw-sheet lw-notes">' + UI.head({ kicker: "Notes · " + (stop ? stop.place : "") + " · topic " + UI.esc(les.topic.id) + " " + UI.esc(les.topic.title), title: sub + " " + les.title, back: [UI.stopHash(sub), stop ? stop.place : "Back"] }) +
      '<h2 class="lw-rule-head">In one minute</h2><div class="lw-notes-html">' + les.oneMinute + "</div>" +
      '<h2 class="lw-rule-head">Common mistakes</h2><ul class="lw-mistakes">' + les.mistakes.map(function (m) { return "<li>" + m + "</li>"; }).join("") + "</ul>" +
      '<h2 class="lw-rule-head">What the syllabus asks for</h2><ul class="lw-ptlist">' + pts + "</ul>" +
      '<p class="lw-credit">' + UI.esc(D.lessons.credit) + "</p>" +
      '<p class="lw-small">The full notes for each point are its Almanac page. Rotes carry the pages: unfold one and the page is yours to read in the ticket locker. The whole lesson is also on the Syllabite front page.</p>' +
      '<p class="lw-maplinks"><a class="lw-btn lw-btn--go" href="#' + UI.stopHash(sub) + '">Back to ' + UI.esc(stop ? stop.place : "the stop") + '</a><a class="lw-btn" href="#almanac">The Almanac</a></p></section>', {}, { name: "notes" });
  });

  UI.screen("chorus", function (arg) {
    var d = UI.district("saltworks-d" + arg);
    if (!d || !d.chorus) { UI.go("island"); return; }
    var ch = d.chorus, cs = D.story.chorus[ch.id] || {}, beaten = S.chorusBeaten(d.id), open = S.districtOpen(d.id), ready = S.districtReady(d.id);
    function redraw() { UI.go("chorus-" + arg); }
    var done = LW.quests.check();
    if (done.done.length || done.jobs.length) { UI.cards(done.done.map(function (q) { return UI.questDoneCard(q); }).concat(done.jobs.map(function (q) { return UI.questDoneCard(q, true); })), redraw); return; }
    var needs = S.requiredStops(d.id).map(function (sub) {
      var s = UI.stopBySub(sub), ok = S.isCleared(sub);
      return '<li class="' + (ok ? "is-done" : "") + '"><span class="lw-tickbox" aria-hidden="true">' + (ok ? UI.icon("tick", 16) : "") + "</span><span>" + (ok ? '<span class="lw-sr">Cleared: </span>' : "") +
        '<a href="#' + UI.stopHash(sub) + '">' + UI.esc(s ? s.place : sub) + "</a></span></li>";
    }).join("");
    var talkers = [];
    if (beaten) D.characters.people.forEach(function (p) { if (p.slice && (p.alsoAt || []).indexOf("chorus-" + arg) >= 0 || LW.quests.all().some(function (q) { return q.at === ch.id && (q.giver === p.id || q.doneBy === p.id); }) || LW.quests.all().some(function (q) { return q.steps.some(function (s) { return s.type === "talk" && s.at === ch.id && s.who === p.id; }); })) { if (talkers.indexOf(p.id) < 0 && !UI.fogged(p.id)) talkers.push(p.id); } });
    var phases = d.small ? "Three parts: the round (any move), the refrain (Set straight only), then one last sheet answered a part at a time." : "Three parts: the round goes through every stop in the district, the refrain is Set straight only, and the last sheet is one long question a part at a time.";
    UI.mount('<section class="lw-sheet lw-stop lw-chorus' + (beaten ? "" : " is-fogged") + '">' +
      UI.head({ kicker: "Chorus · " + d.name + " · topic " + d.topic + " " + d.topicTitle, title: ch.place, sub: ch.name, back: ["island", "The map"] }) +
      '<div class="lw-place"><div class="lw-place-bd" aria-hidden="true">' + LW.art.backdrop(ch.id, { fog: !beaten, label: "" }) + "</div>" +
      '<div class="lw-place-chorus">' + LW.art.chorus({ id: ch.id, phase: beaten ? "beaten" : 1 }) + "</div>" +
      '<div class="lw-stamps">' + (beaten ? LW.art.icon("stamp-cleared", { size: 72, label: "Beaten" }) : "") + "</div></div>" +
      '<p class="lw-place-line">' + UI.t(beaten ? ch.cleared : ch.fogged) + "</p><p>" + UI.t(ch.blurb) + "</p>" +
      (talkers.length ? '<div class="lw-verbs">' + talkers.map(function (id) { return '<button class="lw-btn" data-act="talk" data-id="' + id + '">Talk to ' + UI.t(UI.personData(id).short) + "</button>"; }).join("") + '</div><div id="lw-talkbox" class="lw-talkbox" aria-live="polite"></div>' : "") +
      '<div class="lw-fightcard' + (open && ready ? "" : " is-shut") + '"><h2>' + (beaten ? "Sing it down again" : open && ready ? "The Chorus is waiting" : "Not yet") + "</h2>" +
      (open && ready ? "<p>" + phases + " It recites only when you slip: 2 Footing for a wrong answer, 1 for partly right.</p>" + UI.crewLine() +
        '<button class="lw-btn lw-btn--go lw-btn--big" data-act="fight">' + (beaten ? "Go again" : "Face the Chorus") + "</button>"
        : "<p>" + (open ? "Every main stop in " + UI.esc(d.name) + " has to be cleared first." : "The tide has to drop before this district can be reached.") + '</p><ol class="lw-steps">' + needs + "</ol>") + "</div>" +
      UI.slipsHtml(ch.id) + UI.signsHtml(ch.id) + "</section>",
      Object.assign(UI.slipActs(redraw), {
        talk: function (el) {
          var id = el.getAttribute("data-id");
          LW.quests.onTalk(id, ch.id);
          var owed = UI.owed();
          if (owed.length) { UI.cards(owed, redraw); return; }
          UI.$("#lw-talkbox").innerHTML = '<p class="lw-stage">' + UI.t(UI.personData(id).short) + " looks up, nods, and goes back to the wheel. Nothing to hand over today.</p>";
        },
        fight: function () {
          var stops = d.subs.filter(function (sub) { return S.isMainStop(sub) || S.isCleared(sub); });
          var spec = { kind: "chorus", district: d.id, stops: stops, small: d.small, last: ch.last, lastCore: ch.lastCore };
          var stageBefore = UI.tide();
          function fight() {
            UI.fight({ spec: spec, title: "Chorus · " + d.name, place: ch.place, backdrop: ch.id, chorusId: ch.id,
              onDone: function (result, paid) {
                if (!(result && result.won && paid && paid.firstChorus)) { redraw(); return; }
                UI.mark("chorus." + ch.id + ".after");
                UI.scene(cs.after || [], { title: ch.place, backdrop: ch.id, fog: false }, function () {
                  var stage = UI.tide(), ts = UI.saltworks().tideStages[stage], cards = [];
                  if (ts && stage > stageBefore) cards.push({ kicker: "The tide · stage " + stage + " of 2", title: ts.name, cls: "lw-card--tide", art: '<div class="lw-tidecard-bd">' + LW.art.backdrop("jetty", { fog: false, label: "" }) + "</div>",
                    body: '<p class="lw-tide-line">' + UI.t(ts.card) + "</p><p>" + UI.t(ts.uncovers || "") + "</p>", button: "Look at the map" });
                  UI.cards(cards, function () {
                    if (arg === "2" && !S.getFlag("ui.hook")) {
                      UI.scene(D.story.hook, { title: "Back at the ferry", backdrop: "ferry" }, function () {
                        S.setFlag("ui.hook", S.today());
                        UI.cards([UI.farCard()].concat(UI.owed()), function () { UI.go("island"); });
                      });
                    } else UI.cards(UI.owed(), function () { UI.go("island"); });
                  });
                });
              } });
          }
          if (!beaten && cs.before && !UI.seen("chorus." + ch.id + ".before")) {
            UI.mark("chorus." + ch.id + ".before");
            UI.scene(cs.before, { title: ch.place, backdrop: ch.id, fog: true }, fight);
          } else fight();
        }
      }), { name: "chorus" });
  });
})();
