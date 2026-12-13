/* Low Water: movement  (window.LW.anim)                              Owner: animation worker
 * ------------------------------------------------------------------------------------------------
 * Almost all movement is CSS in css/anim.css, keyed off classes the UI, the drawings and the map
 * already set (.is-hit, .is-reciting, .lw-crew--plank ...). This file does the few things CSS cannot:
 * it switches the whole lot on and off, adds short-lived `lw-a-*` classes and elements after a fight
 * event, and runs the tide change and the wallet count. Bible: 16-animation.md.
 *
 * THE SWITCH
 *   html.lw-anim         set while movement is allowed. Every rule in anim.css needs it. It is off
 *                        when LW.ui.less() is true (the "less movement" option or the system
 *                        setting) or after LW.anim.setOff(true). With it off, every call below
 *                        changes nothing on screen and resolves at once: no element is added, no
 *                        class is set, no loop runs.
 *   html.lw-anim-paused  set while the tab is hidden: all loops pause.
 *   Any key press or pointer press finishes every one-shot animation at once (LW.anim.skip()).
 *   Nothing here ever blocks input, and no promise takes longer than its animation (2 s at most).
 *
 * THE HOOKS THE UI CALLS  (all tolerate null or missing elements and never throw)
 *   LW.anim.screen(mainEl, name) -> Promise
 *       After every LW.ui.mount. Slides the new screen in (200 ms; cards and the summary are put
 *       down like a ticket), unless it is the same screen redrawn. Then, by what is on it: stamps
 *       and quest ticks that were not there last time this session are stamped; a summary's ledger
 *       comes in row by row; on "island", a higher tide stage than last seen plays the tide change.
 *   LW.anim.line(lineEl, line) -> Promise
 *       After each scene line is drawn. The portrait and each block of text come in one after
 *       another, 70 to 90 ms apart, 450 ms at most in all. Never letter by letter.
 *   LW.anim.fight(event, { root, rote, figure, crew, footing, battle }) -> Promise
 *       After each LW.battle event is drawn. Handles: right (tick stamp), hit (lost folds, the
 *       hand's strike, first sag to low), steady (folds back), recite (beak, sound ticks, the
 *       sentence strip), footing (cells going under), unfold (bird opens, page drops, tag stamped),
 *       effect / bonus / shield (crew act pose and move), phase (a Chorus sheds its sheets: class
 *       lw-a-phase on the fight for 1 s), lost (the hand sinks). Everything else in
 *       a fight is pure CSS on the UI's own classes.
 *
 * ALSO PUBLIC
 *   LW.anim.enabled() -> bool          movement is allowed right now
 *   LW.anim.setOff(bool)               force everything off (true) or back to following the settings
 *   LW.anim.refresh()                  re-read the settings and set or clear html.lw-anim
 *   LW.anim.skip()                     finish every running one-shot animation now
 *   LW.anim.stamp(el, delayMs) -> Promise        press el onto the page (scale down in three frames)
 *   LW.anim.crew(crewEl, ms) -> Promise          swap a .lw-fight-crew style box to the act pose, back after ms
 *   LW.anim.tide(mapEl, fromStage, toStage) -> Promise   lay the old sheet over .lw-map and slide it off
 *   LW.anim.tickStamp(stageBoxEl) -> Promise     the stamped tick of a right answer
 *
 * No library, no requestAnimationFrame, no timers left running: the longest timer is 1.5 s.
 */
