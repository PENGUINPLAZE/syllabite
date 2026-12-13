/* Low Water: battle rules  (window.LW.battle)
 * ------------------------------------------------------------------------------------------------
 * A fight as plain data plus the functions that move it on. No DOM, no storage, no timers. The UI
 * calls these in order and animates the `events` each call returns. Needs LW.marking. This file
 * never touches the save: every committed answer comes back with a `record`, and the UI hands the
 * whole result to LW.state.recordAnswer. The rules and the reasons for the numbers are in
 * bible/15-answer-mechanics.md.
 *
 * HOW THE UI DRIVES A FIGHT (the exact sequence)
 *   var p = LW.state.playerForBattle();            // brings the active crew member's effect
 *   var b = LW.battle.create(spec, p, LW.data.questions, rng);
 *   if (b.error) stop: there is nothing to ask ("no-questions").
 *   show b.opening (events: a crew effect that acts before the first turn)
 *   loop until LW.battle.isOver(b):
 *     1. LW.battle.moves(b)                        draw the four buttons, greyed ones with reasonText
 *     2. LW.battle.chooseMove(b, moveId, target)   -> { ok, error, events }
 *     3. LW.battle.nextQuestion(b)                 -> { question, view, move, target, comeback, part }
 *     4. var r = LW.battle.submitAnswer(b, response)
 *          r.ok === false     error "blank" | "unparsed": nothing was marked, ask again, no penalty.
 *                             (error "phase" | "pending": the call was out of order.)
 *          r.pending === true only for kind "short" marked partly or wrong. NOTHING HAS HAPPENED YET:
 *                             no hit, no miss, no log entry, and r.record is null. Show question.why,
 *                             the mark scheme with r.result.detail.points ticked, and the two buttons
 *                             "Continue" and "I think I was right". Then exactly one of:
 *                               r = LW.battle.confirm(b, r.resultId, { overruled: false })
 *                               r = LW.battle.confirm(b, r.resultId, { overruled: true, ticked: [scheme line indexes] })
 *                             Until then enemyTurn, chooseMove and submitAnswer all refuse (error "pending").
 *          otherwise          the answer is committed: r.outcome, r.events, r.record.
 *     5. LW.state.recordAnswer(r)                  once per committed result. It refuses a pending
 *                                                  result and a result already recorded.
 *     6. after "partly" or "wrong": show question.why before anything else, wait for Continue.
 *     7. LW.battle.enemyTurn(b)                    -> { ok, events }   the Rotes recite (skip it when
 *                                                  the answer ended the fight; a call then does nothing)
 *   var result = LW.battle.result(b);
 *   var paid = LW.state.finishBattle(result);
 *   var got = LW.state.newlyEarned();              // crew and deed items to announce
 *
 * FUNCTIONS
 *   create(spec, player, pool, rng) -> b
 *     spec    { kind: "stop" | "tutorial" | "strays" | "chorus",
 *               stop: "2.4",                 stop and tutorial fights
 *               stops: ["2.1", ...],          chorus: every stop in the district (main and side)
 *               district: "id", small: bool,  chorus: the district's id (or its Chorus's id), and
 *                                             whether it is a small Chorus
 *               last: "chem-1.1-q03" | [ids], chorus: the last sheet, as a structured question's id or
 *               lastCore: [ids],              a list of question ids in order; lastCore is used when the
 *                                             player may not see something in `last`. Left out, the fight
 *                                             picks a structured question from the district itself.
 *               rotes: n, hold: n,            optional overrides for stop fights (1 to 3 Rotes)
 *               slips: [setstraight ids],     optional: the sentences this stop's Rotes say, in order
 *                                             (the first Rote gets the first id). Otherwise picked here.
 *               allowSupplement: bool,        a Core player who chose to walk a side path
 *               ids: [questionId] }           strays: which due questions (default player.due)
 *     player  from LW.state.playerForBattle(): { tier, supplement, mastery {point: 0..4}, due [ids],
 *               history {id: {r, w, l}}, pages {point: 1}, effect }.
 *               effect is the active crew member's effect from data/crew.js, { type, n, text }, or null.
 *     pool    LW.data.questions (the whole array; the fight filters it)
 *     rng     function returning 0 <= x < 1. Use LW.battle.rng(seed) for a repeatable one.
 *   b.error is "no-questions" if there is nothing to ask (the fight is over before it starts).
 *   moves(b) -> [{ id: "ask" | "work" | "explain" | "setstraight", name, kinds, damage, all,
 *                  available, reason, reasonText, targets: [rote indexes], comeback }]
 *     reason: null | "none" (no question of that kind here) | "used" (all asked this fight) |
 *             "not-low" (no Rote at Hold 3 or less) | "comeback" (a missed question comes first) |
 *             "phase" (not in this part of a Chorus fight, or not the time to choose) |
 *             "stray" (the stray decides)
 *   chooseMove(b, moveId, target)  -> { ok, error, events }     picks the question too
 *   nextQuestion(b)                -> { question, view, move, target, comeback, part } | null
 *   submitAnswer(b, response)      -> { ok, error, pending, resultId, result, outcome, events, question,
 *                                       canOverrule, overruled, record }
 *     result is what LW.marking.mark returned. outcome "right" | "partly" | "wrong".
 *     record is null while pending; otherwise { resultId, fight (b.kind), move, comeback, overruled,
 *     done } and belongs to LW.state.recordAnswer.
 *   confirm(b, resultId, { overruled, ticked }) -> same shape, never pending. overruled in the
 *     answer is true only if the ticks lifted the outcome; ticks that change nothing are not an
 *     overrule. error "phase" (nothing is pending) | "result" (not the pending id).
 *   overrule(b, ticked)            short for confirm(b, <pending id>, { overruled: true, ticked })
 *   enemyTurn(b)                   -> { ok, error, events }     the Rotes recite; Footing may drop
 *   isOver(b) -> bool              result(b) -> summary (below)
 *
 * WHAT b LOOKS LIKE (read it freely, change it only through the functions)
 *   b.kind, b.phase ("choose" | "question" | "pending" | "feedback" | "over"), b.turn, b.won (null until over)
 *   b.footing, b.footingMax, b.footingTaken (all the Footing the Rotes have taken so far)
 *   b.opening [events]   what the crew effect did before the first turn (today only "steady")
 *   b.effect { type, n, text } | null     the crew effect in use, n clamped to the engine's limit
 *   b.rotes [{ index, hold, max, unfolded, point, sentence, chorus }]   sentence: HTML or null
 *   b.chorus { at, phases [{ type: "round" | "refrain" | "last", hold, max, group, context }] } or null
 *   b.log [{ id, kind, move, outcome, points, stop, comeback, overruled }]   committed answers only
 *
 * view (from nextQuestion), by question kind
 *   mcq, setstraight   order: option indexes in the order to show them. Send back the ORIGINAL index.
 *   spot               order: line indexes (never shuffled)
 *   order              order: item indexes, shuffled. Send back the player's arrangement of them.
 *   match              rightOrder: right-hand item indexes, shuffled. Send back, for each left item,
 *                      the original index of the right-hand item chosen.
 *   numeric            unit: the unit to print after the box, or "" if the player must type it
 *   short              marks
 *   every kind         showSource (bool: crew effect "lesson-tag"), showPage (bool: "page-turner"),
 *                      effectText (the crew member's line, present when either is true)
 *
 * EVENTS (plain objects, in the order they happen; every one has `type`)
 *   {type:"move", move, target}            {type:"question", id, comeback}
 *   {type:"right" | "partly" | "wrong", id, score, max, pending?}   pending: true = provisional, from
 *                                          a pending submitAnswer; the committed one follows from confirm
 *   {type:"explain", id}                   show question.why now (sent once per answer)
 *   {type:"overruled", id, score, max}     the player's ticks lifted the mark
 *   {type:"hit", target, amount, hold}     {type:"miss", target}
 *   {type:"steady", target, amount, hold}  a Rote regains Hold after a wrong Set straight
 *   {type:"unfold", target, point}         {type:"requeue", id, gap}   the question will come back
 *   {type:"recite", target, amount}        {type:"footing", amount, footing}   amount is negative for a loss
 *   {type:"effect", effect, amount, text}  the crew effect did something: "steady" (in b.opening),
 *                                          "ebb" (before its footing event), "soon" (before requeue)
 *   {type:"shield", text}                  crew effect soaked up a loss
 *   {type:"bonus", effect, amount, text}   crew effect added damage ("first-hit", "streak")
 *   {type:"phase", at, phase}              a Chorus moved to its next phase
 *   {type:"reshuffle"}                     every question has been asked; earlier ones may return
 *   {type:"won"} {type:"lost"}
 *   `text` on an effect event is the line to show: the crew member's own effect.text.
 *
 * result(b) -> { kind, stop, district, small, won, error, turns, footing, footingMax,
 *                footingLost   Footing missing at the end (footingMax - footing),
 *                footingTaken  all the Footing the Rotes took, whatever came back later,
 *                dryFeet       won, footingLost 0 and no wrong answer,
 *                flawless      won with no wrong and no partly right answer,
 *                questions (the log), right, partly, wrong, missed [ids],
 *                moves { ask, work, explain, setstraight }   times each move was used,
 *                setStraight   right answers given under Set straight (Rotes unfolded that way),
 *                pages [points], bonusCrumbs (crew effect "glean"), effect { type, n, text } | null }
 *   Hand it to LW.state.finishBattle.
 *
 * CREW EFFECTS
 *   EFFECTS[type] = { n (the most the engine allows), rule(n) (the engine's wording), text (rule at n) }
 *   cleanEffect(effect) -> { type, n, text } | null   n clamped to 1..EFFECTS[type].n, text = the crew
 *                                                    data's own text, or rule(n) when it has none
 *   effectText(effect)  -> the line to show players (crew data first, the rule only as a fallback)
 *   effectRule(effect)  -> the rule in the engine's words, with that crew member's real n
 *
 * Also: RULES (every number), MOVES, REASONS, rng(seed), moveFor(kind).
 */
