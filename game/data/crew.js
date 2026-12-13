/* Low Water: crew  (window.LW.data.crew)
 * ------------------------------------------------------------------------------------------------
 * The animals (and two odd objects) that ride on the ferry. On the jetty hub they are drawn at the
 * pot stack (world.js hub item "jetty-crew-pen", use "crew"), which opens the choosing screen and the logbook.
 * Twenty in all, each met once, at one
 * place, for one reason to do with revising. Never bought, never caught, never worn. Design and
 * reasons: bible/10-crew.md. Text and numbers only; drawings are LW.art.crew(id).
 *
 * SHAPE
 *   LW.data.crew = {
 *     bondAt: [25, 100],          right answers given with a crew member active that add a logbook line
 *     empty: { boat, battle, logbook }      lines for a player with nobody aboard yet
 *     list: [ crewMember x20 ]    in logbook order; the logbook has 20 ruled lines, one per entry
 *   }
 *   crewMember = {
 *     id:      "plank"            lowercase-hyphen, never changes. Also the id for own(id), wear("crew", id)
 *                                 and LW.art.crew(id).
 *     name:    "Plank"            what the islanders call it
 *     species: "giant mudskipper" the real animal, or what the object is
 *     slice:   true | false       true = drawn and earnable in the first playable version.
 *                                 false = designed, hidden: its logbook line is ruled and blank, no hint.
 *     island:  "saltworks"        island or ring id, as in data/world.js: saltworks, lighthouse,
 *                                 mangrove-garden, tide-engine, floating-market, chandlers-row, boatyard,
 *                                 chart-room, barge-playhouse, signal-office, harbour, inner.
 *     where:   "..."              the one place it is met, for the logbook heading and the join card
 *     hint:    "..."              shown on its blank logbook line before it is met (slice crew only)
 *     earn:    { type, n, text }  see EARN TYPES. text is the join card, shown once when it comes aboard,
 *                                 and kept in the logbook under "How it came aboard".
 *     effect:  { type, n, text }  type is exactly one key of LW.battle.EFFECTS. n is never above the
 *                                 engine's own n. Pass { type, n } as player.effect to LW.battle.create.
 *                                 text is the one line shown in the fight when the effect does something.
 *     look:    [silhouette, detail, ink]   three lines for the art worker, silhouette first
 *     idle:    "..."              the under-one-second loop on the boat screen
 *     log:     "..."              the logbook entry. Tam keeps the log (handwriting face).
 *     bond:    ["...", "..."]     extra logbook lines added at bondAt[0] and bondAt[1]. Empty for crew
 *                                 that are not in the slice yet.
 *     fact:    "..."              a true thing about the real animal. "" where there is no real animal.
 *   }
 *
 * EARN TYPES (eight; all checked from the save, after every finished fight and on opening the boat screen)
 * Every check also needs at least one cleared stop on the crew member's own `island`, so nobody joins
 * from an island the player has never worked on. A crew member joins once: own(id) is set and stays.
 *   "stops-cleared"  n   Stops on `island` with stop(id).cleared set >= n. A win in a real stop fight
 *                        only: the ferry tutorial must not count (see bible/10-crew.md, Requests).
 *   "notes-read"     n   Stops on `island` where stop(id).notes AND stop(id).cleared are both set >= n.
 *                        notes is set by LW.state.markNotesRead when the player opens "Read the notes".
 *   "set-straight"   n   Different questions of kind "setstraight" or "spot" answered fully right at
 *                        least once, whole save: count entries of slot.q whose r >= 1 and whose question
 *                        kind is one of those two. Same question twice counts once.
 *   "days"           n   counter("crew.days") >= n. Add 1 the first time each local date that
 *                        recordAnswer is called in this slot (keep the last date in flag "crew.day").
 *                        Days need not be in a row.
 *   "strays-home"    n   counter("crew.strays-home") >= n. Add 1 when recordAnswer(q, "right") returns
 *                        settled === true or due.step >= 1, which is a stray answered right on or after
 *                        the day it was due back.
 *   "flawless"       n   counter("crew.flawless") >= n. Add 1 when a fight of kind "stop" or "chorus" is
 *                        won with result.wrong === 0 and result.partly === 0. (Not result.dryFeet: that
 *                        also needs no Footing lost, which Ask cannot manage against two Rotes.)
 *   "chorus"         n   LW.state.tide(district ids of `island`) >= n: that many Choruses beaten there.
 *   "mastered"       n   Stops on `island` with stop(id).mastered set >= n.
 *
 * OTHER KEYS THIS SYSTEM USES IN THE SAVE
 *   own(id)                      aboard
 *   wear("crew", id)             the one that comes into the next fight; unwear("crew") for nobody
 *   counter("crew.bond." + id)   right answers given while that one was active (bond; cosmetic only)
 *   flag "crew.seen." + id       the join card has been shown
 */
