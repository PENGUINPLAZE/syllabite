/*
 * LW.data.story  (owner: dialogue worker; design notes and the voice guide are in bible/11-dialogue.md)
 * Every line a character says on screen in the first playable slice: the opening on the ferry, the tutorial
 * fight, the nine Saltworks stops, both Choruses, the jetty hub and the hook. Text only.
 * Not here: quest asks and completions (quests.js), event notices (events.js), signs, margin notes, the
 * leaf's own text and Tam's idle notes (lore.js), crew logbook entries and effect rule lines (crew.js).
 *
 * A LINE is { who, text } plus optional fields:
 *   who      a character id from LW.data.characters.people, or one of three specials:
 *            "stage"  narration and action, no speaker label, body face
 *            "rote"   a paper bird (or a Chorus) reciting; no portrait, handwriting face on a white card
 *            "card"   a full-screen end card
 *   text     what is shown. "{boat}" is replaced with the boat name. Nothing else is templated.
 *   recite   marks recitation, which the UI must frame visibly (handwriting face, on a card or in
 *            quote marks, never as the speaker's own voice):
 *              "chem-1.1-g15"            a setstraight id from data/src/chemistry-pack.json: the text is that
 *                                        question's `wrong` sentence, word for word. THIS IS WRONG CHEMISTRY
 *                                        and is the only place wrong chemistry appears in this file.
 *              ["id", "id"]              several Rote sentences at once (a Chorus), joined by a space
 *              "print"                   a true printed rule that is not chemistry (mooring rule, price list,
 *                                        gate schedule, table of weights). Framed the same way.
 *   because  true on a recite line whose text is "Because " + the sentence (fogged Ask why, second step)
 *   written  true: the text is handwriting on paper (the letter in the hook), not speech
 *   aside    true: Tam speaking from the boat (district 1) or the duckboards (district 2). He is never
 *            drawn at a stop; show his line in the small corner inset the fights use for him.
 *   tier     "supplement": show this line only to an Extended player (or a Core player who has chosen to
 *            see supplement content). Lines without tier are for everyone.
 *   after    a condition (below) that must hold for the line to be shown
 *   before   a condition that must NOT yet hold for the line to be shown
 *   choices  [ { label, next: [lines] } ]  one to three buttons, each a verb, never a sentence the hand
 *            says. The picked choice's `next` lines play, then the scene carries on with the line after
 *            this one. A choice changes nothing else: no flag, no reward, no branch.
 *
 * A CONDITION is a string, or an array of strings that must all hold:
 *   "start"               always
 *   "stop:2.4"            that stop's fight has been won at least once
 *   "mastered:2.4"        every syllabus point at that stop is dry
 *   "chorus:1"            that Saltworks Chorus is beaten ("chorus:2" likewise)
 *   "mastered:district-1" every stop in that district mastered ("district-2": main stops only)
 *   "crew:plank"          that crew member is aboard
 *   "hook"                the hook scene has played
 *
 * LW.data.story = {
 *   spineBuilt: ["A"]     which spine beats exist (bible/01-plot.md). Beat A is `hook`.
 *
 *   scenes: { id: [lines] }
 *     "opening-ferry"   first open, after the boat name, year, tier and subjects are picked. Skippable.
 *                       Ends by starting the tutorial fight (LW.data.world.islands.saltworks.tutorial).
 *     "opening-page"    straight after the tutorial fight is won
 *     "opening-jetty"   straight after "opening-page"; then the Saltworks map at tide stage 0
 *     If the player skips, all three are skipped and the tutorial fight still runs.
 *
 *   tutorial: { key: [lines] }    Tam during the ferry fight only. Each key fires once, the first time its
 *                                 moment happens in that fight (replaying the tutorial resets them).
 *     "start"               the fight opens, before the move buttons are shown
 *     "first-move"          the move buttons are shown for the first time
 *     "move-ask"            Ask is picked for the first time (event move, move "ask")
 *     "move-work"           Work it out is picked for the first time
 *     "move-explain"        Explain is picked for the first time
 *     "overrule"            submitAnswer returns canOverrule: true for the first time
 *     "right"               first event `hit` (the Rote loses Hold)
 *     "wrong"               first event `wrong`; show it under the explanation, never in place of it
 *     "recite"              first event `recite` (the Rote recites and Footing drops)
 *     "back-again"          first question with comeback: true (a missed question returns)
 *     "low"                 the Rote is first at Hold 3 or less, so Set straight opens
 *     "set-straight"        Set straight is picked for the first time
 *     "set-straight-wrong"  first event `steady` (a wrong Set straight; the Rote regains Hold)
 *     "footing-low"         Footing is first at 4 or less
 *     "lost"                event `lost` (Footing 0); then the fight starts again
 *     "won"                 event `won`; then scene "opening-page"
 *
 *   stops: { "<stop id from world.js>": {
 *       who        character id of the person at the stop
 *       tier       "supplement" on saltworks-2-7 only (the whole stop is Extended content)
 *       arrive     [lines] first visit while fogged, before the fight button. Ends with Tam's aside.
 *       fogWhy     [3 lines] the fogged answer to Ask why: the sentence, the sentence with "Because" on
 *                  the front, then back to work. Repeatable.
 *       cleared    [lines] once, straight after the first win, in the person's real voice
 *       talk       [lines] the Talk verb once cleared; show one at a time, in order, then round again.
 *                  A stage line and the line after it go together.
 *       mastered   [lines] once, on the first visit after the stop is mastered
 *       why        [ { q, a: [lines], tier } ]  the Ask why verb once cleared. `q` is the button label.
 *                  tier "core" = for everyone (single lines inside may still be tier "supplement");
 *                  tier "supplement" = offer the whole entry to Extended players only.
 *     } }
 *
 *   barks: { key: [variants] }   plain strings. Pick one at random, never the same one twice running.
 *     "tam.wrong"          right after a wrong answer, under the explanation (not in the tutorial)
 *     "tam.low"            when Footing first reaches 4 or less in a fight
 *     "tam.unfold"         event `unfold`
 *     "tam.loss"           event `lost`
 *     "tam.win"            event `won`
 *     "rote.frame"         stage text printed above a Rote's sentence when it recites (event `recite`)
 *     "rote.chorus-frame"  the same for a Chorus
 *     "rote.sound"         the sound-word drawn beside a reciting Rote
 *     "rote.hit-sound"     drawn when a Rote loses Hold
 *     "rote.unfold-sound"  drawn when a Rote unfolds
 *     "crew.<crew id>"     one line of Tam's for when that crew member's effect fires. Show it after the
 *                          crew member's own effect.text from crew.js, which carries the rule and the number.
 *
 *   chorus: { "<chorus id from world.js>": {
 *       before   [lines] first time the Chorus is opened, before the fight
 *       phases   [ { at: "refrain" | "last", lines: [lines] } ]  on event `phase`, by the new phase's type
 *       after    [lines] once, straight after the win. Chorus 2's is followed by `hook` on the return
 *                to the ferry.
 *     } }
 *
 *   hook: [lines]   spine beat A, the end of the slice. The last line has who "card". Then the map.
 *
 *   hub: {
 *     geok:   the Hatch. { fogged: { greet, buy, cannot, tryOn }, clear: { greet, buy, cannot, tryOn },
 *             talk: [ { after, lines } ] }   Each of greet/buy/cannot/tryOn is an array of lines: show one.
 *             fogged until "chorus:1". buy = a purchase went through. cannot = not enough crumbs.
 *             tryOn = an item is put on in front of the mirror.
 *     salmah: the crew berth. { fogged: { greet }, clear: { greet, swap, nobody },
 *             arrivals: { "<crew id>": [lines] }, talk: [ { after, lines } ] }
 *             arrivals: the first time the berth is opened with that crew member aboard.
 *             swap = a different crew member is picked. nobody = "Nobody" is picked.
 *     wat:    { fogged: [lines], clear: [lines], talk: [ { after, lines } ] }
 *     jetty:  [ { id, after, before?, lines } ]  other people passing through the jetty. Each plays once,
 *             the first time the hub is opened with its condition met; at most one per visit, in order.
 *     tam:    { exchanges: [ { id, after, lines } ]   Talk to Tam on the boat. The newest open exchange
 *                                                     not yet seen plays; after that, `idle`.
 *               idle: [lines]      one at a time once everything open has been seen
 *               afterLoss: [lines] one, at the jetty, on coming back from a lost fight }
 *   }
 * }
 *
 * Rules the text keeps (checked by work/scratch/dialogue/check.js): no speaker has more than three
 * sentences in a row; barks are 12 words or fewer; every `who` is a real character id; every stop and
 * Chorus id is in world.js; every recite id is a setstraight in the pack with exactly this wording; Tam
 * never says "because" and never names his sister; nobody uses a pronoun for the ferry hand.
 */
