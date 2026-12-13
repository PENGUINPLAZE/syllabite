/* Low Water: the world. Owner: cities worker. The map worker may add or adjust coordinates.
 * Text and numbers only. Design notes are in bible/04-cities.md.
 *
 * LW.data.world = {
 *   chart: {                       the whole chain, drawn on one 1000 x 700 sheet, north up
 *     width, height,
 *     scale: { unitsPerKm, mudMinPerKm, stoneMinPerKm, ferryMinPerKm },
 *     islands: [ {                 the ten Outer Islands, in the suggested playing order
 *       id, name, subject (front-page key), code, ring: "outer", x, y, built, blurb,
 *       stops (total),  choruses (how many districts, so the story can count T),
 *       districts: [ { id, name, topic, subs (range of sub-topic ids, only where a topic is split),
 *                      topicTitle, built, stops (main + side), main, side, small (bool: 1 or 2 main stops),
 *                      scene: "fight" | "mixed" | "puzzle",  rule: "all" | "any-one" } ]
 *     } ],
 *     rings: [ { id, name, years: [from, to], built, centre: [x, y], rMin, rMax, note,
 *                places: [ { id, name, x, y, note } ] } ],
 *     routes: [ { id, name, kind: "causeway" | "ferry" | "track", from, to, minutes, open (bool),
 *                 points: [[x, y], ...], note } ],
 *     landmarks: [ { id, name, kind, x, y, note, plus fields of its own (posts, points) } ]
 *   },
 *   islands: {
 *     saltworks: {
 *       id, name, sheet: { width, height, unitsPerMetre, note },
 *       tutorial: { kind: "tutorial", stop, slips },      the fight on the ferry
 *       hub: { id, name, x, y, blurb,
 *              places: [ { id, name, use, x, y, art, blurb } ] },
 *              use is one of: "travel", "almanac", "wardrobe", "crew", "shop", "board", "strays",
 *              "guide", "flavour"
 *       tideStages: [ { stage, name, after (chorus id or null), card, uncovers, draw: [...],
 *                       districts: [district ids printed at this stage] } ],
 *       features: [ { id, name, kind, minStage, x, y  or  points: [[x, y], ...], note } ],
 *                       things on the sheet that are not stops; drawn from tide stage minStage up
 *       paths: [ { from, to, minStage, points: [[x, y], ...] } ],    the dotted line between posts
 *       districts: [ {
 *         id, name, topic, topicTitle, built, order, small, sheet,
 *         subs: [sub-topic ids in path order, main and side],
 *         mainSubs: [the ones that gate the Chorus],  sideSubs: [...],
 *         opensAfter: chorus id or null,
 *         blurb,
 *         chorus: { id, name, place, x, y, landmark, fogged, cleared, blurb, opensAfter: [stop ids],
 *                   last, lastCore },      last / lastCore: question id or list of ids, in order
 *         stops: [ { id, sub, title, place, kind: "main" | "side", tier: "core" | "supplement",
 *                    x, y, after: [stop ids; empty = open as soon as the district is],
 *                    landmark (art key), fogged, cleared, blurb,
 *                    slips: [setstraight ids, first Rote first], slipsCore: [...] } ]
 *       } ],
 *       planned: [ { id, name, topic, topicTitle, built: false, order, stops, main, side, small,
 *                    sheet, idea } ]       Chemistry topics 3 to 12
 *     }
 *   }
 * }
 *
 * Ids never change. A stop's `sub` ("2.4") is the key the save, the lessons and the questions use;
 * its `id` ("saltworks-2-4") is the key for art, story and map.
 * Rules the engine needs: a stop is open when its district is open and every id in `after` is
 * cleared. A Chorus is open when every stop in its `opensAfter` is cleared (main stops only: call
 * LW.state.districtReady(district.mainSubs), not .subs). A district is open when its own
 * `opensAfter` Chorus is beaten (district 1: always). Tide stage = LW.state.tide([...district ids]).
 */
