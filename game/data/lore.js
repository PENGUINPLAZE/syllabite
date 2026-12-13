/* Low Water: lore and small text. Owner: lore worker. Design notes are in bible/06-lore.md.
 * Text and numbers only. Plain strings: no HTML, no Markdown, no formulas to render.
 * A margin is always right and no sign states wrong chemistry. Nothing here answers a question.
 *
 * LW.data.lore = {
 *   crumbLine: string,                 the one in-world line about the wallet. Show it wherever crumbs
 *                                      are first explained in the game.
 *   year: { now, flood, label, note }, the islands' year count ("Yr 214"); only used to date margins
 *   books: [ { id, name, short, island } ],   the Almanac's ten books; island is a chart island id
 *   cite: string,                      how a page is cited, with an example
 *
 *   sayings: [ { say, means } ],       ten things people say
 *
 *   seaGlass: [ {                      one entry per PIECE. Five slice pieces, one of each colour.
 *     id,                              piece id, never changes ("glass-pan-corner")
 *     own,                             what the save counts: LW.state.own(own). One own id per colour:
 *                                      sea-glass-green | -brown | -white | -grey | -lamp
 *     colour,                          "green" | "brown" | "white" | "grey" | "lamp"
 *     ink,                             the CSS variable to draw it in ("--sea")
 *     name,                            the colour's name on the jar
 *     from,                            where that colour comes from in the world (same for every piece
 *                                      of the colour)
 *     island,                          chart island id
 *     find: {                          null when slice is false (not placed yet)
 *       type,                          "stop-cleared" | "stop-mastered" | "chorus-beaten"  (see below)
 *       ref,                           world.js id: a stop id for the two stop types, a Chorus id for
 *                                      "chorus-beaten"
 *       sub,                           the stop's sub-topic key ("1.1"), for the two stop types
 *       district,                      the district id, for "chorus-beaten"
 *       near,                          world.js stop id or feature id the mark is drawn beside
 *       spot,                          where beside it, for the map worker
 *       text                           the line shown when the player picks it up
 *     },
 *     slice                            true: must be findable in the first playable version
 *   } ],
 *   find.type, all checkable from the save:
 *     "stop-cleared"   LW.state.isCleared(find.sub)
 *     "stop-mastered"  LW.state.isMastered(find.sub)
 *     "chorus-beaten"  LW.state.chorusBeaten(find.district)
 *   A piece's mark is on the map when its check is true and LW.state.getFlag("glass." + id) is not
 *   set. Picking it up: LW.state.own(piece.own); LW.state.setFlag("glass." + id, LW.state.today()).
 *
 *   seaGlassSet: { colours: [own ids], badge, line, jar },
 *                                      a full set is ownedCount >= 1 for all five own ids. It gives
 *                                      the badge (LW.state.badge), the log line, and nothing else.
 *
 *   keepers: [ { id, name, short, initials, from, to, was, hand } ],   years in the islands' count
 *   margins: { "<sub-topic id>": { keeper (keeper id), year, tier: "core" | "supplement", text } },
 *                                      one per slice stop, keyed like the save ("2.4"). tier is the
 *                                      tier of the chemistry in the note; only 2.7 is supplement.
 *
 *   signs: [ {
 *     id,
 *     at,                              a world.js id: a stop id, a hub place id, a Chorus id or a
 *                                      feature id on the Saltworks sheet
 *     atKind,                          "stop" | "hub" | "chorus" | "feature"   (which of those it is)
 *     text,
 *     kind,                            "painted" | "chalk" | "notice" | "printed" | "label" |
 *                                      "stencil" | "slate" | "scratched"    how it is lettered
 *     clue,                            true on the three that carry a fair clue from the plot check
 *     minStage                         only on feature signs: the tide stage the feature exists from
 *   } ],
 *
 *   tamNotes: [ {
 *     id, kind: "revision" | "place", text,
 *     after                            optional { type, ref, sub | district }, same types as find.
 *                                      Do not show the note until it holds.
 *   } ],
 *
 *   glossary: [ { term, meaning, real } ],   real: the proper chemistry term, only where the islanders'
 *                                      word names a real chemistry thing. Show it as "Real name: ...".
 *
 *   calendar: { quarters: [ { id, name, note } ], day: [names in order], tides: [ { name, note } ] },
 *   boats: [ { name, note } ],
 *   smells: { "<stop id | chorus id | hub id>": string },
 *   leaves: { saltworks: { title, from, lines: [..] } }    the Saltworks' inquiry leaf (Ada's statement).
 *                                      Extra to my task; the lead decides who owns it.
 * }
 */
