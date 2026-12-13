/* Low Water: special events  (window.LW.data.events)
 * ------------------------------------------------------------------------------------------------
 * Owner: events worker. Design notes, the 30-day table and the year calendar: bible/08-events.md.
 * Text and numbers only, no functions. There is no server: what is on today is worked out on the
 * device from the local date and the player's own save. Nothing here is ever lost by not playing.
 *
 * SHAPE
 *   LW.data.events = {
 *     epoch: "YYYY-MM-DD",       day 0 of every "cycle" rule (a local calendar date)
 *     settings: { force, date }, the two device settings a tester may set (names only, see TESTER)
 *     list: [ event ]
 *   }
 *   event = {
 *     id        lowercase-hyphen, never changes. Save keys are "event.<id>.<name>".
 *     name      what the board calls it
 *     slice     true: in the first playable version. false: designed, hidden.
 *     kind      "tide" | "market" | "festival" | "calendar" | "exam" | "milestone"
 *     when      { type, ...params }   one of the four rules below
 *     lasts     words for people ("7 days in every 15"). The game never prints an end date.
 *     notice    [2 to 4 lines]  the paper on the notice board (hub place "jetty-board")
 *     short     one line: for the jetty's "On today" strip and the map corner
 *     by        character id (LW.data.characters) of the islander who pinned it. The notice is
 *               paper and reads the same whether or not that person is fogged.
 *     effects   [ { type, ...params } ]   the five types below
 *     rewards   { crumbs, item, deed, badge, crateFrom }   see REWARDS
 *     returns   words: what happens if it is missed and when it is back
 *   }
 *   "{boat}" in any text is the boat name, as in the story data.
 *
 * DATES
 *   A date is the device's local calendar date as "YYYY-MM-DD" (LW.state.today()).
 *   dayNumber(date) = Date.UTC(year, month - 1, day) / 86400000   (a whole number; no time zones,
 *   no daylight saving). n = dayNumber(date) - dayNumber(epoch). n may be negative.
 *
 * WHEN: the four rules. on(event, date, state) is:
 *   { type: "cycle", period, start, length }
 *       p = ((n - start) % period + period) % period.   On when p < length.
 *       Run key (names one run) = n - p, the day number of the run's first day.
 *   { type: "weekday", days: [0..6] }      0 is Sunday, 6 is Saturday
 *       w = (dayNumber(date) + 4) % 7   (1 January 1970 was a Thursday; same answer as
 *       new Date(year, month - 1, day).getDay()).   On when days contains w.
 *       Run key = dayNumber(date).
 *   { type: "daterange", from: "MM-DD", to: "MM-DD" }      both ends included, same every year
 *       md = characters 6 to 10 of the date. Compare as text.
 *       from <= to:  on when from <= md and md <= to.
 *       from >  to:  the range runs over New Year. On when md >= from or md <= to.
 *       Run key = the year the run started in (the date's year, less 1 when from > to and md <= to).
 *   { type: "milestone", read, at }
 *       Needs an active slot. value(read) is:
 *         "choruses"  number of built districts whose Chorus is beaten (LW.state.chorusBeaten)
 *         "days"      LW.state.counter("deed.days")  different dates on which this save finished a fight
 *         "pages"     LW.state.pages().length
 *         any other text: LW.state.counter(read)
 *       On when value >= at and LW.state.getFlag("event.<id>.done") is not set. When the player has
 *       read its notice (or seen its line) call setFlag("event.<id>.done", today) and give
 *       rewards.badge. It is then over for good on that save. It waits for ever, so it cannot be missed.
 *
 * activeEvents(date, state, opts) -> [event]
 *   1. date = setting(settings.date) if a tester set one, else the date passed in.
 *   2. Take every event in list order whose `when` rule is on. Skip slice: false ones unless
 *      opts.all. Skip milestones when there is no active slot.
 *   3. TESTER: setting(settings.force) is an event id, a list of ids, or nothing. Each forced id is
 *      added if it is not already there, slice or not, and a forced milestone ignores its done flag
 *      (and does not set it). Clear both settings with setSetting(name, null).
 *   Call it when the jetty is shown and when a fight ends. It is cheap. Cache nothing over midnight.
 *
 * EFFECTS: the five types
 *   { type: "crumbs", for, extra }
 *       Extra crumbs for one kind of answer, inside the daily cap. After
 *       r = LW.state.recordAnswer(q, outcome): if outcome is "right" and r.crumbs > 0 and the answer
 *       is of kind `for`, call LW.state.addCrumbs(extra, { capped: true }) and show what was paid.
 *       r.crumbs > 0 means the answer itself was paid, so a question repeated the same day and
 *       anything after "Pockets full" earn no extra either.
 *       for: "stray-right"     the question was a stray that was due: r.settled, or r.due.step > 0
 *            "work-right"      q.kind is numeric, order or match (the Work it out move)
 *            "surfaced-right"  the answer was given in a round started by a "surface" effect
 *       Two effects with the same `for` on the same day do not add up: the larger one is paid.
 *       Effects with different `for` may both apply to one answer.
 *   { type: "feature", feature, mark, early, text }
 *       A map change. feature is an id from LW.data.world.islands.saltworks.features or
 *       .hub.places, or "sheet" for the whole island sheet. mark is the art key of the small extra
 *       drawing (LW.art.eventMark(mark), requested from the art worker); text is its hover and
 *       screen-reader label. early: true means draw the mark even when the island's tide stage is
 *       below the feature's minStage (the mark carries its own patch of ground). The rest of the
 *       sheet still follows the story's tide stage.
 *   { type: "stock", place, crate, name, items, price }
 *       Extra stock at the Hatch (place: hub place id). A crate with this id and name is put out
 *       beside the others. items: cosmetics ids; show only those with slice: true and not owned.
 *       price: "shopPrice" means each item's source.shopPrice from cosmetics.js. Buying is the
 *       ordinary two-press buy.
 *   { type: "line", who, where, text, fogged, once, hours }
 *       One line of dialogue. who: character id. where: "jetty" | "board" | "hatch" | "rail" |
 *       "map" (said when that screen opens). fogged: what is said in its place while `who` is
 *       still under the Copy (clearsOn in characters.js); absent means the line is skipped then.
 *       once: "day" | "run" | "ever": keep flag "event.<id>.line<index>" = today / run key / true.
 *       hours: [from, to] local hours 0 to 23. Say it only when the device clock's hour h has
 *       from <= h or h < to (the range runs over midnight). Absent means any hour. This is the
 *       only use of the clock in events and it never starts a timer.
 *   { type: "surface", at, name, pick, n, min, empty }
 *       Strays surfaced: an extra round offered at map feature `at` (clicking the mark opens it).
 *       pick "old-right": from LW.state.playerForBattle().history take question ids whose last
 *       result l is "r" and that are not in LW.state.dueLater(); sort by r ascending (fewest right
 *       answers first), then by id; take the first n. Fewer than min: no round, show `empty`.
 *       Start LW.battle.create({ kind: "strays", ids: [...] }, ...). Stray-round rules and pay apply
 *       unchanged (Hold 1 each, a miss costs 1 Footing, the explanation is shown first, 3 crumbs
 *       for finishing). A miss becomes an ordinary stray. The round may be played again the same
 *       day; a question pays once a day as always.
 *
 * REWARDS
 *   crumbs     always 0. No event pays a lump sum. Event crumbs come only from "crumbs" effects,
 *              which sit inside the daily cap of 120.
 *   item       cosmetics id given by `deed`, or null
 *   deed       { counts, n, counter, text } or null. counts "wins": add 1 to LW.state.count(counter)
 *              each time LW.state.finishBattle is given a won fight of any kind while the event is
 *              on. The counter is never reset, so wins from different runs and years add up. At n:
 *              LW.state.own(item) and setFlag("cos.parcel.<item>", true), the cosmetics parcel rule.
 *   badge      "lw-..." id for LW.state.badge, given once, or null
 *              Later events also use counts "fights" (any finished fight, won or lost) and
 *              "settled" (a recordAnswer result with settled: true).
 *   also       optional, later events only: [{ item, deed }] further items with their own deeds,
 *              same rules, same crateFrom
 *   crateFrom  "YYYY-MM-DD" or null: from this date `item` is also in the Hatch's "Left on the
 *              jetty" crate at its shopPrice, for good, on every save, event on or off.
 */
