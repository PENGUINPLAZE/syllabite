/*
 * LW.data.characters  (owner: characters worker; design notes in bible/03-characters.md)
 * Text only. Portraits are drawn in js/art.js and looked up by the same id.
 *
 * Shape:
 *   boatNames: [string x30]   the list the player picks a name from at first open. The boat and the hand
 *                             share the name. None starts with "The", so both "the {boat} is in" and
 *                             "Morning, {boat}." read properly.
 *   people: [ {
 *     id        lowercase-hyphen, never changes
 *     name      full name as on a pay sheet
 *     short     what people actually call them, for speaker labels
 *     role      job, a few words
 *     age       number, or null (the player's age is never stated)
 *     island    island id, the same ids as LW.data.world: saltworks, lighthouse, mangrove-garden,
 *               tide-engine, floating-market, chandlers-row, boatyard, chart-room, barge-playhouse,
 *               signal-office; "horn" and "ferry" for the two people who belong to neither.
 *     subject   the fixed subject key from syllabite.v1 (chemistry, physics, biology, maths, cs, dt,
 *               economics, business, literature, english), or null
 *     stop      main stop id ("1.1" .. "2.7"), "hub" for the jetty, or null
 *     alsoAt    optional array of other places they turn up: stop ids, "hub", "chorus-1", "chorus-2"
 *     slice     true = appears in the first playable version (opening, Saltworks districts 1 and 2, hub)
 *     clearsOn  what lifts the Copy off them: "stop:1.1", "chorus:1", "chorus:2", "never-fogged",
 *               or "ending" (Odile). For slice:false people it is null until their island is designed.
 *     look      [three strings] concrete details for a flat woodblock portrait, silhouette first
 *     voice     one line on how they talk when they are themselves
 *     fogLine   what kind of thing they recite under the Copy (a description, not a line to print)
 *     tell      the habit of their real voice that goes missing under the Copy (slice people only)
 *     wants     one line
 *     bio       two or three sentences for the people log, shown once met. No story secrets in it.
 *     mastered  optional extra log line, shown when their stop (or district) is mastered
 *     player    true on the one entry that is the player
 *   } ]
 *
 * Two special cases: Joss Binnie is fogged separately at each of his stops (2.2, then 2.3 next door), so
 * use the state of the stop the player is standing at. Nell Garrow is herself from stop 1.1 but only talks
 * about the fog after Chorus 1 (the district rule in bible/03-characters.md, section 5).
 *
 * Rules the text relies on: the ferry hand is never named, never gendered and has no spoken lines.
 * Fogged people recite only their stop's Rote sentence or true non-chemistry rules, never a new wrong fact.
 */
