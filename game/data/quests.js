/* Low Water: quests  (window.LW.data.quests)
 * ------------------------------------------------------------------------------------------------
 * Owner: quests worker. Design notes, pacing and later-island seeds: bible/07-quests.md.
 * Text and numbers only. Nothing here runs. The tracker that reads it (LW.quests, a code file) is
 * specified in the bible section under "Counters the engine must keep".
 *
 * A quest is a reason to revise in one particular way. Nothing can be failed, nothing expires, and
 * every step is checked from the save or from a fight result.
 *
 * SHAPE
 *   LW.data.quests = {
 *     rules:          the numbers (how many in hand, board jobs a day, board pay, the date the board
 *                     rotation counts from)
 *     stepTypes:      { type: { means, params, reads, counted } }   one entry per step type, below
 *     conditionTypes: { key: meaning }                              what may appear in `requires`
 *     main:  [quest]  the Saltworks chapter, in order. Always in hand, never counts against the limit.
 *     side:  [quest]  picked up from people at stops and from the notice board.
 *     board: [job]    repeatable jobs on the notice board, two dealt per day by date.
 *   }
 *
 *   quest = {
 *     id        lowercase-hyphen, never changes. Main "sw-main-*", side "sw-side-*", board "sw-board-*".
 *     name      sounds like a job
 *     giver     character id (data/characters.js). The `ask` lines are theirs.
 *     at        where the giver stands to give it: a stop id ("saltworks-2-4"), a Chorus id
 *               ("saltworks-chorus-2") or a hub place id ("jetty-board") from data/world.js
 *     slice     true: in the first playable version
 *     tier      "all" | "extended". "extended" quests are shown only when LW.state.profile().supplement
 *               is true. A Core player can finish every quest marked "all".
 *     chain     optional: { id, part, of }   quests that follow one another between people with history
 *     requires  [condition]   every one must hold before the quest is offered (see conditionTypes)
 *     ask       [2 to 4 lines]   the giver, in voice. {boat} is the boat name. A line in round brackets
 *                                is a stage direction: print it without a speaker label.
 *     steps     [step]        done in order; only the first unfinished step counts (see stepTypes)
 *     doneBy    optional character id who speaks `done`. Left out, it is the giver.
 *     done      [2 to 4 lines]   shown at once on a card when the last step is met. No walking back.
 *     rewards   { crumbs, items: [cosmetic ids], flags: [flag keys set to today's date] }
 *               crumbs are paid once with LW.state.addCrumbs(n) (a one-off, outside the daily cap).
 *               items are given with LW.state.own(id). Crew are never a reward.
 *     change    one small permanent change to the world, in words. It is shown as an extra line on
 *               the place's card and may be drawn; it is switched on by the first flag in rewards.flags.
 *   }
 *
 *   step = { type, text, ...params }
 *     text      the line in the "Jobs in hand" list, written as an instruction
 *     Shared params:  stop "2.4" is the save's stop key (the syllabus sub-topic), not the world id.
 *                     chorus is a world.js Chorus id. point is a syllabus point "2.4.4".
 *     orElse    optional second step object (retry and stray only). The step is met when either it or
 *               its orElse is met. orText is the line to show while the player has nothing to retry
 *               or no strays waiting.
 *
 *   job (board) = { id, name, giver, at: "jetty-board", slice, tier, requires, needs, ask [1 or 2 lines],
 *                   steps, done [1 line], rewards: { crumbs, capped: true } }
 *     needs     optional { strays: n } or { wrong: n }: the job is only dealt on a day when the player
 *               has at least n strays due, or n questions with a wrong answer on record.
 *     A job's steps count from the moment it is dealt and are wiped at local midnight, done or not.
 *     Board steps may use point: "weakest", stop: "weakest" and stop: "stalest" (resolved when the job
 *     is dealt and stored with the deal; meanings in rules.boardTargets).
 *     Pay is LW.state.addCrumbs(n, { capped: true }): inside the daily cap.
 */
