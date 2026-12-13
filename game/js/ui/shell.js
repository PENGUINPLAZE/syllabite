/* Low Water: the page shell  (window.LW.ui)                               Owner: UI worker
 * ------------------------------------------------------------------------------------------------
 * The router, the top strip, and the helpers every screen file uses. Screens register themselves
 * with LW.ui.screen(name, fn) and draw with LW.ui.mount(html, acts). Bible: 13-ui.md.
 *
 *   screen(name, fn(arg))     a hash route: "#jetty" -> fn(), "#stop-2-4" -> screens.stop("2.4")
 *   go(hash)                  change route (re-draws even when the hash is the same)
 *   mount(html, acts, opts)   put a screen in <main>. acts = { name: fn(el, event) } answers clicks on
 *                             [data-act=name]. opts.keys = fn(event) gets keydown. opts.focus = selector
 *                             (default: the first h1). opts.flow = true marks a take-over (scene, fight)
 *                             that a hash change may drop.
 *   esc(s)  t(s) (escaped, {boat} filled in)  fill(s) ({boat} only, for HTML from data)
 *   icon(name, size)  person(id, { fogged, size })  worn() -> { slot: itemId }
 *   cond(c) -> bool           a story.js condition       fogged(id, stopSub) -> bool
 *   lines(list) -> list       a story.js line list filtered by tier / after / before
 *   say(text)                 the polite live region     wait(ms, fn)   a pause scaled by LW.ui.pace
 *   pick(list, key)           a random item, never the same twice running (remembered by key)
 *   seen(key) / mark(key)     "ui.seen.<key>" flags in the save
 *   stopBySub(sub) / stopById(id) / chorusById(id) / district(id) / saltworks()
 *   subjects() / setSubjects(list)   the front page's own list in syllabite.v1 (null = all ten)
 *   less()                    true when movement should be kept down (system setting or the game's own)
 *   copy(text, button)        clipboard with a select-the-box fallback
 *   pace (1), hold (3000)     test hooks: set both to 0 to play at once
 */