(function () {
  "use strict";
  window.LW = window.LW || {}; LW.data = LW.data || {};

  LW.data.crew = {
    bondAt: [25, 100],

    empty: {
      boat: "Nobody aboard yet but you and Tam.",
      battle: "No crew this fight.",
      logbook: "Twenty lines. Tam ruled them the first evening and has not said what for."
    },

    list: [
      /* ------------------------------------------------------------ the slice: six -------- */
      {
        id: "plank", name: "Plank", species: "giant mudskipper", slice: true,
        island: "saltworks", where: "The Sun Pans, on the loose duckboard beside pan one",
        hint: "There is a fish on the duckboard at the Sun Pans. It is not in any hurry.",
        earn: { type: "stops-cleared", n: 1,
          text: "You cleared the Sun Pans. The mudskipper on the loose duckboard did not get off when the board was lifted, so the board came too." },
        effect: { type: "steady", n: 1, text: "Plank shows where the mud is firm. 1 more Footing." },
        look: [
          "Silhouette: a fat tadpole shape propped up on two elbow-like front fins, head higher than tail, lying along a short length of duckboard. The plank is always drawn with it.",
          "Two round eyes set close together on the very top of the head like a pair of rivets, and a wide flat frown of a mouth.",
          "Mud brown body, one thick ink stripe from eye to tail, a white belly line. Three ink dots of wet on the plank."
        ],
        idle: "Blinks by pulling both eyes down into its head and popping them back up.",
        log: "Sun Pans, ten past four by my watch. A mudskipper was sitting on the loose duckboard and went on sitting on it while the board was carried to the boat. The board is by the stove now. It is a fish and it has not been in the water all day.",
        bond: [
          "It moves along the plank as the sun does. I have marked the plank in quarter hours and it is not far out.",
          "Slid off the plank today, crossed the deck on its elbows, looked at your Almanac boards and went back. First time it has left the plank for anything."
        ],
        fact: "A mudskipper is a fish that spends most of low tide out of the water. It breathes through its wet skin and the lining of its mouth, and keeps water in its gill chambers. The giant mudskipper grows to about 27 cm."
      },
      {
        id: "inspector", name: "Inspector", species: "collared kingfisher", slice: true,
        island: "saltworks", where: "The Pans, on the stay wire of the boiling house chimney",
        hint: "Something on the boiling house chimney wire laughs when people drop things.",
        earn: { type: "notes-read", n: 2,
          text: "You have read the notes at two stops and cleared both. The kingfisher that watches the Pans from the chimney wire has moved to the ferry rail, where the view of you is better." },
        effect: { type: "lesson-tag", text: "Inspector can see where this one comes from. The stop and the point are marked on the question." },
        look: [
          "Silhouette: an upright bird with a head too big for it, a heavy dagger bill as long as the head, and a short square tail. Perched, never flying.",
          "A broad white collar right round the neck and a white front. A dark line through the eye. Head tilted to look down at something.",
          "Back, wings and cap in sea green (standing in for its blue-green). Bill and feet ink. White is the Rote white."
        ],
        idle: "Tilts its head sharply to one side, holds it, snaps it level again.",
        log: "It laughs. Four or five notes, kek kek kek, whenever anybody on the Pans drops something. It watched you read the board at two stops from start to finish, then came down to the rail. I think it wants to see how this comes out.",
        bond: [
          "It looks at every question before you do. It cannot read. I checked, by holding the page upside down, and it looked just as satisfied.",
          "Brought a crab aboard, beat it on the rail eleven times and ate it facing you. I take that as approval."
        ],
        fact: "The collared kingfisher is the common kingfisher of mangroves and coasts in Singapore. It eats more crabs, lizards and insects than fish, and beats a crab against its perch before swallowing it."
      },
      {
        id: "hoy", name: "Hoy", species: "fiddler crab (male)", slice: true,
        island: "saltworks", where: "The creek bank on the Pans side, below the boiling house",
        hint: "Something small on the creek bank keeps waving at the ferry.",
        earn: { type: "set-straight", n: 10,
          text: "Ten different Rotes set straight. The crab on the creek bank has waved at this ferry every low tide for years. This time somebody waved back, and it climbed the mooring rope." },
        effect: { type: "first-hit", n: 2, text: "Hoy waves the big claw and the Rote looks round. 2 extra Hold off." },
        look: [
          "Silhouette: a small square crab holding one claw as big as its own body up and out to the side, like an arm raised to hail a boat. The other claw is tiny.",
          "Two eyes on tall thin stalks that stand straight up from the front edge of the shell.",
          "Big claw lamp orange with a white tip. Body mud brown. Thick ink outline, four short legs a side."
        ],
        idle: "Lifts the big claw up and over in one slow wave, then lowers it.",
        log: "Creek bank, Pans side. One of them has waved at this boat every low tide I can remember and nobody has ever stopped for it. You set ten of the birds straight and it took that as a yes. I am told the claw is for show. It is a lot of claw for show.",
        bond: [
          "It waves at Rotes and at the kettle. It has not once waved at me. I am not hurt.",
          "Waved at a Rote today before the thing had opened its beak, and the Rote lost its place. I have stopped saying the claw is for show."
        ],
        fact: "Only the male fiddler crab has the big claw, and it can be a third or more of his weight. He cannot feed with it. He eats with the small claw and waves the big one to attract females and warn off other males."
      },
      {
        id: "the-usual", name: "The Usual", species: "smooth-coated otter", slice: true,
        island: "saltworks", where: "The Saltworks jetty, asleep on the coiled mooring rope",
        hint: "The coil of rope on the jetty has a dent in it the size of an otter.",
        earn: { type: "days", n: 3,
          text: "Third different day you have come down to the boat and answered something. The otter that sleeps on the jetty rope got in without being asked." },
        effect: { type: "glean", n: 2, text: "The Usual came back with something. 2 extra crumbs for this win." },
        look: [
          "Silhouette: a long low body with a thick tail that tapers to a flat paddle, short legs and a blunt round head. Drawn curled on a coil of rope with the tail hanging over the edge.",
          "Small ears set low, a wide whiskered muzzle, webbed front paws folded under the chin.",
          "Mud brown coat, flat, with a paper-coloured chin and throat. Three short ink drip marks under the chin, because it is always wet."
        ],
        idle: "Lifts its head, sniffs twice, puts its head back down.",
        log: "Wat has always called it The Usual. It turns up at the same hour every day and expects the same thing, which is whatever fell off the fish cart. Third day you were here, it was here, and it got into the boat as if that had been arranged. The rope smells of mackerel now.",
        bond: [
          "Goes over the side during a fight and is back before the end with something in its mouth. Twice a fish. Once a crumb tin. I have not asked whose.",
          "It was waiting on the jetty before either of us this morning. It looked at my watch."
        ],
        fact: "Smooth-coated otters live and hunt in family groups, and will drive fish into the shallows together. They are the largest otters in South-east Asia and the ones seen in Singapore's rivers and reservoirs."
      },
      {
        id: "lodger", name: "Lodger", species: "orange-striped hermit crab", slice: true,
        island: "saltworks", where: "The Saltworks jetty, on the low-tide steps",
        hint: "A shell on the jetty steps is never on the same step twice.",
        earn: { type: "strays-home", n: 3,
          text: "Three strays answered right on the day they came back. A hermit crab on the jetty steps had watched each one turn up and get dealt with. It has moved in under the stern bench." },
        effect: { type: "soon", n: 1, text: "Lodger does not let things lie. The one you missed is back after one question, not two." },
        look: [
          "Silhouette: a pointed spiral whelk shell, tilted, sitting on a cluster of legs, with two claws out in front. The shell has a chip out of its lip.",
          "Two eyes on short stalks looking out from under the shell's lip.",
          "Legs and claws striped lengthwise in lamp orange and ink. Shell paper colour with two mud brown bands."
        ],
        idle: "Pulls right into its shell, waits, comes back out legs first.",
        log: "Lives in somebody else's shell under the stern bench and pays nothing. Came aboard the day you settled the third stray. Anything dropped on deck it drags back to where it was dropped. It has been right about where that was every time so far.",
        bond: [
          "Tried the kettle lid for size and gave it back. Still in the chipped shell.",
          "New shell this morning, no chip. The old one was left on your Almanac boards, lip upward. I have left it there."
        ],
        fact: "A hermit crab does not grow its own shell. Its soft, coiled abdomen fits inside an empty sea snail shell, and it has to find a bigger one each time it outgrows the old one."
      },
      {
        id: "old-hat", name: "Old Hat", species: "mangrove horseshoe crab", slice: true,
        island: "saltworks", where: "The Long Sluice channel, on the mud the tide uncovers after the Sluice House",
        hint: "Nobody has seen the bottom of the Long Sluice channel in years. Something lives down there.",
        earn: { type: "chorus", n: 2,
          text: "You beat the Chorus on the Sluice House. The tide went out further than anyone had seen and left a horseshoe crab on its back in the channel. You turned it over. It followed you to the jetty, slowly." },
        effect: { type: "shield", n: 1, text: "Old Hat was in the way. That wrong answer costs no Footing." },
        look: [
          "Silhouette, seen from above: a smooth horseshoe-shaped dome like an upturned bowl, a smaller spiny plate hinged behind it, and a long straight tail spike. No legs showing.",
          "One ridge line down the middle of the dome and two short ink ticks for the side eyes. Two barnacles on the shell.",
          "Mud brown all over, flat, with a thick ink outline. The barnacles are Rote white."
        ],
        idle: "The tail spike swings slowly to one side, then back to the other.",
        log: "Found upside down in the scour channel when the water went out, legs going. You turned it over, which was all it wanted, and it came to the jetty anyway. That took most of an hour. I timed it. Its kind is older than the Almanac by a long way and has never read a word of it.",
        bond: [
          "Sits in the bilge exactly where a foot goes. Everyone has now stepped on it once. Nobody has stepped on it twice.",
          "A Rote landed on it today, took it for a stone and began to recite. Old Hat walked off with the bird still on its back. The bird did not finish the sentence."
        ],
        fact: "Horseshoe crabs are not crabs. Their nearest relatives are spiders and scorpions, and their blood is blue because it carries oxygen with copper, not iron. Animals much like them were alive more than 400 million years ago. The tail is for steering and for flipping back over. It does not sting."
      },

      /* ------------------------------------------------------------ later: fourteen ------- */
      {
        id: "stoop", name: "Stoop", species: "striated heron", slice: false,
        island: "saltworks", where: "The Saltworks, a sluice post in the outer pans (a later district)",
        hint: "",
        earn: { type: "flawless", n: 3,
          text: "Three fights won without one wrong answer. The heron on the sluice post, which has not moved for anybody, stepped onto the bow." },
        effect: { type: "streak", n: 1, text: "Stoop has not blinked. Third right answer in a row: 1 extra Hold off." },
        look: [
          "Silhouette: a small hunched heron with no neck showing, body held level, long bill pointing down at the water.",
          "A flat dark cap that ends in a short crest at the back of the head, and a round staring eye.",
          "Fog grey body, ink cap, legs lamp orange. Wing feathers drawn as five overlapping scallops."
        ],
        idle: "Shifts its weight from one foot to the other without moving its head.",
        log: "Stood on the same sluice post for nine days that I counted. It waited for you to stop making mistakes, and when you managed three fights clean it came down. It has not made a sound yet.",
        bond: [],
        fact: "Striated herons have been seen dropping an insect, a feather or a piece of bread onto the water and catching the fish that come up to look at it."
      },
      {
        id: "tsk", name: "Tsk", species: "common house gecko", slice: false,
        island: "lighthouse", where: "The Lighthouse, on the lamp room wall beside the lens",
        hint: "",
        earn: { type: "notes-read", n: 4,
          text: "Notes read at four stops on the Lighthouse, and all four cleared. The gecko from the lamp room wall was found in the ferry's lamp when you got back." },
        effect: { type: "page-turner", text: "Tsk is sitting on the page you want. The Almanac page is linked under the explanation." },
        look: [
          "Silhouette: a small flat lizard seen from above, body in an S-bend, four legs spread wide, each toe ending in a round pad.",
          "A big head with large lidless eyes and a tail slightly thicker in the middle.",
          "Paper colour with a fog grey line down the back, so pale it nearly matches what it sits on. Ink outline, ink pupils as upright slits."
        ],
        idle: "Runs three steps up the wall and freezes.",
        log: "Makes a noise like somebody disapproving, six or seven times, usually just after I have said something. It lives inside the ferry lamp and eats what comes to the light.",
        bond: [],
        fact: "House geckos hunt the insects that come to lamps at night. Their toes grip with a great many tiny hairs, not suction or glue. A tail that gets grabbed breaks off and grows back."
      },
      {
        id: "spit", name: "Spit", species: "banded archerfish", slice: false,
        island: "mangrove-garden", where: "The Mangrove Garden, under the nursery boardwalk",
        hint: "",
        earn: { type: "set-straight", n: 40,
          text: "Forty different Rotes set straight. Something under the nursery boardwalk shot a paper bird clean off the rail, and then swam after the ferry." },
        effect: { type: "first-hit", n: 2, text: "Spit got there first. The Rote is wet through: 2 extra Hold off." },
        look: [
          "Silhouette: a deep flat-sided fish, pointed at the front, with a straight line from snout to back fin and the back fin set far back near the tail. Drawn in a bucket, snout at the surface.",
          "A large eye near the top of the head and an upturned mouth.",
          "Rote white body with four or five broad ink bands down the upper half. A thin line of water leaving the mouth, drawn as three dashes."
        ],
        idle: "Tips its snout up to the surface and sinks back.",
        log: "Travels in the bailing bucket, which it regards as its own. It has hit the kettle and my notebook from about a metre and a quarter. It has not missed yet.",
        bond: [],
        fact: "An archerfish knocks insects off overhanging leaves with a jet of water from its mouth, from a metre or more away. It aims from under the surface, so it has to allow for the way light bends where air meets water."
      },
      {
        id: "knuckles", name: "Knuckles", species: "snapping shrimp", slice: false,
        island: "tide-engine", where: "The Tide Engine, in the mud under the card room floor",
        hint: "",
        earn: { type: "chorus", n: 1,
          text: "You beat the first Chorus on the Tide Engine. With the Engine quiet for once, everyone could hear the cracking under the floor. It was in the boat's bilge by evening." },
        effect: { type: "streak", n: 1, text: "Knuckles cracks. Third right answer in a row: 1 extra Hold off." },
        look: [
          "Silhouette: a small shrimp with one claw swollen to nearly half the length of its body, held out in front like a boxing glove. The other claw is thin.",
          "Two long feelers swept back over the body, a fanned tail, tiny eyes.",
          "Sea green body with an ink outline, big claw lamp orange. A small ink starburst at the claw tip when it snaps."
        ],
        idle: "The big claw cocks open, then snaps shut.",
        log: "You will not see it. You will hear it: one crack from the bilge, like a knuckle, whenever things are going well. The operators thought for years it was the Engine.",
        bond: [],
        fact: "A snapping shrimp shuts its big claw so fast that it shoots out a jet of water and leaves a bubble behind. The crack is the bubble collapsing, not the claw closing, and it is enough to stun a small fish."
      },
      {
        id: "short-change", name: "Short Change", species: "kampong cat", slice: false,
        island: "floating-market", where: "The Floating Market, under the fishwife's stall",
        hint: "",
        earn: { type: "days", n: 7,
          text: "Seven different days at the boat. The market cat has checked the ferry each of those days and found somebody in it. Today it stayed." },
        effect: { type: "glean", n: 2, text: "Short Change found these somewhere. 2 extra crumbs for this win." },
        look: [
          "Silhouette: a lean, long-legged cat sitting upright, with a tail that stops short in a kinked stub.",
          "Large ears, a narrow face, one ear with a nick out of the edge.",
          "Paper colour with mud brown patches on the back and one over an eye. Ink outline, eyes left as plain slits."
        ],
        idle: "The stub of a tail twitches twice.",
        log: "Belongs to nobody at the Market and is fed by all of them. It weighs up every fish that goes past. Sleeps on the salt sacks and will not be told.",
        bond: [],
        fact: "Many street cats in South-east Asia have short, kinked or bobbed tails. It is inherited, not an injury."
      },
      {
        id: "bailiff", name: "Bailiff", species: "Malayan water monitor", slice: false,
        island: "chandlers-row", where: "Chandlers' Row, on the rope chandler's back step",
        hint: "",
        earn: { type: "chorus", n: 2,
          text: "Two Choruses beaten on Chandlers' Row. The big lizard that had lain on the rope chandler's back step all through his troubles got up, walked down the Row and into the water beside the ferry." },
        effect: { type: "shield", n: 1, text: "Bailiff was lying across the way. That wrong answer costs no Footing." },
        look: [
          "Silhouette: a long heavy lizard lying flat, legs splayed, with a tail longer than the rest of it and a narrow snout.",
          "A forked tongue out, loose folds of skin at the neck, long curved claws.",
          "Ink body with rows of small paper-coloured dots across the back. Tongue lamp orange."
        ],
        idle: "The forked tongue flicks out and back.",
        log: "The Row calls it the Bailiff because it turns up wherever money is owed and lies on the step till something is done. It swims behind the boat. It is one metre seventy-six, nose to tail. I measured while it slept.",
        bond: [],
        fact: "The Malayan water monitor is one of the largest lizards in the world, often 1.5 to 2 metres long. It swims with its tail, smells with its forked tongue and eats almost anything, including what is already dead."
      },
      {
        id: "passenger", name: "Passenger", species: "acorn barnacle", slice: false,
        island: "boatyard", where: "The Boatyard slip, on the ferry's own hull",
        hint: "",
        earn: { type: "stops-cleared", n: 3,
          text: "Three stops cleared at the Boatyard. The ferry was hauled out for a scrape. The shipwright cleaned the whole hull and left one barnacle. He said it had been aboard longer than you." },
        effect: { type: "steady", n: 1, text: "Passenger is holding on. 1 more Footing." },
        look: [
          "Silhouette: a small flat-topped cone, like a volcano, stuck to a plank.",
          "Six overlapping wall plates with ridges, and a diamond-shaped opening at the top with a fan of feathery legs coming out.",
          "Rote white cone, ink ridges, legs mud brown. Drawn on a square of hull planking in sea green."
        ],
        idle: "The fan of legs sweeps out of the top and pulls back in.",
        log: "Has been on this hull since before you were taken on and has never paid a fare. The shipwright left it a hand's width below the waterline, port side, and chalked a ring round it.",
        bond: [],
        fact: "A barnacle is a crustacean, a relative of crabs and prawns. As a larva it glues itself down head first, and it spends the rest of its life kicking food into its mouth with its legs."
      },
      {
        id: "dot", name: "Dot", species: "sand bubbler crab", slice: false,
        island: "chart-room", where: "The Chart Room, on the sand flat below the survey steps",
        hint: "",
        earn: { type: "mastered", n: 1,
          text: "One stop on the Chart Room is dry all the way through. On the flat below the steps, the lines of sand balls round one burrow ran straight to the ferry and stopped at the gangplank." },
        effect: { type: "lesson-tag", text: "Dot has marked where this one comes from. The stop and the point are on the question." },
        look: [
          "Silhouette: a crab the size of a thumbnail, round body, legs tucked close, beside a hole with lines of tiny balls spreading out from it.",
          "Two eyes on short stalks and both claws held up to the mouth.",
          "Body paper colour with fog grey speckles, so it almost vanishes. The sand balls are mud brown dots in six straight lines."
        ],
        idle: "Rolls one sand ball and flicks it behind.",
        log: "Lives in the sand box we keep for the fire. By the end of each low tide there are lines of sand balls across the deck, evenly spaced. The surveyors came down and measured the spacing. They would not tell me what they got.",
        bond: [],
        fact: "A sand bubbler crab sifts the sand for scraps of food and rolls what is left into a small ball. By the end of low tide the balls lie in lines spreading out from its burrow. The next tide wipes them out."
      },
      {
        id: "understudy", name: "Understudy", species: "a Rote folded from a blank endpaper", slice: false,
        island: "barge-playhouse", where: "The Barge Playhouse, the back row of the stalls",
        hint: "",
        earn: { type: "chorus", n: 1,
          text: "You beat the first Chorus on the Barge Playhouse. Every bird in the house unfolded but one. It had sat at the back through every rehearsal and never come in on a line. It is on the bow rail now." },
        effect: { type: "page-turner", text: "Understudy knows which page that was. The Almanac page is linked under the explanation." },
        look: [
          "Silhouette: the same folded paper bird as any Rote, but smaller and sitting with its head down.",
          "No print on it anywhere. The folds are slightly off, so one wing sits higher than the other.",
          "Rote white, ink fold lines only. Where other Rotes carry a line of handwriting, this one has an empty ruled line."
        ],
        idle: "Opens its beak as if to recite, and shuts it again.",
        log: "The fog copied a blank endpaper by mistake. It has nothing to recite and I think it knows. It will not unfold and there is nothing on it to set straight. Keep it away from the stove.",
        bond: [],
        fact: ""
      },
      {
        id: "blinker", name: "Blinker", species: "mangrove firefly", slice: false,
        island: "signal-office", where: "The Signal Office, the berembang tree by the telegraph pole",
        hint: "",
        earn: { type: "strays-home", n: 10,
          text: "Ten strays answered right on the day they came back. One firefly from the tree by the Signal Office has been out of step with the rest all season. It is in the ferry's spare lamp, which has no door." },
        effect: { type: "lesson-tag", text: "Blinker is over the right place. The stop and the point are marked on the question." },
        look: [
          "Silhouette: a small narrow beetle with its wing cases half open, shown inside the square frame of an unlit boat lamp.",
          "Two short feelers and a blunt tail end that is the part that lights.",
          "Ink body, tail end lamp orange as one flat block. No glow drawn: the light is just the orange being there or not."
        ],
        idle: "The orange tail block shows, goes, shows.",
        log: "The rest of its tree flash together, a few hundred of them, like one lamp. This one is half a beat late and always has been. The clerks say it is faulty. It keeps perfect time with my watch.",
        bond: [],
        fact: "Along some mangrove rivers in South-east Asia, thousands of male fireflies of one kind gather in the same trees and flash in time with each other."
      },
      {
        id: "bolster", name: "Bolster", species: "sea cucumber", slice: false,
        island: "harbour", where: "The Harbour, the seagrass under the old ferry steps",
        hint: "",
        earn: { type: "strays-home", n: 20,
          text: "Twenty strays answered right on the day they came back. The Harbour boys had been throwing the same sea cucumber back off the steps for a week. You put it in the bailing bucket." },
        effect: { type: "ebb", n: 1, text: "Bolster has pulled itself together. 1 Footing back." },
        look: [
          "Silhouette: a fat sausage shape with blunt ends, slightly bent, lying in a bucket.",
          "Rows of short soft bumps along the top and a ring of stubby feelers at one end.",
          "Mud brown with paper-coloured blotches. Ink outline drawn wobbly, since it has no firm edges."
        ],
        idle: "Shortens along its whole length and slowly lets out again.",
        log: "Does nothing. I have watched it for a quarter of an hour at a time to be sure. The Harbour children call it Bolster and are correct. It is the only one aboard that has never been in the way.",
        bond: [],
        fact: "A sea cucumber breathes by pumping water in and out of its back end. Some kinds, when attacked, throw out sticky threads or part of their own gut, and then grow it back."
      },
      {
        id: "slowcoach", name: "Slowcoach", species: "a wind-up tide clock", slice: false,
        island: "harbour", where: "The Harbour, the harbour master's rubbish crate",
        hint: "",
        earn: { type: "days", n: 14,
          text: "Fourteen different days at the boat. There was a brass clock with one hand in the harbour master's rubbish crate, thrown out as wrong. You wound it. It is on the shelf over the stove and it goes." },
        effect: { type: "soon", n: 1, text: "Slowcoach has come round already. The one you missed is back after one question, not two." },
        look: [
          "Silhouette: a round brass case the size of a saucer with a ring on top for hanging and a winding key sticking out of one side.",
          "One hand only. The face is marked HIGH at the top and LOW at the bottom with six strokes down each side, and no numbers.",
          "Case lamp orange, face Rote white, hand and strokes ink. A dent in the case at about four o'clock."
        ],
        idle: "The winding key turns one click.",
        log: "One hand, once round in twelve hours twenty-five minutes. The Harbour threw it out because it disagrees with their clocks. It is meant to. I set it against the posts on a Tuesday and it has been closer than the table since.",
        bond: [],
        fact: "A tide clock has one hand and goes round once in about 12 hours 25 minutes, the average time from one high tide to the next. It only keeps step on coasts with two similar tides a day, and it has to be set by hand against a real high tide."
      },
      {
        id: "nod", name: "Nod", species: "common sandpiper", slice: false,
        island: "inner", where: "The Inner Islands, the waterline of the first jetty",
        hint: "",
        earn: { type: "mastered", n: 3,
          text: "Three stops on the Inner Islands are dry all the way through. The sandpiper on the waterline had been agreeing with everything all week. It walked up the gangplank still nodding." },
        effect: { type: "ebb", n: 1, text: "Nod agrees. 1 Footing back." },
        look: [
          "Silhouette: a small low wader, body tipped forward, short legs, straight bill about as long as its head, tail end raised.",
          "A pale line over the eye and a white notch that runs up in front of the folded wing.",
          "Mud brown above, Rote white below, ink bill. Legs fog grey."
        ],
        idle: "The tail end bobs down and up twice.",
        log: "It bobs. All day, the back half, up and down, whether anything has been said or not. It is only here for the northern winter and will leave without notice. I have stopped taking the nodding personally.",
        bond: [],
        fact: "A common sandpiper bobs its tail end up and down almost all the time it is standing, and nobody is certain why. It breeds across Europe and northern Asia and spends the northern winter on warmer coasts, Singapore's included."
      },
      {
        id: "upstairs", name: "Upstairs", species: "tree-climbing crab", slice: false,
        island: "inner", where: "The Inner Islands, a mangrove trunk beside the second landing",
        hint: "",
        earn: { type: "flawless", n: 10,
          text: "Ten fights won without one wrong answer. The crab that goes up its tree every high tide went up the ferry's mast, and stayed there when the boat pushed off." },
        effect: { type: "shield", n: 1, text: "Upstairs dropped on it from the mast. That wrong answer costs no Footing." },
        look: [
          "Silhouette: a square-bodied crab clinging head up to a vertical pole, legs wrapped round it, both claws tucked in.",
          "A flat, straight front edge to the shell with an eye at each corner.",
          "Body ink with a sea green sheen drawn as two flat patches. Claws lamp orange with white tips. The mast is mud brown."
        ],
        idle: "Climbs two steps up the mast and settles.",
        log: "Halfway up the mast at high water and down on the deck at low, without fail. I have stopped looking at the tide table for the Inner Islands. I look at the crab.",
        bond: [],
        fact: "Tree-climbing crabs feed on the mud at low tide. When the tide comes in they climb the mangrove trunks and wait just above the water, out of reach of the fish that would eat them."
      }
    ]
  };
})();
