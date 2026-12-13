/* Low Water: options  (screen "options")                                   Owner: UI worker
 * ------------------------------------------------------------------------------------------------
 * #options   this save (boat name, year, tier, Supplement for a Core save, subjects), reading and
 *            movement (less movement, larger text, sound: none yet), the four berths (use, save code
 *            out, save code in, delete with two presses), for testers (force events, set the event
 *            date), questions reported on this device, the disclaimer and credits.
 * Settings used (device-wide, LW.state.setSetting): motion "auto" | "less", text "normal" | "large",
 * sound false, forceEvent [ids] | null, eventDate "YYYY-MM-DD" | null.
 */
(function () {
  "use strict";
  var LW = window.LW, UI = LW.ui, S = LW.state, D = LW.data;

  UI.screen("options", function () {
    var armed = null, msg = "", code = { i: null, text: "" };
    function draw(focusSel) {
      var has = S.hasSlot(), prof = has ? S.profile() : null, slots = S.slots(), act = S.activeIndex(), h = "";
      if (has) {
        var mine = S.getFlag("ui.subjects", null) || UI.subjects() || UI.SUBJECTS.map(function (s) { return s[0]; });
        var slot = slots[act] || {};
        h += '<h2 class="lw-rule-head">This save: ' + UI.esc(prof.boat) + "</h2>" +
          '<div class="lw-optrow"><label for="o-boat">Boat name</label><select id="o-boat" data-set="boat">' + D.characters.boatNames.map(function (n) { return "<option" + (n === prof.boat ? " selected" : "") + ">" + UI.esc(n) + "</option>"; }).join("") + "</select></div>" +
          '<div class="lw-optrow"><label for="o-year">Year</label><select id="o-year" data-set="year">' + [2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(function (y) { return '<option value="' + y + '"' + (y === prof.year ? " selected" : "") + ">Year " + y + (y < 10 ? " (no pages written yet)" : "") + "</option>"; }).join("") + "</select></div>" +
          '<fieldset class="lw-field"><legend>Tier</legend><div class="lw-choices">' +
          '<label class="lw-choice"><input type="radio" name="o-tier" value="core" data-set="tier"' + (prof.tier === "core" ? " checked" : "") + "><span><b>Core</b> Core content only.</span></label>" +
          '<label class="lw-choice"><input type="radio" name="o-tier" value="extended" data-set="tier"' + (prof.tier === "extended" ? " checked" : "") + "><span><b>Extended</b> Core and Supplement content.</span></label></div>" +
          (prof.tier === "core" ? '<label class="lw-check"><input type="checkbox" data-set="supp"' + (prof.supplement ? " checked" : "") + "><span>Ask me the Supplement questions anyway</span></label>" : "") +
          '<p class="lw-hint">Changing tier keeps everything you have. It changes which questions are asked and which points count for mastering a stop.</p></fieldset>' +
          '<fieldset class="lw-field"><legend>Subjects</legend><div class="lw-chips">' + UI.SUBJECTS.map(function (s) {
            return '<label class="lw-chip"><input type="checkbox" data-set="subject" value="' + s[0] + '"' + (mine.indexOf(s[0]) >= 0 ? " checked" : "") + "><span>" + s[1] + "</span></label>";
          }).join("") + '</div><p class="lw-hint">Shared with the front page. Only Chemistry has an island so far.</p></fieldset>';
      }
      h += '<h2 class="lw-rule-head">Reading and movement</h2>' +
        '<label class="lw-check"><input type="checkbox" data-set="motion"' + (S.setting("motion") === "less" ? " checked" : "") + "><span>Less movement. Hits and unfolding become a plain swap.</span></label>" +
        '<label class="lw-check"><input type="checkbox" data-set="text"' + (S.setting("text") === "large" ? " checked" : "") + "><span>Larger text</span></label>" +
        '<label class="lw-check"><input type="checkbox" disabled><span>Sound. There is none yet, so this stays off.</span></label>';
      h += '<h2 class="lw-rule-head">Berths and save codes</h2>' + (S.storageOk() ? "" : '<p class="lw-note">This browser is not letting the game save. A save code is the only way to keep this visit.</p>') +
        '<ol class="lw-slots">' + slots.map(function (s) {
          var body = s.empty ? '<span class="lw-slot-empty">Empty berth</span>' : "<b>" + UI.esc(s.boat) + "</b><span>Year " + s.year + ", " + (s.tier === "extended" ? "Extended" : "Core") + ". " + UI.plural(s.pages || 0, "page") + ", " + UI.plural(s.cleared || 0, "stop") + " cleared.</span>";
          var btns = s.empty ? '<a class="lw-btn" href="#new-' + (s.index + 1) + '">Start here</a>'
            : (s.index === act ? '<span class="lw-yours">In use</span>' : '<button class="lw-btn" data-act="use" data-i="' + s.index + '">Use</button>') +
              '<button class="lw-btn" data-act="export" data-i="' + s.index + '">Save code</button>' +
              '<button class="lw-btn lw-btn--quiet' + (armed === s.index ? " is-armed" : "") + '" data-act="del" data-i="' + s.index + '">' + (armed === s.index ? "Press again to delete " + UI.esc(s.boat) : "Delete") + "</button>";
          return '<li class="lw-slot' + (s.index === act ? " is-active" : "") + '"><span class="lw-slot-no">' + (s.index + 1) + '</span><div class="lw-slot-body">' + body + '</div><div class="lw-slot-btns">' + btns + "</div>" +
            (code.i === s.index ? '<div class="lw-copyrow lw-copyrow--code"><textarea readonly rows="4" aria-label="Save code for berth ' + (s.index + 1) + '">' + UI.esc(code.text) + '</textarea><button class="lw-btn" data-act="copy">Copy</button></div>' : "") + "</li>";
        }).join("") + "</ol>" +
        '<div class="lw-import"><label for="o-code">Load a save code</label><textarea id="o-code" rows="3" spellcheck="false" placeholder="LW1-..."></textarea>' +
        '<div class="lw-optrow"><label for="o-into">Into berth</label><select id="o-into">' + slots.map(function (s) { return '<option value="' + s.index + '">' + (s.index + 1) + (s.empty ? " (empty)" : " (replaces " + UI.esc(s.boat) + ")") + "</option>"; }).join("") + '</select><button class="lw-btn" data-act="import">Load it</button></div>' +
        '<p class="lw-hint" role="status" id="o-msg">' + UI.esc(msg) + "</p></div>";
      var forced = S.setting("forceEvent") || [], date = S.setting("eventDate") || "";
      if (!Array.isArray(forced)) forced = [forced];
      h += '<details class="lw-testers"' + (LW.events.testing() ? " open" : "") + '><summary>For testers</summary><p class="lw-hint">Turn events on by hand, or work them out for another date. Crumbs, strays and the daily cap still use the real date. While either is set, the jetty strip starts with "Tester:".</p>' +
        '<div class="lw-chips">' + D.events.list.map(function (e) { return '<label class="lw-chip"><input type="checkbox" data-set="force" value="' + e.id + '"' + (forced.indexOf(e.id) >= 0 ? " checked" : "") + "><span>" + UI.esc(e.name) + (e.slice ? "" : " (later)") + "</span></label>"; }).join("") + "</div>" +
        '<div class="lw-optrow"><label for="o-date">Event date</label><input id="o-date" type="text" inputmode="numeric" placeholder="2027-05-01" maxlength="10" value="' + UI.esc(date) + '"><button class="lw-btn" data-act="setdate">Set</button><button class="lw-btn lw-btn--quiet" data-act="cleartest">Clear</button></div></details>';
      var reports = has ? (S.getFlag("ui.reports", []) || []) : [];
      if (reports.length) h += '<h2 class="lw-rule-head">Questions you reported</h2><div class="lw-copyrow lw-copyrow--code"><textarea readonly rows="3" aria-label="Reported question ids">' + UI.esc("Low Water question reports: " + reports.map(function (r) { return r.id + " (" + r.on + ")"; }).join(", ")) + '</textarea><button class="lw-btn" data-act="copy">Copy</button></div><p class="lw-hint">Nothing was sent anywhere. Copy the line and give it to whoever runs the site.</p>';
      h += '<h2 class="lw-rule-head">What this is</h2>' +
        "<p>Low Water is part of Syllabite, a revision site made by a student. It is not affiliated with or endorsed by Cambridge University Press &amp; Assessment.</p>" +
        "<p>The story, questions and notes are drafts written by AI. They have not yet been checked by a teacher, so some will be wrong. Check anything that matters against your teacher and the official syllabus, and use Report this question when one looks off.</p>" +
        "<p>Nothing leaves this device. There are no accounts, no adverts for anyone else and nothing costs money. Saves live in this browser's storage; a save code is how you move one.</p>" +
        '<p class="lw-credit">' + UI.esc(D.lessons.credit) + "</p>" +
        '<p class="lw-small">Credits: written, drawn and built by a team of Claude models for alexey. Type: Bricolage Grotesque, Atkinson Hyperlegible, Shantell Sans. Formulas set with KaTeX.</p>';
      UI.mount('<section class="lw-sheet lw-options">' + UI.head({ title: "Options", back: [has && S.getFlag("ui.intro") ? "jetty" : "title", has && S.getFlag("ui.intro") ? "The jetty" : "Back"] }) + h + "</section>",
        {
          use: function (el) { S.useSlot(+el.getAttribute("data-i")); armed = null; draw(); },
          "export": function (el) { var i = +el.getAttribute("data-i"); code = { i: i, text: S.exportCode(i) || "" }; draw(".lw-copyrow--code textarea"); },
          copy: function (el) { UI.copy(el.parentNode.querySelector("textarea").value, el); },
          del: function (el) {
            var i = +el.getAttribute("data-i");
            if (armed !== i) { armed = i; draw('[data-act="del"][data-i="' + i + '"]'); return; }
            S.clearSlot(i); armed = null; code = { i: null, text: "" }; msg = "Berth " + (i + 1) + " is empty.";
            if (!S.hasSlot()) { UI.go("title"); return; }
            draw("#o-msg");
          },
          "import": function () {
            var r = S.importCode(UI.$("#o-code").value.trim(), +UI.$("#o-into").value);
            msg = r.ok ? "Loaded into berth " + (r.index + 1) + "." : ({ format: "That does not look like a Low Water save code.", checksum: "The code is damaged: a character is missing or changed.", version: "That code is from a newer Low Water than this one.", full: "No berth is free." })[r.error] || "That code could not be read.";
            draw("#o-msg");
          },
          setdate: function () {
            var v = UI.$("#o-date").value.trim();
            S.setSetting("eventDate", /^\d{4}-\d\d-\d\d$/.test(v) ? v : null); draw("#o-date");
          },
          cleartest: function () { S.setSetting("eventDate", null); S.setSetting("forceEvent", null); draw(".lw-testers summary"); }
        }, { name: "options", focus: focusSel || "h1", scroll: !focusSel });
      UI.$(".lw-options").addEventListener("change", function (ev) {
        var t = ev.target, k = t.getAttribute("data-set");
        if (!k) return;
        if (k === "boat") S.setProfile({ boat: t.value });
        else if (k === "year") S.setProfile({ year: +t.value });
        else if (k === "tier") { S.setProfile({ tier: t.value, supp: false }); draw('input[name="o-tier"]:checked'); return; }
        else if (k === "supp") S.setProfile({ supp: t.checked });
        else if (k === "subject") {
          var list = UI.$$('input[data-set="subject"]:checked').map(function (x) { return x.value; });
          S.setFlag("ui.subjects", list); UI.setSubjects(list);
        }
        else if (k === "motion") S.setSetting("motion", t.checked ? "less" : "auto");
        else if (k === "text") S.setSetting("text", t.checked ? "large" : "normal");
        else if (k === "force") { var f = UI.$$('input[data-set="force"]:checked').map(function (x) { return x.value; }); S.setSetting("forceEvent", f.length ? f : null); }
        UI.refreshTop();
      });
    }
    draw();
  });
})();
