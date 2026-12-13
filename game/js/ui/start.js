/* Low Water: title, first open, save slots  (screens "title", "new"; LW.ui.intro)   Owner: UI worker
 * ------------------------------------------------------------------------------------------------
 * #title        the wordmark, Cast off, the four save slots
 * #new, #new-2  the ferry ticket: boat name (from the list, never typed), year, tier, subjects.
 *               The number is the slot to start in; left out, the first empty one.
 * LW.ui.intro() the opening: scene "opening-ferry", the ferry fight, "opening-page", "opening-jetty",
 *               then the Saltworks map. Skip skips the scenes and still runs the fight.
 * Flags: "ui.tut" (the ferry fight is won), "ui.intro" (the opening is over), "ui.subjects" (the
 * list picked, kept in the game's save because the front page stores null for all ten).
 */
(function () {
  "use strict";
  var LW = window.LW, UI = LW.ui, S = LW.state, D = LW.data;
  var SUBJECTS = [["chemistry", "Chemistry"], ["physics", "Physics"], ["biology", "Biology"], ["maths", "Maths"], ["cs", "Computer Science"],
    ["dt", "Design and Technology"], ["economics", "Economics"], ["business", "Business"], ["literature", "Literature"], ["english", "English"]];
  UI.SUBJECTS = SUBJECTS;

  function slotLine(s) {
    if (s.empty) return '<span class="lw-slot-empty">Empty berth</span>';
    return "<b>" + UI.esc(s.boat) + "</b><span>Year " + s.year + ", " + (s.tier === "extended" ? "Extended" : "Core") + ". " +
      UI.plural(s.pages || 0, "page") + ", " + UI.plural(s.cleared || 0, "stop") + " cleared. Last out " + UI.esc(s.played || "never") + ".</span>";
  }

  UI.screen("title", function () {
    var slots = S.slots(), any = slots.some(function (s) { return !s.empty; }), act = S.activeIndex();
    var warn = "";
    if (!S.storageOk()) warn += '<p class="lw-note">This browser will not let the game save here. You can play, and this visit will not be kept.</p>';
    if (S.newerSave && S.newerSave()) warn += '<p class="lw-note">The save on this device was written by a newer Low Water. It has been left alone.</p>';
    var go = (act != null && !slots[act].empty)
      ? '<button class="lw-btn lw-btn--go lw-btn--big" data-act="carry" data-i="' + act + '">Cast off</button><p class="lw-small">Carrying on as ' + UI.esc(slots[act].boat) + ".</p>"
      : '<a class="lw-btn lw-btn--go lw-btn--big" href="#new">Cast off</a>';
    var list = slots.map(function (s) {
      return '<li class="lw-slot' + (s.index === act ? " is-active" : "") + '"><span class="lw-slot-no">' + (s.index + 1) + '</span><div class="lw-slot-body">' + slotLine(s) + "</div>" +
        (s.empty ? '<a class="lw-btn" href="#new-' + (s.index + 1) + '">Start here</a>'
          : '<button class="lw-btn" data-act="carry" data-i="' + s.index + '">Carry on</button>') + "</li>";
    }).join("");
    UI.mount('<section class="lw-title"><h1 class="lw-sr">Low Water</h1><div class="lw-title-logo">' + LW.art.logo({ label: "" }) + "</div>" +
      '<p class="lw-title-line">A revision game set on a chain of tidal islands. You work the ferry. A right answer is your move.</p>' +
      '<div class="lw-title-go">' + go + "</div>" + warn +
      '<h2 class="lw-rule-head">Berths</h2><ol class="lw-slots">' + list + "</ol>" +
      '<p class="lw-small">Four saves, kept on this device only. Crumbs are shared with the Syllabite front page. ' +
      '<a href="#options">Options and save codes</a>. <a href="../index.html">Back to Syllabite</a>.</p>' +
      '<p class="lw-small">Chemistry topics 1 and 2 are built. Not made by or for Cambridge. The questions and notes are drafts written by AI and not yet checked by a teacher.</p></section>',
      { carry: function (el) { if (S.useSlot(+el.getAttribute("data-i"))) UI.go(S.getFlag("ui.intro") ? "jetty" : "jetty"); } },
      { cls: "lw-main--title", name: "title" });
  });

  UI.screen("new", function (arg) {
    var slots = S.slots(), idx = arg ? (+arg - 1) : -1;
    if (!(idx >= 0 && idx < 4) || !slots[idx].empty) { idx = -1; slots.forEach(function (s) { if (idx < 0 && s.empty) idx = s.index; }); }
    if (idx < 0) {
      UI.mount('<section class="lw-sheet">' + UI.head({ title: "No berth free", back: ["title", "Back"] }) +
        "<p>All four berths have a boat in them. Delete one under Options, or carry on with one you have.</p>" +
        '<p><a class="lw-btn" href="#options">Open Options</a></p></section>', {});
      return;
    }
    var names = D.characters.boatNames, pre = UI.subjects();
    var st = { boat: names[Math.floor(Math.random() * names.length)], year: 10, tier: "core" };
    var boats = names.map(function (n, i) {
      return '<label class="lw-chip"><input type="radio" name="boat" value="' + UI.esc(n) + '"' + (n === st.boat ? " checked" : "") + "><span>" + UI.esc(n) + "</span></label>";
    }).join("");
    var years = "";
    for (var y = 2; y <= 11; y++) years += '<label class="lw-chip"><input type="radio" name="year" value="' + y + '"' + (y === 10 ? " checked" : "") + "><span>Year " + y + "</span></label>";
    var subs = SUBJECTS.map(function (s) {
      var on = !pre || pre.indexOf(s[0]) >= 0;
      return '<label class="lw-chip"><input type="checkbox" name="subject" value="' + s[0] + '"' + (on ? " checked" : "") + "><span>" + s[1] + "</span></label>";
    }).join("");
    UI.mount('<section class="lw-sheet lw-ticketform">' + UI.head({ kicker: "Berth " + (idx + 1), title: "Sign on", back: ["title", "Back"], sub: "Four things, then the ferry leaves. All of them can be changed later under Options." }) +
      '<form data-form="new">' +
      '<fieldset class="lw-field"><legend><span class="lw-step">1</span> The boat</legend><p class="lw-hint">A ferry hand is called by the boat\'s name. Pick one off the list.</p><div class="lw-chips lw-chips--boats">' + boats + "</div></fieldset>" +
      '<fieldset class="lw-field"><legend><span class="lw-step">2</span> Your year</legend><div class="lw-chips">' + years + '</div><p class="lw-hint" id="lw-year-note">Years 10 and 11 work the Outer Islands, one island per IGCSE subject.</p></fieldset>' +
      '<fieldset class="lw-field"><legend><span class="lw-step">3</span> Core or Extended</legend><div class="lw-choices">' +
      '<label class="lw-choice"><input type="radio" name="tier" value="core" checked><span><b>Core</b> Papers 1 and 3. You are asked the Core content only.</span></label>' +
      '<label class="lw-choice"><input type="radio" name="tier" value="extended"><span><b>Extended</b> Papers 2 and 4. Core and Supplement content, and one extra side post.</span></label></div></fieldset>' +
      '<fieldset class="lw-field"><legend><span class="lw-step">4</span> Your subjects</legend><p class="lw-hint">' + (pre ? "Filled in from the front page." : "Tick the ones you take.") +
      ' Only the Chemistry island is built so far. The rest are on the chart, fogged in.</p><div class="lw-chips">' + subs + "</div></fieldset>" +
      '<p class="lw-form-go"><button type="submit" class="lw-btn lw-btn--go lw-btn--big" data-act="cast">Cast off</button></p></form></section>',
      {
        cast: function () {
          var f = UI.$("form"), boat = (f.querySelector("input[name=boat]:checked") || {}).value || names[0];
          var year = +(f.querySelector("input[name=year]:checked") || {}).value || 10;
          var tier = (f.querySelector("input[name=tier]:checked") || {}).value || "core";
          var list = Array.prototype.map.call(f.querySelectorAll("input[name=subject]:checked"), function (x) { return x.value; });
          if (!list.length) list = SUBJECTS.map(function (s) { return s[0]; });
          S.startSlot(idx, { boat: boat, year: year, tier: tier });
          D.cosmetics.items.forEach(function (it) { if (it.slice && it.source.type === "starter") S.own(it.id); });
          Object.keys(D.cosmetics.starterOutfit).forEach(function (slot) { S.wear(slot, D.cosmetics.starterOutfit[slot]); });
          S.setFlag("ui.subjects", list);
          UI.setSubjects(list);
          UI.intro();
        }
      }, { name: "new" });
    var note = UI.$("#lw-year-note");
    UI.$("form").addEventListener("change", function (ev) {
      if (ev.target.name !== "year") return;
      var y = +ev.target.value;
      note.textContent = y >= 10 ? "Years 10 and 11 work the Outer Islands, one island per IGCSE subject."
        : "No pages are written for Year " + y + " yet. " + (y <= 6 ? "The Harbour" : "The Inner Islands") + " are on the chart, fogged in. You can cast off anyway and look round the Year 10 and 11 islands.";
    });
    UI.$("form").addEventListener("submit", function (ev) { ev.preventDefault(); });
  });

  UI.intro = function () {
    var story = D.story, skipped = !!S.getFlag("ui.skip");
    function finish() {
      S.setFlag("ui.intro", S.today());
      var cards = UI.owed();
      UI.cards(cards, function () { UI.go("island"); });
    }
    function after() {
      if (skipped) { finish(); return; }
      UI.scene(story.scenes["opening-page"], { title: "On the ferry", backdrop: "tutorial" }, function (sk) {
        if (sk) { finish(); return; }
        UI.scene(story.scenes["opening-jetty"], { title: "The Saltworks jetty", backdrop: "jetty", fog: true }, finish);
      });
    }
    function fight() {
      UI.fight({ spec: UI.saltworks().tutorial, tutorial: true, title: "On the ferry", place: "Mid-channel", backdrop: "tutorial",
        onDone: function (result) { if (result && result.won) { S.setFlag("ui.tut", S.today()); after(); } else fight(); } });
    }
    if (S.getFlag("ui.tut")) { after(); return; }
    if (skipped) { fight(); return; }
    UI.scene(story.scenes["opening-ferry"], { title: "On the ferry", backdrop: "tutorial" }, function (sk) {
      if (sk) { skipped = true; S.setFlag("ui.skip", 1); }
      fight();
    });
  };
})();