(function () {
  "use strict";
  var LW = window.LW = window.LW || {};
  var UI = LW.ui = LW.ui || {};
  var S = LW.state, D = LW.data;
  var main, live, acts = {}, keys = null, screens = {}, flow = false, lastPick = {};
  UI.pace = 1; UI.hold = 3000;

  UI.esc = function (s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  };
  UI.boat = function () { try { return S.hasSlot() ? S.profile().boat : "ferry"; } catch (e) { return "ferry"; } };
  UI.fill = function (s) { return String(s == null ? "" : s).replace(/\{boat\}/g, UI.esc(UI.boat())); };
  UI.t = function (s) { return UI.fill(UI.esc(s)); };
  UI.icon = function (name, size) { return LW.art.icon(name, { size: size || 24, label: "" }); };
  UI.plural = function (n, one, many) { return n + " " + (n === 1 ? one : (many || one + "s")); };

  UI.saltworks = function () { return D.world.islands.saltworks; };
  UI.district = function (id) { return UI.saltworks().districts.filter(function (d) { return d.id === id || (d.chorus && d.chorus.id === id); })[0] || null; };
  UI.stopBySub = function (sub) {
    var ds = UI.saltworks().districts;
    for (var i = 0; i < ds.length; i++) for (var k = 0; k < ds[i].stops.length; k++) if (ds[i].stops[k].sub === sub) return ds[i].stops[k];
    return null;
  };
  UI.stopById = function (id) {
    var ds = UI.saltworks().districts;
    for (var i = 0; i < ds.length; i++) for (var k = 0; k < ds[i].stops.length; k++) if (ds[i].stops[k].id === id) return ds[i].stops[k];
    return null;
  };
  UI.chorusById = function (id) { var d = UI.district(id); return d ? d.chorus : null; };
  UI.personData = function (id) { return D.characters.people.filter(function (p) { return p.id === id; })[0] || null; };
  UI.item = function (id) { return D.cosmetics.items.filter(function (x) { return x.id === id; })[0] || null; };
  UI.crewData = function (id) { return D.crew.list.filter(function (x) { return x.id === id; })[0] || null; };
  UI.placeName = function (id) {
    var s = UI.stopById(id) || UI.stopBySub(id); if (s) return s.place;
    var c = UI.chorusById(id); if (c) return c.place;
    var h = UI.saltworks().hub.places.filter(function (p) { return p.id === id; })[0];
    return h ? h.name : id;
  };
  UI.tide = function () { return S.tide(UI.saltworks().districts.map(function (d) { return d.id; })); };

  /* ---- story conditions and fog ---- */
  UI.cond = function (c) {
    if (!c) return true;
    if (Array.isArray(c)) return c.every(UI.cond);
    if (c === "start") return true;
    if (c === "hook") return !!S.getFlag("ui.hook");
    var m = String(c).split(":"), a = m[0], b = m.slice(1).join(":");
    if (a === "stop") return S.isCleared(b);
    if (a === "chorus") return S.chorusBeaten("saltworks-d" + b);
    if (a === "crew") return S.owns(b);
    if (a === "mastered") {
      if (b.indexOf("district-") === 0) {
        var d = UI.district("saltworks-d" + b.slice(9));
        return !!d && d.mainSubs.every(function (s) { return S.isMastered(s); });
      }
      return S.isMastered(b);
    }
    return false;
  };
  UI.fogged = function (id, sub) {
    var p = UI.personData(id);
    if (p && sub && /^stop:/.test(p.clearsOn || "")) return !S.isCleared(sub);      /* Joss: the stop stood at */
    return !LW.events.personClear(id);
  };
  UI.lines = function (list) {
    var supp = S.hasSlot() && S.profile().supplement;
    return (list || []).filter(function (l) {
      if (l.tier === "supplement" && !supp) return false;
      if (l.after && !UI.cond(l.after)) return false;
      if (l.before && UI.cond(l.before)) return false;
      return true;
    });
  };
  UI.worn = function () {
    var w = {};
    D.cosmetics.slots.forEach(function (s) { var id = S.worn(s.id); if (id) w[s.id] = id; });
    return w;
  };
  UI.person = function (id, o) {
    o = o || {};
    var opt = { state: o.fogged ? "fogged" : "clear" };
    if (o.size) opt.size = o.size;
    if (id === "ferry-hand") opt.worn = UI.worn();
    if (!LW.art.has(id)) return "";
    return LW.art.person(id, opt);
  };
  UI.pick = function (list, key) {
    if (!list || !list.length) return null;
    var i = Math.floor(Math.random() * list.length);
    if (list.length > 1 && lastPick[key] === i) i = (i + 1) % list.length;
    lastPick[key] = i;
    return list[i];
  };
  UI.seen = function (key) { return !!S.getFlag("ui.seen." + key); };
  UI.mark = function (key) { if (!S.getFlag("ui.seen." + key)) S.setFlag("ui.seen." + key, S.today()); };

  /* ---- the front page's subject list ---- */
  function front() { try { return JSON.parse(window.localStorage.getItem("syllabite.v1") || "null"); } catch (e) { return null; } }
  UI.subjects = function () { var f = front(); return f && Array.isArray(f.subjects) ? f.subjects : null; };
  UI.setSubjects = function (list) {
    try {
      var f = front() || {};
      f.subjects = (list && list.length && list.length < 10) ? list : null;
      window.localStorage.setItem("syllabite.v1", JSON.stringify(f));
    } catch (e) { /* storage is shut: the choice lasts for this visit only */ }
  };

  UI.less = function () {
    var own = false;
    try { own = S.setting("motion") === "less"; } catch (e) {}
    return own || (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  };
  UI.say = function (text) { if (live) { live.textContent = ""; window.setTimeout(function () { live.textContent = text; }, 30); } };
  UI.wait = function (ms, fn) {
    var t = ms * UI.pace * (UI.less() ? 0.5 : 1);
    if (t <= 0) { fn(); return 0; }
    return window.setTimeout(fn, t);
  };
  UI.copy = function (text, btn) {
    function done() { if (btn) { var old = btn.textContent; btn.textContent = "Copied"; window.setTimeout(function () { btn.textContent = old; }, 1600); } }
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).then(done, fallback); return; }
    } catch (e) {}
    fallback();
    function fallback() {
      var box = btn && btn.parentNode && btn.parentNode.querySelector("textarea, input[type=text]");
      if (box) { box.focus(); box.select(); try { document.execCommand("copy"); done(); } catch (e) {} }
    }
  };

  /* ---- the top strip ---- */
  UI.refreshTop = function () {
    var el = document.getElementById("lw-crumbs");
    if (el) { var n = 0; try { n = S.crumbs(); } catch (e) {} el.textContent = n; }
    var home = document.getElementById("lw-home");
    if (home) home.setAttribute("href", S.hasSlot() && S.getFlag("ui.intro") ? "#jetty" : "#title");
    document.documentElement.classList.toggle("lw-less", UI.less());
    document.documentElement.classList.toggle("lw-large", S.setting("text") === "large");
  };

  /* ---- mounting and routing ---- */
  UI.screen = function (name, fn) { screens[name] = fn; };
  UI.mount = function (html, a, opts) {
    opts = opts || {};
    acts = a || {}; keys = opts.keys || null; flow = !!opts.flow;
    main.className = "lw-main" + (opts.cls ? " " + opts.cls : "");
    main.innerHTML = html;
    UI.refreshTop();
    document.documentElement.classList.toggle("lw-in-fight", !!main.querySelector(".lw-fight"));   /* game.css: room for the pinned picture when focus scrolls */
    if (opts.focus !== false) {
      var f = main.querySelector(opts.focus || "h1");
      if (f) { if (!f.hasAttribute("tabindex")) f.setAttribute("tabindex", "-1"); try { f.focus({ preventScroll: true }); } catch (e) { f.focus(); } }
    }
    if (opts.scroll !== false) window.scrollTo(0, 0);
    if (LW.anim && LW.anim.screen) { try { LW.anim.screen(main, opts.name || ""); } catch (e) {} }
    return main;
  };
  UI.setActs = function (a, k) { acts = a || {}; keys = k || null; };
  UI.addActs = function (a) { Object.keys(a).forEach(function (k) { acts[k] = a[k]; }); };
  UI.main = function () { return main; };
  UI.$ = function (sel) { return main.querySelector(sel); };
  UI.$$ = function (sel) { return Array.prototype.slice.call(main.querySelectorAll(sel)); };

  function parse(hash) {
    var h = String(hash || "").replace(/^#/, "");
    if (screens[h]) return { name: h, arg: null };
    var i = h.indexOf("-");
    if (i > 0 && screens[h.slice(0, i)]) return { name: h.slice(0, i), arg: h.slice(i + 1) };
    return null;
  }
  function render() {
    var r = parse(window.location.hash), ready = S.hasSlot();
    var open = { title: 1, "new": 1, options: 1 };
    if (!r) r = { name: ready ? "jetty" : "title", arg: null };
    if (!ready && !open[r.name]) r = { name: "title", arg: null };
    if (ready && !S.getFlag("ui.intro") && !open[r.name]) { UI.intro(); return; }
    try { screens[r.name](r.arg); }
    catch (e) {
      if (window.console) console.error(e);
      UI.mount('<section class="lw-sheet"><h1>That page did not open</h1><p>Something went wrong drawing it. Your save is untouched.</p>' +
        '<p><a class="lw-btn" href="#jetty">Back to the jetty</a></p><p class="lw-small">' + UI.esc(e && e.message) + "</p></section>", {});
    }
  }
  UI.go = function (hash) {
    hash = String(hash).replace(/^#/, "");
    if (window.location.hash.replace(/^#/, "") === hash) render();
    else window.location.hash = hash;
  };
  UI.render = render;
  UI.inFlow = function () { return flow; };

  /* ---- shared bits of markup ---- */
  UI.head = function (o) {
    return '<header class="lw-head">' +
      (o.back ? '<a class="lw-back" href="#' + o.back[0] + '">' + UI.icon("back", 18) + "<span>" + UI.esc(o.back[1]) + "</span></a>" : "") +
      (o.kicker ? '<p class="lw-kicker">' + UI.t(o.kicker) + "</p>" : "") +
      "<h1>" + UI.t(o.title) + "</h1>" +
      (o.sub ? '<p class="lw-sub">' + UI.t(o.sub) + "</p>" : "") + "</header>";
  };
  /* a spoken or recited line as markup (used outside the scene player, e.g. a keeper's greeting) */
  UI.lineHtml = function (l, o) {
    o = o || {};
    var who = l.who, p = UI.personData(who), text = UI.t(l.text);
    if (who === "stage") return '<p class="lw-stage">' + text + "</p>";
    if (l.recite || who === "rote") return '<blockquote class="lw-recite"><span class="lw-recite-who">' + (p ? UI.t(p.short) + " recites" : "A Rote recites") + "</span><p>" + text + "</p></blockquote>";
    return '<p class="lw-said"><b class="lw-who">' + (p ? UI.t(p.short) : "") + "</b> " + text + "</p>";
  };
  UI.linesHtml = function (list) { return UI.lines(list).map(function (l) { return UI.lineHtml(l); }).join(""); };
  UI.questLine = function (text) {             /* a quest's ask/done line: round brackets = stage direction */
    var m = /^\((.*)\)$/.exec(text);
    return m ? '<p class="lw-stage">' + UI.t(m[1]) + "</p>" : "<p>" + UI.t(text) + "</p>";
  };
  UI.meter = function (label, now, max, cls) {
    var cells = "";
    for (var i = 0; i < max; i++) cells += '<i class="' + (i < now ? "is-on" : "is-off") + '"></i>';
    return '<div class="lw-meter ' + (cls || "") + '" role="progressbar" aria-label="' + UI.esc(label) + '" aria-valuemin="0" aria-valuenow="' + now + '" aria-valuemax="' + max + '">' + cells + "</div>";
  };
  UI.masteryWord = function (level) { return S.masteryName ? S.masteryName(level) : ["fogged", "damp", "drying", "dry", "bone dry"][level]; };

  /* ---- start up ---- */
  UI.start = function () {
    main = document.getElementById("lw-main");
    live = document.getElementById("lw-live");
    try { document.body.style.backgroundImage = LW.art.paperTextureUrl(); } catch (e) {}
    main.addEventListener("click", function (ev) {
      var el = ev.target.closest ? ev.target.closest("[data-act]") : null;
      if (!el || !main.contains(el)) return;
      if (el.getAttribute("aria-disabled") === "true" || el.disabled) { ev.preventDefault(); return; }
      var fn = acts[el.getAttribute("data-act")];
      if (fn) { if (el.tagName === "A" || el.tagName === "BUTTON") ev.preventDefault(); fn(el, ev); }
    });
    document.addEventListener("keydown", function (ev) { if (keys) keys(ev); });
    window.addEventListener("hashchange", render);
    render();
  };
})();
