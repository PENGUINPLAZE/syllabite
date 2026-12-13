/* Low Water: cosmetics  (window.LW.data.cosmetics)
 * ------------------------------------------------------------------------------------------------
 * Clothes, costumes, accessories and boat fittings. Text and numbers only. The drawing for each
 * item is LW.art.cosmetic(id). Nothing here changes a fight: every item is looks.
 * Design notes, prices and reasons: bible/09-cosmetics.md.
 *
 * SHAPE
 *   LW.data.cosmetics = {
 *     slots:    [{ id, name, on: "figure" | "boat", order, strapOrder?, mustWear?, note }],
 *     rarities: [{ id, name, knots, mark, meaning }],
 *     items:    [item],
 *     sets:     [{ id, name, pieces: [item ids], bonusText }],
 *     starterOutfit: { slotId: itemId },      what a new save is wearing
 *     shop:     { name, trade, keeper (character id), place and wardrobePlace (world.js hub place ids),
 *                 shelves: [{ id, name, slots: [slotIds] }], crates: [{ id, name, what }] },
 *     islands:  [island ids used in `island` fields and in conditions; the same ids as world.js]
 *   }
 *
 *   slot
 *     id          also the key for LW.state.wear(id, itemId) / worn(id). ("crew" belongs to crew.js.)
 *     order       drawing order inside the figure or the boat, low numbers first (further back).
 *     strapOrder  back slot only: the strap of a slung thing is drawn at this order (over the top).
 *     mustWear    true for top and legs: the wardrobe will swap these but never leave them empty.
 *
 *   rarity      how hard or unusual the item is to get. Never power. `knots` (1 to 5) is the number
 *               of knots drawn on the string of the item's tag; `mark` is the same thing in words.
 *
 *   item = {
 *     id, name,
 *     slot      a slot id
 *     kind      "clothes" | "costume" | "accessory" | "boat"
 *     rarity    a rarity id
 *     price     crumbs, or null when it cannot be bought outright (see source)
 *     slice     true: drawn and usable in the first playable version (exactly 30). false: hidden.
 *     island    where it comes from: an island id, or "any"
 *     source    how it is got (below)
 *     set       a set id, or null
 *     covers    optional: slot ids this item hides while worn (a costume in the top slot covers
 *               "legs", sometimes "head"; waders in the legs slot cover "feet"). The hidden
 *               slots keep their items and show them again when the covering item comes off.
 *     desc      the shop tag's description
 *     look      for the artist: silhouette, details, inks
 *     inks      palette names used: "paper" "ink" "mud" "sea" "lamp" "fog" "white"
 *   }
 *
 * SOURCES  (source.text is the line printed on the tag while the item is not yet owned)
 *   A condition, used by deeds and by `opens` / `needs`, is { deed, n, island?, stop? }:
 *     (`stop` is the save's stop key, the syllabus sub-topic: "1.2". `island` is a world.js island id.)
 *     deed "stops"      stops cleared (first win). With `stop`: that one stop is cleared (n ignored).
 *                       With `island`: only that island's stops count.
 *     deed "districts"  districts mastered: every stop the player has to do in the district is
 *                       mastered (LW.state.isMastered). With `island`: on that island only.
 *     deed "choruses"   Choruses beaten (districts with a chorus date). With `island`: there only.
 *     deed "flawless"   fights won without losing any Footing        counter "deed.flawless"
 *     deed "days"       different local dates on which this save finished a fight, any result
 *                       (never "in a row")                            counter "deed.days"
 *     deed "strays"     strays settled for good (third right answer)  counter "deed.strays"
 *     deed "pages"      Almanac pages held. With `stop`: every page of that stop that is in the
 *                       player's tier (n ignored).
 *     deed "rotes"      Rotes unfolded with Set straight               counter "deed.rotes"
 *   All of these are read from the save each time the jetty is shown, so a deed done before the
 *   item existed still counts and nothing can be missed.
 *
 *   { type: "starter" }                         owned by every new save. price is null.
 *   { type: "shop", opens: condition | null }   on sale at the Hatch for item.price crumbs.
 *                                               opens null: in stock from the start. Otherwise it
 *                                               is put out once the condition is met.
 *   { type: "deed", deed, n, island?, stop? }   given once the condition is met. It waits on the
 *                                               parcel shelf at the Hatch. price is null.
 *   { type: "found", island, near, needs, hint }   lying at a fixed place on that island's map,
 *                                               beside stop `near`. It is there once `needs`
 *                                               (a condition, or null) is met, and stays until
 *                                               picked up. `hint` is for the map worker.
 *   { type: "quest", quest, theme, shopPrice }  a quest reward. `quest` is the quest's id, null
 *                                               until the quests worker assigns it; `theme` is the
 *                                               suggested job. If no quest in the built game gives
 *                                               this id, the shop sells it for shopPrice.
 *   { type: "event", event, theme, shopPrice }  an event reward. `event` is the event's id, null
 *                                               until the events worker assigns it; `theme` is the
 *                                               suggested event. From the day after that event's
 *                                               first run ends, the item is also in the "Left on
 *                                               the jetty" crate for shopPrice, for good.
 *   Nothing is random, nothing is sold for money, nothing can be traded or given away.
 */
