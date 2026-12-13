/* Low Water: marking  (window.LW.marking)
 * ------------------------------------------------------------------------------------------------
 * Decides whether an answer is right. No DOM, no storage, no randomness. Loads in a browser as a
 * classic script and in Node (see tools/test-game-logic.mjs). Rules are explained for players in
 * bible/15-answer-mechanics.md.
 *
 * PUBLIC API
 *
 *   LW.marking.mark(question, response) -> { correct, score, max, detail }
 *       question   one item of LW.data.questions
 *       response   depends on question.kind:
 *         mcq, setstraight, spot   the ORIGINAL index of the chosen option/line (number). If the UI
 *                                  shows options shuffled, send back the original index.
 *         numeric                  the text the player typed, e.g. "2.5", "6.0x10^23", "40 %".
 *         short                    the text the player typed.
 *         order                    array of original item indexes in the player's order.
 *                                  [0,1,2,3] is the right answer.
 *         match                    array a where a[i] is the original index of the right-hand item
 *                                  the player gave to left-hand item i. [0,1,2] is the right answer.
 *       correct    true only for full marks
 *       score/max  marks earned / marks available (mcq-like kinds: 0 or 1 of 1; numeric: 0 or 1 of 1;
 *                  short: marks; order: items in the right place; match: right pairs)
 *       detail     always has `kind`, plus:
 *         every kind  blank: true      nothing was entered. Do not count it as an attempt.
 *         mcq-like    chosen, answer
 *         numeric     reason: "ok" | "unparsed" | "value" | "unit" | "unit-missing"
 *                     parsed (see parseNumber), expected {value, unit}, and hints that are true only
 *                     when they apply: near (within 5%: probably rounding), powerOfTen, signSlip,
 *                     percentSlip, decimalComma (accepted, but write a point in the exam)
 *         short       points: [{ got, by: "keywords" | "accept" | null }] one per mark-scheme line,
 *                     rejects: [phrases found that the mark scheme rejects], canOverrule: true
 *                     A line's `keywords` are all needed. One keyword may hold alternatives,
 *                     "free|mobile|move past": any one fills it, and an alternative of several
 *                     words needs all of them, in any order. (The build turns a library line's
 *                     any-of list, and a nested array in a pack, into one such keyword.)
 *                     "2,8,1" and "2.5" are single words; "2, 8, 1" also counts as "2,8,1".
 *         order       placed: [bool per position]
 *         match       pairs: [bool per left-hand item]
 *
 *   LW.marking.outcome(result) -> "right" | "partly" | "wrong"
 *       right = full marks. partly = at least half marks. wrong = less than half.
 *
 *   LW.marking.selfMark(question, result, ticked) -> result
 *       The "I think I was right" overrule for kind "short". `ticked` is the array of mark-scheme
 *       line indexes the player says they made. Returns a new result with detail.overruled = true.
 *       The mark scheme's reject list no longer applies: the player has read it and decided.
 *
 *   LW.marking.parseNumber(text) -> { ok, value, unit, sigFigs, decimalComma, standardForm, fraction }
 *   LW.marking.sameUnit(a, b)    -> bool   ("mol/dm3" equals "mol dm-3" equals "mol per dm^3")
 *   LW.marking.words(text)       -> array of content words (lowercase, stopwords removed)
 *   LW.marking.stem(word)        -> crude stem used for keyword matching
 *   LW.marking.hasPhrase(text, phrase) -> bool, every word of phrase (by stem) is in text
 */
