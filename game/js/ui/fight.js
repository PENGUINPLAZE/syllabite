/* Low Water: the fight screen  (LW.ui.fight)                               Owner: UI worker
 * ------------------------------------------------------------------------------------------------
 *   LW.ui.fight({ spec, title, place, backdrop, tutorial, chorusId, surfaced, sub, onDone(result, paid) })
 * Drives LW.battle exactly as its header lays out, hands every committed answer to
 * LW.state.recordAnswer, then LW.quests and LW.events, and ends with the summary card.
 * onDone gets null when the player left or there was nothing to ask.
 *
 * WHAT IS ON SCREEN (class names are stable; the animation worker hooks these)
 *   section.lw-fight[.lw-fight--stop|--tutorial|--strays|--chorus]
 *     header.lw-fight-top      place; .lw-fight-pages (Almanac page count, restamped on an unfold); Leave
 *     .lw-stage-box            the picture: .lw-fight-bd (backdrop; .lw-bd-water is moved up as Footing
 *                              drops), .lw-fight-you (.lw-fight-fig the hand, .lw-fight-crew the crew
 *                              member), .lw-fight-rotes (button.lw-rote[data-i] per Rote: .lw-rote-art,
 *                              .lw-hold) or .lw-fight-chorus, .lw-fight-sound (a sound word)
 *     ul.lw-says               each live Rote's sentence (li.is-aim for the one aimed at)
 *     .lw-footing              the strip of dry ground (.lw-meter--footing i.is-on / i.is-off)
 *     .lw-tam                  Tam's corner inset      .lw-ticker   the last few things that happened
 *     .lw-panel                .lw-moves (button.lw-move[data-id]) | .lw-q (the question) |
 *                              .lw-feedback (the explanation) | .lw-interlude (a Chorus phase change)
 *   States set on elements: .lw-rote.is-aim .is-low .is-hit .is-reciting .is-unfolded .is-steady,
 *   .lw-fight-fig.is-answer .is-hit .is-win, .lw-fight-crew.is-act, .lw-footing.is-drop .is-low.
 * LW.anim hook: after each engine event is drawn, LW.anim.fight(event, { root, rote, figure, crew,
 * footing, battle }) is called if it exists (for `phase` too, before the interlude panel). Each event waits LW.ui.pace * 520 ms before the next.
 */