(function () {
  "use strict";
  window.LW = window.LW || {}; LW.data = LW.data || {};

  var SALT = "saltworks", LIGHT = "lighthouse", MANG = "mangrove-garden", ENGINE = "tide-engine", MARKET = "floating-market",
      ROW = "chandlers-row", YARD = "boatyard", CHART = "chart-room", PLAY = "barge-playhouse", SIGNAL = "signal-office";

  var slots = [
    { id: "back",    name: "Slung",     on: "figure", order: 10, strapOrder: 45, note: "Carried on the back or across the body. The thing itself is drawn behind the figure; a strap, if it has one, is drawn over the top." },
    { id: "legs",    name: "Legs",      on: "figure", order: 20, mustWear: true, note: "Trousers and wraps, waist to shin." },
    { id: "feet",    name: "Feet",      on: "figure", order: 30, note: "Empty means barefoot, which is normal on a ferry." },
    { id: "top",     name: "Top",       on: "figure", order: 40, mustWear: true, note: "Shirts, coats, aprons. A costume is a one-piece worn here that also covers the legs." },
    { id: "neck",    name: "Neck",      on: "figure", order: 50, note: "Round the neck or on the chest." },
    { id: "head",    name: "Head",      on: "figure", order: 60, note: "Hats, caps, scarves." },
    { id: "hand",    name: "In hand",   on: "figure", order: 70, note: "Held in the free hand. The other hand is for the ferry pole." },
    { id: "paint",   name: "Hull paint", on: "boat",  order: 10, note: "A recolour of the hull. Empty means bare tarred planks." },
    { id: "bow",     name: "Bow piece", on: "boat",   order: 20, note: "One thing fixed at the bow." },
    { id: "lamp",    name: "Lamp",      on: "boat",   order: 30, note: "On the short post amidships. Empty means the plain tin lantern." },
    { id: "pennant", name: "Pennant",   on: "boat",   order: 40, note: "On the stern pole." }
  ];

  var rarities = [
    { id: "every-tide",   name: "Every tide",   knots: 1, mark: "one knot",    meaning: "Comes in twice a day. You start with it, or it costs about ten minutes of play, or it is the first thing a deed gives." },
    { id: "market-day",   name: "Market day",   knots: 2, mark: "two knots",   meaning: "Comes round weekly. One sitting's crumbs, one named stop, a few days of turning up, or a job for somebody." },
    { id: "spring-tide",  name: "Spring tide",  knots: 3, mark: "three knots", meaning: "Comes round twice a month. A full day's crumbs or more, a Chorus, a week of turning up, or something found off the path." },
    { id: "equinox",      name: "Equinox",      knots: 4, mark: "four knots",  meaning: "Twice a year. A district mastered, a long count, or a week's saving." },
    { id: "lowest-water", name: "Lowest water", knots: 5, mark: "five knots",  meaning: "The sand that shows once a year. Only three things, each at the far end of something." }
  ];

  function starter(text) { return { type: "starter", text: text }; }
  function shop(text, opens) { return { type: "shop", opens: opens || null, text: text }; }
  function cond(deed, n, island, stop) { var c = { deed: deed, n: n }; if (island) c.island = island; if (stop) c.stop = stop; return c; }
  function deed(kind, n, text, island, stop) { var s = cond(kind, n, island, stop); s.type = "deed"; s.text = text; return s; }
  function found(island, near, needs, hint, text) { return { type: "found", island: island, near: near, needs: needs, hint: hint, text: text }; }
  function quest(theme, shopPrice, text, id) { return { type: "quest", quest: id || null, theme: theme, shopPrice: shopPrice, text: text }; }
  function event(theme, shopPrice, text, id) { return { type: "event", event: id || null, theme: theme, shopPrice: shopPrice, text: text }; }
  function onIsland(island) { return cond("stops", 1, island); }

  var items = [

    /* ================= THE SLICE: exactly 30 ================= */

    /* ---- starter set: 3 shirts, 3 pairs of trousers ---- */
    { id: "work-shirt-mud", name: "Work shirt, mud brown", slot: "top", kind: "clothes", rarity: "every-tide", price: null, slice: true, island: "any",
      source: starter("Yours from the start."), set: null,
      desc: "Jetty issue. Mud brown, so it looks the same on Friday as it did on Monday.",
      look: "Loose collarless shirt to the hip, sleeves rolled above the elbow, one chest pocket with a pencil stub showing. Flat mud fill, ink outline, two ink buttons at the neck.",
      inks: ["mud", "ink"] },
    { id: "work-shirt-sea", name: "Work shirt, sea green", slot: "top", kind: "clothes", rarity: "every-tide", price: null, slice: true, island: "any",
      source: starter("Yours from the start."), set: null,
      desc: "The same shirt, dyed in Mr Pell's shed on a day the vat was behaving.",
      look: "Same shape as the mud work shirt: hip length, rolled sleeves, chest pocket with pencil stub. Flat sea fill, ink outline, two ink buttons.",
      inks: ["sea", "ink"] },
    { id: "work-shirt-fog", name: "Work shirt, washed grey", slot: "top", kind: "clothes", rarity: "every-tide", price: null, slice: true, island: "any",
      source: starter("Yours from the start."), set: null,
      desc: "It was white for about a week. The jetty laundry is a bucket.",
      look: "Same shape as the mud work shirt. Flat fog fill, ink outline, two ink buttons, one small mud patch sewn on the right elbow roll.",
      inks: ["fog", "ink", "mud"] },
    { id: "rolled-trousers-ink", name: "Rolled trousers, tar black", slot: "legs", kind: "clothes", rarity: "every-tide", price: null, slice: true, island: "any",
      source: starter("Yours from the start."), set: null,
      desc: "Rolled to the knee, because the last step off the ferry is always wetter than it looks.",
      look: "Straight canvas trousers rolled to just below the knee, rope belt knotted at the front, bare shins. Flat ink fill, fog lines for the roll and the fly seam, mud rope belt.",
      inks: ["ink", "fog", "mud"] },
    { id: "rolled-trousers-mud", name: "Rolled trousers, mud brown", slot: "legs", kind: "clothes", rarity: "every-tide", price: null, slice: true, island: "any",
      source: starter("Yours from the start."), set: null,
      desc: "Canvas, patched on the left knee by someone who could sew and on the right by someone who could not.",
      look: "Same shape as the tar black trousers. Flat mud fill, ink outline, a neat square paper patch on the left knee and a crooked one on the right, ink rope belt.",
      inks: ["mud", "ink", "paper"] },
    { id: "rolled-trousers-fog", name: "Rolled trousers, washed grey", slot: "legs", kind: "clothes", rarity: "every-tide", price: null, slice: true, island: "any",
      source: starter("Yours from the start."), set: null,
      desc: "Cut down from a sail that had stopped being useful as a sail. There is still an eyelet in the hem.",
      look: "Same shape as the tar black trousers. Flat fog fill, ink outline, one small ink ring (the eyelet) on the left roll, mud rope belt.",
      inks: ["fog", "ink", "mud"] },

    /* ---- head ---- */
    { id: "salt-rakers-hat", name: "Salt-raker's hat", slot: "head", kind: "clothes", rarity: "every-tide", price: 35, slice: true, island: SALT,
      source: shop("On the pegs at the Hatch."), set: "pan-hand",
      desc: "Woven from nipah palm by the pan crews in the wet season, when there is nothing to rake. Wide enough to keep the glare off the pans out of your eyes.",
      look: "Wide shallow cone, brim reaching past the shoulders, cord under the chin. Paper fill with mud weave lines in rings, ink outline, mud cord.",
      inks: ["paper", "mud", "ink"] },
    { id: "flag-cloth-headscarf", name: "Flag-cloth headscarf", slot: "head", kind: "clothes", rarity: "market-day", price: null, slice: true, island: SALT,
      source: deed("stops", 1, "Clear the Dye Shed.", SALT, "1.2"), set: null,
      desc: "Mr Pell's offcut from the new tide flag, tied at the back. He says the blotchy end is on the inside.",
      look: "Cloth tied tight over the top of the head, a knot and two short tails at the nape. Flat lamp fill, ink outline, one fog blotch beside the knot.",
      inks: ["lamp", "ink", "fog"] },
    { id: "weighers-eyeshade", name: "Weigher's eyeshade", slot: "head", kind: "accessory", rarity: "spring-tide", price: null, slice: true, island: SALT,
      source: deed("pages", 0, "Collect every Almanac page of the Keeper's Shelves.", SALT, "2.2"), set: null,
      desc: "The same green eyeshade Auntie Geok wears at the Hatch. Joss Binnie ordered one for the Shelves, decided it made him look like a card player, and passed it on.",
      look: "A band round the head with a stiff half-moon peak over the eyes; the crown of the head is left bare. Sea peak, ink band, ink outline.",
      inks: ["sea", "ink"] },

    /* ---- neck ---- */
    { id: "neck-towel", name: "Neck towel", slot: "neck", kind: "accessory", rarity: "every-tide", price: 15, slice: true, island: "any",
      source: shop("On the pegs at the Hatch."), set: null,
      desc: "Thin cotton, stencilled FAIR TIDE at one end. Every jetty hand has one and nobody remembers buying it.",
      look: "Narrow towel hung round the back of the neck, both ends down the chest to mid-rib. White fill, ink outline, one sea stripe near each end, a small block of ink lettering on the left end.",
      inks: ["white", "sea", "ink"] },
    { id: "pan-kerchief", name: "Pan kerchief", slot: "neck", kind: "accessory", rarity: "every-tide", price: null, slice: true, island: SALT,
      source: deed("stops", 1, "Clear your first stop."), set: "pan-hand",
      desc: "Nell Garrow had two. This one has been in brine so often it more or less stands up without help.",
      look: "Triangle of cloth knotted at the throat, point down on the chest. Mud fill, ink outline, a white crust line along the two lower edges.",
      inks: ["mud", "white", "ink"] },
    { id: "ferry-whistle", name: "Ferry whistle", slot: "neck", kind: "accessory", rarity: "market-day", price: null, slice: true, island: "any",
      source: deed("days", 3, "Play on 3 different days."), set: null,
      desc: "Tin, on a tarred cord. One blast for leaving, two for anyone still on the jetty steps. Tam asks that you do not practise.",
      look: "Cord loop round the neck down to a small tin whistle at the breastbone. Ink cord, fog whistle with an ink mouth slot and an ink outline.",
      inks: ["fog", "ink"] },

    /* ---- top: the slice's one costume ---- */
    { id: "salt-sack-suit", name: "Salt sack suit", slot: "top", kind: "costume", rarity: "spring-tide", price: null, slice: true, island: SALT, covers: ["legs"],
      source: deed("districts", 1, "Master a district of the Saltworks: every stop in it dry.", SALT), set: "dressed-in-the-dark",
      desc: "A fifty-kilo salt sack with three holes cut in it, stencilled SALTWORKS No. 2. Nell did the tailoring with a gutting knife. It itches.",
      look: "One boxy sack from shoulders to knee, arms out through side slits, frayed hem, bare shins below. Paper fill with mud weave hatching, ink stencil lettering across the chest, mud rope tied round the middle.",
      inks: ["paper", "mud", "ink"] },

    /* ---- legs ---- */
    { id: "dyers-wrap", name: "Dyer's wrap", slot: "legs", kind: "clothes", rarity: "market-day", price: null, slice: true, island: SALT,
      source: quest("A fetch-and-carry job for Mr Pell at the Dye Shed (stop 1.2).", 45, "Mr Pell has a job going at the Dye Shed.", "sw-side-seconds"), set: null,
      desc: "A length from the vat that came out in blotches. Mr Pell calls it a second. Worn folded at the waist and tucked, like every wrap on the islands.",
      look: "Sarong-style wrap from waist to mid-shin with a fold-over tuck at the front, bare ankles. Sea fill with four or five uneven fog blotches, ink outline, one ink line for the fold.",
      inks: ["sea", "fog", "ink"] },

    /* ---- feet ---- */
    { id: "rope-sandals", name: "Rope sandals", slot: "feet", kind: "clothes", rarity: "every-tide", price: 25, slice: true, island: "any",
      source: shop("On the duckboard at the Hatch."), set: null,
      desc: "Soles plaited from old mooring line. They smell of tar for a month and of feet after that.",
      look: "Flat sandal with a thick plaited sole, one strap over the toes and one behind the heel. Mud sole with ink plait marks, ink straps.",
      inks: ["mud", "ink"] },
    { id: "rubber-boots", name: "Rubber boots", slot: "feet", kind: "clothes", rarity: "market-day", price: 60, slice: true, island: "any",
      source: shop("On the duckboard at the Hatch."), set: null,
      desc: "Knee-high, sea green, a size up so they come off fast. The mud on the flats keeps about one boot in ten.",
      look: "Wide-topped knee boot with a thick sole, trouser legs tucked in. Sea fill, ink outline, ink band round the top, a fog strip down the shin as a flat shape.",
      inks: ["sea", "ink", "fog"] },
    { id: "odd-boots", name: "Odd boots", slot: "feet", kind: "clothes", rarity: "spring-tide", price: null, slice: true, island: SALT,
      source: found(SALT, "2.1", cond("choruses", 1, SALT), "On the duckboards over the tidal creek, between the Pans and the Works. They show once the creek can be crossed, which is after Chorus 1.", "Somewhere on the Saltworks, off the path."), set: "dressed-in-the-dark",
      desc: "One black, one green, found a metre apart on the creek duckboards at low tide. Nobody has come asking for either.",
      look: "Same boot shape as the rubber boots. Left boot ink with a fog top band, right boot sea with an ink top band, a mud tide line round both ankles.",
      inks: ["ink", "sea", "fog", "mud"] },

    /* ---- in hand ---- */
    { id: "tiffin-carrier", name: "Tiffin carrier", slot: "hand", kind: "accessory", rarity: "spring-tide", price: null, slice: true, island: "any",
      source: deed("days", 7, "Play on 7 different days."), set: null,
      desc: "Three enamel tiers and a clamp. Nell's aunt Rhona fills it for anyone who has turned up seven days. Rice at the bottom, sambal in the middle, and the top tier changes.",
      look: "Three stacked round tins in a wire frame with a loop handle, carried at the side. White tins with sea rims, ink frame and handle, one small lamp flower on the middle tin.",
      inks: ["white", "sea", "ink", "lamp"] },
    { id: "pan-rake", name: "Pan rake", slot: "hand", kind: "accessory", rarity: "market-day", price: null, slice: true, island: SALT,
      source: quest("A job for Nell Garrow at the Sun Pans (stop 1.1): something the pan crew needs carried, counted or found.", 40, "Nell has a job going at the Sun Pans.", "sw-side-pan-one"), set: "pan-hand",
      desc: "A plank on a pole, for pulling salt crust across a pan. This one has a split head, so it is yours.",
      look: "Long pole held upright, taller than the figure, with a flat board across the top like a T. Mud pole, paper board with white crust along its lower edge and an ink crack, ink outline.",
      inks: ["mud", "paper", "white", "ink"] },
    { id: "paper-umbrella", name: "Oiled-paper umbrella", slot: "hand", kind: "accessory", rarity: "market-day", price: null, slice: true, island: "any",
      source: event("Monsoon week: the first heavy rain of the season. Suggested deed: win three fights on any days while it is on.", 55, "Three wins in the monsoon. It comes round again.", "monsoon-rain"), set: null,
      desc: "Oiled paper on bamboo ribs, the same make as the big one over the Hatch in a size a person can carry. Keeps off the first ten minutes of any downpour.",
      look: "Open umbrella held over the shoulder: shallow dome, many thin ribs, straight bamboo handle. Lamp canopy with ink rib lines and one ink ring near the edge, mud handle.",
      inks: ["lamp", "ink", "mud"] },
    { id: "landing-net", name: "Landing net", slot: "hand", kind: "accessory", rarity: "market-day", price: null, slice: true, island: "any",
      source: deed("strays", 10, "Settle 10 strays for good."), set: null,
      desc: "For the crabs that come up the jetty piles while you are busy with strays. Mended in three places with three kinds of twine.",
      look: "Short pole with a hoop and a sagging net bag, held low. Mud pole, ink hoop, fog net drawn as a loose cross-hatch, one lamp twine patch.",
      inks: ["mud", "ink", "fog", "lamp"] },

    /* ---- slung ---- */
    { id: "glass-float", name: "Glass float", slot: "back", kind: "accessory", rarity: "spring-tide", price: null, slice: true, island: SALT,
      source: found(SALT, "1.1", cond("stops", 1, SALT, "1.1"), "In the far corner of the last sun pan, away from the path. It shows once the boards are off the pans, which is after stop 1.1 is cleared.", "Somewhere on the Saltworks, off the path."), set: null,
      desc: "A bottle-green fishing float in its rope net, off somebody's kelong. It was in the corner of the last sun pan, under the boards.",
      look: "Glass ball about the size of a head in a knotted rope net, hanging behind the left hip from a rope over the shoulder. Sea ball, ink net lines, a white window-shaped highlight as a flat shape, mud rope.",
      inks: ["sea", "ink", "white", "mud"] },
    { id: "page-satchel", name: "Page satchel", slot: "back", kind: "accessory", rarity: "market-day", price: null, slice: true, island: SALT,
      source: deed("rotes", 20, "Set 20 Rotes straight."), set: null,
      desc: "Oilcloth, flat, the width of one Almanac sheet. Joss Binnie cut it down from a ledger bag and weighed it before he let it go.",
      look: "Flat rectangular bag at the right hip on a long strap across the chest, flap with one button. Ink bag with a fog flap edge, mud strap, the white corner of a sheet showing under the flap.",
      inks: ["ink", "fog", "mud", "white"] },
    { id: "salt-yoke", name: "Salt yoke", slot: "back", kind: "accessory", rarity: "spring-tide", price: 90, slice: true, island: SALT,
      source: shop("On the hooks at the Hatch."), set: null,
      desc: "A shoulder pole with a basket at each end. Empty, it is a nuisance in doorways. Full, it is forty kilos, so it stays empty.",
      look: "Pole across both shoulders behind the neck, a round basket hanging from each end on three cords to hip height. Mud pole, paper baskets with mud weave rings, ink cords, ink outline.",
      inks: ["mud", "paper", "ink"] },

    /* ---- hull paint ---- */
    { id: "paint-sea-green", name: "Sea green hull", slot: "paint", kind: "boat", rarity: "market-day", price: 70, slice: true, island: "any",
      source: shop("In the paint locker at the Hatch."), set: null,
      desc: "Two coats of sea green, from a tin that says it deters barnacles. Scrape the hull in spring anyway.",
      look: "Whole hull flat sea, ink gunwale and ink plank lines, one thin white line just under the gunwale.",
      inks: ["sea", "ink", "white"] },
    { id: "paint-lamp-stripe", name: "Lamp-stripe hull", slot: "paint", kind: "boat", rarity: "spring-tide", price: 110, slice: true, island: "any",
      source: shop("In the paint locker at the Hatch."), set: null,
      desc: "Tarred black with one lamp-orange band from bow to stern, so the jetty can tell you from the mud at dusk. The orange cost more than the tar and the brush together.",
      look: "Hull flat ink (tar) with one lamp band a third of the way down the side, running the full length. Fog plank lines so they read on the black.",
      inks: ["ink", "lamp", "fog"] },
    { id: "paint-works-white", name: "Works white hull", slot: "paint", kind: "boat", rarity: "spring-tide", price: null, slice: true, island: SALT,
      source: deed("choruses", 2, "Beat both Choruses on the Saltworks.", SALT), set: null,
      desc: "Limewash from the Works, with a brine line at the waterline. Ada Quoy had it done on the Works' account and then asked what it came to.",
      look: "Whole hull flat white, a mud band along the waterline, ink outline and ink plank lines, gunwale left ink.",
      inks: ["white", "mud", "ink"] },

    /* ---- pennant ---- */
    { id: "pennant-pells-second", name: "Pell's second", slot: "pennant", kind: "boat", rarity: "every-tide", price: 20, slice: true, island: SALT,
      source: shop("In the paint locker at the Hatch."), set: null,
      desc: "A tide flag that came out wrong, cut down to a pennant. Grey and orange blotches, no two the same size.",
      look: "Long thin triangle with a forked tip on the stern pole. Lamp fill with three fog blotches, ink outline.",
      inks: ["lamp", "fog", "ink"] },
    { id: "pennant-boiling-house", name: "Boiling House pennant", slot: "pennant", kind: "boat", rarity: "market-day", price: null, slice: true, island: SALT,
      source: deed("choruses", 1, "Beat the Chorus at the Boiling House.", SALT), set: null,
      desc: "Soot grey with a white plume, run up when the chimney is drawing properly. This one came down off the Boiling House's own pole.",
      look: "Short swallowtail pennant. Fog field, one white curl of steam rising from the hoist edge, ink outline.",
      inks: ["fog", "white", "ink"] },
    { id: "pennant-clean-sheet", name: "Clean sheet", slot: "pennant", kind: "boat", rarity: "market-day", price: null, slice: true, island: "any",
      source: deed("flawless", 1, "Win a fight without losing any Footing."), set: null,
      desc: "Plain white, hemmed by hand. Flown by a boat that has won a fight without one slip.",
      look: "Square-ended pennant, flat white, ink outline, a row of short ink hem stitches along the hoist. Nothing else on it.",
      inks: ["white", "ink"] },

    /* ================= LATER: designed, hidden (slice: false) ================= */

    /* ---- the Saltworks, districts 3 to 12 ---- */
    { id: "foremans-straw", name: "Foreman's straw", slot: "head", kind: "clothes", rarity: "spring-tide", price: null, slice: false, island: SALT,
      source: deed("choruses", 6, "Beat 6 Choruses on the Saltworks.", SALT), set: null,
      desc: "Ada Quoy's old one. Flat-topped so a tally book can sit on it, which she claims was the idea.",
      look: "Stiff straw hat with a flat crown and a narrow flat brim. Paper fill, ink band round the crown, mud weave ticks on the brim, ink outline.",
      inks: ["paper", "ink", "mud"] },
    { id: "drying-floor-whites", name: "Drying-floor whites", slot: "legs", kind: "clothes", rarity: "equinox", price: null, slice: false, island: SALT,
      source: deed("districts", 6, "Master 6 districts of the Saltworks.", SALT), set: null,
      desc: "White canvas trousers that have stayed white, which on the drying floor means you have stopped spilling things.",
      look: "Wide straight trousers to the ankle, drawstring waist, sharp crease down the front. Flat white fill, ink outline, fog crease line, sea drawstring.",
      inks: ["white", "ink", "fog", "sea"] },
    { id: "spare-tide-board", name: "Spare tide board", slot: "bow", kind: "boat", rarity: "lowest-water", price: null, slice: false, island: SALT,
      source: deed("choruses", 12, "Beat every Chorus on the Saltworks.", SALT), set: null,
      desc: "A marked board like the one on the Long Sluice gate, screwed upright to your bow so you can read how deep you sit. Ada had the yard cut two in case the first one warped.",
      look: "Narrow upright plank fixed to the stem, reaching from the waterline to a hand above the gunwale, marked like a ruler. White board, ink ticks and numerals, a mud stain up to the third tick.",
      inks: ["white", "ink", "mud"] },

    /* ---- the Lighthouse and Clockyard ---- */
    { id: "keepers-oilskin", name: "Keeper's oilskin", slot: "top", kind: "clothes", rarity: "spring-tide", price: 160, slice: false, island: LIGHT,
      source: shop("In the Lighthouse crate at the Hatch.", onIsland(LIGHT)), set: "lamp-keeper",
      desc: "Canvas soaked in linseed oil, hip length, stiff enough to stand in a corner unaided. The last owner sold it when the gallery got a roof.",
      look: "Boxy hip-length coat with a wide collar turned up, three toggles, sleeves to the wrist. Flat lamp fill, ink outline, ink toggles, fog crease lines at the elbows.",
      inks: ["lamp", "ink", "fog"] },
    { id: "souwester", name: "Sou'wester", slot: "head", kind: "clothes", rarity: "market-day", price: 70, slice: false, island: LIGHT,
      source: shop("In the Lighthouse crate at the Hatch.", onIsland(LIGHT)), set: "lamp-keeper",
      desc: "Long at the back so the rain goes down the coat and not down you. Worn back to front by exactly one keeper, once.",
      look: "Soft domed rain hat, short brim at the front, long sloping flap over the nape, strap under the chin. Flat lamp fill, ink outline, ink seam lines over the crown.",
      inks: ["lamp", "ink"] },
    { id: "gallery-sea-boots", name: "Gallery sea boots", slot: "feet", kind: "clothes", rarity: "spring-tide", price: null, slice: false, island: LIGHT,
      source: deed("choruses", 2, "Beat 2 Choruses at the Lighthouse and Clockyard.", LIGHT), set: "lamp-keeper",
      desc: "Thigh boots folded down to the knee. Issued to anyone who has climbed the tower stairs often enough to stop counting them.",
      look: "Tall boot with a deep folded cuff at the knee and a heavy heel. Ink boot, fog cuff, mud sole, ink outline.",
      inks: ["ink", "fog", "mud"] },
    { id: "clockmakers-loupe", name: "Clockmaker's loupe", slot: "neck", kind: "accessory", rarity: "equinox", price: null, slice: false, island: LIGHT,
      source: deed("districts", 1, "Master a district of the Lighthouse and Clockyard.", LIGHT), set: null,
      desc: "A brass eyeglass on a cord. The Clockyard gives one to people who look at the works before they touch them.",
      look: "Short stubby tube with a lens, hanging at the breastbone on a cord. Mud barrel with an ink rim, white lens disc, ink cord.",
      inks: ["mud", "ink", "white"] },
    { id: "cracked-lens-lamp", name: "Cracked-lens lamp", slot: "lamp", kind: "boat", rarity: "spring-tide", price: null, slice: false, island: LIGHT,
      source: deed("choruses", 4, "Beat 4 Choruses at the Lighthouse and Clockyard.", LIGHT), set: null,
      desc: "One ring of the old lighthouse lens with a chip out of it, mounted over an oil lamp. Throws one good beam and one that goes somewhere else.",
      look: "Squat lamp with a ridged glass drum (three stacked rings) under a small conical cap. White glass with sea ridge lines, lamp flame shape inside, ink cap and base, an ink crack across one ring.",
      inks: ["white", "sea", "lamp", "ink"] },
    { id: "paint-lighthouse-bands", name: "Lighthouse bands", slot: "paint", kind: "boat", rarity: "spring-tide", price: 120, slice: false, island: LIGHT,
      source: shop("In the Lighthouse crate at the Hatch.", onIsland(LIGHT)), set: null,
      desc: "Broad white and black bands, the same as the tower. You can be seen from the gallery, which the keeper says is the whole idea.",
      look: "Hull divided along its length into four broad upright bands, white and ink by turns. Ink outline, fog plank lines on the ink bands.",
      inks: ["white", "ink", "fog"] },

    /* ---- the Mangrove Garden ---- */
    { id: "mangrove-waders", name: "Mangrove waders", slot: "legs", kind: "clothes", rarity: "spring-tide", price: 130, slice: false, island: MANG, covers: ["feet"],
      source: shop("In the Mangrove crate at the Hatch.", onIsland(MANG)), set: "nursery-hand",
      desc: "Rubbered canvas to the top of the thigh with the boots built in, held up by two straps to the belt. They keep the mud out until the moment you sit down in it.",
      look: "Baggy leg coverings from thigh to a heavy boot foot, one strap from each thigh up to the belt. Sea fill, ink boot feet, ink outline, mud splash shapes below the knee.",
      inks: ["sea", "ink", "mud"] },
    { id: "mosquito-net-hat", name: "Mosquito-net hat", slot: "head", kind: "clothes", rarity: "market-day", price: 60, slice: false, island: MANG,
      source: shop("In the Mangrove crate at the Hatch.", onIsland(MANG)), set: "nursery-hand",
      desc: "A straw hat with a net that tucks into the collar. The nursery hands say the mosquitoes treat it as a puzzle.",
      look: "Round straw hat with a flat brim and a net veil hanging from the brim to the shoulders. Paper hat with mud weave lines, the net as open fog cross-hatch with the face visible through it, ink outline.",
      inks: ["paper", "mud", "fog", "ink"] },
    { id: "specimen-tin", name: "Specimen tin", slot: "back", kind: "accessory", rarity: "market-day", price: null, slice: false, island: MANG,
      source: deed("stops", 5, "Clear 5 stops in the Mangrove Garden.", MANG), set: "nursery-hand",
      desc: "A long tin on a strap for carrying cuttings back alive. The last thing carried in this one was a sandwich.",
      look: "Flattened tin cylinder lying across the small of the back on a shoulder strap, hinged lid along its length. Sea tin, ink hinge and clasp, mud strap, one leaf tip poking out at the end in sea.",
      inks: ["sea", "ink", "mud"] },
    { id: "seedling-tray", name: "Seedling tray", slot: "hand", kind: "accessory", rarity: "market-day", price: null, slice: false, island: MANG,
      source: quest("A planting-out job for the nursery hands in the Mangrove Garden.", 50, "The nursery has a job going."), set: null,
      desc: "Six mangrove seedlings in bamboo pots, on their way to a mudbank. Carry it level.",
      look: "Shallow wooden tray carried on the forearm with six short upright seedlings, two leaves each. Mud tray, paper pots, sea leaves, ink outline.",
      inks: ["mud", "paper", "sea", "ink"] },
    { id: "orderlys-tunic", name: "Clinic orderly's tunic", slot: "top", kind: "clothes", rarity: "spring-tide", price: null, slice: false, island: MANG,
      source: deed("choruses", 2, "Beat 2 Choruses in the Mangrove Garden.", MANG), set: null,
      desc: "Buttoned down one side, boiled so often the green has given up. It smells of carbolic and always will.",
      look: "Straight tunic to the hip with a high round neck, a row of buttons down the left side, short sleeves. Fog fill with a sea collar band and sea sleeve hems, ink buttons, ink outline.",
      inks: ["fog", "sea", "ink"] },
    { id: "carved-mudskipper", name: "Carved mudskipper", slot: "bow", kind: "boat", rarity: "spring-tide", price: null, slice: false, island: MANG,
      source: found(MANG, null, cond("choruses", 1, MANG), "Wedged in the fork of a mangrove above the tide line, off the path in the first district. For the map worker to place when the island is built.", "Somewhere in the Mangrove Garden, off the path."), set: null,
      desc: "Somebody carved a mudskipper from a mangrove root and left it wedged in a tree above the tide line. It looks surprised, as they do.",
      look: "Small figure propped on the stem: blunt head with two round eyes on top, body tapering back, two front fins as props. Mud fill, white eyes with ink dots, ink outline, ink chisel ticks along the back.",
      inks: ["mud", "white", "ink"] },

    /* ---- the Tide Engine ---- */
    { id: "engine-goggles", name: "Engine goggles", slot: "neck", kind: "accessory", rarity: "spring-tide", price: null, slice: false, island: ENGINE,
      source: deed("choruses", 1, "Beat a Chorus at the Tide Engine.", ENGINE), set: "engine-operator",
      desc: "Round brass goggles, worn round the neck until something starts throwing oil. The left lens is a replacement and slightly green.",
      look: "Two round lenses joined by a short bridge, hanging under the chin on a wide strap. Mud rims, one white lens and one sea lens, ink strap, ink outline.",
      inks: ["mud", "white", "sea", "ink"] },
    { id: "operators-dust-coat", name: "Operator's dust coat", slot: "top", kind: "clothes", rarity: "spring-tide", price: 110, slice: false, island: ENGINE,
      source: shop("In the Tide Engine crate at the Hatch.", onIsland(ENGINE)), set: "engine-operator",
      desc: "Knee length, with a pocket sized for exactly one deck of cards. The cuffs fasten tight so nothing goes into the gears that was not meant to.",
      look: "Straight coat to the knee, drawn over the legs layer, buttoned to the neck, tight cuffs, one large square hip pocket. Fog fill, ink outline and buttons, a white card edge showing in the pocket.",
      inks: ["fog", "ink", "white"] },
    { id: "card-deck-box", name: "Card deck on a strap", slot: "back", kind: "accessory", rarity: "equinox", price: null, slice: false, island: ENGINE,
      source: deed("flawless", 10, "Win 10 fights without losing any Footing."), set: "engine-operator",
      desc: "A wooden box of tide cards on a shoulder strap, each card numbered on its edge in case the box is dropped. Operators who never drop it get the box.",
      look: "Long narrow open-topped box at the hip on a strap across the chest, packed with upright cards. Mud box, white cards as a row of thin ink-lined edges, ink strap.",
      inks: ["mud", "white", "ink"] },
    { id: "engine-room-lamp", name: "Engine-room lamp", slot: "lamp", kind: "boat", rarity: "market-day", price: null, slice: false, island: ENGINE,
      source: quest("Carrying a deck of cards, in order, between the Tide Engine and another island.", 80, "The Engine's operators have a job going."), set: null,
      desc: "Brass, with a wire cage, built for a room where things get knocked. The operators had a spare because they order by the dozen.",
      look: "Upright cylinder lamp in a cage of four wires with a ring on top. White glass, lamp flame shape, mud base and cap, ink cage wires.",
      inks: ["white", "lamp", "mud", "ink"] },

    /* ---- the Floating Market ---- */
    { id: "traders-money-belt", name: "Trader's money belt", slot: "back", kind: "accessory", rarity: "spring-tide", price: 90, slice: false, island: MARKET,
      source: shop("In the Market crate at the Hatch.", onIsland(MARKET)), set: "stallholder",
      desc: "Canvas, worn across the chest where you can keep an eye on it. Four pockets: coins, more coins, string, and one the last trader sewed shut.",
      look: "Broad band from the left shoulder to the right hip with four buttoned pouches along it. All drawn at the strap layer, over the top. Mud band, paper pouches, ink buttons, one pouch with ink cross-stitches over its flap.",
      inks: ["mud", "paper", "ink"] },
    { id: "fish-stall-apron", name: "Fish-stall apron", slot: "top", kind: "clothes", rarity: "market-day", price: 80, slice: false, island: MARKET,
      source: shop("In the Market crate at the Hatch.", onIsland(MARKET)), set: "stallholder",
      desc: "Oilcloth over a short-sleeved shirt. It has been scrubbed every night for years and the mackerel is still winning.",
      look: "Bib apron from chest to knee over a short-sleeved shirt, tied at the back of the neck and the waist. Ink apron with fog scale-shaped scuffs near the hem, white shirt, ink outline.",
      inks: ["ink", "fog", "white"] },
    { id: "hand-scale", name: "Hand scale", slot: "hand", kind: "accessory", rarity: "equinox", price: null, slice: false, island: MARKET,
      source: deed("districts", 1, "Master a district of the Floating Market.", MARKET), set: null,
      desc: "A brass beam, two pans and a hook, for settling arguments at the stall. The stamp says it was checked against the Chart Room's weights.",
      look: "Short beam held up by a ring at its middle, a shallow pan hanging from each end on three chains, one pan lower than the other. Mud beam and pans, ink chains, ink outline.",
      inks: ["mud", "ink"] },
    { id: "night-market-lantern", name: "Night-market lantern", slot: "lamp", kind: "boat", rarity: "spring-tide", price: 100, slice: false, island: MARKET,
      source: shop("In the Market crate at the Hatch.", onIsland(MARKET)), set: null,
      desc: "Oiled paper round a tin lamp, painted with a mackerel by someone who had clearly met one. The pontoon hangs forty on a busy night.",
      look: "Tall oval paper lantern with ribbed sides and a wire loop on top. Lamp fill, ink rib lines, a simple sea fish shape on the front, ink top and bottom rings.",
      inks: ["lamp", "ink", "sea"] },
    { id: "price-callers-hat", name: "Price-caller's hat", slot: "head", kind: "clothes", rarity: "market-day", price: null, slice: false, island: MARKET,
      source: quest("Carrying the day's prices round the pontoons of the Floating Market.", 60, "The Market has a job going."), set: "stallholder",
      desc: "A narrow straw hat with the day's rice price chalked on a card in the band. Keeping the card up to date is now your problem.",
      look: "Small straw hat with a pinched crown and a short brim, a card stuck upright in the band at the front. Paper hat, ink band, white card with two ink numerals, ink outline.",
      inks: ["paper", "ink", "white"] },

    /* ---- Chandlers' Row ---- */
    { id: "rope-coil", name: "Coil of two-inch line", slot: "back", kind: "accessory", rarity: "market-day", price: 50, slice: false, island: ROW,
      source: shop("In the Chandlers' Row crate at the Hatch.", onIsland(ROW)), set: null,
      desc: "Worn over one shoulder by people who want to look as if they are on their way to do something. Smells of Stockholm tar.",
      look: "Thick rope coil hanging from the left shoulder to the hip, the ring of it seen side on. Mud rope with ink twist marks, ink outline, one loose end hanging.",
      inks: ["mud", "ink"] },
    { id: "chandlers-waistcoat", name: "Chandler's waistcoat", slot: "top", kind: "clothes", rarity: "spring-tide", price: 140, slice: false, island: ROW,
      source: shop("In the Chandlers' Row crate at the Hatch.", onIsland(ROW)), set: null,
      desc: "Striped ticking over a white shirt, with a pencil pocket and a watch pocket. The rope chandler sold it to pay his supplier, so mind how you bring it up.",
      look: "Buttoned waistcoat to the waist over a white shirt with sleeves rolled to the elbow. White waistcoat with upright sea stripes, ink buttons, white shirt, ink outline, a pencil in the top pocket.",
      inks: ["white", "sea", "ink"] },
    { id: "bow-pudding", name: "Bow pudding", slot: "bow", kind: "boat", rarity: "market-day", price: 75, slice: false, island: ROW,
      source: shop("In the Chandlers' Row crate at the Hatch.", onIsland(ROW)), set: null,
      desc: "A fat fender of plaited rope lashed over the stem, for boats that meet jetties harder than they mean to. That is its real name.",
      look: "Thick sausage-shaped pad wrapped over the bow from gunwale to waterline. Mud fill with ink plait cross-marks, ink outline, two ink lashings.",
      inks: ["mud", "ink"] },
    { id: "hurricane-lamp", name: "Hurricane lamp", slot: "lamp", kind: "boat", rarity: "market-day", price: 60, slice: false, island: ROW,
      source: shop("In the Chandlers' Row crate at the Hatch.", onIsland(ROW)), set: null,
      desc: "From the oil shop, which ordered thirty this week because it ordered thirty last week. Glass chimney, wire guard, burns all night on a cupful.",
      look: "Pear-shaped glass chimney between a round tank and a small cap, two wire side arms and a loop handle. White glass, lamp flame, sea tank, ink wires and cap.",
      inks: ["white", "lamp", "sea", "ink"] },

    /* ---- the Boatyard ---- */
    { id: "boatyard-apron", name: "Boatyard apron", slot: "top", kind: "clothes", rarity: "market-day", price: null, slice: false, island: YARD,
      source: deed("stops", 3, "Clear 3 stops at the Boatyard.", YARD), set: "shipwright",
      desc: "Heavy leather over a rolled-sleeve shirt, with a rule pocket and old glue on the bib. It was hanging on a nail with nobody's name on it.",
      look: "Leather bib apron from chest to knee with a narrow upright pocket holding a folding rule, over a shirt with rolled sleeves. Mud apron, paper glue drips on the bib, fog shirt, white rule, ink outline.",
      inks: ["mud", "paper", "fog", "white", "ink"] },
    { id: "caulking-mallet", name: "Caulking mallet", slot: "hand", kind: "accessory", rarity: "market-day", price: 45, slice: false, island: YARD,
      source: shop("In the Boatyard crate at the Hatch.", onIsland(YARD)), set: "shipwright",
      desc: "Long-headed and ringed with iron. It rings when it hits, and the shipwrights can tell who is working by the note.",
      look: "Mallet with a long narrow barrel head, an iron ring near each end of the head, short handle, held head up. Mud head and handle, ink rings, ink outline.",
      inks: ["mud", "ink"] },
    { id: "shipwrights-paper-cap", name: "Shipwright's paper cap", slot: "head", kind: "clothes", rarity: "market-day", price: null, slice: false, island: YARD,
      source: quest("Fetching a drawing down from the drawing loft at the Boatyard.", 40, "The Boatyard has a job going."), set: "shipwright",
      desc: "Folded fresh each morning from a spoiled drawing, to keep sawdust out of the hair. This one was a rail joint that did not work out.",
      look: "Square box-shaped cap folded from paper, flat top, a folded band round the bottom. White fill, ink fold lines, a few sea drawing lines and one dimension arrow printed across one side.",
      inks: ["white", "ink", "sea"] },
    { id: "paint-yard-varnish", name: "Yard varnish", slot: "paint", kind: "boat", rarity: "equinox", price: 300, slice: false, island: YARD,
      source: shop("In the Boatyard crate at the Hatch.", onIsland(YARD)), set: null,
      desc: "Bare wood under three coats of varnish, and the yard charges for all three. You can see every plank, so the planks had better be good.",
      look: "Hull flat mud with every plank drawn: ink plank seams, paper grain strokes along each plank, one long white shine strip under the gunwale as a flat shape.",
      inks: ["mud", "ink", "paper", "white"] },
    { id: "bow-eyes", name: "Bow eyes", slot: "bow", kind: "boat", rarity: "spring-tide", price: null, slice: false, island: YARD,
      source: deed("choruses", 2, "Beat 2 Choruses at the Boatyard.", YARD), set: null,
      desc: "A painted eye each side of the stem, so the boat can see where it is going. The old shipwright does them freehand and they never quite match.",
      look: "One large almond-shaped eye on the side of the bow just under the gunwale. White eye, ink ring and ink pupil, a lamp arc over the top like a lid.",
      inks: ["white", "ink", "lamp"] },

    /* ---- the Chart Room ---- */
    { id: "dividers-on-a-chain", name: "Dividers on a chain", slot: "neck", kind: "accessory", rarity: "spring-tide", price: null, slice: false, island: CHART,
      source: deed("choruses", 1, "Beat a Chorus at the Chart Room.", CHART), set: "surveyor",
      desc: "Brass dividers on a neck chain, points corked. Surveyors walk them across a chart to step off a distance, and across a desk when thinking.",
      look: "Chain round the neck down to a pair of dividers hanging closed at the breastbone: a round hinge and two long thin legs with a small cork on the tips. Mud dividers, ink chain, paper cork, ink outline.",
      inks: ["mud", "ink", "paper"] },
    { id: "chart-tube", name: "Chart tube", slot: "back", kind: "accessory", rarity: "market-day", price: 70, slice: false, island: CHART,
      source: shop("In the Chart Room crate at the Hatch.", onIsland(CHART)), set: "surveyor",
      desc: "Tin, capped, slung across the back. Comes with one rolled chart of the flats, ten years out of date, at no extra charge.",
      look: "Long narrow cylinder slanting across the back from the right shoulder to the left hip on a strap. Fog tube, ink end caps, mud strap, a white label band near the top.",
      inks: ["fog", "ink", "mud", "white"] },
    { id: "ranging-pole", name: "Ranging pole", slot: "hand", kind: "accessory", rarity: "equinox", price: null, slice: false, island: CHART,
      source: deed("districts", 2, "Master 2 districts of the Chart Room.", CHART), set: "surveyor",
      desc: "Two metres, banded black and white every half metre, with an iron shoe. You hold it upright while someone a long way off writes numbers down.",
      look: "Straight pole held upright, a head taller than the figure, in four equal bands with a pointed foot. Ink and white bands by turns, ink point.",
      inks: ["ink", "white"] },
    { id: "paint-squared-paper", name: "Squared-paper hull", slot: "paint", kind: "boat", rarity: "market-day", price: null, slice: false, island: CHART,
      source: quest("Holding the far end of a measurement for a surveyor's apprentice on the flats.", 90, "The Chart Room has a job going."), set: null,
      desc: "White with a fine green grid, painted by an apprentice who wanted to plot the boat's own waterline on its side. It worked, which was annoying for everyone who had laughed.",
      look: "Hull flat white covered in a regular sea grid of thin lines, one heavier lamp curve running along the waterline, ink outline.",
      inks: ["white", "sea", "lamp", "ink"] },

    /* ---- the Barge Playhouse ---- */
    { id: "mudskipper-head", name: "Mudskipper head", slot: "head", kind: "costume", rarity: "spring-tide", price: 120, slice: false, island: PLAY,
      source: shop("In the Playhouse crate at the Hatch.", onIsland(PLAY)), set: "the-mudskipper",
      desc: "Papier-mâché, with the eyes on top where a mudskipper keeps them. You look out through the mouth. In the pantomime the mudskipper gets every laugh and no lines.",
      look: "Big blunt rounded head covering the whole head, wide mouth open at the front with the face inside it, two bulging eyes on stalks on top. Mud fill, fog spots, white eyes with ink dots, ink outline.",
      inks: ["mud", "fog", "white", "ink"] },
    { id: "mudskipper-suit", name: "Mudskipper suit", slot: "top", kind: "costume", rarity: "spring-tide", price: null, slice: false, island: PLAY, covers: ["legs"],
      source: deed("choruses", 2, "Beat 2 Choruses at the Barge Playhouse.", PLAY), set: "the-mudskipper",
      desc: "A padded one-piece with a fin down the back and spots dabbed on by the whole company. Hot. Bring water.",
      look: "Padded one-piece from neck to ankle, round in the belly, a sail-shaped fin standing up along the spine, a short tail behind the ankles. Mud fill, paper belly panel, fog spots, sea fin with ink rays, ink outline.",
      inks: ["mud", "paper", "fog", "sea", "ink"] },
    { id: "mudskipper-feet", name: "Mudskipper feet", slot: "feet", kind: "costume", rarity: "market-day", price: null, slice: false, island: PLAY,
      source: quest("Standing in for a missing player at a rehearsal on the Barge Playhouse.", 60, "The Playhouse has a job going."), set: "the-mudskipper",
      desc: "Canvas fins that strap over sandals. Walking in them is a skill the company teaches in one afternoon and laughs about for longer.",
      look: "Wide fan-shaped fin over each foot, splayed outward, three rays each. Mud fill, ink ray lines, ink outline, a fog strap round each ankle.",
      inks: ["mud", "ink", "fog"] },
    { id: "the-tide-costume", name: "The Tide", slot: "top", kind: "costume", rarity: "equinox", price: null, slice: false, island: PLAY, covers: ["legs"],
      source: deed("districts", 3, "Master 3 districts of the Barge Playhouse.", PLAY), set: null,
      desc: "Tiers of green cloth from neck to ankle, cut in scallops, from the flood play. The Tide has no lines. It comes on early.",
      look: "Bell-shaped robe from neck to ankle in five overlapping tiers with scalloped lower edges, arms free. Tiers sea and fog by turns, a white scallop edge on the lowest tier, ink outline.",
      inks: ["sea", "fog", "white", "ink"] },
    { id: "matinee-lighthouse", name: "Matinee lighthouse", slot: "top", kind: "costume", rarity: "equinox", price: 250, slice: false, island: PLAY, covers: ["legs"],
      source: shop("In the Playhouse crate at the Hatch.", onIsland(PLAY)), set: "matinee-lighthouse",
      desc: "A painted card tube from shoulders to shins, with armholes and a door drawn on. From the children's matinee. Sitting down is not possible.",
      look: "Straight tapering tube from shoulders to mid-shin, wider at the bottom, arms through round holes, feet showing below. White and ink broad bands, a small ink arched door at the hem, one square window with a lamp pane, ink outline.",
      inks: ["white", "ink", "lamp"] },
    { id: "lamp-room-hat", name: "Lamp-room hat", slot: "head", kind: "costume", rarity: "spring-tide", price: null, slice: false, island: PLAY,
      source: deed("stops", 4, "Clear 4 stops at the Barge Playhouse.", PLAY), set: "matinee-lighthouse",
      desc: "The top of the lighthouse: a card gallery, a lamp painted orange and a small pointed roof, held on with elastic that has seen several casts.",
      look: "Short cylinder on the head with a railed rim at its base, a square lamp pane on the front and a small cone roof. White cylinder, lamp pane, ink roof and rail, ink chin elastic.",
      inks: ["white", "lamp", "ink"] },
    { id: "prompt-book", name: "Prompt book", slot: "hand", kind: "accessory", rarity: "spring-tide", price: null, slice: false, island: PLAY,
      source: found(PLAY, null, cond("stops", 2, PLAY), "On a bollard by the stage door at the stern of the barge, off the path. For the map worker to place when the island is built.", "Somewhere on the Barge Playhouse, off the path."), set: null,
      desc: "Left on a bollard by the stage door, swollen with pencilled notes. Every cue is in it. So is a shopping list.",
      look: "Thick book held against the chest, covers bulging, slips of paper sticking out of three edges. Ink cover, white page block, lamp and sea paper slips, a mud ribbon marker.",
      inks: ["ink", "white", "lamp", "sea", "mud"] },

    /* ---- the Signal Office ---- */
    { id: "signal-office-cap", name: "Signal Office cap", slot: "head", kind: "clothes", rarity: "market-day", price: null, slice: false, island: SIGNAL,
      source: deed("stops", 1, "Clear a stop at the Signal Office.", SIGNAL), set: "signal-clerk",
      desc: "Flat-topped, with a stiff peak and a brass badge of two crossed flags. Issued on your first day and expected back, in theory.",
      look: "Round flat-topped cap with a short stiff peak and a badge above it. Ink crown, sea band, ink peak, small lamp badge as two crossed bars, ink outline.",
      inks: ["ink", "sea", "lamp"] },
    { id: "clerks-shirt", name: "Clerk's shirt with sleeve garters", slot: "top", kind: "clothes", rarity: "market-day", price: 75, slice: false, island: SIGNAL,
      source: shop("In the Signal Office crate at the Hatch.", onIsland(SIGNAL)), set: "signal-clerk",
      desc: "White, with a garter above each elbow to keep the cuffs out of the ink. The ink gets in anyway.",
      look: "Long-sleeved collared shirt tucked in at the waist, a band round each upper arm, a pen clipped in the chest pocket. White fill, ink outline, sea garters, one ink blot on the right cuff.",
      inks: ["white", "ink", "sea"] },
    { id: "semaphore-flags", name: "Semaphore flags", slot: "hand", kind: "accessory", rarity: "spring-tide", price: null, slice: false, island: SIGNAL,
      source: deed("choruses", 2, "Beat 2 Choruses at the Signal Office.", SIGNAL), set: "signal-clerk",
      desc: "A pair on short sticks, carried crossed in one hand when off duty. The office asks that you do not wave them about near shipping.",
      look: "Two small square flags on short sticks, held crossed so they make an X above the fist. Each flag split corner to corner, lamp and white, mud sticks, ink outline.",
      inks: ["lamp", "white", "mud", "ink"] },
    { id: "shutter-lamp", name: "Shutter lamp", slot: "lamp", kind: "boat", rarity: "equinox", price: null, slice: false, island: SIGNAL,
      source: deed("districts", 1, "Master a district of the Signal Office.", SIGNAL), set: null,
      desc: "A signalling lamp with a slatted shutter and a thumb lever. Sends a message four kilometres on a clear night, one letter at a time.",
      look: "Drum-shaped lamp facing forward on a short bracket, its round face covered by five flat slats, a small lever on the side. Ink drum, lamp showing between fog slats, ink outline.",
      inks: ["ink", "lamp", "fog"] },
    { id: "pennant-code-flag", name: "Code flag", slot: "pennant", kind: "boat", rarity: "market-day", price: null, slice: false, island: SIGNAL,
      source: quest("Carrying a message from the Signal Office to another island and bringing the answer back.", 45, "The Signal Office has a job going."), set: null,
      desc: "A swallowtail in the office's own code. One clerk says it means 'I have a pilot on board'. The other says it means 'I am on fire'.",
      look: "Swallowtail flag divided into two upright halves. Hoist half white, fly half sea, one lamp disc in the middle, ink outline.",
      inks: ["white", "sea", "lamp", "ink"] },

    /* ---- any island: the long counts ---- */
    { id: "fourteen-day-ticket", name: "Fourteen-day ticket", slot: "neck", kind: "accessory", rarity: "spring-tide", price: null, slice: false, island: "any",
      source: deed("days", 14, "Play on 14 different days."), set: null,
      desc: "A card season ticket in a tin frame, punched fourteen times. You are the ferry and do not need a ticket. Wat Tulloch made one out in the boat's name anyway and punched it himself.",
      look: "Small upright card in a frame hanging on a cord at the chest, two rows of punched holes. White card, ink holes (two rows of seven), fog frame, ink cord.",
      inks: ["white", "ink", "fog"] },
    { id: "brass-ferry-bell", name: "Brass ferry bell", slot: "bow", kind: "boat", rarity: "equinox", price: null, slice: false, island: "any",
      source: deed("days", 30, "Play on 30 different days."), set: null,
      desc: "On a bracket at the bow, with a rope's end to ring it. Thirty days of turning up and the jetty decides you are a service, and a service has a bell.",
      look: "Bell hanging from a curved bracket standing up from the stem, a short knotted rope from the clapper. Mud bell with a white rim line, ink bracket, paper rope, ink outline.",
      inks: ["mud", "white", "ink", "paper"] },
    { id: "bill-spike", name: "Bill spike", slot: "hand", kind: "accessory", rarity: "equinox", price: null, slice: false, island: "any",
      source: deed("strays", 50, "Settle 50 strays for good."), set: null,
      desc: "An office spike on a wooden base with fifty flat sheets on it. Each one was a stray that kept coming back until it did not.",
      look: "Round wooden base carried on the palm, an upright spike with a thick stack of sheets pushed down over it, corners at odd angles. Mud base, ink spike tip, white sheets with ink edges.",
      inks: ["mud", "ink", "white"] },
    { id: "white-canvas-shoes", name: "White canvas shoes", slot: "feet", kind: "clothes", rarity: "equinox", price: null, slice: false, island: "any",
      source: deed("flawless", 25, "Win 25 fights without losing any Footing."), set: null,
      desc: "Still white. After twenty-five fights without a slip you may as well have the shoes that prove it.",
      look: "Low lace-up canvas shoe with a thin rubber sole and a toe cap. White fill, ink outline and laces, fog sole.",
      inks: ["white", "ink", "fog"] },
    { id: "margin-shirt", name: "Margin shirt", slot: "top", kind: "clothes", rarity: "lowest-water", price: null, slice: false, island: "any",
      source: deed("rotes", 150, "Set 150 Rotes straight."), set: null,
      desc: "An undyed work shirt. Nell copied margin notes from your pages onto it in laundry ink, the ones she liked. 'Shallow and wide. The wind is free.' is on the left cuff.",
      look: "Same shape as the work shirts. Flat white fill, ink outline, rows of tiny ink handwriting squiggles down the left sleeve, round the hem and up beside the buttons. No pencil in the pocket: a folded sheet corner.",
      inks: ["white", "ink"] },
    { id: "other-odd-boots", name: "The other odd boots", slot: "feet", kind: "clothes", rarity: "lowest-water", price: null, slice: false, island: SALT,
      source: found(SALT, null, cond("choruses", 12, SALT), "At the far seaward edge of the Saltworks flat, on sand that only shows at the island's lowest tide (every Chorus beaten). For the map worker to place when district 12 is built.", "Somewhere on the Saltworks, at the lowest water."), set: null,
      desc: "At the Saltworks' lowest water the missing pair turns up at the far end of the flat: one green, one black, the other way round. So somebody is out there in socks.",
      look: "Same boot shape as the rubber boots. Left boot sea with an ink top band, right boot ink with a fog top band, white barnacle dots round both ankles.",
      inks: ["sea", "ink", "fog", "white"] },

    /* ---- events: all of these come round again ---- */
    { id: "palm-leaf-rain-hat", name: "Palm-leaf rain hat", slot: "head", kind: "clothes", rarity: "market-day", price: null, slice: false, island: "any",
      source: event("Monsoon week (same event as the oiled-paper umbrella): a second, larger deed, such as clearing a stop or a stray round in the rain.", 60, "Three wins in the monsoon. It comes round again.", "monsoon-rain"), set: null,
      desc: "Layers of dried palm leaf stitched over a bamboo frame. Sheds water like a roof and sounds like one.",
      look: "Deep domed hat like an upturned bowl, brim to the ears, in three overlapping leaf layers. Mud fill, ink layer edges cut in points, paper top knot.",
      inks: ["mud", "ink", "paper"] },
    { id: "paper-carp-lantern", name: "Paper carp lantern", slot: "lamp", kind: "boat", rarity: "market-day", price: null, slice: false, island: "any",
      source: event("Lantern night: every jetty hangs lanterns for an evening. Suggested deed: visit the jetty and win one fight while it is on.", 70, "Given out on Lantern night. It comes round again."), set: null,
      desc: "A carp of paper on split bamboo with a candle where its breakfast would be. The tail is singed from last year.",
      look: "Fish-shaped lantern hanging level from a wire: fat body, round eye, forked tail, scales as three rows of arcs. Lamp body, ink scale arcs and outline, white eye with ink dot, a fog scorch on the tail tip.",
      inks: ["lamp", "ink", "white", "fog"] },
    { id: "lantern-on-a-stick", name: "Lantern on a stick", slot: "hand", kind: "accessory", rarity: "market-day", price: null, slice: false, island: "any",
      source: event("Lantern night: a second deed, such as settling a stray while it is on.", 50, "Given out on Lantern night. It comes round again."), set: null,
      desc: "A round paper lantern hung from a bamboo stick, carried by everyone under twelve and by anyone who is asked nicely.",
      look: "Thin stick held forward at an angle with a round ribbed lantern hanging from its tip on a short string. White lantern with lamp bands top and bottom, ink ribs, mud stick.",
      inks: ["white", "lamp", "ink", "mud"] },
    { id: "mud-boards", name: "Mud boards", slot: "feet", kind: "clothes", rarity: "market-day", price: null, slice: false, island: "any",
      source: event("The big low: the year's lowest tides, when people walk out on the flats. Suggested deed: clear or replay stops on two different days while it is on.", 50, "Given out at the big low. It comes round again."), set: null,
      desc: "A flat board strapped under each foot, for crossing mud that would otherwise keep you. You walk like a duck. Everyone does.",
      look: "Wide flat oval board under each foot, twice the width of the foot, two straps over the instep. Paper boards with mud smears, ink straps and outline.",
      inks: ["paper", "mud", "ink"] },
    { id: "pennant-regatta-number", name: "Regatta number", slot: "pennant", kind: "boat", rarity: "market-day", price: null, slice: false, island: "any",
      source: event("Ferry regatta: a day of races between the jetties. Suggested deed: win a fight on each of three stops while it is on.", 40, "Given out at the ferry regatta. It comes round again."), set: null,
      desc: "A white pennant with your number on it. You are 7, because 7 was what was left.",
      look: "Square-ended pennant, white, with a large ink numeral 7 and a sea border along the top and bottom edges, ink outline.",
      inks: ["white", "ink", "sea"] },
    { id: "regatta-ribbon", name: "Regatta ribbon", slot: "neck", kind: "accessory", rarity: "market-day", price: null, slice: false, island: "any",
      source: event("Ferry regatta: given for taking part, whatever the result.", 30, "Given out at the ferry regatta. It comes round again."), set: null,
      desc: "A ribbon with a tin disc stamped TOOK PART. The islands give one to every boat, which is why the disc is tin.",
      look: "Short ribbon looped round the neck with a round disc at the chest. Sea ribbon with a white centre stripe, fog disc with an ink rim, ink outline.",
      inks: ["sea", "white", "fog", "ink"] }
  ];

  var sets = [
    { id: "pan-hand", name: "Pan hand", pieces: ["salt-rakers-hat", "pan-kerchief", "pan-rake"],
      bonusText: "The line under your figure reads: Pan hand, near enough." },
    { id: "dressed-in-the-dark", name: "Dressed in the dark", pieces: ["salt-sack-suit", "odd-boots"],
      bonusText: "The line under your figure reads: Tam looks at you for some time and says nothing." },
    { id: "lamp-keeper", name: "Lamp-keeper", pieces: ["keepers-oilskin", "souwester", "gallery-sea-boots"],
      bonusText: "The line under your figure reads: Dressed for weather that is somewhere else today." },
    { id: "nursery-hand", name: "Nursery hand", pieces: ["mangrove-waders", "mosquito-net-hat", "specimen-tin"],
      bonusText: "The line under your figure reads: Mud to the thigh and pleased about it." },
    { id: "engine-operator", name: "Engine operator", pieces: ["operators-dust-coat", "engine-goggles", "card-deck-box"],
      bonusText: "The line under your figure reads: Do not drop the box." },
    { id: "stallholder", name: "Stallholder", pieces: ["fish-stall-apron", "traders-money-belt", "price-callers-hat"],
      bonusText: "The line under your figure reads: Open for business, smells of mackerel." },
    { id: "shipwright", name: "Shipwright", pieces: ["boatyard-apron", "caulking-mallet", "shipwrights-paper-cap"],
      bonusText: "The line under your figure reads: Measure twice. The hat is a drawing." },
    { id: "surveyor", name: "Surveyor", pieces: ["dividers-on-a-chain", "chart-tube", "ranging-pole"],
      bonusText: "The line under your figure reads: Hold it upright. Further left." },
    { id: "the-mudskipper", name: "The Mudskipper", pieces: ["mudskipper-head", "mudskipper-suit", "mudskipper-feet"],
      bonusText: "The line under your figure reads: Every laugh and no lines." },
    { id: "matinee-lighthouse", name: "The Matinee Lighthouse", pieces: ["matinee-lighthouse", "lamp-room-hat"],
      bonusText: "The line under your figure reads: Cannot sit down. Can be seen for miles." },
    { id: "signal-clerk", name: "Signal clerk", pieces: ["signal-office-cap", "clerks-shirt", "semaphore-flags"],
      bonusText: "The line under your figure reads: Message received. Reply follows." }
  ];

  LW.data.cosmetics = {
    slots: slots,
    rarities: rarities,
    items: items,
    sets: sets,
    starterOutfit: { top: "work-shirt-mud", legs: "rolled-trousers-ink" },
    shop: {
      name: "The Hatch", trade: "Auntie Geok's slop chest", keeper: "auntie-geok", place: "jetty-hatch", wardrobePlace: "jetty-sea-chest",
      shelves: [
        { id: "pegs",         name: "The pegs",         slots: ["head", "neck"] },
        { id: "rail",         name: "The rail",         slots: ["top", "legs"] },
        { id: "duckboard",    name: "The duckboard",    slots: ["feet"] },
        { id: "hooks",        name: "The hooks",        slots: ["hand", "back"] },
        { id: "paint-locker", name: "The paint locker", slots: ["paint", "bow", "lamp", "pennant"] }
      ],
      crates: [
        { id: "parcels",   name: "The parcel shelf",   what: "Things you have earned and not yet collected. Each parcel is labelled with what is in it." },
        { id: "back-wall", name: "The back wall",      what: "Things that are not for sale, each with a tag saying how it is got. They can be tried on." },
        { id: "island",    name: "Island crates",      what: "One crate per other island, put out once you have cleared a stop there. Holds that island's shop items." },
        { id: "left",      name: "Left on the jetty",  what: "Event items from any event that has already run once, at their shopPrice. Also any quest item that no quest gives." }
      ]
    },
    islands: [SALT, LIGHT, MANG, ENGINE, MARKET, ROW, YARD, CHART, PLAY, SIGNAL]
  };
})();
