/* Low Water: what is on today  (window.LW.events)                         Owner: UI worker
 * ------------------------------------------------------------------------------------------------
 * Reads LW.data.events with the rules written in that file's header. No DOM. Needs LW.state.
 *
 *   active(date, state, opts) -> [event]   date defaults to LW.state.today(); `state` is ignored (the
 *                                          save is read through LW.state); opts.all includes slice: false.
 *   dayNumber(date), runKey(event, date), isOn(event, date), eventDate() (the tester's date or today)
 *   testing() -> bool                      a tester setting is in force
 *   strip() -> [strings]                   the "On today" lines (prefixed "Tester:" while testing)
 *   lines(where) -> [{ who, text, fogged (bool), event }]   "line" effects to say now for
 *                                          where = "jetty" | "board" | "hatch" | "rail" | "map". Calling
 *                                          it marks them said (the once flags).
 *   features() -> [feature ids]            for LW.map.renderIsland({ events })
 *   stock() -> [{ crate, name, event, items: [{ item, price }] }]   extra crates at the Hatch today
 *   leftCrate() -> [{ item, price }]       "Left on the jetty": event items whose crateFrom has passed
 *   surface() -> { event, effect, ids, empty } | null    the extra stray round on offer today
 *   payAnswer(question, outcome, out, ctx) -> { extra, name } | null   pays "crumbs" effects after
 *                                          LW.state.recordAnswer returned `out`. ctx.surfaced: the
 *                                          round was started by a surface effect.
 *   onBattle(result) -> [cosmetic items given]   deed counters for events that are on
 *   deedProgress(event) -> { n, goal, text, item } | null
 *   milestones() -> [event]                milestone events on and unread
 *   readMilestone(event) -> bool           sets the done flag and gives the badge (not when forced)
 *   personClear(characterId) -> bool       is that person out from under the Copy (clearsOn)
 */