(function () {
  "use strict";
  var LW = (window.LW = window.LW || {});
  LW.data = LW.data || {};

  LW.data.characters = {
    boatNames: [
      "Mudlark", "Kettle Black", "Late Again", "Second Tide", "Spare Oar", "Slack Water",
      "Tin Whistle", "Half Fare", "Bollard", "Oystercatcher", "Blue Tarpaulin", "Number Nine",
      "Brass Tacks", "Lamp Oil", "Kopi O", "Mudskipper", "Wet Paint", "Dry Socks",
      "Odd Sock", "Long Pole", "Ship's Biscuit", "Spring Onion", "Monsoon Drain", "Fair Warning",
      "Curry Puff", "Marlinspike", "Barnacle", "Two Knots", "Borrowed Rope", "Small Mercy"
    ],

    people: [
      /* ---------- core cast ---------- */
      {
        id: "ferry-hand", name: "The ferry hand", short: "{boat}", role: "Ferry hand", age: null,
        island: "ferry", subject: null, stop: null, slice: true, clearsOn: "never-fogged", player: true,
        look: [
          "One figure with a quant pole half as tall again as they are",
          "A ticket clipper on a lanyard and a stub book in the belt",
          "Mud to the knee, whatever else is worn"
        ],
        voice: "None. The hand has no written lines; choices are verbs on buttons.",
        fogLine: "At Footing 0 the hand starts reciting the Rote's sentence, and Tam asks again.",
        tell: "",
        wants: "The cargo delivered and the run back to normal.",
        bio: "Two seasons on the outer run. Called by the boat's name, as a hand is. Keeps the kettle on and waits for late salt."
      },
      {
        id: "tam-marrow", name: "Tam Marrow", short: "Tam", role: "Passenger; checks tally books for the market", age: 21,
        island: "ferry", subject: null, stop: "hub", alsoAt: ["chorus-1", "chorus-2"], slice: true, clearsOn: "never-fogged",
        look: [
          "Long and thin, sitting, left leg out straight, a stick across his knees",
          "A steel watch on a bootlace round his neck",
          "A cloth-spined school notebook in the pocket of an oilskin a size too big, pencil stub behind one ear"
        ],
        voice: "Short, mostly questions. Answers with a time or a number. Reads the watch, then speaks. Never gives an answer.",
        fogLine: "Does not recite. He is the one who keeps asking.",
        tell: "",
        wants: "A number said out loud before the causeway reopens.",
        bio: "A regular with a stick, a watch and a notebook. He writes down a figure every time the ferry passes a causeway post. He does not do mud or ladders, so he stays with the boat and asks."
      },
      {
        id: "odile-marrow", name: "Odile Marrow", short: "Odile", role: "Keeper of the Horn; once Keeper of the Almanac", age: 26,
        island: "horn", subject: null, stop: null, slice: true, clearsOn: "ending",
        look: [
          "Tall and straight in a long keeper's coat, two rows of buttons all done up, one plait pinned flat",
          "The Almanac's empty boards under her left arm, tied shut with tape",
          "Ink to the second knuckle of the right hand, coal dust on both cuffs"
        ],
        voice: "Whole sentences, no contractions. Counts her points: First. Second. Says Correct. Never says roughly.",
        fogLine: "Recites nothing by accident. She knows every printed line of the Almanac, word perfect.",
        tell: "",
        wants: "Nobody improvising, ever again.",
        bio: "Made Keeper at fifteen for reciting the whole Almanac from memory. The islands say she misread the crossing time the night the causeway flooded. She has kept the fog-signal station past the Lighthouse ever since."
      },
      {
        id: "nell-garrow", name: "Nell Garrow", short: "Nell", role: "Pan-keeper, pans one to six", age: 16,
        island: "saltworks", subject: "chemistry", stop: "1.1", alsoAt: ["chorus-1", "2.1"], slice: true, clearsOn: "stop:1.1",
        look: [
          "A wide flat straw pan hat and a long wooden rake over one shoulder",
          "The hat tied on with a strip of lamp-orange tide-flag cloth",
          "Trousers rolled, legs salt-white to the knee, wooden clogs"
        ],
        voice: "Fast, in bursts. Starts with Right, ends with though. Bets a fare on everything and answers her own questions.",
        fogLine: "The pan rule and the Sun Pans' Rote sentence, slowly, in finished sentences.",
        tell: "She does not interrupt.",
        wants: "The big pans, and one season somewhere that is not this island.",
        bio: "Keeps six pans alone this month while the pan-master is off the island. Owes the ferry three fares and pays in salt and kueh. Will taste anything.",
        mastered: "She judges brine by tasting it and has not used the pan-house float in a year."
      },
      {
        id: "mr-pell", name: "Lionel Pell", short: "Mr Pell", role: "Dyer", age: 61,
        island: "saltworks", subject: "chemistry", stop: "1.2", slice: true, clearsOn: "stop:1.2",
        look: [
          "Tall and stooped in a long apron stiff as a board, a dye paddle held like a staff",
          "One forearm stained lamp orange to the elbow, the other sea green",
          "Spectacles pushed up on a bald head, a card of cloth swatches on a string round his neck"
        ],
        voice: "Long sentences that end up at cloth. Names the exact colour of everything and prices things in yards.",
        fogLine: "The Dye Shed's Rote sentence and the dyeing schedule, with no colour named.",
        tell: "No colour names.",
        wants: "A tide flag a boat can read, and an apprentice.",
        bio: "Has dyed the islands' flags and oilskins for thirty years. Nobody will apprentice to him because of the smell. Calls the ferry hand young ferry.",
        mastered: "He matches colours against a swatch card these days. He showed it to the ferry and to nobody else."
      },
      {
        id: "joss-binnie", name: "Joss Binnie", short: "Joss", role: "Storekeeper and sworn weigher", age: 49,
        island: "saltworks", subject: "chemistry", stop: "2.2", alsoAt: ["2.3"], slice: true, clearsOn: "stop:2.2",
        look: [
          "Short and wide in a brown store coat, pockets square with jar labels and string",
          "A pencil on a cord round his neck, sealing pliers on his belt",
          "A flat cap he takes off to think and puts back on to decide"
        ],
        voice: "Ledger entries: item, quantity, who signed. To be fair. Strictly speaking. Corrects himself aloud with Correction:",
        fogLine: "At the Shelves, the Rote sentence on proton number; at the Weigh House, the one on isotopes. Serene and certain both times.",
        tell: "No corrections.",
        wants: "Never to sign for a thing that turns out wrong.",
        bio: "Keeps the stockroom wall and the Weigh House next door, and wants a signature for a ball of string. Wrong twice in one week, in two rooms. He would rather it was not mentioned on the jetty.",
        mastered: "There is a drawer of old index cards under his counter, alphabetical, in a child's neat hand."
      },
      {
        id: "ada-quoy", name: "Ada Quoy", short: "Ada Quoy", role: "Foreman of the Saltworks", age: 58,
        island: "saltworks", subject: "chemistry", stop: null, alsoAt: ["chorus-2"], slice: true, clearsOn: "chorus:2",
        look: [
          "Broad and braced, both gloved hands on a gate wheel as tall as her chest",
          "Heavy leather gate gloves, a ring of sluice keys and a brass whistle on the belt",
          "Short grey hair under a knotted headcloth, sleeves rolled, tall boots"
        ],
        voice: "Short, verb first. We for the Works, I only for the sluice. Says a thing once and closes with Right.",
        fogLine: "The gate schedule, board by board, to a gate that cannot move.",
        tell: "Never says Right. Never says I.",
        wants: "Salt out on time, and to know what the sluice does on each tide.",
        bio: "Foreman for nineteen years. She dug the Long Sluice and doubled the salt. She has started chalking each tide's gate reading on a slate by the wheel.",
        mastered: "The slate has a full week on it now. She has asked the Chart Room for a bigger one."
      },

      /* ---------- the Saltworks jetty (hub) ---------- */
      {
        id: "wat-tulloch", name: "Wat Tulloch", short: "Wat", role: "Jetty hand", age: 63,
        island: "saltworks", subject: "chemistry", stop: "hub", slice: true, clearsOn: "chorus:1",
        look: [
          "Squat and bow-legged with a coil of rope always over one shoulder",
          "A knitted cap and an unlit pipe",
          "A boat hook used as a walking stick and a pointer"
        ],
        voice: "Slow, and all of it about rope. Marks every knot out of ten and has never given a ten. Calls the player hand.",
        fogLine: "The mooring rule, word for word.",
        tell: "Marks no knots.",
        wants: "The jetty tidy before he goes home.",
        bio: "Has caught the ferry's rope at the Saltworks for ten years, and kept the causeway chain before that. Taught half the island its knots and still marks them.",
        mastered: "He gave the ferry's stern line a seven. Nobody on the jetty can remember a seven."
      },
      {
        id: "auntie-geok", name: "Ong Geok Lan", short: "Auntie Geok", role: "Keeps the slop chest (clothes and oddments)", age: 66,
        island: "saltworks", subject: "chemistry", stop: "hub", slice: true, clearsOn: "chorus:1",
        look: [
          "Very small under a very large oiled-paper umbrella lashed to the stall",
          "An abacus and cotton sleeve protectors",
          "A green eyeshade, and a biscuit tin under the counter"
        ],
        voice: "Price first, then the item. Can. Cannot. Take or don't take. Remembers everything anyone ever bought.",
        fogLine: "The price list and the washing instructions, with no opinion on what suits you.",
        tell: "No opinions.",
        wants: "Her grandson Kit in a job with books in it.",
        bio: "Sells oilskins, hats and whatever came off the last boat. Her prices do not move. She will tell you what a thing looks like on you whether you ask or not.",
        mastered: "There is a tin under her counter with other people's money in it, and a book that says whose."
      },
      {
        id: "salmah-daud", name: "Salmah Daud", short: "Sal", role: "Net-mender; minds the crew berth", age: 27,
        island: "saltworks", subject: "chemistry", stop: "hub", slice: true, clearsOn: "chorus:1",
        look: [
          "Sitting cross-legged on the planks with net over one knee and a netting needle",
          "Headscarf tied back for work, sleeves pushed up",
          "A bucket of fish scraps within reach, bare feet"
        ],
        voice: "Whole polite sentences to animals, halves to people. Reports an animal's day like a colleague's shift.",
        fogLine: "The feeding table, in full, to people. Nothing to the animals.",
        tell: "Talks to people and not to animals.",
        wants: "A roofed shed on the jetty before the monsoon.",
        bio: "Mends nets and looks after the ferry's shore animals between crossings. Lodges in the net loft. Judges people by whether animals go to them and says the result out loud.",
        mastered: "The animals voted, she says, and the ferry passed."
      },

      /* ---------- the Saltworks stops ---------- */
      {
        id: "kit-seah", name: "Kit Seah", short: "Kit", role: "Store boy", age: 13,
        island: "saltworks", subject: "chemistry", stop: "2.1", alsoAt: ["2.2"], slice: true, clearsOn: "stop:2.1",
        look: [
          "Small, in a store coat down to his shins, sleeves rolled into thick rings",
          "Standing on an upturned crate with a sack hook",
          "A pencil behind each ear"
        ],
        voice: "Quick and quiet. Footnotes himself: I checked. Asks adults how they know.",
        fogLine: "The Filter Beds' Rote sentence on compounds, and hazard labels read off the jars.",
        tell: "Never says I checked.",
        wants: "To be let near the scales.",
        bio: "Fetches and stacks for Joss Binnie and reads every label he passes, including the ferry's nameboard, every time. Auntie Geok's grandson.",
        mastered: "Joss let him weigh one sack. He weighed it three times."
      },
      {
        id: "mrs-raman", name: "Letchmi Raman", short: "Mrs Raman", role: "Tally clerk at the Weigh House", age: 47,
        island: "saltworks", subject: "chemistry", stop: "2.3", slice: true, clearsOn: "stop:2.3",
        look: [
          "On a high stool at the weighbridge window",
          "A peg tally board on her lap, reading glasses on a chain",
          "A three-tier tiffin carrier on the sill"
        ],
        voice: "Dry. Counts under her breath and speaks in totals: That makes. Teases Joss to his face.",
        fogLine: "The table of weights and measures. Offers nobody food.",
        tell: "No tiffin offered.",
        wants: "Sixty sacks shipped, because the gangs are paid per sack shipped.",
        bio: "Twenty years on the pay tally and the real reason the Weigh House runs. Feeds whoever is nearest. Refusing is not possible.",
        mastered: "She says the Almanac's sum for chlorine looks a lot like her sack tally."
      },
      {
        id: "bern-rozario", name: "Bern Rozario", short: "Bern", role: "Head dryer", age: 38,
        island: "saltworks", subject: "chemistry", stop: "2.4", slice: true, clearsOn: "stop:2.4",
        look: [
          "Barrel-chested in a singlet with a towel round his neck",
          "A long wooden turning shovel",
          "Clogs with soles three fingers thick, for the hot floor"
        ],
        voice: "Loud, and food comes into everything. Tells one story, about the monsoon the year he started, and it grows.",
        fogLine: "The Drying Floor's Rote sentence on ionic bonds, quietly and exactly.",
        tell: "He is quiet.",
        wants: "The floor fired and his gang paid before the wet season.",
        bio: "Runs the Drying Floor and a gang of six. You can usually hear him from the creek. Owes Auntie Geok for an oilskin and will pay next tide.",
        mastered: "It was Bern who unhooked the overflow bell. He told the fitter so in front of everybody."
      },
      {
        id: "mat-kadir", name: "Ahmad Kadir", short: "Mat", role: "Still-hand", age: 57,
        island: "saltworks", subject: "chemistry", stop: "2.5", slice: true, clearsOn: "stop:2.5",
        look: [
          "Thin and very neat in a clean white cap",
          "A stick of chalk behind one ear, an apron pocket full of stoppers",
          "A bench set (battery, bell, two rods) in a wooden box with a rope handle"
        ],
        voice: "Quiet, exact, a little mournful. Batch numbers. By rights. Never says roughly.",
        fogLine: "The Still House's Rote sentence on conduction, then FAILED in chalk.",
        tell: "No initials in the wax.",
        wants: "A seal that holds, and forty bottles at the clinic where they were due.",
        bio: "Runs the still and tests every batch himself on his own bench set. Stoppers each bottle and scratches his initials in the wax. Started at the Works the same year as Ada Quoy.",
        mastered: "A bottle of distilled water went down to the jetty with his initials on it. For the kettle there, he says."
      },
      {
        id: "colm-shand", name: "Colm Shand", short: "Colm", role: "Fitter", age: 29,
        island: "saltworks", subject: "chemistry", stop: "2.6", slice: true, clearsOn: "stop:2.6",
        look: [
          "Lanky, a spanner roll worn across the chest like a bandolier",
          "Grease to the elbows and a clean patch round the eyes where the goggles sit",
          "An oil can in the back pocket and a cocoa tin under one arm"
        ],
        voice: "Mumbles. Nouns, then so. Says in theory, and makes the noise of the mechanism with his mouth.",
        fogLine: "The Sluice Winch's Rote sentence on graphite, in the clearest sentences he has ever spoken.",
        tell: "He is fluent.",
        wants: "To touch the gate gear without asking Ada first.",
        bio: "Keeps the winch, the gate gear and anything with a bearing. Never throws anything away. What he scraped off the winding gear is in the cocoa tin.",
        mastered: "Ada handed him the gate key ring for one whole tide."
      },
      {
        id: "rhona-flett", name: "Rhona Flett", short: "Rhona", role: "Coppersmith", age: 44,
        island: "saltworks", subject: "chemistry", stop: "2.7", slice: true, clearsOn: "stop:2.7",
        look: [
          "A rower's forearms and a leather apron full of burn holes",
          "A planishing hammer in a belt loop and one copper bangle",
          "Hair tied up in a scarf knotted on top"
        ],
        voice: "Blunt. Sound is her word for good. Teaches by handing you the hammer.",
        fogLine: "The Coppersmith's Rote sentences on metals, with the hammer left in its loop.",
        tell: "Does not tap things to hear them ring.",
        wants: "To be paid for the sluice bushes, and to make something thin again.",
        bio: "Makes and mends every pipe, pan and coil on the island. Nell Garrow's aunt. Has a brass bill for the foreman that is ten years old and still presented monthly.",
        mastered: "She drew the wire for the second bell and added it to the bill."
      },

      /* ---------- other islands (later chapters; hidden in the slice) ---------- */
      {
        id: "hester-tulloch", name: "Hester Tulloch", short: "Hester", role: "Lamp-keeper", age: 66,
        island: "lighthouse", subject: "physics", stop: null, slice: false, clearsOn: null,
        look: ["Stout, on the gallery rail with a lens cloth over one shoulder", "A brass oil can with a long spout", "Smoked spectacles on a cord"],
        voice: "Talks as if shouting down a stairwell.",
        fogLine: "The lamp-lighting table.",
        wants: "The beam back on the channel.",
        bio: "Keeps the lamp and has never lit it late. Wat Tulloch's elder sister. She saw the water come early from the gallery ten years ago and had no signal for it."
      },
      {
        id: "rudi-sequeira", name: "Rudi Sequeira", short: "Rudi", role: "Clockmaker", age: 52,
        island: "lighthouse", subject: "physics", stop: null, slice: false, clearsOn: null,
        look: ["Bent over a bench with a loupe in one eye", "A fine file in a waistcoat pocket", "A pendulum bob held in a cloth"],
        voice: "Gentle, and counts in ticks.",
        fogLine: "A sentence about heavier bobs swinging slower.",
        wants: "The master clock right to the second.",
        bio: "Looks after the master clock in the Clockyard. Cannot leave a thing unfiled. The clock has run slow since he fitted the new pendulum."
      },
      {
        id: "pim-lau", name: "Pim Lau", short: "Pim", role: "Wick-trimmer", age: 12,
        island: "lighthouse", subject: "physics", stop: null, slice: false, clearsOn: null,
        look: ["Small, sitting on the lighthouse stairs", "Wick scissors on a string", "A tally of chalk strokes on the wall behind"],
        voice: "Counts everything, out loud.",
        fogLine: "The number of steps, correctly, and nothing about why.",
        wants: "Somebody to tell what they have counted.",
        bio: "Trims the wicks and counts the stairs. Has counted eight turns of the clock key, once a week, by somebody who rows in from the Horn."
      },
      {
        id: "zainab-hussein", name: "Zainab Hussein", short: "Sister Zainab", role: "Ward sister at the clinic", age: 63,
        island: "mangrove-garden", subject: "biology", stop: null, slice: false, clearsOn: null,
        look: ["Upright in a starched apron with a watch pinned to it", "A card index box under one arm", "Rubber-soled shoes, grey with mud at the edges"],
        voice: "Unhurried. Writes it down while she says it.",
        fogLine: "The nurse's manual, by the page.",
        wants: "Every card filled in, and the fever ward empty.",
        bio: "Has run the clinic ward for thirty years and kept every admission card. She writes a time on everything."
      },
      {
        id: "tobin-garrow", name: "Tobin Garrow", short: "Tobin", role: "Clinic orderly", age: 19,
        island: "mangrove-garden", subject: "biology", stop: null, slice: false, clearsOn: null,
        look: ["Tall and careful, carrying a tray level with both hands", "A white jacket with the sleeves too short", "A pencil through his hair"],
        voice: "Slow and careful, where his sister is quick.",
        fogLine: "The page on fevers.",
        wants: "To do the round without a mistake.",
        bio: "Nell Garrow's brother. Does the medicine round exactly as the page says. The fevers on the ward are not getting better."
      },
      {
        id: "cass-minto", name: "Cass Minto", short: "Cass", role: "Nursery foreman", age: 40,
        island: "mangrove-garden", subject: "biology", stop: null, slice: false, clearsOn: null,
        look: ["Wading boots to the thigh", "A tray of seedlings on one hip", "A straw hat with a sprig stuck in the band"],
        voice: "Proud, and talks to seedlings.",
        fogLine: "A sentence about plants getting their food from the soil.",
        wants: "The seedling shed to stop losing seedlings.",
        bio: "Runs the mangrove nursery and its closed shed. Feeds the seedlings well and cannot say why they die."
      },
      {
        id: "harriet-koh", name: "Harriet Koh", short: "Harriet", role: "Senior Engine operator", age: 51,
        island: "tide-engine", subject: "cs", stop: null, slice: false, clearsOn: null,
        look: ["Neat, with cotton gloves, at a brass handwheel", "A tray of punched cards held like a tea tray", "A dust brush in her top pocket"],
        voice: "Tidy. Believes the brass.",
        fogLine: "The Engine is never wrong.",
        wants: "A clean table off the Engine, on time.",
        bio: "Has printed the islands' tide tables for twenty years. Fits whatever card she is sent. Lately the Engine prints two high waters in one hour and she posts the sheet."
      },
      {
        id: "dev-raman", name: "Dev Raman", short: "Dev", role: "Card-room hand", age: 20,
        island: "tide-engine", subject: "cs", stop: null, slice: false, clearsOn: null,
        look: ["Slouched on a stool with a deck of cards fanned in one hand", "Rubber thumb-stall", "A tiffin tin he has not opened"],
        voice: "Fast and bored.",
        fogLine: "The card-loading procedure, step by step.",
        wants: "A job that is not feeding cards.",
        bio: "Mrs Raman's son. Feeds the deck into the Tide Engine. Quick with his hands, which is how two cards got swapped."
      },
      {
        id: "ines-baptista", name: "Ines Baptista", short: "Ines", role: "Gauge-record clerk", age: 34,
        island: "tide-engine", subject: "cs", stop: null, slice: false, clearsOn: null,
        look: ["Standing at a wall of flat drawers", "A roll of chart paper under one arm", "Ink-stained cuff guards"],
        voice: "Files as she speaks: date first.",
        fogLine: "The filing rule for gauge records.",
        wants: "Every tide's curve in its drawer.",
        bio: "Files the tide gauge's curve after every tide. Ten years of drawers, all in order. She has never laid two curves side by side."
      },
      {
        id: "rosnah-ismail", name: "Rosnah Ismail", short: "Mak Nah", role: "Fishwife", age: 58,
        island: "floating-market", subject: "economics", stop: null, slice: false, clearsOn: null,
        look: ["Broad, behind a slab of mackerel on a pontoon stall", "A cleaver and a wet apron", "A hand scale hung from a hook"],
        voice: "Loud, generous, and keeps grudges by the decade.",
        fogLine: "The fair-price list for fish.",
        wants: "The mackerel sold before it turns.",
        bio: "Has had the first fish stall on the pontoon since before the flood. Was on the causeway that night. Has more mackerel than anyone will buy at the price she calls."
      },
      {
        id: "tommy-ong", name: "Tommy Ong", short: "Tommy", role: "Rice dealer", age: 35,
        island: "floating-market", subject: "economics", stop: null, slice: false, clearsOn: null,
        look: ["Thin, behind empty rice bins", "A rice scoop and a chalk price board", "A queue rope looped over one arm"],
        voice: "Apologises to queues.",
        fogLine: "The fixed price of rice.",
        wants: "Rice left in the bins at nine.",
        bio: "Auntie Geok's nephew. Sells rice at the listed price and is sold out by eight. The queue goes round the pontoon."
      },
      {
        id: "clement-stott", name: "Clement Stott", short: "Mr Stott", role: "Market crier", age: 60,
        island: "floating-market", subject: "economics", stop: null, slice: false, clearsOn: null,
        look: ["Chest out, on a crate, hand bell held high", "A long price list unrolled to his feet", "A tall hat gone soft at the brim"],
        voice: "A fine voice, and he knows.",
        fogLine: "The whole fair-price list, sung.",
        wants: "A quiet, orderly market.",
        bio: "Cries the fair-price list each morning. He chaired the market's vote ten years ago and still thinks it was tidy work."
      },
      {
        id: "hugh-baptista", name: "Hugh Baptista", short: "Hugh", role: "Rope chandler", age: 47,
        island: "chandlers-row", subject: "business", stop: null, slice: false, clearsOn: null,
        look: ["Big, with coils of rope on both shoulders", "A slate of names hung by the door", "An empty cash drawer held upside down"],
        voice: "Everyone's friend, which is the problem.",
        fogLine: "Sales are profit.",
        wants: "To pay his supplier.",
        bio: "Sells more rope than anyone on the Row, nearly all of it on credit. Brother of Ines at the Tide Engine. Cannot pay for the rope he has already sold."
      },
      {
        id: "mrs-yeo", name: "Yeo Siew Kim", short: "Mrs Yeo", role: "Keeps the oil shop", age: 55,
        island: "chandlers-row", subject: "business", stop: null, slice: false, clearsOn: null,
        look: ["Seated behind a counter of oil tins stacked like bricks", "An order book thick as a loaf", "A funnel on a chain"],
        voice: "Never wrong and never in a hurry.",
        fogLine: "Last week's order, item by item.",
        wants: "The shelves the same as last week.",
        bio: "Orders the same stock every week whatever sold. Keeps the standing order for the Horn. Has a drawer of things paid for and never collected."
      },
      {
        id: "dollah-jaffar", name: "Abdullah Jaffar", short: "Pak Dollah", role: "Carter", age: 68,
        island: "chandlers-row", subject: "business", stop: null, slice: false, clearsOn: null,
        look: ["Old and wiry, one parcel in his arms", "A handcart behind him under a tarpaulin, wheels chocked", "A carrier's leather shoulder pad"],
        voice: "Few words, mostly weights.",
        fogLine: "The carriers' rate per parcel.",
        wants: "Every delivery made by hand.",
        bio: "The Row's carter for forty years. He carries one parcel at a time and the cart stays under its cover. Deliveries are days behind."
      },
      {
        id: "magnus-flett", name: "Magnus Flett", short: "Old Magnus", role: "Shipwright", age: 74,
        island: "boatyard", subject: "dt", stop: null, slice: false, clearsOn: null,
        look: ["Stooped, an adze over his shoulder", "A carpenter's pencil the size of a finger", "Sketches chalked on the nearest plank"],
        voice: "Draws while he talks and points at the drawing.",
        fogLine: "The template list, by number.",
        wants: "A rail that will hold a crowd.",
        bio: "Rhona Flett's father and Nell Garrow's grandfather. Built half the boats on the islands. He has started building from templates, which nobody has seen him do before."
      },
      {
        id: "jun-teo", name: "Jun Teo", short: "Jun", role: "Shipwright", age: 26,
        island: "boatyard", subject: "dt", stop: null, slice: false, clearsOn: null,
        look: ["Kneeling on a timber with a tenon saw", "A plywood template under one knee", "Sawdust to the eyebrows"],
        voice: "Quick, and quotes the template number.",
        fogLine: "The cutting list for the causeway rail.",
        wants: "The rail finished by Causeway Day.",
        bio: "Fastest saw in the yard. Cutting the new causeway rail exactly to the template. The template was drawn for a different job."
      },
      {
        id: "prue-sinclair", name: "Prue Sinclair", short: "Prue", role: "Loft draughtswoman", age: 39,
        island: "boatyard", subject: "dt", stop: null, slice: false, clearsOn: null,
        look: ["Long-armed at a tilted drawing board", "A T-square and a roll of drawings in a rack", "Sleeves pinned back with clothes pegs"],
        voice: "Exact. Gives the drawer letter before the answer.",
        fogLine: "The drawing loft's filing rule.",
        wants: "No drawing rolled the wrong way.",
        bio: "Keeps the drawing loft. Every drawing the yard ever made is filed by letter. She can find any of them and has read few."
      },
      {
        id: "leela-menon", name: "Leela Menon", short: "Mrs Menon", role: "Chief surveyor", age: 59,
        island: "chart-room", subject: "maths", stop: null, slice: false, clearsOn: null,
        look: ["Straight-backed at a chart table with dividers", "A brass protractor on a ribbon", "One framed chart on the wall behind her"],
        voice: "Precise, to the degree.",
        fogLine: "Bearings off the old chart.",
        wants: "Her chart to stay right.",
        bio: "Signed the chart of the flats ten years ago. It hangs behind her desk. She has not ordered a new survey since."
      },
      {
        id: "arif-sulaiman", name: "Arif Sulaiman", short: "Arif", role: "Buoy tender", age: 33,
        island: "chart-room", subject: "maths", stop: null, slice: false, clearsOn: null,
        look: ["Cheerful, in a small boat with a buoy on the thwart", "A hand compass on a lanyard", "A list of bearings pinned to his hat"],
        voice: "Cheerful. Repeats the bearing back.",
        fogLine: "Buoy bearings, to the degree.",
        wants: "The channel marked and nobody shouting at him.",
        bio: "Sets the channel buoys from the bearings he is given. Boats that follow them have been sitting on the sand."
      },
      {
        id: "posy-quoy", name: "Posy Quoy", short: "Posy", role: "Chainman", age: 17,
        island: "chart-room", subject: "maths", stop: null, slice: false, clearsOn: null,
        look: ["Knee-deep on the flats with a levelling staff", "A measuring chain looped over one shoulder", "A field book in an oilcloth bag"],
        voice: "Says every figure twice.",
        fogLine: "The levels as printed on the chart.",
        wants: "Her levels to agree with the chart.",
        bio: "Ada Quoy's niece. Measures things twice for fun. Her levels across the flats do not match the chart and she assumes the mistake is hers."
      },
      {
        id: "enid-rozario", name: "Enid Rozario", short: "Enid", role: "Prompter", age: 67,
        island: "barge-playhouse", subject: "literature", stop: null, slice: false, clearsOn: null,
        look: ["Small, on a stool in the wings behind a lamp", "A prompt book with ribbons at a dozen places", "Spectacles on the end of her nose"],
        voice: "Whispers, by trade.",
        fogLine: "The next line of the play, word perfect.",
        wants: "A clean performance.",
        bio: "Bern Rozario's mother. Has prompted every performance on the barge for forty years, the flood play included. She was on the causeway that night."
      },
      {
        id: "barnaby-chua", name: "Barnaby Chua", short: "Barnaby", role: "Actor-manager", age: 50,
        island: "barge-playhouse", subject: "literature", stop: null, slice: false, clearsOn: null,
        look: ["Large, in a dressing gown over stage boots", "A script stuffed with paper slips", "One arm always mid-gesture"],
        voice: "Projects. Explains what the scene represents.",
        fogLine: "The notes on what each scene represents.",
        wants: "A full house on Causeway Day.",
        bio: "Runs the company on the barge. Knows every line and every note. Rehearsals are word perfect and nobody watching believes a moment of them."
      },
      {
        id: "dot-halkett", name: "Dot Halkett", short: "Dot", role: "Actor", age: 24,
        island: "barge-playhouse", subject: "literature", stop: null, slice: false, clearsOn: null,
        look: ["Slight, in a keeper's coat cut too big for comedy", "A property book with blank pages", "A fool's paper collar in one hand, not on"],
        voice: "Plain off stage. Hates being asked to do the voice.",
        fogLine: "Her part in the flood play.",
        wants: "A different part.",
        bio: "Plays the Keeper in the flood play, as written. She gets the laugh every year."
      },
      {
        id: "mr-aw", name: "Aw Kim Seng", short: "Mr Aw", role: "Chief clerk", age: 62,
        island: "signal-office", subject: "english", stop: null, slice: false, clearsOn: null,
        look: ["Narrow, behind a high desk with a brass rail", "A date stamp and an ink pad", "A stack of identical forms squared to the desk edge"],
        voice: "Economical. One line where one will do.",
        fogLine: "The form letter.",
        wants: "Every file closed in one line.",
        bio: "Chief clerk of the Signal Office. Proud of short drafting. He wrote up the flood inquiry's finding."
      },
      {
        id: "greta-minto", name: "Greta Minto", short: "Greta", role: "Telegraphist", age: 28,
        island: "signal-office", subject: "english", stop: null, slice: false, clearsOn: null,
        look: ["Hunched at a signal key with a headset", "A spike of message slips", "A mug balanced on the instrument"],
        voice: "Types faster than she reads.",
        fogLine: "The standard opening and closing of every message.",
        wants: "The spike empty by evening.",
        bio: "Cass Minto's sister. Sends every message out in the same form. The clinic got a warning from her that read like an invitation."
      },
      {
        id: "leman-hashim", name: "Sulaiman Hashim", short: "Leman", role: "Mail boatman", age: 44,
        island: "signal-office", subject: "english", stop: null, slice: false, clearsOn: null,
        look: ["Standing in a narrow mail boat with a canvas bag across his chest", "A brass badge on a cap", "One letter held between two fingers"],
        voice: "Knows everybody's post by weight and says so.",
        fogLine: "The delivery round, stop by stop.",
        wants: "A reply to carry, for once.",
        bio: "Carries the islands' post. Can tell you who writes to whom and how often. Some people only ever get letters and never send one."
      }
    ]
  };
})();
