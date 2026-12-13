/* Low Water: the maps  (window.LW.map)                                   Owner: map worker
 * ------------------------------------------------------------------------------------------------
 * Two drawings, both inline SVG made here, both on a 1000 x 700 sheet (viewBox 0 0 1000 700) that
 * scales to its container. Needs LW.data.world. Uses no other file; css/map.css styles it.
 * Design notes, the legend of the visual language and how to add an island: bible/05-map.md.
 *
 *   LW.map.renderChart(el, { progress, onPick, here, compact, motion })
 *       The whole chain. `here` (island id) puts the ferry mark beside that island.
 *   LW.map.renderIsland(el, { islandId, progress, tideStage, tier, onPick, selected, events,
 *                             compact, motion, today })
 *       One island sheet. Only "saltworks" is built. tideStage 0 | 1 | 2 (left out: worked out
 *       from progress). tier "core" | "extended" (left out: progress.tier, then "extended").
 *       selected: a stop, Chorus or hub place id, drawn with the dashed box and the pennant.
 *       events: feature ids to draw whatever the tide (see world.js features), and "strays" to
 *       put birds on the jetty rail.
 *       An entry may also be an events.js "feature" effect as it stands, { feature, mark, early, text },
 *       plus pick: true when clicking it should do something (the lighter on a "surface" day). The
 *       mark is drawn at the feature or hub place (feature "sheet": the whole sheet) with
 *       LW.art.eventMark(mark) if the art worker has it, a plain flag card if not; rain, the fog
 *       bank and the dry lighter are drawn here.
 *   LW.map.render(el, opts)          opts.islandId or opts.view === "island" -> renderIsland, else renderChart.
 *   Each returns { el, svg, view, stage, status, update(newOpts), destroy() }.
 *       compact: true | false forces the phone layout; left out, it follows the width of `el`
 *       (under 620px: numbers on the sheet and a legend of buttons underneath).
 *       motion: false turns the two small loops off (they are off under prefers-reduced-motion anyway).
 *
 *   LW.map.chartSVG(opts), LW.map.islandSVG(opts)     the same drawings as strings (no DOM needed).
 *   LW.map.status(islandId, progress, { tier, tideStage })
 *       -> { stage, tier, order: [ids along the path], items: { id: { id, kind: "stop" | "chorus",
 *            sub, district, name, place, state, open, optional, strays, n } } }
 *       state for a stop: "locked" | "open" | "cleared" | "mastered"
 *       state for a Chorus: "locked" | "waiting" (stops still to clear) | "open" | "cleared" | "mastered"
 *   LW.map.progress()                reads LW.state (if a slot is active) into the object below.
 *
 * PROGRESS  (what is read; it is the save slot's own shape from js/state.js, so a slot can be
 * passed as it is. Everything is optional.)
 *   progress.stops[sub].cleared      truthy: the stop's fight has been won        ("1.1", "2.4" ...)
 *   progress.stops[sub].mastered     truthy: every point in the player's tier is dry
 *   progress.districts[id].chorus    truthy: that district's Chorus is beaten     ("saltworks-d1")
 *   progress.due[questionId]         { on: "2026-12-12", stop: "2.4" }  strays; counted per stop when
 *                                    `on` is today or earlier.  Or progress.strays = { "2.4": 2 }.
 *   progress.tier, progress.supp     "core" | "extended"; supp true = a Core player walking the side paths
 *   progress.flags["glass." + id]    truthy: that sea glass piece is picked up (or progress.glass[id]); its mark is not drawn
 *   progress.owned[id]               found things already picked up are not drawn ("glass-float", "odd-boots")
 *   With no progress at all, LW.map.progress() is used; with no save either, a new game is drawn.
 *
 * onPick(info)   called on click, tap, Enter or Space. info = {
 *     view: "chart" | "island", kind, id, name, state, open (bool), label (the aria-label) } plus
 *     kind "island":   built, subject, code                    (chart)
 *     kind "ring":     built: false, note                      (chart: "harbour" | "inner")
 *     kind "landmark": note                                    (chart: "horn" | "gauge-hut")
 *     kind "stop":     sub, district, optional (Core player at a side post), strays
 *     kind "chorus":   district
 *     kind "hub":      use ("travel" "almanac" "wardrobe" "crew" "shop" "board" "strays" "guide" "flavour");
 *                      id "saltworks-jetty" (the whole jetty, phone layout only) has use "hub"
 *     kind "found":    item (cosmetic id, or the own id of a sea glass piece, which also has glass (piece id) and text)
 *     kind "feature":  note   (island: "duckboards" | "gate-wall" | "causeway-gate", the three features that carry signs)
 *     kind "event":    mark, feature   (island: id "event-" + mark; only for event entries passed with pick: true)
 *
 * CLASS NAMES AND DATA ATTRIBUTES (stable; for the animation and UI workers)
 *   el                      .lw-map  .lw-map--chart | .lw-map--island  .lw-map--stage-0|1|2
 *                           .lw-map--compact  .lw-map--still  .lw-map--core | .lw-map--extended
 *   svg.lw-map-svg          the sheet            ol.lw-map-legend > li > button.lw-map-legend-btn[data-id]
 *   g.lw-map-layer          every layer, with data-layer = base | land | water | ground | features |
 *                           fog | paths | hub | landmarks | posts | furniture | labels | found | hits
 *   g.lw-map-sea            the sea fill and its wave cuts (path.lw-map-waterline: the loop)
 *   g.lw-map-fog            a fog bank (bare paper and its cut lines)
 *   g.lw-map-feature        data-id = world.js feature id, data-kind
 *   path.lw-map-path        data-from, data-to; .is-side, .is-walked (its far end is cleared), .is-shut
 *   g.lw-map-landmark       data-id = stop or Chorus id, data-key = world.js landmark key,
 *                           data-state = locked | fogged | cleared
 *   g.lw-map-smoke          anything that rises (chimney smoke, steam): the other loop
 *   g.lw-map-roteperch      the Rote stack or big Rote drawn on a Chorus building
 *   g.lw-map-post           data-id, data-state; inside it g.lw-map-rote (the bird on an open post),
 *                           g.lw-map-lamp (mastered), g.lw-map-stray (bird with a number)
 *   g.lw-map-stamp          the DRY stamp of a mastered stop, data-id
 *   g.lw-map-hubplace       data-id = hub place id, data-use
 *   g.lw-map-found          data-id = "found-" + item id; sea glass also has .lw-map-glass and data-colour
 *   g.lw-map-event          data-id = "event-" + mark, data-mark, data-feature; .lw-map-rain for the rain lines
 *   g.lw-map-island         chart: data-id = island id, .is-built | .is-fogged; g.lw-map-ticks inside
 *   g.lw-map-route          chart: data-id = route id, data-kind = ferry | track | causeway
 *   g.lw-map-here           the ferry mark (chart) or the pennant on the selected place (island)
 *   g.lw-map-hit            every pickable thing: role="button", tabindex, aria-label, data-id,
 *                           data-kind, data-state; .is-selected. Inside: rect.lw-map-hitarea
 *                           (invisible, what is tapped) and rect.lw-map-focusbox (the dashed box).
 *   g.lw-map-names / g.lw-map-nums     the two label sets (names for wide, numbers for compact)
 */