(function () {
  "use strict";
  window.LW = window.LW || {}; LW.data = LW.data || {};

  var rules = {
    sideInHand: 3,            // side quests in hand at once. The main line and board jobs do not count.
    boardPerDay: 2,           // board jobs dealt per local date
    boardCrumbs: 4,           // per board job, inside the daily cap
    boardEpoch: "2026-01-01", // d = whole days from this local date to today
    boardDeal: "E = the jobs whose requires and needs hold when the board is first opened today, in list order, m = E.length. " +
      "First job E[d mod m]. Second job E[(d mod m + 1 + (floor(d / m) mod (m - 1))) mod m] when m is 2 or more. " +
      "The deal is stored for the day and does not change if a condition changes later.",
    boardTargets: {
      "weakest point": "the in-tier point with questions, at a cleared stop, with the lowest mastery level; ties go to the earlier point in syllabus order",
      "weakest stop": "the cleared stop whose in-tier points have the lowest mean mastery level; ties go to the earlier stop",
      "stalest stop": "the cleared stop whose last finished fight is longest ago (flag quest.last.<stop>; the cleared date if never fought since)"
    },
    flagPrefix: "quest.",     // every key the tracker writes starts with this, or with "world." for changes
    never: "No quest fails. No quest expires. Dropping a side quest keeps its progress. Missing a day costs nothing."
  };

  var stepTypes = {
    "clear": {
      means: "The stop has been cleared (its fight won once), or the Chorus has been beaten once.",
      params: "stop: \"2.4\"  or  chorus: \"saltworks-chorus-1\"",
      reads: "LW.state.isCleared(stop). For a Chorus: LW.state.chorusBeaten(district id of that Chorus).",
      counted: false
    },
    "master": {
      means: "Every point at the stop that is in the player's tier and has a question is dry (level 3 or more).",
      params: "stop",
      reads: "LW.state.isMastered(stop).",
      counted: false
    },
    "pages": {
      means: "The player holds the Almanac page of every point at the stop that is in their tier.",
      params: "stop",
      reads: "LW.state.stopPoints(stop): every entry with inScope true has page set.",
      counted: false
    },
    "notes": {
      means: "The stop's notes (In one minute and Common mistakes) have been opened. With fresh: true they must be opened on or after the day this step became the current one.",
      params: "stop, fresh (optional bool)",
      reads: "LW.state.stop(stop).notes (a date or null), compared with the quest record's stepSince when fresh.",
      counted: false
    },
    "set-straight": {
      means: "The named Rote sentence has been set straight at least once: that setstraight question answered right, in any fight, at any time.",
      params: "question (a setstraight question id that is one of its stop's slips for the quest's tier, so a Rote there carries it)",
      reads: "LW.state.history(question).r is 1 or more.",
      counted: false
    },
    "right": {
      means: "n fully right answers while this step is current. Partly right does not count. One question counts at most once per local date. With days: d, the counted answers must fall on at least d different local dates.",
      params: "n; one of point, stop, district, or none of them (anywhere on the island); move (optional: \"ask\" | \"work\" | \"explain\" | \"setstraight\"); days (optional)",
      reads: "Counted by the tracker after each LW.state.recordAnswer with outcome \"right\": question.points includes point, or question.stop matches, or the stop is in the district. move is the move the fight asked it under (LW.battle.moveFor(question.kind)).",
      counted: true
    },
    "retry": {
      means: "n questions answered fully right that the player had answered wrong at least once before. Each question counts once per step.",
      params: "n; stop (optional: only questions from that stop); orElse (a step used by players with nothing wrong on record)",
      reads: "Counted by the tracker after recordAnswer with outcome \"right\" when LW.state.history(question.id).w is 1 or more.",
      counted: true
    },
    "stray": {
      means: "n strays answered fully right on or after the day they were due, in a stray round or in a stop fight.",
      params: "n; stop (optional); orElse",
      reads: "Counted by the tracker when recordAnswer was given outcome \"right\" and returned settled: true, or due.step of 1 or more.",
      counted: true
    },
    "win": {
      means: "One fight won at the stop while this step is current, meeting every limit given. move with n: at least n fully right answers in that fight were given under that move. maxLost: no more than that much Footing was lost in the fight.",
      params: "stop; move and n (optional); maxLost (optional)",
      reads: "LW.battle.result(b): kind \"stop\", stop, won, footingLost, and questions[] entries with move and outcome \"right\".",
      counted: true
    },
    "talk": {
      means: "The player has used Talk or Hand over with that person at that place while this step is current. carry names the thing handed over; it is words only and is never an inventory item.",
      params: "who (character id), at (stop, Chorus or hub place id), carry (optional string)",
      reads: "Set by the UI when the conversation opens: LW.quests.onTalk(who, at).",
      counted: true
    }
  };

  var conditionTypes = {
    cleared: "{ cleared: \"2.4\" }  LW.state.isCleared(stop) is true.",
    chorus: "{ chorus: \"saltworks-chorus-1\" }  that Chorus has been beaten.",
    quest: "{ quest: \"sw-side-bell\" }  that quest is done.",
    tier: "Not a condition object: the quest's own tier field. \"extended\" needs LW.state.profile().supplement."
  };

  /* ------------------------------------------------------------------ the main line ---------- */
  var main = [
    {
      id: "sw-main-deck", name: "Dry the deck", giver: "tam-marrow", at: "jetty-ferry", slice: true, tier: "all",
      requires: [],
      ask: [
        "There's a paper bird on your kettle, {boat}. It's saying something about boiling.",
        "The deck was wet at ten to four. It's twenty past and nobody has lit anything under it.",
        "Go on. Ask it."
      ],
      steps: [
        { type: "set-straight", question: "chem-1.1-g15", text: "Set the bird on the kettle straight." }
      ],
      done: [
        "(Tam writes a number in the notebook.)",
        "Flat sheets go in the ticket locker, between the boards.",
        "Saltworks in six minutes. Roughly."
      ],
      rewards: { crumbs: 5, items: [], flags: ["world.sw.first-page"] },
      change: "The ticket locker holds its first page, and the kettle lid has a clean square in the soot where the bird sat."
    },
    {
      id: "sw-main-pans", name: "Open the pans", giver: "tam-marrow", at: "jetty-tam", slice: true, tier: "all",
      requires: [],
      ask: [
        "Nell Garrow didn't look up when you called. She always looks up.",
        "They're laying boards over the sun pans. Six pans. The fuel stack by the boiling house is about a week, at that rate.",
        "That path is mud to the knee and I have a stick. What time will you be back? Roughly."
      ],
      steps: [
        { type: "clear", stop: "1.1", text: "Clear the Sun Pans." }
      ],
      done: [
        "(From the boat Tam can see the boards coming off pan one.)",
        "Nineteen minutes. There's a crust in the corner already.",
        "What dried it? Go on. I'm writing it down."
      ],
      rewards: { crumbs: 0, items: [], flags: ["world.sw.thwart-tally"] },
      change: "Tam starts a row of chalk strokes on the thwart beside the stove, one for each stop cleared. It grows for the rest of the game."
    },
    {
      id: "sw-main-flag", name: "Raise the tide flag", giver: "nell-garrow", at: "saltworks-1-1", slice: true, tier: "all",
      requires: [{ quest: "sw-main-pans" }],
      ask: [
        "Right, look at the pole on the Dye Shed. Is that a flag, or did somebody wipe a brush on it?",
        "It's meant to say there's water at the jetty and I can't read it from here, so the boats can't, though.",
        "Go and get a clean one out of Mr Pell. Read the notes first, he'll keep you an hour. Bet you a fare."
      ],
      steps: [
        { type: "notes", stop: "1.2", text: "Read the notes for the Dye Shed." },
        { type: "clear", stop: "1.2", text: "Clear the Dye Shed." }
      ],
      done: [
        "Right, that's orange. That's actually orange. I can read it from pan six.",
        "I said an hour and it wasn't, so that's a fare. That's four I owe you.",
        "Have a salt twist."
      ],
      rewards: { crumbs: 0, items: [], flags: ["world.sw.fares-four"] },
      change: "Nell keeps her fares owed in chalk on the pan one post. It reads four."
    },
    {
      id: "sw-main-fires", name: "Bank the fires", giver: "mr-pell", at: "saltworks-1-2", slice: true, tier: "all",
      requires: [{ quest: "sw-main-flag" }],
      ask: [
        "Young ferry, that flag is the orange of a ripe papaya, and by evening it will be the grey of a kitchen ceiling.",
        "The Boiling House has thrown black smoke since noon, and every yard of cloth on my rails is downwind of it.",
        "Somebody should go and see what they are burning it all for. I would go myself, but the second vat is at a delicate stage."
      ],
      steps: [
        { type: "clear", chorus: "saltworks-chorus-1", text: "Beat the Chorus on the Boiling House chimney." }
      ],
      done: [
        "One thin line of smoke, the grey of a pigeon's wing. I can hang cloth under that.",
        "Nine yards of sailcloth I would have lost by Friday, young ferry. I shall not forget it, though I may be late remembering."
      ],
      rewards: { crumbs: 0, items: [], flags: ["world.sw.stern-strip"] },
      change: "A strip of the new lamp orange cloth is tied to the ferry's stern rail as a wind tell. Mr Pell put it there and has not mentioned it."
    },
    {
      id: "sw-main-beds", name: "Run the beds clear", giver: "nell-garrow", at: "saltworks-chorus-1", slice: true, tier: "all",
      requires: [{ chorus: "saltworks-chorus-1" }],
      ask: [
        "Right, the creek's dry, so that's the Works over there, and the Works has sent us grey salt for three weeks. Grey. With grit in.",
        "I'm not finishing grit in my pans. It comes down the leat past the Filter Beds, so that's where to look first, though.",
        "I'm coming over behind you. I'm not scared of Quoy. Bet you a fare I'm not."
      ],
      steps: [
        { type: "clear", stop: "2.1", text: "Cross the duckboards and clear the Filter Beds." }
      ],
      done: [
        "Look at that. You can see the bottom of the leat.",
        "Kit wouldn't touch the sacks, so I ate some. It's salt. What did he think it'd taste of?",
        "I walked past the sluice house door and I didn't go in, so that's five I owe you."
      ],
      rewards: { crumbs: 0, items: [], flags: ["world.sw.fares-five"] },
      change: "The chalk on the pan one post reads five. Nell has drawn a small duckboard beside the fifth stroke."
    },
    {
      id: "sw-main-crate", name: "Empty the crate", giver: "kit-seah", at: "saltworks-2-1", slice: true, tier: "all",
      requires: [{ quest: "sw-main-beds" }],
      ask: [
        "Mr Binnie sent me to the Shelves for potassium. It isn't where it lives. Argon's there. I checked.",
        "There's a crate at the door that says DON'T KNOW, and it's full. It says so on the crate.",
        "I'm not allowed to move jars. You're not staff, so nobody has told you that you can't."
      ],
      steps: [
        { type: "clear", stop: "2.2", text: "Clear the Keeper's Shelves." }
      ],
      done: [
        "It's back under sodium. Four shells, one electron in the outer one. I checked the card.",
        "The crate's empty. Mr Binnie turned it over and the cat got on it.",
        "How did you know which hole the bare jars went in? No, I can see. The gaps."
      ],
      rewards: { crumbs: 0, items: [], flags: ["world.sw.kit-ticks"] },
      change: "Kit pencils a small tick on the corner of each pigeonhole card he has checked. The potassium card has two."
    },
    {
      id: "sw-main-seal", name: "Break the seal", giver: "joss-binnie", at: "saltworks-2-2", slice: true, tier: "all",
      requires: [{ quest: "sw-main-crate" }],
      ask: [
        "Salt store, next door. Sacks, sixty. Sealed, sixty. Sealed by me, this morning.",
        "Reason for seal, as entered: adulterated. To be fair, standing in here I can't follow my own entry. Correction: I can read it. I can't follow it.",
        "Go next door and ask me. I'm told I'm very sure of myself in that room."
      ],
      steps: [
        { type: "clear", stop: "2.3", text: "Clear the Weigh House." }
      ],
      done: [
        "Seal, one, broken. Broken by me. Chlorine-37 is chlorine. That's in the day book now, with my name under it.",
        "Twice in one week, in rooms that share a wall.",
        "Sacks, sixty, released to the jetty. I'd as soon the kopi stall didn't hear the details."
      ],
      rewards: { crumbs: 0, items: [], flags: ["world.sw.day-book"] },
      change: "The torn seal is pinned into Joss's day book, and the book lies open at that page on the Weigh House desk."
    },
    {
      id: "sw-main-floor", name: "Fire the floor", giver: "mrs-raman", at: "saltworks-2-3", slice: true, tier: "all",
      requires: [{ quest: "sw-main-seal" }],
      ask: [
        "Sixty sacks released. I've put a hand in four. That makes four sacks of something you could build a wall with.",
        "It's leaving the Drying Floor damp and setting in the sack. The gangs are paid per sack shipped, and I'm not shipping bricks to a clinic.",
        "Bern's flue has been cold three weeks. Go and see about it. Eat this first."
      ],
      steps: [
        { type: "clear", stop: "2.4", text: "Clear the Drying Floor." }
      ],
      done: [
        "Dry. It pours. That makes sixty I can ship and six dryers I can pay.",
        "Bern says it melts at eight hundred and one degrees and his floor has never got near that. He's telling everyone. He's started on the monsoon.",
        "Take a tier of this down to the boat. The thin one with the stick doesn't eat."
      ],
      rewards: { crumbs: 0, items: [], flags: ["world.sw.pay-pegs"] },
      change: "The six pay pegs on Mrs Raman's tally board, bare for three weeks, each have a peg in."
    },
    {
      id: "sw-main-still", name: "Relight the still", giver: "salmah-daud", at: "jetty-crew-pen", slice: true, tier: "all",
      requires: [{ quest: "sw-main-floor" }],
      ask: [
        "Clinic's owed forty bottles. Three weeks back.",
        "Uncle Mat's shut the Still House. Rope across the yard. He's stopped scratching his initials in the wax.",
        "(To something under the pot stack:) The ferry will go up and look at it for us. The ferry is good about that sort of thing."
      ],
      steps: [
        { type: "clear", stop: "2.5", text: "Clear the Still House." }
      ],
      done: [
        "Forty bottles down. Initials on every stopper. That's him back.",
        "He packed the crack with clay. Says it'll hold. By rights.",
        "(To the pot stack:) You see. I told you the ferry would."
      ],
      rewards: { crumbs: 0, items: [], flags: ["world.sw.forty-bottles"] },
      change: "Forty bottles stand in four rows on the jetty by the weigh-shed, each stopper scratched A.K. They stay until the clinic order is loaded."
    },
    {
      id: "sw-main-winch", name: "Turn the winch", giver: "bern-rozario", at: "saltworks-2-4", slice: true, tier: "all",
      requires: [{ quest: "sw-main-still" }],
      ask: [
        "That bell on the cistern. Hooked back up, battery's good, brine over the rods every tide, and it sits there quiet as cold rice.",
        "The yard floods to my ankles twice a day and I'm drying salt beside it. The rods are Shand's department.",
        "Go down to the winch and ask him what he's done with them. Ask loudly. He mumbles."
      ],
      steps: [
        { type: "clear", stop: "2.6", text: "Clear the Sluice Winch." }
      ],
      done: [
        "Hear that? That's the bell. On the tide, where it should be.",
        "Wooden rods. He'd put in wooden rods. Well.",
        "Yard's dry. I'm putting the kettle on, and I'm not telling the one about the monsoon. I'm only thinking about it."
      ],
      rewards: { crumbs: 0, items: [], flags: ["world.sw.dry-yard"] },
      change: "The yard beside the Drying Floor is drawn dry. The plank Bern laid across the standing water is back on the stack."
    },
    {
      id: "sw-main-wheel", name: "Relieve the wheel", giver: "colm-shand", at: "saltworks-2-6", slice: true, tier: "all",
      requires: [{ quest: "sw-main-winch" }],
      ask: [
        "Gate. It moves now. Drum, chain, crrk, crrk, so.",
        "Nobody's told her. The foreman. Three weeks on the wheel, same boards, same order, and it wasn't, in theory, joined to anything.",
        "I can't go in. I don't touch the gate gear without asking, and she's not... you can't ask her. You go."
      ],
      steps: [
        { type: "clear", chorus: "saltworks-chorus-2", text: "Beat the Chorus on the Sluice House roof." }
      ],
      done: [
        "She said 'Shand, the gear's sound.' To me. So.",
        "She's off the wheel. Sitting. Mr Pell came up with tea, he's the one who can tell her to.",
        "Nobody's shut the gate. I asked should I, and she said 'Don't know yet.' Which, in theory, is new."
      ],
      rewards: { crumbs: 0, items: [], flags: ["world.sw.slate-hung"] },
      change: "A slate and a stick of chalk hang on a nail by the gate wheel in the Sluice House."
    },
    {
      id: "sw-main-cargo", name: "Load the clinic order", giver: "ada-quoy", at: "saltworks-chorus-2", slice: true, tier: "all",
      requires: [{ quest: "sw-main-wheel" }],
      ask: [
        "{boat}. Sixty sacks and forty bottles for the clinic. Stacked on the jetty now.",
        "Take them today. We are three weeks late and we'll not make it four.",
        "If Binnie wants them back on the scale, you've sailed. Right."
      ],
      steps: [
        { type: "talk", who: "tam-marrow", at: "jetty-tam", text: "Go down to the ferry and tell Tam the cargo is ready." }
      ],
      doneBy: "tam-marrow",
      done: [
        "(The horn sounds once, long. Tam looks at his watch before he looks up.)",
        "Sixty and forty. I counted them down the jetty.",
        "Clinic first."
      ],
      rewards: { crumbs: 10, items: [], flags: ["world.sw.cargo-loaded"] },
      change: "The sacks and bottles are off the jetty and stacked amidships on the ferry under a tarpaulin. They ride there on every screen that shows the boat."
    }
  ];

  /* ------------------------------------------------------------------ side quests ------------ */
  var side = [
    {
      id: "sw-side-pan-one", name: "Rake pan one", giver: "nell-garrow", at: "saltworks-1-1", slice: true, tier: "all",
      requires: [{ cleared: "1.1" }],
      ask: [
        "Right, the pan-master's back in a month, and he'll stand at pan one and say 'Why does this one crust first, Garrow?'",
        "'It just does' won't get me pans seven to twenty, though. I know why. I can't say why. That's not the same, is it? It's not.",
        "So you say it and I'll listen. In your own words, twice. No pointing at one of four."
      ],
      steps: [
        { type: "win", stop: "1.1", move: "explain", n: 2, text: "Win at the Sun Pans with two right answers given by Explain." }
      ],
      done: [
        "Right, say the last bit again. No, I've got it. Off the surface, and it doesn't need to boil. I've got it.",
        "That rake has a split head, so the pan-master won't miss it. It's yours.",
        "That's instead of a fare. It doesn't come off what I owe, though."
      ],
      rewards: { crumbs: 10, items: ["pan-rake"], flags: ["world.sw.pan-seven-chalk"] },
      change: "A new rake leans at pan one. Chalked on the post under the fares, in Nell's hand: PAN 7? ASK ME WHY."
    },
    {
      id: "sw-side-seconds", name: "Carry the seconds", giver: "mr-pell", at: "saltworks-1-2", slice: true, tier: "all",
      requires: [{ cleared: "1.2" }],
      ask: [
        "Young ferry, I have eleven yards of seconds off the blotched vat, the green of a pond nobody skims, and Mrs Ong will take them if they reach her before she thinks better of it.",
        "The good vat, meanwhile, wa... needs a night. There is a reason warm dye takes quicker than cold, and I had it clearly yesterday.",
        "Show me you have it today, and again on another day, so I know it has stayed in the cloth. Then the bolt is yours to carry down."
      ],
      steps: [
        { type: "right", point: "1.2.1", n: 4, days: 2, text: "Four right answers on diffusion (point 1.2.1), on at least two different days." },
        { type: "talk", who: "auntie-geok", at: "jetty-hatch", carry: "the bolt of seconds", text: "Carry the bolt of seconds to Auntie Geok at the Hatch." }
      ],
      doneBy: "auntie-geok",
      done: [
        "Eleven yards, blotched. Three a yard I give him, not four. He knows.",
        "This end piece, cannot sell. Too short for a sail, too long for a rag. You take.",
        "Fold at the waist and tuck. Not like that. Can. Suits you."
      ],
      rewards: { crumbs: 10, items: ["dyers-wrap"], flags: ["world.sw.seconds-sold"] },
      change: "A bolt of pond green blotched cloth sits on the end of the Hatch's rail, and the Dye Shed washing line hangs one even colour."
    },
    {
      id: "sw-side-stink-corner", name: "Shift Pell's bench", giver: "mr-pell", at: "saltworks-1-2", slice: true, tier: "extended",
      requires: [{ cleared: "1.2" }],
      ask: [
        "My bench is at what I was told is the clean end of the lean-to, young ferry, and I have coughed since noon.",
        "There is a haze in there the white of rice water. It hangs over my chair and not over the ammonia tub, which is the opposite of what I was given to understand.",
        "Work out where it ought to sit and I will move the bench myself. I would like the reason this time, and not only the answer."
      ],
      steps: [
        { type: "set-straight", question: "chem-1.2-g16", text: "Set straight the sentence about the white ring in Stink Corner." },
        { type: "right", point: "1.2.2", n: 3, text: "Three right answers on relative molecular mass and the rate of diffusion (point 1.2.2)." }
      ],
      done: [
        "So the ammonia gets further in the same time, being the lighter, and the two meet up by the acid. By my chair.",
        "I have moved the bench to the ammonia end. It smells like a stable and I can breathe.",
        "Thirty years. I had the right tubs and the wrong end."
      ],
      rewards: { crumbs: 15, items: [], flags: ["world.sw.bench-moved"] },
      change: "In Stink Corner the bench is drawn at the ammonia end, with a chalk line on the floor near the acid tub where the haze sits."
    },
    {
      id: "sw-side-hitch", name: "Square the jetty", giver: "wat-tulloch", at: "jetty-kopi", slice: true, tier: "all",
      chain: { id: "the-tin", part: 1, of: 2 },
      requires: [{ chorus: "saltworks-chorus-1" }],
      ask: [
        "Hand. That hitch I tied this afternoon, round nothing. I've been to look at it. A nine for the knot and nought for the bollard.",
        "I like a job done tidy from one end to the other, no thrashing about. Go and do the Sun Pans again and come off the mud with most of your footing.",
        "Then I've a small thing wants carrying to the Hatch. It's not far. I can't take it myself."
      ],
      steps: [
        { type: "win", stop: "1.1", maxLost: 3, text: "Win at the Sun Pans losing no more than 3 Footing." },
        { type: "talk", who: "auntie-geok", at: "jetty-hatch", carry: "a twist of paper with coins in it", text: "Take Wat's twist of paper to Auntie Geok at the Hatch." }
      ],
      doneBy: "auntie-geok",
      done: [
        "From Wat. I know where this goes. You don't ask, I don't say.",
        "He sends a little when he has it. The other one never comes to collect.",
        "Go. Tell him it is written in the book."
      ],
      rewards: { crumbs: 10, items: [], flags: ["world.sw.spare-line"] },
      change: "The spare mooring line on the jetty is coiled flat and stays that way. Wat looks at it each time the ferry comes in."
    },
    {
      id: "sw-side-bottle", name: "Send a bottle down", giver: "mat-kadir", at: "saltworks-2-5", slice: true, tier: "all",
      chain: { id: "the-tin", part: 2, of: 2 },
      requires: [{ cleared: "2.5" }, { quest: "sw-side-hitch" }],
      ask: [
        "Batch forty-one. By rights the first good one since the seal went, and I would like to be certain before a bottle leaves this yard with my initials on it.",
        "There is a kettle at the kopi stall on the jetty. It has been filled from the pan-house butt for ten years. I notice these things.",
        "When every line of my page is dry in your book, there will be a bottle. My niece will take it the last part. I do not go down to the jetty."
      ],
      steps: [
        { type: "master", stop: "2.5", text: "Master the Still House: every point in your tier dry." },
        { type: "talk", who: "salmah-daud", at: "jetty-crew-pen", carry: "a stoppered bottle with A.K. in the wax", text: "Take Mat's bottle to Salmah at the pot stack." }
      ],
      doneBy: "salmah-daud",
      done: [
        "From Uncle. For the kettle there, he said. Didn't say whose kettle.",
        "(She walks it to the kopi stall, sets it down by the stool Wat uses, and comes back to her net.)",
        "Wat read the stopper. Didn't open it. Put it up on the shelf.",
        "(To the net:) That is the most those two have said to each other in ten years."
      ],
      rewards: { crumbs: 25, items: [], flags: ["world.sw.bottle-on-shelf"] },
      change: "A stoppered bottle with A.K. scratched in the wax stands on the shelf of the kopi stall. It is never opened."
    },
    {
      id: "sw-side-ask-again", name: "Ask again tomorrow", giver: "tam-marrow", at: "jetty-rail", slice: true, tier: "all",
      requires: [{ cleared: "1.1" }],
      ask: [
        "There's a bird back on the rail, {boat}. One you missed. It'll be there tomorrow as well.",
        "A thing you got right once at twenty past four isn't yours yet. What about Thursday?",
        "Three of them, on the day they're due or after. Not before."
      ],
      steps: [
        { type: "stray", n: 3, text: "Answer three strays right, on or after the day each is due.",
          orElse: { type: "right", n: 6, days: 2, text: "Six right answers anywhere, on at least two different days." },
          orText: "No strays waiting: six right answers anywhere, on at least two different days." }
      ],
      done: [
        "(Tam turns back three pages in the notebook and ticks something.)",
        "Same question, different day, same answer. That's the only kind I put down in ink.",
        "There'll be more on the rail. Ten past, tomorrow?"
      ],
      rewards: { crumbs: 15, items: [], flags: ["world.sw.rail-tally"] },
      change: "The post at the jetty rail gets a second chalk column in Tam's hand, strays sent home for good, beside the count of strays about."
    },
    {
      id: "sw-side-parcel", name: "Parcel for the passenger", giver: "auntie-geok", at: "jetty-hatch", slice: true, tier: "all",
      requires: [{ chorus: "saltworks-chorus-1" }],
      ask: [
        "One parcel, small, for your passenger. He forgets he needs it. Every quarter.",
        "I don't give parcels to people who walk past what they dropped. I remember everything you got wrong, {boat} ah. Better than you do.",
        "Go back for four of them. Get them right. Then can."
      ],
      steps: [
        { type: "retry", n: 4, text: "Get right four questions you have had wrong before, at any stop.",
          orElse: { type: "win", stop: "1.2", move: "explain", n: 2, text: "Win at the Dye Shed with two right answers given by Explain." },
          orText: "Nothing wrong on record: win at the Dye Shed with two right answers given by Explain." },
        { type: "talk", who: "tam-marrow", at: "jetty-tam", carry: "a small parcel", text: "Give the parcel to Tam on the ferry." }
      ],
      doneBy: "tam-marrow",
      done: [
        "(Tam unwraps it. A rubber ferrule for a walking stick.)",
        "She keeps these in for me. I've never asked her to.",
        "(He fits it and tries the stick on the deck twice.)",
        "Quieter. What time is the creek dry?"
      ],
      rewards: { crumbs: 15, items: [], flags: ["world.sw.new-ferrule"] },
      change: "Tam's stick has a new black ferrule and no longer knocks on the deck. The worn one sits on the stove shelf beside the kettle."
    },
    {
      id: "sw-side-three-ways", name: "Check it three ways", giver: "kit-seah", at: "saltworks-2-1", slice: true, tier: "all",
      requires: [{ cleared: "2.1" }],
      ask: [
        "Nell ate the salt and nothing happened. That's one time. One time isn't checking.",
        "How do you know it's always like that, a compound being nothing like what's in it? I want it three different ways. Not one way three times.",
        "Then I'm going to ask Mr Binnie something. I've got it written down."
      ],
      steps: [
        { type: "master", stop: "2.1", text: "Master the Filter Beds: its point dry, which takes three different questions or three days." }
      ],
      done: [
        "Three ways. I checked your checking.",
        "I asked Mr Binnie could I weigh one sack. He took his cap off. Then he put it back on and said one.",
        "I weighed it twice. Same both times. I wrote both down."
      ],
      rewards: { crumbs: 10, items: [], flags: ["world.sw.kit-weighed"] },
      change: "One sack in the Weigh House carries a second tag, in pencil: WEIGHED BY K. SEAH, with the date."
    },
    {
      id: "sw-side-labels", name: "Label the crate", giver: "joss-binnie", at: "saltworks-2-2", slice: true, tier: "all",
      requires: [{ cleared: "2.2" }],
      ask: [
        "Jars, unlabelled, ex crate: placed by gap, all of them. Cards for same: none.",
        "A jar in the right hole with no card is, strictly speaking, still a jar I can't sign for. I'd want the page for each before I write on anything.",
        "Bring me the whole of this room's pages. Six. I'll do the handwriting."
      ],
      steps: [
        { type: "pages", stop: "2.2", text: "Collect every Almanac page for the Keeper's Shelves (points 2.2.1 to 2.2.6)." }
      ],
      done: [
        "Pages, six. Cards written, all. Signed, J. Binnie.",
        "To be fair to the crate, it was honest. It said what it knew.",
        "I'm keeping it. Empty. Correction: I'm keeping it for me."
      ],
      rewards: { crumbs: 15, items: [], flags: ["world.sw.cards-written"] },
      change: "Every pigeonhole on the Keeper's Shelves has a card in Joss's block capitals. None is blank."
    },
    {
      id: "sw-side-witness", name: "Witness the certificate", giver: "joss-binnie", at: "saltworks-2-3", slice: true, tier: "all",
      requires: [{ cleared: "2.3" }],
      ask: [
        "Certificate for sixty sacks: drafted. Signed: not yet.",
        "I took a sentence off a page this week and it was wrong, twice. This time I'd want figures worked by hand, where I can see the working.",
        "Work two out in there. Then carry the certificate to Mrs Raman for a witness. She's ten metres away. I know she is. I'd still rather it was carried."
      ],
      steps: [
        { type: "win", stop: "2.3", move: "work", n: 2, text: "Win at the Weigh House with two right answers given by Work it out." },
        { type: "talk", who: "mrs-raman", at: "saltworks-2-3", carry: "the signed certificate", text: "Carry the certificate to Mrs Raman at the weighbridge window." }
      ],
      doneBy: "mrs-raman",
      done: [
        "Ten metres. He watched you the whole way. That makes one certificate, one witness and one grown man behind a door.",
        "Witnessed. L. Raman.",
        "He's a good weigher. Don't tell him I said. Have a curry puff, you carried that very carefully."
      ],
      rewards: { crumbs: 10, items: [], flags: ["world.sw.certificate-up"] },
      change: "The certificate hangs framed on the Weigh House wall with two signatures on it."
    },
    {
      id: "sw-side-tally", name: "Check the chlorine sum", giver: "mrs-raman", at: "saltworks-2-3", slice: true, tier: "extended",
      requires: [{ cleared: "2.3" }],
      ask: [
        "Mr Binnie's bird had chlorine at thirty-six. The Almanac has thirty-five and a half. That makes one of them wrong, and I've a tally to finish.",
        "I don't do chlorine. I do sacks. You do it: put the bird's sum right, then three more of the same kind.",
        "I'll watch. I like watching a sum."
      ],
      steps: [
        { type: "set-straight", question: "chem-2.3-g16", text: "Set straight the sentence that makes chlorine 36." },
        { type: "right", point: "2.3.4", n: 3, text: "Three right answers on relative atomic mass from isotope abundances (point 2.3.4)." }
      ],
      done: [
        "Three out of three. That makes the Almanac right and the bird wrong.",
        "You did it the long way. So do I, with sacks. I never halve.",
        "It looks like my tally, that sum. I'll think about it over lunch. Here, this tier is yours."
      ],
      rewards: { crumbs: 15, items: [], flags: ["world.sw.tally-slip"] },
      change: "A slip of paper is tucked behind Mrs Raman's peg board with 35.5 written on it in her hand."
    },
    {
      id: "sw-side-bell", name: "Try the bell both ways", giver: "bern-rozario", at: "saltworks-2-4", slice: true, tier: "all",
      chain: { id: "the-bell", part: 1, of: 2 },
      requires: [{ cleared: "2.4" }],
      ask: [
        "That bell. Somebody tried it in a heap of dry salt, it said nothing, and somebody unhooked it. I'm not saying who. Could have been anyone with a shovel.",
        "There were two birds on this floor and I'd like to watch the pair of them put right the proper way. Not worn down. Turned over flat, like a good prata.",
        "Both. Then I've something to think about, and I think better when it's quiet."
      ],
      steps: [
        { type: "win", stop: "2.4", move: "setstraight", n: 2, text: "Win at the Drying Floor and unfold both Rotes with Set straight." }
      ],
      done: [
        "Dry salt, nothing. Brine, it carries. So a quiet bell in a dry heap was a bell doing its job.",
        "It was me. With the shovel. You needn't pin that on the notice board, I'll get round to it.",
        "Shand's had three weeks of dirty looks off me. I'll take him something. Not yet. Soon."
      ],
      rewards: { crumbs: 10, items: [], flags: ["world.sw.bell-board"] },
      change: "A board is nailed up beside the cistern bell in Bern's paint: TEST IT WET."
    },
    {
      id: "sw-side-rods", name: "Put the tin away", giver: "colm-shand", at: "saltworks-2-6", slice: true, tier: "all",
      chain: { id: "the-bell", part: 2, of: 2 },
      requires: [{ cleared: "2.6" }, { quest: "sw-side-bell" }],
      ask: [
        "Cocoa tin. Rods were in it, graphite was in it. All back on the gear now, so. Empty tin.",
        "I took good stuff off because a sentence said to, and I didn't, in theory, read anything first. The notes were there. On the hook.",
        "Read them. Then do the winch, in that order. Then the tin goes to Bern. Don't ask."
      ],
      steps: [
        { type: "notes", stop: "2.6", fresh: true, text: "Read the notes for the Sluice Winch." },
        { type: "win", stop: "2.6", text: "Then win at the Sluice Winch." },
        { type: "talk", who: "bern-rozario", at: "saltworks-2-4", carry: "the cocoa tin", text: "Take the cocoa tin to Bern at the Drying Floor." }
      ],
      doneBy: "bern-rozario",
      done: [
        "What's this? Shand's tin. There's a wooden rod in it. One. With a ribbon on.",
        "Cheeky. Fair. Tell him the rods were fine and so was he. Tell him I said it at normal volume.",
        "The rest I'll say to his face when I've worked up to it. Pass me that shovel."
      ],
      rewards: { crumbs: 15, items: [], flags: ["world.sw.wooden-rod"] },
      change: "A wooden rod with a ribbon on it hangs on a nail in the Drying Floor's flue house, where Bern can see it from the shovel rack."
    },
    {
      id: "sw-side-coil", name: "Draw the coil", giver: "nell-garrow", at: "saltworks-2-7", slice: true, tier: "extended",
      chain: { id: "the-bill", part: 1, of: 2 },
      requires: [{ cleared: "2.6" }],
      ask: [
        "Right, my aunt. Hammer in her belt, and she hasn't hit a thing in three weeks. She cast the still's coil. Cast it. It's a lump.",
        "I cracked a salt crystal with a pan mallet once and she laughed at me. Now she says copper will go the same way. It won't, will it? It won't.",
        "It's off the path, so nobody will make you. I'd go, though. I have to live with her."
      ],
      steps: [
        { type: "clear", stop: "2.7", text: "Clear the Coppersmith's, the side post past the Sluice Winch." },
        { type: "set-straight", question: "chem-2.7-g16", text: "Set straight the sentence about hammered metal shattering like a salt crystal." }
      ],
      done: [
        "She hit it. I heard it from the yard. Then she hit it again and it rang, and she said 'Sound.'",
        "She handed me the hammer after. I've got a copper thumb now, look.",
        "Bet you a fare the still runs twice as quick on a proper coil. No, don't take that one, I'd win."
      ],
      rewards: { crumbs: 10, items: [], flags: ["world.sw.thin-copper"] },
      change: "A beaten copper bowl, thin enough to ring, hangs on the Coppersmith's door beside the coil."
    },
    {
      id: "sw-side-bill", name: "Present the brass bill", giver: "rhona-flett", at: "saltworks-2-7", slice: true, tier: "extended",
      chain: { id: "the-bill", part: 2, of: 2 },
      requires: [{ quest: "sw-side-coil" }, { chorus: "saltworks-chorus-2" }],
      ask: [
        "Brass bushes for the sluice gate. Fitted ten years back and never paid. Ada says the Works owes it. The Works says Ada does.",
        "I'm not sending it up with somebody who thinks metal bends because it's weak. That was what was wrong with me for three weeks.",
        "Get it sound first. Four right on why metal does what it does, over two days, so I know it has set. Then take her the bill. Again."
      ],
      steps: [
        { type: "right", point: "2.7.2", n: 4, days: 2, text: "Four right answers on the properties of metals (point 2.7.2), on at least two different days." },
        { type: "talk", who: "ada-quoy", at: "saltworks-chorus-2", carry: "the brass bill", text: "Present the bill to Ada Quoy at the Sluice House." }
      ],
      doneBy: "ada-quoy",
      done: [
        "Flett's bill. Bushes, brass, eight. Ten years.",
        "I had them fitted for the sluice and never asked who paid. Chalk it on the slate, under the gate readings.",
        "Tell Flett it's logged. Logged isn't paid. Right."
      ],
      rewards: { crumbs: 20, items: [], flags: ["world.sw.bill-on-slate"] },
      change: "The slate in the Sluice House has a second column: OWED R. FLETT, 8 BUSHES. Nobody rubs it out."
    },
    {
      id: "sw-side-slate", name: "Chalk the gate readings", giver: "ada-quoy", at: "saltworks-chorus-2", slice: true, tier: "all",
      requires: [{ chorus: "saltworks-chorus-2" }],
      ask: [
        "{boat}. You're the one that waits, so you'll do. I want the gate board read every tide, and my hands are on the wheel.",
        "One reading is a number. Three days of them is the start of a log.",
        "Come on three days. Do your rounds on the Works, then chalk what the board says. Don't tidy the figures."
      ],
      steps: [
        { type: "right", district: "saltworks-d2", n: 12, days: 3, text: "Twelve right answers at stops on the Works, on at least three different days." },
        { type: "talk", who: "ada-quoy", at: "saltworks-chorus-2", text: "Chalk the reading on the slate while Ada holds the wheel." }
      ],
      done: [
        "Three days, three lines. Gate at four boards on the half flood, and the water isn't where the schedule puts it.",
        "I don't know what that means yet. I never thought to ask, before.",
        "Keep coming by. Right."
      ],
      rewards: { crumbs: 20, items: [], flags: ["world.sw.slate-three"] },
      change: "Three dated lines of gate readings are chalked on the slate by the wheel, the first writing on it."
    }
  ];

  /* ------------------------------------------------------------------ board jobs ------------- */
  var board = [
    {
      id: "sw-board-rail", name: "Clear the rail", giver: "tam-marrow", at: "jetty-board", slice: true, tier: "all",
      requires: [{ cleared: "1.1" }], needs: { strays: 2 },
      ask: ["Birds on the rail, {boat}. Two of them are due today.", "What time is it? Then there's time."],
      steps: [{ type: "stray", n: 2, text: "Answer two strays right today." }],
      done: ["(Tam rubs out the chalked number on the post and writes a smaller one.)"],
      rewards: { crumbs: 4, capped: true }
    },
    {
      id: "sw-board-dampest", name: "Dry the dampest post", giver: "wat-tulloch", at: "jetty-board", slice: true, tier: "all",
      requires: [{ chorus: "saltworks-chorus-1" }],
      ask: ["One plank on any jetty is the soft one, hand. Find it at low water, in daylight.", "Yours is written on the card. Three right on it today."],
      steps: [{ type: "right", point: "weakest", n: 3, text: "Three right answers on your weakest point (named on the card)." }],
      done: ["Sounder. I'd have marked that plank a two this morning. It's a five."],
      rewards: { crumbs: 4, capped: true }
    },
    {
      id: "sw-board-long-way", name: "Walk the long way round", giver: "salmah-daud", at: "jetty-board", slice: true, tier: "all",
      requires: [{ chorus: "saltworks-chorus-1" }],
      ask: ["(To the pot stack:) The ferry has not been up to one of its posts in days. You noticed as well.", "The one on the card. Win there today."],
      steps: [{ type: "win", stop: "stalest", text: "Win at the stop you have left longest (named on the card)." }],
      done: ["Good. They like a post that's kept."],
      rewards: { crumbs: 4, capped: true }
    },
    {
      id: "sw-board-say-it", name: "Say it, don't pick it", giver: "nell-garrow", at: "jetty-board", slice: true, tier: "all",
      requires: [{ chorus: "saltworks-chorus-1" }],
      ask: ["Right, two answers in your own words today. Typed. Not one of four.", "Bet you a fare you reach for the easy button first, though."],
      steps: [{ type: "right", move: "explain", n: 2, text: "Two right answers given by Explain, anywhere." }],
      done: ["Fine. That's a fare. Put it with the others."],
      rewards: { crumbs: 4, capped: true }
    },
    {
      id: "sw-board-work-two", name: "Work two out", giver: "mrs-raman", at: "jetty-board", slice: true, tier: "all",
      requires: [{ cleared: "2.3" }],
      ask: ["Two worked answers today. Sums, orders or pairings, I'm not fussy.", "I'll count. That will make two."],
      steps: [{ type: "right", move: "work", n: 2, text: "Two right answers given by Work it out, anywhere." }],
      done: ["Two. Have a biscuit. No, have it."],
      rewards: { crumbs: 4, capped: true }
    },
    {
      id: "sw-board-flat", name: "Lay two flat", giver: "auntie-geok", at: "jetty-board", slice: true, tier: "all",
      requires: [{ chorus: "saltworks-chorus-1" }],
      ask: ["Two birds set straight today. Folded paper sitting on my roof, cannot.", "Take or don't take."],
      steps: [{ type: "right", move: "setstraight", n: 2, text: "Two right answers given by Set straight, anywhere." }],
      done: ["Can. Roof is clear."],
      rewards: { crumbs: 4, capped: true }
    },
    {
      id: "sw-board-back", name: "Go back for it", giver: "mr-pell", at: "jetty-board", slice: true, tier: "all",
      requires: [{ cleared: "1.2" }], needs: { wrong: 2 },
      ask: ["Young ferry, a cloth that came out wrong goes back in the vat. It does not go in the cupboard.", "Two of the ones you have had wrong, put right today."],
      steps: [{ type: "retry", n: 2, text: "Get right two questions you have had wrong before." }],
      done: ["There. A second dip takes better than the first. It always has."],
      rewards: { crumbs: 4, capped: true }
    },
    {
      id: "sw-board-read", name: "Read before you wade", giver: "colm-shand", at: "jetty-board", slice: true, tier: "all",
      requires: [{ cleared: "2.6" }],
      ask: ["Notes. On the hook. For your dampest stop, so.", "Read them, then go in. That order. In theory it's quicker."],
      steps: [
        { type: "notes", stop: "weakest", fresh: true, text: "Read the notes for your weakest stop (named on the card)." },
        { type: "win", stop: "weakest", text: "Then win there." }
      ],
      done: ["Quicker, was it. Thought so. So."],
      rewards: { crumbs: 4, capped: true }
    }
  ];

  LW.data.quests = {
    rules: rules,
    stepTypes: stepTypes,
    conditionTypes: conditionTypes,
    main: main,
    side: side,
    board: board
  };
})();