(function (root) {
  "use strict";
  var LW = root.LW = root.LW || {};

  var RULES = {
    footing: 12,              // the player's Footing at the start of every fight
    rotes: { tutorial: 1, stop: 2, max: 3 },
    hold: { tutorial: 5, stop: 8, three: 5 },   // Hold per Rote (three: when a stop fight has 3 Rotes)
    damage: { ask: 2, work: 4, explain: 3, setstraight: 0 },   // explain hits every Rote
    lowAt: 3,                 // Set straight works on a Rote at this Hold or less
    setStraightFooting: 1,    // Footing regained by a right Set straight
    setStraightSlip: 2,       // Hold a Rote regains after a wrong Set straight
    recite: 1,                // Footing each reciting Rote takes
    requeueGap: 2,            // a missed question returns after this many other questions
    dueFirst: 3,              // at most this many strays are pulled into one stop fight
    chorus: { holdPerStop: 3, holdMin: 6, holdMax: 12, refrainSmall: 2, refrain: 3,
              reciteWrong: 2, recitePartly: 1, phaseFooting: 3 },
    strays: { max: 5 }
  };

  var MOVES = [
    { id: "ask", name: "Ask", kinds: ["mcq"], all: false },
    { id: "work", name: "Work it out", kinds: ["numeric", "order", "match"], all: false },
    { id: "explain", name: "Explain", kinds: ["short"], all: true },
    { id: "setstraight", name: "Set straight", kinds: ["setstraight", "spot"], all: false }
  ];
  var MOVE = {}; MOVES.forEach(function (m) { MOVE[m.id] = m; });
  var KIND_MOVE = {}; MOVES.forEach(function (m) { m.kinds.forEach(function (k) { KIND_MOVE[k] = m.id; }); });

  /* What a crew member may do. Nothing here shows, hides or answers anything in a question.
     n is the most the engine allows; crew data may give a smaller n, never a larger one.
     rule(n) is the engine's own wording for that n. It is a fallback: what players read is the
     crew member's own effect.text (see effectText). */
  function s(n, one, many) { return n + " " + (n === 1 ? one : many); }
  var EFFECTS = {
    "shield":      { n: 1, rule: function () { return "The first time a wrong answer would cost Footing in a fight, it does not."; } },
    "lesson-tag":  { n: 0, rule: function () { return "Every question shows which stop and syllabus point it comes from."; } },
    "soon":        { n: 1, rule: function (n) { return "A missed question comes back after " + s(n, "other question", "other questions") + ", not " + RULES.requeueGap + "."; } },
    "first-hit":   { n: 2, rule: function (n) { return "Your first right answer in a fight takes " + n + " extra Hold."; } },
    "steady":      { n: 2, rule: function (n) { return "You start each fight with " + n + " more Footing."; } },
    "ebb":         { n: 1, rule: function (n) { return "You get " + n + " Footing back each time a Rote unfolds."; } },
    "glean":       { n: 2, rule: function (n) { return s(n, "extra crumb", "extra crumbs") + " for each fight you win."; } },
    "page-turner": { n: 0, rule: function () { return "After a miss, the explanation comes with a link to the Almanac page."; } },
    "streak":      { n: 1, rule: function (n) { return "Every third right answer in a row takes " + n + " extra Hold."; } }
  };
  Object.keys(EFFECTS).forEach(function (k) { EFFECTS[k].text = EFFECTS[k].rule(EFFECTS[k].n); });   // wording at the largest n

  /* { type, n, text } as the fight will use it, or null for an unknown type. n is clamped to 1..max. */
  function cleanEffect(e) {
    if (!e || !Object.prototype.hasOwnProperty.call(EFFECTS, e.type)) return null;
    var max = EFFECTS[e.type].n, n = Math.floor(Number(e.n));
    if (!(n >= 1)) n = max;
    if (n > max) n = max;
    var out = { type: e.type, n: n };
    out.text = typeof e.text === "string" && e.text.trim() ? e.text : EFFECTS[e.type].rule(n);
    return out;
  }
  /* The rule in the engine's words, with the n this crew member really has. */
  function effectRule(e) { var c = cleanEffect(e); return c ? EFFECTS[c.type].rule(c.n) : ""; }
  /* The line to show players: the crew member's own effect.text, or the rule if it has none. */
  function effectText(e) { var c = cleanEffect(e); return c ? c.text : ""; }

  var REASONS = {
    none: "Nothing of this kind at this stop yet.",
    used: "You have used every one of these this fight.",
    "not-low": "No Rote is at Hold " + RULES.lowAt + " or less yet.",
    comeback: "The one you missed comes first.",
    phase: "Not in this part of the fight.",
    stray: "The stray picks the question."
  };

  /* ------------------------------------------------------------- small helpers ------------ */
  function rng(seed) {
    seed = (seed | 0) || 1;
    return function () {
      seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffled(arr, rand) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rand() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function range(n) { var a = []; for (var i = 0; i < n; i++) a.push(i); return a; }
  function isIdentity(a) { for (var i = 0; i < a.length; i++) if (a[i] !== i) return false; return true; }
  function mixed(n, rand) {
    var a = shuffled(range(n), rand), guard = 0;
    while (n > 1 && isIdentity(a) && guard++ < 20) a = shuffled(range(n), rand);
    if (n > 1 && isIdentity(a)) { a[0] = 1; a[1] = 0; }
    return a;
  }
  function effectOf(b, type) { return b.effect && b.effect.type === type ? b.effect : null; }
  function effectN(b, type) { var e = effectOf(b, type); return e ? e.n : 0; }
  /* an event that says the crew member's effect just did something, with the line to show */
  function fx(b, amount) { return { type: "effect", effect: b.effect.type, amount: amount, text: b.effect.text }; }
  function holding(b) { return b.rotes.filter(function (r) { return !r.unfolded; }); }
  function minMastery(b, q) {
    var m = 4, pts = q.points || [];
    if (!pts.length) return 0;
    pts.forEach(function (p) { m = Math.min(m, b.player.mastery[p] || 0); });
    return m;
  }

  /* ------------------------------------------------------------- picking questions -------- */
  function allowed(b, q) { return q.tier !== "supplement" || b.player.supplement || b.spec.allowSupplement; }

  function weight(b, q) {
    var h = b.player.history[q.id], w = 0, m = minMastery(b, q);
    if (b.dueSet[q.id]) w += 100;                 // a stray that is due comes first
    w += (4 - m) * 10;                            // weak points before strong ones
    if (!h) w += 8;                               // never seen
    else if (h.l === "w" || h.l === "p") w += 12; // last time was a miss
    if (q.level === "challenge" && m < 2) w -= 200; // hard ones wait until the point is drying (level 2)
    return w + b.rand() * 5;
  }

  /* Unasked questions of these kinds. stops: optional array to restrict to. */
  function candidates(b, kinds, stops, includeAsked) {
    return b.pool.filter(function (q) {
      if (kinds.indexOf(q.kind) < 0) return false;
      if (!includeAsked && b.asked[q.id]) return false;
      if (b.reserved[q.id]) return false;
      if (stops && stops.indexOf(q.stop) < 0) return false;
      return true;
    });
  }
  function best(b, list) {
    var top = null, topW = -Infinity;
    list.forEach(function (q) { var w = weight(b, q); if (w > topW) { topW = w; top = q; } });
    return top;
  }
  function dueCap(b, list) {
    /* only the first few strays jump the queue in one fight, so a fight is not all old misses */
    if (b.duePulled < RULES.dueFirst) return list;
    var rest = list.filter(function (q) { return !b.dueSet[q.id]; });
    return rest.length ? rest : list;
  }

  /* ------------------------------------------------------------- create ------------------- */
  function create(spec, player, pool, rand) {
    spec = spec || {}; player = player || {};
    var b = {
      kind: spec.kind || "stop", spec: spec, rand: rand || rng(1),
      player: { tier: player.tier || "core", supplement: !!player.supplement, mastery: player.mastery || {},
        due: player.due || [], history: player.history || {}, pages: player.pages || {} },
      effect: cleanEffect(player.effect),
      phase: "choose", turn: 1, won: null, error: null, opening: [], pending: null, seq: 0, footingTaken: 0,
      footing: RULES.footing, footingMax: RULES.footing,
      rotes: [], chorus: null, strays: null,
      pool: [], byId: {}, asked: {}, askedCount: 0, reserved: {}, dueSet: {}, duePulled: 0,
      requeue: [], current: null, last: null, log: [], waiveLow: false,
      used: { shield: false, firstHit: false }, streak: 0, stopsUsed: {}
    };
    b.footingMax += effectN(b, "steady"); b.footing = b.footingMax;
    if (effectOf(b, "steady")) b.opening.push(fx(b, effectN(b, "steady")));
    b.player.due.forEach(function (id) { b.dueSet[id] = 1; });

    var stops = b.kind === "chorus" ? (spec.stops || []) : spec.stop ? [spec.stop] : null;
    (pool || []).forEach(function (q) {
      b.byId[q.id] = q;
      if (!allowed(b, q)) return;
      if (b.kind === "strays") return;
      if (stops && stops.indexOf(q.stop) < 0) return;
      if (q.solo === false) return;                 // only makes sense inside its structured question
      b.pool.push(q);
    });

    if (b.kind === "strays") setupStrays(b);
    else if (b.kind === "chorus") setupChorus(b, pool || []);
    else setupStop(b);

    if (!b.error && b.kind !== "strays" && !b.pool.length) b.error = "no-questions";
    if (b.error) { b.phase = "over"; b.won = null; }
    else ensureMoves(b, []);
    return b;
  }

  function setupStop(b) {
    var spec = b.spec, n = spec.rotes || RULES.rotes[b.kind === "tutorial" ? "tutorial" : "stop"];
    n = Math.max(1, Math.min(RULES.rotes.max, n));
    var hold = spec.hold || (b.kind === "tutorial" ? RULES.hold.tutorial : n >= 3 ? RULES.hold.three : RULES.hold.stop);

    /* each Rote sits on one syllabus point: pages the player lacks first, and among those the
       points no question tests, because unfolding the Rote is the only way to get that page */
    var points = [], hasQ = {};
    b.pool.forEach(function (q) { (q.points || []).forEach(function (p) { hasQ[p] = 1; }); });
    var ls = LW.data && LW.data.lessons && LW.data.lessons.stops && LW.data.lessons.stops[spec.stop];
    if (spec.points) points = spec.points.slice();
    else if (ls) points = ls.points.filter(function (p) { return p.tier !== "supplement" || b.player.supplement || spec.allowSupplement; })
      .map(function (p) { return p.id; });
    else points = Object.keys(hasQ).filter(function (p) { return p.indexOf(spec.stop + ".") === 0; }).sort();
    var rank = function (p) { return (b.player.pages[p] ? 2 : 0) + (hasQ[p] ? 1 : 0); };
    points = shuffled(points, b.rand).sort(function (x, y) { return rank(x) - rank(y); });

    var slips = shuffled(b.pool.filter(function (q) { return q.kind === "setstraight"; }), b.rand);
    /* the story can name the sentences the Rotes at this stop say (spec.slips, setstraight ids) */
    var namedSlips = (spec.slips || []).map(function (id) { return b.byId[id]; })
      .filter(function (q) { return q && q.kind === "setstraight" && b.pool.indexOf(q) > -1; });
    for (var i = 0; i < n; i++) {
      var point = points.length ? points[i % points.length] : null;
      var at = -1, slip = null;
      if (namedSlips.length) {
        slip = namedSlips.shift(); slips.splice(slips.indexOf(slip), 1);
        if (!b.player.pages[(slip.points || [])[0]] || !point) point = (slip.points || [])[0] || point;
      } else {
        for (var k = 0; k < slips.length; k++) if ((slips[k].points || []).indexOf(point) > -1) { at = k; break; }
        if (at < 0 && slips.length) at = 0;
        slip = at > -1 ? slips.splice(at, 1)[0] : null;
      }
      if (slip) b.reserved[slip.id] = 1;            // kept for this Rote's own Set straight
      b.rotes.push({ index: i, hold: hold, max: hold, unfolded: false, point: point,
        sentence: slip ? slip.wrong : null, slip: slip ? slip.id : null, chorus: false });
    }
  }

  function setupStrays(b) {
    var ids = (b.spec.ids || b.player.due).filter(function (id) { return b.byId[id] && allowedStray(b, b.byId[id]); })
      .slice(0, RULES.strays.max);
    if (!ids.length) { b.error = "no-questions"; return; }
    b.strays = { queue: [] };
    ids.forEach(function (id, i) {
      var q = b.byId[id];
      b.pool.push(q);
      b.rotes.push({ index: i, hold: 1, max: 1, unfolded: false, point: (q.points || [])[0] || null,
        sentence: q.kind === "setstraight" ? q.wrong : null, slip: null, chorus: false, qid: id });
      b.strays.queue.push(i);
    });
  }
  /* a stray is a question the player has already met, so tier does not shut it out */
  function allowedStray(b, q) { return !!q; }

  function setupChorus(b, fullPool) {
    var spec = b.spec, C = RULES.chorus, stops = spec.stops || [], phases = [];
    /* weakest stops sing first */
    var avg = function (stop) {
      var qs = b.pool.filter(function (q) { return q.stop === stop; }), t = 0, n = 0;
      qs.forEach(function (q) { t += minMastery(b, q); n++; });
      return n ? t / n : 0;
    };
    var cycle = shuffled(stops.filter(function (s) { return b.pool.some(function (q) { return q.stop === s; }); }), b.rand)
      .sort(function (x, y) { return avg(x) - avg(y); });

    /* last sheet: one structured question, parts in order. Chosen first so its parts stay unseen. */
    var groups = {};
    fullPool.forEach(function (q) {
      if (!q.group || stops.indexOf(q.stop) < 0) return;
      (groups[q.group] = groups[q.group] || []).push(q);
    });
    var usable = Object.keys(groups).filter(function (g) {
      return groups[g].length >= 2 && groups[g].every(function (q) { return allowed(b, q) && KIND_MOVE[q.kind]; });
    });
    var last = null, named = spec.last;
    /* the district can name its last sheet: a structured question's id, or a list of question ids
       in order. lastCore is the list for a player who does not take supplement questions. */
    var byId = {}; fullPool.forEach(function (q) { byId[q.id] = q; });
    var fits = function (ids) { return Array.isArray(ids) && ids.length >= 2 && ids.every(function (id) { return byId[id] && allowed(b, byId[id]) && KIND_MOVE[byId[id].kind]; }); };
    if (typeof named === "string") named = groups[named] ? groups[named].slice().sort(function (x, y) { return (x.partIndex || 0) - (y.partIndex || 0); }).map(function (q) { return q.id; }) : null;
    if (!fits(named)) named = fits(spec.lastCore) ? spec.lastCore : null;
    if (named) {
      named.forEach(function (id) { b.reserved[id] = 1; if (b.pool.indexOf(byId[id]) < 0) b.pool.push(byId[id]); });
      last = { type: "last", group: typeof spec.last === "string" && groups[spec.last] ? spec.last : null, parts: named.slice(), at: 0,
        hold: named.length, max: named.length, context: byId[named[0]].context || "" };
    } else if (usable.length) {
      var score = function (g) {
        var done = 0; groups[g].forEach(function (q) { var h = b.player.history[q.id]; if (h) done += h.r; });
        return done * 10 - groups[g].length + b.rand();
      };
      var pick = usable.map(function (g) { return { g: g, s: score(g) }; }).sort(function (x, y) { return x.s - y.s; })[0].g;
      var parts = groups[pick].slice().sort(function (x, y) { return (x.partIndex || 0) - (y.partIndex || 0); });
      parts.forEach(function (q) { b.reserved[q.id] = 1; if (b.pool.indexOf(q) < 0) b.pool.push(q); });
      last = { type: "last", group: pick, parts: parts.map(function (q) { return q.id; }), at: 0,
        hold: parts.length, max: parts.length, context: parts[0].context || "" };
    }

    var roundHold = Math.max(C.holdMin, Math.min(C.holdMax, C.holdPerStop * cycle.length));
    phases.push({ type: "round", hold: roundHold, max: roundHold });
    var k = spec.small ? C.refrainSmall : C.refrain;
    var slips = b.pool.filter(function (q) { return (q.kind === "setstraight" || q.kind === "spot") && !b.reserved[q.id]; });
    if (slips.length >= k + 1) phases.push({ type: "refrain", hold: k, max: k });
    if (last) phases.push(last);

    b.chorus = { at: 0, phases: phases, cycle: cycle, ci: 0 };
    b.rotes.push({ index: 0, hold: roundHold, max: roundHold, unfolded: false, point: null, sentence: null, slip: null, chorus: true });
    if (!cycle.length) b.error = "no-questions";
  }

  /* ------------------------------------------------------------- moves -------------------- */
  function chorusPhase(b) { return b.chorus ? b.chorus.phases[b.chorus.at] : null; }

  function readyComeback(b) {
    for (var i = 0; i < b.requeue.length; i++) {
      var r = b.requeue[i];
      if (r.at > b.askedCount) continue;
      var q = b.byId[r.id], move = KIND_MOVE[q.kind];
      if (move === "setstraight" && !lowTargets(b).length) continue;   // waits until a Rote is low again
      return r;
    }
    return null;
  }
  function lowTargets(b) {
    return holding(b).filter(function (r) { return b.waiveLow || r.hold <= RULES.lowAt; }).map(function (r) { return r.index; });
  }
  function slipList(b, rote) {
    /* the Rote's own sentence first, then any other slip at the stop that no other Rote is holding */
    if (rote && rote.slip && !b.asked[rote.slip]) return [b.byId[rote.slip]];
    return b.pool.filter(function (q) {
      if (q.kind !== "setstraight" && q.kind !== "spot") return false;
      if (b.asked[q.id]) return false;
      if (b.kind === "chorus") return !b.reserved[q.id];
      if (b.reserved[q.id]) return !b.rotes.some(function (r) { return r.slip === q.id && !r.unfolded && r !== rote; });
      return true;
    });
  }
  function slipFor(b, rote) { var l = slipList(b, rote); return l.length === 1 ? l[0] : best(b, l); }
  function hasSlip(b, rote) { return slipList(b, rote).length > 0; }
  function kindExists(b, kinds) { return b.pool.some(function (q) { return kinds.indexOf(q.kind) > -1 && (!b.reserved[q.id] || q.kind === "setstraight"); }); }

  function moves(b) {
    var out = [], targetsAll = holding(b).map(function (r) { return r.index; });
    var ph = chorusPhase(b), come = b.phase === "choose" ? readyComeback(b) : null;
    var stray = b.strays && b.strays.queue.length ? b.byId[b.rotes[b.strays.queue[0]].qid] : null;
    var part = ph && ph.type === "last" ? b.byId[ph.parts[ph.at]] : null;

    MOVES.forEach(function (m) {
      var o = { id: m.id, name: m.name, kinds: m.kinds.slice(), damage: RULES.damage[m.id], all: m.all,
        available: true, reason: null, reasonText: "", targets: m.all ? targetsAll.slice() : targetsAll.slice(), comeback: false };
      var block = function (code) { o.available = false; o.reason = code; o.reasonText = REASONS[code]; o.targets = []; };
      if (b.phase !== "choose") { block("phase"); out.push(o); return; }

      if (stray) {
        if (KIND_MOVE[stray.kind] !== m.id) block("stray"); else o.targets = [b.strays.queue[0]];
      } else if (part) {
        if (KIND_MOVE[part.kind] !== m.id) block("phase"); else o.targets = [0];
      } else if (come) {
        if (KIND_MOVE[b.byId[come.id].kind] !== m.id) block("comeback");
        else { o.comeback = true; if (m.id === "setstraight") o.targets = lowTargets(b); }
      } else if (ph && ph.type === "refrain") {
        if (m.id !== "setstraight") block("phase");
        else if (!hasSlip(b, null)) block("used");
      } else if (m.id === "setstraight") {
        var low = lowTargets(b);
        if (!kindExists(b, m.kinds)) block("none");
        else if (!low.length) block("not-low");
        else {
          var ok = low.filter(function (i) { return hasSlip(b, b.rotes[i]); });
          if (!ok.length) block("used"); else o.targets = ok;
        }
      } else {
        if (!kindExists(b, m.kinds)) block("none");
        else if (!candidates(b, m.kinds).length) block("used");
      }
      out.push(o);
    });

    return out;
  }

  /* Called whenever the player is about to choose. If nothing can be asked, loosen things in
     three steps rather than leave a fight nobody can finish. */
  function ensureMoves(b, events) {
    var any = function () { return moves(b).some(function (o) { return o.available; }); };
    if (b.phase !== "choose" || any()) return;
    if (b.requeue.length) { b.requeue.forEach(function (r) { r.at = b.askedCount; }); if (any()) return; }
    var freed = false;
    Object.keys(b.asked).forEach(function (id) {
      if (!b.requeue.some(function (r) { return r.id === id; })) { delete b.asked[id]; freed = true; }
    });
    if (freed) events.push({ type: "reshuffle" });
    if (any()) return;
    b.waiveLow = true;        // a stop with nothing but slips: Set straight works at any Hold
  }

  function chooseMove(b, moveId, target) {
    var events = [];
    if (b.phase !== "choose") return { ok: false, error: "phase", events: events };
    var list = moves(b), m = null;
    list.forEach(function (o) { if (o.id === moveId) m = o; });
    if (!m) return { ok: false, error: "move", events: events };
    if (!m.available) return { ok: false, error: m.reason, events: events };
    if (target == null || m.targets.indexOf(target) < 0) target = m.targets[0];

    var ph = chorusPhase(b), q = null, comeback = false;
    if (b.strays) q = b.byId[b.rotes[b.strays.queue[0]].qid];
    else if (ph && ph.type === "last") q = b.byId[ph.parts[ph.at]];
    else if (m.comeback) {
      var r = readyComeback(b);
      q = b.byId[r.id]; comeback = true;
      b.requeue.splice(b.requeue.indexOf(r), 1);
    } else if (moveId === "setstraight") q = slipFor(b, ph ? null : b.rotes[target]);
    else if (b.kind === "chorus") {
      /* the round goes stop by stop, so the whole district gets asked */
      var C = b.chorus, n = C.cycle.length;
      for (var i = 0; i < n && !q; i++) {
        var stop = C.cycle[(C.ci + i) % n];
        var c = dueCap(b, candidates(b, MOVE[moveId].kinds, [stop]));
        if (c.length) { q = best(b, c); C.ci = (C.ci + i + 1) % n; }
      }
    } else q = best(b, dueCap(b, candidates(b, MOVE[moveId].kinds)));
    if (!q) return { ok: false, error: "used", events: events };

    if (b.dueSet[q.id] && !b.asked[q.id]) b.duePulled++;
    b.asked[q.id] = (b.asked[q.id] || 0) + 1; b.askedCount++;
    b.stopsUsed[q.stop] = (b.stopsUsed[q.stop] || 0) + 1;
    b.current = { q: q, move: moveId, target: target, comeback: comeback, view: makeView(b, q) };
    b.phase = "question";
    events.push({ type: "move", move: moveId, target: target });
    events.push({ type: "question", id: q.id, comeback: comeback });
    return { ok: true, events: events };
  }

  function makeView(b, q) {
    var v = { showSource: !!effectOf(b, "lesson-tag"), showPage: !!effectOf(b, "page-turner") };
    if (v.showSource || v.showPage) v.effectText = b.effect.text;
    if (q.kind === "mcq") v.order = q.fixed ? range(q.options.length) : shuffled(range(q.options.length), b.rand);
    else if (q.kind === "setstraight") v.order = shuffled(range(q.options.length), b.rand);
    else if (q.kind === "spot") v.order = range(q.lines.length);
    else if (q.kind === "order") v.order = mixed(q.items.length, b.rand);
    else if (q.kind === "match") v.rightOrder = mixed(q.pairs.length, b.rand);
    else if (q.kind === "numeric") v.unit = q.askUnit ? "" : (q.answer && q.answer.unit) || "";
    else if (q.kind === "short") v.marks = q.marks;
    return v;
  }

  function nextQuestion(b) {
    if (b.phase !== "question" || !b.current) return null;
    var ph = chorusPhase(b), c = b.current;
    return { question: c.q, view: c.view, move: c.move, target: c.target, comeback: c.comeback,
      part: ph && ph.type === "last" ? { at: ph.at, of: ph.parts.length, group: ph.group } : null };
  }

  /* ------------------------------------------------------------- answering ---------------- */
  function damageFor(move, outcome) {
    var d = RULES.damage[move] || 0;
    if (outcome === "right") return d;
    if (outcome === "partly") return Math.max(1, Math.floor(d / 2));
    return 0;
  }
  function hit(b, rote, amount, events) {
    if (rote.unfolded || amount <= 0) return;
    rote.hold = Math.max(0, rote.hold - amount);
    events.push({ type: "hit", target: rote.index, amount: amount, hold: rote.hold });
    if (rote.hold === 0 && !rote.chorus) unfold(b, rote, events);
  }
  function unfold(b, rote, events) {
    rote.unfolded = true; rote.hold = 0;
    events.push({ type: "unfold", target: rote.index, point: rote.point });
    var back = effectN(b, "ebb");
    if (back && b.footing < b.footingMax) { events.push(fx(b, Math.min(back, b.footingMax - b.footing))); gainFooting(b, back, events); }
  }
  function gainFooting(b, n, events) {
    var to = Math.min(b.footingMax, b.footing + n);
    if (to !== b.footing) { events.push({ type: "footing", amount: to - b.footing, footing: to }); b.footing = to; }
  }
  function advanceChorus(b, events) {
    var C = b.chorus, rote = b.rotes[0];
    if (rote.hold > 0) return;
    C.at++;
    if (C.at >= C.phases.length) { rote.unfolded = true; events.push({ type: "unfold", target: 0, point: null }); return; }
    var ph = C.phases[C.at];
    rote.hold = ph.hold; rote.max = ph.max;
    b.requeue = [];                                   // misses from the phase before are left for tomorrow
    events.push({ type: "phase", at: C.at, phase: ph.type });
    gainFooting(b, RULES.chorus.phaseFooting, events);
  }
  function checkWon(b, events) {
    if (b.phase === "over") return;
    if (!holding(b).length) { b.phase = "over"; b.won = true; events.push({ type: "won" }); }
  }

  /* Apply what a committed outcome does to the fight. */
  function apply(b, outcome, events) {
    var c = b.current, q = c.q, ph = chorusPhase(b), L = b.last;
    var gain = damageFor(c.move, outcome);

    if (b.strays) {
      var stray = b.rotes[c.target];
      if (outcome === "right") { L.hit = [stray.index]; hit(b, stray, 1, events); b.strays.queue.splice(b.strays.queue.indexOf(stray.index), 1); }
      else { b.strays.queue.push(b.strays.queue.shift()); events.push({ type: "miss", target: stray.index }); events.push({ type: "requeue", id: q.id }); }
      return;
    }
    if (ph && (ph.type === "last" || ph.type === "refrain")) {
      var rote0 = b.rotes[0];
      var passed = ph.type === "last" ? outcome !== "wrong" : outcome === "right";
      if (passed) {
        L.hit = [0]; if (ph.type === "last") ph.at++;
        hit(b, rote0, 1, events); ph.hold = rote0.hold;
        if (ph.type === "refrain") dropRequeue(b, q.id);
      } else {
        events.push({ type: "miss", target: 0 });
        if (ph.type === "refrain") { b.requeue.push({ id: q.id, at: b.askedCount + 1 }); events.push({ type: "requeue", id: q.id }); }
      }
      advanceChorus(b, events);
      return;
    }

    if (c.move === "setstraight") {
      var t = b.rotes[c.target];
      if (outcome === "right") {
        L.hit = [t.index];
        hit(b, t, t.hold, events);
        if (t.chorus) { ph.hold = 0; }
        gainFooting(b, RULES.setStraightFooting, events);
      } else {
        var to = Math.min(t.max, t.hold + RULES.setStraightSlip);
        events.push({ type: "miss", target: t.index });
        if (to !== t.hold) { events.push({ type: "steady", target: t.index, amount: to - t.hold, hold: to }); t.hold = to; if (ph) ph.hold = to; }
      }
    } else if (gain > 0) {
      var bonus = 0;
      if (outcome === "right") {
        if (effectOf(b, "first-hit") && !b.used.firstHit) { b.used.firstHit = true; bonus += effectN(b, "first-hit"); events.push({ type: "bonus", effect: "first-hit", amount: effectN(b, "first-hit"), text: b.effect.text }); }
        if (effectOf(b, "streak") && b.streak > 0 && b.streak % 3 === 0) { bonus += effectN(b, "streak"); events.push({ type: "bonus", effect: "streak", amount: effectN(b, "streak"), text: b.effect.text }); }
      }
      var targets = MOVE[c.move].all ? holding(b) : [b.rotes[c.target]];
      targets.forEach(function (r) { if (L.hit.indexOf(r.index) < 0) L.hit.push(r.index); hit(b, r, gain + bonus, events); });
      if (ph) ph.hold = b.rotes[0].hold;
    } else {
      events.push({ type: "miss", target: c.target });
    }

    if (outcome !== "right") {
      var soon = effectOf(b, "soon"), gap = soon ? Math.min(effectN(b, "soon"), RULES.requeueGap) : RULES.requeueGap;
      b.requeue.push({ id: q.id, at: b.askedCount + gap });
      if (soon && gap < RULES.requeueGap) events.push(fx(b, gap));
      events.push({ type: "requeue", id: q.id, gap: gap });
    }
    if (b.chorus) advanceChorus(b, events);
  }
  function dropRequeue(b, id) { b.requeue = b.requeue.filter(function (r) { return r.id !== id; }); }

  /* The answer stands: change the fight, write the log, and hand back what the save needs. */
  function commit(b, id, result, outcome, overruled, events) {
    var c = b.current, q = c.q;
    events.push({ type: outcome, id: q.id, score: result.score, max: result.max });
    b.streak = outcome === "right" ? b.streak + 1 : 0;
    b.last = { id: id, q: q, result: result, outcome: outcome, hit: [], move: c.move, target: c.target, overruled: overruled };
    b.log.push({ id: q.id, kind: q.kind, move: c.move, outcome: outcome, points: (q.points || []).slice(), stop: q.stop,
      comeback: c.comeback, overruled: overruled });
    b.pending = null;
    b.phase = "feedback";
    apply(b, outcome, events);
    if (outcome !== "right" && !c.explained) events.push({ type: "explain", id: q.id });
    checkWon(b, events);
    return { ok: true, pending: false, resultId: id, result: result, outcome: outcome, events: events, question: q,
      canOverrule: false, overruled: overruled,
      record: { resultId: id, fight: b.kind, move: c.move, comeback: c.comeback, overruled: overruled, done: false } };
  }

  function submitAnswer(b, response) {
    if (b.phase === "pending") return { ok: false, error: "pending", events: [], resultId: b.pending.id };
    if (b.phase !== "question" || !b.current) return { ok: false, error: "phase", events: [] };
    var c = b.current, q = c.q, result = LW.marking.mark(q, response);
    if (result.detail.blank) return { ok: false, error: "blank", events: [], result: result, question: q };
    if (q.kind === "numeric" && result.detail.reason === "unparsed") return { ok: false, error: "unparsed", events: [], result: result, question: q };
    var outcome = LW.marking.outcome(result), id = "r" + (++b.seq);
    if (q.kind === "short" && outcome !== "right" && result.detail.canOverrule) {
      /* The player may still say "I think I was right". Nothing has happened to the fight yet and
         there is nothing to record: the UI shows the explanation and the mark scheme, then calls
         confirm with the player's decision. */
      b.pending = { id: id, result: result, outcome: outcome };
      b.phase = "pending"; c.explained = true;
      return { ok: true, pending: true, resultId: id, result: result, outcome: outcome, question: q, canOverrule: true,
        overruled: false, record: null,
        events: [{ type: outcome, id: q.id, score: result.score, max: result.max, pending: true }, { type: "explain", id: q.id }] };
    }
    return commit(b, id, result, outcome, false, []);
  }

  var RANK = { wrong: 0, partly: 1, right: 2 };
  /* Commit a pending short answer. opts.overruled: the player ticked mark-scheme lines (opts.ticked,
     indexes into question.scheme) and the game believes them. Ticks that do not lift the outcome
     change nothing and are not counted as an overrule. */
  function confirm(b, resultId, opts) {
    if (b.phase !== "pending" || !b.pending) return { ok: false, error: "phase", events: [] };
    if (resultId !== b.pending.id) return { ok: false, error: "result", events: [], resultId: b.pending.id };
    var P = b.pending, q = b.current.q, result = P.result, outcome = P.outcome, overruled = false, events = [];
    if (opts && opts.overruled) {
      var r2 = LW.marking.selfMark(q, P.result, opts.ticked || []), o2 = LW.marking.outcome(r2);
      if (RANK[o2] > RANK[outcome]) {
        result = r2; outcome = o2; overruled = true;
        events.push({ type: "overruled", id: q.id, score: r2.score, max: r2.max });
      }
    }
    return commit(b, P.id, result, outcome, overruled, events);
  }
  /* Short for confirm(b, <the pending id>, { overruled: true, ticked }). */
  function overrule(b, ticked) {
    if (b.phase !== "pending" || !b.pending) return { ok: false, error: "phase", events: [] };
    return confirm(b, b.pending.id, { overruled: true, ticked: ticked });
  }

  /* ------------------------------------------------------------- the Rotes' turn ---------- */
  function enemyTurn(b) {
    var events = [];
    if (b.phase === "pending") return { ok: false, error: "pending", events: events, resultId: b.pending.id };
    if (b.phase !== "feedback") return { ok: false, error: "phase", events: events };
    var L = b.last, loss = 0;
    if (b.chorus) {
      loss = L.outcome === "wrong" ? RULES.chorus.reciteWrong : L.outcome === "partly" ? RULES.chorus.recitePartly : 0;
      if (loss) events.push({ type: "recite", target: 0, amount: loss });
    } else if (b.strays) {
      if (L.outcome === "wrong") { loss = RULES.recite; events.push({ type: "recite", target: L.target, amount: loss }); }
    } else {
      /* a Rote you have just hit loses its place and stays quiet; the others recite */
      holding(b).forEach(function (r) {
        if (L.hit.indexOf(r.index) > -1) return;
        loss += RULES.recite; events.push({ type: "recite", target: r.index, amount: RULES.recite });
      });
    }
    if (loss && L.outcome === "wrong" && effectOf(b, "shield") && !b.used.shield) {
      b.used.shield = true; loss = 0; events.push({ type: "shield", text: b.effect.text });
    }
    if (loss) {
      b.footingTaken += Math.min(loss, b.footing);
      b.footing = Math.max(0, b.footing - loss);
      events.push({ type: "footing", amount: -loss, footing: b.footing });
    }
    b.current = null;
    if (b.footing <= 0) { b.phase = "over"; b.won = false; events.push({ type: "lost" }); }
    else { b.phase = "choose"; b.turn++; ensureMoves(b, events); }
    return { ok: true, events: events };
  }

  function isOver(b) { return b.phase === "over"; }

  function result(b) {
    var right = 0, partly = 0, wrong = 0, missed = {}, pages = {}, uses = { ask: 0, work: 0, explain: 0, setstraight: 0 }, straight = 0;
    b.log.forEach(function (e) {
      if (e.outcome === "right") right++; else if (e.outcome === "partly") partly++; else wrong++;
      if (e.outcome !== "right") missed[e.id] = 1;
      uses[e.move] = (uses[e.move] || 0) + 1;
      if (e.move === "setstraight" && e.outcome === "right") straight++;
    });
    b.rotes.forEach(function (r) { if (r.unfolded && r.point) pages[r.point] = 1; });
    if (b.won) b.log.forEach(function (e) { if (e.outcome === "right") e.points.forEach(function (p) { pages[p] = 1; }); });
    var won = b.won === true, glean = won ? effectN(b, "glean") : 0, lost = b.footingMax - b.footing;
    return { kind: b.kind, stop: b.spec.stop || null, district: b.spec.district || null, small: !!b.spec.small,
      won: won, error: b.error, turns: b.log.length, footing: b.footing, footingMax: b.footingMax,
      footingLost: lost, footingTaken: b.footingTaken, dryFeet: won && lost === 0 && wrong === 0,
      flawless: won && wrong === 0 && partly === 0,
      questions: b.log.slice(), right: right, partly: partly, wrong: wrong, missed: Object.keys(missed),
      moves: uses, setStraight: straight,
      pages: Object.keys(pages).sort(), bonusCrumbs: glean,
      effect: b.effect ? { type: b.effect.type, n: b.effect.n, text: b.effect.text } : null };
  }

  LW.battle = {
    RULES: RULES, MOVES: MOVES, EFFECTS: EFFECTS, REASONS: REASONS, rng: rng,
    effectRule: effectRule, effectText: effectText, cleanEffect: cleanEffect,
    moveFor: function (kind) { return KIND_MOVE[kind] || null; },
    create: create, moves: moves,
    chooseMove: chooseMove, nextQuestion: nextQuestion, submitAnswer: submitAnswer, confirm: confirm, overrule: overrule,
    enemyTurn: enemyTurn, isOver: isOver, result: result
  };
})(typeof window !== "undefined" ? window : globalThis);