(function () {
  "use strict";
  window.LW = window.LW || {};
  var LW = window.LW;

  var PAL = { paper: "#f3efe2", ink: "#22262e", mud: "#8a5a3c", sea: "#2f7f73", lamp: "#f08a24",
    fog: "#b9bdb8", white: "#fffdf6", clay: "#cfa67f" };
  var W = 1000, H = 700, COMPACT_BELOW = 620, HIT = 61;

  /* ------------------------------------------------------------------ the cutter's tools -- */

  var G = { ghost: false };            /* ghost: outline only, in fog grey, nothing printed */

  function ink(n) { return "var(--" + n + "," + PAL[n] + ")"; }
  function r1(n) { return Math.round(n * 10) / 10; }
  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function mix(a, b) { var o = {}, k; for (k in a) o[k] = a[k]; for (k in b) o[k] = b[k]; return o; }
  function P(s) {
    if (typeof s !== "string") return s;
    return s.replace(/^\s+|\s+$/g, "").split(/\s+/).map(function (t) { var a = t.split(","); return [+a[0], +a[1]]; });
  }
  /* The same point always gets the same nudge, so a sheet is cut the same way every time. */
  function hash(x, y, i) { var h = Math.sin(x * 12.9898 + y * 78.233 + i * 37.719) * 43758.5453; return h - Math.floor(h); }
  function jit(p, i, a, seed) {
    return [p[0] + (hash(p[0], p[1], i + seed) - 0.5) * 2 * a, p[1] + (hash(p[1] + 3.7, p[0] - 1.3, i + seed + 9) - 0.5) * 2 * a];
  }
  function subdiv(p, closed, step) {
    var out = [], n = p.length, m = closed ? n : n - 1, i, k, a, b, len, parts;
    for (i = 0; i < m; i++) {
      a = p[i]; b = p[(i + 1) % n]; len = Math.sqrt((b[0] - a[0]) * (b[0] - a[0]) + (b[1] - a[1]) * (b[1] - a[1]));
      parts = Math.max(1, Math.round(len / step));
      for (k = 0; k < parts; k++) out.push([a[0] + (b[0] - a[0]) * k / parts, a[1] + (b[1] - a[1]) * k / parts]);
    }
    if (!closed) out.push(p[n - 1]);
    return out;
  }
  /* Points to path data. o.open: not closed. o.curve: smooth through the points. o.j: wobble
     (default 0.7). o.sub: break long edges every so many units first, so they wander. o.seed. */
  function D(s, o) {
    o = o || {};
    var p = P(s), closed = !o.open, a = o.j == null ? 0.7 : o.j, seed = o.seed || 0, i, q = [], n, T = 0.18;
    if (o.sub) p = subdiv(p, closed, o.sub);
    n = p.length;
    for (i = 0; i < n; i++) q.push(a ? jit(p[i], i, a, seed) : p[i]);
    var d = "M" + r1(q[0][0]) + " " + r1(q[0][1]);
    if (!o.curve) {
      for (i = 1; i < n; i++) d += "L" + r1(q[i][0]) + " " + r1(q[i][1]);
      return d + (closed ? "Z" : "");
    }
    function tan(k) {
      var A, B;
      if (closed) { A = q[(k - 1 + n) % n]; B = q[(k + 1) % n]; } else { A = q[Math.max(k - 1, 0)]; B = q[Math.min(k + 1, n - 1)]; }
      return [(B[0] - A[0]) * T, (B[1] - A[1]) * T];
    }
    var m = closed ? n : n - 1, A, B, ta, tb;
    for (i = 0; i < m; i++) {
      A = q[i]; B = q[(i + 1) % n]; ta = tan(i); tb = tan((i + 1) % n);
      d += "C" + r1(A[0] + ta[0]) + " " + r1(A[1] + ta[1]) + " " + r1(B[0] - tb[0]) + " " + r1(B[1] - tb[1]) + " " + r1(B[0]) + " " + r1(B[1]);
    }
    return d + (closed ? "Z" : "");
  }
  function fillP(d, name, op, m) {
    m = m == null ? 1.2 : m;
    return '<path d="' + d + '" fill="' + ink(name) + '"' + (op != null ? ' fill-opacity="' + op + '"' : "") +
      (m ? ' transform="translate(' + m + " " + r1(m * 0.8) + ')"' : "") + "/>";
  }
  function strokeP(d, w, name, extra) {
    return '<path d="' + d + '" fill="none" stroke="' + ink(name || "ink") + '" stroke-width="' + w +
      '" stroke-linecap="round" stroke-linejoin="round"' + (extra || "") + "/>";
  }
  /* A closed shape: flat fill printed a hair out of register, then the cut line. o.heavy adds a
     second, thinner pass cut slightly differently, which is what makes a line look uneven.
     o.det: a detail, left out of ghost drawings. o.w: line weight (0 = none). o.op: fill opacity. */
  function S(s, f, o) {
    o = o || {};
    var d = D(s, o), w = o.w == null ? 2.2 : o.w;
    if (G.ghost) {
      if (o.det) return "";
      return '<path d="' + d + '" fill="' + ink("paper") + '"/>' + strokeP(d, Math.max(1.3, w * 0.65), "fog");
    }
    return (f && f !== "none" ? fillP(d, f, o.op, o.m) : "") + (w ? strokeP(d, w, o.stroke || "ink") : "") +
      (o.heavy && w ? strokeP(D(s, mix(o, { seed: (o.seed || 0) + 13, j: (o.j == null ? 0.7 : o.j) + 0.8 })), r1(w * 0.55), o.stroke || "ink") : "");
  }
  /* An open line. A detail unless o.keep. */
  function L(s, o) {
    o = o || {};
    if (G.ghost && !o.keep) return "";
    return strokeP(D(s, mix(o, { open: true })), G.ghost ? Math.max(1.2, (o.w || 1.6) * 0.65) : (o.w || 1.6),
      G.ghost ? "fog" : (o.stroke || "ink"), o.dash ? ' stroke-dasharray="' + o.dash + '"' : "");
  }
  function ell(cx, cy, rx, ry) {
    var p = [], i, a;
    for (i = 0; i < 8; i++) { a = i / 8 * Math.PI * 2; p.push([r1(cx + Math.cos(a) * rx), r1(cy + Math.sin(a) * ry)]); }
    return p;
  }
  function E(cx, cy, rx, ry, f, o) { return S(ell(cx, cy, rx, ry), f, mix({ curve: true, j: 0.4 }, o || {})); }
  function g(cls, attrs, inner) { return "<g" + (cls ? ' class="' + cls + '"' : "") + (attrs ? " " + attrs : "") + ">" + inner + "</g>"; }
  function at(x, y, inner, extra) { return '<g transform="translate(' + r1(x) + " " + r1(y) + ')"' + (extra || "") + ">" + inner + "</g>"; }
  function txt(x, y, s, cls, extra) {
    return '<text x="' + r1(x) + '" y="' + r1(y) + '" class="' + cls + '"' + (extra || "") + ">" + esc(s) + "</text>";
  }
  function layer(name, inner) { return '<g class="lw-map-layer lw-map-layer--' + name + '" data-layer="' + name + '">' + inner + "</g>"; }
  function inPoly(x, y, poly) {
    var c = false, i, j, n = poly.length;
    for (i = 0, j = n - 1; i < n; j = i++) {
      if (((poly[i][1] > y) !== (poly[j][1] > y)) && (x < (poly[j][0] - poly[i][0]) * (y - poly[i][1]) / (poly[j][1] - poly[i][1]) + poly[i][0])) c = !c;
    }
    return c;
  }
  /* Scatter of marks over a box, kept where test(x, y) is true. One path, so it costs little. */
  function scatter(box, stepX, stepY, seed, test, mark) {
    var d = "", x, y, px, py, row = 0;
    for (y = box[1]; y < box[3]; y += stepY, row++) {
      for (x = box[0] + (row % 2 ? stepX / 2 : 0); x < box[2]; x += stepX) {
        px = x + (hash(x, y, seed) - 0.5) * stepX * 0.7; py = y + (hash(y, x, seed + 3) - 0.5) * stepY * 0.7;
        if (test(px, py)) d += mark(px, py, hash(px, py, seed + 5));
      }
    }
    return d;
  }
  function waves(box, test, seed) {
    var d = scatter(box, 58, 30, seed || 1, function (x, y) { return test(x, y) && test(x + 16, y); }, function (x, y, r) {
      var w = 9 + r * 8;
      return "M" + r1(x) + " " + r1(y) + "q" + r1(w / 4) + " -3 " + r1(w / 2) + " 0t" + r1(w / 2) + " 0";
    });
    return d ? '<path class="lw-map-waterline" d="' + d + '" fill="none" stroke="' + ink("paper") + '" stroke-width="1.6" stroke-linecap="round"/>' : "";
  }
  function stipple(box, test, seed, step, col) {
    var d = scatter(box, step || 22, (step || 22) * 0.8, seed || 2, test, function (x, y) { return "M" + r1(x) + " " + r1(y) + "h.1"; });
    return d ? '<path d="' + d + '" fill="none" stroke="' + ink(col || "mud") + '" stroke-width="1.7" stroke-linecap="round"/>' : "";
  }
  function fogCuts(box, test, seed) {
    var d = scatter(box, 74, 26, seed || 4, function (x, y) { return test(x, y) && test(x + 30, y); }, function (x, y, r) {
      return "M" + r1(x) + " " + r1(y) + "l" + r1(14 + r * 26) + " " + r1((r - 0.5) * 1.6);
    });
    return d ? '<path d="' + d + '" fill="none" stroke="' + ink("fog") + '" stroke-width="1.8" stroke-linecap="round"/>' : "";
  }
  function land(poly, o) {     /* printed ground: a paper base so nothing shows through, then a clay tint */
    o = o || {};
    var d = D(poly, mix({ curve: true, j: 1.6 }, o));
    return '<path d="' + d + '" fill="' + ink("paper") + '"/>' + fillP(d, o.fill || "clay", o.op == null ? 0.42 : o.op, 0) +
      (o.w === 0 ? "" : strokeP(d, o.w || 2.6, o.stroke || "ink") + strokeP(D(poly, mix({ curve: true, j: 3, seed: 21 }, o)), 1.2, o.stroke || "ink"));
  }

  /* ------------------------------------------------------------------ small things -------- */

  /* The folded bird, sitting. Origin at its feet. About 30 wide. */
  function roteBird(k) {
    k = k || 1;
    var s = S("8,-4 19,-13 5,-9", "white", { w: 1.6 }) + S("-10,-2 2,-13 12,-4 2,0", "white", { w: 1.6 }) +
      S("-6,-5 -10,-18 -18,-14 -11,-13 -2,-8", "white", { w: 1.6 }) + S("0,-11 9,-24 7,-5", "white", { w: 1.6 }) +
      L("0,-11 3,-1", { w: 1 });
    return k === 1 ? s : '<g transform="scale(' + k + ')">' + s + "</g>";
  }
  function lampTop(y) {
    return g("lw-map-lamp", "", S([[-5, y], [-5, y - 11], [5, y - 11], [5, y]], "lamp", { w: 1.8 }) +
      S([[-7, y - 11], [0, y - 17], [7, y - 11]], "ink", { w: 1.4 }) +
      L([[-11, y - 6], [-8, y - 6]], { w: 1.4 }) + L([[8, y - 6], [11, y - 6]], { w: 1.4 }) + L([[0, y - 22], [0, y - 19]], { w: 1.4 }));
  }
  /* A post at a stop. Base at 0,0. */
  function postArt(it) {
    var st = it.state, side = it.side, chorus = it.kind === "chorus", top = chorus ? -36 : -28, s = "";
    if (it.optional) {
      s = S("-3,0 -3,-20 3,-20 3,0", "paper", { w: 1.6, stroke: "fog" }) + L("-3,-14 3,-14", { stroke: "fog", w: 1.4 }) + L("-3,-10 3,-10", { stroke: "fog", w: 1.4 });
      if (st === "open") s += at(0, -20, g("lw-map-rote", "", roteBird(0.7)));
      return s;
    }
    if (st === "locked" || st === "waiting") {
      return E(0, 0, 6.5, 2.8, "paper", { w: 1.8, stroke: st === "waiting" ? "ink" : "fog" }) + (st === "waiting" ? L("-3,0 3,0", { w: 1.2 }) : "");
    }
    var body = S([[-4, 0], [-4.5, top], [4.5, top], [4, 0]], side ? "sea" : "mud", { w: 2.2, heavy: true }) +
      (side ? S([[-4.4, top + 7], [4.4, top + 7], [4.4, top + 13], [-4.4, top + 13]], "white", { w: 1.4 }) : "") +
      (chorus ? S([[-12, top + 5], [12, top + 5], [12, top + 11], [-12, top + 11]], "mud", { w: 2 }) + L([[-8, top + 8], [8, top + 8]], { w: 1, stroke: "paper" }) : "") +
      E(0, 0.5, 7, 2.4, "none", { w: 1.4 });
    if (st === "open") {
      s = '<g transform="rotate(-13)">' + body + (chorus ? "" : at(0, top, g("lw-map-rote", "", roteBird(1)))) + "</g>";
    } else {
      s = body;
      if (st === "mastered") s += lampTop(top);
    }
    if (it.strays && st !== "open") {
      /* a stray is back: a small bird on the post (beside the lamp if there is one) and the count on the post itself */
      s += g("lw-map-stray", "", at(st === "mastered" ? (it.lmSide > 0 ? -13 : 13) : 0, st === "mastered" ? top + 6 : top, roteBird(0.62)) +
        '<rect x="-7" y="' + (top + 7) + '" width="14" height="14" fill="' + ink("ink") + '"/>' +
        txt(0, top + 18, it.strays > 9 ? "9+" : it.strays, "lw-map-straynum", ' text-anchor="middle"'));
    }
    return s;
  }
  function stamp(x, y, id) {
    return '<g class="lw-map-stamp" data-id="' + id + '" transform="translate(' + x + " " + y + ') rotate(-11)">' +
      '<rect x="-19" y="-10" width="38" height="20" fill="' + ink("paper") + '" fill-opacity=".85"/>' +
      strokeP(D("-19,-10 19,-10 19,10 -19,10", { j: 0.9 }), 2.4, "sea") + strokeP(D("-15.5,-6.5 15.5,-6.5 15.5,6.5 -15.5,6.5", { j: 0.5 }), 1, "sea") +
      txt(0, 4.6, "DRY", "lw-map-stamptext", ' text-anchor="middle"') + "</g>";
  }
  function smoke(inner) { return g("lw-map-smoke", "", inner); }
  function compass(x, y, r) {
    var s = "", i, a, a2, long;
    s += strokeP(D(ell(0, 0, r, r), { curve: true, j: 0.5 }), 1.6, "ink") + strokeP(D(ell(0, 0, r - 5, r - 5), { curve: true, j: 0.3 }), 0.9, "ink");
    for (i = 0; i < 8; i++) {
      a = i * Math.PI / 4 - Math.PI / 2; a2 = a + Math.PI / 8; long = i % 2 === 0 ? r - 2 : r * 0.55;
      s += S([[0, 0], [r1(Math.cos(a - 0.26) * long * 0.3), r1(Math.sin(a - 0.26) * long * 0.3)], [r1(Math.cos(a) * long), r1(Math.sin(a) * long)]], "ink", { w: 1, j: 0.2 }) +
        S([[0, 0], [r1(Math.cos(a + 0.26) * long * 0.3), r1(Math.sin(a + 0.26) * long * 0.3)], [r1(Math.cos(a) * long), r1(Math.sin(a) * long)]], "paper", { w: 1, j: 0.2 });
    }
    s += txt(0, -r - 5, "N", "lw-map-furn-n", ' text-anchor="middle"');
    return at(x, y, s, ' class="lw-map-compass"');
  }
  function scaleBar(x, y, unit, labels, caption) {
    var s = "", i, n = labels.length - 1;
    for (i = 0; i < n; i++) s += '<rect x="' + r1(x + i * unit) + '" y="' + y + '" width="' + r1(unit) + '" height="6" fill="' + ink(i % 2 ? "paper" : "ink") + '" stroke="' + ink("ink") + '" stroke-width="1.4"/>';
    for (i = 0; i <= n; i++) s += txt(x + i * unit, y - 4, labels[i], "lw-map-furn-num", ' text-anchor="middle"');
    return g("lw-map-scalebar", "", s + txt(x, y + 20, caption, "lw-map-note"));
  }
  function frame() {
    var d = "", i;
    for (i = 50; i < W; i += 50) d += "M" + i + " 6v8M" + i + " " + (H - 6) + "v-8";
    for (i = 50; i < H; i += 50) d += "M6 " + i + "h8M" + (W - 6) + " " + i + "h-8";
    return '<rect x="6" y="6" width="' + (W - 12) + '" height="' + (H - 12) + '" fill="none" stroke="' + ink("ink") + '" stroke-width="3"/>' +
      '<rect x="14" y="14" width="' + (W - 28) + '" height="' + (H - 28) + '" fill="none" stroke="' + ink("ink") + '" stroke-width="1.2"/>' +
      '<path d="' + d + '" stroke="' + ink("ink") + '" stroke-width="1.2" fill="none"/>';
  }
  function plate(x, y, w, h, inner) {   /* a title block: paper, square corners, a double rule */
    return g("lw-map-plate", "", '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + ink("paper") + '" stroke="' + ink("ink") + '" stroke-width="2.4"/>' +
      '<rect x="' + (x + 4) + '" y="' + (y + 4) + '" width="' + (w - 8) + '" height="' + (h - 8) + '" fill="none" stroke="' + ink("ink") + '" stroke-width="0.9"/>' + inner);
  }

  /* ------------------------------------------------------------------ landmarks ----------- */
  /* One drawing per world.js `landmark` key. Local coordinates: 0,0 is the middle of the ground
     line. c is true for the cleared drawing, false for the fogged one. In ghost mode (locked)
     only the silhouette is cut. BOX is each one's rough bounding box for the focus box. */

  var LM = {}, BOX = {
    "sun-pans": [-60, -42, 64, 10], "dye-shed": [-52, -90, 74, 6], "boiling-house": [-42, -132, 58, 6],
    "filter-beds": [-50, -40, 60, 10], "keepers-shelves": [-40, -80, 28, 16], "weigh-house": [-36, -78, 44, 6],
    "drying-floor": [-60, -64, 60, 9], "still-house": [-44, -76, 48, 26], "sluice-winch": [-30, -58, 50, 10],
    "coppersmiths": [-44, -72, 34, 26], "sluice-house": [-52, -96, 48, 14]
  };

  var STAMP = { "sun-pans": [44, -50], "dye-shed": [14, -56], "boiling-house": [-22, -54], "filter-beds": [-52, -44], "keepers-shelves": [-22, -74],
    "weigh-house": [-30, -64], "drying-floor": [-30, -58], "still-house": [-32, -54], "sluice-winch": [-8, -62], "coppersmiths": [16, -52], "sluice-house": [30, -74] };

  LM["sun-pans"] = function (c) {
    function X(y, t) { var l = -46 + (y + 36) / 38 * 6, r = 38 + (y + 36) / 38 * 10; return l + (r - l) * t; }
    function pan(i, j) {
      var y0 = -36 + j * 19 + 3, y1 = -36 + (j + 1) * 19 - 2;
      return [[X(y0, i / 3) + 3, y0], [X(y0, (i + 1) / 3) - 2, y0], [X(y1, (i + 1) / 3) - 2, y1], [X(y1, i / 3) + 3, y1]];
    }
    var s = S("-46,-36 38,-36 48,2 -40,2", "clay", { heavy: true, w: 2.6 }), i, j, p;
    for (j = 0; j < 2; j++) for (i = 0; i < 3; i++) {
      p = pan(i, j);
      if (c) {
        s += S(p, "sea", { w: 1.4, det: true });
        s += L([[p[0][0] + 5, p[0][1] + 6], [p[1][0] - 6, p[0][1] + 6]], { w: 1.1, stroke: "paper" });
      } else {
        s += S(p, "mud", { w: 1.4, det: true }) + L([[p[0][0] + 1, (p[0][1] + p[3][1]) / 2 - 3], [p[1][0] - 1, (p[0][1] + p[3][1]) / 2 - 3]], { w: 1 }) +
          L([[p[0][0] + 1, (p[0][1] + p[3][1]) / 2 + 3], [p[1][0] - 1, (p[0][1] + p[3][1]) / 2 + 3]], { w: 1 });
      }
    }
    if (G.ghost) s += L("-17,-36 -10,2", { keep: true }) + L("11,-36 19,2", { keep: true }) + L("-43,-17 43,-17", { keep: true });
    if (c) {
      s += S("-41,-33 -30,-33 -40,-23", "white", { w: 1.2, det: true });                       /* the crust in pan one */
      s += S("52,-4 64,-6 65,-2 53,0", "mud", { w: 1.3, det: true }) + S("51,0 63,-2 64,2 52,4", "mud", { w: 1.3, det: true }) + S("52,4 64,2 65,6 53,8", "mud", { w: 1.3, det: true });
    } else {
      s += S("14,-28 30,-28 27,-19 16,-19", "ink", { w: 1.4, det: true }) + E(13, -18, 3.2, 3.2, "paper", { w: 1.4, det: true }) + L("29,-27 38,-31", { w: 1.6 });
    }
    /* the rake across the near corner */
    s += L("-58,6 -24,-14", { w: 4.2, keep: true }) + (G.ghost ? "" : L("-58,6 -24,-14", { w: 1.6, stroke: "clay" })) +
      L("-29,-20 -19,-8", { w: 2.6, keep: true }) + L("-28,-19 -32,-17", { w: 1.4 }) + L("-25,-15 -29,-13", { w: 1.4 }) + L("-22,-11 -26,-9", { w: 1.4 });
    return s;
  };

  LM["dye-shed"] = function (c) {
    var s = "";
    s += L("-40,-18 -40,0", { w: 2.4, keep: true }) + L("-12,-18 -12,0", { w: 2.4, keep: true }) + L("16,-18 16,0", { w: 2.4, keep: true }) + L("44,-18 44,0", { w: 2.4, keep: true });
    s += S("-37,-5 -37,2 -15,2 -15,-5", "mud", { w: 1.4, det: true }) + E(-26, -5, 11, 4.2, "sea", { w: 1.5, det: true });
    s += S("-9,-5 -9,2 13,2 13,-5", "mud", { w: 1.4, det: true }) + E(2, -5, 11, 4.2, "ink", { w: 1.5, det: true });
    s += S("19,-5 19,2 41,2 41,-5", "mud", { w: 1.4, det: true }) + E(30, -5, 11, 4.2, "clay", { w: 1.5, det: true });
    s += L("-46,3 50,3", { w: 1.6 });
    s += S("-48,-34 40,-34 50,-18 -44,-18", "mud", { heavy: true, w: 2.6 }) + L("-30,-33 -27,-19", { w: 1 }) + L("-6,-33 -2,-19", { w: 1 }) + L("18,-33 23,-19", { w: 1 });
    s += L("47,2 47,-86", { w: 2.6, keep: true });
    if (!G.ghost) {
      if (c) s += S("47,-86 72,-80 47,-70", "lamp", { w: 1.8 });
      else s += S("47,-85 56,-83 54,-60 49,-63", "fog", { w: 1.6 }) + E(52, -76, 2.2, 2.8, "lamp", { w: 0 }) + E(51.5, -67, 1.8, 2, "lamp", { w: 0 });
    }
    return s;
  };

  LM["boiling-house"] = function (c) {
    var s = S("8,-36 10,-92 22,-92 24,-36", "mud", { heavy: true, w: 2.4 }) + L("7,-92 25,-92", { w: 3.4, keep: true }) + L("10,-78 22,-78", { w: 1 }) + L("9,-62 23,-62", { w: 1 }) + L("9,-48 23,-48", { w: 1 });
    s += S("-34,0 -34,-30 26,-30 26,0", "mud", { heavy: true, w: 2.6 }) + S("-38,-29 30,-29 26,-38 -34,-38", "ink", { w: 2 });
    s += L("-34,-20 -24,-20", { w: 1 }) + L("-6,-22 8,-22", { w: 1 }) + L("12,-12 26,-12", { w: 1 }) + L("-34,-8 -26,-8", { w: 1 }) + L("14,-22 26,-22", { w: 1 });
    s += S("-22,0 -22,-13 -19,-18 -13,-18 -10,-13 -10,0", c ? "lamp" : "ink", { w: 1.8, det: true });
    if (!G.ghost) {
      if (c) {
        s += smoke(L("16,-95 20,-104 14,-113 19,-124", { curve: true, w: 1.6 }));
        s += S("-2,-8 12,-8 10,0 0,0", "clay", { w: 1.5 }) + S("-1,-8 5,-14 11,-8", "white", { w: 1.3 }) + E(13, 1, 3, 3, "ink", { w: 1 }) + L("-2,-7 -9,-11", { w: 1.5 });
      } else {
        s += g("lw-map-roteperch", "", S("3,-94 25,-97 28,-90 5,-88", "white", { w: 1.6 }) + S("1,-101 24,-99 26,-93 3,-95", "white", { w: 1.6 }) + S("6,-106 28,-105 24,-98 4,-100", "white", { w: 1.6 }) + L("10,-103 22,-102", { w: 0.9 }));
        s += smoke(E(36, -108, 9, 6, "ink", { w: 1 }) + E(48, -120, 11, 7.5, "ink", { w: 1 }) + E(-6, -106, 7, 5, "ink", { w: 1 }) + E(32, -124, 6, 4.5, "ink", { w: 1 }));
      }
    }
    return s;
  };

  LM["filter-beds"] = function (c) {
    var s = "", k, ox, oy;
    for (k = 0; k < 3; k++) {
      ox = k * 11; oy = k * 13 - 30;
      s += S([[-46 + ox, oy], [30 + ox, oy - 6], [32 + ox, oy + 3], [-44 + ox, oy + 9]], c ? "sea" : "clay", { heavy: true, w: 2.2 });
      s += L([[30 + ox, oy - 8], [33 + ox, oy + 5]], { w: 4, keep: true });
      if (c) s += L([[-36 + ox, oy + 3.5], [-12 + ox, oy + 1.5]], { w: 1.1, stroke: "paper" }) + L([[-2 + ox, oy + 1.5], [22 + ox, oy - 0.5]], { w: 1.1, stroke: "paper" });
      else s += stipple([-40 + ox, oy - 1, 26 + ox, oy + 6], function () { return true; }, 5 + k, 9);
    }
    if (!c && !G.ghost) s += L("-30,-34 2,-22", { w: 1.8 }) + L("0,-25 5,-17", { w: 1.8 }) + L("8,-4 34,-18", { w: 1.8 }) + L("32,-21 37,-14", { w: 1.8 });
    return s;
  };

  LM["keepers-shelves"] = function (c) {
    var s = S("-20,0 -20,-52 20,-52 20,0", "clay", { heavy: true, w: 2.6 }) + S("-25,-50 0,-77 25,-50", "mud", { heavy: true, w: 2.6 }), r, k, d = "";
    s += S("-14,-45 14,-45 14,-14 -14,-14", c ? "white" : "mud", { w: 2, det: true });
    if (!G.ghost) {
      if (c) {
        var rows = [[0, 6], [0, 1, 5, 6], [0, 1, 5, 6], [0, 1, 2, 3, 4, 5, 6], [0, 1, 2, 3, 4, 5, 6]];   /* the table's stepped outline */
        for (r = 0; r < rows.length; r++) for (k = 0; k < rows[r].length; k++) d += "M" + r1(-12.2 + rows[r][k] * 3.5) + " " + r1(-42.5 + r * 5.3) + "h2.6v4h-2.6z";
        s += '<path d="' + d + '" fill="' + ink("ink") + '"/>';
        s += S("-16,-45 -16,-14 -21,-16 -21,-43", "mud", { w: 1.3 }) + S("16,-45 16,-14 21,-16 21,-43", "mud", { w: 1.3 });
        s += S("-36,14 -36,4 -22,4 -22,14", "white", { w: 1.6 }) + L("-36,11 -22,11", { w: 1 });
        s += E(-29, 0.5, 6.5, 3.4, "ink", { w: 1 }) + S("-35,-1 -35,-6 -32,-2", "ink", { w: 1 }) + S("-32,-2 -30,-6 -29,-2", "ink", { w: 1 }) + L("-23,1 -19,5", { w: 1.6 });
      } else {
        s += L("0,-45 0,-14", { w: 1.4 }) + L("-13,-38 13,-38", { w: 1 }) + L("-13,-31 13,-31", { w: 1 }) + L("-13,-24 13,-24", { w: 1 }) + L("-13,-19 13,-19", { w: 1 });
        s += S("-36,14 -36,1 -22,1 -22,14", "white", { w: 1.6 }) + L("-33,5 -25,5", { w: 1 }) + L("-33,9 -27,9", { w: 1 }) + S("-37,1 -34,-3 -20,-3 -22,1", "white", { w: 1.3 });
      }
    }
    s += S("-5,0 -5,-10 5,-10 5,0", "ink", { w: 1.4, det: true });
    return s;
  };

  LM["weigh-house"] = function (c) {
    var s = L("0,-50 0,-74", { w: 2.6, keep: true }) + L("-26,-70 26,-70", { w: 2.8, keep: true }) + L("-24,-70 -24,-61", { w: 1.2, keep: true }) + L("24,-70 24,-61", { w: 1.2, keep: true });
    s += S("-31,-61 -17,-61 -20,-56 -28,-56", "white", { w: 1.5 }) + S("17,-61 31,-61 28,-56 20,-56", "white", { w: 1.5 });
    s += S("-28,0 -28,-36 28,-36 28,0", "clay", { heavy: true, w: 2.6 }) + S("-33,-35 -22,-50 22,-50 33,-35", "mud", { heavy: true, w: 2.6 });
    if (!G.ghost) {
      if (c) {
        s += S("-12,0 -12,-25 12,-25 12,0", "ink", { w: 1.8 }) + S("-12,0 -12,-25 -20,-22 -20,2", "mud", { w: 1.6 }) + S("12,0 12,-25 20,-22 20,2", "mud", { w: 1.6 });
        s += S("-20,-14 -15,-13 -17,-6 -19,-8", "white", { w: 1.1 });
        s += L("30,-20 34,2", { w: 2.2 }) + L("33,2 42,2", { w: 2.2 }) + E(35, 3, 3, 3, "paper", { w: 1.4 }) + S("34,-14 43,-15 44,-2 36,0", "white", { w: 1.4, curve: true });
      } else {
        s += S("-12,0 -12,-25 12,-25 12,0", "mud", { w: 1.8 }) + L("0,-25 0,0", { w: 1.4 });
        s += S("-16,-16 16,-14 16,-9 -16,-11", "white", { w: 1.3 }) + E(0, -12.5, 3.2, 3.2, "lamp", { w: 1.2 });
      }
    }
    s += L("-24,-30 -18,-30", { w: 1 }) + L("17,-28 24,-28", { w: 1 });
    return s;
  };

  LM["drying-floor"] = function (c) {
    var s = "", i, x;
    s += S("34,-40 34,-60 43,-60 43,-40", "ink", { w: 2 });
    if (c && !G.ghost) s += smoke(L("38,-63 42,-72 36,-80 41,-90", { curve: true, w: 1.6 }));
    s += S("-56,0 56,0 56,5 -56,5", "clay", { w: 1.8 });
    for (i = 0; i < 6; i++) { x = -50 + i * 20; s += L([[x, -26], [x, 0]], { w: 2.2, keep: true }); }
    for (i = 0; i < 3; i++) {
      x = -27 + i * 27;
      if (c) s += S([[x - 11, 0], [x, -19], [x + 11, 0]], "white", { w: 1.7, det: true });
      else s += S([[x - 13, 0], [x - 9, -7], [x - 1, -10], [x + 8, -6], [x + 13, 0]], "fog", { w: 1.7, det: true, curve: true });
    }
    s += S("-48,-43 48,-43 57,-26 -57,-26", "mud", { heavy: true, w: 2.6 }) + L("-30,-42 -34,-27", { w: 1 }) + L("-10,-42 -11,-27", { w: 1 }) + L("10,-42 11,-27", { w: 1 }) + L("30,-42 34,-27", { w: 1 });
    return s;
  };

  LM["still-house"] = function (c) {
    var s = "", i;
    s += S("-12,-38 -17,-50 -9,-62 -5,-72 -1,-62 7,-50 2,-38", "clay", { heavy: true, curve: true, w: 2.2 });
    s += L("-4,-68 14,-70 34,-62 40,-46 33,-34 28,-42 34,-50 42,-42 40,-22 24,-18", { curve: true, w: 2.6, keep: true });
    s += S("-26,0 -26,-32 24,-32 24,0", "mud", { heavy: true, w: 2.6 }) + S("-30,-31 -26,-40 24,-40 28,-31", "ink", { w: 2 });
    s += S("-17,0 -17,-18 -6,-18 -6,0", "ink", { w: 1.4, det: true }) + S("6,-22 16,-22 16,-12 6,-12", "white", { w: 1.4, det: true });
    s += L("-26,-24 -20,-24", { w: 1 }) + L("0,-8 10,-8", { w: 1 }) + L("14,-26 24,-26", { w: 1 });
    if (!G.ghost) {
      if (c) s += smoke(L("-5,-75 -9,-84 -3,-92 -8,-102", { curve: true, w: 1.5, dash: "5 4" }));
      else {
        s += L("-40,16 -40,3", { w: 2.2 }) + L("44,16 44,3", { w: 2.2 }) + L("-40,5 2,9 44,5", { curve: true, w: 1.3 });
        for (i = 0; i < 8; i++) s += S([[-33 + i * 9.5, 22], [-33 + i * 9.5, 14], [-31.5 + i * 9.5, 11], [-30 + i * 9.5, 14], [-30 + i * 9.5, 22]], "white", { w: 1.2 });
      }
    }
    return s;
  };

  LM["sluice-winch"] = function (c) {
    var s = "";
    if (!G.ghost) {
      if (c) s += L("-15,-33 -66,16", { w: 2.8, dash: "2.5 4" });
      else s += L("-15,-30 -24,2 -44,18 -66,16", { curve: true, w: 2.8, dash: "2.5 4" });
    }
    s += L("-26,0 -14,-36 -2,0", { w: 3.2, keep: true }) + L("6,0 18,-36 30,0", { w: 3.2, keep: true }) + L("-21,-13 -7,-13", { w: 1.8 }) + L("11,-13 25,-13", { w: 1.8 });
    s += S("-17,-41 21,-41 21,-24 -17,-24", c ? "clay" : "mud", { heavy: true, w: 2.4 }) + E(21, -32.5, 4, 8.5, c ? "clay" : "mud", { w: 1.8 });
    if (c) s += S("-3,-41 6,-41 6,-24 -3,-24", "ink", { w: 1, det: true });
    else s += L("-12,-36 -6,-30", { w: 1 }) + L("4,-37 10,-29", { w: 1 }) + L("-3,-29 1,-26", { w: 1 });
    s += L("21,-32 35,-32 35,-54 48,-54", { w: 3.6, keep: true }) + L("44,-54 49,-54", { w: 6 });
    s += L("24,-18 24,-12", { w: 1 }) + E(24, -8, 3.6, 4, "ink", { w: 1, det: true });
    return s;
  };

  LM["coppersmiths"] = function (c) {
    var s = S("-22,-44 -22,-68 -12,-68 -12,-42", "mud", { w: 2 }) + L("-24,-68 -10,-68", { w: 2.8, keep: true });
    if (c && !G.ghost) s += smoke(L("-17,-71 -13,-80 -19,-88 -14,-98", { curve: true, w: 1.6 }));
    s += S("-30,0 -30,-41 26,-24 26,0", "ink", { w: 1.6 });
    s += S("-42,0 -42,-60 -30,-60 -30,0", "clay", { heavy: true, w: 2.4 }) + L("-42,-44 -35,-44", { w: 1 }) + L("-37,-28 -30,-28", { w: 1 }) + L("-42,-12 -35,-12", { w: 1 });
    s += S("-33,-51 30,-31 30,-23 -33,-42", "mud", { heavy: true, w: 2.4 }) + L("26,-24 26,0", { w: 2.4, keep: true });
    s += at(-27, 11, S("36,9 37,-2 45,-2 46,9", "mud", { w: 1.5 }) + S("30,-11 52,-11 47,-7 45,-2 37,-2 36,-7", "ink", { w: 1.4 }));
    if (!G.ghost) {
      if (c) {
        s += S("-25,0 -25,-11 -13,-11 -13,0", "lamp", { w: 1.3 });
        s += E(8, -12, 7.5, 7.5, "clay", { w: 1.6 }) + E(8, -12, 3.2, 3.2, "ink", { w: 1.2 }) + L("8,-20 8,-25", { w: 1.2, stroke: "paper" });
        s += L("30,-28 37,24 33,74", { curve: true, w: 1.1 });
      } else {
        s += at(-82, 10, L("56,8 74,8", { w: 2.2 }) + L("58,8 58,14", { w: 1.6 }) + L("72,8 72,14", { w: 1.6 }) + S("59,-1 70,-1 72,7 57,7", "clay", { w: 1.6 }));
      }
    }
    return s;
  };

  LM["sluice-house"] = function (c) {
    var s = L("-34,-14 -34,9", { w: 3, keep: true }) + L("-12,-14 -12,9", { w: 3, keep: true }) + L("10,-14 10,9", { w: 3, keep: true }) + L("32,-14 32,9", { w: 3, keep: true });
    s += S("-40,-14 -40,-46 36,-46 36,-14", "ink", { heavy: true, w: 2.4 }) + S("-46,-44 -2,-69 42,-44", "ink", { heavy: true, w: 2.4 });
    if (!G.ghost) {
      s += L("-43,-45 39,-45", { w: 1.3, stroke: "paper" });
      s += E(20, -30, 11, 11, "white", { w: 1.6 }) + L("9,-30 31,-30", { w: 1.3 }) + L("20,-41 20,-19", { w: 1.3 }) + L("12,-38 28,-22", { w: 1.3 }) + L("28,-38 12,-22", { w: 1.3 }) + E(20, -30, 2.6, 2.6, "ink", { w: 1 });
      if (c) {
        s += S("-31,-38 -21,-38 -21,-27 -31,-27", "lamp", { w: 1.3 }) + L("-26,-38 -26,-27", { w: 1 });
        s += S("-12,-14 -12,-33 -2,-33 -2,-14", "paper", { w: 1.2 }) + S("-2,-33 4,-30 4,-13 -2,-14", "mud", { w: 1.2 });
      } else {
        s += S("-31,-38 -21,-38 -21,-27 -31,-27", "fog", { w: 0 });
        s += g("lw-map-roteperch", "", S("-52,-42 -32,-64 -2,-76 28,-64 48,-42 30,-51 -2,-58 -34,-51", "white", { w: 2 }) +
          S("-2,-76 -9,-94 -24,-89 -13,-85 -7,-72", "white", { w: 1.8 }) + L("-2,-76 -2,-58", { w: 1.1 }) + L("-32,-64 -34,-51", { w: 1.1 }) + L("28,-64 30,-51", { w: 1.1 }) + L("-17,-70 -18,-55", { w: 0.9 }) + L("13,-70 14,-55", { w: 0.9 }));
      }
    }
    return s;
  };

  /* Where each landmark stands relative to its post, and where its label goes ([dx, dy, anchor]). */
  var OFF = {
    "saltworks-1-1": [58, -10], "saltworks-1-2": [6, -22], "saltworks-chorus-1": [44, -2],
    "saltworks-2-1": [-54, 2], "saltworks-2-2": [53, -6], "saltworks-2-3": [-44, -2], "saltworks-2-4": [66, 6],
    "saltworks-2-5": [48, -4], "saltworks-2-6": [50, -2], "saltworks-2-7": [-36, -4], "saltworks-chorus-2": [66, 14]
  };
  var LBL = {
    "saltworks-1-1": [44, 22, "middle"], "saltworks-1-2": [4, 22, "middle"], "saltworks-chorus-1": [22, 24, "middle"],
    "saltworks-2-1": [-34, 30, "middle"], "saltworks-2-2": [-4, 30, "middle"], "saltworks-2-3": [28, 32, "end"],
    "saltworks-2-4": [54, 34, "middle"], "saltworks-2-5": [-55, 28, "start"], "saltworks-2-6": [36, 24, "middle"],
    "saltworks-2-7": [-10, 42, "middle"], "saltworks-chorus-2": [34, 52, "middle"]
  };
  var NUM = {      /* where the number goes in the phone layout */
    "saltworks-1-1": [-30, -34], "saltworks-1-2": [-4, 30], "saltworks-chorus-1": [-28, -30], "saltworks-2-1": [26, 10],
    "saltworks-2-2": [-30, -6], "saltworks-2-3": [28, -18], "saltworks-2-4": [-28, -8], "saltworks-2-5": [-28, -18],
    "saltworks-2-6": [-28, -12], "saltworks-2-7": [26, 22], "saltworks-chorus-2": [-26, 24]
  };

  /* ------------------------------------------------------------------ the jetty ----------- */

  var HUB = {}, HUBBOX = {
    "hub-ferry": [-34, -48, 56, 20], "hub-tam-bench": [-10, -12, 12, 10], "hub-locker": [-9, -8, 9, 8], "hub-sea-chest": [-10, -8, 10, 9],
    "hub-pot-stack": [-16, -22, 16, 6], "hub-hatch": [-24, -42, 24, 4], "hub-board": [-12, -12, 12, 9], "hub-rail": [-19, -20, 19, 6], "hub-kopi": [-20, -27, 22, 5]
  };
  HUB["hub-ferry"] = function (ctx) {     /* seen from above, as everything afloat is on a chart. Origin at the bow thwart. */
    var s = S("-30,-12 -16,-40 38,-44 50,-34 52,0 40,12 -14,10", "ink", { curve: true, heavy: true, w: 2.4 }) +
      S("-22,-12 -11,-33 36,-37 45,-30 46,-3 37,6 -10,4", "mud", { curve: true, w: 1.4 });
    s += L("6,-36 7,5", { w: 1.6 }) + L("22,-37 23,6", { w: 1.6 });
    s += S("9,-21 19,-21 19,-10 9,-10", "ink", { w: 1.3 }) + E(14, -15.5, 2.8, 2.8, "lamp", { w: 1 });           /* the stove */
    s += L("-34,12 46,17", { w: 2.2 }) + L("-34,12 46,17", { w: 0.8, stroke: "clay" });                             /* the pole, shipped */
    if (ctx && ctx.stage >= 2) s += at(-27, -15, g("lw-map-rote lw-map-handfold", "", roteBird(0.6)));            /* stage 2: the bird on the bow rail */
    return s;
  };
  HUB["hub-tam-bench"] = function () {
    return S("-8,3 -6,-4 6,-4 8,3 4,8 -4,8", "sea", { w: 1.4, curve: true }) + E(0, -1, 4.2, 4.2, "clay", { w: 1.3 }) + S("-4,-2 0,-6 4,-2", "ink", { w: 1 }) + L("9,-8 11,9", { w: 1.6 });
  };
  HUB["hub-locker"] = function () {
    return S("-7,-6 7,-6 7,6 -7,6", "white", { w: 1.6 }) + L("-7,-2 7,-2", { w: 1 }) + L("-7,2 7,2", { w: 1 }) + S("-8,-7 8,-7 8,-4 -8,-4", "mud", { w: 1 }) + S("-8,4 8,4 8,7 -8,7", "mud", { w: 1 });
  };
  HUB["hub-sea-chest"] = function () {
    return S("-8,-6 8,-6 8,7 -8,7", "clay", { w: 1.6 }) + L("-8,-1 8,-1", { w: 1.2 }) + S("-2,-3 2,-3 2,2 -2,2", "ink", { w: 0.8 }) + L("-5,-6 -5,7", { w: 0.9 }) + L("5,-6 5,7", { w: 0.9 });
  };
  HUB["hub-pot-stack"] = function () {
    function pot(x, y) {
      return at(x, y, S("-9,0 -8,-7 -2,-10 5,-8 8,0", "clay", { curve: true, w: 1.5 }) + L("-5,-7 -4,0", { w: 0.8 }) + L("0,-9 0,0", { w: 0.8 }) + L("4,-7 4,0", { w: 0.8 }) + L("-8,-4 8,-4", { w: 0.8 }));
    }
    return S("-16,-1 16,-1 18,5 -14,5", "mud", { w: 1.5 }) + pot(-7, 1) + pot(8, 1) + pot(1, -9);
  };
  HUB["hub-hatch"] = function () {
    return S("-18,0 -18,-25 18,-25 18,0", "ink", { heavy: true, w: 2.2 }) + S("-23,-24 0,-40 23,-24", "ink", { heavy: true, w: 2.2 }) + L("-20,-25 20,-25", { w: 1.2, stroke: "paper" }) +
      S("-11,-20 11,-20 11,-9 -11,-9", "white", { w: 1.4 }) + S("-13,-9 13,-9 16,-4 -16,-4", "mud", { w: 1.4 }) +
      S("-8,-20 -3,-20 -5,-15 -7,-15", "lamp", { w: 0.9 }) + S("2,-20 8,-20 7,-14 3,-14", "sea", { w: 0.9 }) + L("-16,-4 -16,2", { w: 1.2 }) + L("16,-4 16,2", { w: 1.2 });
  };
  HUB["hub-board"] = function () {
    return S("-9,-8 9,-8 9,7 -9,7", "white", { w: 1.6 }) + L("-12,-10 12,-10", { w: 2.6 }) + S("-6,-5 -1,-5 -1,1 -6,1", "clay", { w: 0.8 }) + L("2,-4 6,-4", { w: 0.9 }) + L("2,-1 6,-1", { w: 0.9 }) + L("-6,4 5,4", { w: 0.9 });
  };
  HUB["hub-rail"] = function (ctx) {
    var s = L("-14,5 -14,-9", { w: 2.4 }) + L("14,5 14,-9", { w: 2.4 }) + L("-18,-9 18,-9", { w: 2.8 }), n = ctx ? Math.min(3, ctx.strayTotal) : 0, i;
    for (i = 0; i < n; i++) s += at(-9 + i * 10, -10, roteBird(0.5));
    return s;
  };
  HUB["hub-kopi"] = function () {
    return L("-15,3 -15,-12", { w: 1.6 }) + L("16,3 16,-16", { w: 1.6 }) + S("-19,-12 17,-18 21,-25 -15,-21", "white", { w: 1.6 }) + L("-7,-14 -4,-21", { w: 2.4, stroke: "sea" }) + L("5,-16 8,-23", { w: 2.4, stroke: "sea" }) +
      S("-3,3 -3,-5 5,-5 5,3", "ink", { w: 1.2 }) + E(1, -7, 2.4, 1.6, "lamp", { w: 0.8 }) + S("-13,3 -13,-1 -8,-1 -8,3", "mud", { w: 1 }) + S("9,3 9,-1 14,-1 14,3", "mud", { w: 1 });
  };

  /* ------------------------------------------------------------------ progress ------------ */

  function todayStr() { var d = new Date(), p = function (n) { return (n < 10 ? "0" : "") + n; }; return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()); }

  function fromState() {
    var st = LW.state, world = LW.data && LW.data.world, out = { stops: {}, districts: {}, strays: {}, owned: {} };
    if (!st || !world) return out;
    try {
      if (st.hasSlot && !st.hasSlot()) return out;
      var prof = st.profile ? st.profile() : {};
      out.tier = prof.tier; out.supp = !!prof.supplement && prof.tier === "core";
      Object.keys(world.islands).forEach(function (k) {
        world.islands[k].districts.forEach(function (d) {
          out.districts[d.id] = { chorus: st.chorusBeaten(d.id) ? "y" : null };
          d.stops.forEach(function (s) {
            var r = st.stop(s.sub); out.stops[s.sub] = r;
            var due = st.dueNow ? st.dueNow(s.sub) : []; if (due && due.length) out.strays[s.sub] = due.length;
          });
        });
      });
      if (st.ownedIds) st.ownedIds().forEach(function (id) { out.owned[id] = 1; });
      out.glass = {};
      if (st.getFlag && LW.data.lore && LW.data.lore.seaGlass) LW.data.lore.seaGlass.forEach(function (pc) { if (st.getFlag("glass." + pc.id)) out.glass[pc.id] = 1; });
    } catch (e) { /* a save that will not read is a new game as far as the map goes */ }
    return out;
  }

  function strayCount(pr, sub, today) {
    if (pr.strays && pr.strays[sub] != null) return +pr.strays[sub] || 0;
    var n = 0, k, d;
    if (pr.due) for (k in pr.due) { d = pr.due[k]; if (d && d.stop === sub && (!d.on || d.on <= today)) n++; }
    return n;
  }

  function status(islandId, progress, o) {
    o = o || {};
    var world = LW.data.world, isl = world.islands[islandId], pr = progress || fromState();
    var out = { island: islandId, items: {}, order: [], stage: 0, tier: o.tier || pr.tier || "extended", strayTotal: 0, progress: pr };
    if (!isl) return out;
    var stops = pr.stops || {}, dists = pr.districts || {}, today = o.today || todayStr(), n = 0;
    var supp = out.tier !== "core" || !!pr.supp;
    function beaten(did) { return !!(dists[did] && dists[did].chorus); }
    function chorusDistrict(cid) { var r = null; isl.districts.forEach(function (d) { if (d.chorus.id === cid) r = d.id; }); return r; }
    function cleared(stopId) {
      var r = false; isl.districts.forEach(function (d) { d.stops.forEach(function (s) { if (s.id === stopId) r = !!(stops[s.sub] && stops[s.sub].cleared); }); }); return r;
    }
    isl.districts.forEach(function (d) {
      var open = !d.opensAfter || beaten(chorusDistrict(d.opensAfter)), allMastered = true;
      if (beaten(d.id)) out.stage++;
      d.stops.forEach(function (s) {
        var rec = stops[s.sub] || {}, isCleared = !!rec.cleared, st;
        st = !open ? "locked" : isCleared ? (rec.mastered ? "mastered" : "cleared") : s.after.every(cleared) ? "open" : "locked";
        if (s.kind === "main" && !rec.mastered) allMastered = false;
        var strays = st === "locked" ? 0 : strayCount(pr, s.sub, today);
        out.strayTotal += strays;
        out.items[s.id] = { id: s.id, kind: "stop", sub: s.sub, district: d.id, name: s.place, title: s.title, place: s.place, state: st,
          open: st !== "locked", side: s.kind === "side", optional: s.kind === "side" && !supp, strays: strays, n: ++n, x: s.x, y: s.y, landmark: s.landmark };
        out.order.push(s.id);
      });
      var c = d.chorus, ready = c.opensAfter.every(cleared), cst = beaten(d.id) ? (allMastered ? "mastered" : "cleared") : !open ? "locked" : ready ? "open" : "waiting";
      var done = c.opensAfter.filter(cleared).length;
      out.items[c.id] = { id: c.id, kind: "chorus", district: d.id, name: c.place, place: c.place, title: d.name, state: cst,
        open: cst === "open" || cst === "cleared" || cst === "mastered", done: done, of: c.opensAfter.length, n: ++n, x: c.x, y: c.y, landmark: c.landmark };
      /* reading order is syllabus order: main stops, then the side post, then the Chorus */
      var sideIds = d.stops.filter(function (s) { return s.kind === "side"; }).map(function (s) { return s.id; });
      out.order = out.order.filter(function (id) { return sideIds.indexOf(id) < 0; }).concat(sideIds, [c.id]);
    });
    out.order.forEach(function (id, i) { out.items[id].n = i + 1; });
    out.computedStage = out.stage;
    if (o.tideStage != null) out.stage = +o.tideStage;
    out.stage = Math.max(0, Math.min(isl.tideStages.length - 1, out.stage));
    return out;
  }

  var STATE_WORDS = { locked: "not open yet", open: "open", cleared: "cleared", mastered: "mastered", waiting: "not open yet" };
  function stopLabel(it, isl) {
    var s = it.place + ", ";
    if (it.kind === "chorus") {
      s += "the Chorus of " + it.title + ". ";
      if (it.state === "locked") s += "Not open yet.";
      else if (it.state === "waiting") s += "Not open yet: " + it.done + " of " + it.of + " stops cleared.";
      else if (it.state === "open") s += "Open. The stops are cleared and the Chorus is waiting.";
      else if (it.state === "cleared") s += "Beaten.";
      else s += "Beaten, and every stop in the district mastered.";
      return s;
    }
    s += "stop " + it.sub + ", " + it.title + ". ";
    if (it.optional) s += "Extended only. Optional: it is not on a Core paper. ";
    if (it.state === "locked") {
      var prev = null; isl.districts.forEach(function (d) { d.stops.forEach(function (x) { if (x.id === it.id && x.after.length) prev = x.after[0]; }); });
      var pn = null; if (prev) isl.districts.forEach(function (d) { d.stops.forEach(function (x) { if (x.id === prev) pn = x.place; }); });
      s += "Not open yet" + (pn ? ": clear " + pn + " first." : ".");
    } else if (it.state === "open") s += "Open. A Rote is on the post.";
    else if (it.state === "cleared") s += "Cleared.";
    else s += "Mastered.";
    if (it.strays) s += " " + it.strays + (it.strays === 1 ? " stray is back." : " strays are back.");
    return s;
  }

  /* ------------------------------------------------------------------ hit targets --------- */

  /* Each target gets a square round its point, as big as will fit without touching a neighbour's,
     up to 122 units (44px when the sheet is 360px wide). Important targets are sized first. */
  function sizeHits(list) {
    function cheb(a, b) { return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)); }
    list.forEach(function (t) {
      var h = HIT;
      list.forEach(function (u) { if (u !== t && (u.pri || 0) === (t.pri || 0) && u.group === t.group) h = Math.min(h, cheb(t, u) / 2); });
      t.half = h;
    });
    list.forEach(function (t) {
      if (!(t.pri > 0)) return;
      list.forEach(function (u) { if (u !== t && u.group === t.group && (u.pri || 0) < t.pri) t.half = Math.min(t.half, cheb(t, u) - u.half); });
      t.half = Math.max(12, t.half);
    });
    return list;
  }
  /* The focusable button is the square round the point, which never overlaps a neighbour's. The
     drawing's own box is a second, plain target underneath (a proxy: same data-id, no tab stop),
     so a click anywhere on a building works but a neighbour's square always wins. */
  function hitEl(t) {
    var b = t.box, cls = "lw-map-hit lw-map-hit--" + t.kind + (t.extraCls ? " " + t.extraCls : "") + (t.selected ? " is-selected" : "");
    var hx = Math.max(0, t.x - t.half), hy = Math.max(0, t.y - t.half), hx2 = Math.min(W, t.x + t.half), hy2 = Math.min(H, t.y + t.half);
    var fx = Math.max(3, b[0] - 4), fy = Math.max(3, b[1] - 4), fx2 = Math.min(W - 3, b[2] + 4), fy2 = Math.min(H - 3, b[3] + 4);
    return {
      proxy: '<rect class="lw-map-hitproxy' + (t.extraCls ? " " + t.extraCls : "") + '" data-pick="1" data-id="' + t.id + '" x="' + r1(Math.max(0, b[0])) + '" y="' + r1(Math.max(0, b[1])) +
        '" width="' + r1(Math.min(W, b[2]) - Math.max(0, b[0])) + '" height="' + r1(Math.min(H, b[3]) - Math.max(0, b[1])) + '" fill="#000" fill-opacity="0"/>',
      main: '<g class="' + cls + '" role="button" tabindex="0" focusable="true" aria-label="' + esc(t.label) + '" data-pick="1" data-id="' + t.id + '" data-kind="' + t.kind +
        '" data-state="' + (t.state || "") + '"' + (t.selected ? ' aria-current="true"' : "") + ">" +
        '<rect class="lw-map-hitarea" x="' + r1(hx) + '" y="' + r1(hy) + '" width="' + r1(hx2 - hx) + '" height="' + r1(hy2 - hy) + '" fill="#000" fill-opacity="0"/>' +
        '<rect class="lw-map-focusbox" x="' + r1(fx) + '" y="' + r1(fy) + '" width="' + r1(fx2 - fx) + '" height="' + r1(fy2 - fy) +
        '" fill="none" stroke="' + ink("lamp") + '" stroke-width="3.4" stroke-dasharray="9 6"/>' + "</g>"
    };
  }

  /* ------------------------------------------------------------------ labels -------------- */

  function nameLabel(x, y, tag, name, anchor, sub, cls) {
    var tw = tag ? 9 + String(tag).length * 7.2 : 0, nw = name.length * 7.3, w = tw + (tag ? 5 : 0) + nw, x0;
    x0 = anchor === "start" ? x : anchor === "end" ? x - w : x - w / 2;
    x0 = Math.max(18, Math.min(W - 18 - w, x0));
    return g("lw-map-label " + (cls || ""), "",
      (tag ? '<rect x="' + r1(x0) + '" y="' + r1(y - 12.5) + '" width="' + r1(tw) + '" height="16" fill="' + ink("ink") + '"/>' + txt(x0 + tw / 2, y, tag, "lw-map-tag", ' text-anchor="middle"') : "") +
      txt(x0 + tw + (tag ? 5 : 0), y, name, "lw-map-name") + (sub ? txt(x0 + tw + (tag ? 5 : 0), y + 14, sub, "lw-map-note") : ""));
  }
  function numTag(x, y, n, state, small) {
    var w = small ? 34 : 46, h = small ? 32 : 40, fillc = "ink", textc = "paper", strokec = "ink";
    if (state === "locked" || state === "fogged") { fillc = "paper"; textc = "ink"; strokec = "fog"; }
    else if (state === "open") { fillc = "lamp"; textc = "ink"; }
    else if (state === "waiting") { fillc = "paper"; textc = "ink"; }
    x = Math.max(18 + w / 2, Math.min(W - 18 - w / 2, x)); y = Math.max(18 + h / 2, Math.min(H - 18 - h / 2, y));
    return g("lw-map-numtag", 'data-state="' + state + '" fill="' + ink(textc) + '"',
      '<rect x="' + r1(x - w / 2) + '" y="' + r1(y - h / 2) + '" width="' + w + '" height="' + h + '" fill="' + ink(fillc) + '" stroke="' + ink(strokec) + '" stroke-width="3"/>' +
      (state === "mastered" ? '<rect x="' + r1(x - w / 2) + '" y="' + r1(y + h / 2 - 7) + '" width="' + w + '" height="7" fill="' + ink("lamp") + '"/>' : "") +
      '<text x="' + r1(x) + '" y="' + r1(y + (small ? 9 : 11)) + '" text-anchor="middle" class="lw-map-numtext' + (small ? " is-small" : "") + '">' + esc(n) + "</text>");
  }

  /* ================================================================== THE ISLAND SHEET ==== */

  function feature(isl, id) { var r = null; isl.features.forEach(function (f) { if (f.id === id) r = f; }); return r; }

  function islandParts(opts) {
    opts = opts || {};
    var world = LW.data.world, islandId = opts.islandId || "saltworks", isl = world.islands[islandId];
    var S0 = status(islandId, opts.progress, { tier: opts.tier, tideStage: opts.tideStage, today: opts.today });
    var stage = S0.stage, events = opts.events || [], core = S0.tier === "core";
    var stageInfo = isl.tideStages[stage], printed = stageInfo.districts;
    function on(f) { return f && (f.minStage <= stage || events.indexOf(f.id) >= 0); }
    function feat(id, inner, f) { f = f || feature(isl, id); return g("lw-map-feature lw-map-feature--" + id, 'data-id="' + id + '" data-kind="' + (f ? f.kind : "") + '"', inner); }

    /* ---- geometry worked out from world.js ---- */
    var wall = feature(isl, "sea-wall").points, creek = feature(isl, "creek"), cw = (creek.width || 60) / 2;
    var cl = creek.points.map(function (p) { return [p[0] - cw, p[1]]; }), cr = creek.points.map(function (p) { return [p[0] + cw, p[1]]; });
    var top = wall[0][1], bot = wall[wall.length - 1][1];
    var pans = wall.concat(cr.filter(function (p) { return p[1] > top + 20 && p[1] < bot - 20; }).reverse());
    var creekPoly = [[cl[0][0], 84]].concat(cl, [[cl[cl.length - 1][0] + 4, 664], [cr[cr.length - 1][0] + 4, 664]], cr.slice().reverse(), [[cr[0][0], 84]]);
    var works = [[450, 112], [300, 104], [152, 116], [142, 250], [120, 316], [62, 336], [46, 440], [58, 520], [46, 600], [48, 668], [150, 678], [178, 650], [300, 652], [462, 646]]
      .concat(cl.filter(function (p) { return p[1] > 130 && p[1] < 630; }).reverse());
    var hard = [[498, 152], [500, 110], [640, 78], [840, 108], [950, 244], [946, 396], [880, 412], [700, 300], [530, 300]];
    var gut = [[1000, 0], [1000, 700], [884, 700], [906, 600], [876, 520], [842, 470], [870, 430], [962, 404], [972, 240], [900, 96], [880, 0]];
    var fogPoly = [[0, 0], [430, 0]], y;
    for (y = 30; y < 700; y += 36) fogPoly.push([(y / 36 | 0) % 2 ? 446 : 418, y]);
    fogPoly.push([434, 700], [0, 700]);
    function inAny(x, y2, list) { for (var i = 0; i < list.length; i++) if (inPoly(x, y2, list[i])) return true; return false; }

    var base = "", landL = "", water = "", ground = "", feats = "", fog = "", paths = "", hub = "", lms = "", posts = "", furn = "", labels = "", nums = "", found = "", hits = "";
    var paper = '<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="' + ink("paper") + '"/>';
    var seaRect = '<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="' + ink("sea") + '"/>';

    /* ---- base, land, water by tide stage ---- */
    if (stage === 0) {
      base = paper + g("lw-map-sea", "", seaRect + waves([24, 30, 980, 690], function (x, y2) { return x > 462 && !inPoly(x, y2, pans) && !(x > 780 && x < 1000 && y2 > 400 && y2 < 500); }, 1));
      landL = land(pans, { sub: 60 });
    } else if (stage === 1) {
      var dry1 = [pans, works, hard, creekPoly];
      base = paper + g("lw-map-sea", "", seaRect + waves([24, 30, 980, 690], function (x, y2) { return !inAny(x, y2, dry1) && !(x > 780 && y2 > 400 && y2 < 500); }, 1));
      landL = g("lw-map-sand", "", land(hard, { op: 0.2, sub: 70, w: 1.4, stroke: "mud" }) + stipple([500, 80, 950, 410], function (x, y2) { return inPoly(x, y2, hard) && !inPoly(x, y2, pans); }, 3, 20)) +
        g("lw-map-creekbed", "", land(creekPoly, { fill: "mud", op: 0.75, sub: 80, w: 1.6 })) + land(works, { sub: 70 }) + land(pans, { sub: 60 });
    } else {
      var dry2 = [pans, works, creekPoly];
      base = paper + g("lw-map-flat", "", '<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="' + ink("clay") + '" fill-opacity=".2"/>' +
        stipple([20, 20, 980, 690], function (x, y2) { return !inAny(x, y2, dry2) && !inPoly(x, y2, gut); }, 3, 24));
      base += g("lw-map-sea", "", land(gut, { fill: "sea", op: 1, sub: 70, w: 2 }) + waves([850, 30, 990, 690], function (x, y2) { return inPoly(x, y2, gut) && inPoly(x + 16, y2, gut) && !(y2 > 425 && y2 < 500); }, 1));
      landL = g("lw-map-creekbed", "", land(creekPoly, { fill: "mud", op: 0.75, sub: 80, w: 1.6 })) + land(works, { sub: 70 }) + land(pans, { sub: 60 });
      /* tide lines left on the flat */
      ground += strokeP(D("60,690 110,560 90,420 100,300 190,80 330,40 470,60", { open: true, curve: true, j: 3 }), 1.2, "sea", ' stroke-dasharray="14 7"') +
        strokeP(D("300,690 420,676 560,690", { open: true, curve: true, j: 2 }), 1.2, "sea", ' stroke-dasharray="14 7"') +
        strokeP(D("560,40 700,50 860,80 930,170", { open: true, curve: true, j: 3 }), 1.2, "sea", ' stroke-dasharray="14 7"');
    }

    /* the creek: full, or a trickle down the mud */
    if (stage >= 1) {
      water += feat("creek", strokeP(D(creek.points.map(function (p, i) { return [p[0] + (i % 2 ? 6 : -5), p[1]]; }), { open: true, curve: true, j: 2 }), 5, "sea") +
        (stage >= 1 ? at(488, 560, L("-8,0 0,-8 8,0 -8,0", { w: 1.6 }) + E(-9, 2, 4.5, 4.5, "none", { w: 1.4 }) + E(9, 2, 4.5, 4.5, "none", { w: 1.4 }) + L("0,-8 4,-12", { w: 1.4 })) : ""), creek);
    }

    /* the wall round the Pans */
    (function () {
      var d = "", p = subdiv(wall, false, 16), i, a, b, nx, ny, len;
      for (i = 1; i < p.length - 1; i += 1) {
        a = p[i - 1]; b = p[i + 1]; nx = -(b[1] - a[1]); ny = b[0] - a[0]; len = Math.sqrt(nx * nx + ny * ny) || 1;
        d += "M" + r1(p[i][0]) + " " + r1(p[i][1]) + "l" + r1(nx / len * 5) + " " + r1(ny / len * 5);
      }
      feats += feat("sea-wall", strokeP(D(wall, { open: true, sub: 60, j: 1.6, curve: true }), 5, "ink") + strokeP(D(wall, { open: true, sub: 60, j: 1.6, curve: true }), 1.6, "clay") +
        '<path d="' + d + '" stroke="' + ink("ink") + '" stroke-width="1.3" fill="none"/>');
    })();

    /* ---- features ---- */
    var f;
    if (on(f = feature(isl, "leat"))) {
      var brown = !(S0.items["saltworks-2-1"] && (S0.items["saltworks-2-1"].state === "cleared" || S0.items["saltworks-2-1"].state === "mastered"));
      water += feat("leat", strokeP(D(f.points, { open: true, curve: true, j: 1.2, sub: 50 }), 8.5, "ink") + strokeP(D(f.points, { open: true, curve: true, j: 1.2, sub: 50 }), 5, brown ? "mud" : "sea"), f);
    }
    if (on(f = feature(isl, "feed-cut"))) {
      water += feat("feed-cut", strokeP(D(f.points, { open: true, j: 1 }), 13, "ink") + strokeP(D(f.points, { open: true, j: 1 }), 9, "sea"), f);
    }
    if (on(f = feature(isl, "scour-channel"))) {
      water += feat("scour-channel", strokeP(D(f.points, { open: true, curve: true, j: 0.6 }), 9, "ink", ' stroke-linecap="butt"') +
        strokeP(D(f.points.map(function (p) { return [p[0] + 9, p[1] + 2]; }), { open: true, curve: true, j: 2, sub: 40 }), 1.2, "ink") +
        strokeP(D(f.points.map(function (p) { return [p[0] - 8, p[1]]; }).slice(0, 3), { open: true, curve: true, j: 2, sub: 40 }), 1.2, "ink"), f);
    }
    if (on(f = feature(isl, "the-hard"))) {
      var ribs = "", i2;
      for (i2 = 0; i2 < 6; i2++) ribs += L([[-25 + i2 * 10, 6], [-23 + i2 * 10, -6 - (i2 === 2 || i2 === 3 ? 4 : 0)], [-19 + i2 * 10, 6]], { curve: true, w: 2 });
      feats += feat("the-hard", at(f.x, f.y, L("-32,7 34,7", { w: 2.4 }) + ribs), f);
    }
    if (on(f = feature(isl, "launder"))) {
      var lp = f.points;
      if (stage === 0) { lp = lp.filter(function (p) { return p[0] >= 455; }); lp = [[438, 500]].concat(lp); }
      var ld = D(lp, { open: true, j: 0.8, sub: 60 }), tres = "", q = subdiv(lp, false, 26), i3;
      for (i3 = 1; i3 < q.length - 1; i3++) tres += "M" + r1(q[i3][0] - 3) + " " + r1(q[i3][1] + 9) + "l3 -9l3 9";
      feats += feat("launder", '<path d="' + tres + '" stroke="' + ink("ink") + '" stroke-width="1.4" fill="none"/>' + strokeP(ld, 6.5, "ink", ' stroke-linecap="butt"') + strokeP(ld, 3, "sea", ' stroke-linecap="butt"'), f);
    }
    if (on(f = feature(isl, "duckboards"))) {
      var dbd = "", a0 = f.points[0], b0 = f.points[1], t;
      for (t = 0; t <= 1.001; t += 1 / 8) dbd += "M" + r1(a0[0] + (b0[0] - a0[0]) * t - 1) + " " + r1(a0[1] + (b0[1] - a0[1]) * t - 6) + "l2 12";
      feats += feat("duckboards", strokeP(D([[a0[0] + 4, a0[1]], [b0[0] - 4, b0[1]]], { open: true, j: 0.5 }), 11, "ink", ' stroke-linecap="butt"') + strokeP(D([[a0[0] + 3, a0[1]], [b0[0] - 3, b0[1]]], { open: true, j: 0.5 }), 7.5, "clay", ' stroke-linecap="butt"') +
        '<path d="' + dbd + '" stroke="' + ink("ink") + '" stroke-width="1.2" fill="none"/>', f);
    }
    if (on(f = feature(isl, "cistern"))) {
      var rung = S0.items["saltworks-2-6"] && (S0.items["saltworks-2-6"].state === "cleared" || S0.items["saltworks-2-6"].state === "mastered");
      feats += feat("cistern", at(f.x, f.y, S("-15,-9 15,-9 15,9 -15,9", "mud", { w: 2.2, heavy: true }) + S("-11,-5 11,-5 11,5 -11,5", "sea", { w: 1.2 }) +
        L("20,10 20,-16", { w: 2 }) + S("16,-16 24,-16 25,-9 15,-9", "clay", { w: 1.4 }) + E(20, -7.5, 1.4, 1.4, "ink", { w: 0.6 }) +
        (rung ? L("28,-16 31,-19", { w: 1.4 }) + L("29,-11 33,-11", { w: 1.4 }) : "")), f);
    }
    if (on(f = feature(isl, "long-sluice-gate"))) {
      feats += feat("long-sluice-gate", at(f.x, f.y, L("-9,-12 -9,10", { w: 3.4 }) + L("9,-14 9,8", { w: 3.4 }) + S("-8,-9 4,-11 4,5 -8,7", "mud", { w: 1.8 }) + L("-4,-9 -4,6", { w: 1 }) + L("0,-10 0,5", { w: 1 })), f);
    }
    if (on(f = feature(isl, "gate-wall"))) {
      feats += feat("gate-wall", at(f.x - 16, f.y + 4, S("-14,-4 12,-5 13,2 -13,3", "clay", { w: 1.8 }) + L("-5,-4 -5,2", { w: 0.9 }) + L("4,-5 4,2", { w: 0.9 })), f);
    }
    if (on(f = feature(isl, "causeway-gate"))) {
      feats += feat("causeway-gate", at(f.x, f.y, S("-16,6 -16,-12 -8,-12 -8,6", "clay", { w: 2, heavy: true }) + S("8,6 8,-12 16,-12 16,6", "clay", { w: 2, heavy: true }) +
        L("-8,-4 -3,0 3,0 8,-4", { curve: true, w: 2, dash: "2 3" }) + S("-13,-30 13,-31 13,-17 -13,-16", "white", { w: 1.6 }) + L("0,-16 0,-6", { w: 1.4 }) +
        txt(0, -24.6, "SHUT", "lw-map-boardtext", ' text-anchor="middle"') + L("-9,-20.5 9,-21", { w: 0.8 }) + L("-7,-18.3 6,-18.6", { w: 0.8 })), f);
    }
    if (on(f = feature(isl, "causeway-posts"))) {
      var cp = "";
      f.points.forEach(function (p, i) {
        cp += at(p[0], p[1], S("-3,4 -3,-7 3,-7 3,4", "ink", { w: 1.4 }) + txt(9, 12, f.labels[i], "lw-map-postnum"));
      });
      feats += feat("causeway-posts", cp, f);
    }
    if (on(f = feature(isl, "later-banks"))) {
      var tops = [
        function () { return S("-12,4 -8,-10 8,-10 12,4", "", {}) + L("-8,-10 8,-10", { keep: true }); },                    /* a loft roof */
        function () { return S("-13,4 -13,-5 13,-5 13,4", "", {}) + L("-5,-5 -5,4", { keep: true }) + L("4,-5 4,4", { keep: true }); },   /* tank rims */
        function () { return S("-9,4 -6,-9 0,-14 6,-9 9,4", "", { curve: true }); },                                           /* a kiln top */
        function () { return S("-14,4 -14,-4 -4,-10 6,-4 6,4", "", {}) + L("6,-2 14,-2 14,4", { keep: true }); },
        function () { return E(-5, 0, 7, 4, "", {}) + E(8, -1, 6, 3.6, "", {}); },                                              /* vat tops */
        function () { return S("-15,4 -15,-6 15,-6 15,4", "", {}) + S("-17,-6 0,-13 17,-6", "", {}); },                         /* a long store */
        function () { return L("-10,4 -8,-14 12,-8", { keep: true, w: 2.2 }) + L("12,-8 12,-2", { keep: true }) + L("-14,4 2,4", { keep: true, w: 2.2 }); },   /* a crane jib */
        function () { return E(0, 0, 11, 5, "", {}) + L("-11,0 -11,5", { keep: true }) + L("11,0 11,5", { keep: true }); },     /* a rain tank */
        function () { return S("-5,4 -4,-16 4,-16 5,4", "", {}) + L("-6,-16 6,-16", { keep: true, w: 2 }) + L("-8,-6 8,-6", { keep: true }); },   /* a column */
        function () { return S("-10,4 -10,-6 10,-6 10,4", "", {}) + S("-3,-6 -3,-13 3,-13 3,-6", "", {}); }                    /* the assay office */
      ], lb = "";
      G.ghost = true;
      f.points.forEach(function (p, i) {
        lb += g("lw-map-laterbank", 'data-n="' + (i + 3) + '"', at(p[0], p[1], tops[i % tops.length]() +
          strokeP("M-20 8q5 -3 10 0t10 0t10 0t10 0", 1.2, inPoly(p[0], p[1], gut) ? "paper" : "sea")));
      });
      G.ghost = false;
      feats += feat("later-banks", lb, f);
    }
    if (on(f = feature(isl, "stink-corner"))) {
      feats += feat("stink-corner", at(f.x - 30, f.y + 20, S("-13,0 -13,-12 9,-16 9,0", "mud", { w: 1.6 }) + E(-7, -2, 3.6, 2.2, "white", { w: 1.1 }) + E(3, -2, 3.6, 2.2, "fog", { w: 1.1 }) + L("-9,-18 -11,-23", { w: 1, dash: "2 2" })), f);
    }
    if (on(f = feature(isl, "laundry"))) {
      feats += feat("laundry", at(f.x + 22, f.y - 38, L("-22,6 -22,-12", { w: 1.8 }) + L("24,8 24,-12", { w: 1.8 }) + L("-22,-11 0,-7 24,-11", { curve: true, w: 1 }) +
        S("-17,-10 -10,-9 -10,0 -17,-1", "white", { w: 1.1 }) + S("-6,-8 3,-8 3,2 -6,2", "sea", { w: 1.1 }) + S("8,-8 18,-10 17,-1 9,0", "lamp", { w: 1.1 })), f);
    }
    /* the jetty and what stands on it */
    if (on(f = feature(isl, "jetty"))) {
      var j0 = f.points[0], j1 = f.points[1], jd = "", jx;
      for (jx = j0[0] + 9; jx < j1[0] - 3; jx += 9) jd += "M" + jx + " " + (j0[1] - 6) + "v12";
      var piles = "";
      for (jx = 836; jx < j1[0]; jx += 22) piles += "M" + jx + " " + (j0[1] + 7) + "v7";
      var cargo = "";
      if (stage >= 2) {     /* sixty sacks and forty bottles for the clinic */
        var k2;
        for (k2 = 0; k2 < 5; k2++) cargo += E(826 + k2 * 8, j0[1] - 1 - (k2 % 2) * 4, 4.6, 3.4, "white", { w: 1.1 });
        cargo += E(834, j0[1] - 9, 4.6, 3.4, "white", { w: 1.1 }) + E(842, j0[1] - 9, 4.6, 3.4, "white", { w: 1.1 });
        for (k2 = 0; k2 < 6; k2++) cargo += S([[866 + k2 * 4.5, j0[1] + 3], [866 + k2 * 4.5, j0[1] - 3], [867.2 + k2 * 4.5, j0[1] - 6], [868.4 + k2 * 4.5, j0[1] - 3], [868.4 + k2 * 4.5, j0[1] + 3]], "sea", { w: 0.8, j: 0.2 });
      }
      hub += feat("jetty", '<path d="' + piles + '" stroke="' + ink("ink") + '" stroke-width="3" fill="none"/>' +
        S([[j0[0] - 4, j0[1] - 7], [j1[0], j0[1] - 7], [j1[0], j0[1] + 7], [j0[0] + 2, j0[1] + 7]], "mud", { heavy: true, w: 2.2, sub: 40 }) +
        '<path d="' + jd + '" stroke="' + ink("ink") + '" stroke-width="1" fill="none"/>' +
        S([[868, j0[1] + 7], [898, j0[1] + 7], [900, j0[1] + 44], [866, j0[1] + 46]], "mud", { w: 1.8 }) + L([[868, j0[1] + 16], [898, j0[1] + 16]], { w: 1 }) + L([[868, j0[1] + 24], [898, j0[1] + 24]], { w: 1 }) +
        E(j1[0] - 8, j0[1] - 4, 2.6, 2.6, "ink", { w: 1 }) + cargo, f);
    }
    if (on(f = feature(isl, "weigh-shed"))) {
      hub += feat("weigh-shed", at(f.x, f.y, S("-19,24 -19,-12 19,-12 19,24", "clay", { heavy: true, w: 2.2 }) + S("-23,-11 0,-25 23,-11", "mud", { heavy: true, w: 2.2 })), f);
    }
    /* anything else in the data that has no drawing of its own: a plain line or a dot, so new data still shows */
    var known = { "jetty": 1, "weigh-shed": 1, "sea-wall": 1, "creek": 1, "duckboards": 1, "launder": 1, "laundry": 1, "stink-corner": 1, "flagpole": 1, "the-hard": 1, "leat": 1, "cistern": 1,
      "long-sluice-gate": 1, "feed-cut": 1, "scour-channel": 1, "causeway-gate": 1, "causeway-posts": 1, "gate-wall": 1, "later-banks": 1 };
    isl.features.forEach(function (ff) {
      if (known[ff.id] || !on(ff)) return;
      feats += feat(ff.id, ff.points ? strokeP(D(ff.points, { open: true, j: 1 }), 2, "ink") : at(ff.x, ff.y, E(0, 0, 4, 4, "ink", {})), ff);
    });

    /* ---- fog (stage 0): bare paper west of the creek, with what shows through ---- */
    if (stage === 0) {
      var ghosts = "";
      G.ghost = true;
      [["saltworks-2-5", "still-house"], ["saltworks-2-3", "weigh-house"], ["saltworks-2-4", "drying-floor"]].forEach(function (pair) {
        var it = S0.items[pair[0]], off = OFF[pair[0]];
        ghosts += at(it.x + off[0], it.y + off[1], LM[pair[1]](false));
      });
      ghosts += at(150, 470, S("-5,0 -4,-52 4,-52 5,0", "", {}) + L("-7,-52 7,-52", { keep: true, w: 2.4 }));
      G.ghost = false;
      fog = g("lw-map-fog", "", '<path d="' + D(fogPoly, { curve: true, j: 2 }) + '" fill="' + ink("paper") + '"/>' +
        fogCuts([24, 40, 420, 690], function (x, y2) { return x < 400 && !(x > 130 && x < 440 && y2 > 150 && y2 < 420); }, 4) +
        fogCuts([150, 420, 420, 690], function () { return true; }, 6) + g("lw-map-ghosts", "", ghosts) +
        txt(92, 380, "fog on the far bank", "lw-map-note lw-map-fognote"));
    }

    /* ---- paths ---- */
    isl.paths.forEach(function (p) {
      if (p.minStage > stage) return;
      var to = S0.items[p.to], walked = to && (to.state === "cleared" || to.state === "mastered"), shut = to && to.state === "locked";
      var d = D(p.points, { open: true, curve: true, j: 0 });
      var cls = "lw-map-path" + (p.side ? " is-side" : "") + (walked ? " is-walked" : "") + (shut ? " is-shut" : "");
      var col = p.side ? (core && to.optional ? "fog" : "sea") : shut ? "fog" : "ink";
      paths += '<path class="' + cls + '" data-from="' + p.from + '" data-to="' + p.to + '" d="' + d + '" fill="none" stroke="' + ink("paper") + '" stroke-width="7.5" stroke-linecap="round" stroke-opacity=".9"/>' +
        '<path class="' + cls + '" data-from="' + p.from + '" data-to="' + p.to + '" d="' + d + '" fill="none" stroke="' + ink(col) + '" stroke-width="' + (p.side ? 3 : 4) + '" stroke-linecap="' + (p.side ? "butt" : "round") +
        '" stroke-dasharray="' + (p.side ? "10 6" : "0.1 9.5") + '"/>';
    });

    /* ---- hub places ---- */
    var targets = [], ctx = { stage: stage, strayTotal: events.indexOf("strays") >= 0 ? Math.max(1, S0.strayTotal) : S0.strayTotal };
    var hubLetters = "ABCDEFGHIJ", hubList = [];
    isl.hub.places.forEach(function (pl, i) {
      var fn = HUB[pl.art], box = HUBBOX[pl.art] || [-10, -10, 10, 10];
      hub += g("lw-map-hubplace", 'data-id="' + pl.id + '" data-use="' + pl.use + '"', at(pl.x, pl.y, fn ? fn(ctx) : E(0, 0, 5, 5, "ink", {})));
      var extra = pl.use === "strays" && S0.strayTotal ? " " + S0.strayTotal + (S0.strayTotal === 1 ? " stray is back." : " strays are back.") : "";
      var lab = pl.name + ". " + pl.blurb + extra;
      hubList.push({ id: pl.id, name: pl.name, use: pl.use, letter: hubLetters.charAt(i), label: lab });
      targets.push({ id: pl.id, kind: "hub", x: pl.x, y: pl.y, pri: 1, group: "wide", extraCls: "lw-map-hit--wide", label: lab, state: "open",
        box: [pl.x + box[0], pl.y + box[1], pl.x + box[2], pl.y + box[3]], selected: opts.selected === pl.id,
        info: { kind: "hub", id: pl.id, name: pl.name, use: pl.use, state: "open", open: true } });
    });
    /* hub names: only the ones a player uses, kept short, in the hand */
    var hubNames = { "jetty-ferry": [-20, 36, "the ferry"], "jetty-hatch": [-4, 14, "the Hatch"], "jetty-board": [-4, -36, "notices"], "jetty-crew-pen": [-36, 14, "crew"],
      "jetty-kopi": [-2, 16, "kopi"], "jetty-almanac": [-2, -24, "Almanac"], "jetty-rail": [0, -24, "strays"], "jetty-tam": [-12, -22, "Tam"], "jetty-sea-chest": [2, 36, "chest"] };
    isl.hub.places.forEach(function (pl) {
      var hn = hubNames[pl.id]; if (!hn) return;
      labels += txt(pl.x + hn[0], pl.y + hn[1], hn[2], "lw-map-note lw-map-hubname", ' text-anchor="middle"');
    });

    /* ---- stops and Choruses ---- */
    var drawn = S0.order.filter(function (id) { return printed.indexOf(S0.items[id].district) >= 0; });
    var byY = drawn.slice().sort(function (a, b) { return (S0.items[a].y + OFF[a][1]) - (S0.items[b].y + OFF[b][1]); });
    byY.forEach(function (id) {
      var it = S0.items[id], off = OFF[id] || [-40, -4], key = it.landmark, fn = LM[key];
      var done = it.state === "cleared" || it.state === "mastered", locked = it.state === "locked" || it.optional;
      G.ghost = locked;
      var art = fn ? fn(done) : "";
      G.ghost = false;
      lms += '<g class="lw-map-landmark' + (it.kind === "chorus" ? " is-chorus" : "") + '" data-id="' + id + '" data-key="' + key + '" data-state="' + (locked ? "locked" : done ? "cleared" : "fogged") +
        '" transform="translate(' + (it.x + off[0]) + " " + (it.y + off[1]) + ")" + (it.optional ? " scale(.82)" : "") + '">' + art + "</g>";
    });
    drawn.forEach(function (id) {
      var it = S0.items[id], off = OFF[id], box = BOX[it.landmark] || [-40, -60, 40, 6], lb = LBL[id] || [0, 24, "middle"], nm = NUM[id] || [26, -20];
      it.lmSide = off[0];
      posts += '<g class="lw-map-post' + (it.side ? " is-side" : "") + (it.kind === "chorus" ? " is-chorus" : "") + '" data-id="' + id + '" data-state="' + it.state + '" transform="translate(' + it.x + " " + it.y + ')">' + postArt(it) + "</g>";
      if (it.state === "mastered") posts += stamp(it.x + off[0] + (STAMP[it.landmark] || [box[2] - 14, box[1] + 8])[0], it.y + off[1] + (STAMP[it.landmark] || [box[2] - 14, box[1] + 8])[1], id);
      var tag = it.kind === "chorus" ? "Chorus" : it.sub;
      var sub = it.optional ? "Extended, optional" : it.side ? "Extended" : null;
      labels += nameLabel(it.x + lb[0], it.y + lb[1], tag, it.place, lb[2], sub, "is-" + it.state + (it.optional ? " is-optional" : ""));
      nums += numTag(it.x + nm[0], it.y + nm[1], it.n, it.optional ? "locked" : it.state);
      var bx = [it.x + off[0] + box[0], it.y + off[1] + box[1], it.x + off[0] + box[2], it.y + off[1] + box[3]];
      bx = [Math.min(bx[0], it.x - 16), Math.min(bx[1], it.y - 46), Math.max(bx[2], it.x + 16), Math.max(bx[3], it.y + 8)];
      var label = stopLabel(it, isl);
      targets.push({ id: id, kind: it.kind, x: it.x, y: it.y, pri: 0, group: "all", label: label, state: it.state, box: bx, selected: opts.selected === id,
        info: { kind: it.kind, id: id, name: it.place, sub: it.sub, district: it.district, state: it.state, open: it.open, optional: !!it.optional, strays: it.strays || 0 } });
      if (opts.selected === id) posts += g("lw-map-here", "", at(it.x - 2, it.y - (it.kind === "chorus" ? 62 : 56), L("0,26 0,0", { w: 1.8 }) + S("0,0 16,4 0,9", "lamp", { w: 1.6 })));
    });

    /* ---- found things (cosmetics worker's two) ---- */
    var owned = (S0.progress && S0.progress.owned) || {};
    var it11 = S0.items["saltworks-1-1"], gf = it11 && (it11.state === "cleared" || it11.state === "mastered") && !owned["glass-float"];
    if (gf && printed.indexOf("saltworks-d1") >= 0) {
      var gx = it11.x + OFF["saltworks-1-1"][0] + 58, gy = it11.y + OFF["saltworks-1-1"][1] - 44;
      found += g("lw-map-found", 'data-id="found-glass-float"', at(gx, gy, E(0, 0, 7, 7, "sea", { w: 1.8 }) + L("-6,-3 6,3", { w: 0.9 }) + L("-6,3 6,-3", { w: 0.9 }) + L("0,-7 0,7", { w: 0.9 }) + L("0,-7 3,-12", { w: 1.2 })));
      targets.push({ id: "found-glass-float", kind: "found", x: gx, y: gy, pri: 2, group: "all", tight: true, label: "Something green in the corner of the last sun pan. Pick it up.", state: "open",
        box: [gx - 11, gy - 14, gx + 11, gy + 11], info: { kind: "found", id: "found-glass-float", item: "glass-float", name: "Glass float", state: "open", open: true } });
    }
    var db = feature(isl, "duckboards");
    if (on(db) && S0.computedStage >= 1 && !owned["odd-boots"] || (events.indexOf("found-odd-boots") >= 0)) {
      var bx0 = 472, by0 = 462;
      found += g("lw-map-found", 'data-id="found-odd-boots"', at(bx0, by0, S("-7,0 -7,-11 -3,-11 -3,-4 1,-3 1,0", "ink", { w: 1.2 }) + S("3,2 3,-9 7,-9 7,-2 11,-1 11,2", "sea", { w: 1.2 })));
      targets.push({ id: "found-odd-boots", kind: "found", x: bx0 + 2, y: by0 - 4, pri: 2, group: "all", tight: true, label: "Two boots on the duckboards that do not match. Pick them up.", state: "open",
        box: [bx0 - 11, by0 - 15, bx0 + 15, by0 + 6], info: { kind: "found", id: "found-odd-boots", item: "odd-boots", name: "Odd boots", state: "open", open: true } });
    }

    /* ---- sea glass (lore worker's five pieces; LW.data.lore.seaGlass[].find) ---- */
    var pr0 = S0.progress || opts.progress || {}, lore = LW.data.lore, GLASS = {
      "glass-pan-corner": function () { var a = S0.items["saltworks-1-1"]; return [a.x + OFF["saltworks-1-1"][0] + 74, a.y + OFF["saltworks-1-1"][1] - 28]; },
      "glass-vat-three": function () { var a = S0.items["saltworks-1-2"]; return [a.x + OFF["saltworks-1-2"][0] + 66, a.y + OFF["saltworks-1-2"][1] + 6]; },
      "glass-duckboards": function () { return [490, 492]; },
      "glass-third-bed": function () { var a = S0.items["saltworks-2-1"]; return [a.x + OFF["saltworks-2-1"][0] - 44, a.y + OFF["saltworks-2-1"][1] - 2]; },
      "glass-causeway-gate": function () { return [172, 122]; }
    };
    ((lore && lore.seaGlass) || []).forEach(function (pc) {
      var f = pc.find, ok, nearIt, nearF, xy;
      if (!f || pc.island !== islandId) return;
      if ((pr0.flags && pr0.flags["glass." + pc.id]) || (pr0.glass && pr0.glass[pc.id])) return;
      ok = f.type === "chorus-beaten" ? !!(pr0.districts && pr0.districts[f.district] && pr0.districts[f.district].chorus)
        : !!(pr0.stops && pr0.stops[f.sub] && pr0.stops[f.sub][f.type === "stop-mastered" ? "mastered" : "cleared"]);
      nearIt = S0.items[f.near]; nearF = feature(isl, f.near);
      if (!ok || (nearIt && printed.indexOf(nearIt.district) < 0) || (nearF && !on(nearF)) || (!nearIt && !nearF)) return;
      xy = GLASS[pc.id] ? GLASS[pc.id]() : nearIt ? [nearIt.x + 22, nearIt.y + 12] : [(nearF.x || nearF.points[0][0]) + 14, (nearF.y || nearF.points[0][1]) + 12];
      var col = String(pc.ink || "--sea").replace(/^--/, ""), fid = "found-" + pc.id;
      found += g("lw-map-found lw-map-glass", 'data-id="' + fid + '" data-colour="' + esc(pc.colour) + '"', at(xy[0], xy[1], S("-6,1 -2,-5 5,-3 6,3 -1,5", col, { w: 1.6 }) + L("-2,-1 2,0", { w: 0.9 })));
      targets.push({ id: fid, kind: "found", x: xy[0], y: xy[1], pri: 2, group: "all", tight: true, label: pc.name + " sea glass. " + f.spot + " Pick it up.", state: "open",
        box: [xy[0] - 11, xy[1] - 11, xy[0] + 11, xy[1] + 11], info: { kind: "found", id: fid, item: pc.own, glass: pc.id, name: pc.name + " sea glass", text: f.text, state: "open", open: true } });
    });

    /* ---- features that carry a sign (lore.js signs with `at` a feature id) ---- */
    var SIGNAT = { "duckboards": [512, 468], "gate-wall": [95, 650], "causeway-gate": [150, 100] };
    Object.keys(SIGNAT).forEach(function (fidn) {
      var f = feature(isl, fidn), xy = SIGNAT[fidn];
      if (!on(f)) return;
      targets.push({ id: fidn, kind: "feature", x: xy[0], y: xy[1], pri: 2, group: "all", tight: true, label: f.name + ". Something is written here.", state: "open",
        box: [xy[0] - 16, xy[1] - 14, xy[0] + 16, xy[1] + 14], info: { kind: "feature", id: fidn, name: f.name, note: f.note, state: "open", open: true } });
    });

    /* ---- event marks: opts.events entries that are objects { feature, mark, early, text, pick } ---- */
    var evSeen = {};
    events.forEach(function (ev) {
      if (!ev || typeof ev !== "object" || !ev.mark || evSeen[ev.mark + "@" + ev.feature]) return;
      evSeen[ev.mark + "@" + ev.feature] = 1;
      var f = feature(isl, ev.feature), pl = null, x, y, art = "", k, eid = "event-" + ev.mark;
      isl.hub.places.forEach(function (q) { if (q.id === ev.feature) pl = q; });
      if (ev.feature === "sheet") { x = 60; y = 64; }
      else if (pl) { x = pl.x; y = pl.y - 30; }
      else if (f) {
        if (!(ev.early || f.minStage <= stage)) return;
        if (f.points) { var mid = f.points[Math.floor((f.points.length - 1) / 2)], m2 = f.points[Math.ceil((f.points.length - 1) / 2)]; x = (mid[0] + m2[0]) / 2; y = (mid[1] + m2[1]) / 2 - 26; }
        else { x = f.x; y = f.y - 26; }
        if (ev.feature === "the-hard") { x = f.x + (f.minStage <= stage ? 0 : -60); y = f.y + 4; }
        if (ev.feature === "creek") { x = f.points[1][0] + 8; y = f.points[1][1] + 72; }
      } else return;
      if (ev.mark === "rain" && ev.feature === "sheet") {
        for (k = 0; k < 70; k++) { var rx = 30 + hash(k, 3, 1) * 940, ry = 30 + hash(k, 7, 2) * 620; art += '<path d="M' + r1(rx) + " " + r1(ry) + "l-5 15\" stroke=\"" + ink("ink") + '" stroke-width="1.6" fill="none"/>'; }
        found += g("lw-map-event lw-map-rain", 'data-id="' + eid + '" data-feature="sheet" pointer-events="none"', "<title>" + esc(ev.text || "Rain") + "</title>" + art);
        return;
      }
      if (ev.mark === "fog-bank") art = E(0, 0, 38, 20, "paper", { w: 1.6, stroke: "fog" }) + L("-30,-6 -6,-6", { stroke: "fog", w: 1.4 }) + L("2,4 30,4", { stroke: "fog", w: 1.4 }) + L("-18,10 8,10", { stroke: "fog", w: 1.4 });
      else if (ev.mark === "lighter-dry" && f.minStage <= stage) art = L("-34,12 34,12", { w: 3, stroke: "lamp" });
      else if (ev.mark === "lighter-dry") art = E(0, 6, 40, 12, "clay", { w: 1.4 }) + L("-28,2 28,2", { w: 2.2 }) + [-22, -11, 0, 11, 22].map(function (dx) { return L([[dx, 2], [dx + 2, -12 + Math.abs(dx) / 4]], { w: 2 }); }).join("");
      else if (LW.art && typeof LW.art.eventMark === "function") {
        try { art = String(LW.art.eventMark(ev.mark, { size: 40 }) || "").replace(/^\s*<svg/, '<svg x="-20" y="-34" width="40" height="40"'); } catch (e1) { art = ""; }
      }
      if (!art) art = L("0,0 0,-22", { w: 2 }) + S("0,-22 16,-22 16,-10 0,-10", "white", { w: 1.6 }) + S("9,-22 16,-22 16,-15", "lamp", { w: 1 });
      found += g("lw-map-event", 'data-id="' + eid + '" data-mark="' + esc(ev.mark) + '" data-feature="' + esc(ev.feature) + '"', "<title>" + esc(ev.text || "") + "</title>" + at(x, y, art));
      if (ev.pick) targets.push({ id: eid, kind: "event", x: x, y: y, pri: 2, group: "all", tight: true, label: ev.text || ev.mark, state: "open",
        box: [x - 42, y - 16, x + 42, y + 20], info: { kind: "event", id: eid, mark: ev.mark, feature: ev.feature, name: ev.name || ev.text || ev.mark, state: "open", open: true } });
    });

    /* ---- furniture ---- */
    furn += frame();
    furn += plate(752, 22, 230, 78, txt(867, 50, isl.name, "lw-map-title", ' text-anchor="middle"') +
      txt(867, 69, "sheet 1: the Pans and the Works", "lw-map-note", ' text-anchor="middle"') +
      g("lw-map-stagecard", "", txt(867, 88, "tide " + stage + ": " + stageInfo.name.toLowerCase(), "lw-map-tideword", ' text-anchor="middle"')));
    furn += compass(640, 648, 24);
    furn += scaleBar(772, 664, 83.5, ["0", "1", "2"], "minutes on the mud at low water");
    /* district names, and soundings where there is water */
    labels += txt(700, 566, "THE PANS", "lw-map-district") + txt(700, 581, "1 States of matter", "lw-map-note");
    if (stage >= 1) labels += txt(452, 128, "THE WORKS", "lw-map-district", ' text-anchor="end"') + txt(452, 143, "2 Atoms, elements and compounds", "lw-map-note", ' text-anchor="end"');
    if (stage === 0) furn += txt(560, 60, "3", "lw-map-sounding") + txt(720, 660, "4", "lw-map-sounding") + txt(960, 330, "6", "lw-map-sounding") + txt(486, 300, "2", "lw-map-sounding") + txt(960, 600, "7", "lw-map-sounding");
    if (stage === 1) furn += txt(300, 60, "2", "lw-map-sounding") + txt(80, 220, "1", "lw-map-sounding") + txt(520, 672, "2", "lw-map-sounding") + txt(972, 330, "4", "lw-map-sounding") + txt(960, 600, "5", "lw-map-sounding") + txt(548, 110, "the Hard", "lw-map-note");
    if (stage === 2) {
      furn += txt(972, 330, "3", "lw-map-sounding is-onsea") + txt(962, 640, "3", "lw-map-sounding is-onsea") + txt(548, 110, "the Hard", "lw-map-note");
      furn += txt(102, 296, "west flat drawn squeezed", "lw-map-note", ' transform="rotate(-90 102 296)"') + txt(950, 580, "the Gut", "lw-map-note is-onsea", ' text-anchor="middle"');
    }

    /* ---- hit targets, in path order, then the jetty ---- */
    var jb = [isl.hub.x - 116, isl.hub.y - 52, Math.min(W - 6, isl.hub.x + 114), isl.hub.y + 52];
    targets.push({ id: isl.hub.id, kind: "hub", x: isl.hub.x + 20, y: isl.hub.y + 6, pri: 0, group: "all", extraCls: "lw-map-hit--compact", label: isl.hub.name + ". " + isl.hub.blurb, state: "open", box: jb,
      info: { kind: "hub", id: isl.hub.id, name: isl.hub.name, use: "hub", state: "open", open: true } });
    nums += numTag(isl.hub.x - 30, isl.hub.y + 62, "J", "cleared");
    sizeHits(targets.filter(function (t) { return t.group === "all"; }));
    sizeHits(targets.filter(function (t) { return t.group === "wide"; }));
    var ordered = [];
    drawn.forEach(function (id) { targets.forEach(function (t) { if (t.id === id) ordered.push(t); }); });
    targets.forEach(function (t) { if (t.kind === "found") ordered.push(t); });
    targets.forEach(function (t) { if (t.kind === "event" || t.kind === "feature") ordered.push(t); });
    targets.forEach(function (t) { if (t.kind === "hub") ordered.push(t); });
    var picks = {};
    var proxies = "";
    ordered.forEach(function (t) { t.info.view = "island"; t.info.label = t.label; picks[t.id] = t.info; var h = hitEl(t); proxies += h.proxy; hits += h.main; });
    hits = g("lw-map-hitproxies", 'aria-hidden="true"', proxies) + hits;

    /* ---- the legend for the phone layout ---- */
    var legend = [];
    drawn.forEach(function (id) {
      var it = S0.items[id];
      legend.push({ id: id, n: it.n, name: it.place, note: (it.kind === "chorus" ? "Chorus" : it.sub + " " + it.title), state: it.optional ? "Extended, optional" : STATE_WORDS[it.state] + (it.strays ? ", " + it.strays + " back" : ""), stateKey: it.optional ? "locked" : it.state, label: picks[id].label });
    });
    if (found) targets.forEach(function (t) { if (t.kind === "found") legend.push({ id: t.id, n: "+", name: t.info.name, note: "lying off the path", state: "pick up", stateKey: "open", label: t.label }); });
    targets.forEach(function (t) {
      if (t.kind === "event") legend.push({ id: t.id, n: "!", name: t.info.name, note: "today only", state: "look", stateKey: "open", label: t.label });
      if (t.kind === "feature") legend.push({ id: t.id, n: "S", name: t.info.name, note: "a sign", state: "read", stateKey: "cleared", label: t.label });
    });
    var useWords = { travel: "opens the chart", almanac: "your pages", wardrobe: "what you wear", crew: "who comes along", shop: "the shop", board: "jobs and what is on", strays: "stray round", guide: "what to do next", flavour: "kopi" };
    hubList.forEach(function (h) { legend.push({ id: h.id, n: "J", name: h.name, note: "jetty: " + (useWords[h.use] || h.use), state: "", stateKey: "cleared", label: h.label }); });

    var svgInner = layer("base", base) + layer("land", landL) + layer("water", water) + layer("ground", ground) + layer("features", feats) + layer("fog", fog) +
      layer("paths", paths) + layer("hub", hub) + layer("landmarks", lms) + layer("posts", posts) + layer("furniture", furn) +
      layer("labels", g("lw-map-names", "", labels) + g("lw-map-nums", "", nums)) + layer("found", found) + layer("hits", hits);
    return { view: "island", svgInner: svgInner, picks: picks, legend: legend, status: S0, stage: stage, tier: S0.tier,
      title: isl.name + ", sheet 1. Tide stage " + stage + ", " + stageInfo.name.toLowerCase() + ". " + (stageInfo.card.toLowerCase().indexOf(stageInfo.name.toLowerCase()) === 0 ? stageInfo.card.slice(stageInfo.name.length + 2) : stageInfo.card),
      legendTitle: isl.name + ": " + stageInfo.name.toLowerCase() };
  }

  /* ================================================================== THE CHART =========== */

  var SUBJECT = { chemistry: "Chemistry", physics: "Physics", biology: "Biology", cs: "Computer Science", economics: "Economics", business: "Business",
    dt: "Design and Technology", maths: "Mathematics", literature: "Literature", english: "English Language" };

  /* Each island's small emblem. Local coordinates, ground about y = 4. */
  var EMB = {
    "saltworks": function () {
      return S("6,3 7,-25 13,-25 14,3", "mud", { w: 1.8 }) + S("-16,3 -16,-9 8,-9 8,3", "clay", { w: 1.8 }) + L("-11,-9 -11,-26", { w: 1.6, keep: true }) + (G.ghost ? "" : S("-11,-26 1,-23 -11,-19", "lamp", { w: 1.3 })) +
        smoke(L("10,-28 13,-34 9,-40", { curve: true, w: 1.3 })) + L("-12,-3 4,-3", { w: 1 });
    },
    "lighthouse": function () {
      return S("-6,5 -3,-22 3,-22 6,5", "white", { w: 1.8 }) + S("-4,-22 -4,-29 4,-29 4,-22", "lamp", { w: 1.5 }) + S("-6,-29 0,-35 6,-29", "ink", { w: 1.4 }) + S("7,5 7,-4 19,-4 19,5", "clay", { w: 1.6 }) + L("-5,-6 5,-6", { w: 1.6 }) + L("-4,-14 4,-14", { w: 1.6 }) + E(13, 0, 2.4, 2.4, "white", { w: 1, det: true });
    },
    "mangrove-garden": function () {
      return L("-15,-5 -15,5", { w: 1.5, keep: true }) + L("-4,-5 -4,5", { w: 1.5, keep: true }) + S("-17,-5 -17,-15 -2,-15 -2,-5", "clay", { w: 1.6 }) + S("-19,-15 -9.5,-23 0,-15", "mud", { w: 1.6 }) +
        L("11,-9 5,5", { w: 1.4, keep: true }) + L("11,-9 11,5", { w: 1.4, keep: true }) + L("11,-9 17,5", { w: 1.4, keep: true }) + E(11, -16, 9, 7.5, "sea", { w: 1.6 });
    },
    "tide-engine": function () {
      return S("-18,5 -18,-9 16,-9 16,5", "mud", { w: 1.8 }) + S("-18,-9 -12,-17 -8,-9 -2,-17 2,-9 8,-17 12,-9 16,-13 16,-9", "ink", { w: 1.4 }) + E(-2, -2, 5, 5, "lamp", { w: 1.4, det: true }) + E(-2, -2, 1.6, 1.6, "ink", { w: 0.6, det: true }) + L("9,-5 9,5", { w: 1 }) + S("16,-9 16,-24 20,-24 20,-9", "mud", { w: 1.4 });
    },
    "floating-market": function () {
      return S("-19,-1 -3,-1 -6,5 -16,5", "mud", { w: 1.6 }) + S("-17,-4 -5,-4 -6,-11 -16,-11", "white", { w: 1.4 }) + L("-11,-11 -11,-1", { w: 1 }) +
        S("1,3 19,3 16,9 4,9", "mud", { w: 1.6 }) + S("3,0 17,0 16,-7 4,-7", "lamp", { w: 1.4 }) + L("10,-7 10,3", { w: 1 }) + L("-2,-14 2,-10", { w: 1 });
    },
    "chandlers-row": function () {
      var s = "", i, x, f = ["clay", "white", "mud", "clay"];
      for (i = 0; i < 4; i++) { x = -20 + i * 10; s += S([[x, 5], [x, -7], [x + 5, -13 - (i % 2) * 3], [x + 10, -7], [x + 10, 5]], f[i], { w: 1.5 }) + S([[x + 3.5, 5], [x + 3.5, -1], [x + 6.5, -1], [x + 6.5, 5]], "ink", { w: 0.6, det: true }); }
      return s + L("-22,5 22,5", { w: 1.6, keep: true });
    },
    "boatyard": function () {
      return L("-20,7 20,-1", { w: 2, keep: true }) + S("-15,0 -12,-8 12,-13 16,-8 11,-4", "mud", { w: 1.7, curve: true }) + L("-8,-7 -6,-1", { w: 1 }) + L("-2,-9 0,-3", { w: 1 }) + L("4,-10 6,-4", { w: 1 }) + L("-9,2 -12,7", { w: 1.3, keep: true }) + L("6,-2 8,4", { w: 1.3, keep: true }) +
        S("-22,-10 -22,-18 -14,-18 -14,-10", "clay", { w: 1.3 });
    },
    "chart-room": function () {
      return S("-10,5 -10,-15 10,-15 10,5", "white", { w: 1.8 }) + E(0, -15, 10, 3.4, "clay", { w: 1.5 }) + L("-10,-5 10,-5", { w: 1 }) + L("0,-18 0,-27", { w: 1.4, keep: true }) + E(0, -22, 4, 4, "none", { w: 1.3, det: true }) + S("-2,5 -2,-2 2,-2 2,5", "ink", { w: 0.6, det: true });
    },
    "barge-playhouse": function () {
      return S("-21,-3 19,2 15,9 -17,5", "ink", { w: 1.8 }) + S("-9,-2 -9,-15 7,-13 7,0", "white", { w: 1.5 }) + S("-9,-15 -5,-13 -6,-2 -9,-2", "lamp", { w: 1, det: true }) + S("7,-13 3,-12 4,0 7,0", "lamp", { w: 1, det: true }) + L("13,1 14,-14", { w: 1.3, keep: true }) + (G.ghost ? "" : S("14,-14 21,-11 14,-9", "sea", { w: 1 }));
    },
    "signal-office": function () {
      return L("-2,5 -2,-30", { w: 2.4, keep: true }) + L("-2,-26 10,-33", { w: 2.6, keep: true }) + L("-2,-19 -14,-13", { w: 2.6, keep: true }) + S("3,5 3,-6 17,-6 17,5", "clay", { w: 1.6 }) + S("1,-6 10,-12 19,-6", "mud", { w: 1.5 }) + S("8,5 8,-1 12,-1 12,5", "ink", { w: 0.6, det: true });
    },
    "horn": function () {
      return S("-17,7 -12,-3 -2,-7 10,-4 17,7", "ink", { w: 1.8, curve: true }) + S("-7,-6 -6,-23 0,-23 1,-6", "mud", { w: 1.6 }) + S("3,-12 15,-19 15,-7", "lamp", { w: 1.5 }) + S("-4,-3 0,-3 0,1 -4,1", "lamp", { w: 0.8 });
    }
  };
  /* Label places on the chart: [dx, dy, anchor, name lines]. */
  var CL = {
    "saltworks": [26, 37, "start"], "lighthouse": [-34, -16, "end", ["The Lighthouse", "and Clockyard"]], "mangrove-garden": [0, 36, "middle"], "tide-engine": [36, -8, "start"],
    "floating-market": [38, 8, "start"], "chandlers-row": [0, 36, "middle"], "boatyard": [0, -48, "middle"], "chart-room": [34, -6, "start"],
    "barge-playhouse": [14, 40, "middle", ["The Barge", "Playhouse"]], "signal-office": [-36, -2, "end"]
  };
  var CNUM = { "saltworks": [-44, -4], "lighthouse": [-46, 0], "mangrove-garden": [-46, 0], "tide-engine": [46, -6], "floating-market": [48, 6], "chandlers-row": [-46, 0], "boatyard": [-46, 0], "chart-room": [46, -8], "barge-playhouse": [-46, 10], "signal-office": [-46, 0] };

  function blob(seed, rx, ry) {
    var p = [], i, a, k;
    for (i = 0; i < 9; i++) { a = i / 9 * Math.PI * 2; k = 0.82 + hash(seed, i, 3) * 0.36; p.push([r1(Math.cos(a) * rx * k), r1(Math.sin(a) * ry * k)]); }
    return p;
  }
  function scallop(cx, cy, r, n, seed) {
    var p = [], i, a, k;
    for (i = 0; i < n; i++) { a = i / n * Math.PI * 2; k = i % 2 ? 1 : 0.8 + hash(seed, i, 1) * 0.1; p.push([r1(cx + Math.cos(a) * r * k * 1.25), r1(cy + Math.sin(a) * r * k)]); }
    return p;
  }

  function chartParts(opts) {
    opts = opts || {};
    var world = LW.data.world, ch = world.chart, pr = opts.progress || fromState();
    function lmk(id) { var r = null; ch.landmarks.forEach(function (l) { if (l.id === id) r = l; }); return r; }
    function ring(id) { var r = null; ch.rings.forEach(function (l) { if (l.id === id) r = l; }); return r; }
    var seaEdge = lmk("sea-edge").points, shore = lmk("town-shore").points, harbour = ring("harbour"), inner = ring("inner");
    var seaPoly = seaEdge.concat([[W, H], [W, 0]]);
    var base = "", water = "", fog = "", routes = "", isles = "", furn = "", labels = "", nums = "", hits = "", targets = [], legend = [];

    /* fog bank over the town and the inner ring: its edge is the inner ring's outer radius */
    var bank = [[-30, -30], [150, -30], [128, 20], [150, 52]], a, i, n = 0, cx = inner.centre[0], cy = inner.centre[1], R = inner.rMax + 6;
    for (a = -72; a <= 72; a += 7.2, n++) bank.push([r1(cx + Math.cos(a * Math.PI / 180) * (R - (n % 2 ? 22 : 0))), r1(cy + Math.sin(a * Math.PI / 180) * (R - (n % 2 ? 22 : 0)))]);
    bank.push([140, 742], [-30, 742]);
    var fogHoles = [];

    base = '<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="' + ink("paper") + '"/>' +
      g("lw-map-flat", "", '<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="' + ink("clay") + '" fill-opacity=".22"/>' +
        stipple([20, 20, 980, 690], function (x, y) { return !inPoly(x, y, seaPoly) && !inPoly(x, y, bank); }, 3, 25));
    water += g("lw-map-sea", "", land(seaPoly, { fill: "sea", op: 1, sub: 90, w: 2.2 }) + waves([800, 24, 990, 690], function (x, y) { return inPoly(x, y, seaPoly) && inPoly(x - 14, y, seaPoly) && !(x > 820 && y < 96) && !(x > 800 && y > 584); }, 1));
    /* the water that stays: the Pool, the South Deep, the Gut */
    var pool = lmk("the-pool"), sd = lmk("south-deep"), gutc = lmk("the-gut");
    water += g("lw-map-channel", 'data-id="south-deep"', strokeP(D(sd.points, { open: true, curve: true, j: 1.5, sub: 40 }), 11, "sea")) +
      g("lw-map-channel", 'data-id="the-gut"', strokeP(D(gutc.points, { open: true, curve: true, j: 1.5, sub: 40 }), 7, "sea")) +
      g("lw-map-channel", 'data-id="the-pool"', at(pool.x, pool.y, S(blob(7, 40, 27), "sea", { curve: true, w: 1.6, j: 1 })));
    /* tide lines inside the low-water mark */
    water += strokeP(D(seaEdge.map(function (p) { return [p[0] - 16, p[1]]; }), { open: true, curve: true, j: 2, sub: 60 }), 1.1, "sea", ' stroke-dasharray="12 6"') +
      strokeP(D(seaEdge.map(function (p) { return [p[0] - 30, p[1] + 6]; }), { open: true, curve: true, j: 3, sub: 60 }), 1, "sea", ' stroke-dasharray="5 9"');

    /* ---- the fog: the town, the inner ring ---- */
    var humps = "";
    G.ghost = true;
    inner.places.forEach(function (pl, k) { humps += g("lw-map-hump", 'data-id="' + pl.id + '"', at(pl.x, pl.y, S(blob(20 + k, k === 3 ? 34 : 26, k === 3 ? 20 : 15), "", { curve: true, w: 2.4 }))); });
    G.ghost = false;
    var docks = "";
    harbour.places.forEach(function (pl, k) { if (k > 0) docks += txt(pl.x - 26, pl.y, pl.name, "lw-map-fogname"); });
    fog += g("lw-map-fog", 'data-id="town"', '<path d="' + D(bank, { curve: true, j: 1.5 }) + '" fill="' + ink("paper") + '"/>' +
      fogCuts([24, 24, 400, 690], function (x, y) { return inPoly(x, y, bank) && inPoly(x + 40, y, bank) && !(y > 350 && y < 410) && !(x < 150 && y > 320 && y < 480); }, 4) +
      strokeP(D(shore, { open: true, curve: true, j: 2, sub: 50 }), 2, "fog") + humps + docks +
      S([[cx - 22, cy - 10], [cx + 22, cy - 14], [cx + 24, cy - 2], [cx - 20, cy + 2]], "", { w: 0 }) +
      strokeP(D([[cx - 14, cy - 12], [cx + 46, cy - 16], [cx + 48, cy - 6], [cx - 12, cy - 2]], { j: 0.8 }), 2, "fog") +
      txt(cx + 34, cy + 24, harbour.name, "lw-map-fogname is-big") +
      txt(132, 600, "Harbour and Inner Islands:", "lw-map-note") + txt(132, 615, "no pages written yet", "lw-map-note"));

    /* ---- routes ---- */
    ch.routes.forEach(function (r) {
      var d = D(r.points, { open: true, curve: true, j: 0 }), inner2;
      if (r.kind === "causeway") {
        var cw = lmk("causeway"), s = "", k;
        for (k = 0; k <= cw.posts; k++) s += '<rect x="' + r1(r.points[0][0] + cw.postStep[0] * k - 1.8) + '" y="' + r1(r.points[0][1] + cw.postStep[1] * k - 1.8) + '" width="3.6" height="3.6" fill="' + ink("ink") + '"/>';
        inner2 = s;
      } else if (r.kind === "ferry") inner2 = strokeP(d, 1.5, "ink", ' stroke-dasharray="7 5"');
      else inner2 = strokeP(d, 2.2, "mud", ' stroke-dasharray="0.1 5"');
      routes += g("lw-map-route lw-map-route--" + r.kind + (r.open ? "" : " is-shut"), 'data-id="' + r.id + '" data-kind="' + r.kind + '"', inner2);
    });
    /* the scour channel, once the Saltworks is at low water */
    var saltStatus = status("saltworks", pr, {});
    if (saltStatus.computedStage >= 2) {
      var ls = lmk("long-sluice").points.slice(2);
      routes += g("lw-map-scour", "", strokeP(D(ls, { open: true, curve: true, j: 0.5 }), 3.6, "ink", ' stroke-linecap="butt"'));
    }
    var hut = lmk("gauge-hut");
    routes += g("lw-map-gaugehut", "", at(hut.x, hut.y - 3, S("-6,3 -6,-5 6,-5 6,3", "ink", { w: 1.4 }) + S("-8,-5 0,-11 8,-5", "ink", { w: 1.4 }) + S("-1.5,3 -1.5,-2 1.5,-2 1.5,3", "paper", { w: 0 })));
    labels += txt(hut.x - 8, hut.y + 30, "gauge hut", "lw-map-note") + txt(172, 353, "old causeway, shut", "lw-map-note", ' transform="rotate(-8 172 353)"');

    /* ---- the ten islands ---- */
    ch.islands.forEach(function (isl, k) {
      var built = !!isl.built, big = isl.id === "saltworks", b = blob(40 + k, big ? 34 : 28, big ? 21 : 18), cl = CL[isl.id] || [0, 36, "middle"], lines = cl[3] || [isl.name];
      var s = "";
      if (!built) {
        s += '<path d="' + D(scallop(0, 0, 40, 12, k), { curve: true, j: 1 }) + '" fill="' + ink("paper") + '"/>';
        s += strokeP("M-44 -12h14M26 -20h16M-40 14h10M30 12h15M-8 24h18", 1.6, "fog");
      }
      G.ghost = !built;
      s += S(b, "clay", { curve: true, w: 2.4, heavy: true, j: 1 }) + at(0, -2, EMB[isl.id] ? EMB[isl.id]() : "");
      G.ghost = false;
      /* a tick for each district: filled when its Chorus is beaten, lamp when the district is mastered */
      var ticks = "", st = null, tide = 0;
      if (built && world.islands[isl.id]) {
        st = status(isl.id, pr, {}); tide = st.computedStage;
        isl.districts.forEach(function (d, j) {
          var tx = -((isl.districts.length - 1) * 7) / 2 + j * 7, done = false, lit = false;
          world.islands[isl.id].districts.forEach(function (dd) { if (dd.id === d.id) { var c = st.items[dd.chorus.id]; done = c.state === "cleared" || c.state === "mastered"; lit = c.state === "mastered"; } });
          ticks += '<rect class="lw-map-tick' + (done ? " is-beaten" : "") + (lit ? " is-lit" : "") + (d.built ? "" : " is-unbuilt") + '" data-id="' + d.id + '" x="' + r1(tx - 2.4) + '" y="-3" width="4.8" height="7" fill="' +
            ink(lit ? "lamp" : done ? "ink" : "paper") + '" stroke="' + ink(d.built ? "ink" : "fog") + '" stroke-width="1.2"/>';
        });
      }
      isles += '<g class="lw-map-island ' + (built ? "is-built" : "is-fogged") + '" data-id="' + isl.id + '" transform="translate(' + isl.x + " " + isl.y + ')">' + s + "</g>";
      var ly = isl.y + cl[1], lx = isl.x + cl[0], anchor = ' text-anchor="' + cl[2] + '"', t = "";
      lines.forEach(function (ln, j) { t += txt(lx, ly + j * 15, ln, "lw-map-name" + (built ? "" : " is-fogged"), anchor); });
      ly += (lines.length - 1) * 15;
      t += txt(lx, ly + 12, SUBJECT[isl.subject] + " " + isl.code, "lw-map-subject", anchor);
      if (!built) t += txt(lx, ly + 24, "not yet charted", "lw-map-note", anchor);
      else t += '<g class="lw-map-ticks" transform="translate(' + (cl[2] === "middle" ? lx : cl[2] === "start" ? lx + 42 : lx - 42) + " " + (ly + 22) + ')">' + ticks + "</g>";
      labels += g("lw-map-label", 'data-id="' + isl.id + '"', t);
      var cn = CNUM[isl.id] || [-46, 0];
      nums += numTag(isl.x + cn[0], isl.y + cn[1], k + 1, built ? "cleared" : "locked");
      var stateWord = built ? (tide ? "tide stage " + tide : "open") : "not yet charted";
      var label = isl.name + ", " + SUBJECT[isl.subject] + " " + isl.code + ". " + (built ? "Charted. " + (tide ? tide + (tide === 1 ? " Chorus" : " Choruses") + " beaten of " + isl.choruses + "." : "No Chorus beaten yet.") : "Not yet charted. " + isl.stops + " stops when it is.");
      targets.push({ id: isl.id, kind: "island", x: isl.x, y: isl.y, pri: 0, group: "all", label: label, state: built ? "open" : "fogged", box: [isl.x - 40, isl.y - 40, isl.x + 40, isl.y + 26], selected: opts.selected === isl.id,
        info: { kind: "island", id: isl.id, name: isl.name, built: built, subject: isl.subject, code: isl.code, state: built ? "open" : "fogged", open: built } });
      legend.push({ id: isl.id, n: k + 1, name: isl.name, note: SUBJECT[isl.subject] + " " + isl.code, state: stateWord, stateKey: built ? "cleared" : "locked", label: label });
      if (opts.here === isl.id) isles += g("lw-map-here", "", at(isl.x + 30, isl.y + 16, S("-10,0 10,0 7,5 -7,5", "ink", { w: 1.4 }) + L("0,0 0,-12", { w: 1.4 }) + S("0,-12 8,-9 0,-6", "lamp", { w: 1 })));
    });

    /* ---- the Horn ---- */
    var horn = lmk("horn");
    isles += g("lw-map-horn", 'data-id="horn"', strokeP("M" + (horn.x - 60) + " " + (horn.y - 30) + "h26M" + (horn.x - 78) + " " + (horn.y - 20) + "h34M" + (horn.x - 64) + " " + (horn.y - 9) + "h22", 2, "paper") + at(horn.x, horn.y, EMB.horn()));
    labels += txt(horn.x + 2, horn.y + 24, "The Horn", "lw-map-name is-onsea", ' text-anchor="middle"');
    targets.push({ id: "horn", kind: "landmark", x: horn.x, y: horn.y, pri: 1, group: "all", label: horn.name + ". " + horn.note, state: "", box: [horn.x - 22, horn.y - 30, horn.x + 22, horn.y + 12], info: { kind: "landmark", id: "horn", name: horn.name, note: horn.note, state: "", open: false } });
    targets.push({ id: "gauge-hut", kind: "landmark", x: hut.x, y: hut.y, pri: 1, group: "all", label: hut.name + ". " + hut.note, state: "", box: [hut.x - 12, hut.y - 18, hut.x + 12, hut.y + 6], info: { kind: "landmark", id: "gauge-hut", name: hut.name, note: hut.note, state: "", open: false } });
    var innerNames = ["north-west", "north", "south-west", "south"];
    inner.places.forEach(function (pl, k) {
      targets.push({ id: pl.id, kind: "ring", x: pl.x, y: pl.y, pri: 1, group: "all", label: "Inner island, " + innerNames[k] + ". " + inner.note, state: "fogged", box: [pl.x - 36, pl.y - 22, pl.x + 36, pl.y + 22],
        info: { kind: "ring", id: "inner", place: pl.id, name: inner.name, built: false, note: inner.note, state: "fogged", open: false } });
    });
    targets.push({ id: "harbour", kind: "ring", x: cx, y: cy, pri: 1, group: "all", label: harbour.name + ". " + harbour.note, state: "fogged", box: [20, cy - 78, cx + 60, cy + 84],
      info: { kind: "ring", id: "harbour", name: harbour.name, built: false, note: harbour.note, state: "fogged", open: false } });
    legend.push({ id: "harbour", n: "H", name: harbour.name, note: "Years 2 to 6", state: "fogged in", stateKey: "locked", label: harbour.name + ". " + harbour.note });
    legend.push({ id: "inner-1", n: "I", name: inner.name, note: "Years 7 to 9", state: "fogged in", stateKey: "locked", label: inner.name + ". " + inner.note });
    legend.push({ id: "horn", n: "F", name: horn.name, note: "fog-signal station", state: "boat only", stateKey: "cleared", label: horn.name + ". " + horn.note });
    legend.push({ id: "gauge-hut", n: "G", name: "The tide gauge hut", note: "causeway post 10", state: "", stateKey: "cleared", label: hut.name + ". " + hut.note });
    nums += numTag(cx + 6, cy + 50, "H", "locked", true) + numTag(inner.places[0].x + 44, inner.places[0].y, "I", "locked", true);

    /* ---- furniture ---- */
    var cmp = lmk("compass");
    furn += frame() + compass(cmp.x + 6, cmp.y, 34);
    furn += scaleBar(128, 652, ch.scale.unitsPerKm / 2, ["0", "10", "20", "30"], "minutes on foot at low water");
    furn += plate(836, 22, 146, 60, txt(909, 48, "LOW WATER", "lw-map-title", ' text-anchor="middle"') + txt(909, 67, "the whole chain", "lw-map-note", ' text-anchor="middle"'));
    furn += plate(812, 598, 170, 84,
      strokeP("M824 618h30", 1.5, "ink", ' stroke-dasharray="7 5"') + txt(862, 622, "ferry", "lw-map-note") +
      strokeP("M824 635h30", 2.2, "mud", ' stroke-dasharray="0.1 5"') + txt(862, 639, "track, at low water", "lw-map-note") +
      '<path d="M824 650h3.6v3.6h-3.6zM834 650h3.6v3.6h-3.6zM844 650h3.6v3.6h-3.6z" fill="' + ink("ink") + '"/>' + txt(862, 656, "causeway, shut", "lw-map-note") +
      txt(824, 673, "bare paper: fogged in", "lw-map-note"));
    [[930, 120, "9"], [962, 180, "14"], [958, 400, "11"], [968, 520, "16"], [900, 560, "5"], [880, 130, "4"]].forEach(function (p) { furn += txt(p[0], p[1], p[2], "lw-map-sounding is-onsea"); });
    [[700, 300, "1"], [540, 520, "2"], [660, 620, "1"], [520, 80, "1"], [770, 380, "0"]].forEach(function (p) { furn += txt(p[0], p[1], p[2], "lw-map-sounding is-drying"); });
    labels += txt(pool.x - 28, pool.y - 30, "the Pool", "lw-map-note") + txt(532, 486, "South Deep", "lw-map-note", ' transform="rotate(-10 532 486)"');

    sizeHits(targets);
    var picks = {};
    var proxies = "";
    targets.forEach(function (t) { t.info.view = "chart"; t.info.label = t.label; picks[t.id] = t.info; var h = hitEl(t); proxies += h.proxy; hits += h.main; });
    hits = g("lw-map-hitproxies", 'aria-hidden="true"', proxies) + hits;

    var svgInner = layer("base", base) + layer("water", water) + layer("fog", fog) + layer("paths", routes) + layer("landmarks", isles) + layer("furniture", furn) +
      layer("labels", g("lw-map-names", "", labels) + g("lw-map-nums", "", nums)) + layer("hits", hits);
    return { view: "chart", svgInner: svgInner, picks: picks, legend: legend, status: saltStatus, stage: saltStatus.computedStage, tier: saltStatus.tier,
      title: "Chart of the island chain at low water. Ten Outer Islands, one charted. The Harbour and the Inner Islands are fogged in.", legendTitle: "The chain" };
  }

  /* ================================================================== putting it on a page  */

  function svgOf(parts, forString) {
    return '<svg class="lw-map-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + " " + H + '" role="group" aria-label="' + esc(parts.title) + '" preserveAspectRatio="xMidYMid meet"' +
      (forString ? ' width="' + W + '" height="' + H + '"' : "") + ">" + parts.svgInner + "</svg>";
  }
  function legendOf(parts) {
    var s = '<ol class="lw-map-legend" aria-label="' + esc(parts.legendTitle) + '">';
    parts.legend.forEach(function (l) {
      s += '<li><button type="button" class="lw-map-legend-btn" data-pick="1" data-id="' + l.id + '" data-state="' + l.stateKey + '" aria-label="' + esc(l.label) + '">' +
        '<span class="lw-map-legend-n">' + esc(l.n) + '</span><span class="lw-map-legend-name">' + esc(l.name) + '<small>' + esc(l.note) + '</small></span>' +
        (l.state ? '<span class="lw-map-legend-state">' + esc(l.state) + "</span>" : "") + "</button></li>";
    });
    return s + "</ol>";
  }

  function mount(el, opts, make) {
    if (!el) return null;
    if (el._lwMap) el._lwMap.destroy();
    opts = opts || {};
    if (!(LW.data && LW.data.world)) { el.textContent = "The chart is missing (data/world.js did not load)."; return null; }
    var handle = { el: el, svg: null, view: null, stage: 0, status: null }, parts, ro = null, compact = false;

    function setCompact() {
      var c = opts.compact != null ? !!opts.compact : (el.clientWidth > 0 && el.clientWidth < COMPACT_BELOW);
      compact = c;
      el.classList.toggle("lw-map--compact", c);
      /* in the phone layout the legend buttons carry the keyboard; the sheet stays tappable */
      var list = el.querySelectorAll(".lw-map-hit"), i;
      for (i = 0; i < list.length; i++) list[i].setAttribute("tabindex", c ? "-1" : "0");
    }
    function draw() {
      parts = make(opts);
      var keep = el.className.split(/\s+/).filter(function (c) { return c && c.indexOf("lw-map") !== 0; });
      el.className = keep.concat(["lw-map", "lw-map--" + parts.view, "lw-map--stage-" + parts.stage, "lw-map--" + (parts.tier === "core" ? "core" : "extended")]).join(" ");
      if (opts.motion === false) el.classList.add("lw-map--still");
      el.innerHTML = svgOf(parts) + legendOf(parts);
      handle.svg = el.querySelector("svg"); handle.view = parts.view; handle.stage = parts.stage; handle.status = parts.status;
      setCompact();
    }
    function pick(target) {
      var node = target;
      while (node && node !== el && !(node.getAttribute && node.getAttribute("data-pick"))) node = node.parentNode;
      if (!node || node === el) return false;
      var info = parts.picks[node.getAttribute("data-id")];
      if (!info) return false;
      if (typeof opts.onPick === "function") opts.onPick(mix(info, {}), node);
      return true;
    }
    function onClick(e) { pick(e.target); }
    function onKey(e) {
      var k = e.key;
      if (k !== "Enter" && k !== " " && k !== "Spacebar") return;
      var t = e.target;
      if (t && t.tagName && t.tagName.toLowerCase() === "button") return;      /* a real button clicks itself */
      if (pick(t)) e.preventDefault();
    }
    el.addEventListener("click", onClick);
    el.addEventListener("keydown", onKey);
    draw();
    if (typeof ResizeObserver !== "undefined") { ro = new ResizeObserver(setCompact); ro.observe(el); }
    else if (typeof window.addEventListener === "function") window.addEventListener("resize", setCompact);

    handle.update = function (more) { opts = mix(opts, more || {}); draw(); return handle; };
    handle.destroy = function () {
      el.removeEventListener("click", onClick); el.removeEventListener("keydown", onKey);
      if (ro) ro.disconnect(); else if (typeof window.removeEventListener === "function") window.removeEventListener("resize", setCompact);
      el._lwMap = null;
    };
    handle.isCompact = function () { return compact; };
    el._lwMap = handle;
    return handle;
  }

  LW.map = {
    renderChart: function (el, opts) { return mount(el, opts, chartParts); },
    renderIsland: function (el, opts) { return mount(el, opts, islandParts); },
    render: function (el, opts) { opts = opts || {}; return (opts.islandId || opts.view === "island") ? mount(el, opts, islandParts) : mount(el, opts, chartParts); },
    chartSVG: function (opts) { return svgOf(chartParts(opts), true); },
    islandSVG: function (opts) { return svgOf(islandParts(opts), true); },
    status: status,
    progress: fromState,
    landmarkKeys: Object.keys(LM),
    palette: PAL
  };
})();
