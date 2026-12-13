/* Low Water: the scene player  (LW.ui.scene, LW.ui.card)                  Owner: UI worker
 * ------------------------------------------------------------------------------------------------
 *   LW.ui.scene(lines, opts, done)
 *     lines   story.js lines (filtered here by tier / after / before)
 *     opts    { title, backdrop (LW.art.backdrop key), fog (bool), sub (stop the scene stands at, for
 *               the fog rule), clear: { characterId: true } to force a face clear, skip: false to hide
 *               the Skip button }
 *     done(skipped)   called once, after the last line or on Skip
 *   LW.ui.card(o, done)   one full card: { kicker, title, body (HTML), art (HTML), button, cls }
 *   LW.ui.cards([o, ...], done)   several, one after another
 * One line is on screen at a time. Click, Enter or Space moves on; choices are buttons.
 */
(function () {
  "use strict";
  var LW = window.LW, UI = LW.ui, S = LW.state, D = LW.data;

  function lineHtml(l, opts) {
    var who = l.who, text = UI.t(l.text);
    if (who === "card") return '<div class="lw-endcard"><p>' + text + "</p></div>";
    if (who === "stage") return '<p class="lw-scene-stage">' + text + "</p>";
    if (who === "rote") {
      return '<div class="lw-speech lw-speech--rote"><div class="lw-portrait lw-portrait--rote">' + LW.art.rote({ variant: 0, state: "reciting", label: "" }) + "</div>" +
        '<div class="lw-speech-body"><span class="lw-nametag lw-nametag--recite">A Rote recites</span><blockquote class="lw-slip">' + text + "</blockquote></div></div>";
    }
    var p = UI.personData(who), name = p ? UI.t(p.short) : "";
    if (l.written) return '<div class="lw-letter"><span class="lw-nametag">Written, not said</span><p>' + text + "</p></div>";
    if (l.aside) {
      return '<aside class="lw-aside"><div class="lw-aside-face">' + UI.person(who, {}) + '</div><div><span class="lw-nametag">' + name +
        ", from the " + (S.chorusBeaten("saltworks-d1") ? "duckboards" : "boat") + '</span><p>' + text + "</p></div></aside>";
    }
    var fog = opts.clear && opts.clear[who] ? false : UI.fogged(who, opts.sub);
    if (l.recite) fog = who === "tam-marrow" ? false : fog;
    var body = l.recite
      ? '<span class="lw-nametag lw-nametag--recite">' + name + ' recites</span><blockquote class="lw-slip">' + text + "</blockquote>"
      : '<span class="lw-nametag">' + name + '</span><p class="lw-speech-text">' + text + "</p>";
    return '<div class="lw-speech' + (l.recite ? " lw-speech--recite" : "") + '"><div class="lw-portrait">' + UI.person(who, { fogged: fog }) +
      '</div><div class="lw-speech-body">' + body + "</div></div>";
  }

  UI.scene = function (lines, opts, done) {
    opts = opts || {};
    var queue = UI.lines(lines).slice(), i = 0, finished = false;
    if (!queue.length) { done && done(false); return; }
    var bd = opts.backdrop ? '<div class="lw-scene-bd" aria-hidden="true">' + LW.art.backdrop(opts.backdrop, { fog: !!opts.fog, label: "" }) + "</div>" : "";
    function end(skipped) { if (finished) return; finished = true; done && done(!!skipped); }
    function draw() {
      var l = queue[i], last = i === queue.length - 1 && !l.choices;
      var ctl = "";
      if (l.choices) {
        ctl = l.choices.map(function (c, k) { return '<button class="lw-btn lw-btn--go" data-act="choice" data-k="' + k + '">' + UI.t(c.label) + "</button>"; }).join("");
      } else {
        ctl = '<button class="lw-btn lw-btn--go" data-act="next">' + (last ? UI.esc(opts.last || "Carry on") : "Next") + "</button>";
      }
      if (opts.skip !== false && !last) ctl += '<button class="lw-btn lw-btn--quiet" data-act="skip">Skip</button>';
      UI.mount('<section class="lw-scene' + (l.who === "card" ? " lw-scene--card" : "") + '">' + bd +
        (opts.title ? '<p class="lw-kicker">' + UI.t(opts.title) + "</p>" : "") +
        '<div class="lw-scene-line" tabindex="-1" data-who="' + UI.esc(l.who) + '">' + lineHtml(l, opts) + "</div>" +
        '<div class="lw-scene-ctl">' + ctl + '<span class="lw-scene-count">' + (i + 1) + " of " + queue.length + "</span></div></section>",
        {
          next: next,
          skip: function () { end(true); },
          choice: function (el) {
            var c = l.choices[+el.getAttribute("data-k")], rest = UI.lines(c.next || []);
            queue = queue.slice(0, i + 1).concat(rest, queue.slice(i + 1));
            next();
          }
        },
        { flow: true, focus: ".lw-scene-line", name: "scene", keys: function (ev) {
            if ((ev.key === "Enter" || ev.key === " ") && !/^(BUTTON|A|INPUT|TEXTAREA|SELECT)$/.test(ev.target.tagName) && !l.choices) { ev.preventDefault(); next(); }
          } });
      UI.say((UI.personData(l.who) ? UI.boatless(UI.personData(l.who).short) + (l.recite ? " recites: " : ": ") : "") + UI.fill(l.text));
      if (LW.anim && LW.anim.line) { try { LW.anim.line(UI.$(".lw-scene-line"), l); } catch (e) {} }
    }
    function next() {
      if (i >= queue.length - 1) { end(false); return; }
      i++; draw();
    }
    draw();
  };
  UI.boatless = function (s) { return String(s).replace(/\{boat\}/g, UI.boat()); };

  UI.card = function (o, done) {
    UI.mount('<section class="lw-card ' + (o.cls || "") + '">' +
      (o.kicker ? '<p class="lw-kicker">' + UI.t(o.kicker) + "</p>" : "") +
      "<h1>" + UI.t(o.title) + "</h1>" +
      (o.art ? '<div class="lw-card-art">' + o.art + "</div>" : "") +
      '<div class="lw-card-body">' + (o.body || "") + "</div>" +
      '<div class="lw-scene-ctl"><button class="lw-btn lw-btn--go" data-act="ok">' + UI.esc(o.button || "Carry on") + "</button></div></section>",
      { ok: function () { done && done(); } }, { flow: true, name: "card" });
  };
  UI.cards = function (list, done) {
    var i = 0;
    (function step() { if (i >= list.length) { done && done(); return; } UI.card(list[i++], step); })();
  };

  /* Cards owed to the player wherever they are: new crew, deed items, finished quests, milestones. */
  UI.owed = function (extra) {
    var cards = (extra || []).slice();
    var got = S.newlyEarned();
    (got.crew || []).forEach(function (c) {
      S.setFlag("crew.seen." + c.id, S.today());
      cards.push({ kicker: "Come aboard", title: c.name, cls: "lw-card--join",
        art: LW.art.crew(c.id, { pose: "act" }),
        body: "<p>" + UI.t(c.earn.text) + '</p><p class="lw-rule-line">' + UI.t(c.effect.text) + "</p>" +
          (got.active === c.id ? '<p class="lw-small">' + UI.esc(c.name) + " comes into the next fight. Change that at the pot stack.</p>" : "") });
    });
    (got.items || []).forEach(function (it) {
      cards.push({ kicker: "A parcel at the Hatch", title: it.name, cls: "lw-card--item",
        art: LW.art.cosmeticIcon(it.id, { rarity: UI.knots(it) }),
        body: "<p>" + UI.t(it.source.text) + " Done.</p><p>" + UI.t(it.desc) + '</p><p class="lw-small">It is yours. Put it on at the sea chest.</p>' });
    });
    var qs = LW.quests.check();
    qs.done.forEach(function (q) { cards.push(UI.questDoneCard(q)); });
    qs.jobs.forEach(function (q) { cards.push(UI.questDoneCard(q, true)); });
    return cards;
  };
  UI.knots = function (it) {
    var r = D.cosmetics.rarities.filter(function (x) { return x.id === it.rarity; })[0];
    return r ? r.knots : 1;
  };
  UI.questDoneCard = function (q, job) {
    var who = q.doneBy || q.giver, p = UI.personData(who), rw = q.rewards || {}, pay = [];
    if (rw.crumbs) pay.push(UI.plural(rw.crumbs, "crumb"));
    (rw.items || []).forEach(function (id) { var it = UI.item(id); if (it) pay.push(it.name); });
    return { kicker: (job ? "Board job done" : "Job done") + ": " + q.name, title: p ? UI.boatless(p.short) : "Done", cls: "lw-card--quest",
      art: UI.person(who, { fogged: false }),
      body: q.done.map(UI.questLine).join("") +
        (pay.length ? '<p class="lw-rule-line">Paid: ' + UI.esc(pay.join(", ")) + ".</p>" : "") +
        (q.change ? '<p class="lw-small">' + UI.t(q.change) + "</p>" : "") };
  };
})();