(function () {
  "use strict";
  var LW = window.LW = window.LW || {};
  var doc = window.document || null, root = doc && doc.documentElement;
  var forcedOff = false, lastKey = "", lastName = "", tideSeen = null, tideRunning = false;
  var seen = {};                 /* group -> { key: 1 }: stamps and ticks already on show this session */
  var A = LW.anim = {};

  function yes() { return typeof Promise === "function" ? Promise.resolve() : { then: function (f) { f && f(); return this; } }; }
  function after(ms) {
    if (typeof Promise !== "function") return yes();
    return new Promise(function (res) { window.setTimeout(res, ms); });
  }
  function less() {
    try { if (LW.ui && LW.ui.less) return !!LW.ui.less(); } catch (e) {}
    try { return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (e2) {}
    return false;
  }
  A.enabled = function () { return !!doc && !forcedOff && !less(); };
  A.refresh = function () {
    if (!root) return false;
    var on = A.enabled();
    if (root.classList.contains("lw-anim") !== on) root.classList.toggle("lw-anim", on);
    return on;
  };
  A.setOff = function (off) { forcedOff = !!off; A.refresh(); if (forcedOff) A.skip(); };
  A.skip = function () {
    if (!doc || !doc.getAnimations) return;
    var list = doc.getAnimations(), i, t;
    for (i = 0; i < list.length; i++) {
      try {
        t = list[i].effect && list[i].effect.getComputedTiming();
        if (t && t.iterations !== Infinity && list[i].playState === "running") list[i].finish();
      } catch (e) {}
    }
  };

  /* add a class for ms, then take it off again if the node is still on the page */
  function flash(el, cls, ms) {
    if (!el || !el.classList) return yes();
    el.classList.remove(cls);
    void el.offsetWidth;          /* one read so the animation restarts when the class comes back */
    el.classList.add(cls);
    return after(ms).then(function () { if (el.classList) el.classList.remove(cls); });
  }
  function all(el, sel) { return el && el.querySelectorAll ? Array.prototype.slice.call(el.querySelectorAll(sel)) : []; }
  /* which of `keys` were not on show the last time this group was looked at (never any on first look) */
  function fresh(group, keys) {
    var had = seen[group], out = [], i, now = {};
    for (i = 0; i < keys.length; i++) { now[keys[i]] = 1; if (had && !had[keys[i]]) out.push(i); }
    seen[group] = now;
    return out;
  }
  function hash() { try { return String(window.location.hash || ""); } catch (e) { return ""; } }

  A.stamp = function (el, delay) {
    if (!el || !A.refresh()) return yes();
    if (delay) el.style.setProperty("--lw-a-d", delay + "ms");
    return flash(el, "lw-a-stamped", 400 + (delay || 0));
  };

  /* ------------------------------------------------------------------ screens */
  function rows(list, gap, cap, side) {
    var d = 0, i;
    for (i = 0; i < list.length; i++) {
      list[i].classList.add("lw-a-row");
      if (side && i === 0) list[i].classList.add("lw-a-row--side");
      list[i].style.setProperty("--lw-a-d", Math.min(d, cap) + "ms");
      d += gap;
    }
    return Math.min(d, cap) + 140;
  }
  function marks(main, name, delay) {
    var h = hash(), st, keys, ticks, isNew;
    st = all(main, ".lw-stamps svg");
    keys = st.map(function (s) { return s.getAttribute("aria-label") || "stamp"; });
    fresh("stamp|" + name + h, keys).forEach(function (i) { A.stamp(st[i], delay + 120); });
    ticks = all(main, ".lw-steps li.is-done .lw-tickbox svg");
    keys = ticks.map(function (s) { var li = s.parentNode.parentNode; return (li.textContent || "").slice(0, 60); });
    isNew = fresh("tick|" + name + h, keys);
    isNew.forEach(function (i, n) { A.stamp(ticks[i], delay + 120 + n * 90); });
  }
  function mapMarks(main, delay) {
    var st = all(main, ".lw-map-stamp[data-id]");
    fresh("mapstamp", st.map(function (s) { return s.getAttribute("data-id"); })).forEach(function (i) {
      st[i].style.setProperty("--lw-a-d", delay + "ms");
      flash(st[i], "lw-a-stamped", delay + 450);
    });
  }
  function islandAfter(main) {
    var el = main.querySelector(".lw-map--island"), m, stage, from;
    if (!el) return;
    m = /lw-map--stage-(\d)/.exec(el.className);
    stage = m ? +m[1] : null;
    from = tideSeen;
    if (stage != null) tideSeen = stage;
    if (stage != null && from != null && stage > from && A.enabled()) { A.tide(el, from, stage); mapMarks(main, 1450); }
    else mapMarks(main, 200);
  }

  A.screen = function (main, name) {
    if (!doc || !main) return yes();
    var on = A.refresh(), key = (name || "") + "|" + hash(), same = key === lastKey, wasScene = lastName === "scene";
    var first = main.firstElementChild, wait = 0;
    lastKey = key; lastName = name || "";
    if (!on) {                                   /* keep the books so nothing replays when movement comes back */
      marks(main, name || "", 0);
      if (name === "island") window.setTimeout(function () { try { var el = main.querySelector(".lw-map--island"), m = el && /lw-map--stage-(\d)/.exec(el.className); if (m) tideSeen = +m[1]; fresh("mapstamp", all(main, ".lw-map-stamp[data-id]").map(function (s) { return s.getAttribute("data-id"); })); } catch (e) {} }, 0);
      return yes();
    }
    if (first) {
      if (name === "card" || name === "summary") { first.classList.add("lw-a-place"); wait = 220; }
      else if (name === "scene" && wasScene) { wait = 0; }        /* the next line of the same scene: LW.anim.line does it */
      else if (!same) { first.classList.add("lw-a-in"); wait = 200; }
    }
    if (name === "summary") wait = Math.max(wait, rows(all(main, ".lw-ledger tr"), 70, 350) + 120);
    marks(main, name || "", wait);
    if (name === "island") window.setTimeout(function () { try { islandAfter(main); } catch (e) {} }, 0);
    return after(wait);
  };

  A.line = function (el) {
    if (!el || !A.refresh()) return yes();
    var list = [], p = el.querySelector(".lw-portrait"), body = el.querySelector(".lw-speech-body"), ms;
    if (p) list.push(p);
    if (body) list = list.concat(Array.prototype.slice.call(body.children));
    else list = list.concat(all(el, "p, blockquote, li, h2, h3, .lw-card-art").filter(function (n) { return !n.closest || !n.closest(".lw-a-row"); }));
    if (!list.length) list = [el];
    ms = rows(list, list.length > 4 ? 60 : 85, 310, !!p);
    return after(ms);
  };

  /* ------------------------------------------------------------------ the fight */
  A.tickStamp = function (box) {
    if (!box || !A.refresh() || !LW.art) return yes();
    var old = box.querySelector(".lw-a-tickstamp"), el = doc.createElement("div");
    if (old) old.parentNode.removeChild(old);
    el.className = "lw-a-tickstamp"; el.setAttribute("aria-hidden", "true");
    el.innerHTML = LW.art.icon("tick", { size: 56, label: "" });
    box.appendChild(el);
    return after(640).then(function () { if (el.parentNode) el.parentNode.removeChild(el); });
  };

  A.crew = function (el, ms) {
    if (!el || !A.refresh() || !LW.art) return yes();
    var g = el.querySelector(".lw-crew"), m = g && /lw-crew--(?!idle|act)([a-z0-9-]+)/.exec(g.getAttribute("class") || ""), idle, token;
    if (!m || m[1] === "none" || !LW.art.has || !LW.art.has(m[1])) return yes();
    if (el._lwAct) return yes();
    idle = el.innerHTML; token = el._lwAct = {};
    try { el.innerHTML = LW.art.crew(m[1], { pose: "act", label: "" }); } catch (e) { el._lwAct = null; return yes(); }
    return after(ms || 680).then(function () {
      if (el._lwAct !== token) return;
      el._lwAct = null;
      if (el.isConnected !== false) el.innerHTML = idle;
    });
  };

  function variantOf(rote) {
    var g = rote && rote.querySelector(".lw-rote"), m = g && /lw-rote--v(\d)/.exec(g.getAttribute("class") || "");
    return m ? +m[1] : null;
  }
  function recite(ev, ctx) {
    var rote = ctx.rote, art, v, keep, token, b = ctx.battle, n = 0, i, li;
    if (b && b.rotes && ctx.root) {                       /* the strip under the picture: this Rote's sentence jogs */
      for (i = 0; i < ev.target; i++) if (b.rotes[i] && b.rotes[i].sentence && !b.rotes[i].unfolded) n++;
      li = all(ctx.root, ".lw-says li")[n];
      if (li) flash(li, "lw-a-say", 620);
    }
    if (!rote || rote.classList.contains("is-low") || rote.classList.contains("is-unfolded")) return;
    art = rote.querySelector(".lw-rote-art"); v = variantOf(rote);
    if (!art || v == null || rote._lwRecite) return;
    keep = art.innerHTML; token = rote._lwRecite = {};
    try { art.innerHTML = LW.art.rote({ variant: v, state: "reciting", label: "" }); } catch (e) { rote._lwRecite = null; return; }
    window.setTimeout(function () {
      if (rote._lwRecite !== token) return;
      rote._lwRecite = null;
      if (rote.isConnected !== false) art.innerHTML = keep;
    }, 660);
  }
  function unfold(ev, ctx) {
    var rote = ctx.rote, art = rote && rote.querySelector(".lw-rote-art"), el, v;
    if (!art || !LW.art) return;
    v = ev.target != null ? ev.target % 4 : 0;
    el = doc.createElement("span");
    el.className = "lw-a-unfold"; el.setAttribute("aria-hidden", "true");
    try { el.innerHTML = LW.art.rote({ variant: v, state: "unfolding", label: "" }); } catch (e) { return; }
    if (el.firstChild && el.firstChild.setAttribute) el.firstChild.setAttribute("data-lw-a", "1");
    art.appendChild(el);
    rote.classList.add("lw-a-unfolding");
    window.setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
      if (rote.classList) rote.classList.remove("lw-a-unfolding");
    }, 940);
  }
  /* a Set straight answer: the engine has already marked the Rote unfolded when the hit is drawn, so the
     page would show before the bird opens. Keep the low bird over it until the unfold event. */
  function prefold(ev, ctx) {
    var rote = ctx.rote, art = rote.querySelector(".lw-rote-art"), el;
    if (!art || !LW.art) return;
    el = doc.createElement("span");
    el.className = "lw-a-unfold lw-a-unfold--low"; el.setAttribute("aria-hidden", "true");
    try { el.innerHTML = LW.art.rote({ variant: (ev.target || 0) % 4, state: "low", label: "" }); } catch (e) { return; }
    if (el.firstChild && el.firstChild.setAttribute) el.firstChild.setAttribute("data-lw-a", "1");
    art.appendChild(el);
    rote.classList.add("lw-a-prefold");
    window.setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
      if (rote.classList) rote.classList.remove("lw-a-prefold");
    }, 900);
  }
  function newFolds(rote, sel, n, fromEnd) {
    var list = all(rote, sel), i, k;
    for (i = 0; i < n && i < list.length; i++) { k = fromEnd ? list.length - 1 - i : i; list[k].classList.add("lw-a-new"); }
  }

  A.fight = function (ev, ctx) {
    if (!doc || !ev) return yes();
    ctx = ctx || {};
    if (!A.refresh()) return yes();
    var wait = 0, lowAt = 3, cells, i, n;
    try { if (LW.battle && LW.battle.RULES) lowAt = LW.battle.RULES.lowAt; } catch (e) {}
    try {
      switch (ev.type) {
        case "right":
          if (!ev.pending && ctx.root) { A.tickStamp(ctx.root.querySelector(".lw-stage-box")); wait = 200; }
          break;
        case "hit":
          if (ctx.rote) {
            if (ctx.rote.classList.contains("is-unfolded")) prefold(ev, ctx);
            newFolds(ctx.rote, ".lw-fold.is-off", ev.amount || 1, false);
            if (ev.hold > 0 && ev.hold <= lowAt && ev.hold + (ev.amount || 0) > lowAt) ctx.rote.classList.add("lw-a-sag");
          }
          if (ctx.figure) ctx.figure.classList.add("lw-a-strike");
          wait = 420;
          break;
        case "steady":
          if (ctx.rote) newFolds(ctx.rote, ".lw-fold.is-on", ev.amount || 1, true);
          wait = 400;
          break;
        case "recite": recite(ev, ctx); wait = 500; break;
        case "footing":
          if (ctx.footing && ev.amount < 0) {
            cells = all(ctx.footing, ".lw-meter--footing i.is-off"); n = -ev.amount;
            for (i = 0; i < n && i < cells.length; i++) cells[i].classList.add("lw-a-new");
          }
          wait = 480;
          break;
        case "unfold": unfold(ev, ctx); wait = 520; break;
        case "effect": case "bonus": case "shield": A.crew(ctx.crew, 680); wait = 500; break;
        case "phase": if (ctx.root) flash(ctx.root, "lw-a-phase", 1000); wait = 680; break;
        case "lost": if (ctx.root) ctx.root.classList.add("lw-a-lost"); wait = 300; break;
        default: wait = 0;
      }
    } catch (e2) {}
    return after(wait);
  };

  /* ------------------------------------------------------------------ the tide going out */
  A.tide = function (el, from, to) {
    if (!el || !A.refresh() || !LW.map || !LW.map.islandSVG || tideRunning) return yes();
    var svg = el.querySelector("svg.lw-map-svg") || el.querySelector("svg"), wrap, slide, sheet, opt, a1, a2, done = false, tier = null;
    if (!svg || !svg.animate || from === to) return yes();
    try { tier = LW.state && LW.state.profile ? LW.state.profile().tier : null; } catch (e) {}
    opt = { islandId: "saltworks", tideStage: from, motion: false };
    if (tier) opt.tier = tier;
    wrap = doc.createElement("div"); wrap.className = "lw-a-tide"; wrap.setAttribute("aria-hidden", "true"); wrap.setAttribute("inert", "");
    try {
      wrap.innerHTML = '<div class="lw-a-tide-slide"><div class="lw-a-tide-sheet">' + LW.map.islandSVG(opt) + "</div></div>";
    } catch (e3) { return yes(); }
    all(wrap, "[tabindex]").forEach(function (n) { n.setAttribute("tabindex", "-1"); });
    all(wrap, "[id]").forEach(function (n) { n.removeAttribute("id"); });
    var wasPos = el.style.position, er, sr;
    try { if (window.getComputedStyle(el).position === "static") el.style.position = "relative"; } catch (e5) {}
    er = el.getBoundingClientRect(); sr = svg.getBoundingClientRect();           /* one read, before anything is written */
    wrap.style.left = (sr.left - er.left - (el.clientLeft || 0)) + "px"; wrap.style.top = (sr.top - er.top - (el.clientTop || 0)) + "px";
    wrap.style.width = sr.width + "px"; wrap.style.height = sr.height + "px";
    el.insertBefore(wrap, el.firstChild);
    slide = wrap.firstChild; sheet = slide.firstChild;
    tideRunning = true;
    /* seven held positions, east to west: the box slides left while the old sheet inside it slides right by
       the same amount, so the old print stays put and is cut off along the tide line */
    a1 = slide.animate([{ transform: "translateX(0)" }, { transform: "translateX(-100%)" }], { duration: 1500, easing: "steps(7, end)", fill: "forwards" });
    a2 = sheet.animate([{ transform: "translateX(0)" }, { transform: "translateX(100%)" }], { duration: 1500, easing: "steps(7, end)", fill: "forwards" });
    function end() {
      if (done) return; done = true; tideRunning = false;
      try { a2.cancel(); } catch (e4) {}
      if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
      el.style.position = wasPos;
    }
    a1.onfinish = end; a1.oncancel = end;
    return after(1560).then(end);
  };

  /* ------------------------------------------------------------------ the wallet */
  function wallet() {
    var el = doc.getElementById("lw-crumbs"), shown = null, target = null, timer = null, wrote = null, born = Date.now();
    if (!el || !window.MutationObserver) return;
    function num() { var n = parseInt(el.textContent, 10); return isNaN(n) ? null : n; }
    function put(n) { wrote = String(n); shown = n; if (el.textContent !== wrote) el.textContent = wrote; }
    function step() {
      timer = null;
      if (target == null || shown == null || shown >= target) return;
      var left = target - shown;
      put(shown + Math.max(1, Math.ceil(left / 3)));
      el.classList.remove("lw-a-bump"); void el.offsetWidth; el.classList.add("lw-a-bump");
      if (shown < target) timer = window.setTimeout(step, 95);
    }
    shown = num();
    new MutationObserver(function () {
      var t = el.textContent, n;
      if (t === wrote) return;                               /* my own write */
      n = num();
      if (n == null) { shown = null; return; }
      if (timer) { window.clearTimeout(timer); timer = null; }
      if (shown != null && n > shown && n - shown <= 80 && Date.now() - born > 800 && A.enabled() && !doc.hidden) {
        target = n; wrote = String(shown); el.textContent = wrote;   /* hold the old number one frame, then count */
        timer = window.setTimeout(step, 60);
      } else { shown = n; target = n; wrote = null; }
    }).observe(el, { childList: true, characterData: true, subtree: true });
  }

  /* ------------------------------------------------------------------ start */
  if (doc) {
    A.refresh();
    doc.addEventListener("visibilitychange", function () { root.classList.toggle("lw-anim-paused", !!doc.hidden); });
    doc.addEventListener("keydown", A.skip, true);
    doc.addEventListener("pointerdown", A.skip, true);
    try {
      var mq = window.matchMedia("(prefers-reduced-motion: reduce)");
      if (mq.addEventListener) mq.addEventListener("change", A.refresh); else if (mq.addListener) mq.addListener(A.refresh);
    } catch (e) {}
    if (window.MutationObserver) new MutationObserver(function () { A.refresh(); }).observe(root, { attributes: true, attributeFilter: ["class"] });
    if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", function () { A.refresh(); wallet(); }); else wallet();
  }
})();
