/* Low Water: the sea chest and the Hatch  (screens "wardrobe", "hatch")     Owner: UI worker
 * ------------------------------------------------------------------------------------------------
 * #wardrobe   the figure and the ferry, one row per slot with what is owned, three pegs for saved
 *             outfits, the sets. Rules from bible/09-cosmetics.md section 6 (top and legs are never
 *             empty; a costume hides the legs item; choosing trousers under a costume swaps the
 *             costume for the last shirt).
 * #hatch      Auntie Geok's slop chest: the mirror (try on anything), five shelves, the parcel shelf,
 *             the back wall (things not for sale, with how each is got and how far along you are),
 *             the market table and "Left on the jetty" when they have something. Buying takes two
 *             presses on the same button and spends from the shared wallet.
 * Flags: "cos.lastTop", "cos.putby", "cos.outfit.1..3" ({ slot: itemId }), "cos.outfitname.1..3",
 * "cos.parcel.<id>" (set by the engine when a deed item is given; cleared when it is unwrapped here).
 */
(function () {
  "use strict";
  var LW = window.LW, UI = LW.ui, S = LW.state, D = LW.data;
  var PEGNAMES = ["Peg", "Work", "Best", "Wet", "Market", "Silly", "Sunday"];
  var ROWS = ["head", "neck", "top", "legs", "feet", "hand", "back", "paint", "bow", "lamp", "pennant"];

  function slot(id) { return D.cosmetics.slots.filter(function (s) { return s.id === id; })[0]; }
  function rarity(it) { return D.cosmetics.rarities.filter(function (r) { return r.id === it.rarity; })[0] || { name: "", knots: 1 }; }
  function sliceItems() { return D.cosmetics.items.filter(function (i) { return i.slice; }); }
  function coveredBy(worn, slotId) {
    var by = null;
    Object.keys(worn).forEach(function (s) { var it = UI.item(worn[s]); if (it && (it.covers || []).indexOf(slotId) >= 0) by = it; });
    return by;
  }
  UI.wearItem = function (it) {
    var cur = S.worn(it.slot), sl = slot(it.slot);
    if (cur === it.id) { if (!sl.mustWear) S.unwear(it.slot); return; }
    var cover = coveredBy(UI.worn(), it.slot);
    if (cover && cover.slot !== it.slot) {         /* trousers chosen under a costume: back to the last shirt */
      var last = S.getFlag("cos.lastTop") || D.cosmetics.starterOutfit[cover.slot];
      if (last && S.owns(last)) S.wear(cover.slot, last); else S.unwear(cover.slot);
    }
    S.wear(it.slot, it.id);
    if (it.slot === "top" && !(it.covers || []).length) S.setFlag("cos.lastTop", it.id);
  };
  function setLine(it) {
    if (!it.set) return "";
    var set = D.cosmetics.sets.filter(function (s) { return s.id === it.set; })[0];
    if (!set) return "";
    var pieces = set.pieces.filter(function (p) { var x = UI.item(p); return x && x.slice; });
    return set.name + ", " + pieces.filter(function (p) { return S.owns(p); }).length + " of " + pieces.length;
  }
  function figureBox(worn, notYours) {
    var setText = "";
    D.cosmetics.sets.forEach(function (set) {
      var pieces = set.pieces.filter(function (p) { var x = UI.item(p); return x && x.slice; });
      if (pieces.length && pieces.every(function (p) { var x = UI.item(p); return worn[x.slot] === p; })) setText = set.bonusText.replace(/^The line under your figure reads:\s*/, "");
    });
    return '<div class="lw-mirror"><div class="lw-mirror-fig">' + LW.art.figure({ worn: worn, pose: "stand", label: "You, in what is being worn" }) +
      (notYours ? '<span class="lw-notyours">not yours</span>' : "") + "</div>" +
      '<div class="lw-mirror-boat">' + LW.art.boat({ worn: { paint: worn.paint, pennant: worn.pennant, bow: worn.bow, lamp: worn.lamp }, crew: [], figure: null, label: "The ferry" }) + "</div>" +
      (setText ? '<p class="lw-hand lw-setline">' + UI.t(setText) + "</p>" : "") + "</div>";
  }

  UI.screen("wardrobe", function () {
    function draw() {
      var worn = UI.worn(), items = sliceItems();
      var rows = ROWS.map(function (sid) {
        var sl = slot(sid), all = items.filter(function (i) { return i.slot === sid; });
        if (!sl || !all.length) return "";
        var mine = all.filter(function (i) { return S.owns(i.id); }), cover = coveredBy(worn, sid);
        var cells = mine.map(function (it) {
          var on = worn[sid] === it.id;
          return '<li><button type="button" class="lw-tagbtn' + (on ? " is-on" : "") + (cover ? " is-under" : "") + '" data-act="wear" data-id="' + it.id + '" aria-pressed="' + on + '">' +
            LW.art.cosmeticIcon(it.id, { rarity: rarity(it).knots, label: false }) + '<span class="lw-tagbtn-name">' + UI.esc(it.name) + "</span>" + (on ? '<span class="lw-tagbtn-on">on</span>' : "") + "</button></li>";
        }).join("");
        return '<section class="lw-slotrow"><h3>' + UI.esc(sl.name) + (sl.on === "boat" ? ' <span class="lw-small">the ferry</span>' : "") + "</h3>" +
          (cover ? '<p class="lw-small">Under the ' + UI.esc(cover.name.toLowerCase()) + ". Pick one to change back.</p>" : "") +
          (cells ? '<ul class="lw-tagrow">' + cells + "</ul>" : '<p class="lw-small">Nothing for this yet. ' + UI.plural(all.length, "thing") + " to be had: see the Hatch.</p>") + "</section>";
      }).join("");
      var pegs = [1, 2, 3].map(function (n) {
        var o = S.getFlag("cos.outfit." + n, null), nm = S.getFlag("cos.outfitname." + n, 0) || 0;
        var name = nm ? PEGNAMES[nm] : "Peg " + n;
        var has = o && Object.keys(o).length;
        return '<li class="lw-peg"><b>' + UI.esc(name) + '</b><span class="lw-small">' + (has ? Object.keys(o).map(function (s) { var it = UI.item(o[s]); return it ? it.name : ""; }).filter(Boolean).join(", ") : "Empty peg.") + "</span>" +
          '<span class="lw-peg-btns"><button class="lw-btn" data-act="hang" data-n="' + n + '">Hang this up</button>' + (has ? '<button class="lw-btn" data-act="wearpeg" data-n="' + n + '">Wear</button>' : "") +
          '<button class="lw-btn lw-btn--quiet" data-act="namepeg" data-n="' + n + '">Rename</button></span></li>';
      }).join("");
      var sets = D.cosmetics.sets.map(function (set) {
        var pieces = set.pieces.map(UI.item).filter(function (x) { return x && x.slice; });
        if (!pieces.some(function (p) { return S.owns(p.id); })) return "";
        var full = pieces.every(function (p) { return S.owns(p.id); });
        return '<li class="lw-setcard' + (full ? " is-full" : "") + '"><b>' + UI.esc(set.name) + "</b>" + (full ? ' <span class="lw-yours">complete</span>' : "") + '<ul class="lw-steps">' + pieces.map(function (p) {
          var has = S.owns(p.id);
          return '<li class="' + (has ? "is-done" : "") + '"><span class="lw-tickbox" aria-hidden="true">' + (has ? UI.icon("tick", 16) : "") + "</span><span>" + UI.esc(p.name) + (has ? "" : '. <span class="lw-small">' + UI.t(p.source.text) + "</span>") + "</span></li>";
        }).join("") + "</ul></li>";
      }).join("");
      UI.mount('<section class="lw-sheet lw-wardrobe">' + UI.head({ kicker: "Under the stern seat", title: "The sea chest", back: ["jetty", "The jetty"] }) +
        '<div class="lw-two"><div class="lw-two-a">' + figureBox(worn, false) + '</div><div class="lw-two-b">' + rows + "</div></div>" +
        '<h2 class="lw-rule-head">Pegs</h2><ul class="lw-pegs">' + pegs + "</ul>" +
        (sets ? '<h2 class="lw-rule-head">Sets</h2><ul class="lw-sets">' + sets + "</ul>" : "") +
        '<p class="lw-small">Clothes are looks only. Nothing here changes a fight. <a href="#hatch">The Hatch</a> has more.</p></section>',
        {
          wear: function (el) { var it = UI.item(el.getAttribute("data-id")); if (it && S.owns(it.id)) { UI.wearItem(it); draw(); var b = UI.$('[data-id="' + it.id + '"]'); if (b) b.focus(); } },
          hang: function (el) { S.setFlag("cos.outfit." + el.getAttribute("data-n"), UI.worn()); draw(); },
          wearpeg: function (el) {
            var o = S.getFlag("cos.outfit." + el.getAttribute("data-n"), null) || {};
            D.cosmetics.slots.forEach(function (s) {
              if (o[s.id] && S.owns(o[s.id])) S.wear(s.id, o[s.id]); else if (!s.mustWear && !o[s.id]) S.unwear(s.id);
            });
            draw();
          },
          namepeg: function (el) { var n = el.getAttribute("data-n"), k = ((S.getFlag("cos.outfitname." + n, 0) || 0) + 1) % PEGNAMES.length; S.setFlag("cos.outfitname." + n, k); draw(); }
        }, { name: "wardrobe", focus: UI.$(".lw-wardrobe") ? false : undefined, scroll: !UI.$(".lw-wardrobe") });
    }
    draw();
  });

  /* ------------------------------------------------------------------ the Hatch */
  function progressLine(it) {
    var src = it.source, c;
    if (src.type === "event") {
      var ev = LW.events.eventFor(it.id), p = ev ? LW.events.deedProgress(ev) : null;
      return p ? UI.t(p.text) + " " + p.n + " of " + p.goal + "." : UI.t(src.text);
    }
    if (src.type === "quest") {
      var q = src.quest ? LW.quests.get(src.quest) : null, st = q ? LW.quests.state(q.id) : "none";
      return UI.t(src.text) + (q ? " " + (st === "hand" ? "In hand: " + UI.t(LW.quests.stepLine(q)) : st === "done" ? "" : "Job: " + UI.t(q.name) + ".") : "");
    }
    c = S.checkEarn(it);
    return UI.t(src.text) + (c && c.goal > 1 ? " " + c.progress + " of " + c.goal + "." : "");
  }

  UI.screen("hatch", function () {
    LW.quests.onTalk("auntie-geok", "jetty-hatch");
    var owed0 = UI.owed();
    if (owed0.length) { UI.cards(owed0, function () { UI.go("hatch"); }); return; }
    var geok = D.story.hub.geok, fog = UI.fogged("auntie-geok"), voice = fog ? geok.fogged : geok.clear;
    var view = { tab: D.cosmetics.shop.shelves[0].id, sel: null, trial: {}, armed: null, line: UI.pick(UI.lines(voice.greet), "geok.greet") };
    var eventLines = LW.events.lines("hatch");
    function priceOf(it) {
      if (it.source.type === "shop") return it.price;
      var ex = extraStock().filter(function (x) { return x.item.id === it.id; })[0];
      return ex ? ex.price : null;
    }
    function extraStock() {
      var out = [];
      LW.events.stock().forEach(function (c) { c.items.forEach(function (x) { out.push({ item: x.item, price: x.price, crate: c.crate }); }); });
      LW.events.leftCrate().forEach(function (x) { if (!out.some(function (y) { return y.item.id === x.item.id; })) out.push({ item: x.item, price: x.price, crate: "left" }); });
      sliceItems().forEach(function (it) { if (it.source.type === "quest" && !it.source.quest && !S.owns(it.id)) out.push({ item: it, price: it.source.shopPrice, crate: "left" }); });
      return out;
    }
    function tabList() {
      var tabs = D.cosmetics.shop.shelves.map(function (s) { return { id: s.id, name: s.name }; });
      var parcels = sliceItems().filter(function (it) { return S.owns(it.id) && S.getFlag("cos.parcel." + it.id); });
      if (parcels.length) tabs.unshift({ id: "parcels", name: "The parcel shelf (" + parcels.length + ")" });
      LW.events.stock().forEach(function (c) { if (c.items.length) tabs.push({ id: c.crate, name: c.name }); });
      if (extraStock().some(function (x) { return x.crate === "left"; })) tabs.push({ id: "left", name: "Left on the jetty" });
      tabs.push({ id: "back-wall", name: "The back wall" });
      return tabs;
    }
    function itemsFor(tab) {
      var all = sliceItems(), shelf = D.cosmetics.shop.shelves.filter(function (s) { return s.id === tab; })[0], list;
      if (shelf) list = all.filter(function (it) { return it.source.type === "shop" && shelf.slots.indexOf(it.slot) >= 0 && S.checkEarn(it).met; });
      else if (tab === "parcels") list = all.filter(function (it) { return S.owns(it.id) && S.getFlag("cos.parcel." + it.id); });
      else if (tab === "back-wall") list = all.filter(function (it) { return it.source.type !== "shop" && it.source.type !== "starter" && !S.owns(it.id) && priceOf(it) == null; });
      else list = extraStock().filter(function (x) { return x.crate === tab; }).map(function (x) { return x.item; });
      return list.slice().sort(function (a, b) { return (S.owns(a.id) - S.owns(b.id)) || ((priceOf(a) || 0) - (priceOf(b) || 0)); });
    }
    function tag(it) {
      var price = priceOf(it), owned = S.owns(it.id), r = rarity(it), third;
      if (owned) third = '<span class="lw-yours">Yours</span>';
      else if (price != null) third = "<b>" + UI.plural(price, "crumb") + "</b>";
      else third = '<span class="lw-tag-how">' + progressLine(it) + "</span>";
      var sl = setLine(it);
      return '<li><button type="button" class="lw-tag' + (view.sel === it.id ? " is-on" : "") + (owned ? " is-owned" : "") + '" data-act="sel" data-id="' + it.id + '" aria-pressed="' + (view.sel === it.id) + '">' +
        '<span class="lw-tag-art">' + LW.art.cosmeticIcon(it.id, { rarity: r.knots, label: false }) + '</span><span class="lw-tag-text"><span class="lw-tag-name">' + UI.esc(it.name) + '</span><span class="lw-tag-slot">' + UI.esc(slot(it.slot).name) + "</span>" + third +
        (sl ? '<span class="lw-tag-set">' + UI.esc(sl) + "</span>" : "") + '<span class="lw-tag-tier">' + UI.esc(r.name) + ", " + UI.esc(r.mark) + "</span></span></button></li>";
    }
    function detail() {
      var it = view.sel ? UI.item(view.sel) : null;
      if (!it) return '<div class="lw-detail is-empty"><p class="lw-small">Pick a tag to look at it. Trying on is free.</p></div>';
      var price = priceOf(it), owned = S.owns(it.id), have = S.crumbs(), tried = view.trial[it.slot] === it.id, btns = "";
      btns += '<button class="lw-btn" data-act="try">' + (tried ? "Take it off" : "Try on") + "</button>";
      if (owned) {
        if (S.getFlag("cos.parcel." + it.id)) btns += '<button class="lw-btn lw-btn--go" data-act="unwrap">Unwrap and put on</button>';
        else btns += '<button class="lw-btn lw-btn--go" data-act="puton">' + (S.worn(it.slot) === it.id ? "Wearing it" : "Put it on") + "</button>";
      } else if (price != null) {
        if (have >= price) btns += '<button class="lw-btn lw-btn--go" data-act="buy">' + (view.armed === it.id ? "Sure? " + UI.plural(price, "crumb") : "Buy for " + price) + "</button>";
        else btns += '<button class="lw-btn" disabled>' + (price - have) + ' to go</button><button class="lw-btn lw-btn--quiet" data-act="putby">' + (S.getFlag("cos.putby") === it.id ? "Put by" : "Put it by") + "</button>";
      }
      return '<div class="lw-detail" tabindex="-1"><h2>' + UI.esc(it.name) + '</h2><p class="lw-tag-slot">' + UI.esc(slot(it.slot).name) + " · " + UI.esc(rarity(it).name) + "</p><p>" + UI.t(it.desc) + "</p>" +
        '<p class="lw-price">' + (owned ? "Yours." : price != null ? (have >= price ? UI.plural(price, "crumb") + "." : UI.plural(price, "crumb") + ". You have " + have + ".") : progressLine(it)) + "</p>" +
        '<div class="lw-detail-btns">' + btns + "</div></div>";
    }
    function draw(focusSel) {
      var worn = UI.worn(), mix = {}, notYours = false;
      Object.keys(worn).forEach(function (k) { mix[k] = worn[k]; });
      Object.keys(view.trial).forEach(function (k) { if (view.trial[k]) { mix[k] = view.trial[k]; if (!S.owns(view.trial[k])) notYours = true; } });
      var tabs = tabList();
      if (!tabs.some(function (t) { return t.id === view.tab; })) view.tab = tabs[0].id;
      var list = itemsFor(view.tab), putby = S.getFlag("cos.putby"), pb = putby && !S.owns(putby) ? UI.item(putby) : null;
      var crate = D.cosmetics.shop.crates.filter(function (c) { return c.id === view.tab; })[0];
      UI.mount('<section class="lw-sheet lw-hatch">' + UI.head({ kicker: D.cosmetics.shop.trade, title: D.cosmetics.shop.name, back: ["jetty", "The jetty"] }) +
        '<div class="lw-keeper"><div class="lw-keeper-face">' + UI.person("auntie-geok", { fogged: fog, size: 130 }) + '</div><div class="lw-keeper-says" aria-live="polite">' +
        (view.line ? UI.lineHtml(view.line) : "") + eventLines.map(function (l) { return UI.lineHtml(l); }).join("") + "</div></div>" +
        (pb ? '<p class="lw-putby">Put by: ' + UI.esc(pb.name.toLowerCase()) + ", " + Math.max(0, (priceOf(pb) || 0) - S.crumbs()) + " to go.</p>" : "") +
        '<div class="lw-two"><div class="lw-two-a">' + figureBox(mix, notYours) +
        (Object.keys(view.trial).length ? '<button class="lw-btn lw-btn--quiet" data-act="reset">Back to my own things</button>' : "") + detail() + "</div>" +
        '<div class="lw-two-b"><div class="lw-tabs lw-tabs--shop" role="group" aria-label="Shelves">' + tabs.map(function (t) {
          return '<button type="button" data-act="tab" data-id="' + t.id + '" aria-pressed="' + (t.id === view.tab) + '"' + (t.id === view.tab ? ' class="is-on"' : "") + ">" + UI.esc(t.name) + "</button>";
        }).join("") + "</div>" +
        (crate ? '<p class="lw-small">' + UI.t(crate.what) + "</p>" : "") +
        (list.length ? '<ul class="lw-tags">' + list.map(tag).join("") + "</ul>" : '<p class="lw-note">Bare hooks. Nothing on this shelf today.</p>') + "</div></div>" +
        '<p class="lw-small">Crumbs only, looks only. No selling back. <a href="#wardrobe">Open the sea chest</a>.</p>' +
        UI.slipsHtml("jetty-hatch") + UI.signsHtml("jetty-hatch") + "</section>",
        Object.assign(UI.slipActs(function () { UI.go("hatch"); }), {
          tab: function (el) { view.tab = el.getAttribute("data-id"); view.armed = null; draw('[data-act="tab"][data-id="' + view.tab + '"]'); },
          sel: function (el) { view.sel = el.getAttribute("data-id"); view.armed = null; draw(".lw-detail"); },
          "try": function () {
            var it = UI.item(view.sel);
            if (view.trial[it.slot] === it.id) delete view.trial[it.slot];
            else { view.trial[it.slot] = it.id; view.line = UI.pick(UI.lines(voice.tryOn), "geok.try"); }
            draw('[data-act="try"]');
          },
          reset: function () { view.trial = {}; draw(".lw-detail"); },
          buy: function () {
            var it = UI.item(view.sel), price = priceOf(it);
            if (view.armed !== it.id) { view.armed = it.id; draw('[data-act="buy"]'); return; }
            view.armed = null;
            if (price != null && S.spend(price)) {
              S.own(it.id); if (S.getFlag("cos.putby") === it.id) S.setFlag("cos.putby", undefined);
              view.line = UI.pick(UI.lines(voice.buy), "geok.buy"); UI.say("Bought. " + it.name + " is yours.");
            }
            draw('[data-act="puton"]');
          },
          puton: function () { var it = UI.item(view.sel); if (S.worn(it.slot) !== it.id) UI.wearItem(it); delete view.trial[it.slot]; draw('[data-act="puton"]'); },
          unwrap: function () { var it = UI.item(view.sel); S.setFlag("cos.parcel." + it.id, undefined); if (S.worn(it.slot) !== it.id) UI.wearItem(it); delete view.trial[it.slot]; draw(".lw-detail"); },
          putby: function () { var it = UI.item(view.sel); S.setFlag("cos.putby", S.getFlag("cos.putby") === it.id ? undefined : it.id); draw('[data-act="putby"]'); }
        }), { name: "hatch", focus: focusSel || "h1", scroll: !focusSel });
    }
    draw();
  });
})();
