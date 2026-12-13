/* Low Water: the drawings  (window.LW.art)                       Owner: art worker
 * ------------------------------------------------------------------------------------------------
 * Every function returns a STRING holding one self-contained <svg>. Put it in the page with
 * el.innerHTML = LW.art.xxx(...). Nothing here touches the DOM, and no drawing uses an id, a
 * gradient, a filter or a clip path, so the same drawing can sit on a page any number of times.
 * Colours are CSS variables with the default written in as a fallback:
 *   --paper #f3efe2  --ink #22262e  --mud #8a5a3c  --sea #2f7f73  --lamp #f08a24  --fog #b9bdb8
 *   --white #fffdf6  and one extra, --clay #cfa67f (a neutral mid tone for some skin and for fired clay).
 * Style guide, anchor points and how to add a drawing: bible/12-art.md.
 *
 * Every <svg> has class "lw-art" plus its own class, role="img" and an aria-label. Pass
 * { size: 120 } to any function to set the width attribute (height follows the viewBox);
 * leave it out and size the svg with CSS. Pass { label: "..." } to change the aria-label, or
 * { label: "" } for decoration (aria-hidden).
 *
 * THE FERRY HAND                                                        viewBox 0 0 240 312
 *   LW.art.figure({ worn: { slot: itemId }, pose: "stand" | "answer" | "hit" | "win",
 *                   skin: "paper" | "clay" | "mud", size })
 *       Slots as in data/cosmetics.js. Missing top or legs fall back to the starter outfit.
 *       `covers` is respected (salt sack suit hides the legs item). Left and right in class
 *       names mean left and right ON SCREEN. Groups an animator can move:
 *         lw-fig            everything            lw-fig-upper     all above the hips (leans)
 *         lw-fig-back       the slung thing       lw-fig-legs      both legs and the hips piece
 *         lw-fig-leg-l/-r   one leg with its trouser leg and boot
 *         lw-fig-hips       belt, wrap            lw-fig-torso     neck and the top's body
 *         lw-fig-strap      strap of a slung thing   lw-fig-neckwear  the neck item
 *         lw-fig-head       head, hair, hat (origin at the neck)   lw-fig-face  eyes, nose, mouth
 *         lw-fig-pole       the quant pole        lw-fig-held      the in-hand item
 *         lw-fig-arm-l      the pole arm (origin at the shoulder)   lw-fig-forearm-l (origin elbow)
 *         lw-fig-arm-r      the free arm          lw-fig-forearm-r
 *       Each of those groups carries its transform-origin in a style attribute already, and the
 *       pose itself is on a wrapper <g> outside it, so CSS transforms on the class do not fight
 *       the pose. The root group also has lw-fig--stand / --answer / --hit / --win.
 *   LW.art.cosmetic(id, { size })      the item as a layer in figure space (same viewBox as the
 *                                      figure, so it can be laid over one), or in boat space for
 *                                      paint and pennant items.
 *   LW.art.cosmeticIcon(id, { rarity: 1..5, label: true|false })
 *                                      the item alone on a luggage tag with its knots. viewBox 0 0 120 156
 *
 * THE FERRY                                                             viewBox 0 0 480 280
 *   LW.art.boat({ worn: { paint, pennant }, crew: [crew ids], figure: { worn, pose } | null })
 *       Groups: lw-boat, lw-boat-hull, lw-boat-pennant (the cloth alone is lw-boat-flag), lw-boat-lamp,
 *       lw-boat-stove, lw-boat-crew (each rider also has lw-boat-rider), lw-boat-hand, lw-water.
 *       Up to five riders sit along the deck in the order given; Inspector always takes the bow rail.
 *
 * CREW                                                                  viewBox 0 0 200 160
 *   LW.art.crew(id, { pose: "idle" | "act", blank: false })   ids: plank inspector hoy the-usual
 *       lodger old-hat, and "none" (the coil of rope for the empty spot).
 *       blank: true draws the "not met yet" version: outline only, in fog grey, nothing printed.
 *       Groups: lw-crew, lw-crew-body, lw-crew-head, lw-crew-eyes, lw-crew-tail, lw-crew-claw
 *       (Hoy's big one, Lodger's pair), lw-crew-wing (Plank's back fin too), lw-crew-legs,
 *       lw-crew-prop (plank, wire, rope, shell), lw-crew-marks. Old Hat's dome is lw-crew-head.
 *       Moving parts carry their transform-origin.
 *   LW.art.crewIcon(id, { blank })     square thumbnail on a rope-bordered card. viewBox 0 0 120 120
 *
 * ROTES                                                                 viewBox 0 0 200 180
 *   LW.art.rote({ variant: 0..3, state: "perched" | "reciting" | "hit" | "low" | "unfolding" | "sheet",
 *                 sentence })
 *       Four folds: 0 crane, 1 dart, 2 hat-boat gull, 3 pleated fan. Groups: lw-rote, lw-rote-body,
 *       lw-rote-wing-l, lw-rote-wing-r, lw-rote-head, lw-rote-tail, lw-rote-legs, lw-rote-creases,
 *       lw-rote-text, lw-rote-marks (sound ticks, flecks), lw-rote-sheet (unfolding and sheet),
 *       lw-rote-print. The sentence is only written out in the "sheet" state; folded, it is a scribble.
 *   LW.art.chorus({ id: "saltworks-chorus-1" | "saltworks-chorus-2" (or 1 | 2),
 *                   phase: 1 | 2 | 3 | "beaten" })                      viewBox 0 0 360 300
 *       Groups: lw-chorus, lw-chorus-perch, lw-chorus-smoke, lw-chorus-body, lw-chorus-sheet (every
 *       sheet), lw-chorus-loose (the ones that have come off), lw-chorus-wing-l, lw-chorus-wing-r, lw-chorus-head.
 *   LW.art.page({ blank: false, variant })   the flat Almanac page. viewBox 0 0 200 260
 *       Groups: lw-page, lw-page-print, lw-page-margin, lw-page-creases.
 *
 * PEOPLE                                                                viewBox 0 0 200 240
 *   LW.art.person(id, { state: "fogged" | "clear", size })   the 16 slice ids of data/characters.js.
 *       Fogged: the same block with the face and hands left unprinted and three cuts across the face.
 *       Groups: lw-person, lw-person-back, lw-person-body, lw-person-head, lw-person-face,
 *       lw-person-prop, lw-person-fogcut. "ferry-hand" is the figure cropped; it also takes { worn, skin }.
 *
 * BACKDROPS                                                             viewBox 0 0 640 280
 *   LW.art.backdrop(key, { fog: true|false })   key is a world.js stop or Chorus id
 *       ("saltworks-2-4"), a sub-topic ("2.4"), "tutorial", "hub", or a kind: pans dye-shed
 *       boiling-house filter-beds store weigh-house drying-floor still-house winch forge
 *       sluice-house ferry jetty.
 *       Groups: lw-bd, lw-bd-sky, lw-bd-far, lw-bd-place, lw-bd-ground, lw-bd-fog, and
 *       lw-bd-water: the sea, with its top edge at y = 262 and its body running down to y = 600.
 *       To raise the tide, translate .lw-bd-water upwards (translateY(-40px) puts it at 222).
 *       Use preserveAspectRatio "xMidYMax slice" behaviour: the svg is set to slice, so a tall
 *       phone box crops the sides and keeps the ground.
 *
 * SMALL THINGS
 *   LW.art.icon(name, { size })        viewBox 0 0 48 48 (knot-1..5 are 0 0 96 32, the two stamps 0 0 96 96). Names:
 *       crumb almanac page crew wardrobe map quest notice event tide settings sound-on sound-off back next
 *       tick cross lock shop footing hold ask work explain set-straight glass-green glass-brown
 *       glass-white glass-fog glass-lamp knot-1 knot-2 knot-3 knot-4 knot-5 stamp-cleared
 *       stamp-mastered.  LW.art.iconNames lists them.
 *   LW.art.logo({ size })              the Low Water wordmark. viewBox 0 0 360 170
 *   LW.art.paperTexture({ size })      a 240 x 240 tile of specks and fibres, literal colours.
 *   LW.art.paperTextureUrl()           the same tile as a CSS url("data:...") value for background-image.
 *   LW.art.palette                     { paper, ink, mud, sea, lamp, fog, white, clay } defaults.
 *   LW.art.backdropKinds, .personIds, .crewIds     lists of what is drawn.
 *   LW.art.has(id)                     true for any cosmetic, crew, person, backdrop key or icon name drawn.
 */