(function () {
  "use strict";
  var LW = window.LW, UI = LW.ui, S = LW.state, B = LW.battle, D = LW.data;
  var WHAT = {
    ask: "One of four.", work: "A sum, an order or a pairing.", explain: "In your own words.",
    setstraight: "Say what is wrong with a Rote's sentence."
  };
  var PHASE = { round: "The round", refrain: "The refrain", last: "The last sheet" };

  function holdMeter(now, max, label) {
    var w = 14, h = "";
    for (var i = 0; i < max; i++) {
      var x = i * w + 2;
      h += i < now
        ? '<path class="lw-fold is-on" d="M' + x + " 16 L" + (x + 5) + " 3 L" + (x + 10) + ' 16 Z"/>'
        : '<path class="lw-fold is-off" d="M' + x + " 16 L" + (x + 10) + ' 16"/>';
    }
    return '<span class="lw-hold" role="progressbar" aria-label="' + UI.esc(label) + '" aria-valuemin="0" aria-valuenow="' + now + '" aria-valuemax="' + max + '">' +
      '<svg viewBox="0 0 ' + (max * w + 2) + ' 19" width="' + (max * w + 2) + '" height="19" aria-hidden="true">' + h + '</svg><span class="lw-hold-n">Hold ' + now + " of " + max + "</span></span>";
  }

  UI.fight = function (o) {
    var spec = o.spec, tutorial = !!o.tutorial;
    var b = B.create(spec, S.playerForBattle(), D.questions, B.rng(Date.now() % 2147483647));
    if (b.error) {
      UI.card({ kicker: o.title || "", title: "Nothing to ask here yet", body: "<p>There are no questions for this place in your tier. Nothing was lost by looking.</p>", button: "Back" },
        function () { o.onDone && o.onDone(null, null); });
      return;
    }
    var story = D.story, aim = 0, nq = null, ans = null, phase = "moves", busy = false, over = false;
    var earned = 0, extra = 0, extraNames = [], fired = {}, lowBarked = false, hadWrong = false;
    var snap = tutorial ? {} : LW.quests.snapshot(), crewId = S.worn("crew"), crew = crewId && S.owns(crewId) ? UI.crewData(crewId) : null;
    var chorusArt = o.chorusId || (b.kind === "chorus" ? spec.district : null), pendingR = null, masteryNotes = [];

    function $(sel) { return UI.$(sel); }
    function aliveTargets() { return b.rotes.filter(function (r) { return !r.unfolded; }).map(function (r) { return r.index; }); }

    /* ---------------- drawing ---------------- */
    function roteHtml(r) {
      if (r.chorus) {
        var ph = b.chorus ? b.chorus.phases[Math.min(b.chorus.at, b.chorus.phases.length - 1)] : null;
        return '<div class="lw-fight-chorus" data-i="0"><div class="lw-rote-art">' + LW.art.chorus({ id: chorusArt, phase: over && b.won ? "beaten" : Math.min(3, (b.chorus ? b.chorus.at : 0) + 1) }) + "</div>" +
          '<p class="lw-chorus-phase">' + (ph ? PHASE[ph.type] : "") + "</p>" + holdMeter(r.hold, r.max, "Hold, the Chorus") + "</div>";
      }
      var low = !r.unfolded && r.hold <= B.RULES.lowAt, st = r.unfolded ? "sheet" : low ? "low" : "perched";
      var art = r.unfolded ? LW.art.page({ variant: r.index, label: "A flat Almanac page" }) : LW.art.rote({ variant: r.index % 4, state: st, label: "Rote " + (r.index + 1) });
      return '<button type="button" class="lw-rote' + (r.index === aim && !r.unfolded ? " is-aim" : "") + (low ? " is-low" : "") + (r.unfolded ? " is-unfolded" : "") + '" data-act="aim" data-i="' + r.index + '"' +
        (r.unfolded ? ' disabled aria-label="Rote ' + (r.index + 1) + ', unfolded"' : ' aria-pressed="' + (r.index === aim) + '" aria-label="Aim at Rote ' + (r.index + 1) + ", Hold " + r.hold + " of " + r.max + '"') + ">" +
        '<span class="lw-rote-art">' + art + "</span>" +
        (r.unfolded ? '<span class="lw-rote-flat">Flat. Page ' + UI.esc(r.point || "") + "</span>" : holdMeter(r.hold, r.max, "Hold, Rote " + (r.index + 1))) +
 "</button>";
    }
    function drawRotes() {
      if (b.rotes[aim] && b.rotes[aim].unfolded) { var al = aliveTargets(); if (al.length) aim = al[0]; }
      $(".lw-fight-rotes").innerHTML = b.rotes.map(roteHtml).join("");
      var says = $(".lw-says");
      if (says) says.innerHTML = b.rotes.filter(function (r) { return r.sentence && !r.unfolded; }).map(function (r) {
        return '<li class="' + (r.index === aim ? "is-aim" : "") + '"><b>' + (b.rotes.length > 1 ? "Rote " + (r.index + 1) : "The Rote") + ' says</b><q>' + r.sentence + "</q></li>";
      }).join("");
    }
    function drawFooting(drop) {
      var el = $(".lw-footing");
      el.innerHTML = '<span class="lw-footing-label">' + UI.icon("footing", 20) + " Footing <b>" + b.footing + "</b> of " + b.footingMax + "</span>" +
        UI.meter("Footing", b.footing, b.footingMax, "lw-meter--footing");
      el.classList.toggle("is-low", b.footing <= 4);
      el.classList.toggle("is-drop", !!drop);
      var water = $(".lw-fight-bd .lw-bd-water");
      if (water) water.style.transform = "translateY(" + (-Math.round(44 * (1 - b.footing / b.footingMax))) + "px)";
    }
    function figure(pose) {
      var el = $(".lw-fight-fig");
      el.innerHTML = LW.art.figure({ worn: UI.worn(), pose: pose || "stand", label: "You, the ferry hand" });
      el.className = "lw-fight-fig" + (pose && pose !== "stand" ? " is-" + pose : "");
    }
    function tick(html, cls) {
      var t = $(".lw-ticker"); if (!t) return;
      var li = document.createElement("li"); li.innerHTML = html; if (cls) li.className = cls;
      t.appendChild(li);
      while (t.children.length > 3) t.removeChild(t.firstChild);
      spoken.push(li.textContent);
    }
    var spoken = [];
    function speak() { if (spoken.length) { UI.say(spoken.join(" ")); spoken = []; } }
    function sound(key) {
      var el = $(".lw-fight-sound"), w = UI.pick(story.barks[key], key);
      if (el && w) { el.textContent = w; el.className = "lw-fight-sound is-on"; UI.wait(900, function () { if (el) el.className = "lw-fight-sound"; }); }
    }
    function tam(html) {
      var el = $(".lw-tam"); if (!el) return;
      el.innerHTML = '<div class="lw-tam-face">' + UI.person("tam-marrow", {}) + '</div><div class="lw-tam-body"><span class="lw-nametag">Tam</span>' + html + "</div>";
      el.hidden = false;
    }
    function tamLines(lines) {
      return UI.lines(lines).map(function (l) { return l.who === "stage" ? '<p class="lw-stage">' + UI.t(l.text) + "</p>" : "<p>" + UI.t(l.text) + "</p>"; }).join("");
    }
    function fire(key, into) {            /* a tutorial key: once per fight */
      if (!tutorial || fired[key] || !story.tutorial[key]) return "";
      fired[key] = 1;
      var h = tamLines(story.tutorial[key]);
      if (!into) tam(h);
      return h;
    }
    function bark(key) { var w = UI.pick(story.barks[key], key); if (w) tam("<p>" + UI.t(w) + "</p>"); }
    function panel(html, focusSel) {
      var p = $(".lw-panel"); p.innerHTML = html;
      var f = focusSel ? p.querySelector(focusSel) : null;
      if (f) { if (!f.hasAttribute("tabindex") && !/^(BUTTON|INPUT|TEXTAREA|A)$/.test(f.tagName)) f.setAttribute("tabindex", "-1"); try { f.focus({ preventScroll: false }); } catch (e) { f.focus(); } }
    }

    /* ---------------- engine events ---------------- */
    function roteName(i) { return b.rotes[i] && b.rotes[i].chorus ? "The Chorus" : "Rote " + (i + 1); }
    function roteEl(i) { return $('.lw-fight-rotes [data-i="' + i + '"]'); }
    function flag(el, cls) { if (el) { el.classList.add(cls); UI.wait(700, function () { el.classList.remove(cls); }); } }
    function handle(ev, next) {
      var wait = 520, r, el;
      switch (ev.type) {
        case "move": figure("answer"); wait = 0; break;
        case "question": case "explain": wait = 0; break;
        case "right": if (!ev.pending) tick("<b>Right.</b>", "is-right"); wait = 200; break;
        case "partly": if (!ev.pending) { tick("<b>Partly right.</b> " + ev.score + " of " + ev.max + ".", "is-partly"); } wait = 200; break;
        case "wrong": if (!ev.pending) { tick("<b>Wrong.</b> The explanation is on screen.", "is-wrong"); } hadWrong = true; wait = 200; break;
        case "overruled": tick("Your ticks stand: " + ev.score + " of " + ev.max + "."); break;
        case "effect": case "bonus": case "shield":
          tick(UI.t(ev.text || ""), "is-crew");
          el = $(".lw-fight-crew"); flag(el, "is-act");
          if (crew && story.barks["crew." + crew.id]) bark("crew." + crew.id);
          break;
        case "hit":
          r = b.rotes[ev.target]; drawRotes(); flag(roteEl(ev.target), "is-hit"); sound("rote.hit-sound");
          tick(roteName(ev.target) + " loses " + ev.amount + " Hold. " + ev.hold + " of " + r.max + " left.");
          fire("right");
          if (ev.hold > 0 && ev.hold <= B.RULES.lowAt && b.kind !== "chorus") fire("low");
          break;
        case "miss": tick("The move misses."); figure("hit"); wait = 300; break;
        case "steady":
          drawRotes(); flag(roteEl(ev.target), "is-steady");
          tick(roteName(ev.target) + " steadies. " + ev.amount + " Hold back."); fire("set-straight-wrong"); break;
        case "unfold":
          drawRotes(); flag(roteEl(ev.target), "is-unfolding"); sound("rote.unfold-sound");
          tick(roteName(ev.target) + " unfolds" + (ev.point ? " into page " + UI.esc(ev.point) : "") + ".", "is-right");
          if (!tutorial) bark("tam.unfold");
          break;
        case "requeue": tick("That question comes back after " + UI.plural(ev.gap, "other") + "."); wait = 250; break;
        case "recite":
          r = b.rotes[ev.target]; el = roteEl(ev.target); flag(el, "is-reciting"); sound("rote.sound");
          tick(UI.t(UI.pick(story.barks[r && r.chorus ? "rote.chorus-frame" : "rote.frame"], "frame") || "It recites.") +
            (r && r.sentence ? ' <q class="lw-hand">' + r.sentence + "</q>" : ""), "is-recite");
          fire("recite");
          break;
        case "footing":
          drawFooting(ev.amount < 0);
          if (ev.amount < 0) { figure("hit"); tick("Footing " + b.footing + " of " + b.footingMax + ". The water is " + (-ev.amount) + " nearer."); }
          else tick("Footing back to " + b.footing + " of " + b.footingMax + ".");
          if (b.footing <= 4 && b.footing > 0 && !lowBarked) { lowBarked = true; if (tutorial) fire("footing-low"); else bark("tam.low"); }
          break;
        case "phase":
          drawRotes();
          animHook(ev);
          interlude(ev, next); return;
        case "reshuffle": tick("Every question here has been asked once. Earlier ones may come back."); break;
        case "won": figure("win"); wait = 300; break;
        case "lost": wait = 300; break;
        default: wait = 0;
      }
      animHook(ev);
      UI.wait(wait, next);
    }
    function animHook(ev) {
      if (ev.type === "unfold") drawPages(true);
      if (LW.anim && LW.anim.fight) {
        try { LW.anim.fight(ev, { root: $(".lw-fight"), rote: ev.target != null ? roteEl(ev.target) : null, figure: $(".lw-fight-fig"), crew: $(".lw-fight-crew"), footing: $(".lw-footing"), battle: b }); } catch (e) {}
      }
    }
    /* the Almanac count in the header: pages held, plus the ones unfolded in this fight (they are kept, win or lose) */
    function drawPages(stamp) {
      var el = $(".lw-fight-pages"); if (!el) return;
      var got = {}, n = S.pages().length;
      b.rotes.forEach(function (r) { if (r.unfolded && r.point && !S.hasPage(r.point) && !got[r.point]) { got[r.point] = 1; n++; } });
      el.innerHTML = LW.art.icon("page", { size: 20, label: "" }) + ' <b>' + n + '</b><span class="lw-sr"> ' + (n === 1 ? "page" : "pages") + " in the Almanac</span>";
      el.setAttribute("title", UI.plural(n, "page") + " in the Almanac");
      if (stamp && LW.anim && LW.anim.stamp) { try { LW.anim.stamp(el.querySelector("b"), 600); } catch (e) {} }
    }
    function play(events, done) {
      var i = 0; busy = true;
      (function step() {
        if (i >= (events || []).length) { busy = false; speak(); done && done(); return; }
        handle(events[i++], step);
      })();
    }
    function interlude(ev, next) {
      var cs = story.chorus[chorusArt], ph = b.chorus.phases[b.chorus.at], lines = [];
      if (cs) cs.phases.forEach(function (p) { if (p.at === (ev.phase || (ph && ph.type))) lines = p.lines; });
      phase = "interlude";
      panel('<div class="lw-interlude"><h2 class="lw-panel-h" tabindex="-1">' + (ph ? PHASE[ph.type] : "The next part") + "</h2>" +
        UI.lines(lines).map(function (l) { return l.aside ? '<p class="lw-said"><b class="lw-who">Tam</b> ' + UI.t(l.text) + "</p>" : UI.lineHtml(l); }).join("") +
        '<p class="lw-small">' + (ph && ph.type === "refrain" ? "Set straight only now. Each right answer takes 1 Hold." : "One sheet, one part at a time. Half marks or more passes a part.") + " You get 3 Footing back.</p>" +
        '<button class="lw-btn lw-btn--go" data-act="interlude">Carry on</button></div>', ".lw-panel-h");
      interludeNext = next;
    }
    var interludeNext = null;

    /* ---------------- the turn ---------------- */
    function showMoves() {
      if (B.isOver(b)) { finish(); return; }
      phase = "moves"; nq = null; ans = null; figure("stand");
      var moves = B.moves(b), alive = aliveTargets();
      var open = moves.filter(function (m) { return m.available; });
      var h = moves.map(function (m, i) {
        var dmg = m.id === "setstraight" ? "Unfolds a Rote at Hold " + B.RULES.lowAt + " or less." : "Takes " + m.damage + " Hold" + (m.all && b.rotes.length > 1 ? " from every Rote." : ".");
        return '<button type="button" class="lw-move lw-move--' + m.id + '" data-act="move" data-id="' + m.id + '"' + (m.available ? "" : ' aria-disabled="true" aria-describedby="lw-why-' + m.id + '"') + ">" +
          '<span class="lw-move-key" aria-hidden="true">' + (i + 1) + '</span><span class="lw-move-icon">' + UI.icon(m.id === "setstraight" ? "set-straight" : m.id, 30) + "</span>" +
          '<span class="lw-move-name">' + UI.esc(m.name) + (m.comeback ? ' <em class="lw-again">back again</em>' : "") + "</span>" +
          '<span class="lw-move-what">' + WHAT[m.id] + " " + dmg + "</span>" +
          (m.available ? "" : '<span class="lw-move-why" id="lw-why-' + m.id + '">' + UI.esc(m.reasonText) + "</span>") + "</button>";
      }).join("");
      var aimLine = alive.length > 1 ? '<p class="lw-aimline">Aimed at Rote ' + (aim + 1) + ". Pick a Rote in the picture to change that.</p>" : "";
      panel('<h2 class="lw-panel-h" tabindex="-1">Your move</h2>' + aimLine + '<div class="lw-moves">' + h + "</div>" +
        (open.length === 0 ? '<p class="lw-note">No move is open. <button class="lw-btn" data-act="leave2">Wade back</button></p>' : ""), ".lw-panel-h");
      if (tutorial && !fired["first-move"]) { var a = fire("start", true), c = fire("first-move", true); tam(a + c); }
      drawRotes();
    }
    function choose(id) {
      if (busy || phase !== "moves") return;
      var m = B.moves(b).filter(function (x) { return x.id === id; })[0];
      if (!m || !m.available) { if (m) UI.say(m.reasonText); return; }
      var target = m.targets.indexOf(aim) >= 0 ? aim : m.targets[0];
      var r = B.chooseMove(b, id, target);
      if (!r.ok) { UI.say("That move is not open."); return; }
      if (b.rotes[target] && !b.rotes[target].unfolded) aim = target;
      fire(id === "ask" ? "move-ask" : id === "work" ? "move-work" : id === "explain" ? "move-explain" : "set-straight");
      play(r.events, showQuestion);
    }
    function showQuestion() {
      nq = B.nextQuestion(b);
      if (!nq) { showMoves(); return; }
      phase = "question";
      var q = nq.question, v = nq.view || {}, meta = [];
      var mv = B.MOVES.filter(function (m) { return m.id === nq.move; })[0];
      meta.push(mv ? mv.name : "");
      if (b.rotes.length > 1 && nq.target != null) meta.push("at Rote " + (nq.target + 1));
      if (nq.comeback) meta.push('<em class="lw-again">back again</em>');
      if (nq.part) meta.push("part " + UI.esc(q.part || "") + (q.partCount ? " of " + q.partCount : ""));
      if (q.tier === "supplement") meta.push("Extended");
      if (v.showSource) meta.push("from stop " + UI.esc(q.stop) + ", point " + UI.esc((q.points || []).join(", ")));
      var slip = q.kind === "setstraight" ? '<blockquote class="lw-slip lw-slip--wrong"><span class="lw-recite-who">The Rote says</span>' + q.wrong + "</blockquote>" : "";
      panel('<div class="lw-q" data-kind="' + q.kind + '"><p class="lw-q-meta">' + meta.join(" · ") + "</p>" +
        (q.context ? '<div class="lw-q-context">' + q.context + "</div>" : "") + slip +
        '<div class="lw-q-stem" role="heading" aria-level="2" tabindex="-1">' + q.stem + "</div>" +
        '<div class="lw-answer" id="lw-answer"></div>' +
        (v.effectText && (v.showSource || v.showPage) ? '<p class="lw-small lw-crewline">' + UI.t(v.effectText) + "</p>" : "") +
        '<div class="lw-q-ctl"><button type="button" class="lw-btn lw-btn--go" data-act="confirm">Confirm</button></div>' + reportHtml(q) + "</div>", ".lw-q-stem");
      ans = UI.answer($("#lw-answer"), nq);
      if (nq.comeback) fire("back-again");
      UI.say("Question. " + $(".lw-q-stem").textContent);
    }
    function reportHtml(q) {
      var line = "Low Water question " + q.id + " (stop " + q.stop + "): ";
      return '<details class="lw-report" data-id="' + UI.esc(q.id) + '"><summary>Report this question</summary><div class="lw-report-body"><p>Nothing is sent from here. Copy this line and give it to whoever runs the site, with what is wrong.</p>' +
        '<div class="lw-copyrow"><input type="text" readonly value="' + UI.esc(line) + '" aria-label="Report line"><button type="button" class="lw-btn" data-act="report">Copy</button></div>' +
        '<p class="lw-small">Question id: ' + UI.esc(q.id) + ". Noted on this device.</p></div></details>";
    }
    function confirm() {
      if (busy || phase !== "question" || !ans) return;
      var resp = ans.response(), q = nq.question;
      if (resp == null) { ans.note(q.kind === "match" ? "Give every item a partner first." : "Pick one first."); return; }
      var r = B.submitAnswer(b, resp);
      if (!r.ok) {
        ans.note(r.error === "unparsed" ? "Type a number, like 2.5 or 6.0 x 10^23." : r.error === "blank" ? (q.kind === "numeric" ? "Type a number, like 2.5 or 6.0 x 10^23." : q.kind === "short" ? "Write something first. A blank is not an attempt." : "Pick one first.") : "Not yet.");
        return;
      }
      ans.lock();
      if (r.pending) { pending(r); return; }
      commit(r, false);
    }
    function record(r) {
      var q = r.question || nq.question, out;
      if (!tutorial) LW.quests.remember(q.id);
      out = S.recordAnswer(r) || {};
      if (out.ok === false) return out;
      earned += out.crumbs || 0;
      if (!tutorial) {
        var p = LW.events.payAnswer(q, r.outcome, out, { surfaced: !!o.surfaced });
        if (p) { extra += p.extra; if (extraNames.indexOf(p.name) < 0) extraNames.push(p.name); }
        LW.quests.onAnswer(q, r.outcome, out, nq ? nq.move : null);
        if (r.outcome === "right" && crew) S.count("crew.bond." + crew.id);
      }
      (out.mastery || []).forEach(function (m) { if (m.to !== m.from) masteryNotes.push(m); });
      var crumbLine = (out.crumbs ? "+" + out.crumbs + " " + (out.crumbs === 1 ? "crumb" : "crumbs") : "") + (p ? ", +" + p.extra + " " + UI.esc(p.name) : "");
      if (crumbLine) tick(crumbLine, "is-crumbs");
      else if (r.outcome === "right" && S.capLeft() <= 0) tick("Pockets full till tomorrow.", "is-crumbs");
      UI.refreshTop();
      return out;
    }
    function commit(r, explained) {
      var q = nq.question, out = record(r);
      if (r.outcome === "right") {
        if (q.kind === "setstraight") tick('Set straight: <q class="lw-hand">' + q.right + "</q>", "is-right");
        if (q.kind === "spot") tick('The wrong line, fixed: <q class="lw-hand">' + q.fix + "</q>", "is-right");
        play(r.events, afterAnswer);
        return;
      }
      if (explained) { play(r.events, afterAnswer); return; }
      /* the explanation first; the miss is drawn behind it */
      feedback(r, out);
      play(r.events, null);
    }
    function feedbackBody(r) {
      var q = nq.question, v = nq.view || {}, h = "";
      if (q.kind === "short") h += '<p class="lw-key-line"><b>Marked ' + r.result.score + " of " + r.result.max + ".</b></p>" + UI.schemeHtml(q, r.result.detail.points, false) +
        ((r.result.detail.rejects || []).length ? '<p class="lw-key-line">The mark scheme rejects: ' + r.result.detail.rejects.map(UI.esc).join("; ") + ".</p>" : "");
      if (q.kind === "order" || q.kind === "match") h += '<p class="lw-key-line"><b>' + r.result.score + " of " + r.result.max + " in the right place.</b></p>";
      h += '<div class="lw-why">' + q.why + "</div>" + UI.answerKey(q, r.result);
      if (v.showPage) {
        var pg = D.lessons.pages[(q.points || [])[0]];
        if (pg && S.hasPage(pg.point)) h += '<details class="lw-pagepeek"><summary>The Almanac page, ' + UI.esc(pg.point) + '</summary><div class="lw-notes-html">' + pg.html + "</div></details>";
      }
      return h;
    }
    function feedback(r) {
      phase = "feedback";
      var word = r.outcome === "partly" ? "Partly right" : "Wrong", under = "";
      if (tutorial) under = fire("wrong", true);
      else { var w = UI.pick(story.barks["tam.wrong"], "tam.wrong"); under = w ? "<p>" + UI.t(w) + "</p>" : ""; }
      panel('<div class="lw-feedback lw-feedback--' + r.outcome + '"><h2 class="lw-panel-h" tabindex="-1"><span class="lw-mark">' + UI.icon(r.outcome === "partly" ? "tick" : "cross", 26) + "</span> " + word + "</h2>" +
        feedbackBody(r) + (under ? '<div class="lw-under"><span class="lw-nametag">Tam</span>' + under + "</div>" : "") +
        '<p class="lw-small">This one comes back later in the fight.</p>' +
        '<div class="lw-q-ctl"><button type="button" class="lw-btn lw-btn--go" data-act="continue" disabled>Continue</button></div>' + reportHtml(nq.question) + "</div>", ".lw-panel-h");
      holdContinue();
    }
    function holdContinue() {
      var btn = $('[data-act="continue"]');
      if (!btn) return;
      if (UI.hold <= 0) { btn.disabled = false; return; }
      window.setTimeout(function () { var b2 = $('[data-act="continue"]'); if (b2) b2.disabled = false; }, UI.hold);
    }
    function pending(r) {
      phase = "pending"; pendingR = r;
      var word = r.outcome === "partly" ? "Partly right" : "Not enough for the marks";
      var under = "";
      if (tutorial) under = fire("wrong", true) + (r.canOverrule ? fire("overrule", true) : "");
      else { var w = UI.pick(story.barks["tam.wrong"], "tam.wrong"); under = w ? "<p>" + UI.t(w) + "</p>" : ""; }
      spoken.push(word + ". The mark scheme and the explanation are on screen."); speak();
      panel('<div class="lw-feedback lw-feedback--' + r.outcome + '"><h2 class="lw-panel-h" tabindex="-1"><span class="lw-mark">' + UI.icon(r.outcome === "partly" ? "tick" : "cross", 26) + "</span> " + word + "</h2>" +
        '<div class="lw-yours"><span class="lw-nametag">You wrote</span><p>' + UI.esc($("#lw-short-in") ? $("#lw-short-in").value : "") + "</p></div>" +
        feedbackBody(r) + (under ? '<div class="lw-under"><span class="lw-nametag">Tam</span>' + under + "</div>" : "") +
        '<div class="lw-q-ctl"><button type="button" class="lw-btn lw-btn--go" data-act="stand" disabled>Continue</button>' +
        (r.canOverrule ? '<button type="button" class="lw-btn" data-act="overrule">I think I was right</button>' : "") + "</div>" + reportHtml(nq.question) + "</div>", ".lw-panel-h");
      var btn = $('[data-act="stand"]');
      if (UI.hold <= 0) btn.disabled = false; else window.setTimeout(function () { var b2 = $('[data-act="stand"]'); if (b2) b2.disabled = false; }, UI.hold);
    }
    function overrule() {
      if (phase !== "pending" || !pendingR) return;
      var q = nq.question, r = pendingR;
      phase = "ticks";
      panel('<div class="lw-feedback lw-overrule"><h2 class="lw-panel-h" tabindex="-1">The mark scheme</h2>' +
        '<div class="lw-yours"><span class="lw-nametag">You wrote</span><p>' + UI.esc(lastShort) + "</p></div>" +
        UI.schemeHtml(q, r.result.detail.points, true) +
        '<p class="lw-hand lw-honest">Tick what you wrote, not what you meant. Nobody checks this but you.</p>' +
        '<div class="lw-q-ctl"><button type="button" class="lw-btn lw-btn--go" data-act="count">Count these</button><button type="button" class="lw-btn" data-act="stand">Leave the mark as it is</button></div></div>', ".lw-panel-h");
    }
    var lastShort = "";
    function settle(overruled) {
      if (!pendingR || busy) return;
      var r0 = pendingR, opts = { overruled: false };
      if (overruled) {
        opts = { overruled: true, ticked: UI.$$(".lw-scheme input:checked").map(function (i) { return +i.value; }) };
      }
      var r = B.confirm(b, r0.resultId, opts);
      pendingR = null;
      if (!r.ok) { showMoves(); return; }
      phase = "after";
      panel('<p class="lw-panel-wait">' + (r.outcome === "right" ? "Counted." : "Marked.") + "</p>");
      commit(r, true);
    }
    function afterAnswer() {
      if (B.isOver(b)) { finish(); return; }
      var et = B.enemyTurn(b);
      play(et.ok ? et.events : [], function () { if (B.isOver(b)) finish(); else showMoves(); });
    }

    /* ---------------- the end ---------------- */
    function finish() {
      if (over) return; over = true; phase = "over";
      var result = B.result(b), paid = S.finishBattle(result) || {}, evItems = [], movedQ = [];
      if (!tutorial) { LW.quests.onBattle(result); evItems = LW.events.onBattle(result); movedQ = LW.quests.moved(snap); }
      if (!result.won && !tutorial) S.setFlag("ui.lost", result.stop || result.district || "rail");
      UI.refreshTop();
      var total = earned + extra + (paid.crumbs || 0);
      var kicker = o.title || "", L = D.lessons, rows = "";
      function row(a, c) { rows += "<tr><th>" + a + "</th><td>" + c + "</td></tr>"; }
      row("Right", result.right); if (result.partly) row("Partly right", result.partly); if (result.wrong) row("Wrong", result.wrong);
      row("Footing left", result.footing + " of " + result.footingMax);
      row("Crumbs", "+" + total + (extra ? " (" + extra + " of them " + UI.esc(extraNames.join(", ")) + ")" : "") + (S.capLeft() <= 0 ? ". Pockets full till tomorrow." : ""));
      var pagesHtml = "";
      (paid.newPages || []).forEach(function (pt) {
        var pg = L.pages[pt];
        pagesHtml += '<li><span class="lw-pagechip">' + LW.art.icon("page", { size: 22, label: "" }) + " " + UI.esc(pt) + "</span> " + (pg ? UI.esc(pg.heading || pg.text) : "") + "</li>";
      });
      var mast = "";
      var lastBy = {}; masteryNotes.forEach(function (m) { lastBy[m.point] = m; });
      Object.keys(lastBy).forEach(function (pt) { mast += "<li>" + UI.esc(pt) + ": " + UI.masteryWord(lastBy[pt].to) + "</li>"; });
      var qlines = movedQ.map(function (m) { var p = UI.personData(m.quest.giver); return "<li><b>" + (p ? UI.t(p.short) + ": " : "") + UI.t(m.quest.name) + ".</b> " + UI.t(m.line || "Step done.") + "</li>"; }).join("");
      var body, acts = {}, title;
      if (result.won) {
        title = tutorial ? "The bird is flat" : b.kind === "chorus" ? "The Chorus is down" : b.kind === "strays" ? "The rail is clear" : "Both Rotes are flat";
        var tamBit = tutorial ? tamLines(story.tutorial.won) : "<p>" + UI.t(UI.pick(story.barks["tam.win"], "tam.win") || "") + "</p>";
        body = '<div class="lw-under"><span class="lw-nametag">Tam</span>' + tamBit + "</div>" +
          '<table class="lw-ledger">' + rows + "</table>" +
          (pagesHtml ? '<h2 class="lw-rule-head">Pages for the Almanac</h2><ul class="lw-plainlist">' + pagesHtml + "</ul>" : "") +
          (paid.firstClear && !tutorial ? '<p class="lw-rule-line">First time through here. ' + UI.plural(S.RULES.crumbsFirstClear, "crumb") + " of the total is for that.</p>" : "") +
          (mast ? '<h2 class="lw-rule-head">How dry</h2><ul class="lw-plainlist lw-cols">' + mast + "</ul>" : "") +
          (qlines ? '<h2 class="lw-rule-head">Jobs</h2><ul class="lw-plainlist">' + qlines + "</ul>" : "") +
          (result.missed && result.missed.length ? '<p class="lw-small">' + UI.plural(result.missed.length, "question") + " you missed will be on the jetty rail as strays, from tomorrow.</p>" : "") +
          '<div class="lw-scene-ctl"><button class="lw-btn lw-btn--go" data-act="done">Carry on</button></div>';
        acts.done = function () {
          var cards = tutorial ? [] : UI.owed(evItems.map(function (it) {
            return { kicker: "A parcel at the Hatch", title: it.name, art: LW.art.cosmeticIcon(it.id, { rarity: UI.knots(it) }), body: "<p>" + UI.t(it.desc) + "</p>" };
          }));
          UI.cards(cards, function () { o.onDone && o.onDone(result, paid); });
        };
      } else {
        title = "Footing 0";
        var les = L.stops[result.stop || spec.stop];
        var tb = tutorial ? tamLines(story.tutorial.lost) : "<p>" + UI.t(UI.pick(story.barks["tam.loss"], "tam.loss") || "") + "</p>";
        body = "<p>You wade back with everything you had. Pages and crumbs from this fight are kept. Nothing is taken away.</p>" +
          '<div class="lw-under"><span class="lw-nametag">Tam</span>' + tb + "</div>" +
          '<table class="lw-ledger">' + rows + "</table>" +
          (pagesHtml ? '<h2 class="lw-rule-head">Pages kept</h2><ul class="lw-plainlist">' + pagesHtml + "</ul>" : "") +
          (les && b.kind !== "strays" ? '<h2 class="lw-rule-head">' + UI.esc(les.title) + ', in one minute</h2><div class="lw-notes-html">' + les.oneMinute + "</div>" +
            '<h2 class="lw-rule-head">Common mistakes</h2><ul class="lw-mistakes">' + les.mistakes.map(function (m) { return "<li>" + m + "</li>"; }).join("") + "</ul>" : "") +
          (result.missed && result.missed.length ? '<p class="lw-small">The ' + UI.plural(result.missed.length, "question") + " you missed will be on the rail as strays, from tomorrow.</p>" : "") +
          '<div class="lw-scene-ctl">' + (les && !tutorial && b.kind === "stop" ? '<a class="lw-btn lw-btn--go" href="#notes-' + String(result.stop).replace(".", "-") + '">Read the notes</a>' : "") +
          '<button class="lw-btn' + (tutorial ? " lw-btn--go" : "") + '" data-act="again">Go again</button>' +
          (tutorial ? "" : '<button class="lw-btn lw-btn--quiet" data-act="done">Back to the map</button>') + "</div>";
        acts.again = function () { if (tutorial) { o.onDone && o.onDone(result, paid); } else UI.fight(o); };
        acts.done = function () { if (o.onLost) o.onLost(result); else UI.go("island"); };
      }
      UI.mount('<section class="lw-card lw-summary lw-summary--' + (result.won ? "won" : "lost") + '">' + (kicker ? '<p class="lw-kicker">' + UI.t(kicker) + "</p>" : "") +
        "<h1>" + title + "</h1>" + body + "</section>", acts, { flow: true, name: "summary" });
      UI.say(title + ". " + (result.won ? "Crumbs, " + total + "." : "Nothing is lost."));
    }

    /* ---------------- mount ---------------- */
    var leaveArmed = false;
    UI.mount('<section class="lw-fight lw-fight--' + b.kind + '">' +
      '<header class="lw-fight-top"><div>' + (o.title ? '<p class="lw-kicker">' + UI.t(o.title) + "</p>" : "") + "<h1>" + UI.t(o.place || "A fight") + "</h1></div>" +
      '<div class="lw-fight-topright"><span class="lw-fight-pages"></span>' +
      (tutorial ? "" : '<button type="button" class="lw-btn lw-btn--quiet lw-leave" data-act="leave">Leave</button>') + "</div></header>" +
      '<div class="lw-stage-box"><div class="lw-fight-bd" aria-hidden="true">' + LW.art.backdrop(o.backdrop || "jetty", { fog: !tutorial, label: "" }) + "</div>" +
      '<div class="lw-fight-you"><div class="lw-fight-fig"></div><div class="lw-fight-crew" title="' + UI.esc(crew ? crew.name : "No crew") + '">' +
      LW.art.crew(crew ? crew.id : "none", { pose: "idle", label: crew ? crew.name + ", your crew" : "A coil of rope. No crew this fight." }) + "</div></div>" +
      '<div class="lw-fight-rotes"></div><div class="lw-fight-sound" aria-hidden="true"></div></div>' +
      '<div class="lw-footing"></div>' +
      '<ul class="lw-says" aria-label="What the Rotes recite"></ul>' +
      '<div class="lw-fight-under"><aside class="lw-tam" hidden></aside><ul class="lw-ticker" aria-hidden="true"></ul></div>' +
      '<div class="lw-panel"></div></section>',
      {
        aim: function (el) {
          var i = +el.getAttribute("data-i");
          if (b.rotes[i] && !b.rotes[i].unfolded && phase === "moves") { aim = i; drawRotes(); var p = $(".lw-aimline"); if (p) p.textContent = "Aimed at Rote " + (aim + 1) + ". Pick a Rote in the picture to change that."; UI.say("Aimed at Rote " + (aim + 1) + "."); }
        },
        move: function (el) { choose(el.getAttribute("data-id")); },
        confirm: function () { var ta = $("#lw-short-in"); if (ta) lastShort = ta.value; confirm(); },
        "continue": function () { if (phase === "feedback" && !busy) afterAnswer(); },
        stand: function () { settle(false); },
        overrule: overrule,
        count: function () { settle(true); },
        interlude: function () { var n = interludeNext; interludeNext = null; phase = "after"; panel('<p class="lw-panel-wait">On.</p>'); if (n) n(); },
        report: function (el) {
          var d = el.closest(".lw-report"), id = d.getAttribute("data-id"), list = S.getFlag("ui.reports", []) || [];
          if (!list.some(function (x) { return x.id === id; })) { list.push({ id: id, on: S.today() }); S.setFlag("ui.reports", list.slice(-40)); }
          UI.copy(d.querySelector("input").value, el);
        },
        leave: function (el) {
          if (!leaveArmed) { leaveArmed = true; el.textContent = "Sure? Answers so far are kept"; el.classList.add("is-armed"); window.setTimeout(function () { leaveArmed = false; if (el) { el.textContent = "Leave"; el.classList.remove("is-armed"); } }, 5000); return; }
          over = true; o.onDone && o.onDone(null, null);
        },
        leave2: function () { over = true; o.onDone && o.onDone(null, null); }
      },
      { flow: true, name: "fight", cls: "lw-main--fight", keys: function (ev) {
          if (over || ev.ctrlKey || ev.metaKey || ev.altKey) return;
          var tag = ev.target.tagName, typing = tag === "TEXTAREA" || (tag === "INPUT" && ev.target.type === "text");
          if (phase === "moves" && !typing && ev.key >= "1" && ev.key <= "4") { var m = B.moves(b)[+ev.key - 1]; if (m) { ev.preventDefault(); choose(m.id); } return; }
          if (phase === "question") {
            if (!typing && ans && ans.key(ev)) { ev.preventDefault(); return; }
            if (ev.key === "Enter" && !ev.shiftKey && tag !== "BUTTON" && tag !== "SUMMARY" && tag !== "A") { ev.preventDefault(); var ta = $("#lw-short-in"); if (ta) lastShort = ta.value; confirm(); }
          }
        } });
    drawRotes(); drawFooting(false); figure("stand"); drawPages(false);
    if (b.opening && b.opening.length) play(b.opening, showMoves); else showMoves();
  };
})();
