/* Low Water: saved state  (window.LW.state)
 * ------------------------------------------------------------------------------------------------
 * Everything the game remembers. No DOM. Storage may be missing or may throw (sandboxed frame,
 * private window): every read and write is wrapped, and the game then keeps going in memory
 * (LW.state.storageOk() tells the UI so it can say "this visit will not be saved").
 * Reads LW.data.lessons, LW.data.questions, LW.data.world and LW.data.crew when they are loaded and
 * works without any of them (tests load none, or some).
 *
 * TWO KEYS
 *   localStorage["syllabite.lowwater.v1"]   the game's own save (shape below)
 *   localStorage["syllabite.v1"]            the front page's save. The game reads the whole object,
 *                                           changes only crumbs, right, answered, days, seen and
 *                                           badges, and writes the rest back exactly as it was.
 *
 * SHAPE OF THE GAME SAVE
 *   { v: 1,
 *     active: 0..3 | null,                  which slot is being played
 *     slots: [slot | null, x4],
 *     settings: { sound: false, motion: "auto" | "less", text: "normal" | "large", speedBonus: false },
 *     daily: { date: "2026-12-12", crumbs: 34, paid: { questionId: 1 } }   today's capped earnings (per device)
 *   }
 *   slot = {
 *     v: 1, boat: "boat-name-id", year: 10, tier: "core" | "extended", supp: false,
 *     created: "2026-12-12", played: "2026-12-12",
 *     stops:     { "2.4": { wins, losses, cleared: date | null, mastered: date | null, notes: date | null, reads: n } },
 *     districts: { districtId: { chorus: date | null, tries: n } },
 *     mastery:   { "2.4.5": 0..4 },         per syllabus point: 0 fogged, 1 damp, 2 drying, 3 dry, 4 bone dry
 *     q:         { questionId: { r, w, l: "r" | "p" | "w", up: date, down: date } },   history per question
 *     due:       { questionId: { s: 0..2, on: date, stop } },   stray Rotes waiting (spaced repetition)
 *     pages:     { "2.4.5": date },         Almanac pages collected
 *     owned:     { id: count },  worn: { slotName: id },  flags: { key: value },
 *     counters:  { key: n },                the other systems' own counters (count / counter)
 *     tally:     { name: n },               the engine's stored counters (read with counter(), never written from outside)
 *     eng:       { seq, day, days, fday, fdays, straight: { questionId: 1 }, last: lastFight | null },
 *     log:       [ { type, on: date, n, ...payload } ],   the last RULES.logMax (40) noted events
 *     stats:     { battles, won, lost, right, partly, wrong, overrules, crumbs }
 *   }
 *   A save written before tally, eng, log and reads existed loads with them empty.
 *
 * PUBLIC API (all functions; nothing here returns live references you need to save yourself,
 * every change is written at once)
 *
 * Slots
 *   slots()                      -> [{ index, empty, boat, year, tier, pages, cleared, played }] x4
 *   startSlot(index, {boat, year, tier})   make a new save in that slot and make it active
 *   useSlot(index) -> bool       switch to an existing slot
 *   clearSlot(index)             delete a slot (the UI asks twice first)
 *   hasSlot() -> bool            is a slot active
 *   profile() -> { boat, year, tier, supplement }      supplement: are Extended-only questions allowed
 *   setProfile({boat, year, tier, supp})               change any of them
 *
 * Things other systems keep here (cosmetics, crew, quests, events). Ids are theirs.
 *   own(id, n)  owns(id)  ownedCount(id)  disown(id)   n defaults to 1; counts add up
 *   ownedIds() -> [ids]
 *   wear(slotName, id)  worn(slotName)  unwear(slotName)     e.g. wear("head", "pan-kerchief"), wear("crew", "plank")
 *   setFlag(key, value)  getFlag(key, fallback)
 *   count(key, by) -> new value  their own counters; by defaults to 1. Prefix the key ("quest.",
 *                                "event.", "crew.bond."). count() on an engine counter name or alias
 *                                changes nothing and returns the engine's number.
 *   setting(key)  setSetting(key, value)                     device-wide, not per slot
 *
 * COUNTERS: counter(name, scope) -> number is the one way to read any count.
 *   The engine keeps these itself, from recordAnswer, finishBattle and markNotesRead. Nothing in the
 *   ferry tutorial moves any of them. scope is optional: { stop: "2.4" } | { district: id } | { island: id }.
 *     name                  what it counts                                              scope
 *     "right" "partly" "wrong"   answers recorded with that outcome                     stop
 *     "recoveries"          right answers to a question whose answer before was wrong or partly right
 *     "set-straight"        different setstraight or spot questions ever answered right (by question id)
 *     "rotes-set-straight"  every right answer to a setstraight or spot question (a Rote unfolded
 *                           by Set straight, Chorus refrain included)
 *     "strays-home"         strays answered right on or after the day they were due
 *     "strays-settled"      strays settled for good (the third such answer)
 *     "days"                different local dates with at least one recorded answer
 *     "days-fought"         different local dates on which a fight was finished, won or lost
 *     "fights" "fights-won" "fights-lost"   finished fights of every kind but the tutorial
 *     "flawless"            stop or Chorus fights won with no wrong and no partly right answer
 *     "dry-feet"            stop or Chorus fights won with no Footing taken at all (result.footingTaken 0)
 *     "ask-wins" "work-wins" "explain-wins" "setstraight-wins"   times that move was used in fights that were won
 *     "last-footing-lost"   result.footingLost of the last finished fight (lastFight() has the rest)
 *     "stops-cleared"       stops with a first win                                      stop, district, island
 *     "stops-mastered"      stops that have ever been mastered (stop(id).mastered set)  stop, district, island
 *     "choruses"            districts whose Chorus has been beaten                      district, island
 *     "districts-mastered"  districts whose main stops have all been mastered (needs world data)   district, island
 *     "pages"               Almanac pages held                                          stop, district, island
 *     "notes-read"          stops whose notes have been opened; with { stop }: how many times
 *                           that stop's notes were opened                               stop, island
 *     "overrules"           answers the player overruled
 *     "note.<type>"         how many times note(<type>) has been called (see the log, below)
 *   Aliases, so data files written earlier read the same numbers:
 *     "crew.days" = "days"   "crew.strays-home" = "strays-home"   "crew.flawless" = "flawless"
 *     "deed.days" = "days-fought"   "deed.strays" = "strays-settled"   "deed.rotes" = "rotes-set-straight"
 *     "deed.flawless" = "dry-feet"
 *   Any other name is one of the other systems' own counters (see count), 0 if never counted.
 *   isEngineCounter(name) -> bool      lastFight() -> { kind, stop, district, won, on, footingLost, right, partly, wrong } | null
 *
 * THE LOG, for quest and event checkers
 *   note(type, payload) -> n     add an entry { type, on: today, n: running number, ...payload } and add
 *                                1 to counter("note." + type); returns that counter. Only numbers,
 *                                booleans, null and strings (cut at 80 characters) are kept from payload.
 *                                The log keeps the last 40 entries; the counters keep counting.
 *   noted(type) -> [entries]     copies, oldest first; every type when type is left out
 *   The engine notes: "fight" { kind, stop, district, won, footingLost, right, partly, wrong } after
 *   every fight but the tutorial, "clear" { stop } on a first win, "chorus" { district } on a first
 *   Chorus win, "pages" { count, stop } when a fight gave new pages, "mastered" { stop },
 *   "district-mastered" { district }, "settled" { id, stop }, "notes" { stop }, "crew" { id } and
 *   "item" { id } (from newlyEarned).
 *
 * EARNING CREW AND COSMETICS
 *   checkEarn(x, ctx) -> { met, progress, goal }     progress is capped at goal
 *     x is a crew member from data/crew.js (its `earn` rule and its `island` are read), or a cosmetic
 *     item from data/cosmetics.js (its `source`), or a bare earn rule { type, n, island? } (ctx.island
 *     if the rule has none), or a bare source, or a bare condition { deed, n, island?, stop? }.
 *     Crew earn types: "stops-cleared" "notes-read" "set-straight" "days" "strays-home" "flawless"
 *       "chorus" "mastered", each as data/crew.js defines it. A rule with an island is not met until a
 *       stop on that island is cleared; the answer then also has gate: "island".
 *     Cosmetic sources: "starter" (always met), "shop" (met = on sale: its `opens` condition),
 *       "deed" (met = given), "found" (met = lying there: its `needs`), "quest" and "event" (given by
 *       those systems with own(id): met once owned, and the answer has external: true).
 *     Conditions (deeds): "stops" "districts" "choruses" "flawless" "days" "strays" "pages" "rotes".
 *     A type the engine does not know gives { met: false, unknown: true }.
 *   newlyEarned(data) -> { crew: [crew members], items: [cosmetic items], active: crewId | null }
 *     data defaults to LW.data. Returns the slice crew whose earn rule is now met and the slice items
 *     with a "deed" source whose condition is now met, none of them owned before. Each is marked
 *     owned here (and each item gets flag "cos.parcel.<id>" = today, the parcel rule), so the next
 *     call does not return it again. If no crew member was active, the first new one becomes active
 *     and `active` is its id. Call it after finishBattle and whenever the jetty or the boat is shown.
 *     Shop, found, quest and event items are never handed over here.
 *
 * Wallet and badges (shared with the front page)
 *   crumbs() -> n
 *   addCrumbs(n, {capped}) -> { paid, capLeft }    capped: true counts against today's cap
 *   spend(n) -> bool             false and nothing changes if there are not enough
 *   capLeft() -> n               crumbs that can still be earned from play today
 *   badge(id) -> bool            award "lw-..." badge; true if it is new      hasBadge(id)
 *
 * Answers, mastery, strays
 *   recordAnswer(result) -> { ok, error, crumbs, capped, mastery: [{point, from, to}], due, settled, stopMastered }
 *       result is exactly what LW.battle.submitAnswer or LW.battle.confirm returned. Call it once
 *       for every committed answer. It records nothing and says why (ok: false) when the result is
 *       still pending ("pending": an overrule is possible, call confirm first), when nothing was
 *       marked ("nothing": blank, unreadable, or a refused call) and when that result is already in
 *       the save ("recorded").
 *   recordAnswer(question, outcome, opts) -> the same     the plain form, for code that has no fight
 *       (events, tests). outcome "right" | "partly" | "wrong". opts.overruled: the player overruled
 *       the marker. opts.fight: "tutorial" keeps the answer out of every counter above.
 *   mastery(point) -> 0..4       masteryName(level) -> "fogged" ...
 *   dueNow(stop) -> [questionId] strays due today or earlier (all stops when stop is omitted)
 *   dueLater() -> [{ id, on, stop }]   everything waiting, soonest first
 *   history(questionId) -> { r, w, l } | null
 *
 * Stops, districts, pages
 *   stop(stopId) -> { wins, losses, cleared, mastered, notes, reads }   (a copy; zeros if never visited)
 *   isCleared(stopId)  isMastered(stopId)  markNotesRead(stopId)
 *   stopPoints(stopId) -> [{ id, tier, level, inScope, hasQuestions, page }]   needs LW.data.lessons
 *   isMainStop(stopId) -> bool          on the main path. From world data (district.mainSubs). Without
 *                                       world data: false only for a stop whose every point is
 *                                       supplement (2.7). The player's tier never changes the answer.
 *   requiredStops(x) -> [stopId]        x = array of stop ids: the main-path ones among them.
 *                                       x = a district id or its Chorus's id: the stops that gate the
 *                                       Chorus (chorus.opensAfter in world data, else mainSubs).
 *   districtReady(x) -> bool            every required stop is cleared: the Chorus may be fought.
 *                                       Side posts never count, for Core and Extended alike.
 *   districtOpen(districtId) -> bool    the Chorus in the district's opensAfter is beaten (none: open)
 *   stopOpen(stopId) -> bool            its district is open and every stop in its `after` is cleared
 *                                       (true for a stop the world data does not list)
 *   chorusBeaten(id) -> bool            id is the district's id or its Chorus's id
 *   tide(districtIds) -> how many of them have a beaten Chorus
 *   hasPage(point)  pages() -> [points]  addPage(point) -> bool (true if new)
 *
 * Battles
 *   playerForBattle() -> the `player` object LW.battle.create wants. Its effect is the active crew
 *       member's { type, n, text, crew } from LW.data.crew (crewEffect()), or null: nobody active,
 *       not aboard, or no crew data loaded.
 *   finishBattle(result) -> { crumbs, firstClear, firstChorus, newPages }
 *       result is what LW.battle.result(b) returns. A won fight of kind "stop" clears its stop. A
 *       fight of kind "tutorial" never does: it keeps its pages and pays the win, and touches no
 *       stop record, counter, log entry or lastFight. result.district may be the Chorus's id.
 *   stats() -> { battles, won, lost, right, partly, wrong, overrules, crumbs }   for the active slot,
 *       tutorial included (plain statistics, not for deeds)
 *
 * Save codes
 *   exportCode(index) -> "LW1-xxxxxxxx-...."   text code for one slot (active slot if index omitted)
 *   importCode(text, index) -> { ok, index, error }    error: "format" | "checksum" | "version" | "full"
 *
 * Other
 *   storageOk() -> bool     newerSave() -> bool (the save was written by a newer game and is left alone)
 *   activeIndex() -> 0..3 | null     today() -> "2026-12-12" (local date)     RULES (the numbers used here)
 *   _reset(storage, clock)  for tests: swap storage ({getItem,setItem,removeItem}) and clock (() => Date)
 */