(function () {
  "use strict";
  window.LW = window.LW || {};
  var LW = window.LW;

  /* ---------------------------------------------------------------- the block-cutter's tools */

  var PAL = { paper: "#f3efe2", ink: "#22262e", mud: "#8a5a3c", sea: "#2f7f73", lamp: "#f08a24",
    fog: "#b9bdb8", white: "#fffdf6", clay: "#cfa67f" };
  /* M.w  outline weight for the drawing in hand.  M.k  scale applied to weights, wobble and the
     ink/outline offset (used when a drawing is shrunk or enlarged inside another).
     M.blank  outline-only mode.  M.lit  literal colours instead of variables. */
  var M = { w: 4, k: 1, blank: false, lit: false };

  function v(n) { return M.lit ? PAL[n] : "var(--" + n + "," + PAL[n] + ")"; }
  function col(n) {
    if (!n || n === "none") return "none";
    if (M.blank) return n === "ink" ? v("fog") : v("paper");
    return v(n);
  }
  function r1(n) { return Math.round(n * 10) / 10; }
  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function parse(s) {
    var out = [], t = s.replace(/^\s+|\s+$/g, "").split(/\s+/), i, c, sharp, p;
    for (i = 0; i < t.length; i++) {
      c = t[i]; sharp = false;
      if (c.charAt(c.length - 1) === "!") { sharp = true; c = c.slice(0, -1); }
      p = c.split(",");
      out.push({ x: +p[0], y: +p[1], s: sharp });
    }
    return out;
  }
  /* A hand never cuts the same corner twice. Each point is nudged by a fixed amount that depends
     only on where it is, so a drawing is the same every time it is made. */
  function jit(p, i, a) {
    var h = Math.sin(p.x * 12.9898 + p.y * 78.233 + i * 37.719) * 43758.5453;
    var g = Math.sin(p.x * 93.9898 + p.y * 67.345 + i * 11.135) * 24634.6345;
    h -= Math.floor(h); g -= Math.floor(g);
    return { x: p.x + (h - 0.5) * 2 * a, y: p.y + (g - 0.5) * 2 * a, s: p.s };
  }
  /* Point string to path data. Points are joined with curves; a point written "x,y!" is a corner.
     o.poly: straight lines throughout. o.open: do not close. o.j: wobble (default 0.8). */
  function D(s, o) {
    o = o || {};
    var a = (o.j == null ? 0.8 : o.j) * M.k, p = parse(s), n = p.length, q = [], i, T = 0.17;
    for (i = 0; i < n; i++) q.push(jit(p[i], i, a));
    var closed = !o.open, d = "M" + r1(q[0].x) + " " + r1(q[0].y);
    if (o.poly) {
      for (i = 1; i < n; i++) d += "L" + r1(q[i].x) + " " + r1(q[i].y);
      return d + (closed ? "Z" : "");
    }
    function tan(k) {
      var c = q[k], A, B;
      if (c.s) return [0, 0];
      if (closed) { A = q[(k - 1 + n) % n]; B = q[(k + 1) % n]; }
      else { A = q[Math.max(k - 1, 0)]; B = q[Math.min(k + 1, n - 1)]; }
      return [(B.x - A.x) * T, (B.y - A.y) * T];
    }
    var m = closed ? n : n - 1, A, B, ta, tb;
    for (i = 0; i < m; i++) {
      A = q[i]; B = q[(i + 1) % n];
      if (A.s && B.s) { d += "L" + r1(B.x) + " " + r1(B.y); continue; }
      ta = tan(i); tb = tan((i + 1) % n);
      d += "C" + r1(A.x + ta[0]) + " " + r1(A.y + ta[1]) + " " + r1(B.x - tb[0]) + " " + r1(B.y - tb[1]) +
        " " + r1(B.x) + " " + r1(B.y);
    }
    return d + (closed ? "Z" : "");
  }

  function fillEl(d, fill, o) {
    if (M.blank && !(o && o.base)) return "";
    var m = (o && o.m != null ? o.m : 1.1) * M.k;
    return '<path d="' + d + '" fill="' + col(fill) + '" stroke="none"' +
      (m ? ' transform="translate(' + r1(m) + " " + r1(m * 0.8) + ')"' : "") + "/>";
  }
  function strokeEl(d, o) {
    o = o || {};
    var c = o.c || "ink";
    if (M.blank && c !== "ink") return "";
    return '<path d="' + d + '" fill="none" stroke="' + (M.blank ? v("fog") : v(c)) + '" stroke-width="' +
      r1((o.w || M.w) * M.k) + '"' + (o.dash ? ' stroke-dasharray="' + o.dash + '"' : "") + "/>";
  }
  /* S: a printed shape, fill block a little off register under a cut outline. */
  function S(s, fill, o) {
    var d = D(s, o);
    if (M.blank) return fillEl(d, "paper", { base: true, m: 0 }) + strokeEl(d, o);
    return fillEl(d, fill, o) + strokeEl(d, o);
  }
  function G(s, fill, o) { o = o || {}; o.poly = true; return S(s, fill, o); }
  /* F: a flat patch with no outline. O: an outline with no fill. L: an open cut line. */
  function F(s, fill, o) { return M.blank ? "" : fillEl(D(s, o), fill, o); }
  function O(s, o) { return strokeEl(D(s, o), o); }
  function L(s, o) {
    o = o || {}; o.open = true;
    if (M.blank) return "";
    if (!o.w) o.w = M.w * 0.7;
    return strokeEl(D(s, o), o);
  }
  /* cas: a cord, pole or strap: a coloured line with an ink edge. */
  function cas(s, fill, w, o) {
    o = o || {}; o.open = true;
    var d = D(s, o), out = strokeEl(d, { w: w, c: "ink" });
    if (!M.blank) out += strokeEl(d, { w: Math.max(w - M.w * 0.85, w * 0.4), c: fill });
    return out;
  }
  function ell(cx, cy, rx, ry) {
    var k = 0.72;
    return r1(cx) + "," + r1(cy - ry) + " " + r1(cx + rx * k) + "," + r1(cy - ry * k) + " " + r1(cx + rx) + "," + r1(cy) + " " +
      r1(cx + rx * k) + "," + r1(cy + ry * k) + " " + r1(cx) + "," + r1(cy + ry) + " " + r1(cx - rx * k) + "," + r1(cy + ry * k) + " " +
      r1(cx - rx) + "," + r1(cy) + " " + r1(cx - rx * k) + "," + r1(cy - ry * k);
  }
  function C(cx, cy, r, fill, o) { return S(ell(cx, cy, r, r), fill, o); }
  function E(cx, cy, rx, ry, fill, o) { return S(ell(cx, cy, rx, ry), fill, o); }
  function dot(cx, cy, r, fill) {
    if (M.blank) return "";
    return '<circle cx="' + r1(cx) + '" cy="' + r1(cy) + '" r="' + r1(r * M.k) + '" fill="' + col(fill || "ink") + '" stroke="none"/>';
  }
  function rect(x, y, w, h) {
    return x + "," + y + "! " + (x + w) + "," + y + "! " + (x + w) + "," + (y + h) + "! " + x + "," + (y + h) + "!";
  }
  function mir(s, cx) {
    cx = cx == null ? 120 : cx;
    return s.replace(/(-?[\d.]+),(-?[\d.]+)/g, function (m, x, y) { return r1(2 * cx - (+x)) + "," + y; });
  }
  function g(cls, inner, attrs) {
    return "<g" + (cls ? ' class="' + cls + '"' : "") + (attrs ? " " + attrs : "") + ">" + inner + "</g>";
  }
  function pivot(cls, x, y, inner) {
    return '<g class="' + cls + '" style="transform-origin:' + r1(x) + "px " + r1(y) + 'px">' + inner + "</g>";
  }
  function tf(t, inner) { return '<g transform="' + t + '">' + inner + "</g>"; }
  var FONT = { hand: "Shantell,'Segoe Print','Comic Sans MS',cursive", display: "Bricolage,'Arial Narrow',sans-serif",
    body: "Atkinson,Verdana,sans-serif" };
  function T(x, y, str, o) {
    o = o || {};
    if (M.blank) return "";
    return '<text x="' + x + '" y="' + y + '" font-family="' + FONT[o.font || "hand"] + '" font-size="' + (o.size || 10) +
      '" fill="' + col(o.fill || "ink") + '" stroke="none"' + (o.anchor ? ' text-anchor="' + o.anchor + '"' : "") +
      (o.weight ? ' font-weight="' + o.weight + '"' : "") + (o.font === "display" ? ' font-stretch="75%"' : "") +
      (o.space ? ' letter-spacing="' + o.space + '"' : "") +
      (o.rot ? ' transform="rotate(' + o.rot + " " + x + " " + y + ')"' : "") + ">" + esc(str) + "</text>";
  }
  function svg(cls, w, h, label, inner, o) {
    o = o || {};
    var lab = o.label != null ? o.label : label;
    return '<svg xmlns="http://www.w3.org/2000/svg" class="lw-art ' + cls + '" viewBox="' + (o.vb || ("0 0 " + w + " " + h)) + '"' +
      (o.size ? ' width="' + o.size + '"' : "") + (o.par ? ' preserveAspectRatio="' + o.par + '"' : "") +
      (lab ? ' role="img" aria-label="' + esc(lab) + '"' : ' aria-hidden="true"') +
      ' fill="none" stroke="' + v("ink") + '" stroke-linejoin="round" stroke-linecap="butt">' + inner + "</svg>";
  }
  /* run fn with other weights; puts the old ones back afterwards */
  function withM(set, fn) {
    var old = { w: M.w, k: M.k, blank: M.blank, lit: M.lit }, k, out;
    for (k in set) M[k] = set[k];
    try { out = fn(); } finally { for (k in old) M[k] = old[k]; }
    return out;
  }
  function rot(p, deg) {
    var a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    return [p[0] * c - p[1] * s, p[0] * s + p[1] * c];
  }
  function dataOf(kind, id) {
    var d = window.LW && LW.data && LW.data[kind], list, i;
    if (!d) return null;
    list = kind === "cosmetics" ? d.items : kind === "crew" ? d.list : d.people;
    if (!list) return null;
    for (i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  /* ---------------------------------------------------------------- cosmetics (figure space) */

  function shirt(fill, extra) {
    return function () {
      var sl = S("80,134 90,125 100,134! 100,158! 80,158!", fill) + S(rect(79, 155, 22, 9), fill, { w: 3 });
      return {
        torso: S("108,124! 120,131 132,124! 153,130 151,152 149,178 150,207! 120,210 90,207! 91,178 89,152 87,130", fill) +
          L("120,131 120,156") + dot(120, 140, 2.4) + dot(120, 150, 2.4) +
          S(rect(127, 158, 15, 15), fill, { w: 2.6 }) + L("137,148 137,160", { w: 4 }) + L("92,198 96,207", { w: 2.4 }),
        slL: sl,
        slR: tf("translate(240 0) scale(-1 1)", sl) + (extra === "patch" ? S(rect(141, 150, 9, 9), "mud", { w: 2.4 }) : "")
      };
    };
  }
  function trousers(fill, kind) {
    return function () {
      var line = kind === "ink" ? "fog" : "ink", rope = kind === "mud" ? "ink" : "mud";
      var legL = S("95,194! 120,194! 120,217! 117,254! 97,254!", fill) + S(rect(95, 250, 24, 10), fill, { w: 3, c: "ink" }) +
        L("97,251 118,251", { c: line, w: 2.2 }) + L("120,196 120,215", { c: line, w: 2.2 });
      var legR = S(mir("95,194! 120,194! 120,217! 117,254! 97,254!"), fill) + S(rect(121, 250, 24, 10), fill, { w: 3 }) +
        L("122,251 143,251", { c: line, w: 2.2 });
      if (kind === "mud") {
        legL += S(rect(101, 228, 10, 10), "paper", { w: 2.4 });
        legR += S("128,231! 138,227! 140,237! 130,240!", "paper", { w: 2.4 });
      }
      if (kind === "fog") legL += C(102, 255, 2.6, "fog", { w: 2.2 });
      var hips = (rope === "ink" ? L("95,198 145,198", { w: 4.5 }) : cas("95,198 145,198", "mud", 5.5)) +
        (rope === "ink" ? L("118,199 113,224", { w: 3 }) + L("122,199 127,222", { w: 3 }) :
          cas("118,199 113,224", "mud", 4.6) + cas("122,199 127,222", "mud", 4.6)) + C(120, 199, 3.4, rope === "ink" ? "ink" : "mud", { w: 2.4 });
      return { legL: legL, legR: legR, hips: hips };
    };
  }
  function boots(fl, bl, fr, br, tide) {
    return function () {
      function one(fill, band, strip) {
        return S("95,246! 121,246! 119,270 117,283 117,293! 84,293! 84,287 94,280 99,268", fill) +
          (strip ? F("104,256 109,256 108,279 104,279", strip, { poly: true }) : "") +
          S(rect(94, 242, 28, 9), band, { w: 3 }) + L("83,296 118,296", { w: 5 }) +
          (tide ? L("98,279 117,277", { c: "mud", w: 3.4 }) : "");
      }
      return { footL: one(fl, bl, fl === "sea" ? "fog" : null), footR: tf("translate(240 0) scale(-1 1)", one(fr, br, fr === "sea" ? "fog" : null)) };
    };
  }
  function tiffin() {
    /* grip at 0,0; hangs below */
    return L("-9,14 -9,4 0,-1 9,4 9,14", { w: 3 }) + L("-12,14 -12,60", { w: 2.6 }) + L("12,14 12,60", { w: 2.6 }) +
      S(rect(-13, 14, 26, 14), "white") + S(rect(-13, 29, 26, 14), "white") + S(rect(-13, 44, 26, 15), "white") +
      F(rect(-13, 14, 26, 4), "sea", { poly: true }) + F(rect(-13, 29, 26, 4), "sea", { poly: true }) + F(rect(-13, 44, 26, 4), "sea", { poly: true }) +
      O(rect(-13, 14, 26, 14), { poly: true }) + O(rect(-13, 29, 26, 14), { poly: true }) + O(rect(-13, 44, 26, 15), { poly: true }) +
      dot(0, 38, 3.2, "lamp") + dot(0, 38, 1.1, "ink");
  }
  function rake() {
    /* grip at 0,0; pole runs from -138 to +138 */
    return cas("-1,-136 1,138", "mud", 7.5) +
      S("-27,-150! 27,-148! 26,-133! -26,-135!", "paper") + F("-26,-139 26,-137 26,-133 -26,-135", "white", { poly: true }) +
      L("-25,-139 25,-137", { w: 1.8 }) + L("8,-149 11,-143 7,-140", { w: 2 });
  }
  function umbrella() {
    /* grip at 0,0; canopy up and inboard */
    return cas("2,12 -20,-84", "mud", 6) +
      S("-78,-74! -66,-92 -34,-110 -8,-113 22,-104 42,-86! 12,-82 -32,-78", "lamp") +
      L("-12,-112 -68,-78", { w: 1.8 }) + L("-12,-112 -48,-78", { w: 1.8 }) + L("-12,-112 -26,-79", { w: 1.8 }) +
      L("-12,-112 -4,-81", { w: 1.8 }) + L("-12,-112 20,-83", { w: 1.8 }) + L("-66,-84 -30,-90 10,-90 36,-88", { w: 2.4 }) +
      L("-13,-113 -14,-121", { w: 3.4 });
  }
  function net() {
    /* grip at 0,0; hoop out and down */
    return cas("-10,-9 26,22", "mud", 6.5) +
      F("22,24 40,20 58,28 54,52 42,64 30,52", "paper", { m: 0 }) +
      L("24,26 34,54 42,64 52,52 58,30", { c: "fog", w: 2.2 }) + L("30,22 40,60", { c: "fog", w: 2 }) + L("40,20 47,58", { c: "fog", w: 2 }) +
      L("50,23 51,52", { c: "fog", w: 2 }) + L("25,34 57,38", { c: "fog", w: 2 }) + L("29,46 55,48", { c: "fog", w: 2 }) +
      L("36,56 49,56", { c: "fog", w: 2 }) + L("44,40 50,47", { c: "lamp", w: 3.4 }) +
      O(ell(40, 26, 18, 7), { w: 3.4 });
  }

  var COS = {
    "work-shirt-mud": { slot: "top", box: [76, 120, 88, 94], parts: shirt("mud") },
    "work-shirt-sea": { slot: "top", box: [76, 120, 88, 94], parts: shirt("sea") },
    "work-shirt-fog": { slot: "top", box: [76, 120, 88, 94], parts: shirt("fog", "patch") },
    "rolled-trousers-ink": { slot: "legs", box: [88, 190, 64, 74], parts: trousers("ink", "ink") },
    "rolled-trousers-mud": { slot: "legs", box: [88, 190, 64, 74], parts: trousers("mud", "mud") },
    "rolled-trousers-fog": { slot: "legs", box: [88, 190, 64, 74], parts: trousers("fog", "fog") },
    "salt-rakers-hat": { slot: "head", box: [56, 44, 128, 82], parts: function () {
      return { head: L("101,90 104,110 120,121 136,110 139,90", { c: "mud", w: 2.8 }) +
        S("120,48! 181,88! 150,92 120,93 90,92 59,88!", "paper") +
        L("106,60 120,62 134,60", { c: "mud", w: 2 }) + L("92,71 120,74 148,71", { c: "mud", w: 2 }) +
        L("76,81 120,85 164,81", { c: "mud", w: 2 }) + L("120,50 120,58", { w: 2 }) };
    } },
    "flag-cloth-headscarf": { slot: "head", box: [88, 56, 76, 64], parts: function () {
      return { head: S("146,92! 154,99 160,112 152,111 148,104 144,114 139,104", "lamp", { w: 3 }) +
        F("150,104 156,103 157,109 152,109", "fog") +
        S("97,92! 97,78 105,67 120,62 135,67 143,78 143,92! 132,84 120,82 108,84", "lamp") +
        C(145, 93, 4.6, "lamp", { w: 3 }) + L("104,74 112,70", { w: 2 }) };
    } },
    "weighers-eyeshade": { slot: "head", box: [86, 66, 68, 40], parts: function () {
      return { head: S("96,84! 144,84! 151,92 140,97 120,99 100,97 89,92", "sea") +
        S("97,77! 143,77! 144,85! 96,85!", "ink", { w: 3 }) };
    } },
    "neck-towel": { slot: "neck", box: [92, 112, 56, 66], parts: function () {
      var a = "110,116! 114,124 112,172! 100,172! 102,138 104,122";
      return { neck: S(a, "white") + F(rect(100.5, 160, 11.5, 5), "sea", { poly: true }) + O(a) +
        L("103,146 109,146", { w: 1.8 }) + L("103,150 109,150", { w: 1.8 }) + L("103,154 107,154", { w: 1.8 }) +
        S(mir(a), "white") + F(rect(128, 160, 11.5, 5), "sea", { poly: true }) + O(mir(a)) };
    } },
    "pan-kerchief": { slot: "neck", box: [96, 112, 48, 48], parts: function () {
      return { neck: S("103,120! 120,126 137,120! 122,154!", "mud") + L("108,127 121,147 133,126", { c: "white", w: 2.2 }) +
        S("115,121 125,121 126,129 114,129", "mud", { w: 3 }) };
    } },
    "ferry-whistle": { slot: "neck", box: [102, 114, 36, 60], parts: function () {
      return { neck: L("110,120 119,153 130,120", { w: 2.6 }) + S("115,153! 125,152! 126,168! 116,169!", "fog", { w: 3.2 }) +
        L("118,158 123,158", { w: 2.2 }) + C(120.5, 152, 2.2, "fog", { w: 2 }) };
    } },
    "salt-sack-suit": { slot: "top", covers: ["legs"], box: [78, 118, 84, 144], parts: function () {
      return { torso: S("88,127! 108,125! 120,131 132,125! 152,127! 153,180 155,249! 147,255! 139,249! 130,256! 121,250! 112,256! 103,249! 94,255! 85,249! 87,180", "paper") +
        L("92,140 110,128", { c: "mud", w: 1.6 }) + L("90,170 104,160", { c: "mud", w: 1.6 }) + L("132,128 150,142", { c: "mud", w: 1.6 }) +
        L("90,226 112,210", { c: "mud", w: 1.6 }) + L("100,244 126,226", { c: "mud", w: 1.6 }) + L("128,212 150,228", { c: "mud", w: 1.6 }) +
        L("136,236 150,246", { c: "mud", w: 1.6 }) + L("138,170 150,178", { c: "mud", w: 1.6 }) + L("92,208 100,203", { c: "mud", w: 1.6 }) +
        /* SALT, stencil cut */
        L("108,150 100,150 100,157 108,158 108,166 100,166", { w: 3.2, poly: true, j: 0.3 }) +
        L("112,166 117,150 122,166", { w: 3.2, poly: true, j: 0.3 }) + L("114,161 120,161", { w: 2.4 }) +
        L("127,150 127,166 134,166", { w: 3.2, poly: true, j: 0.3 }) +
        L("136,150 146,150", { w: 3.2 }) + L("141,152 141,166", { w: 3.2 }) +
        L("87,136 87,150", { w: 2.4 }) + L("153,136 153,150", { w: 2.4 }) +
        cas("87,196 120,201 154,196", "mud", 6) + cas("122,200 127,222", "mud", 4.8) + cas("118,200 112,220", "mud", 4.8) + C(120, 201, 3.8, "mud", { w: 2.6 }) };
    } },
    "dyers-wrap": { slot: "legs", box: [84, 188, 72, 88], parts: function () {
      return { hips: S("95,194! 145,194! 149,268! 120,271 91,268!", "sea") +
        F("100,206 108,203 112,211 104,216", "fog") + F("130,222 140,219 143,230 133,233", "fog") +
        F("99,240 106,236 110,246 102,250", "fog") + F("124,250 133,247 135,256 127,259", "fog") + F("136,200 142,202 140,208", "fog") +
        L("127,196 116,269") + S("117,194! 145,194! 144,206 124,205", "sea", { w: 3 }) };
    } },
    "rope-sandals": { slot: "feet", box: [78, 276, 84, 30], parts: function () {
      function one() {
        return S("83,293! 118,293! 118,300! 83,300!", "mud", { w: 3 }) + L("90,294 92,300", { w: 1.8 }) + L("97,294 99,300", { w: 1.8 }) +
          L("104,294 106,300", { w: 1.8 }) + L("111,294 113,300", { w: 1.8 }) + L("90,293 97,285", { w: 4 }) + L("111,293 115,282", { w: 3.4 });
      }
      return { footL: one(), footR: tf("translate(240 0) scale(-1 1)", one()) };
    }, icon: function () {
      function one() {
        return S("20,36 32,30 62,32 82,38 84,48 70,54 36,52 20,46", "mud") +
          L("28,40 34,48", { w: 2 }) + L("38,36 44,50", { w: 2 }) + L("50,35 55,52", { w: 2 }) + L("62,36 66,52", { w: 2 }) + L("73,39 76,50", { w: 2 }) +
          L("60,54 66,28 76,40", { w: 4.4 }) + L("26,46 22,26 34,22 38,48", { w: 3.6 });
      }
      return tf("translate(0 -8)", one()) + tf("translate(8 26)", one());
    } },
    "rubber-boots": { slot: "feet", box: [78, 236, 84, 66], parts: boots("sea", "ink", "sea", "ink", false) },
    "odd-boots": { slot: "feet", box: [78, 236, 84, 66], parts: boots("ink", "fog", "sea", "ink", true) },
    "tiffin-carrier": { slot: "hand", box: [-18, -6, 36, 70], parts: function () { return { held: tiffin() }; } },
    "pan-rake": { slot: "hand", box: [-34, -154, 68, 296], arm: { sh: -22, el: -80, fix: true }, parts: function () { return { held: rake() }; },
      icon: function () {
        return tf("rotate(-32 50 50)", cas("50,4 50,96", "mud", 7) + S("14,2! 86,4! 85,22! 15,20!", "paper") +
          F("15,15 85,17 85,22 15,20", "white", { poly: true }) + L("16,15 84,17", { w: 1.8 }) + L("60,3 64,10 59,14", { w: 2 }));
      } },
    "paper-umbrella": { slot: "hand", box: [-84, -126, 132, 142], arm: { sh: -15, el: -110, fix: true }, parts: function () { return { held: umbrella() }; } },
    "landing-net": { slot: "hand", box: [-14, -14, 78, 84], parts: function () { return { held: net() }; } },
    "glass-float": { slot: "back", box: [56, 120, 96, 136], parts: function () {
      return { back: C(79, 232, 20, "sea") + L("62,224 96,240", { w: 2 }) + L("60,236 90,250", { w: 2 }) + L("70,215 98,229", { w: 2 }) +
        L("94,220 68,250", { w: 2 }) + L("84,213 61,240", { w: 2 }) + L("99,232 80,252", { w: 2 }) +
        F(rect(68, 219, 5, 5), "white", { poly: true }) + F(rect(74.5, 219, 5, 5), "white", { poly: true }) +
        F(rect(68, 225.5, 5, 5), "white", { poly: true }) + F(rect(74.5, 225.5, 5, 5), "white", { poly: true }) + C(86, 212, 3.6, "mud", { w: 2.6 }),
        strap: cas("88,210 112,170 141,128", "mud", 5.5) };
    } },
    "page-satchel": { slot: "back", box: [56, 120, 96, 126], parts: function () {
      return { back: S("60,199! 99,196! 100,238! 62,241!", "ink") + S("86,214! 97,213! 97,229!", "white", { w: 2.4 }) +
        S("60,199! 99,196! 99,214 80,223 61,217", "ink", { w: 2.4 }) + L("62,217 80,223 98,214", { c: "fog", w: 2.4 }) + dot(80, 215, 2.6, "fog"),
        strap: G("84,199 92,198 145,128 139,126", "mud", { w: 3 }) };
    } },
    "salt-yoke": { slot: "back", box: [8, 108, 224, 114], parts: function () {
      function basket() {
        return L("29,126 17,190", { w: 2 }) + L("30,126 30,190", { w: 2 }) + L("31,126 44,190", { w: 2 }) +
          S("13,190! 47,190! 43,214 30,217 17,214", "paper") + L("15,197 45,197", { c: "mud", w: 2 }) +
          L("16,204 44,204", { c: "mud", w: 2 }) + L("18,210 42,210", { c: "mud", w: 2 }) + E(30, 190, 17, 4, "paper", { w: 3 });
      }
      return { back: basket() + tf("translate(240 0) scale(-1 1)", basket()) + S("24,121 120,116 216,121! 216,128! 120,123 24,128!", "mud") };
    } }
  };
  /* the boat's own items */
  var BOATCOS = {
    "paint-sea-green": { slot: "paint" }, "paint-lamp-stripe": { slot: "paint" }, "paint-works-white": { slot: "paint" },
    "pennant-pells-second": { slot: "pennant" }, "pennant-boiling-house": { slot: "pennant" }, "pennant-clean-sheet": { slot: "pennant" }
  };

  function cosParts(id) {
    var c = COS[id];
    return c ? c.parts() : {};
  }
  function wornSet(worn) {
    var w = {}, k, hide = {}, i, c, cv, d;
    for (k in (worn || {})) if (worn[k]) w[k] = worn[k];
    if (!w.top) w.top = "work-shirt-mud";
    if (!w.legs) w.legs = "rolled-trousers-ink";
    for (k in w) {
      c = COS[w[k]]; d = dataOf("cosmetics", w[k]);
      cv = (d && d.covers) || (c && c.covers) || [];
      for (i = 0; i < cv.length; i++) hide[cv[i]] = true;
    }
    for (k in hide) delete w[k];
    return w;
  }

  /* ---------------------------------------------------------------- the ferry hand */

  var POSE = {
    stand: { lean: 0, head: 0, l: [22, 80], r: [-8, -6], pole: 1.2 },
    answer: { lean: 3, head: 5, l: [22, 80], r: [-42, -92], pole: -1 },
    hit: { lean: -7, head: -11, l: [38, 72], r: [-58, -48], pole: 3 },
    win: { lean: 0, head: -5, l: [22, 80], r: [-152, -16], pole: 1.2 }
  };
  var ARM_UP = "82.5,136 90,128 97.5,136 97,170 90,177 83,170";
  var ARM_FORE = "84,171 90,165 96,171 95.5,206! 84.5,206!";
  var HAND = "82.5,208 90,204 97.5,208 98,216 93,222 86,222 82,216";

  function fkHand(side, a) {
    var s = side === "l" ? [90, 136] : [150, 136];
    var e = rot([0, 36], a[0]), h = rot([0, 41], a[0] + a[1]);
    return [s[0] + e[0] + h[0], s[1] + e[1] + h[1]];
  }
  function armSvg(side, a, skin, sleeve, point) {
    var x = side === "l" ? 90 : 150, m = side === "l" ? function (s) { return s; } : function (s) { return mir(s); };
    var fore = S(m(ARM_FORE), skin) +
      (point ? S(m("86.5,218! 93.5,218! 92.5,236 87.5,236"), skin, { w: 3.4 }) : "") +
      S(m(HAND), skin) + L(m("84,213 89,216"), { w: 2.2 });
    return tf("rotate(" + a[0] + " " + x + " 136)", pivot("lw-fig-arm-" + side, x, 136,
      tf("rotate(" + a[1] + " " + x + " 172)", pivot("lw-fig-forearm-" + side, x, 172, fore)) +
      S(m(ARM_UP), skin) + (sleeve || "")));
  }
  function faceSvg(pose) {
    var eyes, mouth;
    if (pose === "hit") {
      eyes = L("108,93 114,96 108,99", { w: 2.6, poly: true }) + L("132,93 126,96 132,99", { w: 2.6, poly: true });
      mouth = L("114,110 118,108 122,111 126,109", { w: 2.6 });
    } else if (pose === "win") {
      eyes = L("108,97 111,94 114,97", { w: 2.8 }) + L("126,97 129,94 132,97", { w: 2.8 });
      mouth = L("113,107 120,112 127,107", { w: 2.8 });
    } else {
      eyes = L("108,96 114,96", { w: 3.4, j: 0.3 }) + L("126,96 132,96", { w: 3.4, j: 0.3 });
      mouth = pose === "answer" ? S(rect(116.5, 107, 7, 4.5), "ink", { w: 1.5 }) : L("115,109 125,109", { w: 2.6 });
    }
    return g("lw-fig-face", eyes + L("121,98 123,104 119,104.5", { w: 2 }) + mouth);
  }
  function legSvg(side, skin, legItem, footItem) {
    var pts = "99,204! 117,204! 116,250 114,283 115,297! 87,297! 86,291 95,286 100,280 99,250";
    var mud = "100,270 105,267 110,271 115,268 115,296 88,296 87,292 95,287 100,281";
    var inner = F(pts, skin) + F(mud, "mud", { j: 1.4 }) + O(pts);
    if (side === "r") inner = tf("translate(240 0) scale(-1 1)", inner);
    return pivot("lw-fig-leg-" + side, side === "l" ? 108 : 132, 206, inner + (legItem || "") + (footItem || ""));
  }
  function figureInner(o) {
    o = o || {};
    var pose = POSE[o.pose] ? o.pose : "stand", P = POSE[pose], skin = o.skin || "paper";
    var w = wornSet(o.worn), part = {}, k;
    for (k in w) part[k] = cosParts(w[k]);
    function p(slot, name) { return (part[slot] && part[slot][name]) || ""; }
    var handItem = w.hand && COS[w.hand], rArm = P.r, lArm = P.l;
    if (handItem && handItem.arm) rArm = [handItem.arm.sh, handItem.arm.el];
    else if (handItem && pose === "stand") rArm = [-10, -14];
    var hl = fkHand("l", lArm), hr = fkHand("r", rArm);

    var legs = g("lw-fig-legs",
      legSvg("l", skin, p("legs", "legL"), p("feet", "footL")) +
      legSvg("r", skin, p("legs", "legR"), p("feet", "footR")) +
      g("lw-fig-hips", p("legs", "hips")));

    var head = tf("rotate(" + P.head + " 120 116)", pivot("lw-fig-head", 120, 116,
      E(98.5, 96, 3.6, 5.2, skin, { w: 3 }) + E(141.5, 96, 3.6, 5.2, skin, { w: 3 }) +
      S("120,68 134,72 141,86 140,102 132,113 120,117 108,113 100,102 99,86 106,72", skin) +
      S("98,94! 97,80 104,69 120,63 136,69 143,80 142,94! 138,86 131,80 120,79 109,80 102,86", "ink", { m: 0 }) +
      (o.fogged ? g("lw-fig-face lw-person-fogcut", L("105,88 133,86", { c: "fog", w: 2.8 }) + L("107,97 135,96", { c: "fog", w: 2.8 }) + L("106,107 129,106", { c: "fog", w: 2.8 })) : faceSvg(pose)) + p("head", "head")));

    var kit = g("lw-fig-kit", S("99,200! 109,199! 110,213! 100,214!", "white", { w: 2.6 }) + L("101,204 108,203.5", { w: 1.6 }) +
      L("101,208 108,207.5", { w: 1.6 }) + L("104,214 106,226 110,230", { w: 2 }) + S("107,228! 115,227! 116,236! 108,237!", "fog", { w: 2.4 }));

    var upper = g("lw-fig-torso", S("112,108! 128,108! 129,129 111,129", skin) + p("top", "torso")) + kit +
      g("lw-fig-strap", p("back", "strap")) +
      g("lw-fig-neckwear", p("neck", "neck")) +
      head +
      tf("translate(" + r1(hl[0]) + " " + r1(hl[1]) + ") rotate(" + P.pole + ")", pivot("lw-fig-pole", 0, 0,
        cas("-1,-150 0,0 1,137", "mud", 7.5) + L("-4,-142 4,-142", { w: 2.4 }) + L("-4,128 4,128", { w: 2.4 }))) +
      armSvg("l", lArm, skin, p("top", "slL"), false) +
      (p("hand", "held") ? tf("translate(" + r1(hr[0]) + " " + r1(hr[1]) + ")", pivot("lw-fig-held", 0, 0, p("hand", "held"))) : "") +
      armSvg("r", rArm, skin, p("top", "slR"), pose === "answer" && !handItem);

    var lean = "rotate(" + P.lean + " 120 206)";
    return g("lw-fig lw-fig--" + pose,
      g("lw-fig-ground", L("70,301 104,300 150,301 176,300", { c: "mud", w: 2.4 })) +
      tf(lean, pivot("lw-fig-back", 120, 206, p("back", "back"))) +
      legs +
      tf(lean, pivot("lw-fig-upper", 120, 206, upper)));
  }
  function figure(o) {
    o = o || {};
    return withM({ w: 4, k: 1 }, function () {
      return svg("lw-figure", 240, 312, "The ferry hand", figureInner(o), o);
    });
  }

  /* an item as its own layer, in figure space, limbs hanging straight */
  function cosLayer(id) {
    var c = COS[id], p, out = "";
    if (!c) return "";
    p = c.parts();
    if (p.held) {
      var a = c.arm ? [c.arm.sh, c.arm.el] : [-10, -14], h = fkHand("r", a);
      return tf("translate(" + r1(h[0]) + " " + r1(h[1]) + ")", p.held);
    }
    out += (p.back || "") + (p.legL || "") + (p.legR || "") + (p.hips || "") + (p.footL || "") + (p.footR || "") + (p.torso || "") +
      (p.slL || "") + (p.slR || "") + (p.strap || "") + (p.neck || "") + (p.head || "");
    return out;
  }
  function cosmetic(id, o) {
    o = o || {};
    if (BOATCOS[id]) {
      return withM({ w: 4.5, k: 1 }, function () {
        return svg("lw-cosmetic lw-cosmetic--boat", 480, 280, nameOf("cosmetics", id), boatItem(id), o);
      });
    }
    return withM({ w: 4, k: 1 }, function () {
      return svg("lw-cosmetic", 240, 312, nameOf("cosmetics", id), g("lw-cos lw-cos--" + id, cosLayer(id)), o);
    });
  }
  function nameOf(kind, id) { var d = dataOf(kind, id); return d ? d.name : id; }

  /* ---------------------------------------------------------------- the luggage tag */

  function knots(n, x0, y0, x1, y1) {
    /* a string from x0,y0 to x1,y1 with n overhand knots along it */
    var out = L(x0 + "," + y0 + " " + r1((x0 + x1) / 2 + 2) + "," + r1((y0 + y1) / 2) + " " + x1 + "," + y1, { w: 2.2 }), i, t, x, y;
    for (i = 0; i < n; i++) {
      t = (i + 1) / (n + 1); x = x0 + (x1 - x0) * t + 1; y = y0 + (y1 - y0) * t;
      out += E(x, y, 3.6, 3, "paper", { w: 2.2, j: 0.3 }) + L(r1(x - 3) + "," + r1(y + 2.4) + " " + r1(x + 3) + "," + r1(y - 2.4), { w: 1.6, j: 0.2 });
    }
    return out;
  }
  var RARITY = { "every-tide": 1, "market-day": 2, "spring-tide": 3, "equinox": 4, "lowest-water": 5 };
  var RNAME = ["", "Every tide", "Market day", "Spring tide", "Equinox", "Lowest water"];
  function cosmeticIcon(id, o) {
    o = o || {};
    var d = dataOf("cosmetics", id), n = o.rarity || (d && RARITY[d.rarity]) || 1, c = COS[id], inner = "", box, k, body;
    return withM({ w: 3.4, k: 1 }, function () {
      var tag = S("22,34! 98,33! 112,47! 112,150! 8,151! 8,48!", "paper", { c: "mud", w: 3 }) +
        C(60, 46, 4, "white", { c: "mud", w: 2.4, j: 0.2 }) + knots(n, 60, 46, 66, 3);
      if (o.label !== false) tag += T(60, 145, RNAME[n].toUpperCase(), { font: "display", size: 8.5, anchor: "middle", weight: 700, space: 0.8, fill: "mud" });
      if (BOATCOS[id]) {
        inner = tf("translate(12 58)", withM({ w: 3.4, k: 1 }, function () { return boatThumb(id); }));
      } else if (c) {
        if (c.icon) { box = [0, 0, 100, 100]; body = c.icon; }
        else { box = c.box; body = function () { return c.parts().held || cosLayer(id); }; }
        k = Math.min(92 / box[2], 78 / box[3]);
        inner = tf("translate(" + r1(60 - (box[0] + box[2] / 2) * k) + " " + r1(96 - (box[1] + box[3] / 2) * k) + ") scale(" + r1(k * 100) / 100 + ")",
          withM({ w: 4, k: 0.85 / k }, body));
      } else {
        inner = L("40,80 80,120", { c: "fog", w: 3 }) + L("80,80 40,120", { c: "fog", w: 3 });
      }
      return svg("lw-tag lw-tag--knots-" + n, 120, 156, nameOf("cosmetics", id) + ", " + RNAME[n] + ", " + n + (n === 1 ? " knot" : " knots"),
        g("lw-tag-card", tag) + g("lw-tag-item", inner), { size: o.size, label: o.aria });
    });
  }

  /* ---------------------------------------------------------------- the ferry */

  var HULL = "26,158! 130,167 240,169 350,165 456,150! 446,164 420,208! 240,212 60,208! 36,176";
  function hullSvg(paint) {
    var fill = paint === "paint-sea-green" ? "sea" : paint === "paint-works-white" ? "white" : "ink";
    var line = fill === "ink" ? "fog" : "ink", out = F(HULL, fill);
    if (paint === "paint-lamp-stripe") out += F("33,172! 130,180 240,182 350,178 449,164! 444,174! 350,188 240,192 130,190 38,182!", "lamp");
    if (paint === "paint-works-white") out += F("52,198! 240,203 426,198! 420,208! 240,212 60,208!", "mud");
    out += O(HULL);
    if (paint === "paint-sea-green") out += L("36,174 130,181 240,183 350,179 446,166", { c: "white", w: 2.2 });
    out += L("44,190 130,195 240,197 350,194 432,186", { c: line, w: 2.2 }) +
      (paint === "paint-works-white" ? "" : L("54,200 240,205 424,198", { c: line, w: 2.2 }));
    if (!paint) out += L("150,172 152,194", { c: "fog", w: 2 }) + L("300,172 301,194", { c: "fog", w: 2 }) + L("390,170 392,190", { c: "fog", w: 2 });
    out += S("22,151! 130,160 240,162 350,158 460,142! 459,151! 350,168 240,172 130,170 24,160!", !paint ? "mud" : "ink");
    return out;
  }
  function pennantSvg(id) {
    /* hoist at 62,62 on the stern pole, flying aft (left) */
    if (id === "pennant-pells-second") {
      return S("62,58! 62,82! 22,73! 4,78! 14,68! 2,60! 24,64!", "lamp", { w: 3.4 }) + F("50,66 56,64 57,71 51,72", "fog") +
        F("36,66 42,65 42,71 37,72", "fog") + F("22,66 27,66 26,71", "fog");
    }
    if (id === "pennant-boiling-house") {
      return S("62,58! 62,86! 24,84! 34,72! 22,60!", "fog", { w: 3.4 }) + L("58,80 52,76 56,70 48,66 51,62", { c: "white", w: 3.4 });
    }
    if (id === "pennant-clean-sheet") {
      return S("62,58! 62,86! 20,84! 21,60!", "white", { w: 3.4 }) + L("57,62 57,66", { w: 1.8 }) + L("57,69 57,73", { w: 1.8 }) + L("57,76 57,80", { w: 1.8 });
    }
    return "";
  }
  function boatItem(id) {
    var s = BOATCOS[id].slot;
    if (s === "paint") return g("lw-boat-hull", hullSvg(id));
    return g("lw-boat-pennant", cas("62,160 62,52", "mud", 6) + pennantSvg(id));
  }
  function boatThumb(id) {
    /* fits a 96 x 78 box */
    if (BOATCOS[id].slot === "paint") return tf("translate(-2 -6) scale(0.2)", withM({ w: 4, k: 4.2 }, function () { return hullSvg(id); })) +
      "";
    return tf("translate(14 -34) scale(1.05)", cas("62,112 62,50", "mud", 6) + pennantSvg(id));
  }
  var RIDE = [[287, 0.34, 152], [344, 0.28, 163], [436, 0.22, 160], [252, 0.2, 152], [104, 0.24, 142]], RAIL = [404, 0.3, 139];
  function boatInner(o) {
    o = o || {};
    var worn = o.worn || {}, crewIds = o.crew || [], i, out = "", riders = "", c, sc, x;
    /* stern pole and pennant */
    out += g("lw-boat-pennant", cas("62,162 62,52", "mud", 6) + pivot("lw-boat-flag", 62, 70, pennantSvg(worn.pennant)));
    /* sea chest, thwart, stove and kettle, lamp post, bow rail */
    out += g("lw-boat-fittings",
      S(rect(84, 140, 38, 22), "mud") + L("84,147 122,147", { w: 2.4 }) + S(rect(100, 144, 6, 7), "fog", { w: 2 }) +
      S("262,150! 312,148! 312,156! 262,158!", "mud") + L("270,157 270,166", { w: 4 }) + L("304,156 304,165", { w: 4 }) +
      L("372,160 372,136", { w: 4 }) + L("438,150 438,130", { w: 4 }) + L("366,138 444,130", { w: 4 }) + C(446, 138, 4.4, "mud", { w: 3 })) +
      g("lw-boat-stove", S("214,132! 244,132! 246,164! 212,164!", "ink") + F(rect(222, 146, 12, 9), "lamp", { poly: true }) +
        L("222,146 234,146 234,155 222,155 222,146", { c: "fog", w: 1.8, poly: true }) +
        S("218,116 240,116 243,131 215,131", "fog") + L("243,122 252,116", { w: 3.6 }) + L("220,115 229,107 238,115", { w: 2.6 }) +
        L("254,112 257,102 252,94", { c: "fog", w: 2.6 })) +
      g("lw-boat-lamp", cas("196,164 196,112", "mud", 5.5) + S(rect(188, 94, 16, 19), "fog", { w: 3 }) + F(rect(192, 99, 8, 10), "lamp", { poly: true }) +
        L("186,94 196,87 206,94", { w: 3 }));
    var slot = 0, sl;
    for (i = 0; i < crewIds.length; i++) {
      c = CREW[crewIds[i]]; if (!c) continue;
      sl = crewIds[i] === "inspector" ? RAIL : RIDE[slot++]; if (!sl) continue;
      sc = sl[1]; x = sl[0];
      riders += g("lw-boat-rider lw-boat-rider--" + crewIds[i],
        withM({ w: 4.4, k: 0.72 / sc / 2 }, function () { return crewInner(crewIds[i], {}); }),
        'transform="translate(' + r1(x - 100 * sc) + " " + r1(sl[2] - c.base * sc) + ") scale(" + sc + ')"');
    }
    out += g("lw-boat-crew", riders);
    if (o.figure) {
      out += g("lw-boat-hand", withM({ w: 4, k: 1.5 }, function () { return figureInner(o.figure === true ? {} : o.figure); }),
        'transform="translate(84 13) scale(0.5)"');
    }
    out += g("lw-boat-hull", hullSvg(worn.paint));
    out += g("lw-water", F("0,214! 60,211 120,215 190,212 260,216 330,212 400,215 480,212! 480,290! 0,290!", "sea", { m: 0 }) +
      L("0,214 60,211 120,215 190,212 260,216 330,212 400,215 480,212", { w: 3 }) +
      L("30,232 70,230 110,233", { c: "white", w: 2.2 }) + L("200,244 250,241 290,244", { c: "white", w: 2.2 }) +
      L("360,230 400,228 450,231", { c: "white", w: 2.2 }) + L("96,258 150,255 190,258", { c: "white", w: 2.2 }) + L("330,262 380,260 420,263", { c: "white", w: 2.2 }));
    return g("lw-boat", out);
  }
  function boat(o) {
    o = o || {};
    return withM({ w: 4.5, k: 1 }, function () { return svg("lw-boat-art", 480, 280, "The ferry", boatInner(o), o); });
  }

  /* ---------------------------------------------------------------- crew */

  /* a coil of rope: n turns stacked up from cy, rx wide */
  function ropeCoil(cx, cy, rx, n) {
    var out = "", i, y, t, a, x, yy, r;
    for (i = 0; i < n; i++) {
      y = cy - i * 12; r = rx - i * 3;
      out += E(cx, y, r, 11, "clay");
      for (t = 18; t <= 162; t += 16) {
        a = t * Math.PI / 180; x = cx + (r - 2) * Math.cos(a); yy = y + 9 * Math.sin(a);
        out += L(r1(x - 4) + "," + r1(yy - 7) + " " + r1(x + 1) + "," + r1(yy + 1), { w: 2, j: 0.3 });
      }
    }
    y = cy - (n - 1) * 12;
    out += E(cx, y - 1, (rx - n * 3) * 0.5, 4.5, "ink", { w: 2 });
    return out;
  }

  var CREW = {
    none: { base: 146, name: "Nobody aboard", draw: function () {
      return g("lw-crew-prop", ropeCoil(100, 132, 62, 3) + cas("150,126 172,132 178,146 190,148", "clay", 9) +
        L("176,140 182,146", { w: 2 }));
    } },

    plank: { base: 146, draw: function (act) {
      var fin = act ? "86,94 82,52 100,40 118,46 114,82" : "90,93 94,72 107,66 116,72 113,84";
      var prop = g("lw-crew-prop", G("12,131 184,127 190,142 8,147", "clay") + L("22,138 84,136 150,134", { c: "mud", w: 2 }) +
        L("58,143 122,141 178,139", { c: "mud", w: 2 }) + dot(22,136, 2) + dot(178, 132, 2) +
        dot(166, 137, 2.8) + dot(155, 141, 2) + dot(173, 142, 1.8));
      var fish = pivot("lw-crew-tail", 42, 118, S("42,110 28,101 14,105 11,120 16,132 30,131 44,125", "mud") +
          L("13,109 30,115", { w: 2 }) + L("12,125 30,122", { w: 2 })) +
        g("lw-crew-wing", S(fin, "mud") + (act ? L("90,88 90,56", { w: 2 }) + L("100,86 102,46", { w: 2 }) + L("109,82 113,50", { w: 2 }) :
          L("99,90 101,72", { w: 2 }) + L("107,86 110,71", { w: 2 }))) +
        g("lw-crew-body", S("150,55 168,63 176,82 170,103 148,115 112,122 72,127 44,127 36,119 46,106 74,93 100,77 120,62 136,55", "mud") +
          L("134,78 108,93 74,109 46,118", { w: 5.5 }) + L("160,106 130,116 96,123", { c: "white", w: 3 })) +
        g("lw-crew-legs", S("124,98 140,95 147,109 149,121 164,127! 162,132! 128,132! 132,116", "mud") + L("142,129 154,129", { w: 2 })) +
        g("lw-crew-head", L("143,92 157,86 171,91", { w: 3.2 }) +
          pivot("lw-crew-eyes", 148, 62, C(140, 53, 8, "white", { w: 3.6 }) + C(157, 54, 8, "white", { w: 3.6 }) +
            dot(141, 54, 3) + dot(158, 55, 3)));
      return prop + (act ? tf("rotate(-7 60 124)", fish) : fish);
    } },

    inspector: { base: 150, draw: function (act) {
      var tilt = act ? 30 : 12;
      var head = S("82,50 86,30 102,20 122,23 132,38 130,54 118,66 98,66 86,60", "sea") +
        F("104,46 130,44 130,54 118,66 100,66 96,56", "white") + O("82,50 86,30 102,20 122,23 132,38 130,54 118,66 98,66 86,60") +
        L("132,40 112,42 90,50", { w: 6 }) + dot(115, 41, 2.2, "white") +
        G("128,30 178,50 128,49", "ink", { w: 3 }) + L("136,41 170,49", { c: "fog", w: 1.6 });
      var bird = g("lw-crew-tail", G("72,118 90,124 86,154 66,151", "sea") + L("76,134 75,150", { w: 2 })) +
        g("lw-crew-body", S("84,60 112,64 123,86 117,110 102,126 84,128 73,110 71,82", "white")) +
        pivot("lw-crew-wing", 78, 70, S("74,66 90,70 98,92 93,116 80,134 69,112 66,86", "sea") +
          L("76,100 88,108", { w: 2 }) + L("74,112 84,120", { w: 2 }) + L("80,86 92,94", { w: 2 })) +
        g("lw-crew-legs", L("98,124 98,133", { w: 3 }) + L("108,122 108,133", { w: 3 }) +
          L("93,134 103,134", { w: 4 }) + L("104,134 113,134", { w: 4 })) +
        tf("rotate(" + tilt + " 102 60)", pivot("lw-crew-head", 102, 60, head));
      return g("lw-crew-prop", L("0,132 100,137 200,132", { w: 3 }) + L("186,133 190,160", { w: 3 })) + bird;
    } },

    hoy: { base: 138, draw: function (act) {
      function leg(a, b, c) { return L(a + " " + b + " " + c, { w: 4.5, poly: true, j: 0.5 }); }
      var claw = S("134,92 126,66 134,42 152,24 180,12! 172,30 160,50! 184,40 196,44! 190,66 176,84 156,96", "lamp") +
        F("180,12 172,30 164,28", "white", { poly: true, m: 0 }) + F("196,44 184,40 182,50 190,56", "white", { poly: true, m: 0 }) +
        O("134,92 126,66 134,42 152,24 180,12! 172,30 160,50! 184,40 196,44! 190,66 176,84 156,96") +
        L("140,70 150,80", { w: 2 }) + L("142,58 148,62", { w: 2 });
      var body = g("lw-crew-legs", leg("60,104", "38,98", "30,118") + leg("60,110", "40,112", "36,132") + leg("64,116", "48,124", "48,138") +
          leg("70,120", "60,132", "62,140") + leg("118,112", "136,116", "140,134") + leg("114,118", "128,126", "126,138") +
          leg("108,120", "116,132", "112,140") + leg("120,106", "142,106", "150,124")) +
        g("lw-crew-eyes", L("78,90 77,62", { w: 3.2 }) + L("100,90 101,62", { w: 3.2 }) + C(77, 58, 5, "ink", { w: 2 }) + C(101, 58, 5, "ink", { w: 2 }) +
          dot(78, 57, 1.6, "white") + dot(102, 57, 1.6, "white")) +
        g("lw-crew-body", S("56,88! 124,88! 118,112 108,122 72,122 62,112", "mud") + L("70,98 110,98", { w: 2.4 }) +
          L("82,108 90,112 98,108", { w: 2.4 }) + S("58,108 48,112 46,122 56,124 64,116", "mud", { w: 3 }) + L("48,118 56,118", { w: 2 }));
      var arm = tf("rotate(" + (act ? -22 : 0) + " 124 98)", pivot("lw-crew-claw", 124, 98,
        cas("120,100 138,94", "lamp", 10) + claw));
      return body + arm + (act ? g("lw-crew-marks", L("118,22 110,10", { w: 3 }) + L("104,34 92,28", { w: 3 }) + L("134,12 132,0", { w: 3 })) : "");
    } },

    "the-usual": { base: 148, draw: function (act) {
      var headIn = C(142, 77, 4, "mud", { w: 3 }) + S("132,92 137,79 151,73 168,75 180,83 183,94 173,103 152,105 139,101", "mud") +
        F("160,86 176,85 183,94 173,103 156,103 153,94", "paper") + O("132,92 137,79 151,73 168,75 180,83 183,94 173,103 152,105 139,101") +
        E(181, 88, 3.8, 3.2, "ink", { w: 2 }) +
        (act ? dot(160, 82, 2.6) : L("155,83 164,82", { w: 3 })) +
        L("168,93 188,91", { w: 1.8 }) + L("168,96 189,98", { w: 1.8 }) + L("166,99 184,104", { w: 1.8 });
      var head = tf("rotate(" + (act ? -20 : 0) + " 134 92)", pivot("lw-crew-head", 134, 92, headIn));
      return g("lw-crew-prop", ropeCoil(100, 136, 60, 3)) +
        pivot("lw-crew-tail", 50, 98, S("54,88 40,92 28,108 20,130 15,152! 27,153! 40,132 52,114 62,104", "mud") + L("24,136 30,140", { w: 2 })) +
        g("lw-crew-body", S("44,102 50,86 76,76 110,74 134,80 146,92 142,105 112,111 72,111 52,108", "mud") +
          L("58,104 64,92 76,88", { w: 2.4 })) +
        g("lw-crew-legs", S("142,103 154,101 166,105 168,112 154,114 142,110", "mud", { w: 3 }) + L("154,106 156,113", { w: 1.8 }) + L("160,106 162,113", { w: 1.8 })) +
        head + g("lw-crew-marks", L("172,108 172,115", { w: 2.6 }) + L("178,107 178,117", { w: 2.6 }) + L("184,106 184,112", { w: 2.6 }));
    } },

    lodger: { base: 150, draw: function (act) {
      function lg(s) { return cas(s, "lamp", 9, { j: 0.5 }) + L(s, { w: 1.8, j: 0.5 }); }
      var shellPts = "38,30! 62,42 88,50 114,62 130,82! 122,90! 131,98! 126,112 108,128 82,130 62,116 54,94 48,64";
      var shell = F(shellPts, "paper") +
        F("50,70 70,66 86,54 96,56 82,72 54,84", "mud") + F("56,100 86,94 112,76 124,80 96,108 64,116", "mud") +
        O(shellPts) + L("44,48 56,50 64,44", { w: 2.4 }) + L("50,70 70,66 86,54", { w: 2.4 }) + L("54,92 84,86 108,66", { w: 2.4 }) +
        S("104,98 124,92 130,110 114,128 100,118", "ink", { w: 2 });
      var claws = S("126,104 144,94 164,98 176,110! 162,110! 172,122 152,124 134,118", "lamp") + L("136,108 156,104", { w: 2 }) + L("138,114 158,116", { w: 2 }) +
        S("118,118 132,116 146,122 150,132! 140,130! 142,140 128,138 118,130", "lamp", { w: 3.4 }) + L("124,124 138,126", { w: 2 });
      return pivot("lw-crew-legs", 112, 122, lg("112,120 96,136 90,150") + lg("116,122 112,140 104,151") + lg("120,124 128,140 124,151")) +
        g("lw-crew-prop lw-crew-body", shell) +
        g("lw-crew-eyes", L("120,96 126,80", { w: 3 }) + L("112,96 114,78", { w: 3 }) + C(127, 77, 4.4, "ink", { w: 2 }) + C(114, 75, 4.4, "ink", { w: 2 }) +
          dot(128, 76, 1.4, "white") + dot(115, 74, 1.4, "white")) +
        tf("rotate(" + (act ? -24 : 0) + " 124 112)", pivot("lw-crew-claw", 124, 112, claws));
    } },

    "old-hat": { base: 136, draw: function (act) {
      var dome = "178,80 172,52 152,36 124,31 98,28! 106,46 110,64! 110,96! 106,114 98,132! 124,129 152,124 172,108";
      var plate = "112,58! 96,52! 90,58! 80,56! 76,64! 68,66! 64,80 68,94! 76,96! 80,104! 90,102! 96,108! 112,102!";
      var crab = tf("rotate(" + (act ? 16 : 0) + " 66 80)", pivot("lw-crew-tail", 66, 80, G("68,74 4,80 68,86", "mud", { w: 3.4 }))) +
        g("lw-crew-body", S(plate, "mud") + L("108,80 70,80", { w: 2.4 }) + L("98,66 82,72", { w: 2 }) + L("98,94 82,88", { w: 2 })) +
        g("lw-crew-head", S(dome, "mud") + L("172,80 114,80", { w: 3 }) + L("160,56 132,52 116,54", { w: 2 }) + L("160,104 132,108 116,106", { w: 2 }) +
          g("lw-crew-eyes", L("140,50 148,53", { w: 4 }) + L("140,110 148,107", { w: 4 })) +
          C(158, 62, 5, "white", { w: 2.6 }) + C(148, 69, 3.6, "white", { w: 2.4 }));
      return g("lw-crew-prop", L("14,112 30,116 44,112", { c: "mud", w: 2.4 }) + L("150,140 168,144 184,140", { c: "mud", w: 2.4 }) + L("30,40 44,44 58,40", { c: "mud", w: 2.4 })) + tf("rotate(-9 100 80)", crab);
    } }
  };

  function crewInner(id, o) {
    o = o || {};
    var c = CREW[id] || CREW.none;
    return g("lw-crew lw-crew--" + (CREW[id] ? id : "none") + " lw-crew--" + (o.pose === "act" ? "act" : "idle"), c.draw(o.pose === "act"));
  }
  function crew(id, o) {
    o = o || {};
    return withM({ w: 4.4, k: 1, blank: !!o.blank }, function () {
      return svg("lw-crew-art" + (o.blank ? " lw-crew-art--blank" : ""), 200, 160,
        o.blank ? "Not met yet" : (CREW[id] && CREW[id].name) || nameOf("crew", id), crewInner(id, o), o);
    });
  }
  function crewIcon(id, o) {
    o = o || {};
    return withM({ w: 3.4, k: 1 }, function () {
      var card = G("8,8 112,7 113,112 7,113", o.blank ? "paper" : "white", { c: "mud", w: 3 }) + L("14,14 106,13 107,106 13,107 14,14", { c: "mud", w: 1.6, dash: "5 3", poly: true });
      var inner = tf("translate(12 22) scale(0.48)", withM({ w: 4.4, k: 1.7, blank: !!o.blank }, function () { return crewInner(id, {}); }));
      return svg("lw-crew-icon" + (o.blank ? " lw-crew-icon--blank" : ""), 120, 120, o.blank ? "Not met yet" : nameOf("crew", id),
        g("lw-crew-card", card) + inner, o);
    });
  }

  /* ---------------------------------------------------------------- Rotes, Choruses, the page */

  /* a line of handwriting from one point to another: joined-up scribble broken into words */
  function scrib(x0, y0, x1, y1, o) {
    o = o || {};
    var len = Math.sqrt((x1 - x0) * (x1 - x0) + (y1 - y0) * (y1 - y0)), n = Math.max(3, Math.round(len / 3)), out = "", pts = [], i, t, h;
    var nx = -(y1 - y0) / len, ny = (x1 - x0) / len, word = 0, amp = o.amp || 1.6, lim;
    for (i = 0; i <= n; i++) {
      t = i / n; h = Math.sin(i * 2.4 + x0 * 0.7 + y0) * amp * 0.8 + ((i % 2) ? amp : -amp);
      pts.push(r1(x0 + (x1 - x0) * t + nx * h) + "," + r1(y0 + (y1 - y0) * t + ny * h));
      word++; lim = 4 + ((i * 7 + Math.round(x0 + y0)) % 5);
      if (word >= lim || i === n) {
        if (pts.length > 1) out += L(pts.join(" "), { w: o.w || 1.5, j: 0.15, c: o.c || "ink" });
        pts = []; word = 0; i++;
      }
    }
    return out;
  }
  /* rows of print: broken bars like set type */
  function printRows(x0, x1, y0, y1, step, o) {
    o = o || {};
    var out = "", y, k = 0, dashes = ["13 3 8 3 19 3 6 3", "7 3 16 3 10 3 12 3", "18 3 6 3 9 3 14 3", "10 3 12 3 5 3 17 3"];
    for (y = y0; y <= y1; y += step, k++) {
      out += L(x0 + "," + y + " " + (k % 4 === 3 ? r1(x0 + (x1 - x0) * 0.6) : x1) + "," + y, { w: o.w || 2, j: 0, dash: dashes[k % 4], c: o.c || "ink" });
    }
    return out;
  }
  function P(s, fill, o) { o = o || {}; if (!o.w) o.w = 3.6; if (o.j == null) o.j = 0.6; return G(s, fill || "white", o); }
  function crease(s) { return L(s, { c: "fog", w: 1.8, poly: true, j: 0.3 }); }
  function zig(a, b, c) { return L(a + " " + b + " " + c, { w: 2.8, poly: true, j: 0.4 }); }
  function fan(cx, cy, r, a0, a1, n, first) {
    var out = "", i, a, b, p, q, fills = first === "fog" ? ["fog", "white"] : ["white", "fog"];
    for (i = 0; i < n; i++) {
      a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; b = (a0 + (a1 - a0) * (i + 1) / n) * Math.PI / 180;
      p = r1(cx + r * Math.cos(a)) + "," + r1(cy - r * Math.sin(a)); q = r1(cx + (r - (i % 2 ? 5 : 0)) * Math.cos(b)) + "," + r1(cy - (r - (i % 2 ? 5 : 0)) * Math.sin(b));
      out += P(cx + "," + cy + " " + p + " " + q, fills[i % 2], { w: 3 });
    }
    return out;
  }

  var ROTE = [
    /* 0: crane */
    function () {
      return { name: "crane", mouth: [186, 68], piv: { wl: [100, 112], wr: [110, 112], hd: [158, 50], tl: [74, 112] },
        wr: P("88,112 134,112 138,36", "fog"),
        tl: P("80,114 66,110 30,54 47,64") + crease("70,110 40,62"),
        legs: zig("94,142", "89,152", "96,162") + zig("108,142", "113,152", "106,162") + L("89,162 101,162", { w: 3 }) + L("100,162 112,162", { w: 3 }),
        body: P("68,112 134,112 114,142 88,142") + F("88,142 114,142 101,126", "fog", { poly: true, m: 0 }) + O("68,112 134,112 114,142 88,142", { poly: true, w: 3.6, j: 0.6 }) +
          P("120,114 136,110 164,50 154,46") + crease("128,112 158,50"),
        hd: P("154,46 164,50 186,70 160,62") + dot(163, 55, 2.2),
        wl: P("72,112 130,112 90,40") + crease("90,40 102,112") + scrib(84, 101, 120, 101) + scrib(88, 90, 112, 90) };
    },
    /* 1: dart */
    function () {
      return { name: "dart", amp: 0.3, mouth: [182, 124], piv: { wl: [106, 106], wr: [110, 102], hd: [150, 116], tl: [42, 96] },
        wr: P("56,92 166,112 96,44", "fog"),
        tl: P("48,98 20,74 26,104") + P("46,104 18,112 34,122", "fog", { w: 3 }),
        legs: zig("86,130", "81,146", "90,162") + zig("112,128", "117,146", "108,162") + L("83,162 96,162", { w: 3 }) + L("102,162 115,162", { w: 3 }),
        body: P("38,98 178,120 66,133") + crease("44,102 170,120"),
        hd: P("146,113 182,120 160,137") + crease("150,116 172,124") + dot(157, 123, 2.2),
        wl: P("42,94 172,116 52,54") + crease("52,54 108,106") + scrib(58, 82, 118, 100) + scrib(56, 70, 86, 80) };
    },
    /* 2: hat-boat gull, seen from the front */
    function () {
      return { name: "hat-boat gull", amp: 0.35, mouth: [100, 100], piv: { wl: [72, 102], wr: [128, 102], hd: [100, 102], tl: [100, 140] },
        wr: P("114,100 138,104 190,90 180,62") + crease("126,102 184,76"),
        tl: P("94,140 106,140 100,152", "fog", { w: 3 }),
        legs: zig("88,140", "83,152", "90,162") + zig("112,140", "117,152", "110,162") + L("83,162 96,162", { w: 3 }) + L("104,162 117,162", { w: 3 }),
        body: P("54,102 146,102 128,140 72,140") + F("72,140 128,140 100,121", "fog", { poly: true, m: 0 }) + O("54,102 146,102 128,140 72,140", { poly: true, w: 3.6, j: 0.6 }) +
          crease("54,102 100,121 146,102") + scrib(62, 108, 92, 114),
        hd: P("78,102 122,102 100,52") + P("93,80 107,80 100,101", "fog", { w: 3 }) + dot(92, 74, 2.6) + dot(109, 70, 1.8),
        wl: P("62,104 86,100 20,58 10,88") + crease("74,102 16,74") };
    },
    /* 3: pleated fan */
    function () {
      return { name: "pleated fan", mouth: [172, 76], piv: { wl: [104, 116], wr: [108, 112], hd: [144, 66], tl: [78, 124] },
        wr: fan(108, 112, 46, 40, 88, 3, "fog"),
        tl: fan(78, 124, 66, 100, 196, 6),
        legs: zig("94,140", "90,152", "96,162") + zig("110,134", "116,150", "110,162") + L("89,162 102,162", { w: 3 }) + L("104,162 117,162", { w: 3 }),
        body: P("70,126 122,100 138,116 98,143") + crease("76,128 132,110") + P("120,102 134,114 150,70 140,64"),
        hd: P("140,64 150,70 174,78 150,55") + dot(150, 64, 2.2),
        wl: fan(104, 116, 46, 62, 128, 4) + scrib(98, 100, 106, 78, { amp: 1.3 }) };
    }
  ];
  var RSTATE = {
    perched: { tilt: 0, wl: 0, wr: 0, hd: 0, tl: 0 },
    reciting: { tilt: -2, wl: -9, wr: 8, hd: -13, tl: -5 },
    hit: { tilt: -13, wl: -26, wr: 24, hd: 20, tl: 12 },
    low: { tilt: 6, wl: 30, wr: -22, hd: 34, tl: 22 }
  };
  function wrapText(str, n) {
    var w = String(str || "").split(/\s+/), lines = [], cur = "", i;
    for (i = 0; i < w.length; i++) {
      if (cur && (cur + " " + w[i]).length > n) { lines.push(cur); cur = w[i]; } else cur = cur ? cur + " " + w[i] : w[i];
    }
    if (cur) lines.push(cur);
    return lines;
  }
  var CREASES = [
    "M-55,-70L55,70M55,-70L-55,70M0,-70L0,70M-55,0L55,0",
    "M0,-70L0,70M-55,-70L0,-14L55,-70M-55,-30L0,26L55,-30",
    "M-55,0L55,0M0,-70L-55,0M0,-70L55,0M-55,34L55,34",
    "M-37,-70L-37,70M-18,-70L-18,70M0,-70L0,70M18,-70L18,70M37,-70L37,70"
  ];
  function creasePath(vv, w) {
    if (M.blank) return "";
    return '<path d="' + CREASES[vv] + '" fill="none" stroke="' + v("fog") + '" stroke-width="' + (w || 1.8) + '"/>';
  }
  function roteSheet(vv, sentence) {
    /* flat sheet, centred on 0,0, 110 x 140 */
    var lines = wrapText(sentence, 17).slice(0, 5), txt = "", i;
    for (i = 0; i < lines.length; i++) txt += T(-44, 22 + i * 12, lines[i], { size: 9.5, fill: "mud" });
    if (!lines.length) txt = scrib(-44, 20, 30, 20, { c: "mud" }) + scrib(-44, 31, 40, 31, { c: "mud" }) + scrib(-44, 42, 4, 42, { c: "mud" });
    return P("-55,-70 55,-71 56,70 -56,71") + g("lw-rote-creases", creasePath(vv)) +
      g("lw-rote-print", L("-44,-56 6,-56", { w: 5, j: 0 }) + printRows(-44, 44, -44, -4, 8)) + g("lw-rote-text", txt);
  }
  function roteInner(o) {
    o = o || {};
    var vv = ((+o.variant || 0) % 4 + 4) % 4, state = o.state || "perched", R = ROTE[vv](), st = RSTATE[state], marks = "", inner, m = R.mouth;
    if (state === "sheet") {
      return g("lw-rote lw-rote--v" + vv + " lw-rote--sheet", tf("translate(100 92) rotate(-5)", g("lw-rote-sheet", roteSheet(vv, o.sentence))));
    }
    if (state === "unfolding") {
      inner = g("lw-rote-sheet", P("26,152 66,96 172,100 156,158") + crease("46,124 164,128") + crease("118,98 104,155") +
          L("44,140 92,142", { w: 4, j: 0 }) + printRows(112, 152, 112, 144, 8)) +
        pivot("lw-rote-wing-l", 92, 98, P("66,96 120,98 80,36", "fog") + crease("92,97 82,44")) +
        pivot("lw-rote-wing-r", 146, 100, P("120,98 172,100 150,40") + crease("146,99 150,46") + scrib(132, 88, 158, 90)) +
        pivot("lw-rote-head", 150, 40, P("150,40 141,60 174,58") + dot(153, 51, 2.2)) +
        g("lw-rote-marks", L("60,70 50,58", { w: 3 }) + L("110,40 110,24", { w: 3 }) + L("178,74 190,64", { w: 3 }));
      return g("lw-rote lw-rote--v" + vv + " lw-rote--unfolding", inner);
    }
    if (!st) st = RSTATE.perched;
    function part(cls, key, pv, ang) {
      if (key === "wl" || key === "wr") ang = r1(ang * (R.amp || 1));
      return tf("rotate(" + ang + " " + pv[0] + " " + pv[1] + ")", pivot(cls, pv[0], pv[1], R[key]));
    }
    if (state === "reciting") {
      marks = L((m[0] + 8) + "," + (m[1] - 8) + " " + (m[0] + 20) + "," + (m[1] - 16), { w: 3 }) +
        L((m[0] + 10) + "," + (m[1] + 2) + " " + (m[0] + 25) + "," + (m[1] + 2), { w: 3 }) +
        L((m[0] + 7) + "," + (m[1] + 12) + " " + (m[0] + 18) + "," + (m[1] + 21), { w: 3 });
      if (vv === 2) marks = L("86,112 80,124", { w: 3 }) + L("100,116 100,130", { w: 3 }) + L("114,112 120,124", { w: 3 });
    }
    if (state === "hit") {
      marks = P("30,40 42,36 38,50", "white", { w: 2.4 }) + P("160,24 172,30 162,36", "white", { w: 2.4 }) + P("176,120 186,112 188,126", "fog", { w: 2.4 }) +
        P("24,120 34,126 22,132", "fog", { w: 2.4 }) + L("70,30 60,16", { w: 3 }) + L("140,150 152,160", { w: 3 });
    }
    var low = state === "low" ? P("26,132 58,114 72,138 40,156") + printRows(40, 62, 130, 142, 6, { w: 1.6 }) : "";
    var dents = state === "low" || state === "hit" ? L("92,120 98,126 94,132 102,136", { c: "fog", w: 2.4, poly: true }) : "";
    inner = part("lw-rote-wing-r", "wr", R.piv.wr, st.wr) + low + part("lw-rote-tail", "tl", R.piv.tl, st.tl) + g("lw-rote-legs", R.legs) +
      g("lw-rote-body", R.body + dents) + part("lw-rote-head", "hd", R.piv.hd, st.hd) + part("lw-rote-wing-l", "wl", R.piv.wl, st.wl);
    return g("lw-rote lw-rote--v" + vv + " lw-rote--" + state,
      tf("rotate(" + st.tilt + " 100 162)", inner) + (marks ? g("lw-rote-marks", marks) : ""));
  }
  function rote(o) {
    o = o || {};
    return withM({ w: 3.6, k: 1 }, function () {
      return svg("lw-rote-art", 200, 180, o.state === "sheet" ? "An Almanac sheet" : "A Rote", roteInner(o), o);
    });
  }

  /* one loose sheet for a Chorus */
  function sheetAt(cx, cy, w, h, deg, fill, kind) {
    var x = cx - w / 2, y = cy - h / 2, marks = "";
    if (kind !== 0) marks = h > w ? printRows(x + 5, x + w - 5, y + 8, y + h - 8, 7, { w: 1.6 }) : scrib(x + 5, cy - 2, x + w - 6, cy - 2) + (h > 16 ? scrib(x + 5, cy + 5, x + w * 0.6, cy + 5) : "");
    return tf("rotate(" + deg + " " + cx + " " + cy + ")", g("lw-chorus-sheet", P(rect(x, y, w, h), fill || "white", { w: 3 }) + marks));
  }
  function chorusOne(ph) {
    var n = ph === "beaten" ? 0 : ph, out = "", i;
    var smoke = ph === 1 ? S("150,200 120,176 86,160 60,128 64,92 40,66 52,30 30,0! 96,0! 104,32 92,60 112,88 106,124 128,150 160,176", "ink", { w: 2 }) +
        S("212,200 240,172 280,160 300,126 292,90 318,60 306,26 326,0! 360,0! 360,60 340,96 346,130 316,170 262,184 236,204", "ink", { w: 2 }) +
        L("70,90 82,108 78,128", { c: "fog", w: 2.4 }) + L("316,70 308,96 322,120", { c: "fog", w: 2.4 })
      : ph === 2 ? S("150,200 126,176 96,160 80,128 88,92 66,60 80,26 64,0! 104,0! 112,32 100,62 118,92 110,124 132,152 160,178", "ink", { w: 2 }) +
        cas("226,196 262,160 250,110 280,60 268,0", "ink", 12)
      : ph === 3 ? cas("150,196 118,150 130,100 104,50 116,0", "ink", 12)
      : L("180,196 174,150 184,104 176,56 182,10", { w: 3 });
    var chimney = G("142,300 146,214 214,214 218,300", "mud") + G("134,198 226,198 228,216 132,216", "mud") +
      L("146,238 214,238", { w: 2 }) + L("145,262 215,262", { w: 2 }) + L("144,286 216,286", { w: 2 }) + L("180,216 180,238", { w: 2 }) +
      L("162,238 162,262", { w: 2 }) + L("198,238 198,262", { w: 2 }) + L("180,262 180,286", { w: 2 }) +
      L("228,206 360,262", { w: 2.4 }) + L("132,206 0,268", { w: 2.4 });
    if (!n) {
      return g("lw-chorus-smoke", smoke) + g("lw-chorus-perch", chimney) +
        sheetAt(60, 280, 54, 30, -4, "white") + sheetAt(66, 272, 54, 30, 3, "white") + sheetAt(300, 284, 50, 28, 6, "white");
    }
    var nest = [[132, 190, 70, 22, -10, "fog"], [226, 190, 72, 22, 12, "white"], [180, 194, 90, 20, 2, "white"], [112, 178, 60, 20, -28, "white"],
      [250, 178, 60, 20, 30, "fog"], [156, 180, 64, 20, 8, "white"], [206, 178, 60, 20, -12, "white"], [92, 196, 50, 18, 14, "white"], [270, 196, 48, 18, -16, "white"]];
    var nn = [0, 9, 7, 4][n], nestS = "";
    for (i = 0; i < nn; i++) nestS += sheetAt.apply(null, nest[i]);
    var wingN = [0, 4, 3, 1][n], wl = "", wr = "", a;
    for (i = 0; i < wingN; i++) {
      a = -66 + i * 20;
      wl += tf("rotate(" + (a - 6) + " 148 150)", g("lw-chorus-sheet", P("148,150 142,58 174,64", i % 2 ? "fog" : "white", { w: 3 }) + scrib(152, 130, 156, 84)));
      wr += tf("rotate(" + (-a + 2) + " 214 150)", g("lw-chorus-sheet", P("214,150 190,62 222,54", i % 2 ? "white" : "fog", { w: 3 }) + scrib(210, 128, 206, 82)));
    }
    var droop = [0, 0, 8, 26][n];
    var head = P("184,122 206,118 238,54 222,48") + crease("196,120 230,54") +
      P("220,46 240,54 288,84 232,74") + L("236,64 280,82", { c: "fog", w: 2 }) + dot(237, 59, 3.2) + dot(228, 54, 1.8);
    var body = P("124,176 238,176 214,112 148,116") + F("148,116 214,112 182,146", "fog", { poly: true, m: 0 }) + O("124,176 238,176 214,112 148,116", { poly: true, w: 3.6 }) +
      crease("124,176 182,146 238,176") + scrib(140, 166, 176, 166) + scrib(196, 164, 226, 164);
    var loose = n === 2 ? sheetAt(52, 236, 44, 26, -24, "white") + sheetAt(316, 214, 40, 24, 30, "fog") :
      n === 3 ? sheetAt(48, 246, 44, 26, -18, "white") + sheetAt(318, 230, 40, 24, 24, "white") + sheetAt(92, 276, 46, 26, 8, "fog") +
        sheetAt(276, 276, 44, 24, -10, "white") + sheetAt(30, 190, 36, 22, 40, "white") : "";
    out = g("lw-chorus-smoke", smoke) + g("lw-chorus-perch", chimney) + g("lw-chorus-loose", loose) +
      pivot("lw-chorus-wing-l", 148, 150, wl) + pivot("lw-chorus-wing-r", 214, 150, wr) +
      g("lw-chorus-body", body + nestS) +
      tf("rotate(" + droop + " 196 120)", pivot("lw-chorus-head", 196, 120, head));
    return out;
  }
  function chorusTwo(ph) {
    var n = ph === "beaten" ? 0 : ph, i, out;
    var house = G("44,246 316,246 316,300 44,300", "ink") + L("90,250 90,300", { c: "fog", w: 2 }) + L("200,250 200,300", { c: "fog", w: 2 }) + L("280,250 280,300", { c: "fog", w: 2 }) +
      G("60,196 300,196 340,248 20,248", "ink") + L("56,214 304,214", { c: "fog", w: 2 }) + L("40,232 320,232", { c: "fog", w: 2 }) +
      L("120,198 112,246", { c: "fog", w: 2 }) + L("180,198 180,246", { c: "fog", w: 2 }) + L("240,198 248,246", { c: "fog", w: 2 }) +
      (n ? G(rect(226, 258, 34, 26), "ink", { c: "fog", w: 2.4 }) + L("243,258 243,284", { c: "fog", w: 2 }) + G(rect(140, 256, 38, 48), "ink", { c: "fog", w: 2.4 })
        : G(rect(226, 258, 34, 26), "lamp", { c: "fog", w: 2.4 }) + L("243,258 243,284", { w: 2 }) + L("226,271 260,271", { w: 2 }) +
          G(rect(140, 256, 38, 48), "paper", { c: "fog", w: 2.4 }) + G("140,256 124,262 124,300 140,300", "mud", { c: "fog", w: 2.4 }));
    if (!n) return g("lw-chorus-perch", house) + sheetAt(92, 190, 40, 14, -4, "white") + sheetAt(290, 240, 40, 16, 52, "white", 0);
    var wingN = [0, 6, 4, 2][n], wl = "", wr = "", t, x, y, len;
    for (i = 0; i < wingN; i++) {
      t = i / 5; x = 122 - t * 84; y = 140 + t * 44; len = 96 - t * 26;
      wl += sheetAt(x - 6, y + len / 2 - 6, 30, len, 24 + t * 16, i % 2 ? "fog" : "white", 0);
      wr += sheetAt(360 - x + 6, y + len / 2 - 6, 30, len, -(24 + t * 16), i % 2 ? "white" : "fog", 0);
    }
    var rows = "", k = 0, rx, ry;
    for (ry = 0; ry < 3; ry++) for (rx = 0; rx < 5 - ry; rx++, k++) {
      if (n === 3 && k % 3 === 1) continue;
      if (n === 2 && k % 5 === 2) continue;
      rows += sheetAt(118 + ry * 14 + rx * 31, 182 - ry * 22, 34, 44, (k % 2 ? 7 : -8) + ry * 2, k % 3 === 0 ? "fog" : "white");
    }
    var droop = [0, 0, 5, 14][n];
    var head = P("132,138 228,138 180,48") + crease("180,48 180,100") + crease("150,104 132,138") + crease("210,104 228,138") +
      P("162,100 198,100 186,176 176,180", "fog", { w: 3.4 }) + L("180,106 181,168", { w: 2 }) +
      C(158, 96, 6.5, "white", { w: 3 }) + dot(159, 97, 2.8) + C(202, 92, 4.2, "white", { w: 2.6 }) + dot(202, 92, 1.8);
    var loose = n === 2 ? sheetAt(40, 150, 40, 26, -30, "white") + sheetAt(326, 190, 36, 24, 22, "white") :
      n === 3 ? sheetAt(36, 140, 40, 26, -34, "white") + sheetAt(330, 150, 36, 24, 26, "fog") + sheetAt(60, 232, 44, 22, 10, "white") +
        sheetAt(298, 236, 42, 22, -8, "white") + sheetAt(180, 30, 34, 22, 14, "white") : "";
    out = g("lw-chorus-perch", house) + g("lw-chorus-loose", loose) + g("lw-chorus-body", rows) +
      pivot("lw-chorus-wing-l", 122, 140, wl) + pivot("lw-chorus-wing-r", 238, 140, wr) +
      tf("rotate(" + droop + " 180 132)", pivot("lw-chorus-head", 180, 132, head));
    return out;
  }
  function chorus(o) {
    o = o || {};
    var two = /2$/.test(String(o.id)), ph = o.phase === "beaten" ? "beaten" : Math.min(3, Math.max(1, +o.phase || 1));
    return withM({ w: 4, k: 1 }, function () {
      return svg("lw-chorus-art", 360, 300, two ? "The Sluice House Chorus" : "The Boiling House Chorus",
        g("lw-chorus lw-chorus--" + (two ? 2 : 1) + " lw-chorus--phase-" + ph, two ? chorusTwo(ph) : chorusOne(ph)), o);
    });
  }
  function pageInner(o) {
    o = o || {};
    var vv = ((+o.variant || 0) % 4 + 4) % 4;
    var sheet = P("14,10 168,8 188,28 188,250 12,252") + P("168,8 168,28 188,28", "fog", { w: 3 });
    var creases = g("lw-page-creases", tf("translate(100 130) scale(1.55 1.7)", creasePath(vv, 0.9)));
    if (o.blank) return g("lw-page lw-page--blank", sheet + creases);
    var print = L("30,36 112,36", { w: 7, j: 0 }) + L("30,48 132,48", { w: 2, j: 0 }) + printRows(30, 132, 60, 140, 10, { w: 2.4 }) +
      G(rect(30, 156, 66, 56), "paper", { w: 3 }) + F("31,190 46,186 62,191 78,186 95,190 95,211 31,211", "sea", { poly: true, m: 0 }) +
      L("31,190 46,186 62,191 78,186 95,190", { w: 2.4 }) + L("52,160 52,206", { w: 3 }) + L("46,170 58,170", { w: 2 }) + L("46,180 58,180", { w: 2 }) +
      C(80, 170, 6, "lamp", { w: 2.4 }) + printRows(104, 132, 162, 210, 10, { w: 2.4 }) + L("30,232 80,232", { w: 2, j: 0 }) + T(170, 242, "14", { font: "display", size: 9, anchor: "end", weight: 700 });
    var margin = scrib(142, 64, 180, 62, { c: "mud" }) + scrib(142, 74, 176, 73, { c: "mud" }) + scrib(142, 84, 180, 82, { c: "mud" }) + scrib(142, 94, 166, 93, { c: "mud" }) +
      L("140,58 136,76 140,98", { c: "mud", w: 1.8 }) + scrib(142, 170, 180, 168, { c: "mud" }) + scrib(142, 180, 172, 179, { c: "mud" }) + L("138,174 100,186", { c: "mud", w: 1.8 }) +
      L("106,180 100,186 108,188", { c: "mud", w: 1.8, poly: true });
    return g("lw-page", sheet + creases + g("lw-page-print", print) + g("lw-page-margin", margin));
  }
  function page(o) {
    o = o || {};
    return withM({ w: 3.6, k: 1 }, function () { return svg("lw-page-art", 200, 260, o.blank ? "A blank sheet" : "A page of the Almanac", pageInner(o), o); });
  }

  /* ---------------------------------------------------------------- people (half-length blocks) */

  var FOGGED = false;
  function sk(s) { return FOGGED ? "paper" : s; }
  function pHead(cx, cy, rx, ry, skin) {
    var s = cx + "," + (cy - ry) + " " + r1(cx + rx * 0.72) + "," + r1(cy - ry * 0.8) + " " + (cx + rx) + "," + r1(cy - ry * 0.2) + " " +
      r1(cx + rx * 0.95) + "," + r1(cy + ry * 0.38) + " " + r1(cx + rx * 0.58) + "," + r1(cy + ry * 0.86) + " " + cx + "," + (cy + ry) + " " +
      r1(cx - rx * 0.58) + "," + r1(cy + ry * 0.86) + " " + r1(cx - rx * 0.95) + "," + r1(cy + ry * 0.38) + " " + (cx - rx) + "," + r1(cy - ry * 0.2) + " " +
      r1(cx - rx * 0.72) + "," + r1(cy - ry * 0.8);
    return E(cx - rx - 1, cy + 2, 3.8, 5.6, sk(skin), { w: 3 }) + E(cx + rx + 1, cy + 2, 3.8, 5.6, sk(skin), { w: 3 }) + S(s, sk(skin));
  }
  function pFace(cx, cy, o) {
    o = o || {};
    if (FOGGED) {
      return g("lw-person-fogcut", L((cx - 15) + "," + (cy - 8) + " " + (cx + 13) + "," + (cy - 10), { c: "fog", w: 2.8 }) +
        L((cx - 12) + "," + (cy + 1) + " " + (cx + 16) + "," + cy, { c: "fog", w: 2.8 }) + L((cx - 13) + "," + (cy + 11) + " " + (cx + 9) + "," + (cy + 10), { c: "fog", w: 2.8 }));
    }
    var ex = o.ex || 8.5, ey = cy - 3, out = "", m = o.mouth || "flat", my = cy + (o.my || 13);
    if (o.eyes === "dot") out += dot(cx - ex, ey, 2.5) + dot(cx + ex, ey, 2.5);
    else if (o.eyes === "low") out += L((cx - ex - 3) + "," + (ey - 1) + " " + (cx - ex + 3) + "," + (ey + 1), { w: 3 }) + L((cx + ex - 3) + "," + (ey + 1) + " " + (cx + ex + 3) + "," + (ey - 1), { w: 3 });
    else out += L((cx - ex - 3) + "," + ey + " " + (cx - ex + 3) + "," + ey, { w: 3.2, j: 0.3 }) + L((cx + ex - 3) + "," + ey + " " + (cx + ex + 3) + "," + ey, { w: 3.2, j: 0.3 });
    if (o.brow === "flat") out += L((cx - ex - 4) + "," + (ey - 7) + " " + (cx - ex + 4) + "," + (ey - 7), { w: 2.4 }) + L((cx + ex - 4) + "," + (ey - 7) + " " + (cx + ex + 4) + "," + (ey - 7), { w: 2.4 });
    if (o.brow === "stern") out += L((cx - ex - 4) + "," + (ey - 9) + " " + (cx - ex + 4) + "," + (ey - 6), { w: 2.8 }) + L((cx + ex - 4) + "," + (ey - 6) + " " + (cx + ex + 4) + "," + (ey - 9), { w: 2.8 });
    if (o.brow === "up") out += L((cx - ex - 4) + "," + (ey - 7) + " " + (cx - ex + 4) + "," + (ey - 10), { w: 2.4 }) + L((cx + ex - 4) + "," + (ey - 10) + " " + (cx + ex + 4) + "," + (ey - 7), { w: 2.4 });
    if (o.glasses) out += O(ell(cx - ex, ey, 6.5, 6), { w: 2.2, j: 0.3 }) + O(ell(cx + ex, ey, 6.5, 6), { w: 2.2, j: 0.3 }) + L((cx - ex + 6) + "," + ey + " " + (cx + ex - 6) + "," + ey, { w: 2 });
    out += L((cx + 1) + "," + (cy - 1) + " " + (cx + 3) + "," + (cy + 6) + " " + (cx - 1) + "," + (cy + 6.5), { w: 2 });
    if (o.tash) out += S((cx - 11) + "," + (my - 3) + " " + cx + "," + (my - 6) + " " + (cx + 11) + "," + (my - 3) + " " + (cx + 9) + "," + (my + 1) + " " + cx + "," + (my - 2) + " " + (cx - 9) + "," + (my + 1), "ink", { w: 1.5 });
    else if (m === "smile") out += L((cx - 6) + "," + (my - 1) + " " + cx + "," + (my + 2.5) + " " + (cx + 6) + "," + (my - 1), { w: 2.6 });
    else if (m === "down") out += L((cx - 6) + "," + (my + 1.5) + " " + cx + "," + (my - 1) + " " + (cx + 6) + "," + (my + 1.5), { w: 2.6 });
    else if (m === "open") out += S(rect(cx - 3.5, my - 2, 7, 4.5), "ink", { w: 1.5 });
    else if (m === "side") out += L((cx - 2) + "," + my + " " + (cx + 7) + "," + (my - 1.5), { w: 2.6 });
    else out += L((cx - 5) + "," + my + " " + (cx + 5) + "," + my, { w: 2.6 });
    return g("lw-person-face", out);
  }
  function torso(cx, top, hw, fill, drop) {
    drop = drop || 22;
    return S((cx - hw) + ",246! " + (cx - hw) + "," + (top + drop + 10) + " " + (cx - hw + 12) + "," + r1(top + drop * 0.4) + " " + (cx - 13) + "," + top + "! " +
      (cx + 13) + "," + top + "! " + (cx + hw - 12) + "," + r1(top + drop * 0.4) + " " + (cx + hw) + "," + (top + drop + 10) + " " + (cx + hw) + ",246!", fill);
  }
  function neckOf(cx, y0, y1, skin, w) { w = w || 9; return S(rect(cx - w, y0, w * 2, y1 - y0), sk(skin)); }
  function hand(x, y, r, skin) { return C(x, y, r, sk(skin), { w: 3.2 }); }

  var PEOPLE = {
    "tam-marrow": function () {
      var s = "clay";
      return { back: "",
        body: S("46,246 58,226 100,222 142,226 154,246", "ink") + torso(100, 100, 58, "lamp", 34) +
          L("100,116 100,246", { w: 2.6 }) + dot(106, 150, 2.6) + dot(106, 184, 2.6) + dot(106, 216, 2.6) +
          S("84,100 100,118 90,140 74,116", "lamp", { w: 3.4 }) + S("116,100 100,118 110,140 126,116", "lamp", { w: 3.4 }) +
          G("124,152 142,150 143,176 125,178", "mud", { w: 3 }) + F("124,152 129,151.5 130,177 125,178", "ink", { poly: true, m: 0 }) +
          S(rect(119, 170, 30, 28), "lamp", { w: 3 }),
        head: neckOf(100, 82, 106, s, 8) + L("92,102 100,154 108,102", { w: 2.2 }) + C(100, 160, 10, "fog", { w: 3.4 }) + L("100,154 100,160 105,163", { w: 2, poly: true }) + L("100,148 100,151", { w: 4 }) +
          pHead(100, 60, 19, 25, s) + S("80,60 80,44 88,34 104,30 120,38 122,58 116,48 104,44 92,48 84,54", "ink", { m: 0 }) +
          cas("123,46 130,64", "lamp", 4.5) + L("129,62 131,67", { w: 3 }) + pFace(100, 64, { brow: "up", mouth: "side" }),
        prop: cas("4,222 196,212", "mud", 8) +
          S("34,140 56,132 74,196 64,222 38,220 30,180", "lamp") + S("166,140 144,132 126,196 136,216 162,214 170,180", "lamp") +
          hand(54, 222, 8, s) + hand(148, 215, 8, s) + L("40,206 62,208", { w: 2.4 }) + L("138,202 160,202", { w: 2.4 }) };
    },
    "odile-marrow": function () {
      var s = "paper", i, btn = "";
      for (i = 0; i < 7; i++) btn += dot(90, 104 + i * 21, 3, "fog") + dot(110, 104 + i * 21, 3, "fog");
      return { back: "",
        body: torso(100, 86, 50, "ink", 14) + S("84,72 116,72 118,90 82,90", "ink") + L("84,90 100,96 116,90", { c: "fog", w: 2 }) +
          L("100,96 100,246", { c: "fog", w: 1.8 }) + btn + L("66,112 63,206", { c: "fog", w: 1.8 }) +
          S(rect(48, 198, 20, 10), "fog", { w: 3 }) + S("50,208 66,208 68,228 59,238 50,228", sk(s), { w: 3.4 }) +
          (FOGGED ? "" : F("50,219 68,219 68,228 59,238 50,228", "ink", { poly: true, m: 0 })) + L("56,222 56,234", { c: "fog", w: 1.6 }) + L("61,222 61,236", { c: "fog", w: 1.6 }),
        head: neckOf(100, 64, 76, s, 7) + pHead(100, 44, 18, 23, s) +
          S("81,44 82,28 90,20 100,17 110,20 118,28 119,44 113,34 100,31 87,34", "ink", { m: 0 }) +
          L("84,30 88,25", { c: "fog", w: 2 }) + L("90,25 95,21", { c: "fog", w: 2 }) + L("98,22 103,19", { c: "fog", w: 2 }) + L("105,21 110,24", { c: "fog", w: 2 }) + L("112,25 116,30", { c: "fog", w: 2 }) +
          pFace(100, 48, { brow: "stern", mouth: "flat" }),
        prop: G("126,126 174,120 178,198 130,204", "mud") + L("134,134 170,130", { c: "ink", w: 1.8 }) + G("130,204 178,198 180,206 132,212", "clay", { w: 3 }) +
          cas("128,166 177,160", "white", 6) + cas("150,123 154,202", "white", 6) + C(152, 163, 4.4, "white", { w: 2.4 }) +
          S("136,96 152,104 162,150 156,178 138,176 132,140", "ink") + L("140,172 156,174", { c: "fog", w: 5 }) + hand(149, 184, 7.5, s) };
    },
    "nell-garrow": function () {
      var s = "clay";
      return { back: cas("131,130 168,34", "mud", 7) + G("142,22 194,42 191,51 139,31", "mud") +
          L("150,26 153,15", { w: 3.6 }) + L("161,30 164,19", { w: 3.6 }) + L("172,34 175,23", { w: 3.6 }) + L("183,38 186,27", { w: 3.6 }),
        body: S("42,246 44,160 52,140 62,138 66,246", sk(s)) + S("158,246 156,160 148,140 138,138 134,246", sk(s)) +
          torso(100, 118, 42, "fog", 18) + L("100,124 100,150") + dot(100, 132, 2.4) + dot(100, 142, 2.4) +
          cas("86,246 132,128", "mud", 7) + S("138,134 152,140 150,170 120,192 108,180 134,160", sk(s)) + hand(114, 186, 8.5, s),
        head: neckOf(100, 100, 124, s, 8) + S("76,84 80,74 84,96 78,100", "ink", { w: 2.4 }) + S("124,84 120,74 116,96 122,100", "ink", { w: 2.4 }) +
          pHead(100, 86, 20, 21, s) + pFace(100, 88, { eyes: "dot", brow: "up", mouth: "smile", my: 12 }) +
          L("82,70 82,96 100,109 118,96 118,70", { c: "lamp", w: 5, poly: true }) + L("82,70 82,96 100,109 118,96 118,70", { w: 1.4, poly: true, j: 0 }) +
          S("100,106 108,112 104,124 96,118", "lamp", { w: 2.6 }) + C(100, 109, 4, "lamp", { w: 2.6 }) +
          E(100, 62, 64, 12, "paper") + S("78,58 82,44 118,44 122,58 100,62", "paper") + L("60,62 100,68 140,62", { c: "mud", w: 2 }) +
          L("86,50 114,50", { c: "mud", w: 2 }) + L("46,60 60,64", { c: "mud", w: 2 }) + L("142,64 156,60", { c: "mud", w: 2 }),
        prop: "" };
    },
    "mr-pell": function () {
      var s = "paper";
      return { back: cas("32,246 34,58", "mud", 7) + S("23,16 45,16 47,60 21,60", "mud") + F("22,40 46,40 47,60 21,60", "sea", { m: 0 }) + O("23,16 45,16 47,60 21,60"),
        body: torso(104, 94, 52, "fog", 14) +
          G("74,116 134,116 144,246 64,246", "white") + L("78,116 86,96", { w: 3 }) + L("130,116 122,96", { w: 3 }) + L("70,190 138,190", { w: 2 }) +
          S("52,118 70,112 66,170 46,174", "fog") + S("138,112 154,120 160,178 142,180", "fog") +
          S("142,178 160,176 162,234 146,238", FOGGED ? "paper" : "sea") + hand(154, 240, 9, FOGGED ? "paper" : "sea") +
          L("78,98 97,152 116,98", { w: 2 }) + G(rect(83, 150, 28, 19), "paper", { w: 2.6 }) +
          F(rect(86, 154, 6, 11), "lamp", { poly: true, m: 0 }) + F(rect(94, 154, 6, 11), "sea", { poly: true, m: 0 }) + F(rect(102, 154, 6, 11), "mud", { poly: true, m: 0 }),
        head: neckOf(92, 84, 100, s, 8) + pHead(86, 64, 18, 23, s) +
          S("66,62 69,56 72,70 67,72", "fog", { w: 2.4 }) + S("106,62 103,56 100,70 105,72", "fog", { w: 2.4 }) +
          C(78, 45, 6.5, "white", { w: 2.6 }) + C(94, 44, 6.5, "white", { w: 2.6 }) + L("84,44 88,44", { w: 2.4 }) + L("71,46 68,56", { w: 2 }) + L("101,45 104,55", { w: 2 }) +
          pFace(86, 68, { eyes: "low", mouth: "open", brow: "up" }),
        prop: S("44,172 62,166 46,134 30,142", FOGGED ? "paper" : "lamp") + hand(35, 138, 9, FOGGED ? "paper" : "lamp") };
    },
    "joss-binnie": function () {
      var s = "clay";
      return { back: "",
        body: torso(100, 136, 78, "mud", 14) + F("86,136 114,136 100,162", "white", { poly: true, m: 0 }) + L("84,136 100,164 116,136", { w: 4, poly: true }) + L("100,164 100,246") +
          dot(107, 186, 2.8) + dot(107, 216, 2.8) +
          G(rect(53, 164, 11, 16), "white", { w: 2.4 }) + G(rect(66, 167, 10, 13), "white", { w: 2.4 }) + G(rect(42, 178, 38, 36), "mud", { w: 3.4 }) +
          L("72,214 78,224 70,232 76,242", { c: "paper", w: 2.4 }) +
          G(rect(126, 165, 10, 15), "white", { w: 2.4 }) + G(rect(140, 168, 10, 12), "white", { w: 2.4 }) + G(rect(120, 178, 38, 36), "mud", { w: 3.4 }) +
          L("44,188 80,188", { w: 2 }) + L("122,188 158,188", { w: 2 }) +
          L("88,140 100,196 112,140", { w: 2 }) + cas("100,194 100,220", "lamp", 6) + L("98,220 100,226 102,220", { w: 2.4, poly: true }),
        head: neckOf(100, 120, 138, s, 11) + pHead(100, 104, 25, 21, s) + pFace(100, 106, { brow: "flat", tash: true, my: 12 }) +
          S("70,92 76,74 100,68 126,74 132,90 100,84", "fog") + S("66,94 100,85 136,93 142,101 100,95 62,101", "fog") + L("86,74 100,72 114,74", { w: 2 }),
        prop: "" };
    },
    "ada-quoy": function () {
      var s = "clay", a = "36,106 58,112 60,140 38,142";
      function arm(mm) {
        return S(mm(a), "white") + S(mm(rect(36, 138, 26, 9)), "white", { w: 3 }) + S(mm("42,148 58,148 58,172 44,172"), sk(s)) +
          S(mm("36,164 64,162 66,186 52,194 34,188"), FOGGED ? "paper" : "mud") + L(mm("38,170 62,168"), { w: 2.4 });
      }
      var spokes = "", i, an;
      for (i = 0; i < 8; i++) {
        an = (i * 45 + 22) * Math.PI / 180;
        spokes += L("100,238 " + r1(100 + 76 * Math.cos(an)) + "," + r1(238 - 76 * Math.sin(an)), { w: 6 });
        spokes += L(r1(100 + 78 * Math.cos(an)) + "," + r1(238 - 78 * Math.sin(an)) + " " + r1(100 + 94 * Math.cos(an)) + "," + r1(238 - 94 * Math.sin(an)), { w: 7 });
      }
      return { back: "",
        body: torso(100, 98, 64, "white", 18) + L("86,98 100,114 114,98", { w: 3, poly: true }) + L("100,114 100,170", { w: 2 }),
        head: neckOf(100, 82, 102, s, 10) + S("75,60 80,52 84,68 78,72", "fog", { w: 2.4 }) + S("125,60 120,52 116,68 122,72", "fog", { w: 2.4 }) +
          pHead(100, 62, 22, 23, s) + pFace(100, 66, { brow: "stern", mouth: "down" }) +
          S("126,40 140,34 138,48", "lamp", { w: 3 }) + S("126,44 140,54 130,56", "lamp", { w: 3 }) +
          S("77,58 79,40 100,31 121,40 123,58 112,49 100,47 88,49", "lamp") + C(124, 43, 5.5, "lamp", { w: 3 }),
        prop: spokes + O(ell(100, 238, 78, 78), { w: 13 }) + O(ell(100, 238, 78, 78), { w: 5, c: "mud" }) + C(100, 238, 12, "ink") +
          arm(function (x) { return x; }) + arm(function (x) { return mir(x, 100); }) };
    },
    "wat-tulloch": function () {
      var s = "clay";
      return { back: cas("170,246 168,30", "mud", 7) + L("168,34 168,10", { w: 5 }) + L("168,44 182,42 188,30 182,22", { w: 5 }),
        body: torso(96, 124, 62, "ink", 16) + L("70,150 84,158 96,150 108,158 122,150", { c: "fog", w: 2.2, poly: true }) +
          L("70,164 84,172 96,164 108,172 122,164", { c: "fog", w: 2.2, poly: true }) + L("82,124 96,132 110,124", { c: "fog", w: 2.2 }) +
          S("136,130 156,134 176,148 172,164 150,158 134,150", "ink") + hand(170, 156, 9, s),
        head: neckOf(96, 108, 126, s, 11) + pHead(96, 92, 23, 21, s) + pFace(96, 94, { brow: "flat", mouth: "down", eyes: "dot", my: 12 }) +
          cas("104,107 124,112", "ink", 4.5) + G("122,102 134,102 133,116 123,116", "mud", { w: 3 }) +
          S("72,86 75,64 96,54 118,64 121,86 96,80", "sea") + S("69,82 96,75 124,82 125,93 96,86 68,93", "sea") +
          L("82,62 81,76", { w: 2 }) + L("96,58 96,74", { w: 2 }) + L("110,62 111,76", { w: 2 }) + L("80,81 80,89", { w: 2 }) + L("96,78 96,86", { w: 2 }) + L("112,81 112,89", { w: 2 }),
        prop: cas("50,128 30,160 28,206 44,236 66,236 82,206 78,160 60,128", "clay", 12) + L("32,170 40,176", { w: 2 }) + L("30,190 38,196", { w: 2 }) + L("34,212 42,216", { w: 2 }) +
          L("72,170 80,176", { w: 2 }) + L("74,192 82,198", { w: 2 }) + L("68,214 76,220", { w: 2 }) + L("48,138 56,142", { w: 2 }) };
    },
    "auntie-geok": function () {
      var s = "paper", ribs = "", i, xs = [14, 44, 76, 108, 140, 170, 192], ys = [68, 62, 60, 60, 62, 64, 70], beads = "";
      for (i = 0; i < 7; i++) ribs += L("108,12 " + xs[i] + "," + ys[i], { w: 2 });
      for (i = 0; i < 6; i++) beads += L((118 + i * 10) + ",170 " + (118 + i * 10) + ",198", { w: 1.6 }) + dot(118 + i * 10, 176 + (i % 2) * 2, 3, i === 2 ? "lamp" : "ink") + dot(118 + i * 10, 188 + (i % 3), 3) + dot(118 + i * 10, 194, 3);
      return { back: G(rect(172, 60, 12, 190), "mud") + cas("160,58 164,200", "mud", 6) + L("158,120 186,124", { c: "white", w: 3 }) + L("158,128 186,132", { c: "white", w: 3 }) + L("158,136 186,140", { c: "white", w: 3 }) +
          S("2,76 26,38 68,16 108,9 150,18 182,40 198,74! 170,64 140,70 108,62 76,70 44,64 14,74", "lamp") + ribs + L("108,10 108,2", { w: 4 }),
        body: torso(84, 160, 36, "ink", 12) + L("84,162 84,200", { c: "fog", w: 2 }) + L("80,172 88,172", { c: "fog", w: 2.4 }) + L("80,184 88,184", { c: "fog", w: 2.4 }),
        head: neckOf(84, 146, 162, s, 7) + C(84, 106, 9, "fog", { w: 3 }) + pHead(84, 132, 19, 19, s) +
          S("65,130 67,116 84,110 101,116 103,130 94,122 84,120 74,122", "fog", { m: 0 }) + pFace(84, 136, { mouth: "smile", eyes: "low", my: 10 }) +
          S("64,126 84,121 104,126 110,136 84,131 58,136", "sea"),
        prop: G("0,200 200,196 200,246 0,246", "mud") + L("0,208 200,204", { w: 2 }) + L("0,200 200,196", { c: "clay", w: 3 }) +
          G(rect(10, 214, 44, 30), "ink", { w: 3 }) + G(rect(16, 222, 32, 22), "fog", { w: 2.6 }) + F(rect(20, 228, 24, 8), "lamp", { poly: true, m: 0 }) +
          G(rect(110, 168, 68, 32), "paper", { c: "ink", w: 4 }) + L("110,182 178,182", { w: 2.4 }) + beads +
          S("46,182 66,178 76,200 54,204", "white") + L("52,186 60,200", { w: 1.8 }) + S("122,182 102,178 94,200 114,204", "white") + L("116,186 108,200", { w: 1.8 }) +
          hand(70, 204, 7, s) + hand(108, 202, 7, s) };
    },
    "salmah-daud": function () {
      var s = "mud", net = "", i;
      for (i = 0; i < 7; i++) net += L((112 + i * 13) + ",182 " + (128 + i * 13) + ",246", { w: 1.8 }) + L((196 - i * 13) + ",190 " + (160 - i * 13) + ",246", { w: 1.8 });
      return { back: S("112,50 130,58 136,82 122,74", "sea") +
          "",
        body: S("30,246 34,210 62,190 96,200 134,188 176,208 188,246", "ink") + L("60,214 96,226 132,214", { c: "fog", w: 2 }) +
          torso(96, 96, 46, "white", 18) + L("84,96 96,110 108,96", { w: 3, poly: true }) +
          S("50,114 66,108 72,142 58,146", "white") + L("58,136 70,132", { w: 2 }) + S("58,146 72,142 92,172 82,180", sk(s)) +
          S("142,114 126,108 122,142 136,146", "white") + L("124,132 136,136", { w: 2 }) + S("122,142 136,146 136,178 124,176", sk(s)),
        head: neckOf(96, 80, 100, s, 8) + pHead(96, 60, 20, 22, s) + pFace(96, 64, { eyes: "low", mouth: "flat" }) +
          S("74,62 76,40 96,29 116,40 118,62 110,47 96,43 82,47", "sea") + L("82,42 96,36 110,42", { w: 2 }),
        prop: L("6,200 16,176 30,200", { w: 3 }) + S("10,204 16,188 26,192 24,204", "sea", { w: 2.6 }) + G("2,202 34,200 30,246 6,246", "fog") + L("5,214 32,212", { w: 2 }) +
          F("108,178 186,190 200,246 118,246", "paper", { m: 0 }) + net + L("108,180 150,182 192,190", { w: 2.6 }) +
          G("76,146 83,144 92,186 85,188", "clay", { w: 2.8 }) + L("84,160 86,172", { w: 1.6 }) + L("88,186 118,196", { w: 1.6 }) +
          hand(86, 178, 7.5, s) + hand(130, 180, 7.5, s) };
    },
    "kit-seah": function () {
      var s = "paper";
      return { back: G("44,218 156,216 158,246 42,246", "clay") + L("46,230 156,228", { w: 2 }) + L("72,219 72,244", { w: 2 }) + L("128,218 128,244", { w: 2 }) +
          S(rect(84, 198, 12, 20), "ink", { w: 3 }) + S(rect(104, 198, 12, 20), "ink", { w: 3 }),
        body: S("70,100 88,92 112,92 130,100 140,204! 60,204!", "mud") + L("100,104 100,204") + L("86,94 100,108 114,94", { w: 3, poly: true }) +
          dot(106, 126, 2.6) + dot(106, 150, 2.6) + dot(106, 174, 2.6) + S(rect(70, 160, 18, 18), "mud", { w: 2.6 }) +
          S("70,100 58,106 52,142 68,146", "mud") + E(60, 147, 11, 5.5, "mud", { w: 3 }) + E(60, 155, 11, 5.5, "mud", { w: 3 }) + hand(60, 166, 5.5, s) +
          S("130,100 144,106 158,86 146,76", "mud") + E(153, 78, 10, 6, "mud", { w: 3 }) + E(155, 70, 10, 6, "mud", { w: 3 }) +
          S("150,66 161,66 160,46 152,46", sk(s), { w: 3.2 }),
        head: neckOf(100, 84, 96, s, 6) + cas("83,72 73,46", "lamp", 5) + L("72,44 73,50", { w: 3 }) + cas("117,72 127,46", "lamp", 5) + L("128,44 127,50", { w: 3 }) +
          pHead(100, 68, 18, 18, s) + S("81,68 82,54 100,47 118,54 119,68 112,60 100,58 88,60", "ink", { m: 0 }) + pFace(100, 72, { eyes: "dot", mouth: "flat", my: 10, ex: 7.5 }),
        prop: L("146,42 166,42", { w: 5.5 }) + L("156,40 156,22 166,10 180,16 178,30", { w: 5 }) + hand(156, 44, 6.5, s) };
    },
    "mrs-raman": function () {
      var s = "mud", holes = "", i, j;
      for (i = 0; i < 4; i++) for (j = 0; j < 6; j++) holes += ((i * 6 + j) % 5 === 1 || (i === 0 && j < 3)) ? C(46 + j * 11, 160 + i * 11 - j * 0.6, 3, "lamp", { w: 2 }) : dot(46 + j * 11, 160 + i * 11 - j * 0.6, 1.8);
      return { back: F(rect(18, 18, 164, 194), "fog", { poly: true, m: 0 }) + L("100,20 100,60", { c: "paper", w: 3 }) + L("20,60 180,60", { c: "paper", w: 3 }),
        body: torso(92, 108, 46, "white", 18) + S("56,130 78,110 132,152 130,212 96,212", "sea") + L("62,130 80,116 128,156", { c: "lamp", w: 2.6 }) +
          S("46,126 60,118 62,170 44,172", "white") + S("138,126 124,118 118,166 132,170", sk(s)),
        head: neckOf(92, 92, 110, s, 8) + C(116, 60, 9, "ink", { w: 2 }) + pHead(92, 72, 20, 22, s) +
          S("72,72 73,56 82,48 92,46 102,48 111,56 112,72 104,60 92,54 80,60", "ink", { m: 0 }) + L("92,47 92,56", { c: "fog", w: 1.8 }) +
          pFace(92, 78, { glasses: true, mouth: "side", my: 11 }) + L("76,76 70,100 84,113", { w: 1.6 }) + L("108,76 114,100 100,113", { w: 1.6 }),
        prop: G("36,150 110,146 112,200 38,204", "clay") + holes + hand(40, 178, 7.5, s) + hand(110, 174, 7.5, s) +
          tf("translate(158 146)", tiffin()) +
          G("0,206 200,206 200,228 0,228", "mud") + F(rect(0, 228, 200, 20), "ink", { poly: true, m: 0 }) +
          G(rect(4, 4, 192, 14), "mud") + G(rect(4, 4, 14, 204), "mud") + G(rect(182, 4, 14, 204), "mud") };
    },
    "bern-rozario": function () {
      var s = "clay", t = "76,94 88,102 86,156 70,156 72,116";
      return { back: cas("186,246 184,60", "mud", 7) + G("168,12 198,12 197,64 170,64", "clay") + L("176,18 176,56", { c: "mud", w: 2 }) + L("190,18 190,56", { c: "mud", w: 2 }),
        body: S("28,246 26,150 40,114 70,98 130,98 160,114 174,150 172,246", s) +
          S("64,102 80,99 90,124 110,124 120,99 136,102 148,152 150,246 50,246 52,152", "white") + L("52,160 50,246", { w: 2.4 }) + L("148,160 150,246", { w: 2.4 }) +
          L("70,200 130,200 128,246", { c: "fog", w: 2 }) +
          S("160,150 176,146 192,152 190,168 164,168", s) + hand(185, 156, 10, s),
        head: neckOf(100, 80, 104, s, 13) + pHead(100, 60, 23, 22, s) + S("78,58 80,42 100,35 120,42 122,58 114,48 100,46 86,48", "ink", { m: 0 }) +
          pFace(100, 62, { tash: true, eyes: "dot", brow: "up" }) +
          S(t, "white") + F("70.5,144 86,144 86,150 70.5,150", "sea", { poly: true, m: 0 }) + O(t) +
          S(mir(t, 100), "white") + F("114,144 129.5,144 129.5,150 114,150", "sea", { poly: true, m: 0 }) + O(mir(t, 100)),
        prop: "" };
    },
    "mat-kadir": function () {
      var s = "clay";
      return { back: "",
        body: torso(100, 100, 42, "white", 16) + S("88,96 100,104 112,96 114,106 100,112 86,106", "white", { w: 3 }) +
          G("80,126 120,126 126,246 74,246", "sea") + L("82,126 88,104", { w: 3 }) + L("118,126 112,104", { w: 3 }) +
          C(92, 144, 5, "clay", { w: 2.4 }) + C(101, 142, 5, "clay", { w: 2.4 }) + C(110, 144, 5, "clay", { w: 2.4 }) + G(rect(85, 146, 31, 22), "sea", { w: 3 }) +
          S("132,112 144,118 146,194 134,194", "white") + hand(140, 200, 7, s),
        head: neckOf(100, 84, 102, s, 7) + cas("119,52 127,68", "white", 5) + pHead(100, 64, 18, 22, s) + pFace(100, 68, { brow: "flat", mouth: "flat" }) +
          S("81,56 82,38 100,33 118,38 119,56 100,51", "white") + L("82,48 100,44 118,48", { w: 2 }),
        prop: S("72,200 78,188 86,184 94,188 98,200", "fog") + L("86,184 86,178", { w: 3 }) + L("118,206 118,176", { w: 5 }) + L("130,206 130,180", { w: 5 }) +
          G(rect(100, 192, 12, 14), "lamp", { w: 2.6 }) + L("106,192 106,187", { w: 3 }) +
          G("50,206 150,204 152,246 48,246", "mud") + L("52,224 150,222", { w: 2 }) +
          cas("62,208 100,176 138,208", "clay", 6) +
          S("56,118 70,110 78,150 96,170 88,182 60,158", "white") + hand(96, 178, 8, s) };
    },
    "colm-shand": function () {
      var s = "paper", sp = "", i, x, y;
      for (i = 0; i < 4; i++) {
        x = 84 + i * 15; y = 112 + i * 23;
        sp += L((x + 8) + "," + (y - 4) + " " + (x + 16) + "," + (y - 12), { w: 5 }) + C(x + 19, y - 15, 5.5, "fog", { w: 3 }) + L((x + 19) + "," + (y - 19) + " " + (x + 23) + "," + (y - 23), { c: "paper", w: 3 }) +
          L((x - 6) + "," + (y + 6) + " " + (x + 8) + "," + (y - 6), { w: 2 });
      }
      return { back: L("48,246 44,204 32,188", { w: 3.4 }) + S("40,214 52,212 56,246 38,246", "fog", { w: 3 }),
        body: torso(104, 94, 42, "fog", 16) + L("92,94 104,108 116,94", { w: 3, poly: true }) +
          G("66,108 82,96 152,200 136,212", "mud") + sp +
          S("58,112 72,104 76,162 58,164", "fog") + S(rect(56, 158, 22, 8), "fog", { w: 3 }) + S("59,166 75,166 75,224 61,226", FOGGED ? "paper" : "ink") + hand(68, 232, 8.5, FOGGED ? "paper" : "ink"),
        head: neckOf(104, 76, 96, s, 7) + S("84,44 84,26 94,16 106,13 118,17 124,28 124,44", "ink") + pHead(104, 56, 18, 23, FOGGED ? "paper" : "clay") +
          (FOGGED ? "" : F("87,46 121,46 122,58 86,58", "paper", { m: 0 })) + pFace(104, 56, { eyes: "dot", mouth: "smile", my: 14 }) +
          L("85,34 123,34", { w: 6 }) + C(96, 33, 7.5, "fog", { w: 3.4 }) + C(113, 33, 7.5, "fog", { w: 3.4 }),
        prop: G(rect(140, 142, 38, 54), "lamp") + E(159, 142, 19, 5, "lamp", { w: 3 }) + F(rect(141, 158, 36, 18), "white", { poly: true, m: 0 }) +
          L("146,164 172,164", { w: 3.4 }) + L("148,171 168,171", { w: 2 }) + O(rect(140, 142, 38, 54), { poly: true }) +
          S("136,106 150,112 158,150 142,154", "fog") + S("142,154 158,150 186,176 180,192 148,172", FOGGED ? "paper" : "ink") + hand(182, 186, 8, FOGGED ? "paper" : "ink") };
    },
    "rhona-flett": function () {
      var s = "clay";
      return { back: cas("162,246 152,204", "mud", 6) + G("140,194 166,190 168,204 142,208", "fog", { w: 3.4 }),
        body: torso(100, 102, 58, "sea", 18) + L("88,102 100,114 112,102", { w: 3, poly: true }) +
          G("76,122 124,122 132,246 68,246", "mud") + L("78,122 86,106", { w: 3.4 }) + L("122,122 114,106", { w: 3.4 }) +
          C(92, 212, 3.2, "paper", { w: 2 }) + C(112, 226, 2.6, "paper", { w: 2 }) + dot(104, 206, 2) + C(84, 232, 2.4, "paper", { w: 2 }) + dot(118, 210, 1.8) + C(100, 136, 2.6, "paper", { w: 2 }) + dot(110, 142, 1.8) +
          S("40,120 58,114 62,156 42,162", "sea") + S("160,120 142,114 138,156 158,162", "sea") + L("42,156 62,152", { w: 2.4 }) + L("158,156 138,152", { w: 2.4 }),
        head: neckOf(100, 86, 106, s, 9) + pHead(100, 66, 21, 22, s) + pFace(100, 70, { brow: "flat", mouth: "smile" }) +
          S("94,36 80,14 101,27", "lamp", { w: 3.4 }) + S("106,36 124,16 101,27", "lamp", { w: 3.4 }) +
          S("78,64 80,46 100,37 120,46 122,64 112,53 100,51 88,53", "lamp") + C(100, 37, 6.5, "lamp", { w: 3.4 }),
        prop: S("158,156 138,150 68,168 54,184 66,198 148,184", sk(s)) + hand(60, 188, 10, s) +
          S("42,156 62,150 136,170 148,186 134,198 52,184", sk(s)) + hand(142, 186, 10, s) + L("136,182 144,180", { w: 2 }) +
          cas("118,168 114,194", "lamp", 7) };
    }
  };

  function personInner(id, o) {
    o = o || {};
    var fog = o.state === "fogged", out;
    if (id === "ferry-hand") {
      return g("lw-person lw-person--ferry-hand lw-person--" + (fog ? "fogged" : "clear"),
        tf("translate(-30 -58) scale(1.15)", withM({ w: 4, k: 0.8 }, function () { return figureInner({ worn: o.worn, pose: "stand", skin: o.skin, fogged: fog }); })));
    }
    if (!PEOPLE[id]) return "";
    FOGGED = fog;
    try { out = PEOPLE[id](); } finally { FOGGED = false; }
    return g("lw-person lw-person--" + id + " lw-person--" + (fog ? "fogged" : "clear"),
      g("lw-person-back", out.back) + g("lw-person-body", out.body) + g("lw-person-head", out.head) + g("lw-person-prop", out.prop));
  }
  function person(id, o) {
    o = o || {};
    return withM({ w: 4, k: 1 }, function () {
      return svg("lw-person-art", 200, 240, nameOf("characters", id) + (o.state === "fogged" ? ", under the Copy" : ""), personInner(id, o), o);
    });
  }

  /* ---------------------------------------------------------------- battle backdrops */

  function bdSky(n) {
    var x = (n * 97) % 300;
    return L((30 + x) + ",34 " + (110 + x) + ",31 " + (170 + x) + ",35", { c: "fog", w: 3 }) +
      L((330 - x * 0.4) + ",58 " + (400 - x * 0.4) + ",55 " + (450 - x * 0.4) + ",58", { c: "fog", w: 3 }) +
      L((500 + x * 0.3) + ",26 " + (560 + x * 0.3) + ",24", { c: "fog", w: 3 });
  }
  function bdFar(n) {
    var hx = 60 + (n * 173) % 500;
    return F("0,152 80,144 160,148 260,140 340,146 460,138 560,144 640,140 640,162 0,162", "fog", { m: 0 }) +
      F(hx + ",146 " + (hx + 3) + ",112 " + (hx + 11) + ",112 " + (hx + 14) + ",146", "fog", { poly: true, m: 0 }) +
      F((hx - 2) + ",112 " + (hx + 7) + ",102 " + (hx + 16) + ",112", "fog", { poly: true, m: 0 }) +
      L("0,163 640,163", { c: "fog", w: 2.4 }) + L("120,176 200,175", { c: "fog", w: 2 }) + L("380,182 470,181", { c: "fog", w: 2 }) + L("520,172 580,171", { c: "fog", w: 2 });
  }
  function bdGround(type) {
    var top = "0,231! 90,227 200,230 320,226 450,230 560,227 640,230!", out, x;
    if (type === "deck") {
      out = F("0,214 640,214 640,284 0,284", "clay", { poly: true, m: 0 }) + L("0,214 640,214", { w: 5 });
      for (x = 0; x < 4; x++) out += L("0," + (228 + x * 14) + " 640," + (229 + x * 14), { c: "mud", w: 2.4 });
      for (x = 40; x < 640; x += 110) out += L(x + ",214 " + (x - 6) + ",228", { c: "mud", w: 2.4 }) + L((x + 54) + ",229 " + (x + 50) + ",243", { c: "mud", w: 2.4 });
      return out;
    }
    if (type === "floor") {
      out = F("0,222 640,222 640,284 0,284", "clay", { poly: true, m: 0 }) + L("0,222 640,222", { w: 4.5 });
      for (x = -40; x < 700; x += 64) out += L((320 + (x - 320) * 0.86) + ",222 " + x + ",284", { c: "mud", w: 2.2 });
      return out + L("0,240 640,240", { c: "mud", w: 2.2 }) + L("0,262 640,262", { c: "mud", w: 2.2 });
    }
    return F(top + " 640,284! 0,284!", "mud", { m: 0 }) + L(top, { w: 4.5 }) +
      L("60,244 120,242 150,245", { c: "clay", w: 3 }) + L("260,250 330,248", { c: "clay", w: 3 }) + L("430,242 500,240 540,243", { c: "clay", w: 3 }) +
      L("180,256 230,254", { c: "ink", w: 2.4 }) + L("560,254 610,252", { c: "ink", w: 2.4 });
  }
  function bdWater() {
    var top = "0,264! 80,261 160,264 240,261 320,264 400,261 480,264 560,261 640,264!", out, y, k = 0;
    out = F(top + " 640,600! 0,600!", "sea", { m: 0 }) + L(top, { w: 4 });
    for (y = 274; y < 590; y += 22, k++) {
      out += L((40 + (k % 3) * 70) + "," + y + " " + (110 + (k % 3) * 70) + "," + (y - 2), { c: "white", w: 2.4 }) +
        L((330 + (k % 2) * 90) + "," + (y + 6) + " " + (420 + (k % 2) * 90) + "," + (y + 4), { c: "white", w: 2.4 }) +
        L((540 - (k % 3) * 30) + "," + (y - 3) + " " + (600 - (k % 3) * 30) + "," + (y - 4), { c: "white", w: 2.4 });
    }
    return out;
  }
  function bdFog() {
    /* bare paper where the block did not print: ragged strips, a few cut lines left in them */
    function strip(pts) { return F(pts, "paper", { poly: true, m: 0, j: 1.6 }); }
    return strip("-20,64 60,57 96,63 180,53 236,61 330,50 424,59 404,71 432,83 380,95 300,91 262,103 150,95 118,101 40,98 -20,105") +
      L("60,74 150,72", { c: "fog", w: 3 }) + L("220,82 330,78", { c: "fog", w: 3 }) +
      strip("292,134 350,126 420,121 470,128 560,122 610,128 670,119 670,170 600,166 540,180 470,172 400,170 350,178 300,172 312,152") +
      L("360,146 470,142", { c: "fog", w: 3 }) + L("500,158 600,154", { c: "fog", w: 3 }) +
      strip("-20,172 40,164 90,161 150,170 220,174 200,190 214,208 140,212 80,217 30,210 -20,212") +
      L("30,186 130,184", { c: "fog", w: 3 }) + L("70,200 170,198", { c: "fog", w: 3 });
  }
  function bricks(x, y, w, h, step) {
    var out = "", yy, k = 0, xx;
    for (yy = y + step; yy < y + h; yy += step, k++) {
      out += L(x + "," + yy + " " + (x + w) + "," + yy, { w: 1.8, j: 0.4 });
      for (xx = x + (k % 2 ? step : step * 2); xx < x + w; xx += step * 2) out += L(xx + "," + (yy - step) + " " + xx + "," + yy, { w: 1.8, j: 0.4 });
    }
    return out;
  }
  function smoke(x, y, thick) {
    return thick ? cas(x + "," + y + " " + (x + 14) + "," + (y - 8) + " " + (x + 50) + "," + (y + 2) + " " + (x + 96) + "," + (y - 6) + " " + (x + 150) + "," + (y + 6), "ink", 11)
      : L(x + "," + y + " " + (x - 6) + "," + (y - 22) + " " + (x + 6) + "," + (y - 44) + " " + (x - 2) + "," + (y - 70), { c: "fog", w: 3 });
  }
  function postAt(x, y0, y1, w) { return cas(x + "," + y1 + " " + x + "," + y0, "mud", w || 9); }

  var BD = {
    pans: { ground: "mud", draw: function () {
      var out = G("40,168 600,168 660,230 -20,230", "clay"), i, x;
      out += F("70,174 250,174 228,200 34,200", "fog", { poly: true, m: 0 }) + F("276,174 440,174 456,200 256,200", "white", { poly: true, m: 0 }) +
        F("470,174 590,174 626,200 484,200", "fog", { poly: true, m: 0 }) + F("20,206 222,206 204,228 -6,228", "white", { poly: true, m: 0 }) +
        F("252,206 460,206 470,228 238,228", "fog", { poly: true, m: 0 }) + F("490,206 632,206 656,228 500,228", "fog", { poly: true, m: 0 }) +
        F("20,206 70,206 40,228 -6,228", "white", { poly: true, m: 0 });
      out += L("40,168 600,168", { w: 4.5 }) + L("10,203 630,203", { w: 4 }) + L("262,170 240,230", { w: 4 }) + L("456,170 478,230", { w: 4 }) +
        L("90,214 170,213", { c: "ink", w: 2 }) + L("300,184 380,183", { c: "fog", w: 2 }) + L("300,216 400,215", { c: "ink", w: 2 });
      /* wind pump */
      out += postAt(470, 70, 170, 8) + L("452,170 470,120 488,170", { w: 4, poly: true }) + C(470, 70, 6, "ink");
      for (i = 0; i < 4; i++) {
        x = i * 90 + 20;
        out += tf("rotate(" + x + " 470 70)", G("474,66 520,58 522,74 474,74", "white", { w: 3.4 }) + L("486,64 486,74", { w: 2 }) + L("500,62 500,74", { w: 2 }));
      }
      /* rake and barrow */
      out += cas("150,228 190,120", "mud", 6) + G("172,112 212,124 210,132 170,120", "mud", { w: 3.4 }) +
        G("84,196 140,194 132,220 92,222", "mud") + C(112, 224, 9, "ink") + L("140,198 166,188", { w: 4 }) + S("88,196 100,184 124,184 136,194", "white", { w: 3.4 });
      return out;
    } },
    "dye-shed": { ground: "mud", draw: function () {
      var out = "", i, x, fills = ["lamp", "white", "sea", "lamp"], vats = ["lamp", "sea", "mud"];
      out += postAt(96, 30, 96, 6) + G("96,32 96,60 54,56 42,62 48,50 40,40 56,44", "lamp", { w: 4 });
      for (i = 0; i < 5; i++) out += postAt(120 + i * 100, 104, 230, 9);
      out += L("120,128 520,128", { w: 4 });
      for (i = 0; i < 4; i++) {
        x = 134 + i * 100;
        out += S(x + ",128! " + (x + 72) + ",128! " + (x + 72) + "," + (176 + (i % 2) * 14) + " " + (x + 54) + "," + (182 + (i % 2) * 14) + " " + (x + 36) + "," + (176 + (i % 2) * 14) + " " + (x + 18) + "," + (182 + (i % 2) * 14) + " " + x + "," + (176 + (i % 2) * 14), fills[i]) +
          L((x + 24) + ",128 " + (x + 24) + ",168", { w: 2 }) + L((x + 48) + ",128 " + (x + 48) + ",170", { w: 2 });
      }
      for (i = 0; i < 3; i++) {
        x = 170 + i * 110;
        out += S(x + ",196! " + (x + 80) + ",196! " + (x + 74) + ",232 " + (x + 6) + ",232", "clay") + E(x + 40, 196, 40, 8, vats[i]) + L((x + 4) + ",212 " + (x + 76) + ",212", { w: 2.4 }) + L((x + 6) + ",222 " + (x + 74) + ",222", { w: 2.4 });
      }
      out += G("70,78 570,78 600,108 40,108", "ink") + L("60,92 580,92", { c: "fog", w: 2 }) + L("200,80 192,106", { c: "fog", w: 2 }) + L("320,80 320,106", { c: "fog", w: 2 }) + L("440,80 448,106", { c: "fog", w: 2 });
      out += cas("540,232 560,150", "mud", 6) + S("550,118 572,118 574,152 548,152", "mud", { w: 3.4 });
      return out;
    } },
    "boiling-house": { ground: "mud", draw: function () {
      var out = G("384,230 388,26 432,26 436,230", "mud") + bricks(388, 26, 44, 110, 14) + G("380,14 440,14 442,30 378,30", "mud") + smoke(410, 12, true) +
        L("410,60 560,120", { w: 2.4 }) + L("410,60 300,112", { w: 2.4 });
      out += G(rect(140, 136, 360, 96), "mud") + bricks(140, 136, 360, 96, 16) + G("120,104 520,104 540,140 100,140", "ink") + L("112,122 528,122", { c: "fog", w: 2 }) +
        L("220,106 214,138", { c: "fog", w: 2 }) + L("320,106 320,138", { c: "fog", w: 2 }) +
        S("226,232! 226,180 240,164 268,160 296,164 310,180 310,232!", "ink") + G(rect(244, 196, 48, 26), "lamp", { w: 3 }) + L("252,196 256,184 264,196 272,182 280,196", { c: "lamp", w: 4, poly: true }) +
        G(rect(404, 164, 50, 40), "ink", { w: 4 }) + L("429,164 429,204", { c: "fog", w: 2.4 }) + L("404,184 454,184", { c: "fog", w: 2.4 });
      out += S("56,232 76,206 104,196 128,210 146,232", "ink") + L("86,214 100,208", { c: "fog", w: 2.4 }) +
        G("520,204 576,202 568,226 528,228", "mud") + C(548, 230, 9, "ink") + S("524,204 536,190 560,190 572,202", "white", { w: 3.4 }) + L("576,206 604,196", { w: 4 });
      return out;
    } },
    "filter-beds": { ground: "mud", draw: function () {
      var out = "", i, x, y;
      /* cistern on legs */
      out += postAt(500, 110, 230, 8) + postAt(560, 110, 230, 8) + L("500,180 560,140", { w: 3.4 }) + L("560,180 500,140", { w: 3.4 }) +
        G("482,56 578,56 572,116 488,116", "mud") + L("484,72 576,72", { w: 2.4 }) + L("486,94 574,94", { w: 2.4 }) + E(530, 56, 48, 7, "sea") +
        cas("488,108 440,118 420,132", "mud", 7);
      for (i = 0; i < 3; i++) {
        x = 70 + i * 60; y = 126 + i * 34;
        out += G(x + "," + y + " " + (x + 330) + "," + y + " " + (x + 350) + "," + (y + 26) + " " + (x - 20) + "," + (y + 26), "fog") +
          F((x + 200) + "," + (y + 3) + " " + (x + 326) + "," + (y + 3) + " " + (x + 342) + "," + (y + 23) + " " + (x + 190) + "," + (y + 23), i === 2 ? "white" : "sea", { poly: true, m: 0 }) +
          dot(x + 20, y + 10, 2) + dot(x + 50, y + 18, 2) + dot(x + 84, y + 9, 2) + dot(x + 120, y + 17, 2) + dot(x + 150, y + 10, 2) + dot(x + 36, y + 14, 1.6) + dot(x + 104, y + 12, 1.6) + dot(x + 172, y + 18, 1.6) +
          G((x - 22) + "," + (y + 24) + " " + (x + 352) + "," + (y + 24) + " " + (x + 354) + "," + (y + 34) + " " + (x - 24) + "," + (y + 34), "mud", { w: 3.6 });
      }
      out += cas("96,228 150,120", "mud", 6) + G("134,110 174,122 172,130 132,118", "mud", { w: 3.4 });
      return out;
    } },
    store: { ground: "floor", draw: function () {
      var out = F("0,0 640,0 640,222 0,222", "fog", { poly: true, m: 0 }), r, c, x, y, cells = "", k = 0, jar = ["sea", "lamp", "mud", "ink"];
      out += G(rect(112, 44, 416, 146), "mud");
      for (r = 0; r < 6; r++) for (c = 0; c < 18; c++) {
        if (r === 0 && c > 0 && c < 17) continue;
        if ((r === 1 || r === 2) && c > 1 && c < 12) continue;
        x = 122 + c * 22; y = 52 + r * 22; k++;
        cells += G(rect(x, y, 18, 18), "white", { w: 2.4, j: 0.4 });
        if (r === 5 && c > 7 && c < 13) continue;
        if (k % 3 !== 0) cells += F(rect(x + 5, y + 7, 8, 11), jar[k % 4], { poly: true, m: 0 }) + F(rect(x + 6.5, y + 4, 5, 3), "ink", { poly: true, m: 0 });
        else if (k % 2) cells += F(rect(x + 3, y + 5, 12, 9), "paper", { poly: true, m: 0 }) + L((x + 5) + "," + (y + 9) + " " + (x + 13) + "," + (y + 9), { w: 1.4, j: 0 });
      }
      out += cells + G(rect(104, 188, 432, 12), "mud") + L("112,206 112,222", { w: 5 }) + L("528,206 528,222", { w: 5 });
      /* ladder and the crate */
      out += cas("70,224 100,60", "mud", 6) + cas("44,224 74,60", "mud", 6) + L("50,190 78,190", { w: 4 }) + L("56,156 84,156", { w: 4 }) + L("62,122 90,122", { w: 4 }) + L("68,88 96,88", { w: 4 }) +
        G(rect(548, 170, 70, 54), "clay") + L("548,188 618,188", { w: 2.4 }) + L("560,206 572,198 580,206 592,198 604,206", { w: 3, poly: true });
      return out;
    } },
    "weigh-house": { ground: "floor", draw: function () {
      var out = F("0,0 640,0 640,222 0,222", "fog", { poly: true, m: 0 }), i;
      out += G(rect(440, 60, 150, 130), "white") + S("460,190 470,150 500,140 520,160 540,138 566,150 574,190", "paper", { w: 3.4 }) + L("486,160 494,176", { w: 2 }) + L("548,156 552,174", { w: 2 });
      for (i = 0; i < 6; i++) out += L((452 + i * 25) + ",60 " + (452 + i * 25) + ",190", { w: 4 });
      out += L("440,124 590,124", { w: 4 }) + G(rect(434, 52, 162, 12), "mud") + G(rect(434, 186, 162, 12), "mud");
      out += G(rect(40, 70, 110, 154), "mud") + L("95,70 95,224", { w: 4 }) + L("40,146 150,146", { w: 2.4 }) + G(rect(70, 136, 50, 14), "white", { w: 3 }) + C(95, 143, 6, "lamp", { w: 2.4 });
      /* the beam scale */
      out += G("296,224 312,50 328,50 344,224", "mud") + L("286,224 354,224", { w: 7 }) + G("196,58 444,58 444,70 196,70", "ink") + C(320, 58, 9, "fog") + L("320,58 320,96", { w: 3.4 }) +
        L("210,70 180,170", { w: 2.4 }) + L("210,70 240,170", { w: 2.4 }) + L("430,70 400,170", { w: 2.4 }) + L("430,70 460,170", { w: 2.4 }) +
        S("184,170! 180,142 196,126 224,126 240,142 236,170!", "paper") + L("198,120 222,120", { w: 4 }) + L("200,150 220,150", { w: 3 }) +
        G("170,170 250,170 244,180 176,180", "ink") + G("390,170 470,170 464,180 396,180", "ink") +
        G(rect(404, 148, 22, 22), "ink", { c: "fog", w: 2.4 }) + G(rect(430, 154, 18, 16), "ink", { c: "fog", w: 2.4 }) + G(rect(412, 134, 14, 14), "ink", { c: "fog", w: 2.4 });
      return out;
    } },
    "drying-floor": { ground: "floor", draw: function () {
      var out = "", i, hs = [[110, 206, 56], [210, 190, 44], [300, 210, 64], [400, 192, 46], [470, 212, 52]], h;
      out += G("520,224 526,70 566,70 572,224", "mud") + bricks(526, 70, 40, 150, 14) + G(rect(518, 58, 56, 14), "mud") + smoke(546, 56, false) +
        G("330,224 330,180 526,180 526,224", "mud") + bricks(330, 180, 196, 44, 14) + S(rect(350, 196, 30, 28), "ink", { w: 3 }) + F(rect(356, 206, 18, 14), "lamp", { poly: true, m: 0 });
      /* cistern bell */
      out += postAt(60, 80, 224, 8) + L("60,86 96,86", { w: 5 }) + L("92,86 92,100", { w: 2.4 }) + S("80,124! 82,108 92,100 102,108 104,124!", "fog") + dot(92, 128, 3);
      for (i = 0; i < hs.length; i++) {
        h = hs[i];
        out += G((h[0] - h[2]) + "," + (h[1] + 18) + " " + h[0] + "," + (h[1] - h[2] * 0.9) + " " + (h[0] + h[2]) + "," + (h[1] + 18), "white") +
          F((h[0]) + "," + (h[1] - h[2] * 0.9) + " " + (h[0] + h[2]) + "," + (h[1] + 18) + " " + (h[0] + h[2] * 0.3) + "," + (h[1] + 18), "fog", { poly: true, m: 0 }) +
          O((h[0] - h[2]) + "," + (h[1] + 18) + " " + h[0] + "," + (h[1] - h[2] * 0.9) + " " + (h[0] + h[2]) + "," + (h[1] + 18), { poly: true });
      }
      out += cas("230,226 262,112", "mud", 6) + G("248,84 278,88 276,116 250,112", "clay", { w: 3.4 });
      return out;
    } },
    "still-house": { ground: "floor", draw: function () {
      var out = F("0,0 640,0 640,222 0,222", "fog", { poly: true, m: 0 }) + bricks(0, 0, 640, 222, 24), i;
      out += S("40,222! 40,90 70,60 110,50 150,60 180,90 180,222!", "paper", { w: 4 }) + L("110,50 110,222", { w: 3 }) + L("40,130 180,130", { w: 3 });
      /* the still */
      out += G(rect(226, 176, 150, 48), "mud") + bricks(226, 176, 150, 48, 12) + S(rect(280, 196, 40, 28), "ink", { w: 3 }) + F(rect(288, 206, 24, 14), "lamp", { poly: true, m: 0 }) +
        S("240,176! 232,140 250,108 286,96 316,96 352,108 370,140 362,176!", "lamp") + L("246,150 356,150", { w: 2.4 }) + dot(262, 160, 2.4) + dot(300, 162, 2.4) + dot(340, 160, 2.4) +
        S("284,98 286,76 300,62 316,76 318,98", "lamp") + cas("300,64 340,40 420,44 468,96", "lamp", 13) +
        L("330,60 326,40", { c: "fog", w: 3 }) + L("342,54 344,34", { c: "fog", w: 3 });
      out += S("430,224! 426,110 440,96 500,96 514,110 510,224!", "sea") + L("428,130 512,130", { w: 2.6 }) + L("428,196 512,196", { w: 2.6 }) + E(470, 98, 38, 7, "sea") +
        cas("500,210 540,214 544,224", "lamp", 7);
      for (i = 0; i < 5; i++) out += S((548 + i * 18) + ",224! " + (548 + i * 18) + ",204 " + (552 + i * 18) + ",198 " + (552 + i * 18) + ",190! " + (558 + i * 18) + ",190! " + (558 + i * 18) + ",198 " + (562 + i * 18) + ",204 " + (562 + i * 18) + ",224!", "white", { w: 2.8 });
      return out;
    } },
    winch: { ground: "mud", draw: function () {
      var out = "", i;
      /* the gate frame */
      out += postAt(470, 60, 232, 11) + postAt(590, 60, 232, 11) + G("456,52 604,52 604,68 456,68", "mud") +
        G(rect(482, 130, 96, 80), "ink") + L("482,156 578,156", { c: "fog", w: 2.4 }) + L("482,184 578,184", { c: "fog", w: 2.4 }) + F(rect(480, 212, 100, 20), "sea", { poly: true, m: 0 }) +
        L("530,68 530,130", { w: 3, dash: "7 4" });
      /* the winch */
      out += G("140,232 190,100 206,100 256,232 238,232 198,130 158,232", "mud") + G("300,232 350,100 366,100 416,232 398,232 358,130 318,232", "mud") +
        G(rect(196, 110, 164, 62), "ink") + E(196, 141, 12, 31, "ink") + E(360, 141, 12, 31, "fog");
      for (i = 0; i < 6; i++) out += L((214 + i * 24) + ",111 " + (220 + i * 24) + ",171", { c: "fog", w: 2.6 });
      out += L("360,141 396,141", { w: 6 }) + L("396,141 396,186", { w: 6 }) + cas("390,188 412,188", "mud", 9) +
        L("196,141 160,141", { w: 6 }) + L("160,141 160,96", { w: 6 }) + cas("146,94 166,94", "mud", 9) +
        L("340,112 440,76 530,60", { w: 3, dash: "7 4" }) + C(530, 60, 7, "fog");
      return out;
    } },
    forge: { ground: "mud", draw: function () {
      var out = G(rect(0, 20, 150, 212), "mud") + bricks(0, 20, 150, 212, 18);
      out += G("120,70 500,96 500,112 120,88", "ink") + postAt(480, 108, 232, 9) + postAt(330, 100, 232, 9) + L("140,84 480,106", { c: "fog", w: 2 });
      /* hearth and hood */
      out += G(rect(170, 170, 110, 62), "mud") + bricks(170, 170, 110, 62, 14) + G("180,170 196,120 254,120 270,170", "ink") + G(rect(210, 86, 30, 36), "ink") +
        S("186,170 200,150 214,162 226,142 240,160 252,148 264,170", "lamp", { w: 3 });
      /* anvil on a stump */
      out += G(rect(380, 196, 50, 36), "clay") + L("392,200 392,230", { c: "mud", w: 2 }) + L("412,200 414,230", { c: "mud", w: 2 }) +
        G("360,172 446,172 440,182 418,184 420,196 392,196 394,184 372,182", "ink") + cas("430,170 462,146", "mud", 6) + G("454,134 474,146 468,156 448,144", "fog", { w: 3.4 });
      /* coil of tube on the hook, and the wire */
      out += L("560,120 560,136", { w: 4 }) + O(ell(560, 166, 28, 30), { w: 11 }) + O(ell(560, 166, 28, 30), { w: 5, c: "lamp" }) + O(ell(560, 166, 14, 16), { w: 3 }) +
        postAt(540, 100, 232, 9) + L("500,100 640,40", { w: 2.4 }) + G("536,92 600,92 600,106 536,106", "mud", { w: 3.4 });
      return out;
    } },
    "sluice-house": { ground: "mud", draw: function () {
      var out = "", i;
      out += F("250,196 390,196 430,232 210,232", "sea", { poly: true, m: 0 }) + L("250,196 210,232", { w: 4 }) + L("390,196 430,232", { w: 4 });
      for (i = 0; i < 4; i++) out += postAt(214 + i * 70, 180, 226, 10);
      out += G(rect(270, 180, 100, 30), "ink") + L("270,195 370,195", { c: "fog", w: 2.4 });
      out += G(rect(196, 84, 248, 100), "ink") + L("196,118 444,118", { c: "fog", w: 2 }) + L("196,150 444,150", { c: "fog", w: 2 }) +
        L("250,86 250,182", { c: "fog", w: 2 }) + L("390,86 390,182", { c: "fog", w: 2 }) +
        G("170,84 320,30 470,84 470,96 170,96", "ink") + L("190,90 450,90", { c: "fog", w: 2 }) + L("320,34 320,84", { c: "fog", w: 2 }) +
        G(rect(296, 122, 48, 62), "mud", { c: "fog", w: 3 }) + L("320,122 320,184", { c: "ink", w: 2.4 }) + G(rect(384, 122, 36, 30), "lamp", { c: "fog", w: 3 }) + L("402,122 402,152", { w: 2.4 }) + L("384,137 420,137", { w: 2.4 }) +
        G(rect(220, 122, 36, 30), "ink", { c: "fog", w: 3 });
      out += postAt(110, 120, 232, 8) + L("110,128 140,128", { w: 5 }) + S("126,160! 128,146 136,138 144,146 146,160!", "fog", { w: 3.4 }) +
        cas("444,170 520,176 560,232", "mud", 6) + postAt(560, 150, 232, 8);
      return out;
    } },
    ferry: { ground: "deck", draw: function () {
      var out = F("0,163 640,163 640,216 0,216", "sea", { poly: true, m: 0 }) + L("60,180 140,178", { c: "white", w: 2.4 }) + L("300,192 390,190", { c: "white", w: 2.4 }) + L("480,176 560,174", { c: "white", w: 2.4 }) +
        L("180,204 250,202", { c: "white", w: 2.4 });
      /* the Saltworks jetty, a long way off */
      out += G("430,150 600,150 600,156 430,156", "ink", { w: 2 }) + L("450,156 450,166", { w: 3 }) + L("500,156 500,166", { w: 3 }) + L("550,156 550,166", { w: 3 }) + L("590,156 590,166", { w: 3 }) +
        G(rect(560, 132, 26, 18), "ink", { w: 2 }) + L("520,150 520,116", { w: 3 }) + G("520,116 520,128 502,124", "lamp", { w: 2.4 });
      /* rail, stove, lamp */
      out += postAt(40, 150, 216, 8) + postAt(250, 150, 216, 8) + postAt(600, 150, 216, 8) + cas("0,154 640,150", "mud", 9) +
        cas("120,216 120,92", "mud", 7) + G(rect(108, 66, 24, 28), "fog", { w: 3.6 }) + F(rect(114, 73, 12, 15), "lamp", { poly: true, m: 0 }) + L("104,66 120,54 136,66", { w: 4 }) +
        G("330,150 380,150 384,216 326,216", "ink") + G(rect(342, 176, 26, 18), "lamp", { c: "fog", w: 2.4 }) + S("336,150 338,126 372,126 374,150", "fog") + L("374,134 392,124", { w: 5 }) +
        L("342,126 355,112 368,126", { w: 3.4 }) + L("396,118 400,102 392,88", { c: "fog", w: 3 }) +
        G(rect(470, 176, 76, 40), "mud") + L("470,188 546,188", { w: 2.4 }) + G(rect(502, 182, 12, 12), "fog", { w: 2.4 });
      return out;
    } },
    jetty: { ground: "deck", draw: function () {
      var out = F("0,163 640,163 640,216 0,216", "sea", { poly: true, m: 0 }) + L("200,184 270,182", { c: "white", w: 2.4 }) + L("330,200 400,198", { c: "white", w: 2.4 }) + L("250,206 300,205", { c: "white", w: 2.4 });
      /* the Hatch */
      out += G(rect(40, 96, 150, 120), "ink") + L("40,130 190,130", { c: "fog", w: 2 }) + L("40,176 190,176", { c: "fog", w: 2 }) + G("26,96 115,60 204,96 204,106 26,106", "ink") + L("40,100 190,100", { c: "fog", w: 2 }) +
        G(rect(70, 124, 90, 44), "lamp", { c: "fog", w: 3 }) + G("64,168 166,168 176,184 54,184", "mud") + L("54,184 64,214", { w: 3 }) + L("176,184 166,214", { w: 3 }) +
        G("84,124 100,124 98,150 86,150", "white", { w: 2.6 }) + S("118,124 122,140 136,144 148,138 150,124", "sea", { w: 2.6 }) +
        G(rect(86, 70, 58, 16), "paper", { w: 3 }) + L("94,78 136,78", { w: 3, dash: "6 3" });
      /* pot stack, bollards, lamp, the ferry's pole and pennant */
      out += S("236,216! 240,188 262,182 284,188 288,216!", "clay") + L("240,198 286,198", { w: 2 }) + L("250,186 248,214", { w: 2 }) + L("274,186 276,214", { w: 2 }) +
        S("252,186! 256,164 274,160 290,166 292,186!", "clay") + L("256,174 290,174", { w: 2 }) + L("272,162 272,184", { w: 2 }) +
        cas("360,216 360,196", "mud", 14) + G(rect(350, 188, 20, 8), "mud", { w: 3.4 }) + cas("560,216 560,196", "mud", 14) + G(rect(550, 188, 20, 8), "mud", { w: 3.4 }) +
        L("368,202 420,214 470,196 552,200", { c: "ink", w: 3 }) +
        cas("440,216 440,84", "mud", 7) + G(rect(428, 58, 24, 28), "fog", { w: 3.6 }) + F(rect(434, 65, 12, 15), "lamp", { poly: true, m: 0 }) + L("424,58 440,46 456,58", { w: 4 }) +
        cas("612,216 612,60", "mud", 6) + G("612,62 612,84 574,78 562,84 568,72 560,64 576,66", "lamp", { w: 3.4 });
      return out;
    } }
  };
  var BDMAP = { "saltworks-1-1": "pans", "1.1": "pans", "sun-pans": "pans", "saltworks-1-2": "dye-shed", "1.2": "dye-shed",
    "saltworks-chorus-1": "boiling-house", "chorus-1": "boiling-house", "saltworks-2-1": "filter-beds", "2.1": "filter-beds",
    "saltworks-2-2": "store", "2.2": "store", "keepers-shelves": "store", "saltworks-2-3": "weigh-house", "2.3": "weigh-house",
    "saltworks-2-4": "drying-floor", "2.4": "drying-floor", "saltworks-2-5": "still-house", "2.5": "still-house",
    "saltworks-2-6": "winch", "2.6": "winch", "sluice-winch": "winch", "saltworks-2-7": "forge", "2.7": "forge", coppersmiths: "forge",
    "saltworks-chorus-2": "sluice-house", "chorus-2": "sluice-house", tutorial: "ferry", hub: "jetty", "saltworks-jetty": "jetty" };
  var BDNAME = { pans: "The Sun Pans", "dye-shed": "The Dye Shed", "boiling-house": "The Boiling House", "filter-beds": "The Filter Beds",
    store: "The Keeper's Shelves", "weigh-house": "The Weigh House", "drying-floor": "The Drying Floor", "still-house": "The Still House",
    winch: "The Sluice Winch", forge: "The Coppersmith's", "sluice-house": "The Sluice House", ferry: "On the ferry", jetty: "The Jetty" };
  var BDORDER = ["ferry", "jetty", "pans", "dye-shed", "boiling-house", "filter-beds", "store", "weigh-house", "drying-floor", "still-house", "winch", "forge", "sluice-house"];
  function bdKind(key) { return BD[key] ? key : BDMAP[key] || null; }
  function backdrop(key, o) {
    o = o || {};
    var kind = bdKind(key) || "pans", sc = BD[kind], n = BDORDER.indexOf(kind) + 1, inside = sc.ground === "floor";
    if (!o.par) o.par = "xMidYMax slice";
    return withM({ w: 4.5, k: 1 }, function () {
      return svg("lw-backdrop lw-backdrop--" + kind, 640, 280, BDNAME[kind],
        g("lw-bd lw-bd--" + kind + (o.fog ? " lw-bd--fogged" : ""),
          g("lw-bd-sky", inside ? "" : bdSky(n)) + g("lw-bd-far", inside ? "" : bdFar(n)) + g("lw-bd-place", sc.draw()) +
          g("lw-bd-ground", bdGround(sc.ground)) + g("lw-bd-water", bdWater()) + (o.fog ? g("lw-bd-fog", bdFog()) : "")), o);
    });
  }

  /* ---------------------------------------------------------------- icons, wordmark, paper */

  function glass(pts, fill, chip) {
    return S(pts, fill, { w: 3 }) + L(chip, { c: fill === "white" ? "fog" : "white", w: 2.4 });
  }
  function knotIcon(n) {
    var out = L("4,17 30,15 60,18 92,15", { w: 3 }), i, x;
    for (i = 0; i < n; i++) {
      x = 48 - (n - 1) * 8 + i * 16;
      out += E(x, 16, 6, 5.4, "paper", { w: 3, j: 0.3 }) + L((x - 5) + ",20 " + (x + 5) + ",12", { w: 2.2, j: 0.2 });
    }
    return out;
  }
  var ICON = {
    crumb: function () { return S("9,22! 20,10! 34,12! 40,24! 33,38! 15,37!", "clay") + dot(20, 20, 1.8) + dot(29, 19, 1.8) + dot(24, 28, 1.8) + dot(31, 30, 1.6) + dot(17, 29, 1.6) +
      S("37,39 42,37 43,42 39,44", "clay", { w: 2.2 }) + dot(8, 41, 2, "mud"); },
    almanac: function () { return G("10,8 36,7 38,40 12,41", "mud") + G("12,41 38,40 40,44 14,45", "white", { w: 2.4 }) + cas("11,24 37,23", "white", 6) + cas("24,8 25,41", "white", 6) + C(24.5, 23.5, 3.4, "white", { w: 2.2 }); },
    page: function () { return G("10,5 30,5 39,14 39,43 10,43", "white") + G("30,5 30,14 39,14", "fog", { w: 2.4 }) + L("15,20 33,20", { w: 2.4 }) + L("15,27 33,27", { w: 2.4 }) + L("15,34 26,34", { w: 2.4 }); },
    crew: function () { return L("12,30 6,28 4,38", { w: 3, poly: true }) + L("13,35 8,38 9,44", { w: 3, poly: true }) + L("30,32 36,34 37,43", { w: 3, poly: true }) + L("28,36 31,40 29,45", { w: 3, poly: true }) +
      L("16,26 16,14", { w: 2.6 }) + L("24,26 24,14", { w: 2.6 }) + dot(16, 12, 2.6) + dot(24, 12, 2.6) +
      S("10,25! 30,25! 28,35 24,39 16,39 12,35", "mud") + S("30,28 28,16 34,6 44,3! 40,11 37,17! 45,15! 43,25 37,31", "lamp", { w: 2.8 }); },
    wardrobe: function () { return L("6,8 42,8", { w: 3.4 }) + L("24,8 24,13", { w: 3 }) +
      S("17,13! 24,17 31,13! 42,19 39,27 34,25 34,43! 14,43! 14,25 9,27 6,19", "sea") + L("24,17 24,28", { w: 2.2 }); },
    map: function () { return G("5,10 17,6 31,10 43,6 43,38 31,42 17,38 5,42", "white") + L("17,6 17,38", { c: "fog", w: 2 }) + L("31,10 31,42", { c: "fog", w: 2 }) +
      L("10,32 16,26 24,28 30,20", { w: 2.4, dash: "3 3" }) + L("32,13 39,20", { c: "lamp", w: 3.4 }) + L("39,13 32,20", { c: "lamp", w: 3.4 }); },
    quest: function () { return G(rect(5, 6, 38, 36), "mud") + G("11,11 33,10 37,14 37,37 12,38", "white", { w: 2.6 }) + L("16,20 32,20", { w: 2.2 }) + L("16,26 32,26", { w: 2.2 }) + L("16,32 26,32", { w: 2.2 }) + C(24, 11, 3, "lamp", { w: 2.2 }); },
    notice: function () { return ICON.quest(); },
    event: function () { return cas("12,45 12,4", "mud", 5) + G("14,7 42,10 34,17 43,25 14,27", "lamp") + dot(22, 17, 2.2, "fog"); },
    tide: function () { return G(rect(19, 3, 10, 38), "white") + L("19,10 25,10", { w: 2.2 }) + L("19,17 25,17", { w: 2.2 }) + L("19,24 25,24", { w: 2.2 }) + L("19,31 25,31", { w: 2.2 }) +
      F("2,36 10,33 18,36 26,33 34,36 46,33 46,46 2,46", "sea", { m: 0 }) + L("2,36 10,33 18,36 26,33 34,36 46,33", { w: 3 }) + L("36,10 36,26", { w: 3 }) + L("31,21 36,27 41,21", { w: 3, poly: true }); },
    settings: function () {
      var out = "", i, a;
      for (i = 0; i < 6; i++) { a = (i * 60 + 15) * Math.PI / 180; out += L("24,24 " + r1(24 + 20 * Math.cos(a)) + "," + r1(24 + 20 * Math.sin(a)), { w: 3.6, j: 0.2 }); }
      return out + O(ell(24, 24, 14, 14), { w: 4.4 }) + C(24, 24, 4.6, "mud", { w: 3 });
    },
    "sound-on": function () { return G("5,18 15,18 26,8 26,40 15,30 5,30", "fog") + L("32,17 35,24 32,31", { w: 3 }) + L("38,11 43,24 38,37", { w: 3 }); },
    "sound-off": function () { return G("5,18 15,18 26,8 26,40 15,30 5,30", "fog") + L("32,17 43,31", { w: 3.4 }) + L("43,17 32,31", { w: 3.4 }); },
    back: function () { return G("6,24 24,7 24,17 42,17 42,31 24,31 24,41", "ink", { w: 2 }); },
    next: function () { return G("42,24 24,7 24,17 6,17 6,31 24,31 24,41", "ink", { w: 2 }); },
    tick: function () { return L("7,26 18,38 41,9", { c: "ink", w: 8, poly: true }) + L("7,26 18,38 41,9", { c: "sea", w: 3.4, poly: true }); },
    cross: function () { return L("9,9 39,39", { w: 8 }) + L("39,9 9,39", { w: 8 }) + L("9,9 39,39", { c: "lamp", w: 3.4 }) + L("39,9 9,39", { c: "lamp", w: 3.4 }); },
    lock: function () { return L("15,22 15,13 24,6 33,13 33,22", { w: 4.4 }) + G(rect(9, 21, 30, 22), "fog") + dot(24, 30, 3) + L("24,31 24,37", { w: 3 }); },
    shop: function () { return G("4,16 24,5 44,16 44,21 4,21", "ink") + G(rect(8, 21, 32, 23), "ink") + G(rect(13, 24, 22, 11), "lamp", { c: "fog", w: 2 }) + G("10,35 38,35 42,41 6,41", "mud", { w: 2.6 }); },
    footing: function () { return S("15,5! 29,5! 28,24 31,30 41,33 43,39! 14,39!", "sea") + L("15,11 29,11", { w: 2.4 }) + L("3,43 12,41 24,43 36,41 46,43", { c: "mud", w: 3.4 }); },
    hold: function () { return G("14,26 36,26 30,38 20,38", "white", { w: 2.8 }) + G("16,26 34,26 22,6", "white", { w: 2.8 }) + G("30,26 36,24 44,8 39,8", "white", { w: 2.8 }) + G("39,8 44,8 47,15", "fog", { w: 2.4 }) +
      G("18,26 13,24 3,10 9,12", "fog", { w: 2.8 }) + L("22,38 21,44", { w: 2.4 }) + L("28,38 29,44", { w: 2.4 }); },
    ask: function () { return L("14,16 14,9 24,5 34,9 34,18 24,24 24,31", { w: 6.5, poly: true, j: 0.3 }) + G(rect(20.5, 36, 7, 7), "ink", { w: 1.5 }); },
    work: function () {
      var out = G(rect(5, 8, 38, 32), "paper", { w: 3.4 }), i;
      for (i = 0; i < 3; i++) out += L("6," + (16 + i * 8) + " 42," + (16 + i * 8), { w: 2 });
      return out + C(13, 16, 3.4, "mud", { w: 2 }) + C(20, 16, 3.4, "mud", { w: 2 }) + C(36, 16, 3.4, "mud", { w: 2 }) + C(13, 24, 3.4, "lamp", { w: 2 }) + C(29, 24, 3.4, "mud", { w: 2 }) + C(36, 24, 3.4, "mud", { w: 2 }) +
        C(20, 32, 3.4, "mud", { w: 2 }) + C(27, 32, 3.4, "mud", { w: 2 }) + C(34, 32, 3.4, "mud", { w: 2 });
    },
    explain: function () { return G("31,5 41,13 19,37 9,29", "lamp") + G("9,29 19,37 6,42", "white", { w: 2.6 }) + L("28,8 38,16", { w: 2.4 }) + L("5,44 24,44 30,41 36,44 44,43", { w: 2.6 }); },
    "set-straight": function () { return L("5,14 13,7 20,18 28,6 35,17 43,10", { c: "fog", w: 3.6, poly: true }) + L("24,20 24,31", { w: 3 }) + L("18,26 24,32 30,26", { w: 3, poly: true }) + L("5,40 43,40", { w: 5.5, j: 0.2 }); },
    "glass-green": function () { return glass("10,20 20,8 36,12 41,28 30,40 14,36", "sea", "17,19 22,14"); },
    "glass-brown": function () { return glass("8,26 16,10 30,8 40,20 38,36 20,40", "mud", "16,22 19,16"); },
    "glass-white": function () { return glass("12,12 32,8 42,22 34,38 16,40 7,26", "white", "15,24 20,17"); },
    "glass-fog": function () { return glass("14,8 36,14 40,30 26,41 10,34 8,18", "fog", "15,20 21,15"); },
    "glass-lamp": function () { return glass("8,22 22,9 38,14 42,30 28,39 12,36", "lamp", "16,22 22,16"); },
    "knot-1": function () { return knotIcon(1); }, "knot-2": function () { return knotIcon(2); }, "knot-3": function () { return knotIcon(3); },
    "knot-4": function () { return knotIcon(4); }, "knot-5": function () { return knotIcon(5); },
    "stamp-cleared": function () {
      return tf("rotate(-8 48 48)", G(rect(6, 26, 84, 44), "none", { c: "sea", w: 4 }) + G(rect(12, 32, 72, 32), "none", { c: "sea", w: 1.8 }) +
        T(48, 55, "CLEARED", { font: "display", size: 19, anchor: "middle", weight: 800, fill: "sea", space: 1 }));
    },
    "stamp-mastered": function () {
      return tf("rotate(7 48 48)", O(ell(48, 48, 40, 40), { c: "lamp", w: 4 }) + O(ell(48, 48, 33, 33), { c: "lamp", w: 1.8 }) +
        L("18,36 78,36", { c: "lamp", w: 2.4 }) + L("18,60 78,60", { c: "lamp", w: 2.4 }) + T(48, 54, "MASTERED", { font: "display", size: 15, anchor: "middle", weight: 800, fill: "lamp", space: 0.6 }) +
        L("30,70 38,67 46,70 54,67 62,70 68,67", { c: "lamp", w: 2.4 }) + L("36,27 42,24 48,27 54,24 60,27", { c: "lamp", w: 2.4 }));
    }
  };
  var ICONNAMES = ["crumb", "almanac", "page", "crew", "wardrobe", "map", "quest", "notice", "event", "tide", "settings", "sound-on", "sound-off", "back", "next",
    "tick", "cross", "lock", "shop", "footing", "hold", "ask", "work", "explain", "set-straight", "glass-green", "glass-brown", "glass-white", "glass-fog",
    "glass-lamp", "knot-1", "knot-2", "knot-3", "knot-4", "knot-5", "stamp-cleared", "stamp-mastered"];
  function icon(name, o) {
    o = o || {};
    var f = ICON[name], knot = /^knot-/.test(name), stamp = /^stamp-/.test(name);
    if (!f) return "";
    return withM({ w: 3.2, k: 1 }, function () {
      return svg("lw-icon lw-icon--" + name, knot ? 96 : stamp ? 96 : 48, knot ? 32 : stamp ? 96 : 48, name.replace(/-/g, " "), f(), o);
    });
  }

  /* the wordmark: letters cut as strokes on a 5 x 7 grid */
  var GLYPH = {
    L: ["0,0 0,7 4,7"], O: ["1,0 3.2,0 4.2,1 4.2,6 3.2,7 1,7 0,6 0,1 1,0"], W: ["0,0 1.1,7 2.6,2.6 4.1,7 5.2,0"],
    A: ["0,7 2,0 3,0 5,7", "1.1,4.7 3.9,4.7"], T: ["0,0 5,0", "2.5,0 2.5,7"], E: ["4,0 0,0 0,7 4,7", "0,3.4 3.2,3.4"],
    R: ["0,7 0,0 3,0 4.1,1 4.1,2.9 3,3.9 0,3.9", "2.1,3.9 4.3,7"]
  };
  function word(str, x, y, u, w, c) {
    var out = "", i, k, gl, pts, adv = { W: 6.6, T: 6, A: 6.2 };
    for (i = 0; i < str.length; i++) {
      gl = GLYPH[str.charAt(i)];
      for (k = 0; k < gl.length; k++) {
        pts = gl[k].replace(/(-?[\d.]+),(-?[\d.]+)/g, function (m, a, b) { return r1(x + a * u) + "," + r1(y + b * u); });
        out += '<path d="' + D(pts, { poly: true, open: true, j: 0.7 }) + '" fill="none" stroke="' + col(c || "ink") + '" stroke-width="' + w + '" stroke-linejoin="miter" stroke-linecap="square"/>';
      }
      x += (adv[str.charAt(i)] || 5.6) * u;
    }
    return out;
  }
  function logoInner() {
    var wave = "8,136! 40,131 76,136 112,131 150,136 188,131 226,136 262,131 300,136 352,132!";
    return g("lw-logo",
      g("lw-logo-gauge", G(rect(300, 10, 14, 122), "white", { w: 3.4 }) + L("300,24 308,24", { w: 2.4 }) + L("300,40 308,40", { w: 2.4 }) + L("300,56 308,56", { w: 2.4 }) +
        L("300,72 308,72", { w: 2.4 }) + L("300,88 308,88", { w: 2.4 }) + L("300,104 308,104", { w: 2.4 }) + L("300,120 308,120", { w: 2.4 }) +
        L("322,26 346,26", { c: "fog", w: 3, dash: "6 4" }) + L("330,112 330,128", { c: "lamp", w: 3.4 }) + L("324,121 330,129 336,121", { c: "lamp", w: 3.4, poly: true })) +
      g("lw-logo-word", word("LOW", 14, 14, 5.6, 8.5) + word("WATER", 12, 70, 7.6, 11.5)) +
      g("lw-logo-tide", F(wave + " 352,164! 8,164!", "sea", { m: 0 }) + L(wave, { w: 4 }) + L("30,150 80,148", { c: "white", w: 2.4 }) + L("140,154 200,152", { c: "white", w: 2.4 }) + L("250,148 310,146", { c: "white", w: 2.4 })));
  }
  function logo(o) {
    o = o || {};
    return withM({ w: 4, k: 1 }, function () { return svg("lw-logo-art", 360, 170, "Low Water", logoInner(), o); });
  }

  /* paper: specks and fibres, the same every time, nothing crosses the edge so the tile repeats */
  function paperTexture(o) {
    o = o || {};
    var out = '<rect width="240" height="240" fill="' + PAL.paper + '"/>', i, a, b, c, x, y, len, ang, tones = ["#e7e1cf", "#dcd5c0", "#faf7ee", "#cfc8b4"];
    function rnd(n) { var h = Math.sin(n * 127.1 + 311.7) * 43758.5453; return h - Math.floor(h); }
    for (i = 0; i < 90; i++) {
      a = rnd(i); b = rnd(i + 200); c = rnd(i + 400);
      x = 6 + a * 228; y = 6 + b * 228;
      out += '<circle cx="' + r1(x) + '" cy="' + r1(y) + '" r="' + r1(0.5 + c * 1.1) + '" fill="' + tones[i % 4] + '"/>';
    }
    for (i = 0; i < 34; i++) {
      a = rnd(i + 600); b = rnd(i + 800); c = rnd(i + 1000);
      x = 14 + a * 212; y = 14 + b * 212; len = 4 + c * 8; ang = rnd(i + 1200) * Math.PI;
      out += '<path d="M' + r1(x) + " " + r1(y) + "q" + r1(Math.cos(ang) * len * 0.5 + 1.5) + " " + r1(Math.sin(ang) * len * 0.5 - 1.5) + " " + r1(Math.cos(ang) * len) + " " + r1(Math.sin(ang) * len) +
        '" fill="none" stroke="' + tones[(i + 1) % 4] + '" stroke-width="0.8"/>';
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" class="lw-art lw-paper" viewBox="0 0 240 240"' + (o.size ? ' width="' + o.size + '" height="' + o.size + '"' : ' width="240" height="240"') + ' aria-hidden="true">' + out + "</svg>";
  }
  function paperTextureUrl() {
    return 'url("data:image/svg+xml,' + encodeURIComponent(paperTexture({}).replace(' class="lw-art lw-paper"', "")) + '")';
  }

  LW.art = { palette: PAL, figure: figure, cosmetic: cosmetic, cosmeticIcon: cosmeticIcon, boat: boat,
    crew: crew, crewIcon: crewIcon, rote: rote, chorus: chorus, page: page, person: person, backdrop: backdrop,
    icon: icon, iconNames: ICONNAMES, logo: logo, paperTexture: paperTexture, paperTextureUrl: paperTextureUrl,
    backdropKinds: BDORDER, personIds: ["ferry-hand"].concat(Object.keys(PEOPLE)), crewIds: Object.keys(CREW),
    has: function (id) { return !!(COS[id] || BOATCOS[id] || CREW[id] || PEOPLE[id] || id === "ferry-hand" || bdKind(id) || ICON[id]); } };
})();