(function (root) {
  "use strict";
  var LW = root.LW = root.LW || {};

  /* ---------------------------------------------------------------- text helpers ---------- */

  var SUP = { "\u2070": "0", "\u00b9": "1", "\u00b2": "2", "\u00b3": "3", "\u2074": "4", "\u2075": "5", "\u2076": "6",
    "\u2077": "7", "\u2078": "8", "\u2079": "9", "\u207a": "+", "\u207b": "-" };
  var SUB = { "\u2080": "0", "\u2081": "1", "\u2082": "2", "\u2083": "3", "\u2084": "4", "\u2085": "5", "\u2086": "6",
    "\u2087": "7", "\u2088": "8", "\u2089": "9", "\u208a": "+", "\u208b": "-" };
  var SUP_RE = /[\u2070\u00b9\u00b2\u00b3\u2074-\u2079\u207a\u207b]/g;
  var SUB_RE = /[\u2080-\u208b]/g;
  var MINUS_RE = /[\u2212\u2012\u2013\u2014\ufe63\uff0d]/g;

  var STOP = {};
  ("a an the of to in on at is are was were be been being it its this that these those and or so as by for with " +
   "from into than then there their they them which when while because has have had do does did can could will " +
   "would should each both very much also between about onto over up out if but i we you he she our your my").split(" ")
    .forEach(function (w) { STOP[w] = 1; });

  var IRREGULAR = {
    lost: "los", loss: "los", gave: "giv", given: "giv", held: "hold", broke: "break", broken: "break",
    bigger: "big", biggest: "big", larger: "larg", greater: "great", higher: "high", highest: "high",
    lower: "low", lowest: "low", stronger: "strong", strongest: "strong", weaker: "weak", weakest: "weak",
    faster: "fast", fastest: "fast", quicker: "quick", quickly: "quick", slower: "slow", further: "far",
    farther: "far", fewer: "few", smaller: "small", closer: "clos", lighter: "light", heavier: "heavy",
    hotter: "hot", colder: "cold", harder: "hard", softer: "soft", shared: "shar", sharing: "shar",
    sulphur: "sulfur", sulphide: "sulfid", sulphate: "sulfat", aluminum: "aluminium", fewest: "few",
    atoms: "atom", ions: "ion", gas: "gas", gases: "gas", mass: "mass", less: "less", loses: "los",
    electrolysis: "electrolysis", diffusion: "diffus", diffuse: "diffus", diffuses: "diffus"
  };

  function clean(text) {
    return String(text == null ? "" : text)
      .replace(SUP_RE, function (c) { return SUP[c]; })
      .replace(SUB_RE, function (c) { return SUB[c]; })
      .replace(MINUS_RE, "-")
      .replace(/[\u2018\u2019\u02bc]/g, "'")
      .replace(/\u00a0/g, " ")
      .toLowerCase()
      .replace(/\bcannot\b/g, "can not")
      .replace(/\bcan't\b/g, "can not")
      .replace(/\bwon't\b/g, "will not")
      .replace(/n't\b/g, " not");
  }

  /* All tokens, stopwords included, in order. "Mg2+" -> "mg2+", "2,8,8" stays whole, "non-metal" -> non, metal. */
  function tokens(text) {
    var m = clean(text).match(/[a-z0-9]+(?:[.,][0-9]+)*(?:[+\-](?![a-z0-9]))?/g) || [];
    return m.map(function (t) {
      /* a trailing + or - is a charge only on something that looks like a formula or a number */
      if (/[+\-]$/.test(t) && !/[0-9]/.test(t) && t.length > 4) return t.slice(0, -1);
      return t;
    });
  }

  function words(text) {
    return tokens(text).filter(function (t) { return !STOP[t]; });
  }

  function stem(w) {
    w = String(w).toLowerCase();
    if (/[0-9+]/.test(w) || /-$/.test(w)) return w;
    if (IRREGULAR[w]) return IRREGULAR[w];
    if (w.length <= 3) return w;
    w = w.replace(/isation$/, "ise").replace(/ization$/, "ise").replace(/iz(e|ed|es|ing)$/, "is$1");
    if (w.length > 5 && /ly$/.test(w)) w = w.slice(0, -2);
    if (w.length > 4 && /ies$/.test(w)) w = w.slice(0, -3) + "y";
    else if (/sses$/.test(w)) w = w.slice(0, -2);
    else if (/(s|x|z|ch|sh)es$/.test(w)) w = w.slice(0, -2);
    else if (w.length > 3 && /s$/.test(w) && !/(ss|us|is)$/.test(w)) w = w.slice(0, -1);
    if (w.length > 5 && /ing$/.test(w)) w = w.slice(0, -3);
    else if (w.length > 4 && /ed$/.test(w)) w = w.slice(0, -2);
    if (w.length > 6 && /ion$/.test(w)) w = w.slice(0, -3);
    else if (w.length > 6 && /ment$/.test(w)) w = w.slice(0, -4);
    if (w.length > 3 && /([b-df-hj-np-tv-z])\1$/.test(w) && !/(ss|ll)$/.test(w)) w = w.slice(0, -1);
    if (w.length > 3 && /e$/.test(w)) w = w.slice(0, -1);
    return w;
  }

  var NEG = { no: 1, not: 1, never: 1, without: 1, neither: 1, nor: 1 };
  var CLAUSE = /[,.;:!?()]|\b(?:but|and|so|because|whereas|while|when|which|however|though)\b/;

  /* Two sets of stems from an answer: every word, and the words that are not being denied.
     "the ions are not free to move" has free and move in `all` but not in `said`. A denial
     reaches back four words and stops at a comma, a full stop or a joining word. */
  function stemSet(text) {
    var set = { all: {}, said: {} };
    /* a comma or point between two digits belongs to a number or a configuration ("2,8,8", "2.5"),
       not to the sentence: hide those from the clause split, then put them back */
    var kept = clean(text).replace(/([0-9]),(?=[0-9])/g, "$1\u0003").replace(/([0-9])\.(?=[0-9])/g, "$1\u0004");
    kept.split(CLAUSE).forEach(function (clause) {
      var ts = tokens(clause.replace(/\u0003/g, ",").replace(/\u0004/g, "."));
      ts.forEach(function (t, i) {
        var st = stem(t), denied = false;
        for (var k = Math.max(0, i - 4); k < i; k++) if (NEG[ts[k]]) denied = true;
        set.all[st] = 1;
        if (!denied) set.said[st] = 1;
      });
    });
    /* a configuration typed with spaces, "2, 8, 1", also counts as "2,8,1" */
    (kept.match(/[0-9]+(?:\u0003\s*[0-9]+|,\s+[0-9]+)+/g) || []).forEach(function (run) {
      var whole = run.replace(/\u0003/g, ",").replace(/\s+/g, "");
      set.all[whole] = 1; set.said[whole] = 1;
    });
    return set;
  }
  /* A keyword also counts when the answer has a longer word that starts with it, so the library's
     "condens" catches condensing and condensation. Short keywords must match whole. */
  function inSet(set, st) {
    if (set[st]) return true;
    if (st.length < 5 || /[0-9+]/.test(st)) return false;
    for (var k in set) if (k.length > st.length && k.indexOf(st) === 0) return true;
    return false;
  }

  /* One slot is a word or "word|other|third". True if any alternative's words are all in the set. */
  function slotIn(set, slot, asWritten) {
    return String(slot).split("|").some(function (alt) {
      var ws = words(alt);
      if (!ws.length) ws = tokens(alt);
      if (!ws.length) return false;
      /* a keyword that is itself a denial ("no pattern", "cannot move") is matched as written */
      var map = asWritten || ws.some(function (w) { return NEG[w]; }) ? set.all : set.said;
      return ws.every(function (w) { return inSet(map, stem(w)); });
    });
  }

  function hasPhrase(text, phrase) { return slotIn(stemSet(text), phrase); }

  /* The reject list needs word order and a check for "no"/"not" just before, so that
     "there are no free electrons" is not punished for containing "free electrons". */
  function hasRejected(text, phrase) {
    var all = tokens(text);
    var seq = [], pos = [];
    all.forEach(function (t, i) { if (!STOP[t]) { seq.push(stem(t)); pos.push(i); } });
    var want = words(phrase).map(stem);
    if (!want.length) return false;
    for (var i = 0; i + want.length <= seq.length; i++) {
      var ok = true;
      for (var j = 0; j < want.length; j++) if (seq[i + j] !== want[j]) { ok = false; break; }
      if (!ok) continue;
      var negated = false;
      for (var k = Math.max(0, pos[i] - 3); k < pos[i]; k++) if (NEG[all[k]]) negated = true;
      if (!negated) return true;
    }
    return false;
  }

  /* ---------------------------------------------------------------- numbers --------------- */

  function countSigFigs(body) {
    var digits = body.replace(/[^0-9.]/g, "");
    var hasPoint = digits.indexOf(".") > -1;
    var d = digits.replace(".", "").replace(/^0+/, "");
    if (!d.length) return 1;
    if (!hasPoint) { var t = d.replace(/0+$/, ""); return t.length || 1; }
    return d.length;
  }

  function parseNumber(text) {
    var out = { ok: false, value: NaN, unit: "", sigFigs: 0, decimalComma: false, standardForm: false, fraction: false };
    var s = String(text == null ? "" : text)
      .replace(/\u00a0|\u2009|\u202f/g, " ")
      .replace(MINUS_RE, "-")
      .replace(/[\u00d7\u2715\u2716\u22c5\u00b7\u2217]/g, "x")
      .trim();
    /* superscript exponents: 10\u00b2\u00b3 -> 10^23 */
    s = s.replace(/([\u2070\u00b9\u00b2\u00b3\u2074-\u2079\u207a\u207b]+)/g, function (run, _g, at) {
      var plain = run.replace(SUP_RE, function (c) { return SUP[c]; });
      /* only an exponent when it follows a digit; after a letter it belongs to a unit (cm\u00b3) */
      return /[0-9]$/.test(s.slice(0, at)) ? "^" + plain : plain;
    });
    s = s.replace(/^(=|\u2248|~|approx\.?|about)\s*/i, "").trim();
    if (!s) return out;

    var m = /^([+-]?)\s*(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d{1,3}(?: \d{3})+(?:\.\d+)?|\d+(?:[.,]\d+)?|[.,]\d+)/.exec(s);
    if (!m) return out;
    var body = m[2], rest = s.slice(m[0].length);
    var mant;
    if (/^\d{1,3}(?:,\d{3})+(?:\.\d+)?$/.test(body)) mant = parseFloat(body.replace(/,/g, ""));
    else if (/^\d{1,3}(?: \d{3})+(?:\.\d+)?$/.test(body)) mant = parseFloat(body.replace(/ /g, ""));
    else { if (body.indexOf(",") > -1) out.decimalComma = true; mant = parseFloat(body.replace(",", ".")); }
    if (m[1] === "-") mant = -mant;
    out.sigFigs = countSigFigs(body.replace(",", out.decimalComma ? "." : ""));
    var value = mant, e;

    /* a simple fraction such as 1/4 (digits on both sides, so "g/mol" is not caught) */
    if ((e = /^\s*\/\s*(\d+(?:\.\d+)?)(?![\d.])/.exec(rest)) && parseFloat(e[1]) !== 0) {
      value = mant / parseFloat(e[1]); rest = rest.slice(e[0].length); out.fraction = true; out.sigFigs = 0;
    }
    /* standard form */
    if ((e = /^\s*[xX*]\s*10\s*(?:\^|\*\*)\s*\(?\s*([+-]?\d+)\s*\)?/.exec(rest)) ||
        (e = /^\s*[xX*]\s*10([+-]\d+)(?!\d)/.exec(rest))) {
      value = value * Math.pow(10, parseInt(e[1], 10)); rest = rest.slice(e[0].length); out.standardForm = true;
    } else if ((e = /^\s*[xX*]\s*10(?![\d.^])/.exec(rest))) {
      value = value * 10; rest = rest.slice(e[0].length); out.standardForm = true;
    } else if ((e = /^[eE]([+-]?\d+)(?![\d.])/.exec(rest))) {
      value = value * Math.pow(10, parseInt(e[1], 10)); rest = rest.slice(e[0].length); out.standardForm = true;
    } else if ((e = /^\s*(?:\^|\*\*)\s*\(?\s*([+-]?\d+)\s*\)?/.exec(rest))) {
      value = Math.pow(mant, parseInt(e[1], 10)); rest = rest.slice(e[0].length); out.standardForm = true;
    }
    rest = rest.trim();
    /* whatever is left must look like a unit, not more number */
    if (rest && (/^[0-9.,xX*=^]/.test(rest) || !/^[A-Za-z\u00b0\u00ba%\u00b5\u03bc\u03a9][A-Za-z0-9\u00b0\u00ba%\u00b5\u03bc\u03a9\/^\-+. ]*$/.test(rest))) return out;
    if (!isFinite(value) || /^[eE]$/.test(rest)) return out;      /* "1e" is half an exponent, not a unit */
    out.ok = true; out.value = value; out.unit = rest;
    return out;
  }

  var UNIT_WORDS = {
    mole: "mol", moles: "mol", mols: "mol", gram: "g", grams: "g", gm: "g", gms: "g", kilogram: "kg", kilograms: "kg",
    kgs: "kg", second: "s", seconds: "s", sec: "s", secs: "s", minute: "min", minutes: "min", mins: "min",
    hour: "h", hours: "h", hr: "h", hrs: "h", litre: "dm3", litres: "dm3", liter: "dm3", liters: "dm3", l: "dm3",
    ml: "cm3", cc: "cm3", millilitre: "cm3", millilitres: "cm3", percent: "%", "%": "%", celsius: "\u00b0c",
    "\u00b0c": "\u00b0c", oc: "\u00b0c", degc: "\u00b0c", kelvin: "k", joule: "j", joules: "j", kilojoule: "kj",
    kilojoules: "kj", metre: "m", metres: "m", meter: "m", meters: "m", centimetre: "cm", centimetres: "cm",
    coulomb: "c", coulombs: "c", volt: "v", volts: "v", amp: "a", amps: "a", ampere: "a", amperes: "a",
    pascal: "pa", pascals: "pa", atoms: "atom", ions: "ion", molecules: "molecule", particles: "particle",
    electrons: "electron", protons: "proton", neutrons: "neutron"
  };

  /* "mol dm-3" -> "dm-3 mol1"; returns null if it does not look like a unit at all */
  function unitKey(u) {
    var s = String(u == null ? "" : u)
      .replace(SUP_RE, function (c) { return SUP[c]; })
      .replace(MINUS_RE, "-")
      .replace(/[\u00b5\u03bc]/g, "u")
      .replace(/\u00ba/g, "\u00b0")
      .toLowerCase().trim()
      .replace(/per\s*cent/g, "%")
      .replace(/degrees?\s*(celsius|c)\b/g, "\u00b0c")
      .replace(/\bdeg\s*c\b/g, "\u00b0c")
      .replace(/\u00b0\s+c\b/g, "\u00b0c")
      .replace(/\bper\b/g, "/")
      .replace(/\^/g, "")
      .replace(/[.\u00b7*]/g, " ")
      .replace(/\s*\/\s*/g, " /")
      .replace(/\s+/g, " ").trim();
    if (!s) return "";
    var parts = s.split(" "), map = {};
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i], neg = false;
      if (p.charAt(0) === "/") { neg = true; p = p.slice(1); }
      if (!p) return null;
      var m = /^([a-z\u00b0%\u03a9]+?)([+-]?\d+)?$/.exec(p);
      if (!m) return null;
      var name = UNIT_WORDS[m[1]] || m[1], exp = m[2] ? parseInt(m[2], 10) : 1;
      var m2 = /^([a-z]+)(\d)$/.exec(name);           /* litre -> dm3 */
      if (m2) { name = m2[1]; exp = exp * parseInt(m2[2], 10); }
      if (neg) exp = -exp;
      map[name] = (map[name] || 0) + exp;
    }
    return Object.keys(map).sort().filter(function (k) { return map[k] !== 0; })
      .map(function (k) { return k + map[k]; }).join(" ");
  }

  function sameUnit(a, b) {
    var ka = unitKey(a), kb = unitKey(b);
    if (ka === null || kb === null) return String(a).trim().toLowerCase() === String(b).trim().toLowerCase();
    if (ka === kb) return true;
    /* a bare "C" typed for degrees Celsius */
    if ((ka === "\u00b0c1" && kb === "c1") || (kb === "\u00b0c1" && ka === "c1")) return true;
    return false;
  }

  function markNumeric(q, response) {
    var a = q.answer || {}, want = Number(a.value), tol = Math.abs(Number(a.tolerance) || 0);
    var unit = a.unit || "";
    var detail = { kind: "numeric", reason: "unparsed", parsed: null, expected: { value: want, unit: unit } };
    var text = String(response == null ? "" : response).trim();
    if (!text) { detail.blank = true; return { correct: false, score: 0, max: 1, detail: detail }; }
    var p = parseNumber(text);
    detail.parsed = p;
    if (!p.ok) return { correct: false, score: 0, max: 1, detail: detail };
    if (p.decimalComma) detail.decimalComma = true;

    var eps = 1e-9 * Math.max(1, Math.abs(want));
    var valueOk = Math.abs(p.value - want) <= tol + eps;

    var unitOk = true, unitReason = "ok";
    if (p.unit) {
      var accepted = [unit].concat(q.units || []).filter(function (u) { return u !== ""; });
      if (!accepted.length) { unitOk = false; unitReason = "unit"; }
      else if (!accepted.some(function (u) { return sameUnit(u, p.unit); })) { unitOk = false; unitReason = "unit"; }
    } else if (unit && q.askUnit) { unitOk = false; unitReason = "unit-missing"; }

    if (valueOk && unitOk) { detail.reason = "ok"; return { correct: true, score: 1, max: 1, detail: detail }; }
    detail.reason = valueOk ? unitReason : "value";
    if (!valueOk && want !== 0) {
      var ratio = p.value / want;
      if (Math.abs(p.value + want) <= tol + eps) detail.signSlip = true;
      else if (ratio > 0) {
        var lg = Math.log(ratio) / Math.LN10, near = Math.round(lg);
        if (near !== 0 && Math.abs(lg - near) < 0.01) {
          if (unitKey(unit) === "%1" && near === -2) detail.percentSlip = true; else detail.powerOfTen = true;
        } else if (Math.abs(ratio - 1) <= 0.05) detail.near = true;
      }
    }
    return { correct: false, score: 0, max: 1, detail: detail };
  }

  /* ---------------------------------------------------------------- short answers --------- */

  function pointMarks(pt) { return Math.max(1, Number(pt.marks) || 1); }

  function pointHit(set, pt) {
    var i;
    /* when the mark-scheme line is itself a denial ("ice cannot flow", "does not increase"),
       its keywords are expected next to a "not", so they are matched as written */
    var loose = tokens(String(pt.text || "").replace(/<annotation[\s\S]*?<\/annotation>|<[^>]*>/g, " ")).some(function (t) { return NEG[t]; });
    if (pt.keywords && pt.keywords.length) {
      for (i = 0; i < pt.keywords.length; i++) if (!slotIn(set, pt.keywords[i], loose)) return false;
      return true;
    }
    if (pt.alts && pt.alts.length) {
      for (i = 0; i < pt.alts.length; i++) {
        var slots = pt.alts[i];
        if (!slots.length) continue;
        var need = Math.ceil(slots.length * 0.6);
        if (slots.length >= 2 && need < 2) need = 2;
        var got = 0;
        for (var j = 0; j < slots.length; j++) if (slotIn(set, slots[j], loose)) got++;
        if (got >= need) return true;
      }
    }
    return false;
  }

  function markShort(q, response) {
    var scheme = q.scheme || [], max = Number(q.marks) || scheme.length || 1;
    var text = String(response == null ? "" : response);
    var detail = { kind: "short", points: [], rejects: [], canOverrule: true };
    if (!text.trim()) {
      detail.blank = true; detail.canOverrule = false;
      scheme.forEach(function () { detail.points.push({ got: false, by: null }); });
      return { correct: false, score: 0, max: max, detail: detail };
    }
    var set = stemSet(text), score = 0;
    scheme.forEach(function (pt) {
      var got = pointHit(set, pt);
      detail.points.push({ got: got, by: got ? "keywords" : null });
    });
    /* accept list: other wordings that earn a mark. "(for M2)" ties one to a mark-scheme line. */
    (q.accept || []).forEach(function (raw) {
      var tag = /\(\s*for\s+[a-z]?(\d+)\s*\)/i.exec(raw);
      var phrase = String(raw).replace(/\([^)]*\)/g, " ");
      if (!words(phrase).length || !slotIn(set, phrase)) return;
      var idx = -1, i;
      if (tag && detail.points[parseInt(tag[1], 10) - 1]) idx = parseInt(tag[1], 10) - 1;
      if (idx < 0) {
        /* untagged: it stands for the line it shares most words with, so it cannot pay twice
           for an idea the keywords already paid for */
        var mine = {}, top = 0;
        words(phrase).forEach(function (w) { mine[stem(w)] = 1; });
        scheme.forEach(function (pt, k) {
          var n = 0, seen = {};
          (pt.keywords || []).concat.apply(pt.keywords || [], pt.alts || []).forEach(function (slot) {
            String(slot).split("|").forEach(function (alt) { words(alt).forEach(function (w) {
              var st = stem(w); if (mine[st] && !seen[st]) { seen[st] = 1; n++; }
            }); });
          });
          if (n > top) { top = n; idx = k; }
        });
        if (idx < 0) for (i = 0; i < detail.points.length; i++) if (!detail.points[i].got) { idx = i; break; }
      }
      if (idx > -1 && !detail.points[idx].got) detail.points[idx] = { got: true, by: "accept" };
    });
    detail.points.forEach(function (p, i) { if (p.got) score += pointMarks(scheme[i]); });
    if (score > max) score = max;
    /* reject list: each rejected idea cancels one mark, as a contradiction does in the exam */
    (q.reject || []).forEach(function (phrase) { if (hasRejected(text, phrase)) detail.rejects.push(phrase); });
    score = Math.max(0, score - detail.rejects.length);
    return { correct: score >= max, score: score, max: max, detail: detail };
  }

  function selfMark(q, result, ticked) {
    if (!q || q.kind !== "short") return result;
    var scheme = q.scheme || [], max = Number(q.marks) || scheme.length || 1;
    var set = {}, score = 0, points = [];
    (ticked || []).forEach(function (i) { set[i] = 1; });
    scheme.forEach(function (pt, i) {
      var before = result && result.detail && result.detail.points && result.detail.points[i];
      var got = !!set[i] || !!(before && before.got);
      points.push({ got: got, by: before && before.got ? before.by : (got ? "player" : null) });
      if (got) score += pointMarks(pt);
    });
    if (score > max) score = max;
    return { correct: score >= max, score: score, max: max,
      detail: { kind: "short", points: points, rejects: [], canOverrule: false, overruled: true } };
  }

  /* ---------------------------------------------------------------- the other kinds ------- */

  function toIndex(response) {
    if (response && typeof response === "object" && "index" in response) response = response.index;
    if (response === "" || response == null) return null;
    var n = Number(response);
    return n === Math.floor(n) ? n : null;
  }

  function markChoice(q, response) {
    var i = toIndex(response), detail = { kind: q.kind, chosen: i, answer: q.answer };
    if (i === null) { detail.blank = true; return { correct: false, score: 0, max: 1, detail: detail }; }
    var ok = i === q.answer;
    return { correct: ok, score: ok ? 1 : 0, max: 1, detail: detail };
  }

  function isPermutation(a, n) {
    if (!Array.isArray(a) || a.length !== n) return false;
    var seen = {};
    for (var i = 0; i < n; i++) { var v = a[i]; if (v !== Math.floor(v) || v < 0 || v >= n || seen[v]) return false; seen[v] = 1; }
    return true;
  }

  function markOrder(q, response) {
    var n = (q.items || []).length, detail = { kind: "order", placed: [] };
    if (!isPermutation(response, n)) { detail.blank = true; return { correct: false, score: 0, max: n, detail: detail }; }
    var score = 0;
    for (var i = 0; i < n; i++) { var ok = response[i] === i; detail.placed.push(ok); if (ok) score++; }
    return { correct: score === n, score: score, max: n, detail: detail };
  }

  function markMatch(q, response) {
    var n = (q.pairs || []).length, detail = { kind: "match", pairs: [] };
    if (!Array.isArray(response) || response.length !== n || response.some(function (v) { return v == null || v === ""; })) {
      detail.blank = true; return { correct: false, score: 0, max: n, detail: detail };
    }
    var score = 0;
    for (var i = 0; i < n; i++) { var ok = Number(response[i]) === i; detail.pairs.push(ok); if (ok) score++; }
    return { correct: score === n, score: score, max: n, detail: detail };
  }

  function mark(q, response) {
    if (!q) return { correct: false, score: 0, max: 1, detail: { kind: null, blank: true } };
    switch (q.kind) {
      case "mcq": case "setstraight": case "spot": return markChoice(q, response);
      case "numeric": return markNumeric(q, response);
      case "short": return markShort(q, response);
      case "order": return markOrder(q, response);
      case "match": return markMatch(q, response);
    }
    return { correct: false, score: 0, max: 1, detail: { kind: q.kind, blank: true } };
  }

  function outcome(result) {
    if (!result || !result.max) return "wrong";
    if (result.correct || result.score >= result.max) return "right";
    return result.score * 2 >= result.max ? "partly" : "wrong";
  }

  LW.marking = {
    mark: mark, outcome: outcome, selfMark: selfMark, parseNumber: parseNumber, sameUnit: sameUnit,
    words: words, tokens: tokens, stem: stem, hasPhrase: hasPhrase, hasRejected: hasRejected, unitKey: unitKey
  };
})(typeof window !== "undefined" ? window : globalThis);