(function () {
  "use strict";
  var LW = window.LW = window.LW || {};
  function S() { return LW.state; }
  function EV() { return (LW.data && LW.data.events) || { list: [], settings: {}, epoch: "2026-12-10" }; }

  function dayNumber(d) { return Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / 86400000; }
  function setting(name) { try { return S().setting(name); } catch (e) { return null; } }
  function forced() {
    var f = setting(EV().settings.force || "forceEvent");
    if (!f) return [];
    return Array.isArray(f) ? f : [f];
  }
  function eventDate() {
    var d = setting(EV().settings.date || "eventDate");
    return (typeof d === "string" && /^\d{4}-\d\d-\d\d$/.test(d)) ? d : S().today();
  }
  function testing() { return forced().length > 0 || eventDate() !== S().today(); }
  function milestoneValue(read) {
    var st = S();
    if (read === "choruses") {
      var n = 0, w = LW.data.world;
      if (w) Object.keys(w.islands).forEach(function (k) {
        (w.islands[k].districts || []).forEach(function (d) { if (d.built && st.chorusBeaten(d.id)) n++; });
      });
      return n;
    }
    if (read === "days") return st.counter("deed.days");
    if (read === "pages") return st.pages().length;
    return st.counter(read);
  }
  function isOn(ev, date, ignoreDone) {
    var w = ev.when, n = dayNumber(date) - dayNumber(EV().epoch);
    if (w.type === "cycle") return ((n - w.start) % w.period + w.period) % w.period < w.length;
    if (w.type === "weekday") return w.days.indexOf((dayNumber(date) + 4) % 7) >= 0;
    if (w.type === "daterange") {
      var md = date.slice(5);
      return w.from <= w.to ? (w.from <= md && md <= w.to) : (md >= w.from || md <= w.to);
    }
    if (w.type === "milestone") {
      if (!S().hasSlot()) return false;
      return milestoneValue(w.read) >= w.at && (ignoreDone || !S().getFlag("event." + ev.id + ".done"));
    }
    return false;
  }
  function runKey(ev, date) {
    var w = ev.when, n = dayNumber(date) - dayNumber(EV().epoch);
    if (w.type === "cycle") return n - ((n - w.start) % w.period + w.period) % w.period;
    if (w.type === "weekday") return dayNumber(date);
    if (w.type === "daterange") {
      var y = +date.slice(0, 4), md = date.slice(5);
      return (w.from > w.to && md <= w.to) ? y - 1 : y;
    }
    return 0;
  }
  function active(date, state, opts) {
    opts = opts || {};
    date = (date && !testing()) ? date : eventDate();
    var out = EV().list.filter(function (e) { return (e.slice || opts.all) && isOn(e, date); });
    forced().forEach(function (id) {
      var e = EV().list.filter(function (x) { return x.id === id; })[0];
      if (e && out.indexOf(e) < 0) out.push(e);
    });
    return out;
  }
  function isForced(ev) { return forced().indexOf(ev.id) >= 0 && !isOn(ev, eventDate()); }

  function personClear(id) {
    var st = S(), p = ((LW.data.characters || {}).people || []).filter(function (x) { return x.id === id; })[0];
    if (!p || !p.clearsOn || p.clearsOn === "never-fogged") return true;
    if (p.clearsOn === "ending") return false;
    var m = p.clearsOn.split(":");
    if (m[0] === "stop") return st.isCleared(m[1]);
    if (m[0] === "chorus") return st.chorusBeaten("saltworks-d" + m[1]);
    return true;
  }

  function strip() {
    var t = testing() ? "Tester: " : "";
    return active().map(function (e) { return t + e.short; });
  }
  function lines(where) {
    var st = S(), out = [], date = eventDate(), hour = new Date().getHours();
    if (!st.hasSlot()) return out;
    active().forEach(function (ev) {
      ev.effects.forEach(function (f, i) {
        if (f.type !== "line" || f.where !== where) return;
        if (f.hours && !(f.hours[0] <= hour || hour < f.hours[1])) return;
        var clear = personClear(f.who);
        if (!clear && !f.fogged) return;
        var key = "event." + ev.id + ".line" + i;
        var mark = f.once === "day" ? st.today() : f.once === "run" ? String(runKey(ev, date)) : true;
        if (f.once && String(st.getFlag(key)) === String(mark)) return;
        if (f.once) st.setFlag(key, mark);
        out.push({ who: f.who, text: clear ? f.text : f.fogged, fogged: !clear, recite: clear ? undefined : "print", event: ev });
      });
    });
    return out;
  }
  function features() {
    var out = [];
    active().forEach(function (ev) {
      ev.effects.forEach(function (f) { if (f.type === "feature" && f.early && out.indexOf(f.feature) < 0) out.push(f.feature); });
    });
    return out;
  }
  function item(id) {
    return ((LW.data.cosmetics || {}).items || []).filter(function (x) { return x.id === id; })[0];
  }
  function stock() {
    var st = S(), out = [];
    active().forEach(function (ev) {
      ev.effects.forEach(function (f) {
        if (f.type !== "stock") return;
        var items = [];
        f.items.forEach(function (id) {
          var it = item(id);
          if (!it || !it.slice || st.owns(id)) return;
          items.push({ item: it, price: f.price === "shopPrice" ? it.source.shopPrice : f.price });
        });
        out.push({ crate: f.crate, name: f.name, event: ev, items: items });
      });
    });
    return out;
  }
  function leftCrate() {
    var st = S(), today = st.today(), out = [], seen = {};
    EV().list.forEach(function (ev) {
      [ev.rewards].concat(ev.rewards.also || []).forEach(function (r) {
        if (!r || !r.item) return;
        var from = r.crateFrom || ev.rewards.crateFrom, it = item(r.item);
        if (!from || from > today || !it || !it.slice || st.owns(it.id) || seen[it.id]) return;
        seen[it.id] = 1; out.push({ item: it, price: it.source.shopPrice });
      });
    });
    return out;
  }
  function surface() {
    var st = S(), found = null;
    if (!st.hasSlot()) return null;
    active().forEach(function (ev) {
      ev.effects.forEach(function (f) {
        if (f.type !== "surface" || found) return;
        var h = st.playerForBattle().history || {}, later = {};
        st.dueLater().forEach(function (d) { later[d.id] = 1; });
        var ids = Object.keys(h).filter(function (id) { return h[id].l === "r" && !later[id]; });
        ids.sort(function (a, b) { return (h[a].r - h[b].r) || (a < b ? -1 : a > b ? 1 : 0); });
        ids = ids.slice(0, f.n);
        found = { event: ev, effect: f, ids: ids.length >= f.min ? ids : [], empty: ids.length >= f.min ? null : f.empty };
      });
    });
    return found;
  }
  function payAnswer(q, outcome, out, ctx) {
    if (outcome !== "right" || !out || !(out.crumbs > 0)) return null;
    ctx = ctx || {};
    var kinds = {
      "stray-right": !!(out.settled || (out.due && out.due.step > 0)),
      "work-right": q.kind === "numeric" || q.kind === "order" || q.kind === "match",
      "surfaced-right": !!ctx.surfaced
    };
    var best = {}, names = {};
    active().forEach(function (ev) {
      ev.effects.forEach(function (f) {
        if (f.type !== "crumbs" || !kinds[f.for]) return;
        if (!(best[f.for] >= f.extra)) { best[f.for] = f.extra; names[f.for] = ev.name; }
      });
    });
    var total = 0, name = [];
    Object.keys(best).forEach(function (k) { total += best[k]; if (name.indexOf(names[k]) < 0) name.push(names[k]); });
    if (!total) return null;
    var paid = S().addCrumbs(total, { capped: true });
    return paid && paid.paid ? { extra: paid.paid, name: name.join(", ") } : null;
  }
  function deeds(ev) {
    return [ev.rewards].concat(ev.rewards.also || []).filter(function (r) { return r && r.deed && r.item; });
  }
  function onBattle(result) {
    var st = S(), given = [];
    if (!result || result.kind === "tutorial") return given;
    active().forEach(function (ev) {
      deeds(ev).forEach(function (r) {
        var d = r.deed, hit = (d.counts === "wins" && result.won) || d.counts === "fights";
        if (!hit) return;
        var n = st.count(d.counter);
        var it = item(r.item);
        if (n >= d.n && it && it.slice && !st.owns(r.item)) {
          st.own(r.item); st.setFlag("cos.parcel." + r.item, true); given.push(it);
        }
      });
    });
    return given;
  }
  function deedProgress(ev) {
    var r = deeds(ev)[0];
    if (!r) return null;
    return { n: Math.min(S().counter(r.deed.counter), r.deed.n), goal: r.deed.n, text: r.deed.text, item: item(r.item) };
  }
  function eventFor(itemId) {
    return EV().list.filter(function (ev) { return deeds(ev).some(function (r) { return r.item === itemId; }); })[0] || null;
  }
  function milestones() { return active().filter(function (e) { return e.when.type === "milestone"; }); }
  function readMilestone(ev) {
    if (!ev || ev.when.type !== "milestone") return false;
    if (forced().indexOf(ev.id) >= 0 && S().getFlag("event." + ev.id + ".done")) return false;
    if (!isOn(ev, eventDate())) return false;            /* forced only: watch it, change nothing */
    S().setFlag("event." + ev.id + ".done", S().today());
    if (ev.rewards.badge) S().badge(ev.rewards.badge);
    return true;
  }

  LW.events = {
    active: active, dayNumber: dayNumber, runKey: runKey, isOn: isOn, eventDate: eventDate, testing: testing,
    isForced: isForced, strip: strip, lines: lines, features: features, stock: stock, leftCrate: leftCrate,
    surface: surface, payAnswer: payAnswer, onBattle: onBattle, deedProgress: deedProgress, eventFor: eventFor,
    milestones: milestones, readMilestone: readMilestone, personClear: personClear
  };
})();