(function () {
  "use strict";
  window.LW = window.LW || {}; LW.data = LW.data || {};

  /* Small builders so the lines below read as a script. They return plain objects. */
  function mk(who, text, extra) {
    var o = { who: who, text: text }, k;
    if (extra) { for (k in extra) { if (Object.prototype.hasOwnProperty.call(extra, k)) { o[k] = extra[k]; } } }
    return o;
  }
  function stage(text, extra) { return mk("stage", text, extra); }
  function recite(who, slip, text, extra) { var o = mk(who, text, extra); o.recite = slip; return o; }
  function print(who, text, extra) { var o = mk(who, text, extra); o.recite = "print"; return o; }
  function tam(text, extra) { return mk("tam-marrow", text, extra); }
  function aside(text, extra) { var o = tam(text, extra); o.aside = true; return o; }
  function nell(text, extra) { return mk("nell-garrow", text, extra); }
  function pell(text, extra) { return mk("mr-pell", text, extra); }
  function kit(text, extra) { return mk("kit-seah", text, extra); }
  function joss(text, extra) { return mk("joss-binnie", text, extra); }
  function raman(text, extra) { return mk("mrs-raman", text, extra); }
  function bern(text, extra) { return mk("bern-rozario", text, extra); }
  function mat(text, extra) { return mk("mat-kadir", text, extra); }
  function colm(text, extra) { return mk("colm-shand", text, extra); }
  function rhona(text, extra) { return mk("rhona-flett", text, extra); }
  function ada(text, extra) { return mk("ada-quoy", text, extra); }
  function wat(text, extra) { return mk("wat-tulloch", text, extra); }
  function geok(text, extra) { return mk("auntie-geok", text, extra); }
  function sal(text, extra) { return mk("salmah-daud", text, extra); }
  var SUPP = { tier: "supplement" };

  /* The Rote sentences, word for word as in the pack (`wrong`). Wrong on purpose. */
  var SLIP = {
    "chem-1.1-g15": "Boiling and evaporation are the same thing.",
    "chem-1.2-g11": "Particles diffuse because they want to spread out.",
    "chem-1.2-g16": "In the ammonia and hydrogen chloride tube, the white ring forms nearer the ammonia end, because ammonia is lighter.",
    "chem-2.1-g12": "A mixture can't be separated.",
    "chem-2.1-g13": "A compound has a bit of the properties of each element in it.",
    "chem-2.2-g17": "The proton number is the total number of protons and neutrons in the nucleus of an atom.",
    "chem-2.2-g14": "Potassium has 19 electrons, so its electronic configuration is 2,8,9.",
    "chem-2.3-g11": "Isotopes have different numbers of protons.",
    "chem-2.3-g16": "Chlorine is 75% chlorine-35 and 25% chlorine-37, so its relative atomic mass is (35 + 37) ÷ 2 = 36.",
    "chem-2.4-g14": "Ionic bonds are weak, so ionic compounds have low melting points.",
    "chem-2.4-g13": "Ionic compounds conduct electricity when solid, because they contain ions.",
    "chem-2.5-g16": "Simple molecular compounds such as sugar conduct electricity when molten, just as ionic compounds do.",
    "chem-2.5-g19": "When water boils, the covalent bonds between hydrogen and oxygen break.",
    "chem-2.6-g16": "Graphite is soft because its covalent bonds are weak.",
    "chem-2.6-g19": "Silicon(IV) oxide is like graphite: it is soft and it conducts electricity.",
    "chem-2.7-g14": "In a metal the layers slide because the bonds are weak.",
    "chem-2.7-g16": "When a metal is hammered, ions with the same charge are pushed next to each other, so it shatters like a salt crystal."
  };
  function says(who, slip, extra) { return recite(who, slip, SLIP[slip], extra); }
  function saysBecause(who, slip) {
    var s = SLIP[slip];
    return recite(who, slip, "Because " + s.charAt(0).toLowerCase() + s.slice(1), { because: true });
  }

  LW.data.story = {
    spineBuilt: ["A"],

    /* ================================================================== the opening ============== */
    scenes: {
      "opening-ferry": [
        tam("Return to the Horn, {boat}. Same as last month."),
        stage("Mid-channel, high water, the kopi kettle ticking on the stove. You clip his ticket. The stub book shows eleven like it, and he has never got off there. He reads a causeway post, then his watch, and writes a number in a school notebook."),
        stage("A horn starts up, somewhere past the Lighthouse. Fog comes off the land against the wind, the white of paper. It runs along every shore and over every island, and leaves the middle of the channel clear."),
        tam("Coal. Hot ink. Do you get that?", { choices: [
          { label: "Sniff", next: [tam("Ink. Out here. Who's printing?")] },
          { label: "Shake your head", next: [tam("You will. Wind's bringing it.")] },
          { label: "Keep poling", next: [tam("Somebody has to, I suppose.")] }
        ] }),
        stage("A folded paper bird lands on the kettle."),
        says("rote", "chem-1.1-g15"),
        tam("The deck's wet from the wash. Does that want a fire under it as well, or will it dry?")
      ],
      "opening-page": [
        stage("The bird unfolds flat. Print, and small handwriting down the margin."),
        tam("That's the Almanac."),
        tam("That's hers.")
      ],
      "opening-jetty": [
        stage("The Saltworks jetty. Wat Tulloch catches your rope."),
        print("wat-tulloch", "A line is made fast with a round turn and two half hitches, and the end is laid clear of the walkway."),
        stage("A perfect hitch, round nothing, a metre short of the bollard. On the pans behind him Nell Garrow does not look up when called."),
        stage("Tam looks at the mud path, then at his stick."),
        tam("You go. I'll ask.")
      ]
    },

    /* ================================================================== the tutorial fight ======= */
    tutorial: {
      "start": [tam("Go on. Ask it. It's got a good hold of that kettle, so mind your footing.")],
      "first-move": [tam("Start small. One quick question, and see if it flinches.")],
      "move-ask": [tam("Four to pick from. Which one could you say the reason for?")],
      "move-work": [tam("That one wants a pencil. Get it right and the bird feels it more.")],
      "move-explain": [tam("Your own words, the whole reason. Would it get the marks in an exam?")],
      "overrule": [tam("If you said it and the tick's missing, say so. I'll take your word.")],
      "right": [tam("Its grip slipped. Did you see? A reason does that.")],
      "wrong": [tam("Read what's under it first. All of it. The bird can wait.")],
      "recite": [tam("Now it gets a turn. Hear it out and you slide a bit. That's all it can do.")],
      "back-again": [tam("Same one, round again. They don't go away. Is the reason ready this time?")],
      "low": [tam("It's barely hanging on. So what is actually wrong with what it says?")],
      "set-straight": [tam("Don't tell it it's wrong. Tell it which part.")],
      "set-straight-wrong": [tam("It's got its grip back. Read the note, then tell it again.")],
      "footing-low": [tam("You've started saying it along with the bird. Slow down. What did the last note say?")],
      "lost": [
        stage("You are reciting. Tam raps the stick on the deck, once."),
        tam("Sit. Kopi. Then from the top: does a wet deck want a fire under it, or not?")
      ],
      "won": [stage("Tam looks at his watch, writes something in the notebook, and does not say what.")]
    },

    /* ================================================================== the nine stops ============ */
    stops: {

      /* ---------------------------------------------------------------- 1.1 the Sun Pans -------- */
      "saltworks-1-1": {
        who: "nell-garrow",
        arrive: [
          stage("All six pans are boarded over, and a barrow of brine stands on the boards. A paper bird sits on the pan rake."),
          print("nell-garrow", "Good afternoon. Brine is carted to the boiling house in the covered barrow."),
          says("nell-garrow", "chem-1.1-g15"),
          stage("She says it slowly and adds nothing. She has not bet you a fare on it."),
          aside("I can count the coal stack from here. At a barrow an hour, how long does that last? A week?")
        ],
        fogWhy: [
          says("nell-garrow", "chem-1.1-g15"),
          saysBecause("nell-garrow", "chem-1.1-g15"),
          stage("She nods politely and goes back to nailing down a board. The bird on the rake has not stopped.")
        ],
        cleared: [
          stage("The bird on the rake goes flat. Nell looks at the boards as if somebody else had nailed them."),
          nell("Right, who boarded my pans? Was that me? That was me."),
          stage("She has the first board off before you can offer. By the time you walk back past, there is a white crust in the corner of pan one."),
          nell("Nobody lit a thing under that, though. Bet you a fare it's raked by Thursday, no, don't take it, I owe you three already. Have a kueh, that's separate."),
          stage("The page from here has a note in the margin, in old brown ink: Shallow and wide. The wind is free."),
          stage("Back at the boat Tam reads the margin. Then he reads it again."),
          aside("That bit isn't in the print. I'd know. So who wrote it?")
        ],
        talk: [
          nell("Right, pans seven to twenty. That's a keeper's job. I've had one to six on my own all month, though, so."),
          nell("Go on, say something. No, fine. The pan-master's back next week and I've not swept the launder.")
        ],
        mastered: [
          nell("Right, the pan-master thinks I use the float. I haven't touched the float in a year. I taste it."),
          stage("She dips a finger in pan three and holds it out. You are expected to agree that it is nearly ready."),
          nell("Why does pan six crust before pan one, though, same brine, same sun? Is it the wind side? I'm going to go and stand in it.")
        ],
        why: [
          { q: "Ask why the pans are so shallow", tier: "core", a: [
            nell("Right, so the water only leaves from the surface. So you give it as much top as you can and hardly any bottom."),
            stage("She flicks brine off her fingers at pan two."),
            nell("And it goes at any temperature under the boiling point. It doesn't wait to get hot. Sun and wind hurry it, and nobody's charging for those, though.")
          ] },
          { q: "Ask what the boiling house is for, then", tier: "core", a: [
            nell("Boiling's the other thing. The whole lot has to be at its boiling point, and then it bubbles all the way through, not only off the top."),
            stage("She points the rake at the chimney."),
            nell("That takes coal, so the pans do most of it for nothing and the boiling house finishes it. Did I say that right? I said that right.")
          ] }
        ]
      },

      /* ---------------------------------------------------------------- 1.2 the Dye Shed -------- */
      "saltworks-1-2": {
        who: "mr-pell",
        arrive: [
          stage("Three vats, cold and still. The tide flag on the gable pole hangs in grey and orange blotches. A paper bird sits on the rim of the big vat."),
          print("mr-pell", "Good afternoon. Cloth is entered in the vat and turned with the paddle."),
          says("mr-pell", "chem-1.2-g11"),
          stage("He lifts a corner of the cloth out of the cold vat, considers it, and lowers it again. He has not named a single colour."),
          aside("That flag's there to tell a boat there's water at the jetty. What's it telling me now?")
        ],
        fogWhy: [
          says("mr-pell", "chem-1.2-g11"),
          saysBecause("mr-pell", "chem-1.2-g11"),
          stage("He inclines his head and returns to the vat. The dye sits where he tipped it.")
        ],
        cleared: [
          stage("The bird slides off the rim of the vat, flat. Mr Pell brings his spectacles down off his head and looks at the flag properly."),
          pell("That is the orange of a prawn left out overnight, young ferry, and I ran it up a pole where boats could see it."),
          pell("The vat wa... The vat is cold and still. The dye will get there, and it will take until next week."),
          stage("He lights the fire under the big vat. Then he waits, and does not poke it."),
          stage("In Stink Corner he carries his bench out of the white haze, back to the ammonia end.", SUPP),
          stage("A clean flag goes up the gable pole. Lamp orange, edge to edge. You can read it from the jetty."),
          pell("There is water at your jetty and a boat can now be told so. Three yards of drill it cost me, and it is the first useful thing I have done today."),
          aside("I can read that from here. First thing on this island that's told me anything.")
        ],
        talk: [
          pell("It wa... It needs another quarter hour. Nell Garrow has taken to finishing that word for me, from two pans away."),
          pell("Nobody will be apprenticed to a smell, young ferry. I have offered eleven yards of best drill a year and a hat.")
        ],
        mastered: [
          pell("Hold this to the lamp for me, young ferry. Third swatch down. Is that the sea green or the wet slate?"),
          stage("It is the green. He nods as though he had known, and pencils a small g on the back of the card."),
          pell("By lamplight I match against the card. You need not mention the card.")
        ],
        why: [
          { q: "Ask why the dye spreads with nobody stirring", tier: "core", a: [
            pell("The particles of dye are moving all the time, young ferry, in no particular direction. So are the particles of water. Nobody sends them anywhere."),
            stage("He was going to say 'want'. You watch him not say it."),
            pell("There is a good deal of dye by the paddle and none in the far corner, so more of it wanders out than wanders back. Leave it and the whole vat comes to one colour, the red of a good sambal.")
          ] },
          { q: "Ask why he warmed the vat", tier: "core", a: [
            pell("Warm particles move faster, and faster particles spread sooner. It is the same wandering, done briskly."),
            stage("He holds a hand over the vat as if over a teapot."),
            pell("In a liquid it is slow at the best of times. In the air of this shed a smell is across the room before I have the lid off. In a cold vat I could have grown a beard.")
          ] },
          { q: "Ask why the white haze hangs at the acid end", tier: "supplement", a: [
            pell("Ammonia off that tub, hydrogen chloride off the spirits of salt. Where the two gases meet in still air they make ammonium chloride, a haze the white of rice flour."),
            stage("He paces it out along the lean-to. The haze is well past the middle, on the acid side."),
            pell("Ammonia is the lighter: relative molecular mass 17 against 36.5. The lighter gas diffuses faster, so it has travelled further by the time they meet. I had put my bench exactly there, and I should like that kept between us.")
          ] }
        ]
      },

      /* ---------------------------------------------------------------- 2.1 the Filter Beds ----- */
      "saltworks-2-1": {
        who: "kit-seah",
        arrive: [
          stage("Three filter beds lie dry with the rakes thrown down, and the leat runs past them brown. A boy in a store coat down to his shins stands on a crate, well back from a stack of salt sacks."),
          says("kit-seah", "chem-2.1-g12"),
          says("rote", "chem-2.1-g13"),
          stage("The boy looks at the sacks and moves his crate another step away. He reads the label on the nearest one aloud and adds nothing to it."),
          aside("Three weeks of grey salt. There's been grit on my bench since the new moon.")
        ],
        fogWhy: [
          says("kit-seah", "chem-2.1-g12"),
          saysBecause("kit-seah", "chem-2.1-g12"),
          stage("He says, \"It says,\" and goes back to stacking with the hook at arm's length.")
        ],
        cleared: [
          stage("Two birds go flat on the weir boards. Kit gets down off his crate, picks up a rake, and looks at the brown leat."),
          kit("It's only mixed. Sand, water, salt. I've been letting it through with the sand still in."),
          stage("The beds are raked level and the leat is let in. What comes over the last weir board is clear."),
          nell("Right, and the sacks? You've not touched a sack in three weeks. You've been stacking them from the doorway with a hook."),
          kit("Sodium's a metal that reacts violently and chlorine's a toxic green gas. It's on both jars. I checked."),
          stage("Nell came over the duckboards behind you. She opens a sack, takes a pinch of salt, eats it, and waits. She waits for some time."),
          kit("How do you know that was safe?"),
          nell("I didn't. I've had it on my dinner since I was two, though, and what's it done to me? Look.")
        ],
        talk: [
          kit("How do you know when a bed's clean? If I can read the maker's stamp on the weir board through the water, it's clean. I checked."),
          kit("She never checks anything and she was right about the salt. I've written that down as an exception.")
        ],
        mastered: [
          kit("Mr Binnie let me weigh one sack. I checked it twice and then he checked it."),
          kit("How do you know when you've checked enough?"),
          stage("He has gone to ask Mrs Raman before you can answer.")
        ],
        why: [
          { q: "Ask why filtering works on sea water", tier: "core", a: [
            kit("Because sea water's a mixture. The sand and the water and the salt aren't chemically joined. They're only in the same place."),
            stage("He taps the weir board with the rake."),
            kit("So you don't need a reaction to part them. The bed holds the sand back, and the pans take the water off after: physical methods. It says so, and I watched it.")
          ] },
          { q: "Ask why the salt is safe to eat", tier: "core", a: [
            kit("Salt isn't sodium with some chlorine in it. They've reacted. It's a compound, sodium chloride, and a compound has its own properties, different from the elements it's made of."),
            nell("He means you can eat it."),
            kit("I mean what I said. And you can't filter the sodium back out. That takes a chemical reaction.")
          ] }
        ]
      },

      /* ---------------------------------------------------------------- 2.2 the Keeper's Shelves */
      "saltworks-2-2": {
        who: "joss-binnie",
        arrive: [
          stage("The shutters are closed. One wall is pigeonholes laid out as the Periodic Table, and half its jars are on the counter. A crate chalked DON'T KNOW stands at the door. It is full."),
          says("joss-binnie", "chem-2.2-g17"),
          says("rote", "chem-2.2-g14"),
          print("joss-binnie", "Goods without a label are placed in the crate. Good morning."),
          aside("That crate was empty in the spring. I'd have noticed. What goes in a crate marked that?")
        ],
        fogWhy: [
          says("joss-binnie", "chem-2.2-g17"),
          saysBecause("joss-binnie", "chem-2.2-g17"),
          stage("He moves the argon jar one place along and the potassium jar one place back, serenely, and does not correct himself once.")
        ],
        cleared: [
          stage("Both birds go flat. Joss Binnie takes his cap off, looks at the wall, and puts the cap back on."),
          joss("Argon, shelved after potassium. Shelved by me. Correction: shelved wrong by me, and initialled."),
          stage("He starts again from the top left. In proton order the wall has gaps, and each gap sits in a group and a period."),
          joss("Soft, cuts with a knife, kept under oil. One gap left under sodium. To be fair to the jar, it never needed a label, it needed a shelf."),
          stage("Jar by jar the DON'T KNOW crate empties into the gaps. The cat gets onto it the moment it is turned over."),
          stage("The stock ledger lies open on the counter. Twelve years back, in a clear upright hand: Shelves re-catalogued, alphabetical. O. Marrow, aged fourteen. Prize awarded. Signed, J. Binnie."),
          stage("He sees you reading it. He closes the ledger and squares it to the edge of the counter."),
          joss("Alphabetical is a very neat way to lose a jar. I'll have a signature for that ball of string before you go.")
        ],
        talk: [
          joss("String, ball, one. Signature here, please. Correction: here, that one is for lamp oil."),
          stage("The DON'T KNOW crate is back on his counter, empty but for one slip of paper. In his writing it says: me.", { after: "stop:2.3" }),
          joss("For reference.", { after: "stop:2.3" })
        ],
        mastered: [
          stage("Joss Binnie opens the bottom drawer. Index cards, some hundreds of them, alphabetical, in the same upright hand as the ledger."),
          joss("Cards, kept, one drawer. Reason for keeping, none entered. Correction: none I could put my name to."),
          stage("He shuts the drawer. Then he goes to look in the old stock books for whoever built the wall, and why they left gaps in it on purpose.")
        ],
        why: [
          { q: "Ask why the wall goes by proton number", tier: "core", a: [
            joss("Item: an atom. What makes it argon and not potassium is the number of protons in its nucleus. That number is the proton number."),
            stage("He takes his cap off to think, and puts it back on."),
            joss("Protons and neutrons counted together is the mass number, which is another column. I shelved by that total. Correction: I was told to, and did not check.")
          ] },
          { q: "Ask why potassium goes under sodium", tier: "core", a: [
            joss("Potassium, nineteen electrons. First shell two, second eight, third eight, and the last one starts a fourth. Two, eight, eight, one."),
            stage("He writes it on a jar label and holds it against the sodium jar: two, eight, one."),
            joss("One outer electron apiece, so both are Group I. Potassium has four occupied shells, so Period 4, the row below. Strictly speaking the gap told me that before the jar did.")
          ] }
        ]
      },

      /* ---------------------------------------------------------------- 2.3 the Weigh House ----- */
      "saltworks-2-3": {
        who: "joss-binnie",
        arrive: [
          stage("The double doors are shut with a strip of paper and a wax seal. Sixty sacks sit behind the grille. Joss Binnie is at the desk next door to his own shelves, already certain of something else."),
          says("joss-binnie", "chem-2.3-g11"),
          print("joss-binnie", "Salt found to contain a foreign substance is impounded, and no certificate is issued."),
          print("mrs-raman", "Sixteen ounces make one pound. Fourteen pounds make one stone."),
          aside("Sixty sacks behind a seal. The clinic's asked me three weeks running. What does he think is in it?")
        ],
        fogWhy: [
          says("joss-binnie", "chem-2.3-g11"),
          saysBecause("joss-binnie", "chem-2.3-g11"),
          stage("He presses the seal flatter with his thumb. On the window sill Mrs Raman's tiffin carrier has its lid on, and she offers you nothing.")
        ],
        cleared: [
          stage("The bird on the beam scale goes flat. Joss Binnie looks at the seal on his own door."),
          joss("Chlorine-37. Seventeen protons. I impounded sixty sacks of salt for containing chlorine."),
          raman("That makes twice in a week, in two rooms next door to each other. Eat something."),
          joss("Certificate, one, for sacks, sixty. Correction: signed, dated, and three weeks late."),
          stage("The seal comes off in two pieces. Sixty sacks go down to the jetty by barrow, and the gangs are paid for every one."),
          joss("The Almanac's thirty-five and a half stands. I had it at thirty-six, by a sum I would sooner not show you.", SUPP),
          raman("Three weeks I've had dryers at this window asking. Take the top tier, it's dhal. No, take it.")
        ],
        talk: [
          raman("Have you eaten? That wasn't a question. Sit."),
          raman("He's a good weigher. Don't tell him I said. I'll go on telling him he's slow."),
          joss("To be fair, the seal was properly applied. It was applied to the wrong thing.")
        ],
        mastered: [
          raman("Why does he weigh every sack twice when the second answer is always the first? Twenty years. I'm going to ask him, and then I'm having my lunch."),
          joss("I couldn't put my name to one weighing."),
          raman("And that chlorine sum in the Almanac, three parts of one to one part of the other. It looks like my sack tally, that's all I'm saying.", SUPP)
        ],
        why: [
          { q: "Ask why chlorine-37 is still chlorine", tier: "core", a: [
            joss("Chlorine-35: protons, seventeen, neutrons, eighteen. Chlorine-37: protons, seventeen, neutrons, twenty."),
            raman("He means it's the same element."),
            joss("Same number of protons, different numbers of neutrons: isotopes. To be fair to the salt, there was nothing in it but salt."),
            joss("Seventeen electrons apiece, in the same arrangement, so the same chemical properties.", SUPP)
          ] },
          { q: "Ask what the 35 and the 37 count", tier: "core", a: [
            joss("The mass number. Protons and neutrons counted together. It is written top left of the symbol, and the proton number bottom left."),
            raman("Bottom from top gives him the neutrons. It's the one sum he does without checking twice."),
            joss("Thirty-five less seventeen, eighteen. Correction: I did check.")
          ] },
          { q: "Ask why the Almanac says 35.5", tier: "supplement", a: [
            joss("Chlorine as found: seventy-five atoms in every hundred are chlorine-35 and twenty-five are chlorine-37. The relative atomic mass is the average, weighted by how much there is of each."),
            stage("He does it on the desk blotter, and checks it. Mrs Raman has stopped moving pegs to listen."),
            joss("Thirty-five times seventy-five, plus thirty-seven times twenty-five, over one hundred: thirty-five point five. Add the two and halve and you get thirty-six, which treats them as equal shares. They are not.")
          ] }
        ]
      },

      /* ---------------------------------------------------------------- 2.4 the Drying Floor ---- */
      "saltworks-2-4": {
        who: "bern-rozario",
        arrive: [
          stage("The flue is cold. The salt lies in grey, slumped heaps, and six dryers lean on their shovels without a word. Nobody on the Works can remember the Drying Floor this quiet."),
          says("bern-rozario", "chem-2.4-g14"),
          stage("By the brine cistern a bell hangs on a post with its wire unhooked. The yard round it is ankle deep. A second bird sits on the post."),
          says("rote", "chem-2.4-g13"),
          aside("The salt's been coming down damp. It sets in the sack. You could build a wall with the last lot.")
        ],
        fogWhy: [
          says("bern-rozario", "chem-2.4-g14"),
          saysBecause("bern-rozario", "chem-2.4-g14"),
          stage("He turns a heap of damp salt over, exactly once, and stands back from the cold flue. He does not mention food.")
        ],
        cleared: [
          stage("Two birds go flat. Bern Rozario looks at his cold flue, and then at six dryers looking at him."),
          bern("Salt melts at eight hundred and one degrees. My floor wouldn't melt a curry puff. Light it, what are we all standing about for?"),
          stage("By the next tide the heaps are white and sharp-edged, the first dry salt of the season, and the floor is loud again."),
          bern("Puts me in mind of the monsoon the year I started. No, listen, this is the short one."),
          stage("The bell's wire is hooked back up. The cistern fills, the brine reaches the rods, and the bell does not ring."),
          bern("That's the fitter's wiring, that is. Quoy would have had it sorted by breakfast. Ada Quoy, the foreman, and she's not been out of the sluice house in three weeks."),
          stage("At the duckboards Tam turns one crystal of the new salt over in his fingers. It is a cube."),
          aside("Square. So's the next one. Who cut these?")
        ],
        talk: [
          bern("Tell Auntie Geok the oilskin money's coming. Next tide."),
          bern("Bell's still dead. That's Colm Shand, that is. Go and ask him what he did to it.", { before: "stop:2.6" }),
          bern("Six of us on this floor and not one brought sambal. I've worked through monsoons better fed.")
        ],
        mastered: [
          stage("Bern Rozario shouts it the whole length of the yard, towards the winch."),
          bern("Colm. It was me unhooked the bell. I tried the rods in a heap of dry salt, got nothing and called it broken, and you've carried that a month."),
          colm("So. Mee goreng, then. Two plates.")
        ],
        why: [
          { q: "Ask why the hot floor doesn't melt the salt", tier: "core", a: [
            bern("Salt's ionic. Positive ions and negative ions, and the bond is the pull between opposite charges. Strong electrostatic attraction, the Almanac calls it."),
            stage("He stamps a clog on the tiles. The clog has a sole three fingers thick."),
            bern("Strong bonds, so a high melting point. Eight hundred and one degrees. All this floor does is drive the water off, same as drying out a wok.")
          ] },
          { q: "Ask why the bell rings for brine and not for dry salt", tier: "core", a: [
            bern("An ionic compound conducts when it's dissolved in water, or when it's molten. Solid, it doesn't. You can cook by that."),
            stage("He points a shovel at the two rods in the cistern."),
            bern("Brine up to the rods, the circuit's made, the bell goes. Rods in a heap of dry salt, nothing, which some fool tested and called a fault."),
            bern("It's a giant lattice: in the solid every ion is held in its place, and in brine the ions are free to move and carry the charge, ions, mind, not electrons.", SUPP)
          ] }
        ]
      },

      /* ---------------------------------------------------------------- 2.5 the Still House ----- */
      "saltworks-2-5": {
        who: "mat-kadir",
        arrive: [
          stage("A rope is strung across the yard. Forty stoppered bottles stand in rows, each chalked FAILED, and none has initials in the wax. The still is cold, with a crack at one seal."),
          says("mat-kadir", "chem-2.5-g16"),
          stage("He lowers two graphite rods into a fresh bottle. The bell on his bench set stays silent. He chalks FAILED on the bottle and stoppers it."),
          says("rote", "chem-2.5-g19", SUPP),
          aside("Forty bottles. The clinic wanted forty. What is it they've failed at?")
        ],
        fogWhy: [
          says("mat-kadir", "chem-2.5-g16"),
          saysBecause("mat-kadir", "chem-2.5-g16"),
          stage("He chalks another bottle and sets it in the row, square to the others. He does not initial it.")
        ],
        cleared: [
          stage("The bird on the still-head goes flat. Mat Kadir looks down forty bottles of his own chalk."),
          mat("Batch nineteen to batch fifty-eight. By rights a silent bell is a pass. I have failed forty passes."),
          stage("He rubs out FAILED forty times, chalks PASSED, and scratches A.K. into the wax of every stopper."),
          mat("There is no line in the print for a cracked seal. So I shut the house and waited for one."),
          stage("The page from here has the printed line on why the brine is heated. In the margin beside it, in pencil, is what to do when a still cracks."),
          stage("The seal is packed with clay and the still relit. A wisp of steam comes off the still-head."),
          mat("And that is steam, which is water. I had this yard roped off against hydrogen.", SUPP),
          mat("Forty for the clinic, three weeks late, and carry them level, please.")
        ],
        talk: [
          mat("Batch sixty: passed, initialled. I should like that written somewhere other than on the bottle."),
          mat("Salmah comes on Thursdays for stoppers. If a thing has to go down to the jetty, it goes with her.")
        ],
        mastered: [
          mat("Batch sixty-one, one bottle. Take it down to the jetty, please, for the kettle there."),
          stage("He does not say whose kettle. The initials are already in the wax."),
          mat("Why does the kopi at that stall taste of the tin? By rights it is the water. I should like to know.")
        ],
        why: [
          { q: "Ask why a silent bell is a pass", tier: "core", a: [
            mat("Water is a simple molecular compound: small molecules, covalent bonds. Such compounds are poor conductors of electricity."),
            stage("He dips the rods in a bottle. Nothing. He dips them in a cup of brine and the bell rings."),
            mat("Pure water, silence, and salt dissolved in it, the bell. So silence is the pass, and I had it the wrong way round for forty bottles."),
            mat("By rights the reason is this: pure water is neutral molecules, with no ions and no free electrons in it, so nothing carries the charge.", SUPP)
          ] },
          { q: "Ask why the steam is nothing to rope off", tier: "core", a: [
            mat("What comes off the still is steam, and steam is water. Boiling is a change of state. Nothing new is made."),
            stage("He holds a cold plate in the steam. Drops run down it."),
            mat("Simple molecular compounds have low melting points and low boiling points. Water boils at one hundred degrees, which is why a small fire runs this house."),
            mat("Boiling overcomes the weak forces between one molecule and the next, and the strong covalent bonds inside each molecule do not break.", SUPP)
          ] }
        ]
      },

      /* ---------------------------------------------------------------- 2.6 the Sluice Winch ---- */
      "saltworks-2-6": {
        who: "colm-shand",
        arrive: [
          stage("The winch drum is rusted still, and its chain hangs slack to a gate stuck half open. A lanky fitter with a cocoa tin under one arm is speaking in clean, finished sentences. Anyone on the Works will tell you he has never finished one before."),
          says("colm-shand", "chem-2.6-g16"),
          print("colm-shand", "Winding gear is inspected at each spring tide and a note is made in the gear book. Good morning."),
          says("rote", "chem-2.6-g19", SUPP),
          aside("That gate's been half open three weeks. I can hear the water going through it at night.")
        ],
        fogWhy: [
          says("colm-shand", "chem-2.6-g16"),
          saysBecause("colm-shand", "chem-2.6-g16"),
          stage("He says it beautifully, wipes the bare gear with a clean rag, and makes a note in the gear book.")
        ],
        cleared: [
          stage("The bird on the crank goes flat. Colm Shand stops in the middle of a sentence, the first he has left unfinished in three weeks."),
          colm("The graphite, off the gear. That was, so. That was me."),
          stage("He opens the cocoa tin. The scrapings are all in it, and two grey rods. He has never thrown a thing away in his life."),
          stage("The drum takes a dark band of graphite, the chain comes taut, and the winch turns."),
          stage("The sand goes back under the firebox.", SUPP),
          stage("The rods go back in the cistern. On the next tide the brine reaches them and the bell rings, twice: the first sound on the Works in three weeks that is not somebody reciting. Bern Rozario stops telling people whose fault it was."),
          colm("Gate moves now. Could shut it. In theory."),
          stage("Nobody shuts it. Nobody is sure they should, and for a while they all stand there not being sure.")
        ],
        talk: [
          colm("The bell, I said battery. It wasn't the, um. It was the rods, so."),
          colm("Ada says ask before the gate gear. So I ask. Then I do what I was, in theory, going to.")
        ],
        mastered: [
          colm("Why's it, um, the drum. Wears on the seaward side only, same chain, same load. So."),
          stage("He has gone to lie underneath it with a lamp."),
          ada("One tide, Shand. Bring them back.", { after: "chorus:2" }),
          stage("The gate key ring is on Colm's belt. He keeps touching it to check.", { after: "chorus:2" })
        ],
        why: [
          { q: "Ask why graphite goes on the gear", tier: "core", a: [
            colm("Graphite, it's, layers. Flat ones, and the bonds, no. Start again."),
            stage("He wipes his hands down his front and has another go."),
            colm("In a layer the covalent bonds are strong. Between the layers, weak forces. So the layers slide over each other, shh, shh, and that's a lubricant."),
            raman("Last week he said it in one go. Last week he was wrong, mind. Eat this, Colm.")
          ] },
          { q: "Ask why the bell's rods have to be graphite", tier: "core", a: [
            colm("Wood doesn't, um. Conduct. Graphite does."),
            stage("He draws a hexagon in the grease on the drum with one finger, and then three more round it."),
            colm("Each carbon's bonded to three others, so there's one electron over, delocalised. They're free to move, so they carry the charge. Rods, circuit, ding.")
          ] },
          { q: "Ask why the sand bed went back under the firebox", tier: "supplement", a: [
            colm("Sand's mostly silicon(IV) oxide. Giant covalent, like, um, diamond. Not like graphite."),
            stage("He picks up a pinch of it and tries to crush it between two spanners. It scratches the spanners."),
            colm("Every atom held by strong covalent bonds. So it's very hard, and it doesn't conduct. Doesn't melt till about seventeen hundred degrees."),
            stage("He dug the bed out himself. He shovels it back in himself and waves you off.")
          ] }
        ]
      },

      /* ---------------------------------------------------------------- 2.7 the Coppersmith's --- */
      "saltworks-2-7": {
        who: "rhona-flett",
        tier: "supplement",
        arrive: [
          stage("The forge is cold. A thick cast lump of copper sits on the bench outside, where a condenser coil should be. The hammer is in her belt loop and it stays there."),
          says("rhona-flett", "chem-2.7-g14"),
          says("rote", "chem-2.7-g16"),
          stage("She shifts the lump with two fingers, the way you would move a full cup. She does not tap it."),
          aside("The still's been making half what it did. Is that lump the reason?")
        ],
        fogWhy: [
          says("rhona-flett", "chem-2.7-g14"),
          saysBecause("rhona-flett", "chem-2.7-g14"),
          stage("She wishes you good morning and goes back to sweeping round the anvil, keeping well clear of it.")
        ],
        cleared: [
          stage("Both birds go flat. Rhona Flett raps the cast lump with a knuckle and listens."),
          rhona("Dull. I cast a condenser like a doorstop. Don't tell my father."),
          stage("She takes the hammer out of the loop and holds it out to you, handle first."),
          rhona("Hit it. Harder. See, it moves, and it's still one piece."),
          stage("By evening a coil of drawn copper tube hangs on the door hook. With it fitted, the still makes twice what it did."),
          rhona("Sound. Now I'll run a wire to the sluice house for a second bell. Ada can add it to what she owes me for the bushes.")
        ],
        talk: [
          rhona("Tap it. Hear that? Sound."),
          rhona("Nell's left her clogs on my stairs again. Tell her. She'll bet you a fare she didn't.")
        ],
        mastered: [
          rhona("Wire's up, forty yards, drawn thin, not a break in it. The bill's gone to Ada with the other one."),
          rhona("My father says drawn wire goes stiff until you warm it on account of getting tired, and that's not a reason."),
          stage("She puts a length of it in the fire to see.")
        ],
        why: [
          { q: "Ask why copper bends and doesn't break", tier: "supplement", a: [
            rhona("Copper's layers of positive ions in a sea of delocalised electrons. The bond is the attraction between the two, and it's strong."),
            stage("She lays one hand flat on the other and slides it."),
            rhona("Hit it and a layer slides. The electrons go on holding it wherever it stops, so it changes shape and stays whole. Shift a layer in a salt crystal and like charges line up, repel, and it's in bits.")
          ] },
          { q: "Ask why the bell wire is copper", tier: "supplement", a: [
            rhona("Same electrons. They're free to move through the whole lattice, so they carry a current."),
            stage("She hands you the hammer again, out of habit."),
            rhona("And it draws. Layers slide, the bonding holds, so I can pull it down to a wire and it won't snap: that's ductile. Malleable is the hammer.")
          ] }
        ]
      }
    },

    /* ================================================================== barks ==================== */
    barks: {
      "tam.wrong": [
        "Read the note. I'll wait.",
        "Not that. What does it say underneath?",
        "Go on, read it. It's shorter than a tally book.",
        "It'll come round again. Have the reason ready.",
        "Wrong's fine. Wrong and not reading the note isn't.",
        "No hurry. Tide's not back till six. Read it.",
        "Which word tripped you? Find it in the note.",
        "Don't look at the bird. Look at the note."
      ],
      "tam.low": [
        "You're starting to say it with them. Stop. Think.",
        "Slow down, {boat}. One question at a time.",
        "Careful. I can hear you reciting from here.",
        "Why, {boat}. Not what. Why.",
        "You've gone quiet. Say the reason out loud.",
        "Steady. Pick the one you could explain to me.",
        "Mud's to your knees. Stand on something you know."
      ],
      "tam.unfold": [
        "There it goes. What's in the margin?",
        "Flat. Bring that one back dry.",
        "One less. Read me the small writing later.",
        "That's a page. Mind the corners.",
        "It's stopped talking. I prefer it.",
        "Put it between the boards before the wind has it.",
        "Print and pencil. Keep both."
      ],
      "tam.loss": [
        "Back to the boat. Kettle's on. Then again.",
        "You were reciting. Come and be asked properly.",
        "Wade back. Nothing's lost but dry trousers.",
        "That's the fog talking. Come here, I'll ask it again.",
        "Enough. Sit down. Read the notes, then go back.",
        "It got you saying it. It happens. Back you come.",
        "Come in. The pages you've got are still yours."
      ],
      "tam.win": [
        "That's written down.",
        "Quiet over there now. Can you hear it?",
        "That's that one. How does the place look?",
        "They've stopped. Go and see who's blinking.",
        "Hm. Quicker than the last. I timed it.",
        "It's in the book. What time is it? Next.",
        "Come back when you've seen what changed."
      ],
      "rote.frame": [
        "The bird says its sentence again. Same words, same voice.",
        "It recites. It has not changed a syllable.",
        "The same line, as if read off a label.",
        "It opens its beak and the print comes out.",
        "Again. It does not seem to know it has said this before.",
        "It says it to the rake, the rail and you, in that order."
      ],
      "rote.chorus-frame": [
        "Every sheet in the stack, a beat apart.",
        "The stack recites, top sheet first.",
        "All of them now, like a class reading off a board.",
        "One sentence starts before the last has finished."
      ],
      "rote.sound": ["Tck.", "Krr.", "Tck-tck.", "Krr-krr."],
      "rote.hit-sound": ["Fft.", "Flp.", "Crk."],
      "rote.unfold-sound": ["Shff.", "Fwap."],
      "crew.plank": ["Plank's found the firm bit. Stand where it's looking."],
      "crew.inspector": ["The kingfisher's marked which page that's off. Don't ask me how."],
      "crew.hoy": ["It looked at the claw. Everybody looks at the claw."],
      "crew.the-usual": ["The Usual's brought you something. It was somebody's."],
      "crew.lodger": ["Lodger's dragged that one straight back. Mind your feet."],
      "crew.old-hat": ["Old Hat was sat where it meant to land."]
    },

    /* ================================================================== the two Choruses ========= */
    chorus: {
      "saltworks-chorus-1": {
        before: [
          stage("The Boiling House. A stack of paper sheets sits on the chimney like a badly made nest, and the smoke comes out thick and black round it. Every sheet is reciting, a beat apart."),
          recite("rote", ["chem-1.1-g15", "chem-1.2-g11"], SLIP["chem-1.1-g15"] + " " + SLIP["chem-1.2-g11"]),
          stage("Inside, the stokers are boiling thin brine straight off the launder. The coal stack is down a third since morning."),
          nell("Right, I told them the pans are open again. They said good afternoon. All of them, at the same time."),
          aside("A stack of them. They'll take turns and then go all together. Have your reasons in order, {boat}.")
        ],
        phases: [
          { at: "refrain", lines: [
            stage("The stack shuffles itself. The same sentences come round again, faster."),
            aside("It's stopped listening and started telling. Which part of each one is wrong?")
          ] },
          { at: "last", lines: [
            stage("One sheet is left on the chimney. It is ruled like a log: the boiling house's own, with a line each for ice, water and steam."),
            aside("That's a log page. A line at a time, {boat}. What goes on the first?")
          ] }
        ],
        after: [
          stage("The stack comes off the chimney a sheet at a time and lies flat on the cinders. The smoke thins to one line."),
          stage("The stokers rake the fire down and go to fetch thick brine from the pans, to finish what the sun started, as on any other day."),
          stage("The tide is dropping. The creek goes from water to mud, and a line of duckboards shows across it. On the far bank there are roofs."),
          nell("Right. That horn started and then the fog came, not the other way round, I was listening. So somebody's doing it, though."),
          stage("She looks at Tam's stick, and then at Tam."),
          nell("And it's out past the Lighthouse, and that's where your sister is. Is it her? Fares say it's her."),
          tam("Yes."),
          stage("He looks at his watch."),
          tam("What time does the creek dry?"),
          nell("Quarter to six, dry enough to walk. You're not going over, though, not on that leg. Ferry is."),
          tam("{boat}'s going. I'll be on the boards at quarter to.")
        ]
      },

      "saltworks-chorus-2": {
        before: [
          stage("The Sluice House, black, on piles over the head of the Long Sluice. The largest Rote on the island sits on the roof, as wide as the ridge, wings folded over the eaves."),
          stage("Inside, Ada Quoy stands at the gate wheel with both gloved hands on it. She has stood there three weeks. A bill for brass bushes is wedged in the spokes, where Rhona Flett left it."),
          print("ada-quoy", "Gate to three boards at first flood. Gate to five boards at half flood. Gate to one board at the top of the tide."),
          stage("It is nearly her own voice. The gate cannot hear it, and until this morning the gate could not move."),
          aside("That's the foreman. Three weeks on one wheel. Start with the roof, {boat}.")
        ],
        phases: [
          { at: "refrain", lines: [
            stage("The big sheet lifts its wings off the eaves. Every sentence on the Works comes out of it at once."),
            aside("All of them together now. One at a time, {boat}. What's wrong with the first?")
          ] },
          { at: "last", lines: [
            stage("It folds down to a single page. Sodium chloride, the island's own, set out in parts."),
            aside("Salt. You've carried sixty sacks of it. How is it held together?")
          ] }
        ],
        after: [
          stage("The big sheet slides off the roof in one piece and lies flat on the bank. Ada Quoy takes her hands off the wheel. The gloves stay curled."),
          ada("Floor's lit, bell's ringing, winch is greased. Who did that?"),
          stage("Colm Shand points at you with a spanner."),
          ada("{boat}. Held the ferry three weeks for my salt. Noted."),
          stage("She looks down between the floorboards at the water going under them."),
          ada("I dug this sluice the winter before the flood. Twice the pans, twice the salt, and what it did to the flat I never asked. Right."),
          stage("Outside, the tide has gone out further than you have ever seen it. A dark, hard-edged channel runs across the mud, straight from the gate to a row of old posts."),
          stage("Among the flat sheets is one that is not Almanac print. It is inquiry paper, typed, signed A. Quoy. Tam reads it standing on the duckboards."),
          stage("Her sluice had been running since midwinter and nobody asked her about it. Near the bottom, a boy on her gate wall most evenings that spring, with a watch. He folds the leaf into the back of his notebook."),
          rhona("Ten years, Ada. Brass bushes."),
          ada("Works' debt."),
          rhona("Yours."),
          stage("Ada takes the bill out of the spokes and puts it inside her glove."),
          ada("Clinic's order goes today. You're carrying it. Keep Binnie off the scales.")
        ]
      }
    },

    /* ================================================================== the hook (beat A) ======== */
    hook: [
      stage("The jetty, evening. The clinic's order is stacked by the steps: sixty sacks, and forty bottles with initials in the wax."),
      nell("Right, I make it five fares now. Don't say anything, you never do. Have a salt twist."),
      stage("The horn sounds from out past the Lighthouse. One long note. Every paper bird left on the island turns to face it."),
      stage("At the ferry, somebody has retied your mooring line. The Almanac's hitch, perfect, and this time it is round the bollard."),
      stage("Wat Tulloch looks at it for a long time."),
      wat("Nine. I don't know whose that is, hand. It isn't yours."),
      stage("On the bow rail sits a paper bird that does not recite. It is folded by hand from a blank sheet, and there is writing inside."),
      mk("odile-marrow", "I am well and hope you are the same. The Horn is in good order. It cannot happen again now. There is no need to come out.", { written: true }),
      tam("Same letter as every month. She's changed one line.", { choices: [
        { label: "Ask which", next: [tam("Ten to seven. We've lost the light for the bottles.")] },
        { label: "Wait", next: [stage("He does not say which.")] }
      ] }),
      stage("He takes the return ticket out of his notebook. Behind it you can see eleven used stubs. He looks at the stacked sacks."),
      tam("Clinic first."),
      stage("He puts the ticket back."),
      mk("card", "Low water. Two districts dry, ten still under the sea.")
    ],

    /* ================================================================== the jetty hub ============ */
    hub: {

      /* ------------------------------------------------ Auntie Geok at the Hatch ---------------- */
      geok: {
        fogged: {
          greet: [
            print("auntie-geok", "Prices are as marked. Good afternoon."),
            print("auntie-geok", "Oilskin: wash cold, hang in shade. Straw: do not wash.")
          ],
          buy: [
            print("auntie-geok", "Paid. Goods are not returned once worn.")
          ],
          cannot: [
            print("auntie-geok", "Prices are as marked.")
          ],
          tryOn: [
            print("auntie-geok", "The mirror is on the door. Goods tried on are hung back on the peg."),
            stage("She looks at you in it and says nothing at all. Regulars find this alarming.")
          ]
        },
        clear: {
          greet: [
            geok("{boat} ah. Come, look. Looking is free."),
            geok("Eh, {boat}. New straw came on the market boat. Look first, talk after."),
            geok("Still wearing that. Can. I'm not saying anything."),
            geok("You again. Good. Stand in the light, I want to see how the last one is lasting.")
          ],
          buy: [
            geok("Can. Wear it out of the hut. The old one I keep in the chest for you."),
            geok("Sold, {boat} ah. I remember what you took last time. This is better."),
            geok("Take. Don't fold it wet."),
            geok("Good. That one was waiting for somebody who walks in mud.")
          ],
          cannot: [
            geok("Not today. Never mind, it keeps."),
            geok("Leave it. I put it at the back so Bern Rozario doesn't sit on it."),
            geok("It stays on the peg. Nobody else here is your size.")
          ],
          tryOn: [
            geok("Turn round. Other way. Can."),
            geok("Cannot. Take it off. No, the hat is fine, it's the rest."),
            geok("That colour Mr Pell will name for you for ten minutes. On you, can."),
            geok("Too big. You will grow or it will shrink, one of the two."),
            geok("With mud to the knee everything matches. Take or don't take.")
          ]
        },
        talk: [
          { after: "chorus:1", lines: [
            geok("This afternoon I had no opinion about a hat. Forty years, first time. Kit would write it down.")
          ] },
          { after: "stop:2.4", lines: [
            geok("Bern Rozario says next tide. I wrote the date. I have eleven dates.")
          ] },
          { after: "stop:2.1", lines: [
            geok("My grandson Kit reads every label in the store. Good. One day he reads a book and gets out of that coat.")
          ] },
          { after: "chorus:1", lines: [
            geok("Rubber ferrule, one, for your passenger's stick. I keep them in. He doesn't ask, I don't say.")
          ] },
          { after: "mastered:district-1", lines: [
            geok("There is a tin under this counter. That's all. Now you know there is a tin.")
          ] }
        ]
      },

      /* ------------------------------------------------ Salmah Daud at the crew berth ----------- */
      salmah: {
        fogged: {
          greet: [
            print("salmah-daud", "Fish scraps, two scoops at each tide. Fresh water, one dish, changed daily. Good afternoon."),
            stage("She gives you the whole feeding table and does not say one word to the animals.")
          ]
        },
        clear: {
          greet: [
            sal("Mind the net. Hold that end. Thanks."),
            sal("They've eaten. You haven't, by the look."),
            sal("Shed. Roofed, before the monsoon. I've said."),
            sal("Uncle Mat sent stoppers for the scrap jar. Don't tell Wat who from.")
          ],
          swap: [
            sal("That one? Fine. It's fed."),
            sal("Good. The other worked yesterday. Day off."),
            sal("Goes with you willingly. I watch for that.")
          ],
          nobody: [
            sal("On your own. Fine. They'll be here.")
          ]
        },
        arrivals: {
          "plank": [sal("Good afternoon, Plank. The board goes by the stove and nobody will move it. Brought its own furniture, that one, sensible.")],
          "inspector": [sal("You may have the rail, Inspector, and the view from it. Laughed when I dropped the needle. Twice.")],
          "hoy": [sal("Yes, Hoy, we have all seen you, thank you. Waved at every boat for years. Yours stopped.")],
          "the-usual": [sal("You are early, and scraps are at four, as you well know. Third day it's followed you. Doesn't do that.")],
          "lodger": [sal("Welcome aboard, and the shell is your own business. Tidied my needles, that one. Wrong order, still.")],
          "old-hat": [sal("Take all the time you need, nobody here is hurrying on your account. Right way up now. That's all it wanted.")]
        },
        talk: [
          { after: "chorus:1", lines: [
            sal("I told you the feeding table this afternoon, all of it. And nothing to them. They've not forgiven it.")
          ] },
          { after: "mastered:district-1", lines: [
            sal("They voted. Don't ask how. You passed.")
          ] }
        ]
      },

      /* ------------------------------------------------ Wat Tulloch on the jetty ---------------- */
      wat: {
        fogged: [
          print("wat-tulloch", "A line is made fast with a round turn and two half hitches, and the end is laid clear of the walkway."),
          print("wat-tulloch", "Lines are coiled with the sun and hung clear of the deck. Good afternoon."),
          stage("Your stern line is right in front of him. He does not give it a mark.")
        ],
        clear: [
          wat("That hitch of mine. A nine of a hitch, hand, and nought for where I put it. We'll not speak of it."),
          wat("Yours, there, the stern line. Six. It'll hold, and it'll take you a minute to cast off, and a minute's long with a tide running."),
          wat("Never given a ten. I've seen an eight. My sister Hester, a lamp halyard, forty years back, and she has not let it drop."),
          wat("Rope wants keeping dry and nobody on this jetty keeps it dry. Present company. Five for that coil.")
        ],
        talk: [
          { after: "mastered:district-1", lines: [
            wat("Seven, hand. Don't look at me like that. It's a seven.")
          ] },
          { after: ["mastered:2.5", "mastered:district-1"], lines: [
            stage("A bottle of distilled water stands on the jetty by the kopi stall, with A.K. scratched into the wax. Wat looks at the stopper for some time."),
            wat("Eight. For the seal."),
            stage("He fills the kettle from it.")
          ] }
        ]
      },

      /* ------------------------------------------------ other people passing through ------------ */
      jetty: [
        { id: "wat-which-number", after: "chorus:1", lines: [
          wat("I'll not speak ill, hand. A time was read out and it was the wrong time. She was careless, and that's all there is in it."),
          tam("Which number did she get wrong, Mr Tulloch?"),
          stage("Wat coils a rope that is already coiled."),
          wat("That's a four, that coil. I can do better than a four.")
        ] },
        { id: "nell-four-fares", after: "stop:2.1", lines: [
          nell("Right, I came back over on your boat and didn't pay, so that's four. I know it's four. This kueh is pandan, the green ones are better.")
        ] },
        { id: "kit-nameboard", after: "stop:2.3", lines: [
          stage("Sixty sacks come down the jetty by barrow. Kit Seah walks beside the first one with a tally slip, and stops at the ferry's bow."),
          kit("{boat}."),
          stage("He has read it off the nameboard. He reads it every time, as if it might have changed."),
          kit("Still {boat}. I checked.")
        ] },
        { id: "bern-which-number", after: "chorus:2", lines: [
          bern("Your sister, is it? Clever girl, that Keeper, and she read the wrong number off a page, bless her. Could happen to anyone."),
          tam("Which number did she misread?"),
          bern("The time. The crossing time. Everybody knows that."),
          tam("Off the table, or off the dial?"),
          stage("Bern opens his mouth. Then he looks at the sack on his shoulder as if it had asked."),
          bern("Puts me in mind of the monsoon the year I started.")
        ] }
      ],

      /* ------------------------------------------------ Tam on the boat ------------------------- */
      tam: {
        exchanges: [
          { id: "tam-start", after: "start", lines: [
            tam("I don't do mud. The stick goes in and I stay where it went. You walk, I'll ask."),
            stage("He lays the stick across his knees and looks along the jetty."),
            tam("What was the first wrong thing you saw here? Not the bird. Before the bird.", { choices: [
              { label: "Point at the hitch", next: [tam("Round nothing. He's used that bollard for forty years.")] },
              { label: "Point at the pans", next: [tam("Boarded over, in this sun. Go and ask her.")] }
            ] })
          ] },
          { id: "tam-margin", after: "stop:1.1", lines: [
            stage("Tam has the page from the Sun Pans flat on his knee."),
            tam("The print I know. She practised on me over breakfast for a year."),
            stage("He runs a thumbnail down the margin."),
            tam("The pencil I've never heard. So the birds have the print and not the pencil. What does that make a bird?", { choices: [
              { label: "Shrug", next: [tam("No. Nor me. Bring me another.")] },
              { label: "Tap the margin", next: [tam("That's what I thought. Bring me another.")] }
            ] })
          ] },
          { id: "tam-plank", after: "crew:plank", lines: [
            tam("There's a fish on a plank by my stove. I've logged it. I'm not discussing it.")
          ] },
          { id: "tam-flag", after: "stop:1.2", lines: [
            tam("Flag's up, and for once it's true."),
            tam("How long did the old man warm that vat? Roughly?", { choices: [
              { label: "Hold up one finger", next: [tam("An hour. And he only waited. Hm.")] },
              { label: "Shrug", next: [tam("Long enough, then. He'd know. Thirty years of it.")] }
            ] }),
            stage("He writes it in the notebook, under a long column of other times.")
          ] },
          { id: "tam-horn", after: "chorus:1", lines: [
            nell("Right, so somebody rows out and puts her boiler out. It's a boiler. I've put out a boiler."),
            tam("The birds that are folded stay folded. They don't need the horn to go on talking. And she'd have it lit again before you'd rowed home."),
            nell("How d'you know, though?"),
            tam("She lit the kitchen stove at ten to six every morning I can remember. I never once saw it out.")
          ] },
          { id: "tam-kopi", after: "stop:2.1", lines: [
            stage("Tam has taken over the kettle. Nobody asked him to."),
            tam("Kopi. It's had nine minutes. Is nine too many?"),
            nell("Right, that's not kopi, that's a tide mark. Did you boil it or only frighten it? Give it here, I'll drink it.")
          ] },
          { id: "tam-ledger", after: "stop:2.2", lines: [
            tam("What did Binnie have open on the counter? No, I know what. Alphabetical, and she was fourteen."),
            stage("He pours two cups of kopi that nobody asked for."),
            tam("I went to the prize-giving. I was nine. There were sandwiches, and I timed the speeches."),
            stage("He turns the watch over on its bootlace and puts it back inside the oilskin.")
          ] },
          { id: "tam-cube", after: "stop:2.4", lines: [
            stage("Tam has a salt crystal on the open notebook, and a second beside it."),
            tam("Cubes. I've been through a handful and they all are. Who decided that?", { choices: [
              { label: "Shrug", next: [tam("Then find me somebody who knows.")] },
              { label: "Point at the Works", next: [tam("Go on, then. I'll keep these two.")] }
            ] }),
            tam("The loud one says Quoy's not left the sluice house in three weeks."),
            stage("He looks across at the Sluice House roof for a while, and then at his watch.")
          ] },
          { id: "tam-bell", after: "stop:2.6", lines: [
            tam("I heard that, twice, at twenty-two minutes past."),
            tam("The gate's free and nobody's shut it. Who said to leave it?", { choices: [
              { label: "Shake your head", next: [tam("Nobody. Hm.")] },
              { label: "Shrug", next: [tam("Nobody knows. Hm.")] }
            ] }),
            stage("He writes that down too.")
          ] },
          { id: "tam-posts", after: "hook", lines: [
            stage("From the boat you can see the row of posts where the dark channel ends. Tam is looking at them, and for once not at his watch."),
            tam("Twenty of them. Ten's the low one, with the hut."),
            tam("Ask me one I can answer, {boat}.", { choices: [
              { label: "Point at the leaf", next: [tam("The foreman's statement. It says what she saw. People put down what they saw.")] },
              { label: "Point at the ticket", next: [tam("It's a return. I've only ever used the one half.")] },
              { label: "Pour the kopi", next: [tam("No. You don't ask, do you. Leave mine black.")] }
            ] })
          ] }
        ],
        idle: [
          tam("Ten past. Tide's making. Where to, {boat}?"),
          tam("Anything come back to the rail? I counted three this morning."),
          tam("Kettle's on. I've not timed it. I'm told that helps."),
          tam("What haven't you looked at twice? Start there.")
        ],
        afterLoss: [
          tam("Sit. You were saying it along with them by the end. What did the note say, in your words, not the bird's?"),
          tam("Nothing's gone. The pages are in the locker, I counted. Drink that and go back."),
          tam("You lost your footing in mud. It washes off. Which one came round twice?"),
          tam("Twenty minutes you stood in that. I'd have been reciting in five. Read the notes, then go again."),
          tam("Same birds, same sentences. They've not changed a word since you left. Go on.")
        ]
      }
    }
  };
})();