(function () {
  "use strict";
  var LW = (window.LW = window.LW || {});
  LW.data = LW.data || {};

  var EVENT_ITEMS = ["paper-umbrella", "palm-leaf-rain-hat", "paper-carp-lantern", "lantern-on-a-stick",
    "mud-boards", "pennant-regatta-number", "regatta-ribbon"];
  var NONE = { crumbs: 0, item: null, deed: null, badge: null, crateFrom: null };

  LW.data.events = {
    epoch: "2026-12-10",
    settings: { force: "forceEvent", date: "eventDate" },

    list: [
      /* ------------------------------------------------------------------ slice: eight ------ */
      {
        id: "spring-low", name: "Springs", slice: true, kind: "tide",
        when: { type: "cycle", period: 15, start: 0, length: 7 },
        lasts: "7 days in every 15",
        notice: [
          "Springs. Low water goes out past the wall this week.",
          "The old lighter is showing on the Hard. Firm sand all the way. Mind the ribs.",
          "Birds roost in her that were settled long ago. Anybody walking out can see to them.",
          "Ferry ties up on a long line. I will be looking."
        ],
        short: "Springs. The old lighter is showing on the Hard.",
        by: "wat-tulloch",
        effects: [
          { type: "feature", feature: "the-hard", mark: "lighter-dry", early: true,
            text: "The old salt lighter, dry on the Hard. Old Rotes are roosting in her ribs." },
          { type: "feature", feature: "flagpole", mark: "flag-down",
            text: "Tide flag down. No water at the jetty steps at low." },
          { type: "surface", at: "the-hard", name: "The lighter round", pick: "old-right", n: 5, min: 3,
            empty: "Nothing roosting in the lighter yet. Birds only come back here once you have put a few right." },
          { type: "crumbs", for: "surfaced-right", extra: 1 },
          { type: "line", who: "wat-tulloch", where: "jetty", once: "run",
            text: "Long line this week, hand. She drops six foot at the low. A short line gets a two.",
            fogged: "A vessel is moored with slack enough for the fall of the tide." }
        ],
        rewards: NONE,
        returns: "Back in 8 days, every time. The lighter round asks old questions, and those are in the ordinary fights too."
      },
      {
        id: "neap-fog", name: "Neaps", slice: true, kind: "tide",
        when: { type: "cycle", period: 15, start: 7, length: 8 },
        lasts: "8 days in every 15",
        notice: [
          "Neaps. The water hardly moves and the fog sits down on the creek.",
          "Strays come in off it and line the rail. More this morning than last.",
          "A stray put right at neaps pays one crumb over."
        ],
        short: "Neaps. Fog on the creek. A stray put right pays one extra.",
        by: "tam-marrow",
        effects: [
          { type: "feature", feature: "creek", mark: "fog-bank",
            text: "Fog lying along the creek. It has not moved since morning." },
          { type: "feature", feature: "jetty-rail", mark: "rail-crowded",
            text: "The rail, with strays shoulder to shoulder along it." },
          { type: "crumbs", for: "stray-right", extra: 1 },
          { type: "line", who: "tam-marrow", where: "rail", once: "day",
            text: "Quarter past. The rail is full again. Which one first?" }
        ],
        rewards: NONE,
        returns: "Back in 7 days, every time. Strays do not go anywhere in between and there is no penalty for leaving them."
      },
      {
        id: "market-day", name: "Market day", slice: true, kind: "market",
        when: { type: "weekday", days: [6] },
        lasts: "every Saturday",
        notice: [
          "Saturday. Market table outside the Hatch, jetty side.",
          "On the table: festival things from any season. Same price as the crate.",
          "Try first. Take or don't take."
        ],
        short: "Saturday market. Extra table outside the Hatch.",
        by: "auntie-geok",
        effects: [
          { type: "feature", feature: "jetty", mark: "market-awnings",
            text: "Three awnings and a rice boat along the jetty. Saturday." },
          { type: "feature", feature: "jetty-kopi", mark: "kopi-queue",
            text: "The kopi stall, both stools taken and four people standing." },
          { type: "stock", place: "jetty-hatch", crate: "market-table", name: "The market table",
            items: EVENT_ITEMS, price: "shopPrice" },
          { type: "line", who: "auntie-geok", where: "hatch", once: "day",
            text: "Table is out, {boat} ah. Fifty-five, the umbrella. Rain or no rain, same price.",
            fogged: "Goods on the market table are priced as marked. Goods may be tried on before purchase." }
        ],
        rewards: NONE,
        returns: "Next Saturday, with the same table. Nothing on it is ever withdrawn."
      },
      {
        id: "monsoon-rain", name: "Monsoon", slice: true, kind: "calendar",
        when: { type: "daterange", from: "11-15", to: "01-31" },
        lasts: "mid November to the end of January",
        notice: [
          "Rain's in. Till the end of January, about.",
          "Crew are under the tarp. Feeding same as ever.",
          "Paper umbrellas at the Hatch for hands. Three fights won in the wet. Any days. Geok counts."
        ],
        short: "Monsoon. Three wins in the rain and the umbrella is yours.",
        by: "salmah-daud",
        effects: [
          { type: "feature", feature: "sheet", mark: "rain",
            text: "Rain, in slanting ink lines across the whole sheet." },
          { type: "feature", feature: "laundry", mark: "washing-in",
            text: "The washing line, bare. Somebody got it in on time." },
          { type: "feature", feature: "jetty-crew-pen", mark: "pot-stack-tarp",
            text: "A tarpaulin roped over the pot stack." },
          { type: "line", who: "salmah-daud", where: "jetty", once: "day",
            text: "Mudskippers like it. Nobody else does.",
            fogged: "Crew are fed at the usual hours in wet weather." }
        ],
        rewards: { crumbs: 0, item: "paper-umbrella",
          deed: { counts: "wins", n: 3, counter: "event.monsoon-rain.wins",
            text: "Win three fights while the monsoon is on. Any days, any year." },
          badge: null, crateFrom: "2027-02-01" },
        returns: "Every November. Wins already counted are kept. From 1 February 2027 the umbrella is also in the Left on the jetty crate for 55 crumbs, and on the market table every Saturday before that."
      },
      {
        id: "the-weighing", name: "The Weighing", slice: true, kind: "festival",
        when: { type: "daterange", from: "12-27", to: "01-02" },
        lasts: "7 days at the turn of the year",
        notice: [
          "THE WEIGHING. The year's salt goes over the beam at the jetty weigh-shed.",
          "Every sack weighed, every weight in the book. Correction: in the book twice.",
          "Hands who can work a sum are wanted. One crumb over for each one worked out right. Signed, J. Binnie."
        ],
        short: "The Weighing. Anything worked out right pays one extra.",
        by: "joss-binnie",
        effects: [
          { type: "feature", feature: "weigh-shed", mark: "beam-out",
            text: "The beam scale carried out in front of the weigh-shed, and a queue of barrows." },
          { type: "crumbs", for: "work-right", extra: 1 },
          { type: "line", who: "joss-binnie", where: "board", once: "run",
            text: "Sacks, a great many. Weighed, some. Correction: weighed, some, twice. I couldn't put my name to the first go.",
            fogged: "All sacks are weighed at the jetty weigh-shed. All weights are entered in the book." }
        ],
        rewards: NONE,
        returns: "Every year at the same dates. It gives nothing that ordinary play does not."
      },
      {
        id: "june-run-up", name: "Before the papers (June)", slice: true, kind: "exam",
        when: { type: "daterange", from: "03-29", to: "04-25" },
        lasts: "the 4 weeks before the June series",
        notice: [
          "Your papers start in about four weeks. Yours, not mine.",
          "Strays first. One put right pays two crumbs over until the papers begin.",
          "What time do you stop at night? Roughly?"
        ],
        short: "Papers soon. A stray put right pays two extra.",
        by: "tam-marrow",
        effects: [
          { type: "feature", feature: "jetty-rail", mark: "rail-chalk-first",
            text: "Chalked on the rail post in a careful hand: these first." },
          { type: "crumbs", for: "stray-right", extra: 2 },
          { type: "line", who: "tam-marrow", where: "jetty", once: "day",
            text: "Four weeks, roughly. Which ones still come back? Go on." }
        ],
        rewards: NONE,
        returns: "Every year. Outside it strays pay the usual amount, and one extra at neaps."
      },
      {
        id: "june-papers", name: "Paper weeks (June)", slice: true, kind: "exam",
        when: { type: "daterange", from: "04-26", to: "06-11" },
        lasts: "the June series, about 7 weeks",
        notice: [
          "Papers are on. The islands will be here after.",
          "Nothing here runs out while you are away. Strays wait on the rail. They do not multiply.",
          "After ten at night I am not asking you anything. Go to bed."
        ],
        short: "Papers are on. Short visits. Bed by ten.",
        by: "tam-marrow",
        effects: [
          { type: "feature", feature: "jetty-tam", mark: "kettle-off",
            text: "Tam's bench. The kettle is off the stove and the notebook is shut." },
          { type: "line", who: "tam-marrow", where: "jetty", once: "day", hours: [22, 5],
            text: "Ten past ten. I'm not asking you anything tonight. Go to sleep, {boat}." },
          { type: "line", who: "tam-marrow", where: "jetty", once: "run",
            text: "What time is the paper? Then one stop, or the rail, and off you go." }
        ],
        rewards: NONE,
        returns: "Nothing to miss. It pays no extra on purpose, and nothing is taken away for staying off the islands."
      },
      {
        id: "first-chorus", name: "A notch on the post", slice: true, kind: "milestone",
        when: { type: "milestone", read: "choruses", at: 1 },
        lasts: "until it has been read",
        notice: [
          "Boiling House is drawing clean and the creek has dried.",
          "There is a notch cut in the bollard post for the {boat}. One.",
          "Square cut. I am not marking it. It is my own."
        ],
        short: "A notch on the bollard post for the {boat}.",
        by: "wat-tulloch",
        effects: [
          { type: "feature", feature: "jetty", mark: "bollard-notch",
            text: "The bollard post, with one new notch." },
          { type: "line", who: "wat-tulloch", where: "jetty", once: "ever",
            text: "That's your notch, hand. Don't stand there counting it. It's one." }
        ],
        rewards: { crumbs: 0, item: null, deed: null, badge: "lw-ev-first-chorus", crateFrom: null },
        returns: "It waits on the board until read, however long that is."
      },

      /* ------------------------------------------------------------------ later ------------- */
      {
        id: "november-run-up", name: "Before the papers (November)", slice: false, kind: "exam",
        when: { type: "daterange", from: "09-06", to: "10-03" },
        lasts: "the 4 weeks before the November series",
        notice: [
          "Your papers start in about four weeks. Yours, not mine.",
          "Strays first. One put right pays two crumbs over until the papers begin.",
          "What time do you stop at night? Roughly?"
        ],
        short: "Papers soon. A stray put right pays two extra.",
        by: "tam-marrow",
        effects: [
          { type: "feature", feature: "jetty-rail", mark: "rail-chalk-first",
            text: "Chalked on the rail post in a careful hand: these first." },
          { type: "crumbs", for: "stray-right", extra: 2 },
          { type: "line", who: "tam-marrow", where: "jetty", once: "day",
            text: "Four weeks, roughly. Which ones still come back? Go on." }
        ],
        rewards: NONE,
        returns: "Every year."
      },
      {
        id: "november-papers", name: "Paper weeks (November)", slice: false, kind: "exam",
        when: { type: "daterange", from: "10-04", to: "11-17" },
        lasts: "the November series, about 6 weeks",
        notice: [
          "Papers are on. The islands will be here after.",
          "Nothing here runs out while you are away. Strays wait on the rail. They do not multiply.",
          "After ten at night I am not asking you anything. Go to bed."
        ],
        short: "Papers are on. Short visits. Bed by ten.",
        by: "tam-marrow",
        effects: [
          { type: "feature", feature: "jetty-tam", mark: "kettle-off",
            text: "Tam's bench. The kettle is off the stove and the notebook is shut." },
          { type: "line", who: "tam-marrow", where: "jetty", once: "day", hours: [22, 5],
            text: "Ten past ten. I'm not asking you anything tonight. Go to sleep, {boat}." },
          { type: "line", who: "tam-marrow", where: "jetty", once: "run",
            text: "What time is the paper? Then one stop, or the rail, and off you go." }
        ],
        rewards: NONE,
        returns: "Nothing to miss."
      },
      {
        id: "seven-days", name: "Seven in the notebook", slice: false, kind: "milestone",
        when: { type: "milestone", read: "days", at: 7 },
        lasts: "until it has been read",
        notice: [
          "The {boat} has worked this jetty on seven different days.",
          "Not seven running. I do not count running.",
          "It is in the notebook, page 31."
        ],
        short: "Seven different days. Tam wrote it down.",
        by: "tam-marrow",
        effects: [
          { type: "line", who: "tam-marrow", where: "jetty", once: "ever",
            text: "Seven. Which day was the worst one? Go on." }
        ],
        rewards: { crumbs: 0, item: null, deed: null, badge: "lw-ev-seven-days", crateFrom: null },
        returns: "It waits until read. Days are counted, never days in a row."
      },
      {
        id: "fifty-pages", name: "The locker will not shut", slice: false, kind: "milestone",
        when: { type: "milestone", read: "pages", at: 50 },
        lasts: "until it has been read",
        notice: [
          "Ticket locker on the ferry will not close. Fifty pages between two boards will do that.",
          "A yard of tarred twine is hung on the locker door. Reef knot.",
          "I will be marking it."
        ],
        short: "Fifty pages. The locker needs tying shut.",
        by: "wat-tulloch",
        effects: [
          { type: "feature", feature: "jetty-almanac", mark: "locker-tied",
            text: "The ticket locker, tied shut with tarred twine." },
          { type: "line", who: "wat-tulloch", where: "jetty", once: "ever",
            text: "Fifty, is it. That's a reef knot, hand, near enough. Five." }
        ],
        rewards: { crumbs: 0, item: null, deed: null, badge: "lw-ev-fifty-pages", crateFrom: null },
        returns: "It waits until read."
      },
      {
        id: "lantern-evening", name: "Lantern evening", slice: false, kind: "calendar",
        when: { type: "daterange", from: "09-12", to: "09-26" },
        lasts: "a fortnight in mid September",
        notice: [
          "Lanterns go up on every jetty at dusk this fortnight.",
          "Carp lantern for any boat that wins a fight while they are lit. Stick lantern for a stray settled.",
          "Bring your own candle. Correction: candles are at the Hatch."
        ],
        short: "Lanterns on the jetty. One win for the carp lantern.",
        by: "joss-binnie",
        effects: [
          { type: "feature", feature: "jetty", mark: "lantern-string",
            text: "A string of paper lanterns along the jetty rail." }
        ],
        rewards: { crumbs: 0, item: "paper-carp-lantern",
          deed: { counts: "wins", n: 1, counter: "event.lantern-evening.wins",
            text: "Win one fight while the lanterns are up." },
          also: [{ item: "lantern-on-a-stick",
            deed: { counts: "settled", n: 1, counter: "event.lantern-evening.settled",
              text: "Settle one stray for good while the lanterns are up." } }],
          badge: null, crateFrom: "2027-09-27" },
        returns: "Every September. Both lanterns are on the market table every Saturday and in the crate from 27 September 2027."
      },
      {
        id: "big-low", name: "The big low", slice: false, kind: "tide",
        when: { type: "daterange", from: "03-15", to: "03-28" },
        lasts: "a fortnight in March",
        notice: [
          "Lowest tides of the year. People walk between islands who never do.",
          "Mud boards at the Hatch for a hand who wins fights on two different days of it.",
          "Tracks are open. The mud is still mud."
        ],
        short: "The year's lowest tides. Two days of wins for the mud boards.",
        by: "wat-tulloch",
        effects: [
          { type: "feature", feature: "the-hard", mark: "walkers",
            text: "People out on the Hard, walking like ducks." }
        ],
        rewards: { crumbs: 0, item: "mud-boards",
          deed: { counts: "wins", n: 2, counter: "event.big-low.wins",
            text: "Win fights on two days of the big low." },
          badge: null, crateFrom: "2027-03-29" },
        returns: "Every March. Mud boards are on the market table every Saturday and in the crate from 29 March 2027."
      },
      {
        id: "ferry-regatta", name: "Ferry regatta", slice: false, kind: "festival",
        when: { type: "daterange", from: "06-14", to: "06-27" },
        lasts: "a fortnight in June, after the papers",
        notice: [
          "Regatta. Every ferry on the Round, poles only, no engines because nobody has one.",
          "A ribbon for every boat that starts. A number for three wins.",
          "Stern lines will be marked at the finish."
        ],
        short: "Regatta fortnight. A ribbon for turning up.",
        by: "wat-tulloch",
        effects: [
          { type: "feature", feature: "jetty", mark: "regatta-flags",
            text: "Signal flags strung from the weigh-shed to the bollard." }
        ],
        rewards: { crumbs: 0, item: "pennant-regatta-number",
          deed: { counts: "wins", n: 3, counter: "event.ferry-regatta.wins",
            text: "Win three fights during the regatta." },
          also: [{ item: "regatta-ribbon",
            deed: { counts: "fights", n: 1, counter: "event.ferry-regatta.fights",
              text: "Finish one fight during the regatta, won or lost. Given for taking part." } }],
          badge: null, crateFrom: "2027-06-28" },
        returns: "Every June. Ribbon and number are on the market table every Saturday and in the crate from 28 June 2027."
      }
    ]
  };
})();