(function () {
  "use strict";
  window.LW = window.LW || {}; LW.data = LW.data || {};

  var SALT = "saltworks";

  function stopFind(type, sub, near, spot, text) {
    return { type: type, ref: "saltworks-" + sub.replace(".", "-"), sub: sub, near: near, spot: spot, text: text };
  }
  function chorusFind(n, near, spot, text) {
    return { type: "chorus-beaten", ref: "saltworks-chorus-" + n, district: "saltworks-d" + n, near: near, spot: spot, text: text };
  }
  function afterStop(sub) { return { type: "stop-cleared", ref: "saltworks-" + sub.replace(".", "-"), sub: sub }; }
  function afterChorus(n) { return { type: "chorus-beaten", ref: "saltworks-chorus-" + n, district: "saltworks-d" + n }; }

  var FROM = {
    green: "Net floats and kopi-stall bottles. Every float that ever broke on the flats ends up this colour.",
    brown: "The clinic's medicine bottles and the Boatyard's beer.",
    white: "Window panes and Still House bottles. Clear once, frosted by the sand.",
    grey: "Smoked glass, the kind surveyors and lamp-keepers look at the sun through.",
    lamp: "Jetty and gate lamps, which are orange so no boat takes them for the Lighthouse."
  };
  function later(id, colour, ink, name, island) {
    return { id: id, own: "sea-glass-" + colour, colour: colour, ink: ink, name: name, from: FROM[colour], island: island, find: null, slice: false };
  }

  LW.data.lore = {

    crumbLine: "A crumb is what a right answer pays, at your desk or on the jetty, and Auntie Geok counts the same ones the Bookshop does.",

    year: { now: 214, flood: 204, label: "Yr",
      note: "Counted from the first printed Table. The year turns at midwinter. The flood was in spring, Yr 204." },

    books: [
      { id: "salt", name: "The Book of Salt", short: "Salt", island: "saltworks" },
      { id: "light", name: "The Book of Light and Time", short: "Light", island: "lighthouse" },
      { id: "garden", name: "The Garden Book", short: "Garden", island: "mangrove-garden" },
      { id: "engine", name: "The Engine Book", short: "Engine", island: "tide-engine" },
      { id: "price", name: "The Price Book", short: "Price", island: "floating-market" },
      { id: "counter", name: "The Counter Book", short: "Counter", island: "chandlers-row" },
      { id: "yard", name: "The Yard Book", short: "Yard", island: "boatyard" },
      { id: "reckoner", name: "The Reckoner", short: "Reckoner", island: "chart-room" },
      { id: "play", name: "The Play Book", short: "Play", island: "barge-playhouse" },
      { id: "letter", name: "The Letter Book", short: "Letter", island: "signal-office" }
    ],

    cite: "Book, leaf, line. Salt 2.4.5 is the Book of Salt, leaf 2.4, line 5. A margin is cited by leaf, initials and year: Salt 2.5, margin, D.M. 163.",

    sayings: [
      { say: "Bet you a fare.", means: "I am fairly sure. The stake is one ferry fare and is usually paid in food." },
      { say: "Next tide.", means: "Later. Possibly never." },
      { say: "Salt first.", means: "Work before talk. Also said when someone pushes in." },
      { say: "Flag's up.", means: "Time to go. There is no more excuse." },
      { say: "On the mud.", means: "Stuck, late or broke." },
      { say: "That's a Harbour price.", means: "Too dear." },
      { say: "Kettle's on.", means: "Come aboard, sit down, we are not leaving yet." },
      { say: "Two tides a day.", means: "You will get another go. Said to someone who has just missed something." },
      { say: "Weigh it again.", means: "You are fussing. Said to anyone who checks a thing a third time." },
      { say: "Past the Horn.", means: "Nowhere, or too far to bother." }
    ],

    seaGlass: [
      { id: "glass-pan-corner", own: "sea-glass-green", colour: "green", ink: "--sea", name: "Green", from: FROM.green, island: SALT, slice: true,
        find: stopFind("stop-cleared", "1.1", "saltworks-1-1",
          "The far corner of the last sun pan, off the path, beside the glass float.",
          "Green, thumb-sized, one edge still curved like the float it came off. The boards were sitting on it.") },
      { id: "glass-vat-three", own: "sea-glass-grey", colour: "grey", ink: "--fog", name: "Grey", from: FROM.grey, island: SALT, slice: true,
        find: stopFind("stop-mastered", "1.2", "saltworks-1-2",
          "The Dye Shed, at the foot of vat three, on the side away from the path.",
          "Grey, out of the sludge at the bottom of vat three, which Mr Pell has finally drained. Could be smoked glass. Could be thirty years of Mr Pell.") },
      { id: "glass-duckboards", own: "sea-glass-brown", colour: "brown", ink: "--mud", name: "Brown", from: FROM.brown, island: SALT, slice: true,
        find: chorusFind(1, "duckboards",
          "In the creek mud under the duckboards, a metre from the odd boots.",
          "Brown, the base of a medicine bottle, worn down until the lettering is only a roughness under the thumb.") },
      { id: "glass-third-bed", own: "sea-glass-white", colour: "white", ink: "--white", name: "White", from: FROM.white, island: SALT, slice: true,
        find: stopFind("stop-cleared", "2.1", "saltworks-2-1",
          "In the gravel at the weir end of the third filter bed.",
          "White, frosted, flat as a coin. It came in with the brine and the bed kept it, which is what the bed is for.") },
      { id: "glass-causeway-gate", own: "sea-glass-lamp", colour: "lamp", ink: "--lamp", name: "Lamp", from: FROM.lamp, island: SALT, slice: true,
        find: chorusFind(2, "causeway-gate",
          "Among the stones at the foot of the causeway gate's north pier.",
          "Orange. A piece of the gate lamp. Nobody has lit one here in ten years, so it has been in the stones at least that long.") },

      later("glass-lighthouse", "lamp", "--lamp", "Lamp", "lighthouse"),
      later("glass-mangrove-garden", "brown", "--mud", "Brown", "mangrove-garden"),
      later("glass-tide-engine", "white", "--white", "White", "tide-engine"),
      later("glass-floating-market", "green", "--sea", "Green", "floating-market"),
      later("glass-chandlers-row", "brown", "--mud", "Brown", "chandlers-row"),
      later("glass-boatyard", "green", "--sea", "Green", "boatyard"),
      later("glass-chart-room", "grey", "--fog", "Grey", "chart-room"),
      later("glass-barge-playhouse", "white", "--white", "White", "barge-playhouse"),
      later("glass-signal-office", "grey", "--fog", "Grey", "signal-office"),
      later("glass-lowest-water", "lamp", "--lamp", "Lamp", "saltworks")
    ],

    seaGlassSet: {
      colours: ["sea-glass-green", "sea-glass-brown", "sea-glass-white", "sea-glass-grey", "sea-glass-lamp"],
      badge: "lw-sea-glass",
      line: "Five colours. The jar is full enough to rattle.",
      jar: "A jam jar on the shelf by the ferry's stove. Sea glass buys nothing and does nothing. People keep it anyway."
    },

    keepers: [
      { id: "isa-rendall", name: "Isa Rendall", short: "Rendall", initials: "I.R.", from: 88, to: 121, was: "pan-keeper",
        hand: "Square, upright, very few words. Writes like someone paid by the pan." },
      { id: "lim-swee-hock", name: "Lim Swee Hock", short: "Mr Lim", initials: "L.S.H.", from: 121, to: 149, was: "storeman and sworn weigher",
        hand: "Tiny and level. Numbers in every note. Rules his own lines." },
      { id: "dorcas-muir", name: "Dorcas Muir", short: "Muir", initials: "D.M.", from: 149, to: 176, was: "still-hand",
        hand: "Slanted, quick, the odd blot. Says what to do first and why second." },
      { id: "yusof-hamid", name: "Yusof Hamid", short: "Yusof", initials: "Y.H.", from: 176, to: 203, was: "fitter",
        hand: "Capitals for the thing, small letters for the reason. Grease on two pages." }
    ],

    margins: {
      "1.1": { keeper: "isa-rendall", year: 97, tier: "core",
        text: "Shallow and wide. The wind is free." },
      "1.2": { keeper: "dorcas-muir", year: 158, tier: "core",
        text: "Dye goes every way at once. More of it leaves the dark end than comes back, and that is all spreading is. Nobody pushes it. Cold, give it a day. Warm, it is done by noon." },
      "2.1": { keeper: "isa-rendall", year: 104, tier: "core",
        text: "The bed keeps the sand. The pan takes the water. Neither one changes the salt. To part salt into what it is made of you would need a reaction, not a rake." },
      "2.2": { keeper: "lim-swee-hock", year: 127, tier: "core",
        text: "Shelve by proton number and a gap tells you what to order. Last figure of the shells gives the column: 2,8,1 goes under 2,1. Count the shells for the row." },
      "2.3": { keeper: "lim-swee-hock", year: 133, tier: "core",
        text: "Chlorine-35 and chlorine-37. Seventeen protons each, so one pigeonhole. The heavier has two more neutrons and that is the whole difference. I have had this argument at the scale." },
      "2.4": { keeper: "dorcas-muir", year: 161, tier: "core",
        text: "Fire the floor as hot as you like. Salt melts at 801 °C and the tiles will crack first. It is oppositely charged ions holding on to each other, and they hold hard. Dry salt will not ring the bell. Brine will." },
      "2.5": { keeper: "dorcas-muir", year: 163, tier: "core",
        text: "If a seal cracks: damp the fire, pack the seal with wet clay, relight when it has set. What leaks is steam, and steam is only water. Good water leaves the bell silent. Silence is a pass." },
      "2.6": { keeper: "yusof-hamid", year: 181, tier: "core",
        text: "GRAPHITE ON THE GEAR. It is slippery, which is not the same as weak. The layers slide over one another and each layer is strong. It conducts too, so the bell rods are cut from it." },
      "2.7": { keeper: "yusof-hamid", year: 198, tier: "supplement",
        text: "COPPER TAKES THE HAMMER. The layers of positive ions shift and the delocalised electrons go on holding them, so it bends where a salt crystal would shatter. The same electrons carry the bell current down a wire." }
    },

    signs: [
      /* the jetty */
      { id: "sign-ferry-fares", at: "jetty-ferry", atKind: "hub", kind: "painted",
        text: "FARES. The Round, any leg: 2 crumbs. Harbour run: 4. The Horn, return only: 9. Salt rides free if it is on time." },
      { id: "sign-stub-book", at: "jetty-ferry", atKind: "hub", kind: "printed", clue: true,
        text: "Ferry stub book. Counterfoils for RETURN, THE HORN: one a month, eleven of them. The twelfth was clipped this afternoon." },
      { id: "sign-notebook-cover", at: "jetty-tam", atKind: "hub", kind: "printed", clue: true,
        text: "On the cover of the notebook: HARBOUR SCHOOL. EXERCISE BOOK. Name: T. Marrow. Subject: left blank." },
      { id: "sign-ticket-locker", at: "jetty-almanac", atKind: "hub", kind: "stencil",
        text: "TICKETS AND LOST PROPERTY. Unclaimed after one spring tide goes to the Hatch." },
      { id: "sign-sea-chest", at: "jetty-sea-chest", atKind: "hub", kind: "painted",
        text: "Inside the lid: DRY THINGS ONLY. Below it, a tide line of salt where somebody did not listen." },
      { id: "sign-pot-stack", at: "jetty-crew-pen", atKind: "hub", kind: "chalk",
        text: "DO NOT FEED THE CREW. They have been fed. They will tell you otherwise. S.D." },
      { id: "sign-hatch", at: "jetty-hatch", atKind: "hub", kind: "painted",
        text: "NO SLATE. NO SWAPS. Sea glass is not money. Take or don't take." },
      { id: "sign-inquiry", at: "jetty-board", atKind: "hub", kind: "notice",
        text: "FINDING OF THE INQUIRY. Keeper's error. The causeway is shut until further notice. (Ten years old, under glass. Nobody has pinned anything over it.)" },
      { id: "sign-rail-wanted", at: "jetty-board", atKind: "hub", kind: "notice",
        text: "CAUSEWAY RAIL. The Boatyard is cutting a new one. Carters wanted when a day is named." },
      { id: "sign-cat", at: "jetty-board", atKind: "hub", kind: "notice",
        text: "CAT. Grey, one white foot, answers to Tare or to fish. Not lost. Has eaten at the Hatch for three weeks. Will whoever is meant to feed it at the store kindly do so. G." },
      { id: "sign-works-rota", at: "jetty-board", atKind: "hub", kind: "notice",
        text: "WORKS ROTA. Beds: rake at first low. Floor: fire at half flood. Still: M.K. Winch: C.S. (The same sheet has been up three weeks.)" },
      { id: "sign-tide-table", at: "jetty-board", atKind: "hub", kind: "printed",
        text: "TIDE TABLE, SALTWORKS JETTY. North wind quarter. Printed at the Tide Engine. In pencil beside the last three weeks: salt late. Salt late. Salt late, and grey." },
      { id: "sign-rail", at: "jetty-rail", atKind: "hub", kind: "painted",
        text: "NO FISHING FROM THE FERRY BERTH. Chalked under it this week: a tally in fives." },
      { id: "sign-kopi-prices", at: "jetty-kopi", atKind: "hub", kind: "chalk",
        text: "KOPI 2. KOPI O 1. KOPI C 2. TEH 2. KOSONG SAME PRICE. No slate for pan crew till market day." },
      { id: "sign-kopi-stools", at: "jetty-kopi", atKind: "hub", kind: "painted",
        text: "STOOLS ARE FOR CUSTOMERS. Under it, smaller: Wat is a customer." },

      /* the Pans */
      { id: "sign-pan-rule", at: "saltworks-1-1", atKind: "stop", kind: "painted",
        text: "PANS ONE TO SIX. Rake to the windward corner. Boards on for rain only." },
      { id: "sign-nell-owes", at: "saltworks-1-1", atKind: "stop", kind: "scratched",
        text: "On the pan-house door: NELL OWES THE FERRY. The number after it has been rubbed out more than once." },
      { id: "sign-tide-flag", at: "saltworks-1-2", atKind: "stop", kind: "painted",
        text: "TIDE FLAG. Orange up: water at the jetty. No flag: no water. A flag nobody can read is no flag." },
      { id: "sign-stink-corner", at: "saltworks-1-2", atKind: "stop", kind: "label",
        text: "In Stink Corner, on the tub: AMMONIA. At the far end: SPIRITS OF SALT (hydrochloric acid). Stoppers in. Keep the two ends apart." },
      { id: "sign-fire-door", at: "saltworks-chorus-1", atKind: "chorus", kind: "painted",
        text: "On the fire door: COAL IS FOR FINISHING. The sun has done most of it before it gets here." },

      /* the Works */
      { id: "sign-duckboards", at: "duckboards", atKind: "feature", kind: "scratched", minStage: 1,
        text: "Cut into the end post: RELAID. And under it: RELAID. Two dates in one spring, ten years back." },
      { id: "sign-filter-rule", at: "saltworks-2-1", atKind: "stop", kind: "painted",
        text: "RAKE LEVEL EVERY MORNING. Sand stays here. Salt goes through with the water." },
      { id: "sign-sack-stencil", at: "saltworks-2-1", atKind: "stop", kind: "stencil",
        text: "On every sack: SALTWORKS FINE WHITE. SODIUM CHLORIDE. 50 kg." },
      { id: "sign-shelves-rule", at: "saltworks-2-2", atKind: "stop", kind: "painted",
        text: "SHELVED BY PROTON NUMBER. Do not tidy." },
      { id: "sign-cat-pay", at: "saltworks-2-2", atKind: "stop", kind: "label",
        text: "Pinned by the door, in ledger hand: Cat, one. Fish heads, two daily. Signed for: J. Binnie." },
      { id: "sign-weigher", at: "saltworks-2-3", atKind: "stop", kind: "painted",
        text: "SWORN WEIGHER. No sack leaves without a certificate. No certificate without a weight. Shut the door, the wind leans on the scale." },
      { id: "sign-pay-slate", at: "saltworks-2-3", atKind: "stop", kind: "slate",
        text: "PAY IS PER SACK SHIPPED. Not per sack raked, dried, weighed or argued about." },
      { id: "sign-clogs", at: "saltworks-2-4", atKind: "stop", kind: "painted",
        text: "CLOGS ON THE FLOOR. The floor is hot. The salt does not mind. You will." },
      { id: "sign-overflow-bell", at: "saltworks-2-4", atKind: "stop", kind: "label",
        text: "On the cistern post: OVERFLOW BELL. Rings when brine reaches the rods. If it rings, shut the feed. Test weekly with a bucket of brine." },
      { id: "sign-still-rule", at: "saltworks-2-5", atKind: "stop", kind: "painted",
        text: "DISTILLED WATER FOR THE CLINIC. Silent bell: pass. Initial the wax." },
      { id: "sign-blacklead", at: "saltworks-2-6", atKind: "stop", kind: "label",
        text: "On the pot on the nail: BLACKLEAD (graphite). For the winding gear. Put the lid back." },
      { id: "sign-brass-bill", at: "saltworks-2-7", atKind: "stop", kind: "slate",
        text: "BRASS BUSHES, SLUICE GATE. Owing ten years. Works or Quoy: not settled." },
      { id: "sign-gate-schedule", at: "saltworks-chorus-2", atKind: "chorus", kind: "painted",
        text: "GATE SCHEDULE. Half flood: four boards. Top of the tide: two. Ebb: four. By order, A. Quoy." },
      { id: "sign-gate-wall", at: "gate-wall", atKind: "feature", kind: "painted", clue: true, minStage: 1,
        text: "KEEP OFF THE GATE WALL. Under it, later, same paint: Use the crate." },
      { id: "sign-causeway-gate", at: "causeway-gate", atKind: "feature", kind: "painted", minStage: 2,
        text: "SHUT UNTIL FURTHER NOTICE. Beside it, an empty slate bracket with a brass plate: CROSSING TIME, AS READ." }
    ],

    tamNotes: [
      { id: "tam-01", kind: "revision", text: "Reading the page again feels like work. Shutting it and saying what was on it is work. Which did you do?" },
      { id: "tam-02", kind: "revision", text: "Missed one? It is back in 1 day. Then 3. Then 7. Three right answers on three different days and it stays gone." },
      { id: "tam-03", kind: "revision", text: "Five questions a day for ten days, or fifty on the tenth. Same fifty. The first way you still have them a month on." },
      { id: "tam-04", kind: "revision", text: "It's late. What you went over today gets filed while you sleep. Staying up to stare at it does the filing no good." },
      { id: "tam-05", kind: "revision", text: "Twenty minutes on one stop, then a different one, then back. It feels worse than an hour on the same stop. The marks come out better." },
      { id: "tam-06", kind: "revision", text: "Can you say why? Out loud. To the kettle, if nobody's about. If the why won't come you have the sentence and not much else." },
      { id: "tam-07", kind: "revision", text: "Guess before you look. A wrong guess you then put right stays longer than an answer somebody handed you." },
      { id: "tam-08", kind: "revision", text: "Do the ones you're bad at first. Everybody does the ones they're good at. It's pleasant and it moves nothing." },
      { id: "tam-09", kind: "revision", text: "You underlined that. Cover it. What did it say?" },
      { id: "tam-10", kind: "revision", text: "A number with no unit on it. A number of what?" },
      { id: "tam-11", kind: "revision", text: "Write the answer down before you check. In your head doesn't count. In your head you're always right." },
      { id: "tam-12", kind: "revision", text: "Feeling sure and being right are two readings. Take both now and then and see if they agree." },
      { id: "tam-13", kind: "revision", text: "State. Describe. Explain. Three different jobs. Which one did it ask for?" },
      { id: "tam-14", kind: "revision", text: "One mark, one point. Three marks. How many points?" },
      { id: "tam-15", kind: "revision", text: "A leaf you could say yesterday and can't today. That's normal. Say it again today. It lasts longer each time." },

      { id: "tam-16", kind: "place", text: "Low water's about fifty minutes later than yesterday. It's fifty minutes later every day. People still act surprised." },
      { id: "tam-17", kind: "place", text: "Four minutes ten from cold, lid on. I timed the kettle. There was nothing else to time." },
      { id: "tam-18", kind: "place", text: "Wat gave my hitch a four. I asked what a ten looks like. He said he'd tell me when he saw one." },
      { id: "tam-19", kind: "place", text: "The fog isn't wet. Look at your sleeve." },
      { id: "tam-20", kind: "place", text: "Coal and hot ink again, and the wind's the wrong way for it. It usually is." },
      { id: "tam-21", kind: "place", text: "A paper bird sat on the stove pipe for an hour. Didn't scorch. I don't know what to make of that, so I've written it down." },
      { id: "tam-22", kind: "place", text: "The store cat walked the length of the jetty, looked at the boat, and went back. I've had better marks from Wat." },
      { id: "tam-23", kind: "place", text: "Mud to the knee again. I have none. There are some advantages." },
      { id: "tam-24", kind: "place", text: "The ticket locker sticks. Lift, then pull. I watched you fight it for a week before I said." },
      { id: "tam-25", kind: "place", text: "I asked at the Hatch whether sea glass buys anything. \"Cannot.\" So that's settled." },
      { id: "tam-26", kind: "place", after: afterStop("1.2"), text: "Pell's flag is up. Orange. You can read it from here, which I gather is the point of a flag." },
      { id: "tam-27", kind: "place", after: afterChorus(1), text: "I make the kopi now. Nobody has said anything. Nell has said several things." },
      { id: "tam-28", kind: "place", after: afterStop("2.3"), text: "Sixty sacks. I counted them down the jetty. Then Binnie counted them. Then he counted them again." },
      { id: "tam-29", kind: "place", after: afterStop("2.6"), text: "The cistern bell rang at twenty past six. I wrote the time down. Habit." },
      { id: "tam-30", kind: "place", text: "Five colours in a jar does nothing at all. I'd still like to see it." }
    ],

    glossary: [
      { term: "blacklead", meaning: "The grey slippery stuff on the winch gear and in the bell rods.", real: "graphite" },
      { term: "spirits of salt", meaning: "The acid at one end of Stink Corner.", real: "hydrochloric acid" },
      { term: "the stink", meaning: "What is in the tub at the other end of Stink Corner.", real: "ammonia solution" },
      { term: "sal ammoniac", meaning: "The white haze that hangs in Stink Corner in still air.", real: "ammonium chloride" },
      { term: "brine", meaning: "Strong salt water on its way to the pans.", real: "a solution of sodium chloride in water (sea water is a mixture: water with salts dissolved in it)" },
      { term: "the white", meaning: "Finished salt.", real: "sodium chloride" },
      { term: "still water", meaning: "What the Still House bottles for the clinic.", real: "distilled water" },
      { term: "the crust", meaning: "The first salt to show in a pan as the water goes.", real: "salt crystals; the process is crystallisation" },
      { term: "firebox sand", meaning: "The sand bed under a firebox.", real: "sand, which is mostly silicon(IV) oxide (Extended)" },
      { term: "the print", meaning: "The Almanac's set lines.", real: null },
      { term: "the margin", meaning: "A Keeper's handwritten note beside a line.", real: null },
      { term: "the Table", meaning: "The tide tables. Also the year count.", real: null },
      { term: "a stray", meaning: "A line you got wrong, back for another go.", real: null },
      { term: "hand", meaning: "Whoever works a ferry. Called by the boat's name.", real: null },
      { term: "quant", meaning: "The ferry pole.", real: null },
      { term: "launder", meaning: "A wooden trough that carries brine on trestles.", real: null },
      { term: "slop chest", meaning: "The trade of selling clothes and oddments to boat people. Auntie Geok's word for the Hatch.", real: null },
      { term: "a fare", meaning: "The usual bet. One ferry fare.", real: null },
      { term: "bone dry", meaning: "The best grade off the drying floor. The scale runs fogged, damp, drying, dry, bone dry.", real: null },
      { term: "paper weather", meaning: "What the jetty called the fog before it knew better.", real: null }
    ],

    calendar: {
      quarters: [
        { id: "north-wind", name: "The north wind", note: "Winter. Dry. The pans are opened and the salt season starts. The year turns at midwinter." },
        { id: "spring", name: "Spring", note: "Salt season at full. The equinox springs: the year's biggest tide and the Big Low." },
        { id: "the-wet", name: "The wet", note: "South-west monsoon. Rain every afternoon. Boards on the pans." },
        { id: "back-end", name: "The back end", note: "The rain thins. The second equinox springs, called the back-end low. Boats are hauled out and tarred." }
      ],
      day: ["first low", "the turn", "half flood", "top of the tide", "half ebb", "second low"],
      tides: [
        { name: "springs", note: "Twice a month. The big tides. On these flats the spring lows fall in the evening." },
        { name: "neaps", note: "The small tides between springs." },
        { name: "slack water", note: "The pause at the top or the bottom." },
        { name: "creek dry", note: "The duckboards can be used." },
        { name: "the Big Low", note: "Once a year, in spring. The sand that shows at no other time." },
        { name: "market day", note: "Once a week. The other six days are counted from it." }
      ]
    },

    boats: [
      { name: "the flat", note: "The ferry. Flat-bottomed, tarred, poled with a quant from the stern, one stove. Draws a hand's width." },
      { name: "skiff", note: "Narrow, rowed by one, sits two." },
      { name: "punt", note: "Square-ended, poled, for creeks. The clinic has one." },
      { name: "salt lighter", note: "Broad and open. Carried sacks to the Harbour before the ferry did. One lies in ribs on the Hard." },
      { name: "bumboat", note: "A market boat with an awning that sells from the gunwale. Kueh comes on one." },
      { name: "sampan", note: "The small boat everybody's uncle has. Sculled with one oar over the stern." },
      { name: "barge", note: "Decked, towed, goes nowhere by itself. The Playhouse is one." }
    ],

    smells: {
      "saltworks-jetty": "Tar, wet rope, and kopi with too much condensed milk.",
      "saltworks-1-1": "Warm mud and the sea. On a good drying day, nothing at all.",
      "saltworks-1-2": "Wet wool and a boiled-cabbage sourness from the vats. Stink Corner is ammonia, which gets you behind the eyes.",
      "saltworks-chorus-1": "Coal smoke and steam. Your lips taste of salt after a minute inside.",
      "saltworks-2-1": "A harbour at low tide: weed, wet sand, something that was a crab.",
      "saltworks-2-2": "Dust, cork, lamp oil and cat.",
      "saltworks-2-3": "Clean sacking and sealing wax.",
      "saltworks-2-4": "Hot tile and scorched sacking, like ironing.",
      "saltworks-2-5": "Hot copper and wet brick. The water itself smells of nothing, which is how Mat likes it.",
      "saltworks-2-6": "Grease, rust and creek mud.",
      "saltworks-2-7": "Charcoal, hot metal and the sharp green smell of flux.",
      "saltworks-chorus-2": "Tar, old weed, and cold air coming up through the floor."
    },

    leaves: {
      saltworks: {
        title: "Statement of A. Quoy, foreman, the Saltworks",
        from: "Taken at the Works, the inquiry not sitting here. Spring, Yr 204.",
        lines: [
          "Was on the causeway that evening with two barrows for the Harbour, not far out from our end. Water at the wheels before the time read out. Got both barrows back. Lost no salt.",
          "The Long Sluice has been running since midwinter. Nobody has asked me about it.",
          "A boy sits on my gate wall most evenings this spring, with a watch. Does no harm.",
          "That is all I have. Right."
        ]
      }
    }
  };
})();