(function (root) {
  "use strict";
  var LW = root.LW = root.LW || {};

  var KEY = "syllabite.lowwater.v1", SITE_KEY = "syllabite.v1", VERSION = 1, SLOTS = 4;
  var RULES = {
    crumbsRight: 2,          // a fully right answer, first time today for that question
    crumbsPartly: 1,         // at least half marks
    crumbsWin: 5,            // winning any fight (the front page pays +5 a round)
    crumbsStrayRound: 3,     // finishing a stray round
    crumbsFirstClear: 10,    // first win at a stop (outside the cap)
    crumbsSmallChorus: 15,   // first win against a small Chorus (outside the cap)
    crumbsChorus: 25,        // first win against a full Chorus (outside the cap)
    dailyCap: 120,           // crumbs a day from answers and wins, per device
    masteryMax: 4,
    masteredAt: 3,           // a point at 3 or more counts as dry
    strayDays: [1, 3, 7],    // a missed question comes back after these gaps
    logMax: 40               // entries kept by note()
  };
  var NAMES = ["fogged", "damp", "drying", "dry", "bone dry"];

  /* ------------------------------------------------------------- storage ------------------ */
  var store = null, clock = function () { return new Date(); };
  var mem = {}, storageWorks = true, G = null, future = false;

  function findStorage() {
    try { var s = root.localStorage; if (s) { var k = "__lw_test"; s.setItem(k, "1"); s.removeItem(k); return s; } } catch (e) {}
    return null;
  }
  function read(key) {
    if (store) { try { var v = store.getItem(key); if (v != null) mem[key] = v; return v; } catch (e) { storageWorks = false; } }
    return key in mem ? mem[key] : null;
  }
  function write(key, text) {
    mem[key] = text;
    if (store) { try { store.setItem(key, text); return true; } catch (e) { storageWorks = false; } }
    return false;
  }

  /* ------------------------------------------------------------- dates -------------------- */
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function iso(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function today() { return iso(clock()); }
  function addDays(date, n) {
    var p = String(date).split("-"), d = new Date(+p[0], +p[1] - 1, +p[2], 12);
    d.setDate(d.getDate() + n); return iso(d);
  }

  /* ------------------------------------------------------------- defaults, migration ------ */
  function freshRoot() {
    return { v: VERSION, active: null, slots: [null, null, null, null],
      settings: { sound: false, motion: "auto", text: "normal", speedBonus: false },
      daily: { date: today(), crumbs: 0, paid: {} } };
  }
  function freshSlot(o) {
    o = o || {};
    return { v: VERSION, boat: o.boat || "", year: o.year || 10, tier: o.tier === "extended" ? "extended" : "core", supp: !!o.supp,
      created: today(), played: today(), stops: {}, districts: {}, mastery: {}, q: {}, due: {}, pages: {},
      owned: {}, worn: {}, flags: {}, counters: {},
      tally: {}, log: [],
      eng: { seq: 0, day: null, days: 0, fday: null, fdays: 0, straight: {}, last: null },
      stats: { battles: 0, won: 0, lost: 0, right: 0, partly: 0, wrong: 0, overrules: 0, crumbs: 0 } };
  }
  function isObj(x) { return x && typeof x === "object" && !Array.isArray(x); }
  /* Fill anything missing from an older or hand-edited save, without throwing away what is there. */
  function fill(target, defaults) {
    for (var k in defaults) {
      if (!(k in target) || target[k] == null || (isObj(defaults[k]) && !isObj(target[k]))) target[k] = defaults[k];
      else if (isObj(defaults[k])) fill(target[k], defaults[k]);
    }
    return target;
  }
  /* MIGRATIONS[n] turns a version-n save into version n+1. None yet: version 1 is the first. */
  var MIGRATIONS = {};
  function migrate(g) {
    var v = Number(g.v) || 1;
    while (v < VERSION && MIGRATIONS[v]) { g = MIGRATIONS[v](g); v++; }
    g.v = VERSION;
    return g;
  }
  function tidy(g) {
    fill(g, freshRoot());
    if (!Array.isArray(g.slots)) g.slots = [null, null, null, null];
    g.slots = g.slots.slice(0, SLOTS);
    while (g.slots.length < SLOTS) g.slots.push(null);
    g.slots = g.slots.map(function (s) { return isObj(s) ? fill(s, freshSlot(s)) : null; });
    if (g.active != null && !g.slots[g.active]) g.active = null;
    return g;
  }

  function load() {
    future = false;
    var raw = read(KEY), g = null;
    if (raw) {
      try { g = JSON.parse(raw); } catch (e) { g = null; }
      if (!isObj(g)) { write(KEY + ".bad", raw); g = null; }       // keep the broken text; someone may want it back
      else if (Number(g.v) > VERSION) { future = true; g = null; }  // written by a newer game: leave it alone
    }
    G = tidy(g ? migrate(g) : freshRoot());
    return G;
  }
  function save() {
    if (future) return false;      // never overwrite a save this version cannot read
    return write(KEY, JSON.stringify(G));
  }
  function S() { return G.active == null ? null : G.slots[G.active]; }
  function need() { var s = S(); if (!s) throw new Error("LW.state: no save slot is active"); return s; }

  /* ------------------------------------------------------------- the front page's save ---- */
  /* Read, change only our fields, write. If the text there is not JSON we do not touch it. */
  var siteShadow = { crumbs: 0, right: 0, answered: 0, days: [], seen: {}, badges: {} };
  function site(change) {
    var raw = read(SITE_KEY), o = null, broken = false;
    if (raw) { try { o = JSON.parse(raw); } catch (e) { broken = true; } if (!isObj(o)) { broken = !!raw; o = null; } }
    if (broken) { if (change) change(siteShadow); return siteShadow; }
    if (!o) o = {};
    if (typeof o.crumbs !== "number" || !isFinite(o.crumbs)) o.crumbs = 0;
    if (typeof o.right !== "number") o.right = 0;
    if (typeof o.answered !== "number") o.answered = 0;
    if (!Array.isArray(o.days)) o.days = [];
    if (!isObj(o.seen)) o.seen = {};
    if (!isObj(o.badges)) o.badges = {};
    if (change) { change(o); write(SITE_KEY, JSON.stringify(o)); }
    return o;
  }

  function daily() {
    var t = today();
    if (!isObj(G.daily) || G.daily.date !== t) G.daily = { date: t, crumbs: 0, paid: {} };
    return G.daily;
  }
  function capLeft() { return Math.max(0, RULES.dailyCap - daily().crumbs); }
  function crumbs() { return Math.max(0, Math.floor(site().crumbs)); }
  function addCrumbs(n, opts) {
    n = Math.max(0, Math.floor(Number(n) || 0));
    var capped = !!(opts && opts.capped), paid = n;
    if (capped) { paid = Math.min(n, capLeft()); daily().crumbs += paid; }
    if (paid > 0) {
      site(function (o) { o.crumbs += paid; });
      var s = S(); if (s) s.stats.crumbs += paid;
    }
    save();
    return { paid: paid, capLeft: capLeft() };
  }
  function spend(n) {
    n = Math.max(0, Math.floor(Number(n) || 0));
    if (crumbs() < n) return false;
    site(function (o) { o.crumbs -= n; });
    return true;
  }
  function badge(id) {
    id = String(id);
    if (id.indexOf("lw-") !== 0) id = "lw-" + id;
    if (site().badges[id]) return false;
    site(function (o) { o.badges[id] = today(); });
    return true;
  }
  function hasBadge(id) { id = String(id); if (id.indexOf("lw-") !== 0) id = "lw-" + id; return !!site().badges[id]; }

  /* ------------------------------------------------------------- slots -------------------- */
  function slots() {
    return G.slots.map(function (s, i) {
      if (!s) return { index: i, empty: true };
      return { index: i, empty: false, boat: s.boat, year: s.year, tier: s.tier, played: s.played,
        pages: Object.keys(s.pages).length,
        cleared: Object.keys(s.stops).filter(function (k) { return s.stops[k].cleared; }).length };
    });
  }
  function startSlot(index, o) {
    if (!(index >= 0 && index < SLOTS)) return false;
    G.slots[index] = freshSlot(o); G.active = index; save(); return true;
  }
  function useSlot(index) {
    if (!G.slots[index]) return false;
    G.active = index; G.slots[index].played = today(); save(); return true;
  }
  function clearSlot(index) {
    if (!(index >= 0 && index < SLOTS)) return;
    G.slots[index] = null; if (G.active === index) G.active = null; save();
  }
  function allowsSupplement() { var s = S(); return !!s && (s.tier === "extended" || !!s.supp); }
  function profile() { var s = need(); return { boat: s.boat, year: s.year, tier: s.tier, supplement: allowsSupplement() }; }
  function setProfile(o) {
    var s = need();
    if (o.boat != null) s.boat = String(o.boat);
    if (o.year != null) s.year = Number(o.year);
    if (o.tier === "core" || o.tier === "extended") s.tier = o.tier;
    if (o.supp != null) s.supp = !!o.supp;
    save();
  }

  /* ------------------------------------------------------------- generic maps ------------- */
  function own(id, n) { var s = need(); s.owned[id] = (s.owned[id] || 0) + (n == null ? 1 : Number(n)); save(); return s.owned[id]; }
  function owns(id) { var s = S(); return !!s && (s.owned[id] || 0) > 0; }
  function ownedCount(id) { var s = S(); return s ? s.owned[id] || 0 : 0; }
  function disown(id) { var s = need(); delete s.owned[id]; for (var k in s.worn) if (s.worn[k] === id) delete s.worn[k]; save(); }
  function ownedIds() { var s = S(); return s ? Object.keys(s.owned).filter(function (k) { return s.owned[k] > 0; }) : []; }
  function wear(slotName, id) { var s = need(); s.worn[slotName] = id; save(); }
  function worn(slotName) { var s = S(); return s && s.worn[slotName] != null ? s.worn[slotName] : null; }
  function unwear(slotName) { var s = need(); delete s.worn[slotName]; save(); }
  function setFlag(key, value) { var s = need(); if (value === undefined) delete s.flags[key]; else s.flags[key] = value; save(); }
  function getFlag(key, fallback) { var s = S(); return s && key in s.flags ? s.flags[key] : fallback; }
  /* count() is for the other systems' own keys. The engine's counters (see COUNTERS in the header)
     cannot be bumped from outside: count() on one of those names changes nothing and returns it. */
  function count(key, by) {
    var s = need();
    if (isEngineCounter(key)) return counter(key);
    s.counters[key] = (s.counters[key] || 0) + (by == null ? 1 : Number(by)); save(); return s.counters[key];
  }
  function setting(key) { return G.settings[key]; }
  function setSetting(key, value) { G.settings[key] = value; save(); }

  /* ------------------------------------------------------------- lessons data ------------- */
  function lessonStop(stopId) { var L = LW.data && LW.data.lessons; return L && L.stops ? L.stops[stopId] || null : null; }
  var qIndex = null, qIndexFor = null;
  function pointsWithQuestions() {
    var Q = (LW.data && LW.data.questions) || [];
    if (qIndex && qIndexFor === Q) return qIndex;
    qIndex = { core: {}, all: {} }; qIndexFor = Q;
    Q.forEach(function (q) {
      (q.points || []).forEach(function (p) { qIndex.all[p] = 1; if (q.tier !== "supplement") qIndex.core[p] = 1; });
    });
    return qIndex;
  }

  /* ------------------------------------------------------------- stops, pages ------------- */
  function stopRec(s, stopId) {
    if (!s.stops[stopId]) s.stops[stopId] = { wins: 0, losses: 0, cleared: null, mastered: null, notes: null };
    return s.stops[stopId];
  }
  function stop(stopId) {
    var s = S(), r = s && s.stops[stopId];
    return r ? { wins: r.wins, losses: r.losses, cleared: r.cleared, mastered: r.mastered, notes: r.notes, reads: r.reads || 0 }
             : { wins: 0, losses: 0, cleared: null, mastered: null, notes: null, reads: 0 };
  }
  function isCleared(stopId) { return !!stop(stopId).cleared; }
  function markNotesRead(stopId) {
    var s = need(), r = stopRec(s, stopId);
    r.notes = today(); r.reads = (r.reads || 0) + 1;
    addNote(s, "notes", { stop: stopId });
    save();
  }
  function mastery(point) { var s = S(); return s ? s.mastery[point] || 0 : 0; }
  function masteryName(level) { return NAMES[Math.max(0, Math.min(NAMES.length - 1, level | 0))]; }
  function stopPoints(stopId) {
    var ls = lessonStop(stopId), s = S(), supp = allowsSupplement(), idx = pointsWithQuestions();
    if (!ls) return [];
    return ls.points.map(function (p) {
      var inScope = supp || p.tier !== "supplement";
      return { id: p.id, tier: p.tier, level: s ? s.mastery[p.id] || 0 : 0, inScope: inScope,
        hasQuestions: !!(supp ? idx.all[p.id] : idx.core[p.id]), page: !!(s && s.pages[p.id]) };
    });
  }
  /* Mastered: every point in the player's tier that has at least one question is dry (3 or more). */
  function isMastered(stopId) {
    var pts = stopPoints(stopId).filter(function (p) { return p.inScope && p.hasQuestions; });
    return pts.length > 0 && pts.every(function (p) { return p.level >= RULES.masteredAt; });
  }
  /* ------------------------------------------------------------- world data (optional) ---- */
  /* LW.data.world says which stops are on the main path. It may be missing (tests, a page that
     loads only the engine): then every lookup below answers from the lessons, or permissively. */
  var wIndex = null, wIndexFor = null;
  function worldIndex() {
    var W = (LW.data && LW.data.world) || null;
    if (wIndex && wIndexFor === W) return wIndex;
    var ix = { districts: {}, byChorus: {}, stops: {}, islands: {} };
    wIndex = ix; wIndexFor = W;
    if (!W) return ix;
    try {
      ((W.chart && W.chart.islands) || []).forEach(function (isl) {
        ix.islands[isl.id] = { districts: (isl.districts || []).map(function (d) { return d.id; }), subs: [] };
      });
      var detail = isObj(W.islands) ? W.islands : {};
      Object.keys(detail).forEach(function (iid) {
        var isl = detail[iid];
        if (!isObj(isl)) return;
        var I = ix.islands[iid] || (ix.islands[iid] = { districts: [], subs: [] });
        (isl.districts || []).forEach(function (d) {
          var stops = Array.isArray(d.stops) ? d.stops : [], subOf = {};
          stops.forEach(function (st) { subOf[st.id] = st.sub; });
          var toSub = function (id) { return subOf[id] || id; };
          var subs = Array.isArray(d.subs) ? d.subs.slice() : stops.map(function (st) { return st.sub; });
          var main = Array.isArray(d.mainSubs) ? d.mainSubs.slice()
            : stops.length ? stops.filter(function (st) { return st.kind !== "side"; }).map(function (st) { return st.sub; }) : subs.slice();
          var ch = isObj(d.chorus) ? d.chorus : {};
          if (I.districts.indexOf(d.id) < 0) I.districts.push(d.id);
          ix.districts[d.id] = { id: d.id, island: iid, subs: subs, main: main,
            gate: Array.isArray(ch.opensAfter) && ch.opensAfter.length ? ch.opensAfter.map(toSub) : main.slice(),
            chorus: ch.id || null, opensAfter: d.opensAfter || null, small: !!d.small };
          if (ch.id) ix.byChorus[ch.id] = d.id;
          subs.forEach(function (sub) {
            if (I.subs.indexOf(sub) < 0) I.subs.push(sub);
            ix.stops[sub] = { sub: sub, id: null, district: d.id, island: iid, main: main.indexOf(sub) > -1, after: [] };
          });
          stops.forEach(function (st) {
            var r = ix.stops[st.sub];
            if (r) { r.id = st.id; r.after = (st.after || []).map(toSub); }
          });
        });
      });
    } catch (e) { /* odd world data: keep what was read */ }
    return ix;
  }
  /* a district by its own id or by its Chorus's id */
  function districtOf(id) { var ix = worldIndex(); return ix.districts[id] || ix.districts[ix.byChorus[id]] || null; }
  function districtKey(id) { var d = districtOf(id); return d ? d.id : id; }

  /* Main-path stops gate the Chorus; side posts (2.7) never do, whatever the player's tier.
     World data decides. Without it, a stop whose every point is Extended-only is a side post. */
  function isMainStop(stopId) {
    var w = worldIndex().stops[stopId];
    if (w) return w.main;
    var ls = lessonStop(stopId);
    if (!ls || !ls.points || !ls.points.length) return true;
    return ls.points.some(function (p) { return p.tier !== "supplement"; });
  }
  function requiredStops(x) {
    if (typeof x === "string") { var d = districtOf(x); return d ? d.gate.slice() : []; }
    return (x || []).filter(isMainStop);
  }
  function districtReady(x) {
    if (typeof x === "string" && !districtOf(x)) return false;
    return requiredStops(x).every(isCleared);
  }
  function chorusBeaten(districtId) { var s = S(), k = districtKey(districtId); return !!(s && s.districts[k] && s.districts[k].chorus); }
  function tide(districtIds) { return (districtIds || []).filter(chorusBeaten).length; }
  /* a district is open when the Chorus named in its opensAfter is beaten (the first: always) */
  function districtOpen(districtId) {
    var d = districtOf(districtId);
    if (!d) return false;
    return !d.opensAfter || chorusBeaten(d.opensAfter);
  }
  /* a stop is open when its district is open and every stop in its `after` list is cleared */
  function stopOpen(stopId) {
    var w = worldIndex().stops[stopId];
    if (!w) return true;
    return districtOpen(w.district) && w.after.every(isCleared);
  }
  function hasPage(point) { var s = S(); return !!(s && s.pages[point]); }
  function pages() { var s = S(); return s ? Object.keys(s.pages) : []; }
  function addPage(point) { var s = need(); if (s.pages[point]) return false; s.pages[point] = today(); save(); return true; }

  /* ------------------------------------------------------------- answers ------------------ */
  function dueNow(stopId) {
    var s = S(), t = today();
    if (!s) return [];
    return Object.keys(s.due).filter(function (id) { return s.due[id].on <= t && (!stopId || s.due[id].stop === stopId); })
      .sort(function (a, b) { return s.due[a].on < s.due[b].on ? -1 : s.due[a].on > s.due[b].on ? 1 : a < b ? -1 : 1; });
  }
  function dueLater() {
    var s = S();
    if (!s) return [];
    return Object.keys(s.due).map(function (id) { return { id: id, on: s.due[id].on, stop: s.due[id].stop }; })
      .sort(function (a, b) { return a.on < b.on ? -1 : a.on > b.on ? 1 : a.id < b.id ? -1 : 1; });
  }
  function history(id) { var s = S(), h = s && s.q[id]; return h ? { r: h.r, w: h.w, l: h.l } : null; }

  function noRecord(error) {
    return { ok: false, error: error, crumbs: 0, capped: false, mastery: [], due: null, settled: false, stopMastered: false };
  }
  function recordAnswer(q, outcome, opts) {
    /* the usual call: recordAnswer(what submitAnswer or confirm returned) */
    if (outcome === undefined) {
      var res = q || {};
      if (res.pending) return noRecord("pending");           // an overrule is still possible: confirm first
      if (!res.ok || !res.record || !res.question) return noRecord("nothing"); // blank, unreadable or refused: nothing was marked
      if (res.record.done) return noRecord("recorded");       // already in the save
      var done = recordAnswer(res.question, res.outcome, res.record);
      res.record.done = true;
      return done;
    }
    var s = need(), t = today(), out = { ok: true, crumbs: 0, capped: false, mastery: [], due: null, settled: false, stopMastered: false };
    var h = s.q[q.id] || (s.q[q.id] = { r: 0, w: 0, l: null, up: null, down: null });
    var right = outcome === "right", partly = outcome === "partly", before = h.l;
    var deeds = !(opts && opts.fight === "tutorial");        // the ferry fight teaches the buttons and counts for nothing
    var wasMastered = q.stop ? isMastered(q.stop) : false;
    if (right) { h.r++; s.stats.right++; } else if (partly) { s.stats.partly++; } else { h.w++; s.stats.wrong++; }
    h.l = right ? "r" : partly ? "p" : "w";
    if (opts && opts.overruled) s.stats.overrules++;

    /* mastery: one step up or down per question per day, so repeating one question proves nothing */
    (q.points || []).forEach(function (p) {
      var from = s.mastery[p] || 0, to = from;
      if (right && h.up !== t) to = Math.min(RULES.masteryMax, from + 1);
      else if (!right && !partly && h.down !== t) to = Math.max(0, from - 1);
      if (to !== from) { s.mastery[p] = to; out.mastery.push({ point: p, from: from, to: to }); }
    });
    if (right) h.up = t; else if (!partly) h.down = t;

    /* strays: a miss is back tomorrow; right on or after its day moves it to 3 days, then 7, then it is gone */
    var d = s.due[q.id], home = false;
    if (!right) {
      s.due[q.id] = { s: 0, on: addDays(t, RULES.strayDays[0]), stop: q.stop };
      out.due = { step: 0, on: s.due[q.id].on };
    } else if (d && d.on <= t) {
      home = true;
      if (d.s + 1 >= RULES.strayDays.length) { delete s.due[q.id]; out.settled = true; }
      else { d.s++; d.on = addDays(t, RULES.strayDays[d.s]); out.due = { step: d.s, on: d.on }; }
    }

    /* crumbs: once a day per question, under the daily cap */
    var day = daily(), pay = right ? RULES.crumbsRight : partly ? RULES.crumbsPartly : 0;
    if (pay && !day.paid[q.id]) {
      var got = addCrumbs(pay, { capped: true });
      out.crumbs = got.paid; out.capped = got.paid < pay;
      if (got.paid > 0) day.paid[q.id] = 1;
    }

    /* the front page's counters; its `seen` map only knows whole library questions */
    site(function (o) {
      o.answered++; if (right) o.right++;
      if (o.days.indexOf(t) < 0) o.days.push(t);
      if (q.src === "library" && !q.group && !q.card) {
        if (right) o.seen[q.id] = "r"; else if (o.seen[q.id] !== "r") o.seen[q.id] = "w";
      }
    });

    /* the engine's counters */
    if (deeds) {
      var name = right ? "right" : partly ? "partly" : "wrong";
      if (s.eng.day !== t) { s.eng.day = t; s.eng.days++; }
      bump(s, name); if (q.stop) bump(s, name + "@" + q.stop);
      if (right && (before === "w" || before === "p")) bump(s, "recoveries");
      if (right && (q.kind === "setstraight" || q.kind === "spot")) { s.eng.straight[q.id] = 1; bump(s, "rotes-set-straight"); }
      if (home) bump(s, "strays-home");
      if (out.settled) { bump(s, "strays-settled"); addNote(s, "settled", { id: q.id, stop: q.stop || null }); }
    }

    if (q.stop && !wasMastered && isMastered(q.stop)) {
      var rec = stopRec(s, q.stop), first = !rec.mastered;
      if (first) rec.mastered = t;
      out.stopMastered = true;
      if (first) {
        addNote(s, "mastered", { stop: q.stop });
        var w = worldIndex().stops[q.stop], wd = w && w.main ? districtOf(w.district) : null;
        if (wd && districtMastered(s, wd)) addNote(s, "district-mastered", { district: wd.id });
      }
    }
    s.played = t;
    save();
    return out;
  }

  /* ------------------------------------------------------------- battles ------------------ */
  /* The active crew member's effect, from LW.data.crew: { type, n, text } or null. */
  function crewEffect() {
    var s = S(), id = s && s.worn.crew, list = LW.data && LW.data.crew && LW.data.crew.list;
    if (id == null || !Array.isArray(list) || !(s.owned[id] > 0)) return null;
    for (var i = 0; i < list.length; i++) {
      var e = list[i] && list[i].id === id ? list[i].effect : null;
      if (e && e.type) { var out = { type: e.type, crew: id }; if (e.n != null) out.n = e.n; if (e.text) out.text = e.text; return out; }
    }
    return null;
  }
  function playerForBattle() {
    var s = need(), hist = {};
    for (var id in s.q) hist[id] = { r: s.q[id].r, w: s.q[id].w, l: s.q[id].l };
    var m = {}; for (var p in s.mastery) m[p] = s.mastery[p];
    var pg = {}; for (var k in s.pages) pg[k] = 1;
    return { tier: s.tier, supplement: allowsSupplement(), mastery: m, due: dueNow(), history: hist, pages: pg, effect: crewEffect() };
  }
  function finishBattle(b) {
    var s = need(), t = today(), out = { crumbs: 0, firstClear: false, firstChorus: false, newPages: [] };
    var tutorial = b.kind === "tutorial", district = b.district ? districtKey(b.district) : null;
    s.stats.battles++;
    if (b.won) s.stats.won++; else s.stats.lost++;
    (b.pages || []).forEach(function (p) { if (!s.pages[p]) { s.pages[p] = t; out.newPages.push(p); } });
    if (b.kind === "chorus" && district) {
      var d = s.districts[district] || (s.districts[district] = { chorus: null, tries: 0 });
      d.tries++;
      if (b.won && !d.chorus) { d.chorus = t; out.firstChorus = true; addNote(s, "chorus", { district: district }); }
    } else if (b.kind === "stop" && b.stop) {
      /* never for the ferry tutorial: a won tutorial clears nothing */
      var r = stopRec(s, b.stop);
      if (b.won) { r.wins++; if (!r.cleared) { r.cleared = t; out.firstClear = true; addNote(s, "clear", { stop: b.stop }); } } else r.losses++;
    }
    if (!tutorial) {
      var real = b.kind === "stop" || b.kind === "chorus", uses = isObj(b.moves) ? b.moves : {};
      if (s.eng.fday !== t) { s.eng.fday = t; s.eng.fdays++; }
      bump(s, "fights"); bump(s, b.won ? "fights-won" : "fights-lost");
      if (b.won && real && (b.flawless === true || (b.flawless === undefined && b.wrong === 0 && b.partly === 0))) bump(s, "flawless");
      if (b.won && real && (b.footingTaken === 0 || (b.footingTaken === undefined && b.footingLost === 0))) bump(s, "dry-feet");
      if (b.won) ["ask", "work", "explain", "setstraight"].forEach(function (mv) { if (uses[mv] > 0) bump(s, mv + "-wins", uses[mv]); });
      s.eng.last = { kind: b.kind, stop: b.stop || null, district: district, won: !!b.won, on: t,
        footingLost: Number(b.footingLost) || 0, right: b.right || 0, partly: b.partly || 0, wrong: b.wrong || 0 };
      addNote(s, "fight", { kind: b.kind, stop: b.stop || null, district: district, won: !!b.won,
        footingLost: Number(b.footingLost) || 0, right: b.right || 0, partly: b.partly || 0, wrong: b.wrong || 0 });
      if (out.newPages.length) addNote(s, "pages", { count: out.newPages.length, stop: b.stop || null });
    }
    s.played = t;
    save();
    if (b.won) {
      out.crumbs += addCrumbs(b.kind === "strays" ? RULES.crumbsStrayRound : RULES.crumbsWin, { capped: true }).paid;
      if (b.bonusCrumbs > 0) out.crumbs += addCrumbs(b.bonusCrumbs, { capped: true }).paid;   // crew effect "glean"
      if (out.firstClear) out.crumbs += addCrumbs(RULES.crumbsFirstClear).paid;
      if (out.firstChorus) out.crumbs += addCrumbs(b.small ? RULES.crumbsSmallChorus : RULES.crumbsChorus).paid;
    }
    return out;
  }

  /* ------------------------------------------------------------- counters ----------------- */
  function bump(s, key, by) { s.tally[key] = (s.tally[key] || 0) + (by == null ? 1 : by); }
  /* names other sections already use for the same numbers */
  var ALIAS = { "crew.days": "days", "crew.strays-home": "strays-home", "crew.flawless": "flawless",
    "deed.flawless": "dry-feet", "deed.days": "days-fought", "deed.strays": "strays-settled", "deed.rotes": "rotes-set-straight" };
  var TALLIED = { right: 1, partly: 1, wrong: 1, recoveries: 1, flawless: 1, "dry-feet": 1, "strays-home": 1, "strays-settled": 1,
    "rotes-set-straight": 1, fights: 1, "fights-won": 1, "fights-lost": 1,
    "ask-wins": 1, "work-wins": 1, "explain-wins": 1, "setstraight-wins": 1 };
  var PER_STOP = { right: 1, partly: 1, wrong: 1 };

  function pointStop(point) { return String(point).split(".").slice(0, 2).join("."); }
  /* the stops a scope covers, or null for "everywhere". scope: { stop } | { district } | { island } */
  function scopeStops(scope) {
    if (!scope) return null;
    if (scope.stop != null) return [String(scope.stop)];
    if (scope.district != null) { var d = districtOf(scope.district); return d ? d.subs : []; }
    if (scope.island != null) { var I = worldIndex().islands[scope.island]; return I ? I.subs : []; }
    return null;
  }
  function stopsWith(s, field, scope) {
    var only = scopeStops(scope);
    return Object.keys(s.stops).filter(function (k) { return s.stops[k][field] && (!only || only.indexOf(k) > -1); });
  }
  function districtMastered(s, d) {
    return d.main.length > 0 && d.main.every(function (sub) { return s.stops[sub] && s.stops[sub].mastered; });
  }
  var DERIVED = {
    "days": function (s) { return s.eng.days; },
    "days-fought": function (s) { return s.eng.fdays; },
    "set-straight": function (s) { return Object.keys(s.eng.straight).length; },
    "stops-cleared": function (s, scope) { return stopsWith(s, "cleared", scope).length; },
    "stops-mastered": function (s, scope) { return stopsWith(s, "mastered", scope).length; },
    "notes-read": function (s, scope) {
      if (scope && scope.stop != null) { var r = s.stops[scope.stop]; return r ? r.reads || (r.notes ? 1 : 0) : 0; }   // times read at one stop
      return stopsWith(s, "notes", scope).length;
    },
    "choruses": function (s, scope) {
      var only = null;
      if (scope && scope.district != null) only = [districtKey(scope.district)];
      else if (scope && scope.island != null) { var I = worldIndex().islands[scope.island]; only = I ? I.districts : []; }
      return Object.keys(s.districts).filter(function (k) { return s.districts[k].chorus && (!only || only.indexOf(k) > -1); }).length;
    },
    "districts-mastered": function (s, scope) {
      var ix = worldIndex();
      return Object.keys(ix.districts).filter(function (k) {
        var d = ix.districts[k];
        if (scope && scope.district != null && districtKey(scope.district) !== k) return false;
        if (scope && scope.island != null && d.island !== scope.island) return false;
        return districtMastered(s, d);
      }).length;
    },
    "pages": function (s, scope) {
      var only = scopeStops(scope);
      return Object.keys(s.pages).filter(function (p) { return !only || only.indexOf(pointStop(p)) > -1; }).length;
    },
    "last-footing-lost": function (s) { return s.eng.last ? s.eng.last.footingLost : 0; },
    "overrules": function (s) { return s.stats.overrules; }
  };
  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function engineName(name) {
    name = String(name);
    if (has(ALIAS, name)) name = ALIAS[name];
    return has(DERIVED, name) || has(TALLIED, name) || name.indexOf("note.") === 0 ? name : null;
  }
  function isEngineCounter(name) { return !!engineName(name); }
  /* The one way to read a number. Engine counters first (header: COUNTERS), then the other
     systems' own keys kept with count(). */
  function counter(name, scope) {
    var s = S();
    if (!s) return 0;
    var en = engineName(name);
    if (!en) return has(s.counters, name) ? Number(s.counters[name]) || 0 : 0;
    if (has(DERIVED, en)) return DERIVED[en](s, scope || null) || 0;
    if (scope && scope.stop != null && has(PER_STOP, en)) return s.tally[en + "@" + scope.stop] || 0;
    return s.tally[en] || 0;
  }
  function lastFight() { var s = S(); return s && s.eng.last ? JSON.parse(JSON.stringify(s.eng.last)) : null; }

  /* ------------------------------------------------------------- the event log ------------ */
  function addNote(s, type, payload) {
    type = String(type);
    bump(s, "note." + type);
    var e = { type: type, on: today(), n: ++s.eng.seq };
    if (isObj(payload)) for (var k in payload) {
      var v = payload[k];
      if (k === "type" || k === "on" || k === "n") continue;
      if (typeof v === "number" || typeof v === "boolean" || v === null) e[k] = v;
      else if (typeof v === "string") e[k] = v.slice(0, 80);
    }
    s.log.push(e);
    if (s.log.length > RULES.logMax) s.log.splice(0, s.log.length - RULES.logMax);
    return e;
  }
  function note(type, payload) { var s = need(); addNote(s, type, payload); save(); return s.tally["note." + String(type)]; }
  function noted(type) {
    var s = S();
    if (!s) return [];
    return s.log.filter(function (e) { return type == null || e.type === type; }).map(function (e) { return JSON.parse(JSON.stringify(e)); });
  }

  /* ------------------------------------------------------------- earning things ----------- */
  function progress(have, goal) {
    goal = Math.max(1, Math.floor(Number(goal)) || 1); have = Math.max(0, Number(have) || 0);
    return { met: have >= goal, progress: Math.min(have, goal), goal: goal };
  }
  /* a cosmetics condition: { deed, n, island?, stop? }. null means "no condition". */
  function checkCondition(c) {
    if (c == null) return progress(1, 1);
    var sc = c.island != null ? { island: c.island } : null;
    switch (c.deed) {
      case "stops": return c.stop != null ? progress(isCleared(c.stop) ? 1 : 0, 1) : progress(counter("stops-cleared", sc), c.n);
      case "districts": return progress(counter("districts-mastered", sc), c.n);
      case "choruses": return progress(counter("choruses", sc), c.n);
      case "flawless": return progress(counter("dry-feet"), c.n);
      case "days": return progress(counter("days-fought"), c.n);
      case "strays": return progress(counter("strays-settled"), c.n);
      case "rotes": return progress(counter("rotes-set-straight"), c.n);
      case "pages":
        if (c.stop == null) return progress(counter("pages", sc), c.n);
        var pts = stopPoints(c.stop).filter(function (p) { return p.inScope; });
        if (!pts.length) return { met: false, progress: 0, goal: 1 };
        return progress(pts.filter(function (p) { return p.page; }).length, pts.length);
    }
    return { met: false, progress: 0, goal: Math.max(1, Number(c.n) || 1), unknown: true };
  }
  var CREW_EARN = { "stops-cleared": 1, "notes-read": 1, "set-straight": 1, "days": 1, "strays-home": 1, "flawless": 1, "chorus": 1, "mastered": 1 };
  /* a crew member's earn rule; island is the member's own island (the rule's gate) */
  function checkCrew(e, island) {
    var s = S(), sc = island != null ? { island: island } : null, r;
    switch (e.type) {
      case "stops-cleared": r = progress(counter("stops-cleared", sc), e.n); break;
      case "notes-read": r = progress(stopsWith(s, "notes", sc).filter(function (k) { return s.stops[k].cleared; }).length, e.n); break;
      case "set-straight": r = progress(counter("set-straight"), e.n); break;
      case "days": r = progress(counter("days"), e.n); break;
      case "strays-home": r = progress(counter("strays-home"), e.n); break;
      case "flawless": r = progress(counter("flawless"), e.n); break;
      case "chorus": r = progress(counter("choruses", sc), e.n); break;
      case "mastered": r = progress(counter("stops-mastered", sc), e.n); break;
      default: return { met: false, progress: 0, goal: Math.max(1, Number(e.n) || 1), unknown: true };
    }
    /* nobody joins from an island the player has never worked on */
    if (sc && counter("stops-cleared", sc) < 1) { r.met = false; r.gate = "island"; }
    return r;
  }
  function checkSource(src, id) {
    switch (src.type) {
      case "starter": return progress(1, 1);
      case "shop": return checkCondition(src.opens);            // met: it is on sale
      case "deed": return checkCondition(src);                  // met: it is given
      case "found": return checkCondition(src.needs);           // met: it is lying there
      case "quest": case "event":                               // given by that system with own(id)
        var have = id != null && owns(id) ? 1 : 0;
        return { met: !!have, progress: have, goal: 1, external: true };
    }
    return { met: false, progress: 0, goal: 1, unknown: true };
  }
  function checkEarn(x, ctx) {
    if (!x || !S()) return { met: false, progress: 0, goal: 1 };
    if (isObj(x.earn)) return checkCrew(x.earn, x.island);                     // a crew member
    if (isObj(x.source)) return checkSource(x.source, x.id);                   // a cosmetic item
    if (x.deed != null && x.type == null) return checkCondition(x);            // a bare condition
    if (has(CREW_EARN, x.type)) return checkCrew(x, x.island != null ? x.island : ctx && ctx.island);
    return checkSource(x, ctx && ctx.id);
  }
  /* Crew whose earn rule and deed items whose condition have just come true. Each is marked owned
     here, so the next call does not return it again. */
  function newlyEarned(data) {
    var s = need(), out = { crew: [], items: [], active: null };
    data = data || LW.data || {};
    var crew = data.crew && Array.isArray(data.crew.list) ? data.crew.list : [];
    var items = data.cosmetics && Array.isArray(data.cosmetics.items) ? data.cosmetics.items : [];
    crew.forEach(function (m) {
      if (!m || !m.id || m.slice === false || !isObj(m.earn) || s.owned[m.id] > 0) return;
      if (!checkCrew(m.earn, m.island).met) return;
      s.owned[m.id] = 1; out.crew.push(m); addNote(s, "crew", { id: m.id });
    });
    if (out.crew.length && s.worn.crew == null) { s.worn.crew = out.crew[0].id; out.active = out.crew[0].id; }
    items.forEach(function (it) {
      if (!it || !it.id || it.slice === false || !isObj(it.source) || it.source.type !== "deed" || s.owned[it.id] > 0) return;
      if (!checkCondition(it.source).met) return;
      s.owned[it.id] = 1; s.flags["cos.parcel." + it.id] = today();
      out.items.push(it); addNote(s, "item", { id: it.id });
    });
    if (out.crew.length || out.items.length) save();
    return out;
  }

  /* ------------------------------------------------------------- save codes --------------- */
  var B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  function utf8(str) { var s = unescape(encodeURIComponent(str)), a = []; for (var i = 0; i < s.length; i++) a.push(s.charCodeAt(i)); return a; }
  function fromUtf8(bytes) { var s = ""; for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]); return decodeURIComponent(escape(s)); }
  function b64(bytes) {
    var out = "";
    for (var i = 0; i < bytes.length; i += 3) {
      var a = bytes[i], b = bytes[i + 1], c = bytes[i + 2];
      out += B64[a >> 2] + B64[((a & 3) << 4) | ((b || 0) >> 4)];
      if (i + 1 < bytes.length) out += B64[((b & 15) << 2) | ((c || 0) >> 6)];
      if (i + 2 < bytes.length) out += B64[c & 63];
    }
    return out;
  }
  function unb64(text) {
    var bytes = [], buf = 0, bits = 0;
    for (var i = 0; i < text.length; i++) {
      var v = B64.indexOf(text[i]);
      if (v < 0) return null;
      buf = (buf << 6) | v; bits += 6;
      if (bits >= 8) { bits -= 8; bytes.push((buf >> bits) & 255); }
    }
    return bytes;
  }
  function checksum(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return ("0000000" + (h >>> 0).toString(16)).slice(-8);
  }
  function exportCode(index) {
    if (index == null) index = G.active;
    var s = G.slots[index];
    if (!s) return "";
    var o = site(), badges = {};
    for (var k in o.badges) if (k.indexOf("lw-") === 0) badges[k] = o.badges[k];
    var body = b64(utf8(JSON.stringify({ v: VERSION, slot: s, crumbs: crumbs(), badges: badges })));
    return "LW" + VERSION + "-" + checksum(body) + "-" + body;
  }
  function importCode(text, index) {
    var m = /^LW(\d+)-([0-9a-f]{8})-([A-Za-z0-9_-]+)$/.exec(String(text || "").replace(/\s+/g, ""));
    if (!m) return { ok: false, error: "format" };
    if (checksum(m[3]) !== m[2]) return { ok: false, error: "checksum" };
    if (Number(m[1]) > VERSION) return { ok: false, error: "version" };
    var data = null;
    try { data = JSON.parse(fromUtf8(unb64(m[3]))); } catch (e) { data = null; }
    if (!isObj(data) || !isObj(data.slot)) return { ok: false, error: "format" };
    if (index == null) { index = -1; for (var i = 0; i < SLOTS; i++) if (!G.slots[i]) { index = i; break; } }
    if (!(index >= 0 && index < SLOTS)) return { ok: false, error: "full" };
    var wrapped = migrate({ v: Number(data.v) || 1, slots: [data.slot] });
    G.slots[index] = fill(wrapped.slots[0], freshSlot(wrapped.slots[0]));
    G.active = index;
    save();
    /* the wallet only ever goes up to the exported figure, so importing twice gives nothing extra */
    site(function (o) {
      if (typeof data.crumbs === "number" && isFinite(data.crumbs) && data.crumbs > o.crumbs) o.crumbs = Math.floor(data.crumbs);
      if (isObj(data.badges)) for (var k in data.badges) if (k.indexOf("lw-") === 0 && !o.badges[k]) o.badges[k] = String(data.badges[k]);
    });
    return { ok: true, index: index };
  }

  function _reset(storage, clk) {
    store = storage === undefined ? findStorage() : storage;
    if (clk) clock = clk;
    mem = {}; storageWorks = !!store; qIndex = null; wIndex = null;
    siteShadow = { crumbs: 0, right: 0, answered: 0, days: [], seen: {}, badges: {} };
    return load();
  }

  store = findStorage(); storageWorks = !!store; load();

  LW.state = {
    RULES: RULES, load: load, save: save, storageOk: function () { return storageWorks && !future; },
    newerSave: function () { return future; }, today: today, addDays: addDays,
    slots: slots, startSlot: startSlot, useSlot: useSlot, clearSlot: clearSlot, hasSlot: function () { return !!S(); },
    activeIndex: function () { return G.active; }, profile: profile, setProfile: setProfile,
    own: own, owns: owns, ownedCount: ownedCount, disown: disown, ownedIds: ownedIds, wear: wear, worn: worn, unwear: unwear,
    setFlag: setFlag, getFlag: getFlag, count: count, counter: counter, isEngineCounter: isEngineCounter, lastFight: lastFight,
    note: note, noted: noted, checkEarn: checkEarn, newlyEarned: newlyEarned, crewEffect: crewEffect,
    setting: setting, setSetting: setSetting,
    crumbs: crumbs, addCrumbs: addCrumbs, spend: spend, capLeft: capLeft, badge: badge, hasBadge: hasBadge,
    recordAnswer: recordAnswer, mastery: mastery, masteryName: masteryName, dueNow: dueNow, dueLater: dueLater, history: history,
    stop: stop, isCleared: isCleared, isMastered: isMastered, markNotesRead: markNotesRead, stopPoints: stopPoints,
    requiredStops: requiredStops, districtReady: districtReady, districtOpen: districtOpen, stopOpen: stopOpen,
    isMainStop: isMainStop, chorusBeaten: chorusBeaten, tide: tide,
    hasPage: hasPage, pages: pages, addPage: addPage, stats: function () { var s = need(); return JSON.parse(JSON.stringify(s.stats)); },
    playerForBattle: playerForBattle, finishBattle: finishBattle, exportCode: exportCode, importCode: importCode, _reset: _reset
  };
})(typeof window !== "undefined" ? window : globalThis);
