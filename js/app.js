/* Syllabite front page. No framework, no network calls, no personal data.
   Everything the student earns lives in localStorage under one key. */
(function () {
  "use strict";

  var KEY = "syllabite.v1";
  var SUBJECTS = window.SYB_SUBJECTS || [];
  var QUESTIONS = window.SYB_QUESTIONS || {};
  var $ = function (id) { return document.getElementById(id); };
  var root = document.documentElement;

  /* ---------- saved state ---------- */
  var DEFAULTS = {
    v: 1, crumbs: 0, subjects: null, lamp: null, mat: "highlighter", owned: ["highlighter"], placed: [],
    seen: {},            // question id -> "r" (right at least once) or "w"
    right: 0, answered: 0, fixed: 0, rounds: 0, dailies: 0, perfect: 0, bought: 0,
    days: [],            // local dates with at least one answer, "2026-12-12"
    best: 0,             // longest streak so far
    early: false, late: false,
    daily: { date: null, ids: [], i: 0, score: 0, done: false },
    badges: {},          // badge id -> date earned
    self: {}, coreOnly: false,           // self-marked written questions; hide Extended-only blocks
    fid: null, name: "", friends: []   // friend-code id, nickname, snapshots friends gave you
  };
  var S = load();
  function load() {
    var s = {};
    try { s = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
    var out = JSON.parse(JSON.stringify(DEFAULTS));
    for (var k in s) if (k in out) out[k] = s[k];
    return out;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }

  /* ---------- small helpers ---------- */
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function iso(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function today() { return iso(new Date()); }
  function addDays(d, n) { var x = new Date(d); x.setDate(x.getDate() + n); return x; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
  function hash(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { return function () { seed = (seed + 0x6D2B79F5) | 0; var t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function shuffle(a, rand) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rand() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  var BYKEY = {}, QBYID = {};
  SUBJECTS.forEach(function (s) { BYKEY[s.key] = s; });
  Object.keys(QUESTIONS).forEach(function (k) { QUESTIONS[k].forEach(function (q) { q.subject = k; QBYID[q.id] = q; }); });
  function mine() { return SUBJECTS.filter(function (s) { return !S.subjects || S.subjects.indexOf(s.key) > -1; }); }
  function rightIn(key) { return (QUESTIONS[key] || []).filter(function (q) { return S.seen[q.id] === "r"; }).length; }
  function streak() {
    var d = new Date(), n = 0;
    if (S.days.indexOf(iso(d)) < 0) d = addDays(d, -1);
    while (S.days.indexOf(iso(d)) > -1) { n++; d = addDays(d, -1); }
    return n;
  }

  /* ---------- toasts ---------- */
  function toast(text) {
    var t = el("div", "toast"); t.textContent = text; $("toasts").appendChild(t);
    setTimeout(function () { t.remove(); }, 3200);
  }

  /* ---------- stickers (badges) ---------- */
  var BADGES = [
    { id: "first", name: "First bite", how: "Answer your first question", glyph: "1", shape: "circle", ink: "mat", test: function () { return S.answered >= 1; } },
    { id: "five", name: "Daily five", how: "Finish a daily five", glyph: "5", shape: "burst", ink: "pop", test: function () { return S.dailies >= 1; } },
    { id: "clean", name: "Clean sheet", how: "Get 5 out of 5 in a daily five", glyph: "5/5", shape: "ticket", ink: "card", test: function () { return S.perfect >= 1; } },
    { id: "fix", name: "Second attempt", how: "Get right a question you got wrong before", glyph: "2nd", shape: "hex", ink: "cool", test: function () { return S.fixed >= 1; } },
    { id: "s3", name: "Three in a row", how: "Revise 3 days running", glyph: "x3", shape: "shield", ink: "pop", test: function () { return S.best >= 3; } },
    { id: "s7", name: "Full week", how: "Revise 7 days running", glyph: "x7", shape: "shield", ink: "mat", test: function () { return S.best >= 7; } },
    { id: "s30", name: "Thirty days", how: "Revise 30 days running", glyph: "x30", shape: "shield", ink: "cool", test: function () { return S.best >= 30; } },
    { id: "early", name: "Before the bell", how: "Answer a question before 7 am", glyph: "6:59", shape: "square", ink: "mat", test: function () { return S.early; } },
    { id: "late", name: "Lights out", how: "Answer a question after 10 pm", glyph: "22:00", shape: "square", ink: "ink", test: function () { return S.late; } },
    { id: "wkend", name: "Weekend shift", how: "Revise on a Saturday and the Sunday after it", glyph: "S+S", shape: "circle", ink: "pop", test: function () {
        return S.days.some(function (d) { var x = new Date(d + "T12:00"); return x.getDay() === 6 && S.days.indexOf(iso(addDays(x, 1))) > -1; }); } },
    { id: "sci", name: "Triple science", how: "A right answer in Chemistry, Physics and Biology", glyph: "C P B", shape: "hex", ink: "mat", test: function () {
        return rightIn("chemistry") && rightIn("physics") && rightIn("biology"); } },
    { id: "wide", name: "Full timetable", how: "A right answer in 8 different subjects", glyph: "8", shape: "burst", ink: "cool", test: function () {
        return SUBJECTS.filter(function (s) { return rightIn(s.key); }).length >= 8; } },
    { id: "topic", name: "Closed chapter", how: "Every quick question in one topic right", glyph: "Ch.", shape: "ticket", ink: "pop", test: function () {
        return SUBJECTS.some(function (s) { return s.topics.some(function (t) {
          var ids = {}; t.lessons.forEach(function (x) { ids[x.id] = 1; });
          var qs = (QUESTIONS[s.key] || []).filter(function (q) { return ids[q.lesson]; });
          return qs.length >= 3 && qs.every(function (q) { return S.seen[q.id] === "r"; }); }); }); } },
    { id: "c100", name: "Century", how: "100 right answers", glyph: "100", shape: "circle", ink: "cool", test: function () { return S.right >= 100; } },
    { id: "c500", name: "Five hundred", how: "500 right answers", glyph: "500", shape: "burst", ink: "mat", test: function () { return S.right >= 500; } },
    { id: "shop", name: "First purchase", how: "Buy something from the bookshop", glyph: "Sold", shape: "ticket", ink: "mat", test: function () { return S.bought >= 1; } }
  ];
  var SHAPES = {
    circle: '<circle cx="50" cy="50" r="40"/>',
    hex: '<polygon points="50,7 87,28.5 87,71.5 50,93 13,71.5 13,28.5"/>',
    shield: '<path d="M50 8 86 19V52C86 72 70 86 50 93 30 86 14 72 14 52V19Z"/>',
    ticket: '<path d="M10 27H90V41A9 9 0 0 0 90 59V73H10V59A9 9 0 0 0 10 41Z"/>',
    square: '<rect x="15" y="15" width="70" height="70" rx="4"/>',
    burst: (function () { var p = []; for (var i = 0; i < 28; i++) { var r = i % 2 ? 36 : 43, a = Math.PI * i / 14; p.push((50 + r * Math.sin(a)).toFixed(1) + "," + (50 - r * Math.cos(a)).toFixed(1)); } return '<polygon points="' + p.join(" ") + '"/>'; })()
  };
  var INKS = { mat: ["var(--mat)", "var(--on)"], pop: ["var(--pop)", "var(--on)"], cool: ["var(--cool)", "var(--on-cool)"], card: ["#fffdf6", "#1b1f3b"], ink: ["#1b1f3b", "#ffd02f"] };
  function stickerSvg(b, got, i) {
    var ink = INKS[b.ink], size = b.glyph.length > 4 ? 19 : b.glyph.length > 2 ? 25 : b.glyph.length > 1 ? 34 : 46;
    var tilt = [-7, 4, -3, 8, -5, 6, -8, 3][i % 8];
    if (!got) return '<svg viewBox="0 0 100 100" aria-hidden="true"><g fill="none" stroke="var(--mute)" stroke-width="2" stroke-dasharray="5 5" opacity=".7">' + SHAPES[b.shape] + "</g></svg>";
    return '<svg viewBox="0 0 100 100" aria-hidden="true"><g transform="rotate(' + tilt + ' 50 50)">' +
      '<g fill="#fff" stroke="#fff" stroke-width="11" stroke-linejoin="round">' + SHAPES[b.shape] + "</g>" +
      '<g fill="' + ink[0] + '" stroke="#1b1f3b" stroke-width="2.5" stroke-linejoin="round">' + SHAPES[b.shape] + "</g>" +
      '<text x="50" y="50" text-anchor="middle" dominant-baseline="central" font-family="Bricolage, Arial Narrow, sans-serif" font-weight="800" font-stretch="75%" font-size="' + size + '" fill="' + ink[1] + '">' + esc(b.glyph) + "</text></g></svg>";
  }
  var fresh = {};
  function renderStickers() {
    var sheet = $("sheet"), n = 0; sheet.innerHTML = "";
    BADGES.forEach(function (b, i) {
      var got = !!S.badges[b.id]; if (got) n++;
      var d = el("div", "stk" + (got ? " got" : "") + (fresh[b.id] ? " new" : ""),
        stickerSvg(b, got, i) + "<b>" + esc(b.name) + "</b><small>" + esc(b.how) + (got ? "<span class='sr'> (earned)</span>" : "") + "</small>");
      sheet.appendChild(d);
    });
    fresh = {};
    $("stickerLine").textContent = n ? "You have " + n + " of " + BADGES.length + ". You get them for revising, and no other way."
      : "Sixteen stickers. You get them for revising, and no other way.";
  }
  function checkBadges() {
    var any = false;
    BADGES.forEach(function (b) {
      if (!S.badges[b.id] && b.test()) { S.badges[b.id] = today(); fresh[b.id] = 1; any = true; toast("New sticker: " + b.name); }
    });
    if (any) renderStickers();
  }

  /* ---------- quiz rounds ---------- */
  function pool() { var out = []; mine().forEach(function (s) { out = out.concat(QUESTIONS[s.key] || []); }); return out; }
  function pickFive(rand) {
    var all = shuffle(pool(), rand), picked = [], used = {};
    var unseen = all.filter(function (q) { return S.seen[q.id] !== "r"; });
    [unseen, all].forEach(function (list) {            // first pass: one per subject, questions not yet right
      list.forEach(function (q) { if (picked.length < 5 && !used[q.subject] && picked.indexOf(q) < 0) { picked.push(q); used[q.subject] = 1; } });
    });
    all.forEach(function (q) { if (picked.length < 5 && picked.indexOf(q) < 0) picked.push(q); });
    return picked.map(function (q) { return q.id; });
  }
  function ensureDaily() {
    var t = today();
    if (S.daily.date !== t || !S.daily.ids.length || !S.daily.ids.every(function (id) { return QBYID[id]; })) {
      S.daily = { date: t, ids: pickFive(rng(hash(t))), i: 0, score: 0, done: false };
      save();
    }
  }
  function recordAnswer(q, ok) {
    var prev = S.seen[q.id], earned = 0;
    S.answered++;
    if (ok) { if (prev !== "r") { S.right++; S.crumbs += 2; earned = 2; } if (prev === "w") S.fixed++; S.seen[q.id] = "r"; }
    else if (prev !== "r") S.seen[q.id] = "w";
    var t = today(), h = new Date().getHours();
    if (S.days.indexOf(t) < 0) S.days.push(t);
    if (h < 7) S.early = true;
    if (h >= 22) S.late = true;
    S.best = Math.max(S.best, streak());
    save(); checkBadges(); save();
    renderCrumbs(); renderWeek(); renderBooks(); renderShop(); renderFriends();
    return earned;
  }
  function subName(q) { return q.where; }
  /* round = { ids, i, score, title, daily } ; draws into box and calls done() once at the end */
  function playRound(box, round, onChange, afterHtml) {
    var q = QBYID[round.ids[round.i]];
    if (!q) { finish(); return; }
    box.innerHTML = "";
    box.appendChild(el("div", "pad-top", "<span>" + esc(round.title) + "</span><span class='num'>" + (round.i + 1) + " of " + round.ids.length + "</span>"));
    var body = el("div", "pad-body");
    body.appendChild(el("p", "q-where", esc(subName(q))));
    body.appendChild(el("p", "q-stem", esc(q.stem)));
    var opts = el("div", "opts");
    q.options.forEach(function (o, i) {
      var b = el("button", "opt", "<i>" + "ABCDEF"[i] + "</i><span>" + esc(o) + "</span>"); b.type = "button";
      b.addEventListener("click", function () { choose(i); });
      opts.appendChild(b);
    });
    body.appendChild(opts); box.appendChild(body);

    function choose(i) {
      var ok = i === q.answer;
      [].forEach.call(opts.children, function (b, j) {
        b.disabled = true;
        if (j === q.answer) b.classList.add("right"); else if (j === i) b.classList.add("wrong"); else b.classList.add("dim");
      });
      if (ok) round.score++;
      round.i++;
      round.earned = (round.earned || 0) + recordAnswer(q, ok);
      if (onChange) onChange();
      var why = el("div", "why", "<span class='hand'>" + (ok ? "Right." : "Not this time. It's " + "ABCDEF"[q.answer] + ".") + "</span>" + esc(q.why));
      body.appendChild(why);
      var foot = el("div", "pad-foot", "<span class='draft'>AI-drafted question, not yet checked by a teacher.</span>");
      var next = el("button", "btn", round.i >= round.ids.length ? "See the score" : "Next question"); next.type = "button";
      next.addEventListener("click", function () { if (round.i >= round.ids.length) finish(); else playRound(box, round, onChange, afterHtml); });
      foot.appendChild(next); body.appendChild(foot); next.focus({ preventScroll: true });
    }
    function finish() {
      var n = round.ids.length, bonus = round.daily ? 5 : 0, clean = round.daily && round.score === n;
      if (!round.paid) {
        round.paid = true; S.rounds++; S.crumbs += bonus;
        if (round.daily) { S.dailies++; if (clean) { S.perfect++; S.crumbs += 5; } }
        save(); checkBadges(); save(); renderCrumbs(); renderShop();
        if (onChange) onChange();
      }
      box.innerHTML = "";
      box.appendChild(el("div", "pad-top", "<span>" + esc(round.title) + "</span><span>Done</span>"));
      var b = el("div", "pad-body",
        "<p class='score num'>" + round.score + "<small> out of " + n + "</small></p>" +
        "<ul class='tally'><li><span>Right for the first time</span><b>+" + (round.earned || 0) + "</b></li>" + (bonus ? "<li><span>Finished the daily five</span><b>+" + bonus + "</b></li>" : "") +
        (clean ? "<li><span>No mistakes</span><b>+5</b></li>" : "") + "<li><span>Crumbs now</span><b>" + S.crumbs + "</b></li></ul>");
      var foot = el("div", "pad-foot"); b.appendChild(foot); box.appendChild(b);
      afterHtml(foot);
    }
  }
  function renderDaily() {
    ensureDaily();
    var box = $("daily");
    if (!pool().length) { box.innerHTML = "<div class='pad-top'><span>Today's five</span></div><div class='pad-body'><p>No questions loaded. Pick at least one subject under Notebooks.</p></div>"; return; }
    var d = S.daily;
    var round = { ids: d.ids, i: d.i, score: d.score, title: "Today's five", daily: true, paid: d.done, earned: d.earned || 0 };
    function sync() { d.i = round.i; d.score = round.score; d.earned = round.earned || 0; if (round.paid) d.done = true; save(); }
    function after(foot) {
      var again = el("button", "btn", "Another five"); again.type = "button";
      again.addEventListener("click", function () {
        var extra = { ids: pickFive(Math.random), i: 0, score: 0, title: "Extra five" };
        playRound(box, extra, null, after);
      });
      var a = el("a", "btn ghost", "Pick a topic instead"); a.href = "#notebooks";
      foot.appendChild(again); foot.appendChild(a);
    }
    playRound(box, round, sync, after);
  }

  /* ---------- header bits, week strip, countdown ---------- */
  function renderCrumbs() { $("crumbs").textContent = S.crumbs; }
  function renderWeek() {
    var now = new Date(), mon = addDays(now, -((now.getDay() + 6) % 7)), ol = $("week"); ol.innerHTML = "";
    "MTWTFSS".split("").forEach(function (c, i) {
      var d = iso(addDays(mon, i)), li = el("li", (S.days.indexOf(d) > -1 ? "hit " : "") + (d === today() ? "today" : ""), c);
      li.setAttribute("aria-label", ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"][i] + (S.days.indexOf(d) > -1 ? ", revised" : ""));
      ol.appendChild(li);
    });
    var n = streak();
    $("streak").textContent = n ? plural(n, "day") + " in a row" + (S.days.indexOf(today()) < 0 ? ". Answer one to keep it." : ".") : "A stamp for every day you answer something.";
  }
  function renderCount() {
    var box = $("count"), t0 = new Date(today() + "T00:00");
    var exams = mine().filter(function (s) { return s.exam; }).map(function (s) {
      return { s: s, d: new Date(s.exam.date + "T00:00") };
    }).filter(function (e) { return e.d >= t0; }).sort(function (a, b) { return a.d - b.d; });
    if (!exams.length) { box.hidden = true; return; }
    box.hidden = false;
    function fmt(d) { return d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }); }
    function left(d) { return Math.round((d - t0) / 864e5); }
    var e = exams[0];
    box.innerHTML = "<div class='days num'>" + left(e.d) + "<small>" + (left(e.d) === 1 ? "day" : "days") + "</small></div>" +
      "<p>until <b>" + esc(e.s.name) + " " + e.s.code + "</b>, " + esc(e.s.exam.paper) + ". " + fmt(e.d) + ", " + (e.s.exam.session === "AM" ? "morning" : "afternoon") + ".</p>" +
      "<ul>" + exams.slice(1, 3).map(function (x) { return "<li>" + esc(x.s.name) + " in " + left(x.d) + "</li>"; }).join("") + "</ul>" +
      "<p class='fine'>June 2027 series, zone 5 (Singapore). Check your own statement of entry.</p>";
  }

  /* ---------- notebooks ---------- */
  var ICONS = {
    chemistry: '<path d="M24 8h16M28 8v18L14 52c-2 4 0 8 5 8h26c5 0 7-4 5-8L36 26V8M20 44h24"/>',
    physics: '<path d="M4 34c7-22 13-22 20 0s13 22 20 0 9-16 16-6"/>',
    biology: '<path d="M10 54C10 26 26 10 54 10c0 28-16 44-44 44zM10 54 40 24M24 40h14M30 34V22"/>',
    maths: '<path d="M8 40l8 16L28 10h30M34 30l18 22M52 30 34 52"/>',
    cs: '<path d="M22 14 6 32l16 18M42 14l16 18-16 18M36 8 28 56"/>',
    dt: '<path d="M8 8h14v34h34v14H8zM22 20h6M22 30h6M36 42v-6M46 42v-6"/>',
    economics: '<path d="M8 6v50h50M16 16l34 32M16 48l34-32"/>',
    business: '<path d="M8 56V34h12v22M26 56V22h12v34M44 56V10h12v46M4 56h56"/>',
    literature: '<path d="M10 40c0-14 6-22 16-26v8c-5 3-7 7-7 10h7v16H10zM38 40c0-14 6-22 16-26v8c-5 3-7 7-7 10h7v16H38z"/>',
    english: '<path d="M44 8l12 12-32 32-16 4 4-16zM38 14l12 12M8 56l6-6"/>'
  };
  var picking = false;
  function renderBooks() {
    var grid = $("books"); grid.innerHTML = "";
    SUBJECTS.forEach(function (s) {
      var on = !S.subjects || S.subjects.indexOf(s.key) > -1;
      if (!on && !picking) return;
      var r = rightIn(s.key), pct = s.quick ? Math.round(100 * r / s.quick) : 0;
      var a = el("a", "book" + (on ? "" : " shelf"));
      a.href = "#" + s.key; a.dataset.k = s.key;
      a.innerHTML = "<span class='cover'><span class='pat'></span><span class='label'><b>" + esc(s.name) + "</b><small>" + s.code + " · " + esc(s.years) + "</small></span>" +
        "<svg class='ico' viewBox='0 0 64 64' aria-hidden='true'>" + ICONS[s.key] + "</svg></span>" +
        "<span class='meta'>" + s.lessons + " lessons · " + s.questions + " questions</span>" +
        "<span class='prog' role='img' aria-label='" + r + " of " + s.quick + " quick questions right'><i style='width:" + pct + "%'></i></span>" +
        "<span class='meta'>" + (r ? r + " of " + s.quick + " quick questions right" : "Not started") + "</span>";
      if (picking) {
        var b = el("button", "pick", on ? "On my desk" : "Add"); b.type = "button"; b.setAttribute("aria-pressed", on);
        b.addEventListener("click", function (ev) {
          ev.preventDefault(); ev.stopPropagation();
          var list = S.subjects || SUBJECTS.map(function (x) { return x.key; });
          var i = list.indexOf(s.key);
          if (i > -1) { if (list.length > 1) list.splice(i, 1); else toast("Keep at least one subject."); } else list.push(s.key);
          S.subjects = list.length === SUBJECTS.length ? null : list;
          save(); renderBooks(); renderCount();
        });
        a.appendChild(b);
      }
      grid.appendChild(a);
    });
  }
  $("pickBtn").addEventListener("click", function () {
    picking = !picking; this.setAttribute("aria-pressed", picking); this.textContent = picking ? "Done choosing" : "Choose my subjects";
    renderBooks();
    if (!picking) { S.daily.date = S.daily.done || S.daily.i ? S.daily.date : null; renderDaily(); }
  });

  /* ---------- open notebook: topic list, lesson pages, papers ---------- */
  var LESSON = {};      // slug -> { s: subject, t: topic, l: lesson }
  SUBJECTS.forEach(function (s) { s.topics.forEach(function (t) { t.lessons.forEach(function (l) { LESSON[l.slug] = { s: s, t: t, l: l }; }); }); });
  var loading = {}, katexReady = null;
  function loadScript(src) { return new Promise(function (ok, no) { var e = document.createElement("script"); e.src = src; e.onload = ok; e.onerror = no; document.head.appendChild(e); }); }
  function loadSubject(key) {
    if (!loading[key]) loading[key] = loadScript("data/lessons/" + key + ".js").then(function () { return window.SYB_LESSONS[key]; });
    return loading[key];
  }
  function typeset(node) {            // draws $...$ maths and \ce{} chemistry with the local KaTeX copy
    if (node.textContent.indexOf("$") < 0) return;
    if (!katexReady) {
      var css = el("link"); css.rel = "stylesheet"; css.href = "vendor/katex/katex.min.css"; document.head.appendChild(css);
      katexReady = loadScript("vendor/katex/katex.min.js").then(function () { return loadScript("vendor/katex/contrib/mhchem.min.js"); })
        .then(function () { return loadScript("vendor/katex/contrib/auto-render.min.js"); });
    }
    katexReady.then(function () {
      window.renderMathInElement(node, { delimiters: [{ left: "$$", right: "$$", display: true }, { left: "$", right: "$", display: false }], throwOnError: false });
    }, function () {});
  }
  function showPanel(focusEl) { $("panel").classList.add("open"); document.body.style.overflow = "hidden"; $("panel").scrollTop = 0; if (focusEl) focusEl.focus({ preventScroll: true }); }
  function closeBtn() { var x = el("button", "x", "Close"); x.type = "button"; x.addEventListener("click", function () { closeBook(); }); return x; }
  function closeBook(silent) {
    if (!$("panel").classList.contains("open")) return;
    $("panel").classList.remove("open"); document.body.style.overflow = "";
    if (!silent) { try { history.pushState(null, "", "#notebooks"); } catch (e) { location.hash = "notebooks"; } }
  }

  function showBook(key) {
    var s = BYKEY[key], page = $("page"), r = rightIn(key); page.innerHTML = "";
    var top = el("div", "page-top", "<div><h2 id='panelTitle'>" + esc(s.name) + "</h2><p class='facts'>Cambridge IGCSE " + s.code + ", syllabus for " + esc(s.years) +
      ". " + s.lessons + " lessons and " + s.questions + " questions. " + r + " of " + s.quick + " quick questions right.</p>" +
      "<p class='facts'><a href='#" + key + "-papers'>Past papers and more help for " + esc(s.name) + "</a></p></div>");
    var x = closeBtn(); top.appendChild(x); page.appendChild(top);
    s.topics.forEach(function (t) {
      page.appendChild(el("h3", "", "<span>" + esc(t.id) + "</span>" + esc(t.title)));
      var ul = el("ul", "subs");
      t.lessons.forEach(function (l) {
        var qs = (QUESTIONS[key] || []).filter(function (q) { return q.lesson === l.id; });
        var done = qs.length && qs.every(function (q) { return S.seen[q.id] === "r"; });
        var li = el("li"), a = el("a", "subrow" + (done ? " done" : ""),
          "<span class='id'>" + esc(l.id.slice(l.id.indexOf("-") + 1)) + "</span><span>" + esc(l.title.replace(/(^|; )\S+ /g, "$1")) + "</span>" +
          "<span class='st'>" + (done ? "Quick questions all right · " : "") + l.mins + " min · " + plural(l.q, "question") + " · " + plural(l.cards, "card") + "</span>");
        a.href = "#" + l.slug; li.appendChild(a); ul.appendChild(li);
      });
      t.missing.forEach(function (m) {
        var li = el("li"); li.appendChild(el("div", "subrow", "<span class='id'>" + esc(m.id) + "</span><span>" + esc(m.title) + "</span><span class='st'>Not written yet</span>")); ul.appendChild(li);
      });
      page.appendChild(ul);
    });
    showPanel(x);
  }

  function schemeHtml(x, levels) {
    var h = "";
    if (x.answer != null && !x.ms) h += "<p><b>Answer:</b> " + esc(x.answer) + "</p>";
    if (x.ms && x.ms.length) {
      h += "<p class='ms-h'>" + (levels ? "What a good answer covers (marked by best-fit level, so these are not tick-boxes)" : x.max ? "Mark scheme, any " + x.max + " of these" : "Mark scheme") + "</p><ul class='ms'>" +
        x.ms.map(function (m) { return "<li><span>" + m.t + "</span><b>" + m.m + "</b></li>"; }).join("") + "</ul>";
    }
    if (x.checklist) h += "<p class='ms-h'>Your drawing should show</p><ul class='tick'>" + x.checklist.map(function (c) { return "<li>" + c + "</li>"; }).join("") + "</ul>";
    if (x.accept) h += "<p class='ms-h'>Also accepted</p><ul class='tick'>" + x.accept.map(function (c) { return "<li>" + c + "</li>"; }).join("") + "</ul>";
    if (x.reject) h += "<p class='ms-h'>Not accepted</p><ul class='tick no'>" + x.reject.map(function (c) { return "<li>" + c + "</li>"; }).join("") + "</ul>";
    if (x.model) h += "<p class='ms-h'>Model answer</p><div class='model'>" + x.model + "</div>";
    return h;
  }
  function questionBlock(q, n) {
    var LEVEL = { core: "", extended: " · Extended", challenge: " · Challenge" };
    var art = el("article", "q");
    var seenTag = S.seen[q.id] === "r" || S.self[q.id] === "r" ? "<em class='got'>Got it before</em>" : "";
    art.appendChild(el("header", "", "<b>Question " + n + "</b><span>" + esc(q.style || "") + " style · " + plural(q.marks, "mark") + (LEVEL[q.level] || "") + "</span>" + seenTag));
    if (q.context) art.appendChild(el("div", "q-text", q.context));
    if (q.stem) art.appendChild(el("div", "q-text stem", q.stem));
    var out = el("div", "q-out");
    function explain(extraHtml) {
      out.innerHTML = (extraHtml || "") + (q.why ? "<p class='ms-h'>Why</p><div class='model'>" + q.why + "</div>" : "") +
        "<p class='draft'>AI-drafted question and mark scheme, not yet checked by a teacher.</p>";
      typeset(out);
    }
    if (q.type === "mcq") {
      var opts = el("div", "opts");
      q.options.forEach(function (o, i) {
        var b = el("button", "opt", "<i>" + "ABCDEF"[i] + "</i><span>" + o + "</span>"); b.type = "button";
        b.addEventListener("click", function () {
          [].forEach.call(opts.children, function (c, j) { c.disabled = true; c.classList.add(j === q.answer ? "right" : j === i ? "wrong" : "dim"); });
          recordAnswer(q, i === q.answer);
          explain("<p class='hand verdict'>" + (i === q.answer ? "Right." : "Not this time. It's " + "ABCDEF"[q.answer] + ".") + "</p>");
        });
        opts.appendChild(b);
      });
      art.appendChild(opts);
    } else if (q.type === "numeric" && q.num) {
      var row = el("div", "fr-row"), inp = el("input", "inp numin"), go = el("button", "btn", "Check my answer");
      inp.id = "a-" + q.id; inp.setAttribute("inputmode", "decimal"); inp.setAttribute("aria-label", "Your answer" + (q.num.unit ? " in " + q.num.unit : "")); inp.autocomplete = "off"; go.type = "button";
      row.appendChild(inp); if (q.num.unit) row.appendChild(el("span", "unit", esc(q.num.unit))); row.appendChild(go); art.appendChild(row);
      var check = function () {
        var v = parseFloat(inp.value.replace(",", ".").replace(/[^0-9.eE+-]/g, ""));
        if (isNaN(v)) { out.innerHTML = "<p class='draft'>Type a number first.</p>"; return; }
        var ok = Math.abs(v - q.num.value) <= Math.max(+q.num.tolerance || 0, Math.abs(q.num.value) * 1e-9);
        inp.disabled = go.disabled = true; recordAnswer(q, ok);
        explain("<p class='hand verdict'>" + (ok ? "Right." : "Not this time. The answer is " + esc(q.num.value + " " + (q.num.unit || "")) + ".") + "</p>" + schemeHtml(q));
      };
      go.addEventListener("click", check); inp.addEventListener("keydown", function (e) { if (e.key === "Enter") check(); });
    } else {
      var slots = [];
      if (q.parts) q.parts.forEach(function (p) {
        var d = el("div", "part", "<div class='q-text'><b class='lab'>(" + esc(p.label) + ")</b>" + p.prompt + "<span class='pm'>[" + p.marks + "]</span></div>");
        var ta = el("textarea", "inp ans"); ta.rows = Math.min(8, 2 + p.marks); ta.setAttribute("aria-label", "Your answer to part " + p.label); d.appendChild(ta);
        var slot = el("div", "q-out"); d.appendChild(slot); slots.push([slot, p]); art.appendChild(d);
      });
      else if (q.type !== "drawing") { var ta = el("textarea", "inp ans"); ta.rows = Math.min(10, 2 + q.marks); ta.setAttribute("aria-label", "Your answer"); art.appendChild(ta); }
      else art.appendChild(el("p", "draft", "Draw this one on paper, then compare it with the checklist."));
      var bar = el("div", "fr-row"), show = el("button", "btn", "Show mark scheme"); show.type = "button"; bar.appendChild(show);
      if (q.hint) { var hb = el("button", "btn ghost", "Hint"); hb.type = "button"; hb.addEventListener("click", function () { hb.replaceWith(el("span", "note", q.hint)); typeset(bar); }); bar.appendChild(hb); }
      bar.appendChild(el("span", "note", "Answers typed here are not saved."));
      art.appendChild(bar);
      show.addEventListener("click", function () {
        slots.forEach(function (sp) { sp[0].innerHTML = schemeHtml(sp[1]); typeset(sp[0]); });
        explain(schemeHtml(q, q.levels));
        var self = el("div", "fr-row self", "<span>Mark it yourself. Did you get it?</span>");
        [["r", "Got it"], ["w", "Not yet"]].forEach(function (o) {
          var b = el("button", "btn ghost", o[1]); b.type = "button";
          b.addEventListener("click", function () { S.self[q.id] = o[0]; save(); self.innerHTML = "<span>" + (o[0] === "r" ? "Marked as got it." : "Marked as not yet. Come back to it.") + "</span>"; });
          self.appendChild(b);
        });
        out.appendChild(self); show.disabled = true;
      });
    }
    art.appendChild(out);
    return art;
  }
  function deck(cards) {
    var box = el("div", "deck"), i = 0, back = false;
    if (!cards.length) { box.innerHTML = "<p class='facts'>No flashcards for this lesson yet.</p>"; return box; }
    var card = el("button", "card"), row = el("div", "fr-row"); card.type = "button";
    var prev = el("button", "btn ghost", "Previous"), next = el("button", "btn", "Next card"), count = el("span", "note num");
    prev.type = next.type = "button";
    function draw() {
      card.innerHTML = "<small>" + (back ? "Answer" : "Question") + "</small><div>" + (back ? cards[i].b : cards[i].f) + "</div><em>" + (back ? "Tap to see the question" : "Tap to flip") + "</em>";
      card.classList.toggle("back", back); count.textContent = (i + 1) + " of " + cards.length; typeset(card);
    }
    card.addEventListener("click", function () { back = !back; draw(); });
    prev.addEventListener("click", function () { i = (i + cards.length - 1) % cards.length; back = false; draw(); });
    next.addEventListener("click", function () { i = (i + 1) % cards.length; back = false; draw(); });
    row.appendChild(prev); row.appendChild(next); row.appendChild(count); box.appendChild(card); box.appendChild(row); draw();
    return box;
  }
  function linkList(list) {
    return "<ul class='links'>" + list.map(function (r) {
      return "<li><a target='_blank' rel='noopener' href='" + esc(r.url) + "'>" + esc(r.title) + "</a><span class='kind'>" + esc(r.type || "") + "</span>" + (r.why ? "<small>" + esc(r.why) + "</small>" : "") + "</li>";
    }).join("") + "</ul>";
  }
  function helpHtml(links, tid, subId) {
    if (!links) return "<p class='facts'>No links collected for this subject yet.</p>";
    var h = "", t = tid ? links.topics[tid] : null;
    var res = t ? t.res.filter(function (r) { return !r.sub || r.sub === subId; }) : [];
    if (res.length) h += "<h3 class='plain'>For this topic</h3>" + linkList(res);
    h += "<h3 class='plain'>" + (res.length ? "For the whole subject" : "Free help for this subject") + "</h3>" + linkList(links.general);
    var papers = links.papers.filter(function (p) { return !t || !t.papers.length || !p.paper || t.papers.indexOf(p.paper) > -1; });
    if (papers.length) {
      h += "<h3 class='plain'>" + (t ? "Past papers that can test this topic" : "Past papers Cambridge publishes for free") + "</h3>";
      var KIND = { "question-paper": "Question paper", "mark-scheme": "Mark scheme", "examiner-report": "Examiner report", "insert": "Insert", "confidential-instructions": "Practical instructions", "answer-sheet": "Answer sheet", "notice": "Notice" };
      links.sessions.forEach(function (ss) {
        var mine2 = papers.filter(function (p) { return p.session === ss.session; }); if (!mine2.length) return;
        var groups = {}, order = [];
        mine2.forEach(function (p) { var k = p.comp || "~"; if (!groups[k]) { groups[k] = []; order.push(k); } groups[k].push(p); });
        h += "<p class='sess'><b>" + esc(ss.session) + "</b> " + esc(ss.note || "") + "</p><ul class='papers'>" + order.map(function (k) {
          return "<li><span>" + (k === "~" ? "Whole series" : "Paper " + esc(k)) + "</span><span>" + groups[k].map(function (p) {
            return "<a target='_blank' rel='noopener' href='" + esc(p.url) + "'>" + (KIND[p.kind] || esc(p.kind)) + "</a>"; }).join("") + "</span></li>";
        }).join("") + "</ul>";
      });
    }
    if (t && t.tip) h += "<p class='facts'>" + esc(t.tip) + "</p>";
    h += "<p class='facts'>" + esc(links.archive || "") + " Every link opens the publisher's own site in a new tab. Links last checked " + esc(links.checked || "") + ".</p>";
    return h;
  }
  function showPapers(key) {
    var s = BYKEY[key], page = $("page"); page.innerHTML = "";
    var top = el("div", "page-top", "<div><p class='crumbline'><a href='#" + key + "'>Back to " + esc(s.name) + " topics</a></p><h2 id='panelTitle'>Past papers and help</h2><p class='facts'>" + esc(s.name) + " " + s.code + "</p></div>");
    var x = closeBtn(); top.appendChild(x); page.appendChild(top);
    var body = el("div", "notes", "<p class='facts'>Opening the list.</p>"); page.appendChild(body); showPanel(x);
    loadSubject(key).then(function (L) { body.innerHTML = helpHtml(L.links, null, null); }, function () { body.innerHTML = "<p>Could not load this subject's links. Check your connection and try again.</p>"; });
  }
  function showLesson(slug) {
    var ref = LESSON[slug], s = ref.s, l = ref.l, page = $("page"); page.innerHTML = "";
    var top = el("div", "page-top", "<div><p class='crumbline'><a href='#" + s.key + "'>Back to " + esc(s.name) + " topics</a> · " + esc(ref.t.id + " " + ref.t.title) + "</p>" +
      "<h2 id='panelTitle' class='lesson-h'>" + esc(l.title) + "</h2><p class='facts'>About " + l.mins + " minutes. " +
      (l.status === "draft-ai" ? "AI-drafted and not yet checked by a teacher, so check anything that looks off against the syllabus." : "Checked by a teacher.") + "</p></div>");
    var x = closeBtn(); top.appendChild(x); page.appendChild(top);
    var tabs = el("div", "ltabs"), pane = el("div", "pane", "<p class='facts'>Opening the lesson.</p>"); tabs.setAttribute("role", "tablist");
    page.appendChild(tabs); page.appendChild(pane); showPanel(x);
    loadSubject(s.key).then(function (L) {
      var d = L.lessons[l.id], views = [
        ["Notes", function () {
          var box = el("div", "notes" + (S.coreOnly ? " core-only" : ""));
          if (d.flags.length) box.appendChild(el("div", "flag", "<b>Still to be checked by a person:</b><ul>" + d.flags.map(function (f) { return "<li>" + esc(f) + "</li>"; }).join("") + "</ul>"));
          if (d.year) box.appendChild(el("p", "facts", "Set text for exams in " + esc(d.year) + " only."));
          if (d.ext) {
            var tg = el("button", "btn ghost", ""); tg.type = "button";
            var lab = function () { tg.textContent = S.coreOnly ? "Show Extended-only parts" : "Hide Extended-only parts (I take Core)"; tg.setAttribute("aria-pressed", S.coreOnly); };
            tg.addEventListener("click", function () { S.coreOnly = !S.coreOnly; save(); box.classList.toggle("core-only", S.coreOnly); lab(); }); lab(); box.appendChild(tg);
          }
          box.appendChild(el("div", "", d.html));
          box.appendChild(el("p", "facts report", "Spotted a mistake? <a target='_blank' rel='noopener' href='https://github.com/PENGUINPLAZE/syllabite/issues/new?title=" + encodeURIComponent("Problem in " + l.id) + "'>Report a problem with " + esc(l.id) + "</a> (opens GitHub, which needs a GitHub account)."));
          return box; }],
        ["Practice (" + d.qs.length + ")", function () {
          var box = el("div", "practice");
          if (!d.qs.length) box.innerHTML = "<p class='facts'>No questions for this lesson yet.</p>";
          d.qs.forEach(function (q, i) { box.appendChild(questionBlock(q, i + 1)); });
          return box; }],
        ["Flashcards (" + d.cards.length + ")", function () { return deck(d.cards); }],
        ["Papers and help", function () { return el("div", "notes", helpHtml(L.links, ref.t.id, l.id.slice(l.id.indexOf("-") + 1))); }]
      ];
      views.forEach(function (v, i) {
        var b = el("button", "ltab", esc(v[0])); b.type = "button"; b.setAttribute("role", "tab");
        b.addEventListener("click", function () {
          [].forEach.call(tabs.children, function (c) { c.setAttribute("aria-selected", c === b); });
          pane.innerHTML = ""; var node = v[1](); pane.appendChild(node); typeset(node);
        });
        tabs.appendChild(b); if (!i) b.click();
      });
    }, function () { pane.innerHTML = "<p>Could not load this lesson. Check your connection and try again.</p>"; });
  }
  function route() {
    var k = location.hash.slice(1);
    if (BYKEY[k]) showBook(k);
    else if (LESSON[k]) showLesson(k);
    else if (/-papers$/.test(k) && BYKEY[k.slice(0, -7)]) showPapers(k.slice(0, -7));
    else closeBook(true);
  }
  window.addEventListener("hashchange", route);
  $("panel").addEventListener("click", function (e) { if (e.target === this) closeBook(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) closeBook(); });

  /* ---------- bookshop ---------- */
  var MATS = [
    { id: "highlighter", name: "Highlighter", blurb: "The one you start with.", price: 0, c: ["#ffd02f", "#ff6f96", "#2f55e6"] },
    { id: "kaya", name: "Kaya toast", blurb: "Pandan green, toast and kopi brown.", price: 40, c: ["#bcd66a", "#f0a645", "#6b3d1e"] },
    { id: "bandung", name: "Bandung", blurb: "Rose syrup and milk, all pink.", price: 40, c: ["#ffb5c9", "#ff5c8d", "#8a1f4b"] },
    { id: "milo", name: "Milo dinosaur", blurb: "Tin green with a heap of powder on top.", price: 60, c: ["#83cc72", "#f4c552", "#5b3a1e"] },
    { id: "circle", name: "Circle Line", blurb: "Orange line, with a change at Downtown blue.", price: 60, c: ["#fa9e0d", "#ff7558", "#005ec4"] },
    { id: "pasar", name: "Pasar malam", blurb: "Night-market neon. Best with the lamp off.", price: 90, c: ["#8ef0d2", "#ff84dc", "#5a35e0"] }
  ];
  var K = "stroke='#1b1f3b' stroke-width='2.5' stroke-linejoin='round' stroke-linecap='round'";
  var THINGS = [
    { id: "gems", name: "Iced gems", blurb: "Three, because nobody eats one.", price: 15, svg:
      "<g " + K + "><circle cx='24' cy='62' r='13' fill='#e9c58c'/><circle cx='52' cy='64' r='13' fill='#e9c58c'/><circle cx='39' cy='42' r='13' fill='#e9c58c'/>" +
      "<path d='M17 60q3-9 7-3 4-6 7 3-3 6-7 5-4 1-7-5z' fill='#ff6f96'/><path d='M45 62q3-9 7-3 4-6 7 3-3 6-7 5-4 1-7-5z' fill='#8ef0d2'/><path d='M32 40q3-9 7-3 4-6 7 3-3 6-7 5-4 1-7-5z' fill='#ffd02f'/></g>" },
    { id: "kopi", name: "Kopi in a bag", blurb: "Takeaway, with the pink string.", price: 20, svg:
      "<g " + K + "><path d='M40 30C30 6 54 4 44 30' fill='none' stroke='#ff6f96' stroke-width='3'/><path d='M50 8 43 52' stroke-width='4' stroke='#ff6f96'/>" +
      "<path d='M27 30h26l8 36q-21 9-42 0z' fill='#fffdf6'/><path d='M23.500 48h33l4.500 18q-21 9-42 0z' fill='#7a4a26'/><path d='M32 30q8 5 16 0' fill='none'/></g>" },
    { id: "lapis", name: "Kueh lapis", blurb: "Peel it layer by layer or you are doing it wrong.", price: 25, svg:
      "<g " + K + "><rect x='14' y='30' width='52' height='42' rx='4' fill='#fffdf6'/><path d='M14 37h52M14 51h52M14 65h52' stroke='#ff6f96' stroke-width='6' stroke-linecap='butt'/>" +
      "<path d='M14 44h52M14 58h52' stroke='#83cc72' stroke-width='6' stroke-linecap='butt'/><rect x='14' y='30' width='52' height='42' rx='4' fill='none'/></g>" },
    { id: "plant", name: "Money plant", blurb: "Survives anything, including exam season.", price: 30, svg:
      "<g " + K + "><path d='M40 50V26M40 40C30 38 24 30 24 20c10 0 16 8 16 20zM40 34c2-12 10-18 20-18 0 12-8 18-20 18zM40 48c-12 2-18-4-22-10 10-4 18 0 22 10z' fill='#83cc72'/>" +
      "<path d='M26 50h28l-4 22H30z' fill='#ff6f96'/><path d='M24 50h32' stroke-width='5'/></g>" },
    { id: "boba", name: "Bubble tea", blurb: "Zero percent sugar. Sure.", price: 35, svg:
      "<g " + K + "><path d='M48 6 41 60' stroke-width='6' stroke='#2f55e6'/><path d='M22 24h36l-5 48H27z' fill='#ecd0a8'/><path d='M20 24h40' stroke-width='5'/>" +
      "<g fill='#1b1f3b' stroke='none'><circle cx='32' cy='65' r='3.500'/><circle cx='41' cy='66' r='3.500'/><circle cx='49' cy='64' r='3.500'/><circle cx='36' cy='58' r='3.500'/><circle cx='45' cy='57' r='3.500'/></g></g>" },
    { id: "angku", name: "Ang ku kueh", blurb: "Red tortoise cake on its banana leaf.", price: 45, svg:
      "<g " + K + "><ellipse cx='40' cy='60' rx='30' ry='13' fill='#83cc72'/><ellipse cx='40' cy='54' rx='21' ry='15' fill='#f0452f'/>" +
      "<path d='M40 42v24M28 48q12 8 24 0M27 59q13-8 26 0' fill='none' stroke-width='2'/></g>" }
  ];
  function thingSvg(t) { return "<svg viewBox='0 0 80 80' aria-hidden='true'>" + t.svg.replace(/\.500/g, ".5") + "</svg>"; }
  function buy(item, isMat) {
    if (S.crumbs < item.price) return;
    S.crumbs -= item.price; S.owned.push(item.id); S.bought++;
    if (isMat) setMat(item.id); else S.placed.push(item.id);
    save(); toast("Bought: " + item.name); checkBadges(); save();
    renderCrumbs(); renderShop(); renderThings();
  }
  function setMat(id) { S.mat = id; if (id === "highlighter") delete root.dataset.mat; else root.dataset.mat = id; save(); renderFriends(); }
  function buyBtn(item, isMat) {
    var own = S.owned.indexOf(item.id) > -1, b = el("button", "buy"); b.type = "button";
    if (own && isMat) {
      var on = S.mat === item.id; b.className = "buy own"; b.textContent = on ? "On the desk" : "Use"; b.setAttribute("aria-pressed", on);
      b.addEventListener("click", function () { setMat(item.id); renderShop(); });
    } else if (own) {
      var out = S.placed.indexOf(item.id) > -1; b.className = "buy own"; b.textContent = out ? "Put away" : "Put on desk"; b.setAttribute("aria-pressed", out);
      b.addEventListener("click", function () { if (out) S.placed.splice(S.placed.indexOf(item.id), 1); else S.placed.push(item.id); save(); renderShop(); renderThings(); });
    } else if (S.crumbs >= item.price) {
      b.textContent = "Buy for " + item.price; b.addEventListener("click", function () { buy(item, isMat); });
    } else { b.disabled = true; b.textContent = (item.price - S.crumbs) + " more to go"; b.title = "Costs " + plural(item.price, "crumb"); }
    return b;
  }
  function renderShop() {
    var m = $("mats"); m.innerHTML = "";
    MATS.forEach(function (t) {
      var row = el("div", "matrow" + (S.mat === t.id ? " on" : ""),
        "<div class='sw' style='background:" + t.c[0] + "'><i style='left:9px;background:" + t.c[1] + "'></i><i style='left:24px;background:" + t.c[2] + "'></i></div>" +
        "<div><b>" + esc(t.name) + "</b><small>" + esc(t.blurb) + (t.price && S.owned.indexOf(t.id) < 0 ? " " + t.price + " crumbs." : "") + "</small></div>");
      row.appendChild(buyBtn(t, true)); m.appendChild(row);
    });
    var sh = $("shelf"); sh.innerHTML = "";
    THINGS.forEach(function (t) {
      var d = el("div", "item", "<div class='stand'>" + thingSvg(t) + "</div><b>" + esc(t.name) + "</b><small>" + esc(t.blurb) + "</small>");
      d.appendChild(buyBtn(t, false)); sh.appendChild(d);
    });
  }
  function renderThings() {
    $("things").innerHTML = THINGS.filter(function (t) { return S.placed.indexOf(t.id) > -1; }).map(thingSvg).join("");
  }


  /* ---------- friend codes and the PIN link ----------
     No server. A friend code is a small readable snapshot. A move link is the whole saved
     state, compressed, then encrypted with a key stretched from the PIN (PBKDF2 + AES-GCM).
     Both use base32 so they survive being a plain #name in a link. */
  var B32 = "abcdefghijklmnopqrstuvwxyz234567";
  function b32(bytes) { var out = "", bits = 0, v = 0; for (var i = 0; i < bytes.length; i++) { v = (v << 8) | bytes[i]; bits += 8; while (bits >= 5) { out += B32[(v >>> (bits - 5)) & 31]; bits -= 5; } } if (bits) out += B32[(v << (5 - bits)) & 31]; return out; }
  function unb32(str) { var out = [], bits = 0, v = 0; for (var i = 0; i < str.length; i++) { var n = B32.indexOf(str[i]); if (n < 0) throw new Error("bad"); v = ((v << 5) | n) & 0xfff; bits += 5; if (bits >= 8) { out.push((v >>> (bits - 8)) & 255); bits -= 8; } } return new Uint8Array(out); }
  function clean(text, prefix) { var t = String(text).trim().toLowerCase(); var i = t.lastIndexOf(prefix); if (i < 0) return null; return t.slice(i + prefix.length).replace(/[^a-z2-7]/g, ""); }
  function pageUrl() { return location.href.split("#")[0]; }
  function copy(text, note) {
    var ok = function () { toast("Copied"); }, no = function () { if (note) note.textContent = "Copying is blocked here. Select the text and copy it by hand."; };
    try { navigator.clipboard.writeText(text).then(ok, no); } catch (e) { no(); }
  }
  if (!S.fid) { var r = new Uint8Array(5); (window.crypto || {}).getRandomValues ? crypto.getRandomValues(r) : r.forEach(function (_, i) { r[i] = Math.random() * 256; }); S.fid = b32(r); save(); }

  function myCode() {
    var mask = 0; BADGES.forEach(function (b, i) { if (S.badges[b.id]) mask |= 1 << i; });
    var arr = [1, S.fid, S.name || "", S.crumbs, streak(), S.best, S.right, mask, S.mat, today()];
    return "syb-" + b32(new TextEncoder().encode(JSON.stringify(arr)));
  }
  function readFriend(text) {
    var body = clean(text, "friend-") || clean(text, "syb-"); if (!body) return null;
    try {
      var a = JSON.parse(new TextDecoder().decode(unb32(body)));
      if (!Array.isArray(a) || a[0] !== 1 || typeof a[1] !== "string") return null;
      return { fid: a[1].slice(0, 12), name: String(a[2]).slice(0, 16), crumbs: +a[3] || 0, streak: +a[4] || 0, best: +a[5] || 0, right: +a[6] || 0, mask: a[7] | 0,
        mat: MATS.some(function (m) { return m.id === a[8]; }) ? a[8] : "highlighter", date: /^\d{4}-\d\d-\d\d$/.test(a[9]) ? a[9] : today() };
    } catch (e) { return null; }
  }
  function addFriend(text) {
    var f = readFriend(text);
    if (!f) return "That is not a friend code. Ask them to copy it again.";
    if (f.fid === S.fid) return "That is your own code.";
    var i = -1; S.friends.forEach(function (x, j) { if (x.fid === f.fid) i = j; });
    if (i > -1) S.friends[i] = f; else S.friends.push(f);
    save(); renderFriends();
    return (i > -1 ? "Updated " : "Added ") + (f.name || "your friend") + ".";
  }
  function renderFriends() {
    $("myCode").value = myCode();
    if (document.activeElement !== $("nick")) $("nick").value = S.name;
    var box = $("frList"); box.innerHTML = ""; $("frEmpty").hidden = S.friends.length > 0;
    S.friends.forEach(function (f, n) {
      var mat = MATS.filter(function (m) { return m.id === f.mat; })[0] || MATS[0];
      var got = BADGES.filter(function (b, i) { return f.mask & (1 << i); });
      var when = new Date(f.date + "T12:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" });
      var d = el("div", "friend", "<div class='friend-top' style='background:" + mat.c[0] + "'><b>" + esc(f.name || "No nickname") + "</b><small>as of " + when + ", " + esc(mat.name) + " mat</small></div>" +
        "<div class='friend-body'><dl><div><dt>Day streak</dt><dd>" + f.streak + "</dd></div><div><dt>Best streak</dt><dd>" + f.best + "</dd></div><div><dt>Right answers</dt><dd>" + f.right + "</dd></div><div><dt>Crumbs</dt><dd>" + f.crumbs + "</dd></div></dl>" +
        "<div class='mini' role='img' aria-label='" + plural(got.length, "sticker") + "'>" + (got.length ? got.map(function (b) { return stickerSvg(b, true, BADGES.indexOf(b)); }).join("") : "<span>No stickers yet.</span>") + "</div></div>");
      var rm = el("button", "", "Remove"); rm.type = "button";
      rm.addEventListener("click", function () { S.friends.splice(n, 1); save(); renderFriends(); });
      d.lastChild.appendChild(rm); box.appendChild(d);
    });
  }
  $("nick").addEventListener("input", function () { S.name = this.value.replace(/[<>]/g, "").slice(0, 16); save(); $("myCode").value = myCode(); });
  $("copyCode").addEventListener("click", function () { copy(myCode(), null); });
  $("copyLink").addEventListener("click", function () { copy(pageUrl() + "#friend-" + myCode().slice(4), null); });
  $("addBtn").addEventListener("click", function () { $("addNote").textContent = addFriend($("addCode").value); $("addCode").value = ""; });

  function pump(bytes, stream) { return new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer().then(function (b) { return new Uint8Array(b); }); }
  function keyFrom(pin, salt) {
    return crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveKey"]).then(function (k) {
      return crypto.subtle.deriveKey({ name: "PBKDF2", salt: salt, iterations: 250000, hash: "SHA-256" }, k, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
    });
  }
  function makeMove(pin) {
    var raw = new TextEncoder().encode(JSON.stringify(S)), salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    return pump(raw, new CompressionStream("deflate-raw")).then(function (z) {
      return keyFrom(pin, salt).then(function (key) { return crypto.subtle.encrypt({ name: "AES-GCM", iv: iv }, key, z); }).then(function (ct) {
        var out = new Uint8Array(28 + ct.byteLength); out.set(salt, 0); out.set(iv, 16); out.set(new Uint8Array(ct), 28);
        return "move-" + b32(out);
      });
    });
  }
  function openMove(text, pin) {
    var body = clean(text, "move-"); if (!body) return Promise.reject(new Error("shape"));
    var all = unb32(body);
    return keyFrom(pin, all.slice(0, 16)).then(function (key) { return crypto.subtle.decrypt({ name: "AES-GCM", iv: all.slice(16, 28) }, key, all.slice(28)); })
      .then(function (z) { return pump(new Uint8Array(z), new DecompressionStream("deflate-raw")); })
      .then(function (raw) { var o = JSON.parse(new TextDecoder().decode(raw)); if (!o || o.v !== 1) throw new Error("shape"); return o; });
  }
  var canMove = !!(window.crypto && crypto.subtle && window.CompressionStream);
  function pinOk(p) { return /^\d{4,8}$/.test(p); }
  $("mkMove").addEventListener("click", function () {
    var pin = $("pinOut").value.trim(), note = $("mkNote");
    if (!canMove) { note.textContent = "This browser cannot make an encrypted link. Try a current Chrome, Safari, Edge or Firefox over https."; return; }
    if (!pinOk(pin)) { note.textContent = "The PIN needs 4 to 8 digits."; return; }
    note.textContent = "Locking it up.";
    makeMove(pin).then(function (code) {
      $("moveOut").value = pageUrl() + "#" + code; $("moveOut").hidden = false; $("copyMove").hidden = false;
      note.textContent = "Made just now. It is a copy from this moment, so make a new one after you revise more.";
    }, function () { note.textContent = "Could not make the link in this browser."; });
  });
  $("copyMove").addEventListener("click", function () { copy($("moveOut").value, $("mkNote")); });
  var moveArmed = null;
  $("doMove").addEventListener("click", function () {
    var note = $("inNote"), text = $("moveIn").value, pin = $("pinIn").value.trim(), btn = this;
    if (!canMove) { note.textContent = "This browser cannot open an encrypted link."; return; }
    if (moveArmed && moveArmed.text === text) {
      try { localStorage.setItem(KEY, JSON.stringify(moveArmed.data)); } catch (e) { note.textContent = "This browser would not save it."; return; }
      location.hash = "desk"; location.reload(); return;
    }
    if (!pinOk(pin)) { note.textContent = "Type the PIN that was chosen when the link was made."; return; }
    note.textContent = "Checking the PIN.";
    openMove(text, pin).then(function (data) {
      moveArmed = { text: text, data: data }; btn.textContent = "Replace what is saved here";
      note.textContent = "PIN is right. The link holds " + plural(data.crumbs || 0, "crumb") + ", " + plural(Object.keys(data.badges || {}).length, "sticker") + " and " + plural(data.right || 0, "right answer") + ". This device has " + plural(S.crumbs, "crumb") + ". Tap again to replace.";
    }, function (e) { note.textContent = e && e.message === "shape" ? "That does not look like a move link. Paste the whole thing." : "Wrong PIN, or the link got cut off when it was copied."; });
  });
  $("moveIn").addEventListener("input", function () { moveArmed = null; $("doMove").textContent = "Load it"; });
  function linkIn() {
    var h = location.hash.slice(1);
    if (h.indexOf("friend-") === 0) { toast(addFriend(h)); try { history.replaceState(null, "", "#friends"); } catch (e) {} $("friends").scrollIntoView(); }
    else if (h.indexOf("move-") === 0) { $("moveIn").value = h; try { history.replaceState(null, "", "#friends"); } catch (e) {} $("pinIn").scrollIntoView({ block: "center" }); $("pinIn").focus(); $("inNote").textContent = "Link found. Type its PIN and press Load it."; }
  }
  window.addEventListener("hashchange", linkIn);

  /* ---------- lamp, wipe ---------- */
  function renderLamp() { $("lamp").setAttribute("aria-pressed", root.dataset.lamp !== "off"); $("lamp").title = root.dataset.lamp === "off" ? "Turn the lamp on (light mode)" : "Turn the lamp off (dark mode)"; }
  $("lamp").addEventListener("click", function () { S.lamp = root.dataset.lamp === "off" ? "on" : "off"; root.dataset.lamp = S.lamp; save(); renderLamp(); });
  var armed = false;
  $("wipe").addEventListener("click", function () {
    if (!armed) { armed = true; this.textContent = "Tap again to delete all crumbs, stickers and progress"; var b = this; setTimeout(function () { armed = false; b.textContent = "Delete everything saved on this device"; }, 5000); return; }
    try { localStorage.removeItem(KEY); } catch (e) {}
    location.hash = ""; location.reload();
  });

  /* ---------- go ---------- */
  renderLamp(); renderCrumbs(); renderWeek(); renderCount(); renderThings();
  renderBooks(); renderStickers(); renderShop(); renderDaily(); renderFriends();
  checkBadges(); route(); linkIn();
})();