(function () {
  "use strict";
  window.LW = window.LW || {}; LW.data = LW.data || {};

  function d(id, name, topic, topicTitle, main, side, scene, extra) {
    var o = { id: id, name: name, topic: topic, topicTitle: topicTitle, built: false,
      stops: main + side, main: main, side: side, small: main <= 2, scene: scene || "fight", rule: "all" };
    if (extra) { for (var k in extra) { if (Object.prototype.hasOwnProperty.call(extra, k)) o[k] = extra[k]; } }
    return o;
  }

  var chart = {
    width: 1000,
    height: 700,
    scale: { unitsPerKm: 150, mudMinPerKm: 20, stoneMinPerKm: 12.5, ferryMinPerKm: 15 },

    islands: [
      { id: "saltworks", name: "The Saltworks", subject: "chemistry", code: "0620", ring: "outer",
        x: 450, y: 350, built: true, stops: 49, choruses: 12,
        blurb: "A salt town on a low bank. Brine pans, a boiling house, dye vats, a still, and a sluice somebody should have asked about.",
        districts: [
          d("saltworks-d1", "The Pans", "1", "States of matter", 2, 0, "fight", { built: true }),
          d("saltworks-d2", "The Works", "2", "Atoms, elements and compounds", 6, 1, "fight", { built: true }),
          d("saltworks-d3", "The Tally Loft", "3", "Stoichiometry", 3, 0),
          d("saltworks-d4", "The Brine Cells", "4", "Electrochemistry", 2, 0),
          d("saltworks-d5", "The Lime Kiln", "5", "Chemical energetics", 1, 0),
          d("saltworks-d6", "Hurry Yard", "6", "Chemical reactions", 4, 0),
          d("saltworks-d7", "The Pickle Sheds", "7", "Acids, bases and salts", 3, 0),
          d("saltworks-d8", "The Long Store", "8", "The Periodic Table", 5, 0),
          d("saltworks-d9", "Rust Wharf", "9", "Metals", 6, 0),
          d("saltworks-d10", "The Rain Tanks", "10", "Chemistry of the environment", 3, 0),
          d("saltworks-d11", "The Tar Works", "11", "Organic chemistry", 8, 0),
          d("saltworks-d12", "The Assay Office", "12", "Experimental techniques and chemical analysis", 5, 0)
        ] },

      { id: "lighthouse", name: "The Lighthouse and Clockyard", subject: "physics", code: "0625", ring: "outer",
        x: 860, y: 300, built: false, stops: 58, choruses: 10,
        blurb: "A tower on the last reef before open water, with a yard of clocks at its foot that all the islands set their watches by.",
        districts: [
          d("lighthouse-d1", "The Clockyard", "1", "Motion, forces and energy", 7, 0, "fight", { subs: "1.1 to 1.5.3" }),
          d("lighthouse-d2", "The Coal Hoist", "1", "Motion, forces and energy", 5, 1, "fight", { subs: "1.6 to 1.8" }),
          d("lighthouse-d3", "The Boiler Room", "2", "Thermal physics", 6, 0, "fight", { subs: "2.1.1 to 2.2.3" }),
          d("lighthouse-d4", "The Keepers' Kitchen", "2", "Thermal physics", 4, 0, "fight", { subs: "2.3.1 to 2.3.4" }),
          d("lighthouse-d5", "The Lamp Room", "3", "Waves", 7, 0),
          d("lighthouse-d6", "The Battery Cellar", "4", "Electricity and magnetism", 6, 0, "fight", { subs: "4.1 to 4.2.5" }),
          d("lighthouse-d7", "The Switch Gallery", "4", "Electricity and magnetism", 4, 0, "fight", { subs: "4.3.1 to 4.4" }),
          d("lighthouse-d8", "The Generator Shed", "4", "Electricity and magnetism", 5, 1, "fight", { subs: "4.5.1 to 4.5.6" }),
          d("lighthouse-d9", "The Dial Loft", "5", "Nuclear physics", 7, 0),
          d("lighthouse-d10", "The Sighting Roof", "6", "Space physics", 5, 0)
        ] },

      { id: "mangrove-garden", name: "The Mangrove Garden", subject: "biology", code: "0610", ring: "outer",
        x: 500, y: 580, built: false, stops: 61, choruses: 21,
        blurb: "A nursery and a clinic on stilts in the mangroves, joined by boardwalks. The mud does most of the talking.",
        districts: [
          d("mangrove-garden-d1", "The Specimen Shed", "1", "Characteristics and classification of living organisms", 3, 0),
          d("mangrove-garden-d2", "The Lens Hut", "2", "Organisation of the organism", 2, 0),
          d("mangrove-garden-d3", "The Soaking Tanks", "3", "Movement into and out of cells", 3, 0),
          d("mangrove-garden-d4", "The Clinic Pantry", "4", "Biological molecules", 1, 0),
          d("mangrove-garden-d5", "The Laundry Tubs", "5", "Enzymes", 1, 0),
          d("mangrove-garden-d6", "The Seedling Shed", "6", "Plant nutrition", 2, 0),
          d("mangrove-garden-d7", "The Clinic Kitchen", "7", "Human nutrition", 5, 0),
          d("mangrove-garden-d8", "The Prop Roots", "8", "Transport in plants", 3, 1),
          d("mangrove-garden-d9", "The Ward", "9", "Transport in animals", 4, 0),
          d("mangrove-garden-d10", "The Fever Room", "10", "Diseases and immunity", 1, 0),
          d("mangrove-garden-d11", "The Breathing Porch", "11", "Gas exchange in humans", 1, 0),
          d("mangrove-garden-d12", "The Mud Bank", "12", "Respiration", 3, 0),
          d("mangrove-garden-d13", "The Wash-House", "13", "Excretion in humans", 1, 0),
          d("mangrove-garden-d14", "The Night Desk", "14", "Coordination and response", 5, 0),
          d("mangrove-garden-d15", "The Dispensary", "15", "Drugs", 1, 0),
          d("mangrove-garden-d16", "The Midwife's Landing", "16", "Reproduction", 6, 0),
          d("mangrove-garden-d17", "The Seed Ledger", "17", "Inheritance", 2, 2),
          d("mangrove-garden-d18", "The Mudskipper Flats", "18", "Variation and selection", 3, 0),
          d("mangrove-garden-d19", "The Kelong", "19", "Organisms and their environment", 4, 0),
          d("mangrove-garden-d20", "The Cleared Bank", "20", "Human influences on ecosystems", 4, 0),
          d("mangrove-garden-d21", "The Culture Hut", "21", "Biotechnology and genetic modification", 3, 0)
        ] },

      { id: "tide-engine", name: "The Tide Engine", subject: "cs", code: "0478", ring: "outer",
        x: 600, y: 186, built: false, stops: 24, choruses: 10,
        blurb: "One long brick hall with a brass engine in it that prints the tide tables. It ticks. The whole island ticks.",
        districts: [
          d("tide-engine-d1", "The Card Room", "1", "Data representation", 3, 0),
          d("tide-engine-d2", "The Wire Gallery", "2", "Data transmission", 3, 0),
          d("tide-engine-d3", "The Engine Hall", "3", "Hardware", 4, 0),
          d("tide-engine-d4", "The Operators' Desk", "4", "Software", 2, 0),
          d("tide-engine-d5", "The Line Room", "5", "The internet and its uses", 3, 0),
          d("tide-engine-d6", "The Governor Room", "6", "Automated and emerging technologies", 3, 0),
          d("tide-engine-d7", "The Flow Table", "7", "Algorithm design and problem-solving", 1, 0, "puzzle"),
          d("tide-engine-d8", "The Punch Benches", "8", "Programming", 3, 0, "puzzle"),
          d("tide-engine-d9", "The Record Drawers", "9", "Databases", 1, 0, "mixed"),
          d("tide-engine-d10", "The Gate Racks", "10", "Boolean logic", 1, 0, "mixed")
        ] },

      { id: "floating-market", name: "The Floating Market", subject: "economics", code: "0455", ring: "outer",
        x: 640, y: 430, built: false, stops: 36, choruses: 7,
        blurb: "Pontoons and moored boats in the one pool that never dries. Prices are chalked on slates and wiped with a sleeve.",
        districts: [
          d("floating-market-d1", "The Landing Stage", "1", "The basic economic problem", 4, 0, "mixed"),
          d("floating-market-d2", "Fish Row", "2", "The allocation of resources", 7, 0, "mixed", { subs: "2.1 to 2.7" }),
          d("floating-market-d3", "The Rice Pontoon", "2", "The allocation of resources", 3, 0, "mixed", { subs: "2.8 to 2.10" }),
          d("floating-market-d4", "The Money-Changers' Raft", "3", "Microeconomic decision-makers", 7, 0, "mixed"),
          d("floating-market-d5", "The Toll Barge", "4", "Government and the macroeconomy", 7, 0, "mixed"),
          d("floating-market-d6", "The Back Boats", "5", "Economic development", 4, 0, "mixed"),
          d("floating-market-d7", "The Outer Moorings", "6", "International trade and globalisation", 4, 0, "mixed")
        ] },

      { id: "chandlers-row", name: "Chandlers' Row", subject: "business", code: "0264", ring: "outer",
        x: 748, y: 552, built: false, stops: 29, choruses: 6,
        blurb: "One street of shops along a shingle spit, each with a sign, a bell on the door and an owner with opinions about the shop next door.",
        districts: [
          d("chandlers-row-d1", "The Row Head", "1", "Understanding business activity", 5, 0, "mixed"),
          d("chandlers-row-d2", "The Hiring Bench", "2", "People in business", 4, 0, "mixed"),
          d("chandlers-row-d3", "The Shop Fronts", "3", "Marketing", 4, 0, "mixed"),
          d("chandlers-row-d4", "The Sail Loft", "4", "Operations management", 6, 0, "mixed"),
          d("chandlers-row-d5", "The Ledger Rooms", "5", "Financial information and decisions", 5, 0, "mixed"),
          d("chandlers-row-d6", "The Customs Step", "6", "External influences on business activity", 5, 0, "mixed")
        ] },

      { id: "boatyard", name: "The Boatyard", subject: "dt", code: "0445", ring: "outer",
        x: 760, y: 150, built: false, stops: 24, choruses: 5,
        blurb: "Slipways, a steam box, timber stacked to season, and a drawing loft up a ladder where nobody is allowed to bring tea.",
        districts: [
          d("boatyard-d1", "The Drawing Loft", "PD", "Common content: Product Design", 5, 0, "mixed", { subs: "PD.1 to PD.5" }),
          d("boatyard-d2", "The Yard Office", "PD", "Common content: Product Design", 6, 0, "mixed", { subs: "PD.6 to PD.11" }),
          d("boatyard-d3", "The Apprentice's Bench", "PR", "Common content: Preparing for the project", 1, 0, "puzzle"),
          d("boatyard-d4", "The Timber Racks", "RM", "Specialist option: Resistant Materials", 6, 0, "fight", { subs: "RM.1 to RM.6" }),
          d("boatyard-d5", "The Slip", "RM", "Specialist option: Resistant Materials", 6, 0, "mixed", { subs: "RM.7 to RM.12" })
        ] },

      { id: "chart-room", name: "The Chart Room", subject: "maths", code: "0580", ring: "outer",
        x: 590, y: 308, built: false, stops: 37, choruses: 10,
        blurb: "A stone drum on the highest lump of the flats. Survey office, weights office, and a roof you can see every island from.",
        districts: [
          d("chart-room-d1", "The Weights Office", "1", "Number", 7, 1),
          d("chart-room-d2", "The Reckoning Desks", "2", "Algebra and graphs", 6, 2, "fight", { subs: "2.1 to 2.8" }),
          d("chart-room-d3", "The Plotting Table", "2", "Algebra and graphs", 2, 2, "fight", { subs: "2.9 to 2.13" }),
          d("chart-room-d4", "The Grid Floor", "3", "Coordinate geometry", 1, 0),
          d("chart-room-d5", "The Instrument Bench", "4", "Geometry", 4, 0),
          d("chart-room-d6", "The Measuring Yard", "5", "Mensuration", 3, 0),
          d("chart-room-d7", "The Sighting Tower", "6", "Trigonometry", 1, 2),
          d("chart-room-d8", "The Tracing Room", "7", "Transformations and vectors", 1, 1),
          d("chart-room-d9", "The Weather Corner", "8", "Probability", 2, 0),
          d("chart-room-d10", "The Tide Ledgers", "9", "Statistics", 2, 0)
        ] },

      { id: "barge-playhouse", name: "The Barge Playhouse", subject: "literature", code: "0475", ring: "outer",
        x: 870, y: 470, built: false, stops: 22, choruses: 4,
        blurb: "A coal barge with a stage where the hold was. It floats at high water and sits on the mud, slightly crooked, the rest of the time.",
        districts: [
          d("barge-playhouse-d1", "The Rehearsal Deck", "SK", "Skills (all years)", 4, 2, "puzzle"),
          d("barge-playhouse-d2", "The Prompt Corner", "P1A", "Paper 1 Section A: Poetry (set texts 2027)", 3, 0, "puzzle", { rule: "any-one", small: true }),
          d("barge-playhouse-d3", "The Reading Cabin", "P1B", "Paper 1 Section B: Prose (set texts 2027)", 8, 0, "puzzle", { rule: "any-one", small: true }),
          d("barge-playhouse-d4", "The Stage", "DR", "Papers 2 and 3: Drama (set texts 2027)", 5, 0, "puzzle", { rule: "any-one", small: true })
        ] },

      { id: "signal-office", name: "The Signal Office", subject: "english", code: "0500", ring: "outer",
        x: 420, y: 130, built: false, stops: 14, choruses: 3,
        blurb: "A semaphore mast, a sorting frame and a room of desks. Every message between the islands and the town goes through here and gets copied twice.",
        districts: [
          d("signal-office-d1", "The Sorting Frame", "SK", "Core skills", 5, 0, "mixed"),
          d("signal-office-d2", "The Reading Desk", "P1", "Paper 1 Reading", 4, 0, "puzzle"),
          d("signal-office-d3", "The Sending Room", "P2", "Paper 2 Directed Writing and Composition", 3, 2, "puzzle", { subs: "P2.A to P2.B2, with C3 and C4 as side posts" })
        ] }
    ],

    rings: [
      { id: "harbour", name: "The Harbour", years: [2, 6], built: false, centre: [70, 400], rMin: 0, rMax: 120,
        note: "Fogged in. No pages written yet for Years 2 to 6.",
        places: [
          { id: "harbour-quay", name: "The Harbour", x: 70, y: 400, note: "The town quay. The causeway's far end." },
          { id: "harbour-counting-house", name: "Counting House", x: 55, y: 340, note: "Maths dock. Fogged." },
          { id: "harbour-letter-office", name: "Letter Office", x: 45, y: 410, note: "English dock. Fogged." },
          { id: "harbour-tide-pools", name: "Tide Pools", x: 75, y: 470, note: "Science dock. Fogged." }
        ] },
      { id: "inner", name: "The Inner Islands", years: [7, 9], built: false, centre: [70, 400], rMin: 120, rMax: 330,
        note: "Fogged in. No pages written yet for Years 7 to 9.",
        places: [
          { id: "inner-1", name: "Inner island", x: 230, y: 250, note: "North of the causeway. Fogged hump." },
          { id: "inner-2", name: "Inner island", x: 310, y: 200, note: "North of the causeway. Fogged hump." },
          { id: "inner-3", name: "Inner island", x: 235, y: 500, note: "South of the causeway. Fogged hump." },
          { id: "inner-4", name: "Inner island", x: 320, y: 540, note: "South of the causeway. Fogged hump, the largest: combined science." }
        ] },
      { id: "outer", name: "The Outer Islands", years: [10, 11], built: true, centre: [70, 400], rMin: 330, rMax: 960,
        note: "Ten islands, one per IGCSE subject. Only the Saltworks is built, and only its first two districts.",
        places: [] }
    ],

    routes: [
      { id: "old-causeway", name: "The old causeway", kind: "causeway", from: "harbour", to: "saltworks", minutes: 25, open: false,
        points: [[120, 390], [417, 348]],
        note: "2 km of raised stone, 20 numbered posts, shut ten years. 25 minutes at a walk, when it was allowed." },
      { id: "harbour-run", name: "The Harbour run", kind: "ferry", from: "harbour", to: "saltworks", minutes: 30, open: true,
        points: [[110, 372], [265, 350], [470, 318], [496, 334]],
        note: "The ferry's main job, at high water, along the north side of the causeway posts and round to the Saltworks jetty." },
      { id: "round-1", name: "The Round", kind: "ferry", from: "saltworks", to: "signal-office", minutes: 20, open: true, points: [[496, 334], [470, 230], [432, 150]], note: "" },
      { id: "round-2", name: "The Round", kind: "ferry", from: "signal-office", to: "tide-engine", minutes: 20, open: true, points: [[432, 150], [510, 150], [588, 172]], note: "" },
      { id: "round-3", name: "The Round", kind: "ferry", from: "tide-engine", to: "boatyard", minutes: 15, open: true, points: [[612, 172], [690, 140], [745, 140]], note: "" },
      { id: "round-4", name: "The Round", kind: "ferry", from: "boatyard", to: "lighthouse", minutes: 20, open: true, points: [[775, 160], [840, 220], [852, 282]], note: "" },
      { id: "round-5", name: "The Round", kind: "ferry", from: "lighthouse", to: "barge-playhouse", minutes: 15, open: true, points: [[868, 318], [890, 400], [882, 455]], note: "" },
      { id: "round-6", name: "The Round", kind: "ferry", from: "barge-playhouse", to: "chandlers-row", minutes: 15, open: true, points: [[860, 485], [815, 535], [766, 560]], note: "" },
      { id: "round-7", name: "The Round", kind: "ferry", from: "chandlers-row", to: "floating-market", minutes: 15, open: true, points: [[733, 540], [684, 486], [652, 445]], note: "" },
      { id: "round-8", name: "The Round", kind: "ferry", from: "floating-market", to: "chart-room", minutes: 15, open: true, points: [[630, 415], [615, 365], [600, 328]], note: "" },
      { id: "round-9", name: "The Round", kind: "ferry", from: "chart-room", to: "mangrove-garden", minutes: 30, open: true, points: [[580, 328], [560, 470], [515, 565]], note: "Down the South Deep." },
      { id: "round-10", name: "The Round", kind: "ferry", from: "mangrove-garden", to: "saltworks", minutes: 25, open: true, points: [[505, 562], [520, 450], [496, 334]], note: "Salt and distilled water go out this way to the clinic." },
      { id: "horn-run", name: "The Horn run", kind: "ferry", from: "lighthouse", to: "horn", minutes: 10, open: true, points: [[872, 292], [915, 262], [942, 258]],
        note: "Boat only. The rock stands in deep water at every state of the tide. One passenger a month buys a return and does not get off." },

      { id: "track-saltworks-chart-room", name: "The Withy Line", kind: "track", from: "saltworks", to: "chart-room", minutes: 20, open: true, points: [[472, 345], [530, 322], [572, 314]], note: "Marked with brushwood stakes. Firm sand." },
      { id: "track-saltworks-signal-office", name: "Post Road", kind: "track", from: "saltworks", to: "signal-office", minutes: 30, open: true, points: [[445, 328], [425, 230], [420, 150]], note: "The messenger's path. Planks over the two soft places." },
      { id: "track-saltworks-mangrove-garden", name: "Clinic Planks", kind: "track", from: "saltworks", to: "mangrove-garden", minutes: 30, open: true, points: [[455, 372], [488, 470], [498, 560]], note: "Crosses the South Deep on a plank bridge that is under water four hours in twelve." },
      { id: "track-chart-room-tide-engine", name: "Table Walk", kind: "track", from: "chart-room", to: "tide-engine", minutes: 15, open: true, points: [[592, 292], [598, 240], [600, 208]], note: "The tide tables are carried along it every quarter." },
      { id: "track-chart-room-floating-market", name: "Weights Path", kind: "track", from: "chart-room", to: "floating-market", minutes: 15, open: true, points: [[598, 328], [620, 380], [634, 414]], note: "Ends at a ladder down to the pontoons." },
      { id: "track-signal-office-tide-engine", name: "Wire Path", kind: "track", from: "signal-office", to: "tide-engine", minutes: 25, open: true, points: [[440, 135], [520, 160], [582, 185]], note: "Follows the telegraph poles." },
      { id: "track-tide-engine-boatyard", name: "Shavings Path", kind: "track", from: "tide-engine", to: "boatyard", minutes: 20, open: true, points: [[618, 185], [690, 165], [742, 152]], note: "" },
      { id: "track-boatyard-lighthouse", name: "The Teeth", kind: "track", from: "boatyard", to: "lighthouse", minutes: 25, open: true, points: [[775, 165], [820, 230], [850, 284]], note: "Rock, not mud. Weed on it. People fall." },
      { id: "track-floating-market-chandlers-row", name: "Carters' Hard", kind: "track", from: "floating-market", to: "chandlers-row", minutes: 20, open: true, points: [[655, 445], [702, 500], [736, 542]], note: "Wide enough for a handcart." },
      { id: "track-mangrove-garden-chandlers-row", name: "South Sand", kind: "track", from: "mangrove-garden", to: "chandlers-row", minutes: 30, open: true, points: [[520, 582], [630, 580], [730, 560]], note: "The longest dry walk on the flats." },
      { id: "track-chandlers-row-barge-playhouse", name: "Players' Path", kind: "track", from: "chandlers-row", to: "barge-playhouse", minutes: 15, open: true, points: [[763, 542], [812, 506], [855, 478]], note: "" },
      { id: "track-barge-playhouse-lighthouse", name: "Reef Path", kind: "track", from: "barge-playhouse", to: "lighthouse", minutes: 25, open: true, points: [[875, 452], [876, 380], [862, 318]], note: "" }
    ],

    landmarks: [
      { id: "causeway", name: "The old causeway", kind: "causeway", x: 268, y: 369,
        from: [120, 390], to: [417, 348], posts: 20, postEveryMetres: 100, firstPost: [134.85, 387.9], postStep: [14.85, -2.1],
        note: "Post n stands at (120 + 14.85 n, 390 - 2.1 n). Post 20 is at the Saltworks foot. Drawn as a broken line of post tops: shut." },
      { id: "gauge-hut", name: "The tide gauge hut", kind: "hut", x: 268.5, y: 369, post: 10,
        note: "A stone hut on the low middle of the causeway, over a well with a float in it. The dial inside agrees with the book." },
      { id: "horn", name: "The Horn", kind: "station", x: 950, y: 255,
        note: "Fog-signal station on its own rock, 700 m past the Lighthouse. A boiler chimney, a horn like a brass funnel, one lit window. The fog on the chart comes from here." },
      { id: "long-sluice", name: "The Long Sluice and its scour channel", kind: "channel", x: 400, y: 372,
        points: [[640, 440], [560, 462], [480, 440], [428, 372], [357.6, 361], [268.5, 374], [200, 392]],
        note: "Dug as far as the gate at (428, 372). Everything west of that the tide has cut for itself in ten years. Drawn only once the Saltworks is at tide stage 2." },
      { id: "the-pool", name: "The Pool", kind: "water", x: 640, y: 430,
        note: "The one hole in the flats that never dries. The Floating Market floats in it." },
      { id: "south-deep", name: "The South Deep", kind: "water", x: 540, y: 470,
        points: [[640, 440], [560, 462], [480, 440]],
        note: "The channel the flood tide comes up first. It runs from the Pool towards the Saltworks." },
      { id: "the-gut", name: "The Gut", kind: "water", x: 500, y: 325,
        points: [[600, 250], [520, 300], [496, 334]],
        note: "The creek that keeps water at the Saltworks jetty for most of the tide." },
      { id: "town-shore", name: "The town shore", kind: "coast", x: 40, y: 350,
        points: [[95, 0], [80, 180], [100, 330], [95, 470], [70, 700]],
        note: "The mainland. Everything west of this line is fogged and stays that way." },
      { id: "sea-edge", name: "The edge of the flats", kind: "coast", x: 900, y: 350,
        points: [[820, 0], [905, 200], [900, 420], [930, 560], [860, 700]],
        note: "Low-water line. East of it the sea never leaves." },
      { id: "compass", name: "Compass", kind: "compass", x: 110, y: 90, note: "North is up. One chart unit is about 6.7 m." }
    ]
  };

  /* ---------- the Saltworks, sheet 1: the Pans and the Works ---------- */

  var saltworks = {
    id: "saltworks",
    name: "The Saltworks",
    sheet: { width: 1000, height: 700, unitsPerMetre: 1.67,
      note: "North up. The sheet is about 600 m by 420 m. West of x = 150 and below the stage-1 tide line the flat is drawn squeezed, as old charts do, so the scour channel and the causeway posts fit on the paper." },

    tutorial: { kind: "tutorial", stop: "1.1", slips: ["chem-1.1-g15"] },

    hub: {
      id: "saltworks-jetty", name: "The Jetty", x: 880, y: 450,
      blurb: "Sixty metres of tarred timber out into the Gut. The ferry ties up at the end. Everything the island sends or gets comes along it on a barrow.",
      places: [
        { id: "jetty-ferry", name: "The ferry", use: "travel", x: 932, y: 478, art: "hub-ferry",
          blurb: "Flat-bottomed, tarred, one pole, one stove. Opens the chart." },
        { id: "jetty-tam", name: "Tam's bench", use: "guide", x: 926, y: 448, art: "hub-tam-bench",
          blurb: "The thwart by the stove. Tam, his stick, the notebook, the kopi kettle." },
        { id: "jetty-almanac", name: "The ticket locker", use: "almanac", x: 962, y: 448, art: "hub-locker",
          blurb: "The player's pages go in here between two old boards. Opens the Almanac." },
        { id: "jetty-sea-chest", name: "The sea chest", use: "wardrobe", x: 970, y: 478, art: "hub-sea-chest",
          blurb: "Under the stern seat. Clothes, hats, and whatever was bought at the Hatch." },
        { id: "jetty-crew-pen", name: "The pot stack", use: "crew", x: 884, y: 490, art: "hub-pot-stack",
          blurb: "A pile of old crab pots at the jetty steps where the crew sleep, sulk and get fed. Pick who comes along." },
        { id: "jetty-hatch", name: "The Hatch", use: "shop", x: 800, y: 488, art: "hub-hatch",
          blurb: "A tarred hut with a drop-down counter. Oilskins, paint, hats, lamp glass. Crumbs only, looks only." },
        { id: "jetty-board", name: "The notice board", use: "board", x: 830, y: 415, art: "hub-board",
          blurb: "On the weigh-shed wall, under a tin lip to keep the rain off. Jobs wanted and what is on this week." },
        { id: "jetty-rail", name: "The rail", use: "strays", x: 870, y: 428, art: "hub-rail",
          blurb: "Stray Rotes come back and sit here. The count is chalked on the post." },
        { id: "jetty-kopi", name: "The kopi stall", use: "flavour", x: 752, y: 438, art: "hub-kopi",
          blurb: "A tarp, a charcoal stove, two stools and a tin of condensed milk. The jetty hand is usually on one of the stools." }
      ]
    },

    tideStages: [
      { stage: 0, name: "Fog in", after: null,
        card: "High water. Fog on the far bank.",
        districts: ["saltworks-d1"],
        uncovers: "Nothing yet. The sea is against the sea wall on three sides and the creek is full to the top of its banks.",
        draw: [
          "Printed: the jetty, the sea wall, the Pans east of the creek (x 520 to 900), the creek as open water (x 455 to 515).",
          "Unprinted paper: everything west of x = 455. Three faint roof lines and a chimney show through, in fog grey outline only.",
          "The launder (brine trough on trestles) runs out over the creek and stops at the fog.",
          "Sea green right up to the wall. No sand anywhere.",
          "Rotes: a few on the pan rakes and the Dye Shed roof. A stack on the Boiling House chimney."
        ] },
      { stage: 1, name: "Creek dry", after: "saltworks-chorus-1",
        card: "The tide drops. The creek can be crossed on the duckboards.",
        districts: ["saltworks-d1", "saltworks-d2"],
        uncovers: "The creek bed (mud, a line of duckboards, a bicycle frame nobody claims), the Hard north of the Pans with the ribs of an old salt lighter, and the Works on the far bank.",
        draw: [
          "The creek becomes mud brown with a thin sea green trickle down the middle. Duckboards from (515, 470) to (455, 478).",
          "The Works are printed: buildings, the leat, the cistern, the yard. Each stop's landmark is in its fogged state.",
          "A band of sand about 40 units wide outside the sea wall on the north and east. The lighter's ribs at (700, 120).",
          "West of x = 150 and south of y = 640 is still sea green. The Sluice House stands at the water's edge with the big Rote on its roof.",
          "The Pans keep their cleared drawings: boards off, flag up, thin smoke."
        ] },
      { stage: 2, name: "Low water", after: "saltworks-chorus-2",
        card: "Low water. Two districts dry, ten still under the sea.",
        districts: ["saltworks-d1", "saltworks-d2"],
        uncovers: "The whole west flat. The Long Sluice's scour channel, a dark line across the mud from the gate to a row of old posts. The causeway gate, chained, and posts 20 to 16 walking off the edge of the sheet towards town.",
        draw: [
          "Sand and mud to the left and bottom edges of the sheet. Sea green only in the feed cut, the scour channel and the Gut.",
          "The scour channel: a dark, hard-edged line (ink, not sea green) through the points in features.scour-channel. It is the darkest thing on the sheet.",
          "Causeway posts 20 to 16 as five short ink strokes with numbers. Post 20 is at the chained gate.",
          "Out on the flat to the south and west, the tops of ten things that are not dry yet, in fog grey outline: a kiln top, a tank rim, a crane jib. One per planned district, no labels.",
          "At the jetty: sixty sacks and forty bottles stacked for the clinic. A hand-folded paper bird on the ferry's bow rail."
        ] }
    ],

    features: [
      { id: "jetty", name: "The jetty", kind: "structure", minStage: 0, points: [[790, 450], [900, 450]], note: "Timber, tarred. Bollard at (892, 446). A coil of rope and a cat-sized gap under the weigh-shed." },
      { id: "weigh-shed", name: "The jetty weigh-shed", kind: "building", minStage: 0, x: 830, y: 400, note: "Small. The notice board is on its wall." },
      { id: "sea-wall", name: "The sea wall", kind: "line", minStage: 0, points: [[515, 150], [640, 120], [820, 150], [905, 260], [900, 400], [790, 450], [860, 560], [700, 600], [520, 590]], note: "Clay and stone, patched with whatever was to hand. Rounds the Pans." },
      { id: "creek", name: "The creek", kind: "water", minStage: 0, points: [[480, 100], [470, 250], [490, 400], [480, 520], [495, 640]], width: 60, note: "Open water at stage 0. Mud from stage 1." },
      { id: "duckboards", name: "The duckboards", kind: "structure", minStage: 1, points: [[515, 470], [455, 478]], note: "Planks on short posts. Tam can manage these with the stick, slowly." },
      { id: "launder", name: "The launder", kind: "structure", minStage: 0, points: [[352, 470], [455, 500], [515, 492], [620, 486], [700, 400], [738, 330]], note: "A wooden brine trough on trestles, cistern to Sun Pans. At stage 0 only the part east of x = 455 is printed." },
      { id: "laundry", name: "Washing line", kind: "detail", minStage: 0, x: 655, y: 455, note: "Between the Boiling House and a pan post. Things dry fast here. Shirts, a tablecloth, somebody's oilskin." },
      { id: "stink-corner", name: "Stink Corner", kind: "detail", minStage: 0, x: 575, y: 180, note: "The north end of the Dye Shed: the ammonia tub at one end of the lean-to, the spirits of salt at the other. The Dye Shed's second Rote sits here for Extended players." },
      { id: "flagpole", name: "The tide flag pole", kind: "detail", minStage: 0, x: 640, y: 170, note: "On the Dye Shed gable, seen from the Gut. The flag tells boats there is water at the jetty." },
      { id: "the-hard", name: "The Hard", kind: "sand", minStage: 1, x: 775, y: 118, note: "Firm sand north of the Pans. The ribs of an old salt lighter stick out of it." },
      { id: "leat", name: "The leat", kind: "water", minStage: 1, points: [[70, 625], [215, 612], [400, 600], [352, 520], [335, 468]], note: "The brine channel from the gate to the Filter Beds and on to the cistern." },
      { id: "cistern", name: "The brine cistern and its overflow bell", kind: "structure", minStage: 1, x: 335, y: 460, note: "A brick tank by the Drying Floor. Two rods, a battery, a bell on a post. Silent until stop 2.6 is cleared, then drawn with two short ring marks." },
      { id: "long-sluice-gate", name: "The Long Sluice gate", kind: "structure", minStage: 1, x: 70, y: 625, note: "A timber sea gate, twice a man's height, seized half open until stop 2.6 is cleared. After that it can move, and nobody moves it." },
      { id: "feed-cut", name: "The feed cut", kind: "water", minStage: 1, points: [[150, 700], [70, 625]], note: "The dug part of the Long Sluice, coming up from the South Deep." },
      { id: "scour-channel", name: "The scour channel", kind: "channel", minStage: 2, points: [[70, 625], [45, 520], [25, 380], [15, 260], [14, 212]], note: "What the tide cut for itself past the gate. It runs straight to post 16 and then along the causeway's south side." },
      { id: "causeway-gate", name: "The causeway gate", kind: "structure", minStage: 2, x: 150, y: 110, note: "Two stone piers, a chain, a board that says SHUT UNTIL FURTHER NOTICE in paint ten years old." },
      { id: "causeway-posts", name: "Causeway posts 20 to 16", kind: "posts", minStage: 2, points: [[125, 120], [97, 142], [69, 164], [41, 186], [14, 208]], labels: ["20", "19", "18", "17", "16"], note: "Squeezed scale. Really 100 m apart." },
      { id: "gate-wall", name: "Ada's gate wall", kind: "detail", minStage: 1, x: 95, y: 655, note: "A low wall beside the sluice gate. Good view of the causeway. A boy used to sit on it." },
      { id: "later-banks", name: "Banks not yet dry", kind: "outline", minStage: 2, points: [[230, 680], [380, 672], [560, 668], [720, 660], [60, 60], [300, 60], [420, 45], [30, 480], [880, 640], [940, 180]], note: "One fog grey outline per planned district (3 to 12), in that order. No labels until built." }
    ],

    paths: [
      { from: "saltworks-jetty", to: "saltworks-1-1", minStage: 0, points: [[880, 450], [805, 446], [775, 385], [735, 320]] },
      { from: "saltworks-1-1", to: "saltworks-1-2", minStage: 0, points: [[735, 320], [680, 240], [610, 205]] },
      { from: "saltworks-1-2", to: "saltworks-chorus-1", minStage: 0, points: [[610, 205], [570, 320], [590, 430]] },
      { from: "saltworks-chorus-1", to: "saltworks-2-1", minStage: 1, points: [[590, 430], [515, 470], [455, 478], [400, 560]] },
      { from: "saltworks-2-1", to: "saltworks-2-2", minStage: 1, points: [[400, 560], [420, 480], [390, 408]] },
      { from: "saltworks-2-2", to: "saltworks-2-3", minStage: 1, points: [[390, 408], [404, 325], [410, 247]] },
      { from: "saltworks-2-3", to: "saltworks-2-4", minStage: 1, points: [[410, 247], [300, 282], [262, 358]] },
      { from: "saltworks-2-4", to: "saltworks-2-5", minStage: 1, points: [[262, 358], [222, 296], [205, 227]] },
      { from: "saltworks-2-5", to: "saltworks-2-6", minStage: 1, points: [[205, 227], [166, 305], [172, 430], [215, 520]] },
      { from: "saltworks-2-6", to: "saltworks-chorus-2", minStage: 1, points: [[215, 520], [118, 548], [92, 596]] },
      { from: "saltworks-2-6", to: "saltworks-2-7", minStage: 1, side: true, points: [[215, 520], [160, 468], [120, 396]] }
    ],

    districts: [
      { id: "saltworks-d1", name: "The Pans", topic: "1", topicTitle: "States of matter", built: true, order: 1, small: true, sheet: 1,
        subs: ["1.1", "1.2"], mainSubs: ["1.1", "1.2"], sideSubs: [],
        opensAfter: null,
        blurb: "The jetty side. Shallow pans behind the sea wall, the dyer's shed, the boiling house. The fog got here this afternoon.",
        chorus: { id: "saltworks-chorus-1", name: "The Boiling House Chorus", place: "The Boiling House", x: 590, y: 430,
          landmark: "boiling-house",
          fogged: "A stack of paper sheets sits on the chimney like a badly made nest, and the smoke comes out thick and black round it.",
          cleared: "The chimney is bare and the smoke is one thin line. A barrow of wet salt stands at the door.",
          blurb: "Brick, low, one tall chimney. Iron pans over a coal fire finish what the sun pans start. The stack on the chimney recites both stops' sentences over each other.",
          opensAfter: ["saltworks-1-1", "saltworks-1-2"],
          last: "chem-1.1-q03", lastCore: "chem-1.1-q03" },
        stops: [
          { id: "saltworks-1-1", sub: "1.1", title: "Solids, liquids and gases", place: "The Sun Pans",
            kind: "main", tier: "core", x: 735, y: 320, after: [],
            landmark: "sun-pans",
            fogged: "The pans are boarded over with planks and a barrow of brine stands on the boards.",
            cleared: "The boards are stacked to one side, the pans are open, and there is a white crust in the corner of pan one.",
            blurb: "A grid of clay pans a hand deep. Brine is let in and left to the sun and wind until salt crusts, then raked. Evaporation happens at the surface and below the boiling point, which is why the pans are shallow, wide and open.",
            slips: ["chem-1.1-g15"], slipsCore: ["chem-1.1-g15"] },
          { id: "saltworks-1-2", sub: "1.2", title: "Diffusion", place: "The Dye Shed",
            kind: "main", tier: "core", x: 610, y: 205, after: ["saltworks-1-1"],
            landmark: "dye-shed",
            fogged: "A tide flag hangs on the gable pole in grey and orange blotches.",
            cleared: "A clean lamp orange flag flies from the pole.",
            blurb: "A long open-sided shed with three big vats and cloth on rails. Mr Pell dyes the flags and sailcloth here. Dye spreads through a vat by the random movement of particles, slowly in a liquid and faster when it is warm. Stink Corner is the lean-to at the north end.",
            slips: ["chem-1.2-g11", "chem-1.2-g16"], slipsCore: ["chem-1.2-g11"] }
        ] },

      { id: "saltworks-d2", name: "The Works", topic: "2", topicTitle: "Atoms, elements and compounds", built: true, order: 2, small: false, sheet: 1,
        subs: ["2.1", "2.2", "2.3", "2.4", "2.5", "2.6", "2.7"],
        mainSubs: ["2.1", "2.2", "2.3", "2.4", "2.5", "2.6"], sideSubs: ["2.7"],
        opensAfter: "saltworks-chorus-1",
        blurb: "Across the creek, by the Long Sluice. Stores, the drying floor, the still, the gate. The fog has sat here three weeks and it shows.",
        chorus: { id: "saltworks-chorus-2", name: "The Sluice House Chorus", place: "The Sluice House", x: 92, y: 596,
          landmark: "sluice-house",
          fogged: "The largest Rote on the island sits on the roof, as wide as the ridge, with its wings folded over the eaves.",
          cleared: "The roof is bare. The door is open and there is a lamp in the window.",
          blurb: "A tarred timber house built over the head of the Long Sluice, with the gate wheel inside. Ada Quoy has stood at that wheel for three weeks.",
          opensAfter: ["saltworks-2-1", "saltworks-2-2", "saltworks-2-3", "saltworks-2-4", "saltworks-2-5", "saltworks-2-6"],
          last: ["chem-2.4-g31", "chem-2.4-g25", "chem-2.4-g27", "chem-2.4-g28"],
          lastCore: ["chem-2.4-g31", "chem-2.4-g25", "chem-2.4-g07", "chem-2.4-g22"] },
        stops: [
          { id: "saltworks-2-1", sub: "2.1", title: "Elements, compounds and mixtures", place: "The Filter Beds",
            kind: "main", tier: "core", x: 400, y: 560, after: [],
            landmark: "filter-beds",
            fogged: "Three beds lie dry with the rakes thrown down, and the leat runs past them brown.",
            cleared: "Water runs over all three beds and comes out the far end clear.",
            blurb: "Three long troughs of gravel and sand that the brine runs through before it goes to the cistern. Sea water is a mixture, so filtering takes the sand out and evaporating takes the water off. The salt left is a compound and behaves like neither sodium nor chlorine.",
            slips: ["chem-2.1-g12", "chem-2.1-g13"], slipsCore: ["chem-2.1-g12", "chem-2.1-g13"] },
          { id: "saltworks-2-2", sub: "2.2", title: "Atomic structure and the Periodic Table", place: "The Keeper's Shelves",
            kind: "main", tier: "core", x: 390, y: 408, after: ["saltworks-2-1"],
            landmark: "keepers-shelves",
            fogged: "The shutters are closed and a full crate chalked DON'T KNOW stands at the door.",
            cleared: "The shutters are open, the crate is empty and upside down, and the store cat is asleep on it.",
            blurb: "The stockroom. One wall is pigeonholes laid out as the Periodic Table, a jar or a card in each. Proton number is what makes an element that element and it is the order of the wall, so a gap tells you what is missing.",
            slips: ["chem-2.2-g17", "chem-2.2-g14"], slipsCore: ["chem-2.2-g17", "chem-2.2-g14"] },
          { id: "saltworks-2-3", sub: "2.3", title: "Isotopes", place: "The Weigh House",
            kind: "main", tier: "core", x: 410, y: 247, after: ["saltworks-2-2"],
            landmark: "weigh-house",
            fogged: "The double doors are shut with a strip of paper and a wax seal across them.",
            cleared: "The doors stand open, the seal hangs torn, and a sack barrow is parked outside.",
            blurb: "Next door up the yard. A beam scale tall enough to weigh a sack, a desk, and the season's salt behind a grille waiting for a certificate. Chlorine-35 and chlorine-37 are both chlorine: same protons, different neutrons.",
            slips: ["chem-2.3-g11", "chem-2.3-g16"], slipsCore: ["chem-2.3-g11"] },
          { id: "saltworks-2-4", sub: "2.4", title: "Ions and ionic bonds", place: "The Drying Floor",
            kind: "main", tier: "core", x: 262, y: 358, after: ["saltworks-2-3"],
            landmark: "drying-floor",
            fogged: "The flue is cold and the salt on the floor lies in grey, slumped heaps.",
            cleared: "The flue smokes and the heaps are white and sharp-edged.",
            blurb: "A tiled floor with a fire flue under it, where wet salt is spread and turned until dry. The brine cistern and its overflow bell are beside it. Salt is ionic: it melts at 801 °C, so the floor is no danger to it, and it conducts in brine but not as a dry solid.",
            slips: ["chem-2.4-g14", "chem-2.4-g13"], slipsCore: ["chem-2.4-g14", "chem-2.4-g13"] },
          { id: "saltworks-2-5", sub: "2.5", title: "Simple molecules and covalent bonds", place: "The Still House",
            kind: "main", tier: "core", x: 205, y: 227, after: ["saltworks-2-4"],
            landmark: "still-house",
            fogged: "A rope is strung across the yard and forty bottles stand in rows, each chalked with a cross.",
            cleared: "The rope is down, the bottles are gone, and a wisp of steam comes off the still-head.",
            blurb: "A copper still in a brick shed, making distilled water for the clinic. The still-hand tests each batch with a battery, a bell and two graphite rods. Pure water is neutral molecules, so nothing in it carries a charge, and a silent bell is a pass.",
            slips: ["chem-2.5-g16", "chem-2.5-g19"], slipsCore: ["chem-2.5-g16"] },
          { id: "saltworks-2-6", sub: "2.6", title: "Giant covalent structures", place: "The Sluice Winch",
            kind: "main", tier: "core", x: 215, y: 520, after: ["saltworks-2-5"],
            landmark: "sluice-winch",
            fogged: "The winch drum is rusted still and its chain hangs slack to a gate stuck half open.",
            cleared: "The chain is taut, the drum has a dark greased band, and the cistern bell has two ring marks beside it.",
            blurb: "The winding gear for the Long Sluice gate: a drum, a chain, a crank for two people. It runs on graphite. The bonds inside graphite's layers are strong and the forces between layers are weak, so the layers slide. That is a lubricant, and with its delocalised electrons it is also an electrode.",
            slips: ["chem-2.6-g16", "chem-2.6-g19"], slipsCore: ["chem-2.6-g16"] },
          { id: "saltworks-2-7", sub: "2.7", title: "Metallic bonding", place: "The Coppersmith's",
            kind: "side", tier: "supplement", x: 120, y: 396, after: ["saltworks-2-6"],
            landmark: "coppersmiths",
            fogged: "The forge is cold and a thick cast lump of copper sits on the bench outside.",
            cleared: "A coil of drawn copper tube hangs on the door hook and a wire runs from the eaves towards the Sluice House.",
            blurb: "A lean-to forge against the west wall, where the still's coils and the works' wire are made. In a metal the layers of positive ions slide and the sea of delocalised electrons goes on holding them, so copper can be beaten thin and drawn into wire. Extended only.",
            slips: ["chem-2.7-g14", "chem-2.7-g16"], slipsCore: [] }
        ] }
    ],

    planned: [
      { id: "saltworks-d3", name: "The Tally Loft", topic: "3", topicTitle: "Stoichiometry", built: false, order: 3, stops: 3, main: 3, side: 0, small: false, sheet: 2,
        idea: "The loft over the weigh-shed bank where orders are worked out: formulae on the labels, relative masses, and how many sacks of one thing it takes to make a sack of another." },
      { id: "saltworks-d4", name: "The Brine Cells", topic: "4", topicTitle: "Electrochemistry", built: false, order: 4, stops: 2, main: 2, side: 0, small: true, sheet: 2,
        idea: "A shed of slate tanks where strong brine is electrolysed, hydrogen off one rod and chlorine off the other, and a fuel cell somebody built to run the yard lamp." },
      { id: "saltworks-d5", name: "The Lime Kiln", topic: "5", topicTitle: "Chemical energetics", built: false, order: 5, stops: 1, main: 1, side: 0, small: true, sheet: 2,
        idea: "The kiln takes heat in all day and the slaking pit beside it gives heat out. One stop about which way the energy goes." },
      { id: "saltworks-d6", name: "Hurry Yard", topic: "6", topicTitle: "Chemical reactions", built: false, order: 6, stops: 4, main: 4, side: 0, small: false, sheet: 2,
        idea: "Where jobs are made to go faster or slower: lump against powder, warm against cold, and a blue crystal that goes white on the stove and blue again in the rain." },
      { id: "saltworks-d7", name: "The Pickle Sheds", topic: "7", topicTitle: "Acids, bases and salts", built: false, order: 7, stops: 3, main: 3, side: 0, small: false, sheet: 2,
        idea: "Vinegar vats, lime wash and litmus rags. The island makes more salts than the one it is named for." },
      { id: "saltworks-d8", name: "The Long Store", topic: "8", topicTitle: "The Periodic Table", built: false, order: 8, stops: 5, main: 5, side: 0, small: false, sheet: 3,
        idea: "The big warehouse behind the Keeper's Shelves, one aisle per group, with the Group I jars kept under oil at the far end for a reason." },
      { id: "saltworks-d9", name: "Rust Wharf", topic: "9", topicTitle: "Metals", built: false, order: 9, stops: 6, main: 6, side: 0, small: false, sheet: 3,
        idea: "The iron wharf where pan plates are patched. Paint, grease, zinc blocks bolted to anything that sits in sea water, and an argument about which metal goes first." },
      { id: "saltworks-d10", name: "The Rain Tanks", topic: "10", topicTitle: "Chemistry of the environment", built: false, order: 10, stops: 3, main: 3, side: 0, small: false, sheet: 3,
        idea: "The island's drinking water: settling tank, sand, carbon, chlorine. Next to it the fertiliser store and a chimney the neighbours complain about." },
      { id: "saltworks-d11", name: "The Tar Works", topic: "11", topicTitle: "Organic chemistry", built: false, order: 11, stops: 8, main: 8, side: 0, small: false, sheet: 3,
        idea: "Where the boats' tar and the lamps' oil come from: a column that sorts the fractions, a fermenting shed, a vinegar loft, and a net-maker working in something that is not hemp." },
      { id: "saltworks-d12", name: "The Assay Office", topic: "12", topicTitle: "Experimental techniques and chemical analysis", built: false, order: 12, stops: 5, main: 5, side: 0, small: false, sheet: 3,
        idea: "The room that says what a thing is: burettes, blotting-paper strips of Pell's dyes, flame colours. The island's last Chorus is here, and after it Ada fits a tide board to the gate." }
    ]
  };

  LW.data.world = { chart: chart, islands: { saltworks: saltworks } };
})();
