/* Low Water: the quest tracker  (window.LW.quests)                         Owner: UI worker
 * ------------------------------------------------------------------------------------------------
 * Reads LW.data.quests and keeps each quest's record in the save's flags, as bible/07-quests.md
 * section 3 lays out. No DOM. Needs LW.state, LW.battle (moveFor) and LW.data.world.
 *
 * Record, flag "quest.<id>":  { st: "hand" | "back" | "done", step, n, m, seen, seen2, dates, since,
 *                               stepSince, done }       (m and seen2 belong to a step's orElse)
 * Other flags: "quest.last.<stop>" (date of the last finished fight there), "quest.read.<stop>" (date
 * the notes were last opened), "quest.board" ({ date, jobs: [{ id, step, n, m, seen, seen2, dates,
 * done, point, stop, stepSince }] }), "world.sw.*" (a quest's change, set on completion).
 *
 * THE FIVE CALLS
 *   onAnswer(question, outcome, out, move)   straight after LW.state.recordAnswer returned `out`
 *   onBattle(result)                         straight after LW.state.finishBattle(result)
 *   onTalk(who, at)                          a conversation with character `who` opens at place `at`
 *   check() -> { done: [quest], started: [quest], jobs: [job] }   pays rewards for anything finished
 *   board(today) -> [{ job, rec, target }]   today's two jobs (dealt on the first call each day)
 * ALSO
 *   onNotes(stop)                            the notes at a stop were opened (for `fresh` steps)
 *   get(id) -> quest | job                   rec(id) -> the record or null
 *   all() -> [quest]   slice quests this save may see (tier)
 *   inHand() -> [quest]   main line first       mainNow() -> quest | null (the current main quest)
 *   offered() -> [quest]  side quests whose requires hold and whose giver is themselves
 *   offeredAt(placeId) -> [quest]              state(id) -> "none" | "hand" | "back" | "done"
 *   canTake() -> bool     take(id) -> bool     putBack(id)
 *   progress(quest) -> [{ text, done, current, n, goal, days, daysGoal, alt }]   one per step
 *   stepLine(quest) -> the current step's line with its count, for the board and fight cards
 *   affects(quest, { stop, chorus }) -> bool  can a fight there move the quest's current step
 *   snapshot() / moved(snapshot) -> [{ quest, line }]   what changed during a fight
 *   changesAt(placeId) -> [strings]           `change` lines switched on at that place
 *   limit                                     side quests in hand at once (rules.sideInHand)
 */
(function () {
  "use strict";
  var LW = window.LW = window.LW || {};
  function S() { return LW.state; }
  function D() { return (LW.data && LW.data.quests) || { main: [], side: [], board: [], rules: {} }; }
  function world() { return LW.data.world.islands.saltworks; }

  function get(id) {
    var d = D(), lists = [d.main, d.side, d.board];
    for (var i = 0; i < 3; i++) for (var k = 0; k < lists[i].length; k++) if (lists[i][k].id === id) return lists[i][k];
    return null;
  }
  function isMain(q) { return D().main.indexOf(q) >= 0; }
  function rec(id) { var r = S().getFlag("quest." + id, null); return r && typeof r === "object" ? r : null; }
  function put(id, r) { S().setFlag("quest." + id, r); }
  function state(id) { var r = rec(id); return r ? r.st : "none"; }
  function visible(q) { return q.slice && (q.tier !== "extended" || S().profile().supplement); }
  function all() { return D().main.concat(D().side).filter(visible); }

  function districtOfChorus(chorusId) {
    var ds = world().districts;
    for (var i = 0; i < ds.length; i++) if (ds[i].chorus && ds[i].chorus.id === chorusId) return ds[i];
    return null;
  }
  function districtOfStop(sub) {
    var ds = world().districts;
    for (var i = 0; i < ds.length; i++) if (ds[i].subs.indexOf(sub) >= 0) return ds[i];
    return null;
  }
  function condition(c) {
    var st = S();
    if (c.cleared) return st.isCleared(c.cleared);
    if (c.chorus) { var d = districtOfChorus(c.chorus); return !!d && st.chorusBeaten(d.id); }
    if (c.quest) return state(c.quest) === "done";
    return true;
  }
  function requiresHold(q) { return (q.requires || []).every(condition); }
  function giverClear(q) { return !LW.events || LW.events.personClear(q.giver); }

  /* ---- steps ---- */
  function stepStop(step, r) { return (step.stop === "weakest" || step.stop === "stalest") ? r.stop : step.stop; }
  function stepPoint(step, r) { return step.point === "weakest" ? r.point : step.point; }
  function readMet(step, r) {            /* steps met by reading the save; null for counted steps */
    var st = S(), stop = stepStop(step, r);
    switch (step.type) {
      case "clear":
        if (step.chorus) { var d = districtOfChorus(step.chorus); return !!d && st.chorusBeaten(d.id); }
        return st.isCleared(stop);
      case "master": return st.isMastered(stop);
      case "pages":
        var pts = st.stopPoints(stop).filter(function (p) { return p.inScope; });
        return pts.length > 0 && pts.every(function (p) { return p.page; });
      case "notes":
        if (!step.fresh) return !!st.stop(stop).notes;
        var read = st.getFlag("quest.read." + stop, null);
        return !!read && read >= (r.stepSince || r.since || "");
      case "set-straight": var h = st.history(step.question); return !!h && h.r >= 1;
    }
    return null;
  }
  function countedMet(step, n, dates) {
    if (step.type === "right") return n >= step.n && (!step.days || (dates || []).length >= step.days);
    if (step.type === "retry" || step.type === "stray") return n >= step.n;
    if (step.type === "win" || step.type === "talk") return n >= 1;
    return false;
  }
  function stepMet(step, r) {
    var m = readMet(step, r);
    if (m !== null) return m;
    if (countedMet(step, r.n || 0, r.dates)) return true;
    if (step.orElse) {
      var o = readMet(step.orElse, r);
      if (o !== null) return o;
      return countedMet(step.orElse, r.m || 0, r.dates2);
    }
    return false;
  }
  function clearStep(r) {
    r.n = 0; r.m = 0; r.seen = {}; r.seen2 = {}; r.dates = []; r.dates2 = []; r.stepSince = S().today();
  }
  function fits(step, r, q, move) {
    var stop = stepStop(step, r), point = stepPoint(step, r);
    if (point && (q.points || []).indexOf(point) < 0) return false;
    if (stop && q.stop !== stop) return false;
    if (step.district) { var d = districtOfStop(q.stop); if (!d || d.id !== step.district) return false; }
    if (step.move && step.move !== move) return false;
    return true;
  }
  /* one answer against one step; `alt` true = the step is an orElse (uses m, seen2, dates2) */
  function answerStep(step, r, q, outcome, out, move, alt, before) {
    if (outcome !== "right") return false;
    var today = S().today(), nKey = alt ? "m" : "n", seenKey = alt ? "seen2" : "seen", dKey = alt ? "dates2" : "dates";
    r[seenKey] = r[seenKey] || {}; r[dKey] = r[dKey] || [];
    if (step.type === "right") {
      if (!fits(step, r, q, move) || r[seenKey][q.id] === today) return false;
    } else if (step.type === "retry") {
      if (!before || !(before.w >= 1) || r[seenKey][q.id]) return false;
      if (step.stop && q.stop !== stepStop(step, r)) return false;
    } else if (step.type === "stray") {
      if (!(out && (out.settled || (out.due && out.due.step >= 1)))) return false;
      if (step.stop && q.stop !== stepStop(step, r)) return false;
    } else return false;
    r[nKey] = (r[nKey] || 0) + 1; r[seenKey][q.id] = today;
    if (r[dKey].indexOf(today) < 0) r[dKey].push(today);
    return true;
  }
  function battleStep(step, r, result) {
    if (step.type !== "win") return false;
    if (result.kind !== "stop" || !result.won) return false;
    var stop = stepStop(step, r);
    if (stop && result.stop !== stop) return false;
    if (step.maxLost != null && result.footingLost > step.maxLost) return false;
    if (step.move) {
      var k = (result.questions || []).filter(function (x) { return x.move === step.move && x.outcome === "right"; }).length;
      if (k < (step.n || 1)) return false;
    }
    return true;
  }

  /* ---- everything being tracked now: quests in hand and today's jobs ---- */
  function tracked() {
    var out = [];
    all().forEach(function (q) { var r = rec(q.id); if (r && r.st === "hand") out.push({ q: q, r: r, save: function () { put(q.id, r); } }); });
    var b = S().getFlag("quest.board", null);
    if (b && b.date === S().today()) b.jobs.forEach(function (jr) {
      var job = get(jr.id);
      if (job && !jr.done) out.push({ q: job, r: jr, job: true, save: function () { S().setFlag("quest.board", b); } });
    });
    return out;
  }
  var beforeHistory = {};       /* question id -> history before the answer just recorded (set by remember) */
  function remember(questionId) {
    var h = S().history(questionId);
    beforeHistory[questionId] = h ? { r: h.r, w: h.w } : { r: 0, w: 0 };
  }
  function onAnswer(q, outcome, out, move) {
    if (!S().hasSlot() || !q) return;
    move = move || (LW.battle && LW.battle.moveFor(q.kind));
    var before = beforeHistory[q.id];
    if (!before) {                      /* not told beforehand: work back from the record */
      var h = S().history(q.id) || { r: 0, w: 0 };
      before = { r: h.r - (outcome === "right" ? 1 : 0), w: h.w - (outcome === "wrong" ? 1 : 0) };
    }
    delete beforeHistory[q.id];
    tracked().forEach(function (t) {
      var step = t.q.steps[t.r.step || 0];
      if (!step) return;
      var a = answerStep(step, t.r, q, outcome, out, move, false, before);
      var b = step.orElse ? answerStep(step.orElse, t.r, q, outcome, out, move, true, before) : false;
      if (a || b) t.save();
    });
  }
  function onBattle(result) {
    if (!S().hasSlot() || !result || result.kind === "tutorial") return;
    if (result.stop && result.kind === "stop") S().setFlag("quest.last." + result.stop, S().today());
    tracked().forEach(function (t) {
      var step = t.q.steps[t.r.step || 0];
      if (!step) return;
      if (battleStep(step, t.r, result)) { t.r.n = 1; t.save(); }
      else if (step.orElse && battleStep(step.orElse, t.r, result)) { t.r.m = 1; t.save(); }
    });
  }
  function onTalk(who, at) {
    if (!S().hasSlot()) return;
    tracked().forEach(function (t) {
      var step = t.q.steps[t.r.step || 0];
      if (step && step.type === "talk" && step.who === who && (!step.at || step.at === at)) { t.r.n = 1; t.save(); }
    });
  }
  function onNotes(stop) { if (S().hasSlot()) S().setFlag("quest.read." + stop, S().today()); }

  function pay(q) {
    var st = S(), rw = q.rewards || {};
    if (rw.crumbs) st.addCrumbs(rw.crumbs, rw.capped ? { capped: true } : undefined);
    (rw.items || []).forEach(function (id) { if (!st.owns(id)) st.own(id); });
    (rw.flags || []).forEach(function (f) { st.setFlag(f, st.today()); });
  }
  function startMain() {
    var started = [], main = D().main.filter(visible);
    for (var i = 0; i < main.length; i++) {
      var q = main[i], s = state(q.id);
      if (s === "done") continue;
      if (s === "none" && requiresHold(q)) {
        var r = { st: "hand", step: 0, since: S().today() }; clearStep(r); put(q.id, r); started.push(q);
      }
      /* no break: a main quest whose own requires hold starts even if an earlier one is still
         open, so "Dry the deck" (set one named bird straight) can never hold up the chapter */
    }
    return started;
  }
  function check() {
    var out = { done: [], started: [], jobs: [] };
    if (!S().hasSlot()) return out;
    out.started = startMain();
    var again = true, guard = 0;
    while (again && guard++ < 40) {
      again = false;
      tracked().forEach(function (t) {
        var steps = t.q.steps, moved = false;
        while ((t.r.step || 0) < steps.length && stepMet(steps[t.r.step || 0], t.r)) {
          t.r.step = (t.r.step || 0) + 1; clearStep(t.r); moved = true;
        }
        if ((t.r.step || 0) >= steps.length) {
          if (t.job) { t.r.done = S().today(); t.save(); pay(t.q); S().count("quest.board.done"); out.jobs.push(t.q); }
          else {
            t.r.st = "done"; t.r.done = S().today(); t.save(); pay(t.q); S().count("quest.done"); out.done.push(t.q);
            if (isMain(t.q)) { var s = startMain(); out.started = out.started.concat(s); if (s.length) again = true; }
          }
        } else if (moved) t.save();
      });
    }
    return out;
  }

  /* ---- the board ---- */
  function meanLevel(sub) {
    var pts = S().stopPoints(sub).filter(function (p) { return p.inScope && p.hasQuestions; });
    if (!pts.length) return 99;
    return pts.reduce(function (a, p) { return a + p.level; }, 0) / pts.length;
  }
  function clearedStops() { return (LW.data.lessons.order || []).filter(function (s) { return S().isCleared(s); }); }
  function targets() {
    var st = S(), stops = clearedStops(), t = { point: null, stop: null, stalest: null }, low = 99, lowMean = 99, old = "9999";
    stops.forEach(function (sub) {
      st.stopPoints(sub).forEach(function (p) {
        if (p.inScope && p.hasQuestions && p.level < low) { low = p.level; t.point = p.id; }
      });
      var m = meanLevel(sub); if (m < lowMean) { lowMean = m; t.stop = sub; }
      var last = st.getFlag("quest.last." + sub, null) || st.stop(sub).cleared || "";
      if (last < old) { old = last; t.stalest = sub; }
    });
    return t;
  }
  function jobEligible(job) {
    var st = S();
    if (!visible(job) || !requiresHold(job) || !giverClear(job)) return false;
    if (job.needs) {
      if (job.needs.strays && st.dueNow().length < job.needs.strays) return false;
      if (job.needs.wrong) {
        var h = st.playerForBattle().history || {};
        var n = Object.keys(h).filter(function (id) { return h[id].w >= 1; }).length;
        if (n < job.needs.wrong) return false;
      }
    }
    return true;
  }
  function board(today) {
    var st = S();
    if (!st.hasSlot()) return [];
    today = today || st.today();
    var b = st.getFlag("quest.board", null);
    if (!b || b.date !== today || !b.jobs.length) {      /* an empty deal is dealt again: nothing was on offer yet */
      var E = D().board.filter(jobEligible), m = E.length, jobs = [];
      if (m) {
        var epoch = (D().rules && D().rules.boardEpoch) || "2026-01-01";
        var dn = function (d) { return Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / 86400000; };
        var d = Math.max(0, dn(today) - dn(epoch)), first = d % m, picks = [E[first]];
        if (m >= 2) picks.push(E[(first + 1 + (Math.floor(d / m) % (m - 1))) % m]);
        var t = targets();
        jobs = picks.map(function (job) {
          var r = { id: job.id, step: 0, done: null, point: null, stop: null };
          job.steps.forEach(function (s) {
            if (s.point === "weakest") r.point = t.point;
            if (s.stop === "weakest") r.stop = t.stop;
            if (s.stop === "stalest") r.stop = t.stalest;
          });
          clearStep(r); r.stepSince = today; return r;
        });
      }
      b = { date: today, jobs: jobs }; st.setFlag("quest.board", b);
    }
    return b.jobs.map(function (r) {
      var job = get(r.id), L = LW.data.lessons, target = null;
      if (r.point && L.pages[r.point]) target = r.point + " " + L.pages[r.point].text;
      else if (r.stop) target = placeName(r.stop);
      return { job: job, rec: r, target: target };
    }).filter(function (x) { return x.job; });
  }
  function placeName(sub) {
    var d = districtOfStop(sub);
    if (!d) return sub;
    var s = d.stops.filter(function (x) { return x.sub === sub; })[0];
    return s ? s.place : sub;
  }

  /* ---- taking, listing ---- */
  function limit() { return (D().rules && D().rules.sideInHand) || 3; }
  function inHand() {
    var out = [];
    all().forEach(function (q) { if (state(q.id) === "hand") out.push(q); });
    return out;
  }
  function sideInHand() { return inHand().filter(function (q) { return !isMain(q); }); }
  function mainNow() { var l = D().main.filter(function (q) { return visible(q) && state(q.id) === "hand"; }); return l[l.length - 1] || null; }
  function offered() {
    return D().side.filter(function (q) {
      var s = state(q.id);
      return visible(q) && (s === "none" || s === "back") && requiresHold(q) && giverClear(q);
    });
  }
  function offeredAt(place) { return offered().filter(function (q) { return q.at === place; }); }
  function canTake() { return sideInHand().length < limit(); }
  function take(id) {
    var q = get(id);
    if (!q || isMain(q) || !canTake()) return false;
    var r = rec(id);
    if (r && r.st === "back") { r.st = "hand"; put(id, r); return true; }
    if (r) return false;
    r = { st: "hand", step: 0, since: S().today() }; clearStep(r); put(id, r);
    return true;
  }
  function putBack(id) {
    var r = rec(id), q = get(id);
    if (r && r.st === "hand" && q && !isMain(q)) { r.st = "back"; put(id, r); }
  }

  function progress(q, r) {
    r = r || rec(q.id) || { step: -1 };
    var done = r.st === "done" || !!r.done;
    return q.steps.map(function (step, i) {
      var cur = !done && i === (r.step || 0) && r.step !== -1, o = { text: step.text, done: done || i < (r.step || 0), current: cur };
      if (/weakest|stalest/.test(String(step.stop) + String(step.point))) {
        var name = step.point === "weakest" ? r.point : (r.stop ? placeName(r.stop) : null);
        if (name) o.text = step.text + " (" + name + ")";
      }
      if (cur) {
        if (step.type === "right" || step.type === "retry" || step.type === "stray") {
          o.n = Math.min(r.n || 0, step.n); o.goal = step.n;
          if (step.days) { o.days = Math.min((r.dates || []).length, step.days); o.daysGoal = step.days; }
        }
        if (step.orElse) {
          var nothing = step.type === "stray" ? S().dueNow().length === 0 && S().dueLater().length === 0 : !anyWrong();
          if (nothing || (r.m || 0) > 0) {
            o.alt = { text: step.orText || step.orElse.text, n: Math.min(r.m || 0, step.orElse.n || 1), goal: step.orElse.n || 1 };
            if (step.orElse.days) { o.alt.days = Math.min((r.dates2 || []).length, step.orElse.days); o.alt.daysGoal = step.orElse.days; }
          }
        }
        if (step.carry) o.carry = step.carry;
      }
      return o;
    });
  }
  function anyWrong() {
    var h = S().playerForBattle().history || {};
    return Object.keys(h).some(function (id) { return h[id].w >= 1; });
  }
  function countText(p) {
    var t = "";
    if (p.goal) t = p.n + " of " + p.goal;
    if (p.daysGoal) t += (t ? ", " : "") + "on " + p.days + " of " + p.daysGoal + " days";
    return t;
  }
  function stepLine(q, r) {
    var ps = progress(q, r), cur = ps.filter(function (p) { return p.current; })[0];
    if (!cur) return "";
    var c = countText(cur);
    return cur.text + (c ? " (" + c + ")" : "");
  }
  function affects(q, where, r) {
    r = r || rec(q.id);
    if (!r) return false;
    var step = q.steps[r.step || 0];
    if (!step) return false;
    function one(s) {
      if (s.type === "clear") return s.chorus ? where.chorus === s.chorus : where.stop === s.stop;
      if (s.type === "talk" || s.type === "notes" || s.type === "master" || s.type === "pages") return (s.type !== "talk" && stepStop(s, r) === where.stop && !!where.stop);
      if (s.type === "set-straight") { var qq = questionById(s.question); return !!qq && qq.stop === where.stop; }
      var stop = stepStop(s, r), point = stepPoint(s, r);
      if (stop) return stop === where.stop;
      if (point) return point.split(".").slice(0, 2).join(".") === where.stop;
      if (s.district) { var d = where.stop ? districtOfStop(where.stop) : districtOfChorus(where.chorus); return !!d && d.id === s.district; }
      return true;
    }
    return one(step) || (step.orElse ? one(step.orElse) : false);
  }
  var qIdx = null;
  function questionById(id) {
    if (!qIdx) { qIdx = {}; (LW.data.questions || []).forEach(function (q) { qIdx[q.id] = q; }); }
    return qIdx[id] || null;
  }
  function snapshot() {
    var snap = {};
    tracked().forEach(function (t) { snap[t.q.id] = JSON.stringify([t.r.step, t.r.n, t.r.m, (t.r.dates || []).length]); });
    return snap;
  }
  function moved(snap) {
    var out = [];
    tracked().forEach(function (t) {
      var now = JSON.stringify([t.r.step, t.r.n, t.r.m, (t.r.dates || []).length]);
      if (snap[t.q.id] !== undefined && snap[t.q.id] !== now) out.push({ quest: t.q, line: stepLine(t.q, t.r) });
    });
    return out;
  }
  function changesAt(place) {
    var out = [];
    D().main.concat(D().side).forEach(function (q) {
      var f = q.rewards && q.rewards.flags && q.rewards.flags[0];
      if (q.change && f && S().getFlag(f) && (q.at === place)) out.push(q.change);
    });
    return out;
  }

  LW.quests = {
    onAnswer: onAnswer, onBattle: onBattle, onTalk: onTalk, onNotes: onNotes, check: check, board: board,
    remember: remember, get: get, rec: rec, state: state, all: all, inHand: inHand, mainNow: mainNow,
    offered: offered, offeredAt: offeredAt, canTake: canTake, take: take, putBack: putBack, isMain: isMain,
    progress: progress, countText: countText, stepLine: stepLine, affects: affects, snapshot: snapshot,
    moved: moved, changesAt: changesAt, placeName: placeName, districtOfChorus: districtOfChorus,
    districtOfStop: districtOfStop, question: questionById,
    get limit() { return limit(); }
  };
})();
