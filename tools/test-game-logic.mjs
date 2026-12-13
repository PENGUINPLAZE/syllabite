#!/usr/bin/env node
/* Tests for the Low Water logic layer: js/marking.js, js/state.js, js/battle.js and
 * tools/build-game-data.mjs. Plain Node, no test framework:
 *
 *   node site/tools/test-game-logic.mjs
 *
 * The three game scripts are loaded into a fake `window` (a vm context with a fake localStorage),
 * exactly as a browser would load them, so nothing here needs a DOM. The build script is run
 * against the real library plus a small pack written to a temp folder, so the tests do not depend
 * on game/data/src/chemistry-pack.json being there or being finished.
 * Exit code 0 when everything passes.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SITE = path.dirname(HERE);
const JS = path.join(SITE, "game", "js");

let passed = 0, failed = 0, section = "";
function ok(cond, name) {
  if (cond) passed++;
  else { failed++; console.log("  FAIL [" + section + "] " + name); }
}
function eq(a, b, name) { ok(JSON.stringify(a) === JSON.stringify(b), name + "  (got " + JSON.stringify(a) + ", wanted " + JSON.stringify(b) + ")"); }
function near(a, b, name) { ok(Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b)), name + "  (got " + a + ", wanted " + b + ")"); }
function group(name, fn) { section = name; fn(); }

/* ------------------------------------------------------------------ a fake browser -------- */
function fakeStorage(initial) {
  const data = Object.assign({}, initial || {});
  return { data, throws: false,
    getItem(k) { if (this.throws) throw new Error("denied"); return k in data ? data[k] : null; },
    setItem(k, v) { if (this.throws) throw new Error("denied"); data[k] = String(v); },
    removeItem(k) { if (this.throws) throw new Error("denied"); delete data[k]; } };
}
function makeWindow(storage, files, dataFiles) {
  const w = { console };
  w.window = w;
  if (storage) w.localStorage = storage;
  else Object.defineProperty(w, "localStorage", { get() { throw new Error("SecurityError"); } });
  vm.createContext(w);
  for (const f of dataFiles || []) vm.runInContext(fs.readFileSync(f, "utf8"), w, { filename: f });
  for (const f of files || ["state.js", "marking.js", "battle.js"]) vm.runInContext(fs.readFileSync(path.join(JS, f), "utf8"), w, { filename: f });
  return w;
}
function clockAt(date) { const box = { date }; const fn = () => { const p = box.date.split("-"); return new Date(+p[0], +p[1] - 1, +p[2], 10); }; fn.box = box; return fn; }

/* ------------------------------------------------------------------ build the data -------- */
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "lw-test-"));
const fixture = [
  { id: "t-2.4-ask1", kind: "mcq", stop: "2.4", points: ["2.4.1"], tier: "core", stem: "Which ion does sodium form?",
    options: ["A $\\ce{Na+}$", "B $\\ce{Na-}$", "C $\\ce{Na^2+}$", "D $\\ce{Na^2-}$"], answer: "A", why: "Group I metals lose one electron." },
  { id: "t-2.4-ask2", kind: "mcq", stop: "2.4", points: ["2.4.4"], stem: "Which of these conducts electricity?",
    options: ["solid sodium chloride", "molten sodium chloride", "solid sulfur", "diamond"], answer: 1, why: "Ions must be free to move." },
  { id: "t-2.4-ask3", kind: "mcq", stop: "2.4", points: ["2.4.2"], stem: "An ionic bond is an attraction between",
    options: ["two nuclei", "oppositely charged ions", "shared electrons and nuclei", "molecules"], answer: 1, why: "Oppositely charged ions attract." },
  { id: "t-2.4-ask4", kind: "mcq", stop: "2.4", points: ["2.4.5"], tier: "supplement", stem: "In solid sodium chloride each sodium ion is next to how many chloride ions?",
    options: ["2", "4", "6", "8"], answer: 2, why: "Six, in a cubic lattice." },
  { id: "t-2.4-num1", kind: "numeric", stop: "2.4", points: ["2.4.1"], stem: "How many electrons does a calcium atom lose to form its ion?",
    answer: { value: 2, unit: "", tolerance: 0 }, why: "Calcium is in Group II." },
  { id: "t-2.4-num2", kind: "numeric", stop: "2.4", points: ["2.4.4"], stem: "Sodium chloride melts at 801 °C. Give this to 2 significant figures.",
    answer: { value: 800, unit: "°C", tolerance: 0 }, why: "801 rounds to 800." },
  { id: "t-2.4-short1", kind: "short", stop: "2.4", points: ["2.4.4"], stem: "Why does molten sodium chloride conduct electricity?", marks: 2,
    scheme: [{ text: "ions are free to move", keywords: ["ions", "move|mobile"] }, { text: "ions carry the charge", keywords: ["charge|current"] }],
    accept: ["the particles can flow"], reject: ["free electrons", "electrons move"], model: "The ions are free to move and carry charge.", why: "Ions move, not electrons." },
  { id: "t-2.4-slip1", kind: "setstraight", stop: "2.4", points: ["2.4.4"], wrong: "Molten salt conducts because its electrons move.",
    options: ["It is the ions that move.", "Molten salt does not conduct.", "Only solid salt conducts.", "The protons move."], answer: 0,
    right: "Molten salt conducts because its ions move.", why: "Ionic compounds conduct by moving ions." },
  { id: "t-2.4-slip2", kind: "setstraight", stop: "2.4", points: ["2.4.2"], wrong: "Ionic bonds are weak.",
    options: ["They are strong.", "They are shared pairs.", "They only form in gases.", "They are magnetic."], answer: 0,
    right: "Ionic bonds are strong.", why: "Strong electrostatic attraction." },
  { id: "t-2.4-slip3", kind: "setstraight", stop: "2.4", points: ["2.4.1"], wrong: "Metals gain electrons to form ions.",
    options: ["Metals lose electrons.", "Metals gain protons.", "Metals never form ions.", "Metals share electrons."], answer: 0,
    right: "Metals lose electrons to form positive ions.", why: "Metals form cations." },
  { id: "t-2.4-order1", kind: "order", stop: "2.4", points: ["2.4.3"], stem: "Put the steps of forming sodium chloride in order.",
    items: ["Sodium atom has one outer electron", "The electron moves to chlorine", "$\\ce{Na+}$ and $\\ce{Cl-}$ form", "The ions attract"], why: "Transfer, then attraction." },
  { id: "t-2.4-match1", kind: "match", stop: "2.4", points: ["2.4.1"], stem: "Match each group to the charge on its ion.",
    pairs: [["Group I", "1+"], ["Group II", "2+"], ["Group VI", "2−"], ["Group VII", "1−"]], why: "Metals lose, non-metals gain." },
  { id: "t-2.4-spot1", kind: "spot", stop: "2.4", points: ["2.4.4"],
    lines: ["Ionic compounds have high melting points.", "They conduct when solid.", "They conduct when molten."], answer: 1,
    fix: "They do not conduct when solid.", why: "Ions are fixed in the solid." },
  { id: "t-1.1-ask1", kind: "mcq", stop: "1.1", points: ["1.1.1"], stem: "Which state has a fixed shape?",
    options: ["solid", "liquid", "gas", "none of these"], answer: 0, why: "Only solids keep their shape." },
  { id: "t-1.1-slip1", kind: "setstraight", stop: "1.1", points: ["1.1.2"], wrong: "Solid particles are still.",
    options: ["They vibrate about fixed positions.", "They move freely.", "They are far apart.", "They do not exist."], answer: 0,
    right: "Solid particles vibrate about fixed positions.", why: "They vibrate." },
  { id: "t-1.2-slip1", kind: "setstraight", stop: "1.2", points: ["1.2.1"], wrong: "Particles diffuse because they want to spread out.",
    options: ["They move randomly; spreading is the result.", "They are pushed by the air.", "They only move downwards.", "They stop when it is cold."], answer: 0,
    right: "Particles move randomly, and the result is that they spread out.", why: "Random movement." },
  { id: "t-1.2-spot1", kind: "spot", stop: "1.2", points: ["1.2.1"],
    lines: ["Diffusion is the net movement of particles.", "It goes from low to high concentration.", "It is caused by random movement."], answer: 1,
    fix: "It goes from high to low concentration.", why: "High to low." },
  { id: "t-2.6-short1", kind: "short", stop: "2.6", points: ["2.6.1"], stem: "Why does graphite conduct electricity?", marks: 2,
    scheme: [{ text: "delocalised electrons", keywords: ["electron", ["delocalised", "free", "mobile"]] }, { text: "they can move through the layers", keywords: [["move", "flow"], "layer|structure"] }],
    model: "It has delocalised electrons that can move through the layers.", why: "One electron per carbon is delocalised." },
  /* three that must be rejected */
  { id: "t-bad-1", kind: "mcq", stop: "2.4", points: ["2.4.1"], stem: "Two options the same", options: ["x", "x", "y", "z"], answer: 0, why: "no" },
  { id: "t-bad-2", kind: "numeric", stop: "9.9", points: ["9.9.1"], stem: "Not in the slice", answer: { value: 1 }, why: "no" },
  { id: "t-bad-3", kind: "match", stop: "2.4", points: ["2.4.1"], stem: "Too few pairs", pairs: [["a", "b"]], why: "no" }
];
const packFile = path.join(tmp, "pack.json");
fs.writeFileSync(packFile, JSON.stringify({ questions: fixture }));
const outA = path.join(tmp, "with-pack"), outB = path.join(tmp, "no-pack");
const builder = path.join(HERE, "build-game-data.mjs");
const logA = execFileSync(process.execPath, [builder, "--pack", packFile, "--out", outA], { encoding: "utf8" });
const logB = execFileSync(process.execPath, [builder, "--pack", path.join(tmp, "nothing-here.json"), "--out", outB], { encoding: "utf8" });
fs.writeFileSync(path.join(tmp, "half.json"), '{"questions": [{"id": "t-half"');
const logC = execFileSync(process.execPath, [builder, "--pack", path.join(tmp, "half.json"), "--out", path.join(tmp, "half")], { encoding: "utf8" });

const dataFiles = [path.join(outA, "questions.js"), path.join(outA, "lessons.js")];
const W = makeWindow(fakeStorage(), null, dataFiles);
const LW = W.LW, M = LW.marking, B = LW.battle, Q = LW.data.questions, byId = {};
Q.forEach((q) => { byId[q.id] = q; });

/* ------------------------------------------------------------------ the build script ------ */
group("build", () => {
  ok(/pack missing/.test(logB), "a missing pack is reported, not fatal");
  ok(/not valid JSON yet/.test(logC), "a half-written pack is reported, not fatal");
  ok(/3 rejected/.test(logA), "three bad pack questions are rejected");
  const noPack = makeWindow(fakeStorage(), [], [path.join(outB, "questions.js"), path.join(outB, "lessons.js")]).LW.data;
  ok(noPack.questions.length > 40 && noPack.questions.every((q) => q.src === "library"), "library alone still builds");
  ok(Q.length === noPack.questions.length + 18, "eighteen fixture questions were added");
  const kinds = {}; Q.forEach((q) => { kinds[q.kind] = 1; });
  eq(Object.keys(kinds).sort(), ["match", "mcq", "numeric", "order", "setstraight", "short", "spot"], "every kind is present");
  ok(Q.every((q) => q.id && q.stop && Array.isArray(q.points) && (q.tier === "core" || q.tier === "supplement") && typeof q.why === "string"), "common fields on every question");
  ok(new Set(Q.map((q) => q.id)).size === Q.length, "ids are unique");
  const stops = new Set(Q.map((q) => q.stop));
  ok(["1.1", "1.2", "2.1", "2.2", "2.3", "2.4", "2.5", "2.6", "2.7"].every((s) => stops.has(s)), "all nine stops have questions");
  const m1 = byId["chem-2.4-q01"];
  ok(m1 && m1.kind === "mcq" && m1.answer === 2 && m1.options[2] === "It loses two electrons.", "library mcq: letter stripped, answer is an index");
  ok(byId["chem-2.4-q02"].fixed === true && byId["chem-2.4-q02"].options[0] === "A", "options that are only letters are kept and not shuffled");
  ok(/<table>/.test(byId["chem-2.4-q02"].stem), "a table in a stem is rendered");
  const part = byId["chem-2.4-q05-b"];
  ok(part && part.kind === "short" && part.group === "chem-2.4-q05" && part.part === "b" && part.partIndex === 1 && part.partCount === 2 && /2852/.test(part.context), "structured part keeps group, part and context");
  eq(part.scheme[0].keywords, ["electrostatic|oppositely charged"], "library keywords are kept as alternatives");
  ok(M.mark(byId["chem-1.1-q03-c"], "condensation").correct && M.mark(byId["chem-1.1-q03-c"], "It is condensing.").correct && !M.mark(byId["chem-1.1-q03-c"], "freezing").correct, "a keyword matches longer words that start with it");
  ok(Array.isArray(byId["chem-2.4-q05-a"].scheme[0].alts) && byId["chem-2.4-q05-a"].scheme[0].alts.length === 2, "keywords are made from mark-scheme text when missing");
  ok(byId["chem-1.2-q04-c"].solo === false, "a part that needs the part before it is marked");
  ok(!byId["chem-2.7-q02-a"] && byId["chem-2.7-q02-b"], "a drawing part is skipped, the others kept");
  ok(!byId["chem-2.4-q03"] && !byId["chem-1.1-q08"], "drawing and extended questions are skipped");
  const num = byId["chem-2.3-q03"];
  ok(num.kind === "numeric" && typeof num.answer.value === "number" && typeof num.answer.unit === "string" && num.answer.tolerance >= 0 && Array.isArray(num.working), "library numeric");
  const cards = Q.filter((q) => q.card);
  ok(cards.length >= 8, "some flashcards became multiple choice");
  ok(cards.every((q) => q.options.length === 4 && new Set(q.options).size === 4 && q.answer >= 0 && q.answer < 4), "card questions have four different options");
  ok(cards.filter((q) => q.tier === "core").every((q) => q.points.every((p) => LW.data.lessons.pages[p].tier === "core")), "core card questions test core points");
  ok(/class="katex"/.test(byId["t-2.4-ask1"].options[0]) && !/\$/.test(byId["t-2.4-ask1"].options[0]), "pack formulas are rendered, letters stripped");
  ok(byId["t-2.4-ask4"].tier === "supplement" && byId["t-2.4-ask1"].tier === "core", "pack tiers");
  ok(byId["t-2.4-slip1"].stem.length > 0 && byId["t-2.4-spot1"].stem.length > 0, "default stems for setstraight and spot");
  const L = LW.data.lessons;
  ok(/Cambridge University Press/.test(L.credit), "credit line");
  ok(Object.keys(L.stops).length === 9 && Object.keys(L.pages).length === 37, "9 stops, 37 Almanac pages");
  const s24 = L.stops["2.4"];
  ok(s24.title === "Ions and ionic bonds" && s24.points.length === 7 && s24.mistakes.length === 6 && /<p>/.test(s24.oneMinute), "lesson 2.4 summary, mistakes and points");
  ok(s24.points[4].tier === "supplement" && /giant lattice/.test(s24.points[4].text), "point tier and syllabus wording");
  ok(/alternating positive and negative ions/.test(L.pages["2.4.5"].html) && L.pages["2.4.5"].heading === "Giant ionic lattice", "Almanac page is the matching notes block");
  eq(L.pages["2.2.3"].shares, ["2.2.4"], "points taught by one block know about each other");
  ok(!/```|The site should render/.test(JSON.stringify(L.pages)), "text diagrams are left out of pages");
  const visible = (JSON.stringify(L) + JSON.stringify(Q)).replace(/<annotation[^>]*>.*?<\/annotation>/g, "");
  ok(!/\\\\ce\{|\$[^$<]{1,40}\$/.test(visible), "no unrendered formulas left");
});

/* ------------------------------------------------------------------ marking --------------- */
group("marking: choices", () => {
  const q = byId["t-2.4-ask2"];
  ok(M.mark(q, 1).correct && M.mark(q, 1).score === 1, "mcq right");
  ok(!M.mark(q, 0).correct && M.mark(q, 0).detail.answer === 1, "mcq wrong, detail gives the answer");
  ok(M.mark(q, "1").correct, "mcq index as text");
  ok(M.mark(q, null).detail.blank === true, "mcq blank");
  ok(M.mark(byId["t-2.4-slip1"], 0).correct && !M.mark(byId["t-2.4-slip1"], 3).correct, "setstraight");
  ok(M.mark(byId["t-2.4-spot1"], 1).correct && !M.mark(byId["t-2.4-spot1"], 0).correct, "spot");
  eq(M.outcome(M.mark(q, 1)), "right", "outcome right"); eq(M.outcome(M.mark(q, 2)), "wrong", "outcome wrong");
});

group("marking: number parsing", () => {
  const P = (s) => M.parseNumber(s);
  near(P("2.5").value, 2.5, "2.5");
  near(P("2,5").value, 2.5, "2,5 is a decimal comma"); ok(P("2,5").decimalComma, "2,5 is flagged");
  near(P("2.5 g").value, 2.5, "2.5 g"); eq(P("2.5 g").unit, "g", "unit g");
  near(P("2.5g").value, 2.5, "2.5g"); eq(P("2.5g").unit, "g", "unit without a space");
  for (const s of ["6.0x10^23", "6.0e23", "6.0E+23", "6.0 × 10^23", "6.0 x 10^23", "6.0×10²³", "6.0*10**23", "6.0 X 10^(23)", " 6.0x10^23 "])
    near(P(s).value, 6.0e23, "standard form " + JSON.stringify(s));
  near(P("6.0 x 10^-3").value, 0.006, "negative exponent");
  near(P("6.0 × 10⁻³").value, 0.006, "superscript negative exponent");
  near(P("6.0x10−3").value, 0.006, "x10-3 with a unicode minus");
  near(P("2e-3").value, 0.002, "2e-3");
  near(P("10^5").value, 1e5, "10^5");
  near(P("−3.2").value, -3.2, "unicode minus sign");
  near(P("+4").value, 4, "plus sign");
  near(P("1,000").value, 1000, "1,000 is a thousand");
  near(P("12,500.5").value, 12500.5, "12,500.5");
  near(P("1 000").value, 1000, "1 000 with a space");
  near(P("0,25").value, 0.25, "0,25");
  near(P(".5").value, 0.5, ".5");
  near(P("1/4").value, 0.25, "1/4");
  near(P("= 10.8").value, 10.8, "leading equals sign");
  near(P("40%").value, 40, "40%"); eq(P("40 %").unit, "%", "percent unit");
  eq(P("25 cm³").unit, "cm3", "cm³ unit"); near(P("25 cm³").value, 25, "25 cm³ value");
  eq(P("0.5 mol/dm3").unit, "mol/dm3", "compound unit");
  near(P("1.2 x 10^3 g").value, 1200, "standard form with unit"); eq(P("1.2 x 10^3 g").unit, "g", "unit after standard form");
  eq(P("2.50").sigFigs, 3, "sig figs 2.50"); eq(P("0.050").sigFigs, 2, "sig figs 0.050"); eq(P("6.0e23").sigFigs, 2, "sig figs 6.0e23");
  for (const s of ["", "   ", "abc", "x", "2.5.3", "6.0x1023", "3 4", "1/0", "--2", "2..5", "five", "2,5,3 g", "1e", "^3"]) ok(!P(s).ok, "not a number: " + JSON.stringify(s));
});

group("marking: numeric answers", () => {
  const boron = byId["chem-2.3-q03"];       // 10.8, tolerance 0.05, no unit
  ok(M.mark(boron, "10.8").correct, "exact");
  ok(M.mark(boron, "10.801").correct, "unrounded but inside tolerance");
  ok(M.mark(boron, "10,8").correct && M.mark(boron, "10,8").detail.decimalComma, "decimal comma accepted and flagged");
  ok(M.mark(boron, " 10.80 ").correct, "spaces and a trailing zero");
  ok(M.mark(boron, "1.08 x 10^1").correct, "standard form");
  ok(!M.mark(boron, "11").correct && M.mark(boron, "11").detail.near === true, "rounded too far is wrong, with a rounding hint");
  ok(!M.mark(boron, "10.5").correct, "outside tolerance");
  ok(!M.mark(boron, "108").correct && M.mark(boron, "108").detail.powerOfTen === true, "power of ten slip hint");
  ok(!M.mark(boron, "-10.8").correct && M.mark(boron, "-10.8").detail.signSlip === true, "sign slip hint");
  ok(!M.mark(boron, "10.8 g").correct && M.mark(boron, "10.8 g").detail.reason === "unit", "a unit on a number that has none is wrong");
  eq(M.mark(boron, "about eleven").detail.reason, "unparsed", "words are not marked");
  ok(M.mark(boron, "").detail.blank === true, "blank");
  const ga = { kind: "numeric", answer: { value: 40, unit: "%", tolerance: 0.5 } };
  ok(M.mark(ga, "40").correct && M.mark(ga, "40%").correct && M.mark(ga, "40 %").correct && M.mark(ga, "40 percent").correct, "unit typed or left to the answer line");
  ok(M.mark(ga, "40.4").correct && !M.mark(ga, "41").correct, "tolerance edge");
  ok(!M.mark(ga, "0.4").correct && M.mark(ga, "0.4").detail.percentSlip === true, "0.4 for 40% gets a hint");
  ok(!M.mark(ga, "40 g").correct && M.mark(ga, "40 g").detail.reason === "unit", "wrong unit");
  const melt = byId["t-2.4-num2"];          // 800 °C
  ok(M.mark(melt, "800").correct && M.mark(melt, "800 °C").correct && M.mark(melt, "800 C").correct && M.mark(melt, "800 degrees C").correct && M.mark(melt, "8.0 x 10^2").correct, "degrees Celsius spellings");
  ok(!M.mark(melt, "800 K").correct && !M.mark(melt, "801").correct, "kelvin and 801 are wrong");
  const q = { kind: "numeric", answer: { value: 0.25, unit: "mol/dm3", tolerance: 0.005 }, units: ["M"], askUnit: true };
  ok(M.mark(q, "0.25 mol/dm3").correct && M.mark(q, "0.25 mol dm-3").correct && M.mark(q, "0.25 mol/dm³").correct && M.mark(q, "0.25 mol per dm^3").correct && M.mark(q, "0.25 M").correct && M.mark(q, "1/4 mol/dm3").correct, "unit spellings");
  eq(M.mark(q, "0.25").detail.reason, "unit-missing", "unit must be typed when askUnit is set");
  ok(!M.mark(q, "0.25 mol").correct && !M.mark(q, "250 mol/dm3").correct, "wrong unit, wrong value");
  const big = { kind: "numeric", answer: { value: 6.02e23, unit: "", tolerance: 0.01e23 } };
  ok(M.mark(big, "6.02x10^23").correct && M.mark(big, "6.02e23").correct && M.mark(big, "6.02 × 10²³").correct && !M.mark(big, "6.02x10^22").correct, "Avogadro-sized answers");
  ok(M.sameUnit("g/mol", "g mol-1") && M.sameUnit("dm3", "litres") && M.sameUnit("kJ/mol", "KJ mol^-1") && !M.sameUnit("g", "kg") && !M.sameUnit("cm3", "dm3"), "unit comparison");
});

group("marking: short answers", () => {
  const q = byId["t-2.4-short1"];
  let r = M.mark(q, "The ions are free to move and carry the charge.");
  ok(r.correct && r.score === 2 && r.max === 2, "full marks");
  r = M.mark(q, "IONS MOVING!!! carrying current");
  ok(r.correct, "case, punctuation, word endings and alternatives");
  r = M.mark(q, "The ions can move.");
  ok(!r.correct && r.score === 1 && M.outcome(r) === "partly", "one of two marks is partly right");
  eq(r.detail.points.map((p) => p.got), [true, false], "detail says which line was made");
  r = M.mark(q, "The particles can flow.");
  ok(r.score === 1 && r.detail.points.some((p) => p.by === "accept"), "accept list earns a mark");
  const twice = Object.assign({}, q, { accept: ["mobile ions"] });
  eq(M.mark(twice, "It has mobile ions.").score, 1, "an accept phrase does not pay twice for a line the keywords already gave");
  eq(M.mark(byId["chem-1.1-q03-a"], "ice has a fixed shape and cannot flow").score >= 1, true, "library question with a max and several lines");
  r = M.mark(q, "The electrons move and the ions move and carry charge.");
  ok(r.score === 1 && r.detail.rejects.length === 1, "a rejected idea cancels a mark");
  r = M.mark(q, "There are no free electrons; the ions move and carry the charge.");
  ok(r.correct && r.detail.rejects.length === 0, "a rejected phrase after 'no' is not punished");
  r = M.mark(q, "The ions are not free to move, and nothing carries the charge.");
  eq(r.score, 1, "a keyword that the answer denies does not count");
  ok(M.mark(q, "Ions do not vibrate in place, they move about and carry charge.").correct, "a denial stops at the comma");
  const deny = { kind: "short", marks: 1, scheme: [{ text: "ions cannot move", keywords: ["ion", "cannot move|not free|fixed"] }] };
  ok(M.mark(deny, "the ions can't move").correct && M.mark(deny, "ions are not free").correct && !M.mark(deny, "the ions move").correct, "a keyword that is itself a denial is matched as written");
  r = M.mark(q, "Because it is hot.");
  ok(r.score === 0 && M.outcome(r) === "wrong" && r.detail.canOverrule, "nothing right, can overrule");
  ok(M.mark(q, "  ").detail.blank && !M.mark(q, " ").detail.canOverrule, "blank cannot be overruled");
  const over = M.selfMark(q, r, [0, 1]);
  ok(over.correct && over.score === 2 && over.detail.overruled, "overrule with both lines ticked");
  eq(M.selfMark(q, M.mark(q, "The ions can move."), []).score, 1, "overrule keeps marks already given");
  const lib = byId["chem-2.4-q05-b"];       // library keywords: electrostatic, oppositely charged / energy
  ok(M.mark(lib, "Strong electrostatic attraction between oppositely charged ions needs a lot of energy to overcome.").correct, "library mark scheme, full");
  r = M.mark(lib, "The intermolecular forces are strong and need lots of energy.");
  ok(r.score === 0 && r.detail.rejects.length === 1, "library reject list");
  const auto = byId["chem-2.4-q06"];        // no keywords in the library: made from the text
  ok(M.mark(auto, "In the solid the ions are held in fixed positions. When molten the ions are free to move.").correct, "made-up keywords, full");
  ok(M.mark(auto, "ions cannot move in a solid but they are free to move in a liquid").correct, "an alternative after a slash");
  r = M.mark(auto, "The electrons move when it is molten.");
  ok(!r.correct && r.score === 0, "the classic wrong answer gets nothing");
  eq(M.stem("electrons"), M.stem("electron"), "stem plural"); eq(M.stem("moving"), M.stem("moves"), "stem verb");
  eq(M.stem("delocalized"), M.stem("delocalised"), "stem -ize"); eq(M.stem("attraction"), M.stem("attracts"), "stem -ion");
  eq(M.words("The Mg2+ ions in non-metals: 2,8,8"), ["mg2+", "ions", "non", "metals", "2,8,8"], "words keep formulas and configurations");
  ok(M.hasPhrase("oppositely-charged ions attract", "oppositely charged"), "phrase match across a hyphen");
});

group("marking: order and match", () => {
  const o = byId["t-2.4-order1"];
  let r = M.mark(o, [0, 1, 2, 3]); ok(r.correct && r.score === 4 && r.max === 4, "order right");
  r = M.mark(o, [0, 2, 1, 3]); ok(!r.correct && r.score === 2 && M.outcome(r) === "partly", "one swap is partly right");
  eq(r.detail.placed, [true, false, false, true], "order detail");
  r = M.mark(o, [3, 2, 1, 0]); ok(r.score === 0 && M.outcome(r) === "wrong", "reversed is wrong");
  ok(M.mark(o, [0, 1, 2]).detail.blank && M.mark(o, [0, 0, 1, 2]).detail.blank && M.mark(o, null).detail.blank, "not an arrangement is blank");
  const m = byId["t-2.4-match1"];
  r = M.mark(m, [0, 1, 2, 3]); ok(r.correct && r.max === 4, "match right");
  r = M.mark(m, [1, 0, 2, 3]); ok(r.score === 2 && M.outcome(r) === "partly", "two of four pairs is partly right");
  r = M.mark(m, [1, 0, 3, 2]); ok(r.score === 0 && M.outcome(r) === "wrong", "no pairs right");
  ok(M.mark(m, [0, 1, null, 3]).detail.blank, "unfinished match is blank");
  eq(M.outcome({ correct: false, score: 1, max: 3, detail: {} }), "wrong", "one of three is wrong");
  eq(M.outcome({ correct: false, score: 2, max: 3, detail: {} }), "partly", "two of three is partly");
});

/* ------------------------------------------------------------------ battles --------------- */
function freshPlayer(over) { return Object.assign({ tier: "extended", supplement: true, mastery: {}, due: [], history: {}, pages: {}, effect: null }, over || {}); }
function rightAnswer(q) {
  switch (q.kind) {
    case "mcq": case "setstraight": case "spot": return q.answer;
    case "numeric": return String(q.answer.value);
    case "short": return q.scheme.map((s) => (s.keywords || (s.alts && s.alts[0]) || []).map((k) => k.split("|")[0]).join(" ")).join(" ") ;
    case "order": return q.items.map((_, i) => i);
    case "match": return q.pairs.map((_, i) => i);
  }
}
function wrongAnswer(q) {
  switch (q.kind) {
    case "mcq": case "setstraight": case "spot": return (q.answer + 1) % (q.options || q.lines).length;
    case "numeric": return "123456";
    case "short": return "because of reasons";
    case "order": return q.items.map((_, i) => q.items.length - 1 - i);
    case "match": return q.pairs.map((_, i) => (i + 1) % q.pairs.length);
  }
}
/* Submit, and if the answer is a short one that could still be overruled, commit it as marked.
   The result keeps the first call's events in front of the second's. */
function answer(b, response) {
  const s = B.submitAnswer(b, response);
  if (!s.pending) return s;
  const c = B.confirm(b, s.resultId, { overruled: false });
  return Object.assign({}, c, { events: s.events.concat(c.events), wasPending: true });
}
/* Plays a whole fight. choose(moves, b) picks a move; decide(q, n) says whether to answer right. */
function playOut(b, decide, choose) {
  const trace = [], events = [];
  let guard = 0;
  while (!B.isOver(b) && guard++ < 300) {
    const ms = B.moves(b).filter((m) => m.available);
    if (!ms.length) throw new Error("no move available on turn " + b.turn);
    const m = choose ? choose(ms, b) : ms.find((x) => x.id === "setstraight") || ms[0];
    const c = B.chooseMove(b, m.id, m.targets[0]);
    if (!c.ok) throw new Error("chooseMove: " + c.error);
    const nq = B.nextQuestion(b), q = nq.question;
    const right = decide(q, trace.length, nq);
    const s = answer(b, right ? rightAnswer(q) : wrongAnswer(q));
    if (!s.ok) throw new Error("submitAnswer: " + s.error + " for " + q.id);
    const e = B.enemyTurn(b);
    trace.push({ id: q.id, kind: q.kind, move: m.id, outcome: s.outcome, comeback: nq.comeback, tier: q.tier, stop: q.stop, part: nq.part });
    events.push(...c.events, ...s.events, ...e.events);
  }
  return { trace, events, result: B.result(b) };
}

group("battle: a stop fight won", () => {
  const b = B.create({ kind: "stop", stop: "2.4" }, freshPlayer(), Q, B.rng(42));
  eq([b.rotes.length, b.rotes[0].hold, b.footing, b.phase], [2, 8, 12, "choose"], "two Rotes at Hold 8, Footing 12");
  ok(b.rotes.every((r) => r.point && r.point.startsWith("2.4.") && typeof r.sentence === "string"), "each Rote sits on a point and has a sentence");
  const mv = B.moves(b);
  eq(mv.map((m) => m.id), ["ask", "work", "explain", "setstraight"], "four moves");
  ok(mv[0].available && mv[1].available && mv[2].available, "ask, work it out and explain are open");
  ok(!mv[3].available && mv[3].reason === "not-low" && mv[3].reasonText.length > 0, "set straight is greyed until a Rote is low");
  ok(B.submitAnswer(b, 0).ok === false && B.enemyTurn(b).ok === false && B.enemyTurn(b).events.length === 0, "cannot answer or recite before choosing");
  const game = playOut(b, () => true);
  ok(game.result.won && b.phase === "over" && b.won === true, "all right answers win");
  ok(game.trace.length >= 3 && game.trace.length <= 8, "takes 3 to 8 questions when nothing is missed (" + game.trace.length + ")");
  ok(new Set(game.trace.map((t) => t.id)).size === game.trace.length, "no question twice");
  ok(game.trace.every((t) => t.stop === "2.4"), "only this stop's questions");
  ok(game.events.some((e) => e.type === "unfold") && game.events[game.events.length - 1].type === "won", "unfold and won events");
  ok(game.events.every((e) => typeof e.type === "string"), "events are plain objects with a type");
  ok(game.result.pages.length >= 2 && game.result.pages.every((p) => p.startsWith("2.4.")), "pages for the stop");
  ok(game.result.wrong === 0 && game.result.missed.length === 0 && game.result.right === game.trace.length, "result counts");
  ok(game.trace.some((t) => t.move === "setstraight"), "set straight was used once a Rote was low");
  const again = playOut(B.create({ kind: "stop", stop: "2.4" }, freshPlayer(), Q, B.rng(42)), () => true);
  eq(again.trace.map((t) => t.id), game.trace.map((t) => t.id), "same seed, same fight");
  const other = playOut(B.create({ kind: "stop", stop: "2.4" }, freshPlayer(), Q, B.rng(43)), () => true);
  ok(JSON.stringify(other.trace) !== JSON.stringify(game.trace) || JSON.stringify(other.events) !== JSON.stringify(game.events), "another seed, another fight");
});

group("battle: damage and reciting", () => {
  const b = B.create({ kind: "stop", stop: "2.4" }, freshPlayer(), Q, B.rng(7));
  B.chooseMove(b, "ask", 0);
  let s = answer(b, rightAnswer(B.nextQuestion(b).question));
  eq([s.outcome, b.rotes[0].hold, b.rotes[1].hold], ["right", 6, 8], "Ask takes 2 Hold from one Rote");
  let e = B.enemyTurn(b);
  eq([b.footing, e.events.filter((x) => x.type === "recite").length], [11, 1], "the Rote that was not hit recites for 1");
  B.chooseMove(b, "work", 1);
  s = answer(b, rightAnswer(B.nextQuestion(b).question));
  eq(b.rotes[1].hold, 4, "Work it out takes 4"); B.enemyTurn(b);
  B.chooseMove(b, "explain", 0);
  s = answer(b, rightAnswer(B.nextQuestion(b).question));
  eq([b.rotes[0].hold, b.rotes[1].hold], [3, 1], "Explain takes 3 from every Rote");
  const before = b.footing; e = B.enemyTurn(b);
  eq(b.footing, before, "nobody recites after Explain lands on all of them");
  const ss = B.moves(b)[3];
  ok(ss.available && ss.targets.length === 2, "set straight opens at Hold 3 or less");
  B.chooseMove(b, "setstraight", 0);
  const nq = B.nextQuestion(b);
  ok(nq.question.kind === "setstraight" && nq.question.wrong === b.rotes[0].sentence, "the Rote's own sentence is the question");
  ok(nq.view.order.length === 4 && nq.view.order.slice().sort().join() === "0,1,2,3", "view gives a shuffled option order");
  s = answer(b, wrongAnswer(nq.question));
  eq([s.outcome, b.rotes[0].hold], ["wrong", 5], "a wrong Set straight gives the Rote 2 Hold back");
  ok(s.events.some((x) => x.type === "explain") && s.events.some((x) => x.type === "requeue") && s.events.some((x) => x.type === "steady"), "explain, requeue and steady events");
  const f = b.footing; e = B.enemyTurn(b);
  eq(b.footing, f - 2, "after a wrong answer both Rotes recite");
});

group("battle: blank and unreadable answers", () => {
  const b = B.create({ kind: "stop", stop: "2.4" }, freshPlayer(), Q, B.rng(3));
  B.chooseMove(b, "work", 0);
  const q = B.nextQuestion(b).question;
  if (q.kind === "numeric") {
    eq(answer(b, "").error, "blank", "blank number"); eq(answer(b, "lots").error, "unparsed", "unreadable number");
  } else { eq(answer(b, null).error, "blank", "blank arrangement"); ok(true, "placeholder to keep the count steady"); }
  eq([b.phase, b.log.length, b.footing], ["question", 0, 12], "nothing happened, the question is still open");
  ok(answer(b, rightAnswer(q)).ok, "the same question can then be answered");
});

group("battle: wrong answers come back", () => {
  const b = B.create({ kind: "stop", stop: "2.4" }, freshPlayer(), Q, B.rng(11));
  let missed = null;
  const game = playOut(b, (q, n) => { if (n === 0) { missed = q.id; return false; } return true; }, (ms) => ms.find((m) => m.id === "ask") || ms[0]);
  eq(game.trace[0].outcome, "wrong", "first answer was wrong");
  const back = game.trace.findIndex((t, i) => i > 0 && t.id === missed);
  eq(back, 3, "the missed question returns after two other questions");
  ok(game.trace[back].comeback === true && game.trace[back].outcome === "right", "it is flagged as a comeback and can be put right");
  eq(game.trace.filter((t) => t.id !== missed).length, new Set(game.trace.filter((t) => t.id !== missed).map((t) => t.id)).size, "nothing else repeats");
  ok(game.result.won && game.result.missed.indexOf(missed) > -1, "the miss is still reported for tomorrow");
  const b2 = B.create({ kind: "stop", stop: "2.4" }, freshPlayer(), Q, B.rng(11));
  B.chooseMove(b2, "ask", 0); answer(b2, wrongAnswer(B.nextQuestion(b2).question)); B.enemyTurn(b2);
  B.chooseMove(b2, "ask", 0); answer(b2, rightAnswer(B.nextQuestion(b2).question)); B.enemyTurn(b2);
  B.chooseMove(b2, "ask", 0); answer(b2, rightAnswer(B.nextQuestion(b2).question)); B.enemyTurn(b2);
  const mv = B.moves(b2);
  ok(mv[0].available && mv[0].comeback && !mv[1].available && mv[1].reason === "comeback" && !mv[2].available, "when the missed one is back, only its move is open");
  const soon = B.create({ kind: "stop", stop: "2.4" }, freshPlayer({ effect: { type: "soon" } }), Q, B.rng(11));
  let m2 = null;
  const g2 = playOut(soon, (q, n) => { if (n === 0) { m2 = q.id; return false; } return true; }, (ms) => ms.find((m) => m.id === "ask") || ms[0]);
  eq(g2.trace.findIndex((t, i) => i > 0 && t.id === m2), 2, "crew effect 'soon' brings it back one question earlier");
});

group("battle: a fight lost", () => {
  const b = B.create({ kind: "stop", stop: "2.4" }, freshPlayer(), Q, B.rng(5));
  const game = playOut(b, () => false);
  ok(!game.result.won && b.won === false && b.footing === 0, "all wrong answers lose");
  eq(game.trace.length, 6, "Footing 12 lasts six wrong answers against two Rotes");
  eq(game.events[game.events.length - 1].type, "lost", "lost event");
  ok(game.result.pages.length === 0 && game.result.missed.length === 3 && game.result.wrong === 6, "no pages, misses reported");
  ok(B.chooseMove(b, "ask", 0).ok === false, "nothing more can be chosen");
  /* guessing: one in four right on multiple choice only */
  let wins = 0;
  for (let i = 0; i < 300; i++) {
    const r = B.rng(1000 + i);
    const g = playOut(B.create({ kind: "stop", stop: "2.4" }, freshPlayer(), Q, r), () => r() < 0.25, (ms) => ms.find((m) => m.id === "ask") || ms[0]);
    if (g.result.won) wins++;
  }
  ok(wins <= 15, "a guesser wins fewer than 1 fight in 20 (" + wins + " of 300)");
});

group("battle: tier", () => {
  for (let seed = 1; seed <= 25; seed++) {
    const b = B.create({ kind: "stop", stop: "2.4" }, freshPlayer({ tier: "core", supplement: false }), Q, B.rng(seed));
    const g = playOut(b, (q, n) => n % 3 !== 0);
    if (!g.trace.every((t) => t.tier === "core")) { ok(false, "core player met a supplement question, seed " + seed); return; }
    if (!b.rotes.every((r) => LW.data.lessons.pages[r.point].tier === "core")) { ok(false, "core player's Rote sat on a supplement point"); return; }
  }
  ok(true, "a Core player never meets a supplement question in 25 fights");
  const side = B.create({ kind: "stop", stop: "2.7" }, freshPlayer({ tier: "core", supplement: false }), Q, B.rng(1));
  eq(side.error, "no-questions", "a supplement-only stop has nothing for a Core player");
  const opted = B.create({ kind: "stop", stop: "2.7", allowSupplement: true }, freshPlayer({ tier: "core", supplement: false }), Q, B.rng(1));
  ok(!opted.error && playOut(opted, () => true).result.won, "unless they choose the side path");
  const ext = B.create({ kind: "stop", stop: "2.4" }, freshPlayer(), Q, B.rng(2));
  ok(ext.pool.some((q) => q.tier === "supplement"), "an Extended player's pool includes supplement questions");
});

group("battle: picking favours due and weak", () => {
  const due = "t-2.4-ask3";
  const b = B.create({ kind: "stop", stop: "2.4" }, freshPlayer({ due: [due] }), Q, B.rng(9));
  B.chooseMove(b, "ask", 0);
  eq(B.nextQuestion(b).question.id, due, "a due question is asked first");
  const strong = {}; LW.data.lessons.stops["2.4"].points.forEach((p) => { strong[p.id] = 4; }); strong["2.4.2"] = 0;
  let weakFirst = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const b2 = B.create({ kind: "stop", stop: "2.4" }, freshPlayer({ mastery: strong }), Q, B.rng(seed));
    B.chooseMove(b2, "ask", 0);
    if (B.nextQuestion(b2).question.points.indexOf("2.4.2") > -1) weakFirst++;
  }
  eq(weakFirst, 20, "the weakest point is asked first every time");
});

group("battle: a short answer waits for the player's decision", () => {
  const b = B.create({ kind: "stop", stop: "2.4" }, freshPlayer(), Q, B.rng(4));
  B.chooseMove(b, "explain", 0);
  const q = B.nextQuestion(b).question;
  const s = B.submitAnswer(b, "because of reasons");
  ok(s.ok && s.pending === true && s.outcome === "wrong" && s.canOverrule && typeof s.resultId === "string", "a wrong Explain comes back pending, with an id");
  ok(s.record === null, "a pending result carries nothing to record");
  eq(s.events.map((e) => e.type), ["wrong", "explain"], "pending events: the provisional mark and the explanation, nothing else");
  eq([b.phase, b.rotes[0].hold, b.rotes[1].hold, b.log.length, b.requeue.length, b.footing], ["pending", 8, 8, 0, 0, 12], "nothing has happened to the fight yet");
  eq([B.enemyTurn(b).ok, B.enemyTurn(b).error, b.footing], [false, "pending", 12], "the Rotes cannot recite while it is pending");
  eq(B.submitAnswer(b, "again").error, "pending", "and it cannot be answered twice");
  ok(B.moves(b).every((m) => !m.available) && B.chooseMove(b, "ask", 0).ok === false, "no move can be chosen");
  eq(B.confirm(b, "r999", { overruled: false }).error, "result", "confirm needs the right id");
  const o = B.confirm(b, s.resultId, { overruled: true, ticked: q.scheme.map((_, i) => i) });
  eq([o.ok, o.pending, o.outcome, o.overruled, b.rotes[0].hold, b.rotes[1].hold], [true, false, "right", true, 5, 5], "confirm with ticks lands the hit on every Rote");
  eq(o.events.slice(0, 2).map((e) => e.type), ["overruled", "right"], "events say it was overruled, then right");
  ok(b.requeue.length === 0 && b.log[0].overruled && b.log[0].outcome === "right", "no requeue, log says overruled");
  ok(o.record && o.record.overruled === true && o.record.fight === "stop" && o.record.move === "explain" && o.record.done === false, "the committed result carries what the save needs");
  ok(B.confirm(b, s.resultId, { overruled: true, ticked: [0] }).ok === false && B.overrule(b, [0]).ok === false, "only once");
  const f = b.footing; B.enemyTurn(b); eq(b.footing, f, "and the Rotes stay quiet");
  /* left as marked */
  B.chooseMove(b, "explain", 0);
  const s2 = B.submitAnswer(b, "because of reasons");
  const o2 = B.confirm(b, s2.resultId, { overruled: false });
  eq([s2.pending, o2.outcome, o2.overruled, o2.record.overruled, b.requeue.length], [true, "wrong", false, false, 1], "confirm without an overrule commits the mark as it stood");
  ok(o2.events.some((e) => e.type === "miss") && o2.events.some((e) => e.type === "requeue") && !o2.events.some((e) => e.type === "explain"), "miss and requeue now; the explanation was already shown");
  B.enemyTurn(b);
  /* ticks that change nothing are not an overrule */
  const b3 = B.create({ kind: "stop", stop: "2.4" }, freshPlayer(), Q, B.rng(4));
  B.chooseMove(b3, "explain", 0);
  const s3 = B.submitAnswer(b3, "because of reasons"), o3 = B.confirm(b3, s3.resultId, { overruled: true, ticked: [] });
  eq([o3.outcome, o3.overruled, b3.log[0].overruled], ["wrong", false, false], "an overrule with nothing ticked changes nothing and is not counted");
  /* the short form, and a partly lifted to right */
  const b4 = B.create({ kind: "stop", stop: "2.4" }, freshPlayer(), [byId["t-2.4-short1"], byId["t-2.4-slip1"], byId["t-2.4-ask1"]], B.rng(4));
  B.chooseMove(b4, "explain", 0);
  const s4 = B.submitAnswer(b4, "The ions move.");
  eq([s4.pending, s4.outcome, s4.result.score], [true, "partly", 1], "half marks is pending too");
  const o4 = B.overrule(b4, [1]);
  eq([o4.ok, o4.outcome, o4.result.score, o4.overruled], [true, "right", 2, true], "overrule(b, ticked) is confirm with overruled: true");
  /* answers that are never pending */
  const b5 = B.create({ kind: "stop", stop: "2.4" }, freshPlayer(), Q, B.rng(4));
  B.chooseMove(b5, "explain", 0);
  const s5 = B.submitAnswer(b5, rightAnswer(B.nextQuestion(b5).question));
  ok(s5.pending === false && s5.outcome === "right" && s5.record && !s5.canOverrule, "a short answer with full marks is committed at once");
  B.enemyTurn(b5); B.chooseMove(b5, "ask", 0);
  const s6 = B.submitAnswer(b5, wrongAnswer(B.nextQuestion(b5).question));
  ok(s6.pending === false && !s6.canOverrule && s6.record && B.overrule(b5, [0]).ok === false && B.confirm(b5, s6.resultId, {}).ok === false, "multiple choice is committed at once and cannot be overruled");
  B.enemyTurn(b5); B.chooseMove(b5, "explain", 0);
  eq(B.submitAnswer(b5, "   ").error, "blank", "a blank short answer is not an attempt and is not pending");
  /* the save refuses a pending result */
  const store = fakeStorage(), w = makeWindow(store, null, dataFiles), L = w.LW, S = L.state; S._reset(store, clockAt("2026-12-12"));
  S.startSlot(0, { boat: "b", tier: "extended" });
  const b6 = L.battle.create({ kind: "stop", stop: "2.4" }, S.playerForBattle(), [byId["t-2.4-short1"], byId["t-2.4-slip1"], byId["t-2.4-ask1"]], L.battle.rng(4));
  L.battle.chooseMove(b6, "explain", 0);
  const p6 = L.battle.submitAnswer(b6, "because of reasons"), r6 = S.recordAnswer(p6);
  eq([r6.ok, r6.error, S.stats().wrong, S.history("t-2.4-short1"), S.dueLater().length], [false, "pending", 0, null, 0], "recordAnswer(pending result) records nothing and says why");
  const c6 = L.battle.confirm(b6, p6.resultId, { overruled: true, ticked: [0, 1] }), r6b = S.recordAnswer(c6);
  eq([r6b.ok, r6b.crumbs, S.stats().right, S.stats().wrong, S.stats().overrules], [true, 2, 1, 0, 1], "the confirmed result is recorded once, as right, and counted as an overrule");
  eq([S.recordAnswer(c6).error, S.stats().right], ["recorded", 1], "recording the same result twice is refused");
  const b7 = L.battle.create({ kind: "stop", stop: "2.4" }, S.playerForBattle(), Q, L.battle.rng(4));
  L.battle.chooseMove(b7, "explain", 0);
  eq([S.recordAnswer(L.battle.submitAnswer(b7, "")).error, S.recordAnswer(L.battle.enemyTurn(b7)).error, S.stats().wrong], ["nothing", "nothing", 0], "a blank answer or a refused call gives nothing to record");
});

group("battle: crew effects", () => {
  const sh = B.create({ kind: "stop", stop: "2.4" }, freshPlayer({ effect: { type: "shield" } }), Q, B.rng(6));
  B.chooseMove(sh, "ask", 0); answer(sh, wrongAnswer(B.nextQuestion(sh).question));
  let e = B.enemyTurn(sh);
  ok(sh.footing === 12 && e.events.some((x) => x.type === "shield"), "shield soaks up the first loss after a wrong answer");
  B.chooseMove(sh, "ask", 0); answer(sh, wrongAnswer(B.nextQuestion(sh).question)); B.enemyTurn(sh);
  eq(sh.footing, 10, "but only once");
  const fh = B.create({ kind: "stop", stop: "2.4" }, freshPlayer({ effect: { type: "first-hit" } }), Q, B.rng(6));
  B.chooseMove(fh, "ask", 0); answer(fh, rightAnswer(B.nextQuestion(fh).question)); B.enemyTurn(fh);
  B.chooseMove(fh, "ask", 0); answer(fh, rightAnswer(B.nextQuestion(fh).question));
  eq(fh.rotes[0].hold, 2, "first-hit adds 2 to the first right answer only");
  eq(B.create({ kind: "stop", stop: "2.4" }, freshPlayer({ effect: { type: "steady" } }), Q, B.rng(6)).footing, 14, "steady starts with 2 more Footing");
  const tag = B.create({ kind: "stop", stop: "2.4" }, freshPlayer({ effect: { type: "lesson-tag" } }), Q, B.rng(6));
  B.chooseMove(tag, "ask", 0); ok(B.nextQuestion(tag).view.showSource === true, "lesson-tag sets showSource");
  const none = B.create({ kind: "stop", stop: "2.4" }, freshPlayer({ effect: { type: "remove-an-option" } }), Q, B.rng(6));
  ok(none.effect === null, "an effect the engine does not know is ignored");
  ok(Object.keys(B.EFFECTS).length === 9 && !Object.keys(B.EFFECTS).some((k) => /option|answer|hint|reveal/.test(k)), "nine effect types, none touch the answer");
  const gl = playOut(B.create({ kind: "stop", stop: "2.4" }, freshPlayer({ effect: { type: "glean" } }), Q, B.rng(6)), () => true);
  eq(gl.result.bonusCrumbs, 2, "glean reports 2 bonus crumbs on a win");
});

group("battle: stop with thin content", () => {
  const thin = Q.filter((q) => q.src === "library");
  const b = B.create({ kind: "stop", stop: "2.7" }, freshPlayer(), thin, B.rng(8));
  const mv = B.moves(b);
  ok(!mv[1].available && mv[1].reason === "none" && !mv[3].available && mv[3].reason === "none", "moves with no questions are greyed with reason 'none'");
  ok(b.rotes.every((r) => r.sentence === null), "no slip, no sentence: the UI falls back to story lines");
  const g = playOut(b, (q, n) => n % 2 === 1);
  ok(g.result.won || g.result.footing === 0, "the fight still ends");
  ok(g.events.some((x) => x.type === "reshuffle") || g.trace.length <= thin.filter((q) => q.stop === "2.7" && q.solo !== false).length + g.result.wrong, "a small pool is reused rather than stalling");
  const only = [byId["t-1.1-slip1"]];
  const s = B.create({ kind: "stop", stop: "1.1", rotes: 1 }, freshPlayer(), only, B.rng(1));
  ok(B.moves(s)[3].available, "a stop with nothing but slips lets Set straight work at any Hold");
  ok(playOut(s, () => true).result.won, "and can be won");
  eq(B.create({ kind: "stop", stop: "2.4" }, freshPlayer(), [], B.rng(1)).error, "no-questions", "an empty pool is an error, not a crash");
  const tut = B.create({ kind: "tutorial", stop: "1.1" }, freshPlayer(), Q, B.rng(1));
  eq([tut.rotes.length, tut.rotes[0].hold], [1, 5], "tutorial: one Rote at Hold 5");
  const tut2 = B.create({ kind: "tutorial", stop: "1.1", slips: ["t-1.1-slip1"] }, freshPlayer(), Q, B.rng(1));
  eq(tut2.rotes[0].sentence, "Solid particles are still.", "the story can name the Rote's sentence");
  B.chooseMove(tut2, "ask", 0); answer(tut2, rightAnswer(B.nextQuestion(tut2).question)); B.enemyTurn(tut2);
  ok(B.moves(tut2)[3].available, "tutorial: one Ask, then Set straight is open");
  B.chooseMove(tut2, "setstraight", 0); const tq = B.nextQuestion(tut2).question;
  ok(tq.id === "t-1.1-slip1" && answer(tut2, tq.answer).ok && tut2.won === true, "and one Set straight ends it");
  const three = B.create({ kind: "stop", stop: "2.4", rotes: 3 }, freshPlayer(), Q, B.rng(1));
  eq([three.rotes.length, three.rotes[0].hold], [3, 5], "three Rotes hold 5 each");
});

group("battle: strays", () => {
  const ids = ["t-2.4-ask1", "chem-2.3-q03", "t-2.4-slip2", "t-1.1-ask1"];
  const b = B.create({ kind: "strays", ids }, freshPlayer({ due: ids }), Q, B.rng(1));
  eq([b.rotes.length, b.rotes[0].hold], [4, 1], "one stray per due question");
  const mv = B.moves(b);
  ok(mv[0].available && !mv[1].available && mv[1].reason === "stray", "the stray decides the move");
  const g = playOut(b, (q, n) => n !== 0, (ms) => ms[0]);
  ok(g.result.won, "won");
  eq(g.trace.map((t) => t.id), ["t-2.4-ask1", "chem-2.3-q03", "t-2.4-slip2", "t-1.1-ask1", "t-2.4-ask1"], "a missed stray goes to the back and returns");
  eq(g.result.footing, 11, "only a wrong answer costs Footing in a stray round");
  eq(B.create({ kind: "strays", ids: [] }, freshPlayer(), Q, B.rng(1)).error, "no-questions", "no strays, no fight");
  const many = Q.filter((q) => q.stop === "2.4").map((q) => q.id);
  eq(B.create({ kind: "strays", ids: many }, freshPlayer(), Q, B.rng(1)).rotes.length, 5, "at most five strays in a round");
});

group("battle: a Chorus", () => {
  const spec = { kind: "chorus", district: "d1", stops: ["1.1", "1.2"], small: true };
  const b = B.create(spec, freshPlayer(), Q, B.rng(21));
  eq(b.chorus.phases.map((p) => p.type), ["round", "refrain", "last"], "three phases");
  eq([b.rotes.length, b.rotes[0].hold, b.chorus.phases[1].hold], [1, 6, 2], "small Chorus: Hold 6, refrain of 2");
  const lastPhase = b.chorus.phases[2];
  ok(byId[lastPhase.parts[0]].group === lastPhase.group && lastPhase.parts.length >= 2, "the last sheet is one structured question");
  const g = playOut(b, (q, n) => n !== 1, (ms) => ms[0]);
  ok(g.result.won, "won");
  const phases = g.events.filter((e) => e.type === "phase").map((e) => e.phase);
  eq(phases, ["refrain", "last"], "phase events in order");
  const partTurns = g.trace.filter((t) => t.part);
  eq(partTurns.map((t) => byId[t.id].part), lastPhase.parts.map((id) => byId[id].part), "parts come one per turn, in order");
  ok(g.trace.filter((t) => !t.part).every((t) => byId[t.id].group !== lastPhase.group), "the last sheet's parts are not used earlier");
  ok(new Set(g.trace.filter((t) => !t.part).map((t) => t.stop)).size === 2, "questions come from every stop in the district");
  ok(g.trace.filter((t) => !t.part && byId[t.id].kind !== "setstraight" && byId[t.id].kind !== "spot").length >= 2, "the round asks ordinary questions");
  eq(g.result.footing, 12, "one wrong answer costs 2, and each new phase gives up to 3 back");
  /* the district can name its last sheet */
  const namedSpec = { kind: "chorus", district: "d2", stops: ["2.4"], last: ["t-2.4-ask4", "t-2.4-short1"], lastCore: ["t-2.4-ask1", "t-2.4-spot1", "t-2.4-num1"] };
  eq(B.create(namedSpec, freshPlayer(), Q, B.rng(1)).chorus.phases.slice(-1)[0].parts, ["t-2.4-ask4", "t-2.4-short1"], "a named last sheet is used");
  const coreNamed = B.create(namedSpec, freshPlayer({ tier: "core", supplement: false }), Q, B.rng(1));
  eq(coreNamed.chorus.phases.slice(-1)[0].parts, ["t-2.4-ask1", "t-2.4-spot1", "t-2.4-num1"], "a Core player gets the core list");
  const gn = playOut(coreNamed, () => true, (ms) => ms[0]);
  eq(gn.trace.filter((t) => t.part).map((t) => t.move), ["ask", "setstraight", "work"], "each part is answered with its own kind's move");
  eq(B.create({ kind: "chorus", district: "d1", stops: ["1.1", "1.2"], small: true, last: "chem-1.1-q03" }, freshPlayer(), Q, B.rng(3)).chorus.phases.slice(-1)[0].parts,
     ["chem-1.1-q03-a", "chem-1.1-q03-b", "chem-1.1-q03-c"], "a structured question can be named by its id");
  /* a wrong part is asked again straight away */
  const b2 = B.create(spec, freshPlayer(), Q, B.rng(21));
  let firstPart = true;
  const g2 = playOut(b2, (q, n, nq) => { if (nq.part && firstPart) { firstPart = false; return false; } return true; }, (ms) => ms[0]);
  const pt = g2.trace.filter((t) => t.part);
  ok(pt[0].id === pt[1].id && pt[0].outcome === "wrong" && pt[1].outcome === "right", "a wrong part is asked again before the next one");
  /* full Chorus over topic 2 */
  const st7 = ["2.1", "2.2", "2.3", "2.4", "2.5", "2.6", "2.7"];
  const big = B.create({ kind: "chorus", district: "d2", stops: st7 }, freshPlayer(), Q, B.rng(5));
  eq(big.rotes[0].hold, 12, "full Chorus: Hold 12 in the round");
  const g3 = playOut(big, () => true, (ms) => ms.find((m) => m.id === "ask") || ms[0]);
  ok(g3.result.won && new Set(g3.trace.map((t) => t.stop)).size >= 5, "an all-Ask round walks through at least five stops");
  const lose = playOut(B.create({ kind: "chorus", district: "d2", stops: st7 }, freshPlayer(), Q, B.rng(5)), () => false);
  ok(!lose.result.won && lose.trace.length === 6, "six wrong answers lose to a Chorus");
  const core = B.create({ kind: "chorus", district: "d2", stops: st7 }, freshPlayer({ tier: "core", supplement: false }), Q, B.rng(5));
  const g4 = playOut(core, () => true);
  ok(g4.result.won && g4.trace.every((t) => t.tier === "core"), "a Core player's Chorus is all core, last sheet included");
});

/* ------------------------------------------------------------------ state ----------------- */
group("state: slots and saving", () => {
  const store = fakeStorage(), clock = clockAt("2026-12-12");
  const w = makeWindow(store, null, dataFiles), S = w.LW.state;
  S._reset(store, clock);
  ok(!S.hasSlot() && S.slots().length === 4 && S.slots().every((s) => s.empty), "four empty slots");
  ok(S.startSlot(1, { boat: "plain-jane", year: 10, tier: "extended" }) && S.hasSlot(), "start a slot");
  eq(S.profile(), { boat: "plain-jane", year: 10, tier: "extended", supplement: true }, "profile");
  const saved = JSON.parse(store.data["syllabite.lowwater.v1"]);
  eq([saved.v, saved.active, saved.slots.length, saved.slots[1].boat, saved.slots[0]], [1, 1, 4, "plain-jane", null], "saved shape");
  S.own("oilskin-hat"); S.own("sea-glass-green", 3); S.wear("hat", "oilskin-hat"); S.wear("crew", "mudskipper");
  S.setFlag("met-tam", true); S.count("quest.fights"); S.count("quest.fights", 2); S.setSetting("sound", true);
  const w2 = makeWindow(store, null, dataFiles), S2 = w2.LW.state; S2._reset(store, clock);
  ok(S2.hasSlot() && S2.owns("oilskin-hat") && !S2.owns("sou-wester") && S2.ownedCount("sea-glass-green") === 3, "owned things survive a reload");
  eq([S2.worn("hat"), S2.worn("crew"), S2.worn("coat"), S2.getFlag("met-tam"), S2.getFlag("nope", "x"), S2.counter("quest.fights"), S2.setting("sound")],
     ["oilskin-hat", "mudskipper", null, true, "x", 3, true], "worn, flags, counters and settings survive a reload");
  S2.disown("oilskin-hat"); ok(!S2.owns("oilskin-hat") && S2.worn("hat") === null, "disown also takes it off");
  S2.startSlot(0, { boat: "second-best", tier: "core" });
  eq(S2.profile().supplement, false, "core slot has no supplement"); S2.setProfile({ supp: true }); eq(S2.profile().supplement, true, "until they opt in");
  ok(!S2.owns("sea-glass-green"), "slots do not share belongings");
  ok(S2.useSlot(1) && S2.owns("sea-glass-green") && !S2.useSlot(3), "switch back; an empty slot cannot be used");
  S2.clearSlot(0); ok(S2.slots()[0].empty && S2.hasSlot(), "clearing another slot keeps the active one");
});

group("state: wallet leaves the front page alone", () => {
  const front = { v: 1, crumbs: 40, subjects: ["chemistry"], lamp: "dark", mat: "blotter", owned: ["highlighter", "blotter"], placed: [{ id: "x", at: 3 }],
    seen: { "chem-1.1-q01": "r", "phys-1.1-q01": "w" }, right: 7, answered: 11, fixed: 2, rounds: 3, dailies: 1, perfect: 1, bought: 1,
    days: ["2026-12-10"], best: 4, early: true, late: false, daily: { date: "2026-12-10", ids: ["a"], i: 1, score: 1, done: false },
    badges: { "first-round": "2026-12-10" }, fid: "abc", name: "kopi", friends: [{ fid: "z" }] };
  const store = fakeStorage({ "syllabite.v1": JSON.stringify(front) }), clock = clockAt("2026-12-12");
  const w = makeWindow(store, null, dataFiles), S = w.LW.state; S._reset(store, clock);
  S.startSlot(0, { boat: "b", tier: "extended" });
  eq(S.crumbs(), 40, "reads the shared wallet");
  eq(S.addCrumbs(10).paid, 10, "add"); ok(S.spend(30) && !S.spend(500), "spend, and refuse to overspend"); eq(S.crumbs(), 20, "balance");
  ok(S.badge("lw-first-page") && !S.badge("lw-first-page") && S.badge("dry-feet") && S.hasBadge("lw-dry-feet"), "badges get the lw- prefix and are given once");
  S.recordAnswer(byId["chem-2.4-q01"], "right"); S.recordAnswer(byId["chem-2.4-q02"], "wrong"); S.recordAnswer(byId["chem-2.4-f01"], "right"); S.recordAnswer(byId["t-2.4-ask1"], "right");
  S.recordAnswer({ id: "chem-1.1-q01", stop: "1.1", points: ["1.1.2"], src: "library", kind: "mcq" }, "wrong");
  const after = JSON.parse(store.data["syllabite.v1"]);
  const untouched = ["v", "subjects", "lamp", "mat", "owned", "placed", "fixed", "rounds", "dailies", "perfect", "bought", "best", "early", "late", "daily", "fid", "name", "friends"];
  ok(untouched.every((k) => JSON.stringify(after[k]) === JSON.stringify(front[k])), "every other front-page field is exactly as it was");
  eq(Object.keys(after).sort(), Object.keys(front).sort(), "no fields added or removed");
  eq([after.answered, after.right], [16, 10], "answered and right go up");
  eq(after.days, ["2026-12-10", "2026-12-12"], "today is added to days once");
  eq(after.seen, { "chem-1.1-q01": "r", "phys-1.1-q01": "w", "chem-2.4-q01": "r", "chem-2.4-q02": "w" }, "seen: library questions only, and right is never downgraded");
  eq(after.badges, { "first-round": "2026-12-10", "lw-first-page": "2026-12-12", "lw-dry-feet": "2026-12-12" }, "badges merged");
  eq(after.crumbs, 20 + 2 + 2 + 2, "crumbs: 2 for each right answer");
  /* no front-page save at all yet */
  const s3 = fakeStorage(), w3 = makeWindow(s3, null, dataFiles); w3.LW.state._reset(s3, clock);
  w3.LW.state.addCrumbs(5);
  eq(JSON.parse(s3.data["syllabite.v1"]).crumbs, 5, "creates the wallet if the front page has never been opened");
  /* a front-page save that is not JSON is never overwritten */
  const s4 = fakeStorage({ "syllabite.v1": "{broken" }), w4 = makeWindow(s4, null, dataFiles); w4.LW.state._reset(s4, clock);
  w4.LW.state.addCrumbs(5);
  ok(s4.data["syllabite.v1"] === "{broken" && w4.LW.state.crumbs() === 5, "a broken front-page save is left alone; crumbs kept in memory");
});

group("state: crumbs and the daily cap", () => {
  const store = fakeStorage(), clock = clockAt("2026-12-12");
  const w = makeWindow(store, null, dataFiles), S = w.LW.state; S._reset(store, clock);
  S.startSlot(0, { boat: "b", tier: "extended" });
  const q = byId["t-2.4-ask1"];
  eq(S.recordAnswer(q, "right").crumbs, 2, "2 crumbs for a right answer");
  eq(S.recordAnswer(q, "right").crumbs, 0, "nothing for the same question again today");
  eq(S.recordAnswer(byId["t-2.4-short1"], "partly").crumbs, 1, "1 crumb for partly right");
  eq(S.recordAnswer(byId["t-2.4-ask2"], "wrong").crumbs, 0, "nothing for a wrong answer");
  eq(S.capLeft(), 117, "cap counts down");
  let total = 3;
  for (let i = 0; i < 80; i++) total += S.recordAnswer({ id: "fake-" + i, stop: "2.4", points: [], src: "pack", kind: "mcq" }, "right").crumbs;
  eq([total, S.capLeft(), S.crumbs()], [120, 0, 120], "the cap stops play earnings at 120 a day");
  const capped = S.recordAnswer({ id: "fake-x", stop: "2.4", points: [], src: "pack", kind: "mcq" }, "right");
  ok(capped.crumbs === 0 && capped.capped === true, "after the cap an answer says it was capped");
  eq(S.finishBattle({ kind: "stop", stop: "2.4", won: true, pages: ["2.4.1"] }).crumbs, 10, "first clear pays 10 even over the cap; the win bonus is capped");
  eq(S.addCrumbs(7).paid, 7, "uncapped payments (quests, first clears) still go through");
  clock.box.date = "2026-12-13";
  eq(S.capLeft(), 120, "the cap resets next day");
  eq(S.recordAnswer(q, "right").crumbs, 2, "and yesterday's question pays again");
  const fb = S.finishBattle({ kind: "stop", stop: "2.4", won: true, pages: ["2.4.1", "2.4.2"] });
  eq([fb.crumbs, fb.firstClear, fb.newPages], [5, false, ["2.4.2"]], "a repeat win pays 5, no first-clear bonus, only new pages listed");
  eq(S.finishBattle({ kind: "stop", stop: "2.5", won: false, pages: [] }).crumbs, 0, "a loss pays no bonus");
  eq([S.stop("2.5").losses, S.isCleared("2.5"), S.stop("2.4").wins, S.isCleared("2.4")], [1, false, 2, true], "wins and losses per stop");
  const c1 = S.finishBattle({ kind: "chorus", district: "d1", won: true, small: true, pages: [] });
  eq([c1.crumbs, c1.firstChorus, S.chorusBeaten("d1"), S.tide(["d1", "d2"])], [20, true, true, 1], "small Chorus: 5 + 15, and the tide moves");
  eq(S.finishBattle({ kind: "chorus", district: "d1", won: true, small: true, pages: [] }).crumbs, 5, "beating it again pays only the win");
  eq(S.finishBattle({ kind: "chorus", district: "d2", won: true, pages: [] }).crumbs, 30, "full Chorus: 5 + 25");
  eq(S.finishBattle({ kind: "strays", won: true, pages: [] }).crumbs, 3, "a stray round pays 3");
  eq(S.finishBattle({ kind: "stop", stop: "2.6", won: true, pages: [], bonusCrumbs: 2 }).crumbs, 17, "crew 'glean' bonus is added to a win");
});

group("state: mastery and strays", () => {
  const store = fakeStorage(), clock = clockAt("2026-12-12");
  const w = makeWindow(store, null, dataFiles), S = w.LW.state; S._reset(store, clock);
  S.startSlot(0, { boat: "b", tier: "core" });
  const q = byId["t-2.4-ask1"], q2 = byId["chem-2.4-q01"];     // both test 2.4.1
  let r = S.recordAnswer(q, "right");
  eq([S.mastery("2.4.1"), r.mastery], [1, [{ point: "2.4.1", from: 0, to: 1 }]], "right answer: up one");
  S.recordAnswer(q, "right"); eq(S.mastery("2.4.1"), 1, "the same question again today proves nothing");
  S.recordAnswer(q2, "right"); eq(S.mastery("2.4.1"), 2, "a different question does");
  S.recordAnswer(byId["t-2.4-num1"], "partly"); eq(S.mastery("2.4.1"), 2, "partly right leaves it");
  r = S.recordAnswer(byId["t-2.4-match1"], "wrong"); eq(S.mastery("2.4.1"), 1, "wrong answer: down one");
  eq(r.due, { step: 0, on: "2026-12-13" }, "a miss is due tomorrow");
  eq(S.dueNow(), [], "not due today"); eq(S.dueLater().map((d) => d.id), ["t-2.4-num1", "t-2.4-match1"].sort().reverse().sort(), "two strays waiting");
  eq(S.masteryName(0) + "/" + S.masteryName(3) + "/" + S.masteryName(4), "fogged/dry/bone dry", "level names");
  const m = byId["t-2.4-match1"];
  r = S.recordAnswer(m, "right"); ok(r.due === null && !r.settled && S.dueLater().some((d) => d.id === m.id), "right before its day (the same-fight comeback) does not move it");
  clock.box.date = "2026-12-13";
  ok(S.dueNow().indexOf(m.id) > -1 && S.dueNow("2.4").length === 2 && S.dueNow("1.1").length === 0, "due the next day, listed by stop");
  r = S.recordAnswer(m, "right"); eq(r.due, { step: 1, on: "2026-12-16" }, "right on the day: back in 3 days");
  clock.box.date = "2026-12-16";
  r = S.recordAnswer(m, "right"); eq(r.due, { step: 2, on: "2026-12-23" }, "right again: back in 7 days");
  clock.box.date = "2026-12-22"; eq(S.dueNow().indexOf(m.id), -1, "not early");
  clock.box.date = "2026-12-25";
  r = S.recordAnswer(m, "right"); ok(r.settled && r.due === null && !S.dueLater().some((d) => d.id === m.id), "third time right: the stray is settled");
  r = S.recordAnswer(m, "wrong"); eq(r.due, { step: 0, on: "2026-12-26" }, "a new miss starts again at one day");
  clock.box.date = "2026-12-26"; S.recordAnswer(m, "right"); clock.box.date = "2026-12-29";
  r = S.recordAnswer(m, "wrong"); eq(r.due, { step: 0, on: "2026-12-30" }, "a miss part-way resets to one day");
  eq(S.history(m.id).w, 3, "history counts misses");
  /* mastered stop: 2.1 has one point */
  eq([S.isMastered("2.1"), S.stopPoints("2.1").length], [false, 1], "2.1 starts unmastered");
  const two1 = Q.filter((x) => x.stop === "2.1" && x.tier === "core").slice(0, 3);
  let flagged = false;
  two1.forEach((x) => { if (S.recordAnswer(x, "right").stopMastered) flagged = true; });
  ok(S.isMastered("2.1") && flagged && S.stop("2.1").mastered === "2026-12-29", "three different right answers dry the point and master the stop");
  const pts = S.stopPoints("2.4");
  ok(pts.length === 7 && pts.filter((p) => p.inScope).length === 4 && pts.find((p) => p.id === "2.4.1").hasQuestions, "stopPoints: scope follows the tier");
  eq(S.requiredStops(["2.1", "2.6", "2.7"]), ["2.1", "2.6"], "no world data: a supplement-only stop is a side post for a Core player");
  ok(!S.districtReady(["2.1", "2.7"]), "district not ready"); S.finishBattle({ kind: "stop", stop: "2.1", won: true, pages: [] });
  ok(S.districtReady(["2.1", "2.7"]), "ready once the main stops are cleared");
  S.setProfile({ supp: true });
  ok(S.districtReady(["2.1", "2.7"]) && S.requiredStops(["2.1", "2.7"]).join() === "2.1", "with supplement on, 2.7 is still optional");
  ok(S.addPage("2.4.1") && !S.addPage("2.4.1") && S.hasPage("2.4.1") && S.pages().length === 1, "pages");
  const p = S.playerForBattle();
  ok(p.tier === "core" && p.supplement === true && p.mastery["2.1.1"] === 3 && Array.isArray(p.due) && p.history[m.id].w === 3 && p.pages["2.4.1"] === 1, "playerForBattle");
});

group("state: export and import", () => {
  const store = fakeStorage(), clock = clockAt("2026-12-12");
  const w = makeWindow(store, null, dataFiles), S = w.LW.state; S._reset(store, clock);
  S.startSlot(2, { boat: "kelong-café 潮", year: 11, tier: "extended" });
  S.own("oilskin-hat"); S.wear("hat", "oilskin-hat"); S.setFlag("note", "café – 潮汐"); S.addPage("2.4.1");
  S.recordAnswer(byId["t-2.4-ask1"], "right"); S.recordAnswer(byId["t-2.4-ask2"], "wrong"); S.addCrumbs(48); S.badge("lw-keeper");
  const code = S.exportCode();
  ok(/^LW1-[0-9a-f]{8}-[A-Za-z0-9_-]+$/.test(code), "code is plain text: LW1-checksum-data");
  const slotBefore = JSON.parse(store.data["syllabite.lowwater.v1"]).slots[2];
  /* another device */
  const store2 = fakeStorage({ "syllabite.v1": JSON.stringify({ v: 1, crumbs: 10, name: "other", badges: { "first-round": "2026-12-01" } }) });
  const w2 = makeWindow(store2, null, dataFiles), S2 = w2.LW.state; S2._reset(store2, clock);
  const res = S2.importCode("  " + code.slice(0, 30) + "\n" + code.slice(30) + "  ");
  eq(res, { ok: true, index: 0 }, "imports into the first empty slot, ignoring spaces and line breaks");
  eq(JSON.parse(store2.data["syllabite.lowwater.v1"]).slots[0], slotBefore, "the slot is identical after the round trip");
  ok(S2.owns("oilskin-hat") && S2.worn("hat") === "oilskin-hat" && S2.getFlag("note") === "café – 潮汐" && S2.hasPage("2.4.1") && S2.mastery("2.4.1") === 1 && S2.dueLater().length === 1, "everything came across, accents included");
  const site2 = JSON.parse(store2.data["syllabite.v1"]);
  eq([site2.crumbs, site2.name, Object.keys(site2.badges).sort()], [50, "other", ["first-round", "lw-keeper"]], "wallet raised to the exported figure, badges merged, other fields kept");
  S2.importCode(code); eq(S2.crumbs(), 50, "importing twice gives no extra crumbs");
  eq(S2.importCode(code, 3), { ok: true, index: 3 }, "import into a chosen slot");
  S2.importCode(code);
  eq(S2.importCode(code), { ok: false, error: "full" }, "all four slots taken");
  const bad = code.slice(0, -3) + (code.slice(-3) === "AAA" ? "BBB" : "AAA");
  eq(S2.importCode(bad), { ok: false, error: "checksum" }, "a damaged code is refused");
  eq(S2.importCode("hello"), { ok: false, error: "format" }, "nonsense is refused");
  eq(S2.importCode(code.replace(/^LW1/, "LW9")), { ok: false, error: "version" }, "a code from a newer game is refused");
  eq(S2.exportCode(1) === code, true, "exporting the imported slot gives the same code back");
  eq(S.exportCode(0), "", "an empty slot exports nothing");
});

group("state: storage trouble", () => {
  const clock = clockAt("2026-12-12");
  /* localStorage that throws on access (sandboxed frame) */
  const w = makeWindow(null, null, dataFiles), S = w.LW.state;
  ok(!S.storageOk(), "storage that throws is noticed");
  S.startSlot(0, { boat: "b", tier: "core" }); S.own("x"); S.addCrumbs(4);
  ok(S.owns("x") && S.crumbs() === 4 && S.recordAnswer(byId["t-2.4-ask1"], "right").crumbs === 2, "the game still plays in memory");
  /* storage that starts failing part-way (quota) */
  const store = fakeStorage(), w2 = makeWindow(store, null, dataFiles), S2 = w2.LW.state; S2._reset(store, clock);
  S2.startSlot(0, { boat: "b", tier: "core" }); store.throws = true;
  S2.own("y"); S2.addCrumbs(3);
  ok(S2.owns("y") && S2.crumbs() === 3 && !S2.storageOk(), "a write that fails does not lose the session");
  /* corrupt save */
  const s3 = fakeStorage({ "syllabite.lowwater.v1": "not json {" }), w3 = makeWindow(s3, null, dataFiles), S3 = w3.LW.state; S3._reset(s3, clock);
  ok(!S3.hasSlot() && s3.data["syllabite.lowwater.v1.bad"] === "not json {", "a corrupt save is set aside, not thrown away");
  /* a save from a newer version is not overwritten */
  const newer = JSON.stringify({ v: 2, slots: [{ boat: "future" }], active: 0, extra: true });
  const s4 = fakeStorage({ "syllabite.lowwater.v1": newer }), w4 = makeWindow(s4, null, dataFiles), S4 = w4.LW.state; S4._reset(s4, clock);
  S4.startSlot(0, { boat: "b", tier: "core" }); S4.own("z");
  ok(s4.data["syllabite.lowwater.v1"] === newer && S4.newerSave() && !S4.storageOk() && S4.owns("z"), "a newer save is left untouched");
  /* an old or hand-edited save with fields missing is filled in */
  const thin = JSON.stringify({ v: 1, active: 0, slots: [{ boat: "old", tier: "extended", mastery: { "2.4.1": 2 } }] });
  const s5 = fakeStorage({ "syllabite.lowwater.v1": thin }), w5 = makeWindow(s5, null, dataFiles), S5 = w5.LW.state; S5._reset(s5, clock);
  ok(S5.hasSlot() && S5.mastery("2.4.1") === 2 && S5.slots().length === 4 && S5.capLeft() === 120 && S5.own("a") === 1 && S5.setting("sound") === false, "missing fields are filled with defaults");
});

/* ------------------------------------------------------------------ second pass ----------- */
const DATA = path.join(SITE, "game", "data");
const worldFiles = dataFiles.concat(["world.js", "crew.js", "cosmetics.js", "characters.js"].map((f) => path.join(DATA, f)));
function game(tier, date, files) {
  const store = fakeStorage(), clock = clockAt(date || "2026-12-12");
  const w = makeWindow(store, null, files || worldFiles), S = w.LW.state; S._reset(store, clock);
  S.startSlot(0, { boat: "b", tier: tier || "extended" });
  return { w, L: w.LW, S, store, clock };
}
const won = (over) => Object.assign({ kind: "stop", won: true, pages: [], right: 6, partly: 0, wrong: 0, footingLost: 2, footingTaken: 4, flawless: true,
  moves: { ask: 3, work: 1, explain: 1, setstraight: 1 }, setStraight: 1 }, over);

group("build: library entries left out, mended and split", () => {
  for (const id of ["chem-1.2-q05", "chem-2.3-q05", "chem-2.6-q04", "chem-2.4-q05-c", "chem-1.1-q04", "chem-1.1-q08"]) ok(!byId[id], id + " is not in the game");
  for (const id of ["chem-2.2-f02", "chem-2.2-f04", "chem-2.3-f02", "chem-2.5-f02", "chem-2.6-f01", "chem-2.4-f06", "chem-2.5-f05", "chem-2.6-f04"]) ok(!byId[id], "flashcard " + id + " is not turned into multiple choice");
  for (const id of ["chem-1.2-q05", "chem-2.3-q05", "chem-2.6-q04", "chem-2.4-q05-c", "chem-1.1-q04", "chem-1.2-q02", "chem-2.2-q02", "chem-2.3-q02", "chem-2.1-q04", "chem-2.4-f06", "chem-2.2-f02"])
    ok(new RegExp("\\n  " + id.replace(/\./g, "\\.") + "  (left out|mended|split|card left as a card): \\S").test(logA), "the build log gives a reason for " + id);
  ok(/Library entries the build left out or mended/.test(fs.readFileSync(dataFiles[0], "utf8")) && /chem-2\.6-q04 {2}left out: graphene/.test(fs.readFileSync(dataFiles[0], "utf8")), "and the list is in the header of questions.js");
  ok(!/no longer applies|cannot split/.test(logA), "every mend and split still applies to today's library");
  const a = byId["chem-1.1-q04-a"], b = byId["chem-1.1-q04-b"];
  ok(a && b && a.group === "chem-1.1-q04" && a.partCount === 2 && a.marks === 1 && b.marks === 1 && a.solo !== false, "chem-1.1-q04 became two one-mark questions");
  ok(/hot water\.$/.test(a.stem) && !/\(a\)|\(b\)|pushed in/.test(a.stem) && /pushed in while the temperature stays the same\.$/.test(b.stem) && !/hot water/.test(b.stem), "each half has its own complete stem");
  eq(a.scheme.map((s) => s.text + ":" + s.keywords.join()), ["volume increases:increase"], "the letter is taken off the mark-scheme line");
  ok(M.mark(a, "The volume increases").correct && M.mark(b, "the volume decreases").correct, "the right way round scores");
  ok(M.mark(a, "It decreases.").score === 0 && M.mark(b, "The volume increases.").score === 0, "the reversed answer scores nothing on either half");
  ok(M.mark(a, "it does not increase, it decreases").score === 0, "and a denied keyword does not count");
  ok(/class="katex"/.test(byId["chem-1.2-q02"].options[0]) && /^ammonia, /.test(byId["chem-1.2-q02"].options[0]) && byId["chem-1.2-q02"].answer === 0, "chem-1.2-q02: formulae are typeset, letters still stripped");
  ok(/class="katex"/.test(byId["chem-2.2-q02"].options[0]) && byId["chem-2.2-q02"].options[1] === "Na", "chem-2.2-q02: ions are typeset");
  ok(/class="katex"/.test(byId["chem-2.3-q02"].stem) && !/27\/13/.test(byId["chem-2.3-q02"].stem), "chem-2.3-q02: the nuclide is typeset");
  ok(!/allotrope/i.test(byId["chem-2.1-q04"].why) && /two forms of the same element\./.test(byId["chem-2.1-q04"].why), "chem-2.1-q04: the off-syllabus word is gone from the explanation");
  for (const id of ["chem-1.1-q02", "chem-2.4-q02"]) ok(byId[id].fixed === true && byId[id].options.join("") === "ABCD", id + ": bare letters pointing at a table are kept and never shuffled");
  ok(byId["chem-2.3-q01"].options[0] === "W and X" && /<table>/.test(byId["chem-2.3-q01"].stem), "chem-2.3-q01: rows named W to Z keep their names when the option letters go");
  const cap = byId["chem-2.1-q03-c"];
  ok(cap.marks === 2 && cap.scheme.length === 3, "chem-2.1-q03-c: three creditable points, two marks");
  const all3 = M.mark(cap, "The mixture can be separated physically but the compound needs a chemical reaction. The mixture has the properties of iron and sulfur but the compound has different properties. The mixture can have any proportions but the compound has a fixed ratio.");
  eq([all3.score, all3.max, all3.correct], [2, 2, true], "the marker caps it at 2");
  const grp = byId["chem-2.2-q04"];
  eq(grp.scheme[0].alts, [["group", "i|1"]], "a Group numeral in mark-scheme text is kept as a keyword");
  eq([M.mark(grp, "Group I, Period 4, because it has four occupied shells").score, M.mark(grp, "group 1. period 4. four shells are occupied").score, M.mark(grp, "Group VII, period 4, four occupied shells").score], [3, 3, 2], "Group I or Group 1 earns the mark; another group does not");
  ok(byId["chem-2.5-q06"].tier === "supplement" && byId["chem-2.5-q06"].level === "challenge", "chem-2.5-q06 stays supplement and is labelled challenge");
  eq(Q.filter((q) => q.level === "challenge").map((q) => q.id).sort(), ["chem-2.1-q04", "chem-2.2-q06", "chem-2.4-q07", "chem-2.5-q06", "chem-2.7-q03"], "the challenge questions that are left");
});

group("build: keywords", () => {
  eq(byId["t-2.6-short1"].scheme.map((s) => s.keywords), [["electron", "delocalised|free|mobile"], ["move|flow", "layer|structure"]], "a nested array in the pack becomes one a|b keyword");
  const g = byId["t-2.6-short1"];
  eq([M.mark(g, "It has free electrons that flow through the structure").score, M.mark(g, "mobile electrons move along the layers").score], [2, 2], "any one alternative fills its keyword");
  eq([M.mark(g, "It has electrons").score, M.mark(g, "delocalised things move in layers").score, M.mark(g, "the electrons are delocalised").score], [0, 1, 1], "but every keyword of a pack line is needed");
  eq(byId["t-2.4-short1"].scheme[0].keywords, ["ions", "move|mobile"], "pack keywords written a|b pass through untouched");
  const lib = Q.filter((q) => q.src === "library" && q.kind === "short");
  ok(lib.length > 10 && lib.every((q) => q.scheme.every((s) => !s.keywords || s.keywords.length === 1)), "library keyword lists are joined into one any-of keyword");
  eq(byId["chem-2.4-q05-b"].scheme[0].keywords, ["electrostatic|oppositely charged"], "library list [a, b] reads a|b");
  ok(M.mark(byId["chem-2.4-q05-b"], "There is strong electrostatic attraction, which needs a lot of energy to overcome").correct &&
     M.mark(byId["chem-2.4-q05-b"], "the oppositely charged ions attract strongly so lots of energy is needed").correct, "either library keyword earns the line");
  ok(M.hasPhrase("the layers can move past each other", "slide|move past") && !M.hasPhrase("the layers move", "slide|move past"), "an alternative of several words needs all of them");
  const conf = { kind: "short", marks: 1, scheme: [{ text: "2,8,1", keywords: ["2,8,1"] }] };
  ok(M.mark(conf, "It is 2,8,1, so one outer electron").correct && !M.mark(conf, "It is 2,8,8,1").correct && !M.mark(conf, "2,8 and 1").correct, "a configuration is one keyword, commas and all");
  ok(M.mark(conf, "2, 8, 1").correct && !M.mark(conf, "the configuration is 2.8.1").correct && !M.mark(conf, "2, 8, 8, 1").correct, "typed with spaces it still counts; a longer one does not");
  ok(M.hasPhrase("in period 3, 2 outer electrons", "3") && M.hasPhrase("it melts at 2.5, then boils", "2.5") && !M.hasPhrase("ions are not free to move, they vibrate", "move"), "numbers beside commas, and denials, read as before");
});

group("build: data files", () => {
  const src = fs.readFileSync(dataFiles[0], "utf8"), les = fs.readFileSync(dataFiles[1], "utf8");
  ok(/\*\/\n\(function \(\) \{\n  "use strict";\n  window\.LW = window\.LW \|\| \{\}; LW\.data = LW\.data \|\| \{\};/.test(src) && /\}\)\(\);\n$/.test(src), "questions.js is an IIFE that starts by making LW.data");
  ok(/\*\/\n\(function \(\) \{\n  "use strict";\n  window\.LW = window\.LW \|\| \{\}; LW\.data = LW\.data \|\| \{\};/.test(les), "so is lessons.js");
  ok(/^\/\* Generated by/.test(src) && /LW\.data\.questions: array of questions/.test(src.slice(0, 400)), "and begins with the comment that documents its shape");
  ok(!/\u0001/.test(JSON.stringify(Q)) && !/\u0001/.test(JSON.stringify(LW.data.lessons)), "after loading, no formula token is left in the data");
  const count = (s, re) => (s.match(re) || []).length;
  ok(Q.every((q) => !/class="katex"/.test(JSON.stringify(q)) || /katex-mathml/.test(JSON.stringify(q))), "every formula in a question has MathML beside the HTML");
  /* the real pack: all 276, none rejected, and smaller than the 550 KB it was */
  const outR = path.join(tmp, "real");
  let logR = "", strictOk = true;
  try { logR = execFileSync(process.execPath, [builder, "--strict", "--out", outR], { encoding: "utf8" }); } catch (e) { strictOk = false; logR = String(e.stdout || ""); }
  ok(strictOk, "the real pack builds with --strict (nothing rejected, no formula fails)");
  ok(/276 from the pack\./.test(logR) && !/rejected/.test(logR), "276 pack questions, none rejected");
  const real = makeWindow(fakeStorage(), null, [path.join(outR, "questions.js"), path.join(outR, "lessons.js")]).LW.data;
  eq(real.questions.filter((q) => q.src === "pack").length, 276, "276 pack questions load");
  const realSrc = fs.readFileSync(path.join(outR, "questions.js"), "utf8"), inData = count(JSON.stringify(real.questions), /<math /g), inFile = count(realSrc, /<math /g);
  ok(inData > 200 && inFile < inData / 2, "formulas keep their MathML and each different one is stored once (" + inFile + " stored, " + inData + " uses)");
  ok(fs.statSync(path.join(outR, "questions.js")).size < 400 * 1024, "questions.js is under 400 KB (" + Math.round(fs.statSync(path.join(outR, "questions.js")).size / 1024) + " KB)");
  const shipped = makeWindow(fakeStorage(), null, [path.join(DATA, "questions.js"), path.join(DATA, "lessons.js")]).LW.data;
  eq(JSON.stringify(shipped.questions) === JSON.stringify(real.questions) && JSON.stringify(shipped.lessons) === JSON.stringify(real.lessons), true, "game/data/questions.js and lessons.js are what the build writes today");
  /* every named sentence and last sheet in the world data exists in the built questions */
  const rw = makeWindow(fakeStorage(), null, [path.join(DATA, "questions.js"), path.join(DATA, "lessons.js"), path.join(DATA, "world.js")]).LW, rq = {};
  rw.data.questions.forEach((q) => { rq[q.id] = q; });
  const salt = rw.data.world.islands.saltworks, named = [];
  salt.tutorial.slips.forEach((id) => named.push(id));
  salt.districts.forEach((d) => { d.stops.forEach((st) => (st.slips || []).concat(st.slipsCore || []).forEach((id) => named.push(id))); });
  ok(named.length > 10 && named.every((id) => rq[id] && rq[id].kind === "setstraight"), "every Rote sentence the world data names is a setstraight question");
  for (const d of salt.districts) for (const tier of ["extended", "core"]) {
    const bb = rw.battle.create({ kind: "chorus", district: d.id, stops: d.subs, small: d.small, last: d.chorus.last, lastCore: d.chorus.lastCore },
      freshPlayer({ tier, supplement: tier === "extended" }), rw.data.questions, rw.battle.rng(3));
    const lastPh = bb.chorus.phases.slice(-1)[0], want = Array.isArray(d.chorus.last) ? (tier === "core" ? d.chorus.lastCore : d.chorus.last) : null;
    ok(!bb.error && lastPh.type === "last" && (want ? lastPh.parts.join() === want.join() : lastPh.group === d.chorus.last), d.id + " (" + tier + "): the Chorus ends on the last sheet the world data names");
  }
});

group("battle: effect text and numbers", () => {
  const plank = { type: "steady", n: 1, text: "Plank shows where the mud is firm. 1 more Footing." };
  const b = B.create({ kind: "stop", stop: "2.4" }, freshPlayer({ effect: plank }), Q, B.rng(6));
  eq([b.footing, b.footingMax], [13, 13], "steady with n 1 gives 1 more Footing, not 2");
  eq(b.opening, [{ type: "effect", effect: "steady", amount: 1, text: plank.text }], "the opening event carries the crew member's own line");
  eq([B.effectText(plank), B.effectRule(plank)], [plank.text, "You start each fight with 1 more Footing."], "shown text is the crew data's; the engine's rule uses the real n");
  eq(B.effectText({ type: "steady", n: 1 }), "You start each fight with 1 more Footing.", "with no text in the data the fallback uses the real n");
  eq([B.effectText({ type: "steady" }), B.EFFECTS.steady.text, B.EFFECTS.steady.n], ["You start each fight with 2 more Footing.", "You start each fight with 2 more Footing.", 2], "with no n the engine's own n is used and said");
  eq(B.create({ kind: "stop", stop: "2.4" }, freshPlayer({ effect: { type: "steady", n: 9 } }), Q, B.rng(6)).footing, 14, "n above the engine's limit is cut to the limit");
  eq(B.cleanEffect({ type: "glean", n: 1 }), { type: "glean", n: 1, text: "1 extra crumb for each fight you win." }, "glean 1 reads as one crumb");
  eq([B.effectText({ type: "nope" }), B.cleanEffect(null), B.cleanEffect({ type: "constructor" })], ["", null, null], "unknown effects have no text");
  ok(Object.keys(B.EFFECTS).every((k) => B.EFFECTS[k].text === B.EFFECTS[k].rule(B.EFFECTS[k].n) && !/undefined|NaN/.test(B.EFFECTS[k].text)), "every default line is made from its own n");
  const sh = B.create({ kind: "stop", stop: "2.4" }, freshPlayer({ effect: { type: "shield", text: "Old Hat takes it." } }), Q, B.rng(6));
  B.chooseMove(sh, "ask", 0); answer(sh, wrongAnswer(B.nextQuestion(sh).question));
  eq(B.enemyTurn(sh).events.filter((e) => e.type === "shield"), [{ type: "shield", text: "Old Hat takes it." }], "the shield event carries the line");
  const fh = B.create({ kind: "stop", stop: "2.4" }, freshPlayer({ effect: { type: "first-hit", n: 2, text: "Hoy waves." } }), Q, B.rng(6));
  B.chooseMove(fh, "ask", 0);
  eq(answer(fh, rightAnswer(B.nextQuestion(fh).question)).events.filter((e) => e.type === "bonus"), [{ type: "bonus", effect: "first-hit", amount: 2, text: "Hoy waves." }], "so does a bonus");
  const so = B.create({ kind: "stop", stop: "2.4" }, freshPlayer({ effect: { type: "soon", n: 1, text: "Lodger fetches it." } }), Q, B.rng(6));
  B.chooseMove(so, "ask", 0);
  const sev = answer(so, wrongAnswer(B.nextQuestion(so).question)).events;
  ok(sev.some((e) => e.type === "effect" && e.effect === "soon" && e.text === "Lodger fetches it.") && sev.find((e) => e.type === "requeue").gap === 1, "soon says so when it shortens the wait");
  const eb = B.create({ kind: "stop", stop: "2.4" }, freshPlayer({ effect: { type: "ebb", n: 1, text: "Tide turns." } }), Q, B.rng(6));
  const ge = playOut(eb, () => true, (ms) => ms.find((m) => m.id === "ask") || ms[0]);
  ok(ge.events.some((e) => e.type === "effect" && e.effect === "ebb" && e.amount === 1 && e.text === "Tide turns."), "ebb says so when it gives Footing back");
  const tag = B.create({ kind: "stop", stop: "2.4" }, freshPlayer({ effect: { type: "lesson-tag", text: "Inspector can see where this one comes from." } }), Q, B.rng(6));
  B.chooseMove(tag, "ask", 0);
  eq(B.nextQuestion(tag).view.effectText, "Inspector can see where this one comes from.", "lesson-tag puts the line on the question view");
  const gl = playOut(B.create({ kind: "stop", stop: "2.4" }, freshPlayer({ effect: { type: "glean", n: 2, text: "The Usual finds two." } }), Q, B.rng(6)), () => true);
  eq([gl.result.bonusCrumbs, gl.result.effect], [2, { type: "glean", n: 2, text: "The Usual finds two." }], "the result names the effect and its line");
  /* real crew data: every effect is one the engine knows, within its limit, with its own text */
  const g = game("extended");
  const crew = g.L.data.crew.list;
  ok(crew.length === 20 && crew.every((m) => { const c = g.L.battle.cleanEffect(m.effect); return c && c.text === m.effect.text && (m.effect.n == null || m.effect.n === c.n); }), "all twenty crew effects are known, in range, and keep their own text");
  g.S.own("plank"); g.S.wear("crew", "plank");
  eq(g.S.playerForBattle().effect, { type: "steady", crew: "plank", n: 1, text: crew.find((m) => m.id === "plank").effect.text }, "playerForBattle brings the active crew member's effect, text included");
  eq(g.L.battle.create({ kind: "stop", stop: "2.4" }, g.S.playerForBattle(), Q, g.L.battle.rng(1)).footing, 13, "and Plank's fight starts on 13");
  g.S.wear("crew", "hoy"); eq(g.S.playerForBattle().effect, null, "a crew member who is not aboard gives nothing");
  g.S.unwear("crew"); eq(g.S.playerForBattle().effect, null, "nobody active, no effect");
});

group("battle: what the result reports", () => {
  const b = B.create({ kind: "stop", stop: "2.4" }, freshPlayer(), Q, B.rng(42));
  const g = playOut(b, () => true);
  const r = g.result;
  eq([r.flawless, r.footingLost, r.footingTaken > r.footingLost, r.dryFeet], [true, r.footingMax - r.footing, true, r.footingMax === r.footing], "all right is flawless; footingLost is what is missing at the end, footingTaken everything the Rotes took");
  eq(r.moves.ask + r.moves.work + r.moves.explain + r.moves.setstraight, r.turns, "moves used add up to the turns");
  eq(r.setStraight, g.trace.filter((t) => t.move === "setstraight" && t.outcome === "right").length, "Rotes set straight are counted");
  ok(r.setStraight >= 1 && r.effect === null, "at least one here, and no crew effect");
  const ex = playOut(B.create({ kind: "stop", stop: "2.4" }, freshPlayer(), Q, B.rng(42)), () => true, (ms) => ms.find((m) => m.id === "explain") || ms.find((m) => m.id === "setstraight") || ms[0]);
  ok(ex.result.won && ex.result.footingLost === 0 && ex.result.footingTaken === 0 && ex.result.dryFeet === true, "Explain on every turn can win with no Footing taken at all");
  const one = playOut(B.create({ kind: "stop", stop: "2.4" }, freshPlayer(), Q, B.rng(42)), (q, n) => n !== 0);
  eq([one.result.won, one.result.flawless, one.result.wrong], [true, false, 1], "one wrong answer and the win is not flawless");
  const lost = playOut(B.create({ kind: "stop", stop: "2.4" }, freshPlayer(), Q, B.rng(5)), () => false);
  eq([lost.result.won, lost.result.flawless, lost.result.dryFeet, lost.result.footingLost, lost.result.footingTaken], [false, false, false, 12, 12], "a loss is neither, and lost all 12");
});

group("state: main-path stops and what opens", () => {
  const g = game("extended"), S = g.S, W = g.L.data.world.islands.saltworks, d1 = W.districts[0], d2 = W.districts[1];
  eq([d2.mainSubs.indexOf("2.7"), d2.sideSubs], [-1, ["2.7"]], "world data: 2.7 is a side post");
  eq(S.requiredStops(d2.subs), ["2.1", "2.2", "2.3", "2.4", "2.5", "2.6"], "an Extended player's required stops leave 2.7 out");
  eq(S.requiredStops("saltworks-d2"), ["2.1", "2.2", "2.3", "2.4", "2.5", "2.6"], "by district id: the stops the Chorus's opensAfter names");
  eq(S.requiredStops("saltworks-chorus-2"), S.requiredStops("saltworks-d2"), "or by the Chorus's id");
  eq([S.isMainStop("2.7"), S.isMainStop("2.6"), S.isMainStop("9.9")], [false, true, true], "isMainStop; a stop nobody knows counts as main");
  d2.mainSubs.forEach((sub) => S.finishBattle(won({ stop: sub })));
  ok(S.districtReady(d2.mainSubs) && S.districtReady(d2.subs) && S.districtReady("saltworks-d2") && S.districtReady("saltworks-chorus-2"), "Chorus 2 is ready for an Extended player who never went to 2.7");
  ok(!S.isCleared("2.7") && !S.districtReady("saltworks-d1") && !S.districtReady("no-such-district"), "2.7 is still uncleared; other districts are not ready");
  eq([S.districtOpen("saltworks-d1"), S.districtOpen("saltworks-d2"), S.districtOpen("nowhere")], [true, false, false], "district 2 is shut until Chorus 1 is beaten");
  eq([S.stopOpen("1.1"), S.stopOpen("1.2"), S.stopOpen("2.1")], [true, false, false], "a stop opens when its district is open and the stops before it are cleared");
  S.finishBattle(won({ stop: "1.1" })); S.finishBattle(won({ stop: "1.2" }));
  eq([S.stopOpen("1.2"), S.districtReady("saltworks-d1")], [true, true], "clearing 1.1 opens 1.2; both cleared makes Chorus 1 ready");
  S.finishBattle(won({ kind: "chorus", district: "saltworks-chorus-1", small: true }));
  eq([S.chorusBeaten("saltworks-d1"), S.chorusBeaten("saltworks-chorus-1"), S.tide(["saltworks-d1", "saltworks-d2"]), S.districtOpen("saltworks-d2"), S.stopOpen("2.1"), S.stopOpen("2.7")],
     [true, true, 1, true, true, true], "a Chorus result may name the district or the Chorus; beating it opens the next district");
  /* a Core player, same answers */
  const c = game("core");
  eq([c.S.requiredStops(d2.subs).length, c.S.isMainStop("2.7")], [6, false], "the same six for a Core player");
  /* no world data: the lessons decide, and tier makes no difference */
  const n = game("extended", null, dataFiles);
  eq(n.S.requiredStops(["2.5", "2.6", "2.7"]), ["2.5", "2.6"], "without world data an Extended player is still not made to clear 2.7");
  ok(!n.S.districtReady("saltworks-d2") && n.S.districtOpen("saltworks-d1") === false && n.S.stopOpen("2.4") === true, "without world data, district ids are unknown and stops are not held shut");
  /* no world and no lessons */
  const bare = game("extended", null, []);
  eq(bare.S.requiredStops(["2.6", "2.7"]), ["2.6", "2.7"], "with no data at all every stop counts, and nothing throws");
  ok(bare.S.districtReady([]) && bare.S.counter("districts-mastered") === 0 && bare.S.counter("choruses", { island: "saltworks" }) === 0, "counters that need the world answer 0 without it");
  /* odd world data does not throw */
  const odd = game("extended", null, dataFiles);
  odd.L.data.world = { islands: { x: { districts: [{ id: "x-d1" }, { id: "x-d2", stops: [{ id: "x-1", sub: "5.1", kind: "side" }, { id: "x-2", sub: "5.2", after: ["x-1"] }], chorus: {} }] }, y: null }, chart: {} };
  odd.S._reset(odd.store, odd.clock);
  eq([odd.S.requiredStops("x-d2"), odd.S.isMainStop("5.1"), odd.S.requiredStops("x-d1"), odd.S.stopOpen("5.2")], [["5.2"], false, [], false], "a district with only a stop list is read from the stops' own kind and after");
});

group("state: the ferry tutorial counts for nothing", () => {
  const g = game("extended"), S = g.S, L = g.L;
  const tutSpec = L.data.world.islands.saltworks.tutorial;
  eq([tutSpec.kind, tutSpec.stop], ["tutorial", "1.1"], "the world's tutorial spec carries a stop");
  const b = L.battle.create({ kind: "tutorial", stop: "1.1", slips: ["t-1.1-slip1"] }, S.playerForBattle(), Q, L.battle.rng(1));
  let n = 0;
  while (!L.battle.isOver(b) && n++ < 20) {
    const ms = L.battle.moves(b).filter((m) => m.available), m = ms.find((x) => x.id === "setstraight") || ms[0];
    L.battle.chooseMove(b, m.id, m.targets[0]);
    const res = L.battle.submitAnswer(b, rightAnswer(L.battle.nextQuestion(b).question));
    eq(res.record.fight, "tutorial", "the record says it is the tutorial");
    S.recordAnswer(res); L.battle.enemyTurn(b);
  }
  const r = L.battle.result(b), fin = S.finishBattle(r);
  ok(r.won && r.kind === "tutorial" && r.stop === "1.1" && r.setStraight === 1, "the tutorial is won with a Set straight");
  eq([fin.firstClear, S.isCleared("1.1"), S.stop("1.1").wins, S.stop("1.1").cleared], [false, false, 0, null], "a won tutorial does not clear the stop");
  eq([fin.crumbs, fin.newPages.length > 0, S.pages().length > 0], [5, true, true], "it still pays the win and keeps its page");
  eq([S.stats().battles, S.stats().won, S.stats().right], [1, 1, 2], "plain statistics still see it");
  for (const name of ["right", "fights", "fights-won", "flawless", "dry-feet", "days", "days-fought", "set-straight", "rotes-set-straight", "stops-cleared", "ask-wins", "setstraight-wins", "note.fight", "note.clear",
    "crew.days", "crew.flawless", "deed.flawless", "deed.days", "deed.rotes"]) eq(S.counter(name), 0, "counter " + name + " did not move");
  eq([S.lastFight(), S.noted().length], [null, 0], "no last fight, nothing in the log");
  eq(S.newlyEarned(), { crew: [], items: [], active: null }, "nobody joins and nothing is given for the tutorial");
  ok(!S.owns("plank") && !S.checkEarn(L.data.crew.list.find((m) => m.id === "plank")).met, "Plank is not aboard before the first real fight");
  ok(S.mastery("1.1.2") === 1, "what was learned in it still counts as learning");
  /* the same answers in a real fight do count */
  S.recordAnswer(byId["t-1.2-slip1"], "right", { fight: "stop" });
  eq([S.counter("set-straight"), S.counter("right"), S.counter("days")], [1, 1, 1], "outside the tutorial they count");
  S.finishBattle(won({ stop: "1.1" }));
  eq([S.isCleared("1.1"), S.stop("1.1").wins], [true, 1], "and a real stop fight clears the stop");
});

group("state: counters", () => {
  const g = game("extended"), S = g.S, clock = g.clock;
  const A = byId["t-2.4-ask1"], A2 = byId["t-2.4-ask2"], SL = byId["t-2.4-slip1"], SP = byId["t-2.4-spot1"], SL2 = byId["t-1.1-slip1"];
  /* answers */
  S.recordAnswer(A, "right"); S.recordAnswer(A2, "wrong"); S.recordAnswer(byId["t-2.4-short1"], "partly"); S.recordAnswer(byId["t-1.1-ask1"], "right");
  eq([S.counter("right"), S.counter("wrong"), S.counter("partly")], [2, 1, 1], "right, wrong and partly answers");
  eq([S.counter("right", { stop: "2.4" }), S.counter("right", { stop: "1.1" }), S.counter("wrong", { stop: "2.4" }), S.counter("right", { stop: "2.2" })], [1, 1, 1, 0], "and per stop");
  eq(S.counter("recoveries"), 0, "no recovery yet");
  S.recordAnswer(A2, "right"); S.recordAnswer(byId["t-2.4-short1"], "right"); S.recordAnswer(A, "right");
  eq(S.counter("recoveries"), 2, "wrong then right, and partly then right, are recoveries; right then right is not");
  /* set straight: different sentences by question id, and Rotes unfolded */
  S.recordAnswer(SL, "right"); S.recordAnswer(SL, "right"); S.recordAnswer(SP, "right"); S.recordAnswer(SL2, "wrong");
  eq([S.counter("set-straight"), S.counter("rotes-set-straight"), S.counter("deed.rotes")], [2, 3, 3], "set-straight counts different questions; rotes-set-straight counts every time");
  S.recordAnswer(SL2, "right"); eq(S.counter("set-straight"), 3, "a third sentence");
  S.recordAnswer(A, "right"); eq(S.counter("set-straight"), 3, "multiple choice is not a sentence set straight");
  /* days played and days fought */
  eq([S.counter("days"), S.counter("crew.days"), S.counter("days-fought"), S.counter("deed.days")], [1, 1, 0, 0], "one day with answers, none with a finished fight");
  S.finishBattle(won({ stop: "2.4" })); S.finishBattle(won({ stop: "2.4" }));
  eq(S.counter("days-fought"), 1, "two fights on one day are one day");
  clock.box.date = "2026-12-13"; eq(S.counter("days"), 1, "a day with nothing done is not counted");
  clock.box.date = "2026-12-15"; S.recordAnswer(A, "right"); S.finishBattle(won({ stop: "2.4", won: false, flawless: false, wrong: 6, right: 0 }));
  eq([S.counter("days"), S.counter("days-fought")], [2, 2], "days need not be in a row, and a lost fight is still a day fought");
  /* strays */
  eq([S.counter("strays-home"), S.counter("strays-settled")], [0, 0], "no strays home yet");
  const st = byId["t-2.4-num1"];
  S.recordAnswer(st, "wrong"); S.recordAnswer(st, "right");
  eq(S.counter("strays-home"), 0, "right before its day is not a stray come home");
  clock.box.date = "2026-12-16"; S.recordAnswer(st, "right");
  eq([S.counter("strays-home"), S.counter("crew.strays-home"), S.counter("strays-settled")], [1, 1, 0], "right when due: one home, not settled");
  clock.box.date = "2026-12-19"; S.recordAnswer(st, "right"); clock.box.date = "2026-12-26"; S.recordAnswer(st, "right");
  eq([S.counter("strays-home"), S.counter("strays-settled"), S.counter("deed.strays"), S.noted("settled").map((e) => e.id)], [3, 1, 1, [st.id]], "third time right: settled for good, and noted");
  /* fights */
  const before = { f: S.counter("flawless"), d: S.counter("dry-feet") };
  eq([before.f, before.d, S.counter("fights"), S.counter("fights-won"), S.counter("fights-lost")], [2, 0, 3, 2, 1], "two flawless wins so far, neither with dry feet, one loss");
  S.finishBattle(won({ stop: "2.5", footingLost: 0, footingTaken: 1, flawless: false, partly: 1 }));
  eq([S.counter("flawless"), S.counter("dry-feet")], [2, 0], "Footing lost and won back is not dry feet, and a partly right answer is not flawless");
  S.finishBattle(won({ stop: "2.5", footingLost: 0, footingTaken: 0 }));
  eq([S.counter("flawless"), S.counter("dry-feet"), S.counter("crew.flawless"), S.counter("deed.flawless")], [3, 1, 3, 1], "no Footing lost counts for dry-feet (the cosmetics' flawless)");
  S.finishBattle(won({ stop: "2.5", flawless: false, wrong: 1, footingLost: 0, footingTaken: 0 }));
  eq([S.counter("flawless"), S.counter("dry-feet")], [3, 2], "a wrong answer soaked up by the shield: dry feet, not flawless");
  S.finishBattle(won({ kind: "strays", stop: null, footingLost: 0, footingTaken: 0 }));
  eq([S.counter("flawless"), S.counter("dry-feet"), S.counter("fights")], [3, 2, 7], "a stray round is a fight but never flawless or dry");
  S.finishBattle(won({ kind: "chorus", district: "saltworks-d1", small: true, footingLost: 0, footingTaken: 0 }));
  eq([S.counter("flawless"), S.counter("dry-feet")], [4, 3], "a Chorus can be both");
  eq([S.counter("ask-wins"), S.counter("work-wins"), S.counter("explain-wins"), S.counter("setstraight-wins")], [21, 7, 7, 7], "moves used in won fights (seven wins here), none from the loss");
  S.finishBattle(won({ stop: "2.6", footingLost: 5, footingTaken: 7, won: false, flawless: false }));
  eq([S.counter("last-footing-lost"), S.lastFight().won, S.lastFight().stop, S.lastFight().on], [5, false, "2.6", "2026-12-26"], "the last fight's Footing lost, and its summary");
  S.finishBattle(won({ stop: "2.6", footingLost: 3 })); eq(S.counter("last-footing-lost"), 3, "replaced by the next fight");
  /* stops, Choruses, districts, pages, notes */
  eq([S.counter("stops-cleared"), S.counter("stops-cleared", { island: "saltworks" }), S.counter("stops-cleared", { island: "lighthouse" }), S.counter("stops-cleared", { district: "saltworks-d1" }), S.counter("stops-cleared", { district: "saltworks-chorus-2" })],
     [3, 3, 0, 0, 3], "stops cleared: everywhere, by island, by district");
  eq([S.counter("choruses"), S.counter("choruses", { island: "saltworks" }), S.counter("choruses", { island: "boatyard" }), S.counter("choruses", { district: "saltworks-d2" })], [1, 1, 0, 0], "Choruses beaten");
  eq([S.counter("stops-mastered"), S.counter("districts-mastered")], [0, 0], "nothing mastered yet");
  S.finishBattle(won({ stop: "2.2", pages: ["2.2.1", "2.2.2", "1.1.1"] }));
  eq([S.counter("pages"), S.counter("pages", { stop: "2.2" }), S.counter("pages", { island: "saltworks" }), S.counter("pages", { district: "saltworks-d1" })], [3, 2, 3, 1], "pages collected");
  eq([S.counter("notes-read"), S.counter("notes-read", { stop: "2.4" })], [0, 0], "no notes read");
  S.markNotesRead("2.4"); S.markNotesRead("2.4"); S.markNotesRead("1.1");
  eq([S.counter("notes-read"), S.counter("notes-read", { stop: "2.4" }), S.counter("notes-read", { stop: "1.1" }), S.counter("notes-read", { stop: "2.2" }), S.stop("2.4").reads, S.counter("notes-read", { island: "saltworks" })],
     [2, 2, 1, 0, 2, 2], "notes read: stops with notes read, and times read at one stop");
  eq([S.counter("overrules"), S.stats().overrules], [0, 0], "overrules");
  S.recordAnswer(byId["t-2.4-short1"], "right", { overruled: true }); eq(S.counter("overrules"), 1, "one overrule");
  /* the engine's counters cannot be bumped from outside; other keys still can */
  eq([S.count("flawless", 50), S.count("crew.flawless"), S.count("deed.days", 9), S.counter("flawless"), S.counter("days-fought")], [6, 6, 3, 6, 3], "count() on an engine counter or its alias changes nothing");
  eq([S.count("quest.ropes"), S.count("quest.ropes", 2), S.counter("quest.ropes"), S.count("crew.bond.plank"), S.counter("crew.bond.plank")], [1, 3, 3, 1, 1], "other systems' keys count as before");
  eq([S.isEngineCounter("pages"), S.isEngineCounter("deed.rotes"), S.isEngineCounter("note.anything"), S.isEngineCounter("quest.ropes"), S.isEngineCounter("constructor"), S.counter("constructor"), S.counter("toString")], [true, true, true, false, false, 0, 0], "which names are the engine's");
  /* mastery of a stop and of a district */
  const m = game("core"), M2 = m.S;
  const dry = (stop) => { let hit = false; for (let day = 12; day <= 16 && !M2.isMastered(stop); day++) { m.clock.box.date = "2026-12-" + day; Q.filter((x) => x.stop === stop && x.tier === "core").forEach((x) => { if (M2.recordAnswer(x, "right").stopMastered) hit = true; }); } return hit; };
  ok(dry("1.1") && M2.counter("stops-mastered") === 1 && M2.counter("stops-mastered", { island: "saltworks" }) === 1 && M2.counter("districts-mastered") === 0, "one stop mastered is not a district");
  ok(dry("1.2") && M2.counter("stops-mastered") === 2, "the second stop");
  eq([M2.counter("districts-mastered"), M2.counter("districts-mastered", { island: "saltworks" }), M2.counter("districts-mastered", { island: "lighthouse" }), M2.counter("note.district-mastered"), M2.noted("district-mastered")[0].district],
     [1, 1, 0, 1, "saltworks-d1"], "both main stops mastered: the district is mastered, once, and noted");
  eq(M2.noted("mastered").map((e) => e.stop), ["1.1", "1.2"], "each stop's mastering is noted once");
  /* everything survives a reload and a save code */
  const again = makeWindow(g.store, null, worldFiles).LW.state; again._reset(g.store, clock);
  eq([again.counter("flawless"), again.counter("set-straight"), again.counter("days"), again.counter("strays-settled"), again.counter("last-footing-lost"), again.counter("notes-read", { stop: "2.4" })], [6, 3, 5, 1, 2, 2], "counters are in the save");
  const other = game("core"); other.S.clearSlot(0);
  ok(other.S.importCode(S.exportCode()).ok && other.S.counter("flawless") === 6 && other.S.counter("set-straight") === 3 && other.S.noted("fight").length > 0, "and travel in the save code");
  /* a save from the first pass has none of the new fields */
  const old = JSON.stringify({ v: 1, active: 0, slots: [{ v: 1, boat: "old", tier: "extended", stops: { "2.4": { wins: 1, losses: 0, cleared: "2026-12-01", mastered: null, notes: "2026-12-01" } }, counters: { "quest.x": 2 } }] });
  const so = fakeStorage({ "syllabite.lowwater.v1": old }), wo = makeWindow(so, null, worldFiles).LW.state; wo._reset(so, clock);
  eq([wo.counter("stops-cleared"), wo.counter("notes-read"), wo.counter("notes-read", { stop: "2.4" }), wo.counter("flawless"), wo.counter("days"), wo.counter("quest.x"), wo.noted().length, wo.lastFight()], [1, 1, 1, 0, 0, 2, 0, null], "an older save loads with the new counters at zero and its own data intact");
  wo.recordAnswer(A, "right"); wo.finishBattle(won({ stop: "2.5" })); ok(wo.counter("right") === 1 && wo.counter("flawless") === 1, "and counts from there");
});

group("state: the event log", () => {
  const g = game("extended"), S = g.S;
  eq(S.note("quest.rope-fetched", { stop: "2.1", n: 99, who: "Wat", nested: { a: 1 }, list: [1], long: "x".repeat(200), flag: true, none: null }), 1, "note returns how many of that type there have been");
  const e = S.noted("quest.rope-fetched")[0];
  eq([e.type, e.on, e.stop, e.who, e.flag, e.none, e.long.length, "nested" in e, "list" in e, e.n], ["quest.rope-fetched", "2026-12-12", "2.1", "Wat", true, null, 80, false, false, 1], "an entry: type, date, running number, and the payload's plain values only");
  S.note("quest.rope-fetched"); S.note("event.fair", { day: 2 });
  eq([S.counter("note.quest.rope-fetched"), S.counter("note.event.fair"), S.counter("note.never"), S.noted().length, S.noted("event.fair")[0].day], [2, 1, 0, 3, 2], "counters per type, and the log read whole or by type");
  S.noted()[0].type = "changed"; eq(S.noted()[0].type, "quest.rope-fetched", "what noted() returns is a copy");
  for (let i = 0; i < 60; i++) S.note("tick", { i });
  eq([S.noted().length, S.RULES.logMax, S.noted()[0].type, S.noted().slice(-1)[0].i, S.counter("note.tick"), S.counter("note.quest.rope-fetched")], [40, 40, "tick", 59, 60, 2], "the log keeps the last 40; the counters keep counting");
  ok(S.noted().every((x, i, a) => i === 0 || x.n > a[i - 1].n), "entries are in order");
  /* what the engine itself notes */
  const h = game("extended"), T = h.S;
  T.markNotesRead("1.1");
  T.finishBattle(won({ stop: "1.1", pages: ["1.1.1", "1.1.2"] })); T.finishBattle(won({ stop: "1.1", pages: ["1.1.1"] }));
  T.finishBattle(won({ kind: "chorus", district: "saltworks-d1", small: true })); T.finishBattle(won({ kind: "chorus", district: "saltworks-d1", small: true }));
  eq(T.noted().map((x) => x.type), ["notes", "clear", "fight", "pages", "fight", "chorus", "fight", "fight"], "notes read, first clear, each fight, new pages, first Chorus");
  eq([T.noted("clear")[0].stop, T.noted("pages")[0].count, T.noted("chorus")[0].district, T.counter("note.fight"), T.counter("note.clear")], ["1.1", 2, "saltworks-d1", 4, 1], "with what a quest checker needs to read");
  const f = T.noted("fight")[0];
  eq([f.kind, f.stop, f.won, f.right, f.wrong, f.footingLost], ["stop", "1.1", true, 6, 0, 2], "a fight entry");
  T.newlyEarned();
  eq([T.noted("crew").map((x) => x.id), T.noted("item").length > 0], [["plank"], true], "crew joining and items given are noted too");
  const store = fakeStorage(), nw = makeWindow(store, null, worldFiles).LW.state; nw._reset(store, clockAt("2026-12-12"));
  let threw = false; try { nw.note("x"); } catch (err) { threw = true; }
  eq([threw, nw.noted(), nw.counter("note.x")], [true, [], 0], "with no slot active, note throws like every other write and reads are empty");
});

group("state: earning crew and cosmetics", () => {
  const g = game("extended"), S = g.S, L = g.L, clock = g.clock;
  const crew = L.data.crew.list, items = L.data.cosmetics.items, C = (id) => crew.find((m) => m.id === id);
  /* every rule in the real data can be evaluated */
  const types = {};
  ok(crew.every((m) => { const r = S.checkEarn(m); types[m.earn.type] = 1; return r.met === false && r.unknown !== true && r.progress === 0 && r.goal === m.earn.n; }), "every crew earn rule evaluates, and none is met on a new save");
  eq(Object.keys(types).sort(), ["chorus", "days", "flawless", "mastered", "notes-read", "set-straight", "stops-cleared", "strays-home"], "all eight earn types are in use");
  const srcTypes = {}, deeds = {};
  ok(items.every((it) => { const r = S.checkEarn(it); srcTypes[it.source.type] = 1; const c = it.source.type === "deed" ? it.source : it.source.opens || it.source.needs; if (c) deeds[c.deed] = 1;
    return typeof r.met === "boolean" && r.unknown !== true && r.goal >= 1 && r.progress >= 0 && r.progress <= r.goal; }), "every cosmetic source evaluates");
  eq([Object.keys(srcTypes).sort(), Object.keys(deeds).sort()], [["deed", "event", "found", "quest", "shop", "starter"], ["choruses", "days", "districts", "flawless", "pages", "rotes", "stops", "strays"]], "all six source types and all eight deeds are in use");
  ok(items.filter((it) => it.source.type === "starter").every((it) => S.checkEarn(it).met) && items.filter((it) => it.source.type === "shop" && !it.source.opens).every((it) => S.checkEarn(it).met), "starter items and open-stock shop items are met from the start");
  ok(items.filter((it) => it.source.type === "deed").every((it) => !S.checkEarn(it).met), "no deed is met on a new save");
  const qi = items.find((it) => it.source.type === "quest");
  eq([S.checkEarn(qi), S.checkEarn(qi.source)], [{ met: false, progress: 0, goal: 1, external: true }, { met: false, progress: 0, goal: 1, external: true }], "a quest reward is the quest's to give");
  S.own(qi.id); eq(S.checkEarn(qi).met, true, "and is met once owned"); S.disown(qi.id);
  eq([S.checkEarn({ type: "nonsense" }).unknown, S.checkEarn({ deed: "nonsense", n: 2 }).unknown, S.checkEarn({ type: "teleport", n: 1, island: "saltworks" }).unknown, S.checkEarn(null).met], [true, true, true, false], "an unknown rule is never met and says it is unknown");

  /* crew: stops-cleared (Plank), and the island gate */
  eq(S.checkEarn(C("plank")), { met: false, progress: 0, goal: 1, gate: "island" }, "Plank: no stop cleared on the Saltworks yet");
  S.finishBattle(won({ stop: "1.1" }));
  eq(S.checkEarn(C("plank")), { met: true, progress: 1, goal: 1 }, "Plank: met after the first cleared stop");
  eq(S.checkEarn({ type: "stops-cleared", n: 3, island: "saltworks" }), { met: false, progress: 1, goal: 3 }, "a bare earn rule with an island");
  eq(S.checkEarn({ type: "stops-cleared", n: 1 }, { island: "lighthouse" }), { met: false, progress: 0, goal: 1, gate: "island" }, "a stop cleared here does not count for another island");
  eq(S.checkEarn({ type: "days", n: 1, island: "lighthouse" }).gate, "island", "nobody joins from an island never worked on");
  /* newlyEarned */
  const first = S.newlyEarned();
  eq([first.crew.map((m) => m.id), first.active, S.owns("plank"), S.worn("crew")], [["plank"], "plank", true, "plank"], "newlyEarned: Plank joins, is marked owned, and becomes the active crew member");
  const kerchief = items.find((it) => it.source.type === "deed" && it.source.deed === "stops" && it.source.n === 1 && !it.source.stop && !it.source.island);
  ok(kerchief && first.items.some((it) => it.id === kerchief.id) && S.owns(kerchief.id) && S.getFlag("cos.parcel." + kerchief.id) === "2026-12-12", "the first-clear deed item is given, owned, and waits as a parcel");
  eq(S.newlyEarned(), { crew: [], items: [], active: null }, "asked again, nothing is new");
  ok(first.crew[0] === C("plank") && typeof first.crew[0].earn.text === "string", "what comes back is the data's own object, so the UI has the join card text");
  /* notes-read (Inspector): notes and cleared, both */
  S.markNotesRead("1.1"); S.markNotesRead("1.2");
  eq(S.checkEarn(C("inspector")), { met: false, progress: 1, goal: 2 }, "Inspector: notes read at two stops but only one of them cleared");
  S.finishBattle(won({ stop: "1.2" }));
  eq(S.checkEarn(C("inspector")).met, true, "Inspector: met when both are cleared");
  /* deed: a named stop (the Dye Shed) */
  const dye = items.find((it) => it.source.type === "deed" && it.source.deed === "stops" && it.source.stop === "1.2");
  eq(S.checkEarn(dye), { met: true, progress: 1, goal: 1 }, "a deed that names one stop");
  const second = S.newlyEarned();
  ok(second.crew.map((m) => m.id).join() === "inspector" && second.active === null && S.worn("crew") === "plank" && second.items.some((it) => it.id === dye.id), "Inspector joins without replacing the active one; the Dye Shed item comes too");
  /* set-straight (Hoy) */
  for (let i = 0; i < 9; i++) S.recordAnswer({ id: "ss-" + i, kind: "setstraight", stop: "1.1", points: [], src: "pack" }, "right");
  S.recordAnswer({ id: "ss-0", kind: "setstraight", stop: "1.1", points: [], src: "pack" }, "right");
  eq(S.checkEarn(C("hoy")), { met: false, progress: 9, goal: 10 }, "Hoy: nine different sentences, the repeat not counted");
  S.recordAnswer({ id: "sp-1", kind: "spot", stop: "1.1", points: [], src: "pack" }, "right");
  eq(S.checkEarn(C("hoy")).met, true, "Hoy: the tenth, a spot question, counts");
  /* rotes deed */
  const satchel = items.find((it) => it.source.type === "deed" && it.source.deed === "rotes");
  eq([S.checkEarn(satchel).progress, S.checkEarn(satchel).goal, S.checkEarn(satchel).met], [11, 20, false], "the rotes deed counts every Rote set straight");
  /* days (crew: days with an answer; cosmetics: days with a finished fight) */
  const usual = crew.find((m) => m.earn.type === "days" && m.slice), whistle = items.find((it) => it.source.type === "deed" && it.source.deed === "days" && it.source.n === 3);
  eq([S.checkEarn(usual).progress, S.checkEarn(whistle).progress], [1, 1], "one day so far for both");
  clock.box.date = "2026-12-14"; S.recordAnswer(byId["t-2.4-ask1"], "right");
  eq([S.checkEarn(usual).progress, S.checkEarn(whistle).progress], [2, 1], "a day of answers with no finished fight counts for the crew rule only");
  S.finishBattle(won({ stop: "1.1" })); clock.box.date = "2026-12-20"; S.recordAnswer(byId["t-2.4-ask1"], "right"); S.finishBattle(won({ stop: "1.1", won: false, flawless: false }));
  eq([S.checkEarn(usual).met, S.checkEarn(whistle).met], [true, true], "three different days, not in a row");
  /* strays */
  const lodger = crew.find((m) => m.earn.type === "strays-home" && m.slice), net = items.find((it) => it.source.type === "deed" && it.source.deed === "strays");
  for (let i = 0; i < 3; i++) S.recordAnswer({ id: "stray-" + i, kind: "mcq", stop: "1.1", points: [], src: "pack" }, "wrong");
  clock.box.date = "2026-12-21";
  for (let i = 0; i < 3; i++) S.recordAnswer({ id: "stray-" + i, kind: "mcq", stop: "1.1", points: [], src: "pack" }, "right");
  eq([S.checkEarn(lodger), S.checkEarn(net).progress], [{ met: true, progress: 3, goal: 3 }, 0], "three strays answered right when due; none settled for good yet");
  /* flawless: the crew's (no wrong, no partly) and the cosmetics' (no Footing lost) */
  const hatFlawless = { type: "flawless", n: 3, island: "saltworks" }, sheet = items.find((it) => it.source.type === "deed" && it.source.deed === "flawless" && it.source.n === 1);
  eq([S.checkEarn(hatFlawless).progress, S.checkEarn(sheet).met], [3, false], "three flawless wins so far by the crew's rule; the cosmetics' rule wants no Footing lost");
  eq(S.checkEarn(hatFlawless), { met: true, progress: 3, goal: 3 }, "the crew's flawless rule at 3");
  ok(crew.filter((m) => m.earn.type === "flawless").length === 2 && crew.filter((m) => m.earn.type === "flawless").every((m) => S.checkEarn(m).progress === Math.min(3, m.earn.n)), "and the two crew members who use it read the same counter");
  S.finishBattle(won({ stop: "1.1", footingLost: 0, footingTaken: 0 }));
  eq(S.checkEarn(sheet), { met: true, progress: 1, goal: 1 }, "one win with no Footing lost gives the Clean sheet deed");
  /* choruses: crew `chorus`, cosmetics `choruses`, found and shop conditions */
  const oldHat = crew.find((m) => m.earn.type === "chorus" && m.island === "saltworks" && m.slice);
  const pennant = items.find((it) => it.source.type === "deed" && it.source.deed === "choruses" && it.source.n === 1 && it.source.island === "saltworks");
  const found = items.find((it) => it.source.type === "found" && it.source.needs && it.source.needs.deed === "choruses" && it.source.needs.n === 1 && it.source.island === "saltworks");
  eq([S.checkEarn(oldHat).progress, S.checkEarn(pennant).met, S.checkEarn(found).met], [0, false, false], "no Chorus beaten");
  S.finishBattle(won({ kind: "chorus", district: "saltworks-d1", small: true }));
  eq([S.checkEarn(oldHat).progress, S.checkEarn(pennant).met, S.checkEarn(found).met, S.checkEarn(found.source.needs).met], [1, true, true, true], "one Chorus: the crew rule moves, the deed is met, the found item is lying there");
  S.finishBattle(won({ kind: "chorus", district: "saltworks-chorus-2" }));
  eq(S.checkEarn(oldHat), { met: oldHat.earn.n <= 2, progress: Math.min(2, oldHat.earn.n), goal: oldHat.earn.n }, "two Choruses on the Saltworks");
  const lightShop = items.find((it) => it.source.type === "shop" && it.source.opens && it.source.opens.island === "lighthouse");
  eq(S.checkEarn(lightShop), { met: false, progress: 0, goal: 1 }, "a shop item that opens with another island's first stop is not on sale");
  eq(S.checkEarn(items.find((it) => it.source.type === "found" && it.source.needs && it.source.needs.stop === "1.1")).met, true, "a found item that needs one cleared stop");
  /* pages of one stop, in the player's tier */
  const shade = items.find((it) => it.source.type === "deed" && it.source.deed === "pages" && it.source.stop === "2.2");
  const p22 = L.data.lessons.stops["2.2"].points.map((p) => p.id);
  eq(S.checkEarn(shade), { met: false, progress: 0, goal: p22.length }, "pages of 2.2: none held");
  S.finishBattle(won({ stop: "2.2", pages: p22.slice(0, 2) })); eq(S.checkEarn(shade).progress, 2, "two held");
  S.finishBattle(won({ stop: "2.2", pages: p22 })); eq(S.checkEarn(shade).met, true, "every page of the stop");
  eq(S.checkEarn({ deed: "pages", n: 5 }), { met: true, progress: 5, goal: 5 }, "a bare pages count");
  const core = game("core");
  const p24 = core.L.data.lessons.stops["2.4"].points;
  core.S.finishBattle(won({ stop: "2.4", pages: p24.filter((p) => p.tier === "core").map((p) => p.id) }));
  eq(core.S.checkEarn({ deed: "pages", stop: "2.4" }), { met: true, progress: 4, goal: 4 }, "a Core player needs only the core pages of a stop");
  /* mastered (crew) and districts (cosmetics) */
  const sack = items.find((it) => it.source.type === "deed" && it.source.deed === "districts" && it.source.n === 1 && it.source.island === "saltworks");
  eq([S.checkEarn({ type: "mastered", n: 1, island: "saltworks" }).progress, S.checkEarn(sack).met], [0, false], "nothing mastered");
  for (const stop of ["1.1", "1.2"]) for (let day = 22; day <= 27 && !S.isMastered(stop); day++) { clock.box.date = "2026-12-" + day; Q.filter((x) => x.stop === stop).forEach((x) => S.recordAnswer(x, "right")); }
  eq([S.checkEarn({ type: "mastered", n: 2, island: "saltworks" }), S.checkEarn(sack)], [{ met: true, progress: 2, goal: 2 }, { met: true, progress: 1, goal: 1 }], "two stops mastered; district 1 mastered gives the district deed");
  /* a last sweep: everything now true is handed over once, slice items only */
  const sweep = S.newlyEarned();
  ok(sweep.crew.every((m) => m.slice && S.owns(m.id)) && sweep.items.every((it) => it.slice && it.source.type === "deed" && S.owns(it.id) && S.getFlag("cos.parcel." + it.id)), "newlyEarned gives only slice crew and slice deed items, and marks each owned");
  ok(["hoy", usual.id, lodger.id].every((id) => sweep.crew.some((m) => m.id === id)) && [sheet.id, pennant.id, whistle.id, shade.id, sack.id].every((id) => sweep.items.some((it) => it.id === id)), "the ones earned above are all in it");
  ok(!sweep.items.some((it) => it.id === found.id) && !S.owns(found.id) && !S.owns(lightShop.id), "found and shop items are never handed over by the engine");
  eq(S.newlyEarned(), { crew: [], items: [], active: null }, "and nothing twice");
  eq(S.newlyEarned({ crew: { list: [{ id: "later-crew", slice: false, island: "saltworks", earn: { type: "stops-cleared", n: 1 } }] }, cosmetics: { items: [{ id: "later-item", slice: false, source: { type: "deed", deed: "stops", n: 1 } }] } }), { crew: [], items: [], active: null }, "things marked slice: false stay hidden");
  eq(S.newlyEarned({}), { crew: [], items: [], active: null }, "no data, nothing earned, nothing thrown");
});

group("data: island ids", () => {
  const g = game("extended"), W = g.L.data.world;
  const ids = W.chart.islands.map((i) => i.id);
  eq(ids, ["saltworks", "lighthouse", "mangrove-garden", "tide-engine", "floating-market", "chandlers-row", "boatyard", "chart-room", "barge-playhouse", "signal-office"], "world.js island ids");
  const people = g.L.data.characters.people;
  ok(people.length > 30 && people.every((p) => ids.indexOf(p.island) > -1 || p.island === "ferry" || p.island === "horn"), "every person in characters.js lives on a world.js island, the ferry or the Horn");
  ok(g.L.data.crew.list.every((m) => ids.indexOf(m.island) > -1 || ["harbour", "inner"].indexOf(m.island) > -1), "every crew member's island is a world.js island or ring");
  eq(g.L.data.cosmetics.islands, ids, "cosmetics use the same ids");
});

group("real data: every fight in the slice runs to an end", () => {
  const rw = makeWindow(fakeStorage(), null, [path.join(DATA, "questions.js"), path.join(DATA, "lessons.js"), path.join(DATA, "world.js")]).LW;
  const RQ = rw.data.questions, salt = rw.data.world.islands.saltworks;
  const tiers = [["extended", true], ["core", false]];
  let fights = 0, stuck = 0, pendings = 0, wins = 0, noPool = [];
  const play = (spec, tier, supp, seed) => {
    const r = B.rng(seed), b = B.create(spec, freshPlayer({ tier, supplement: supp }), RQ, B.rng(seed + 1000));
    if (b.error) { noPool.push((spec.stop || spec.district) + "/" + tier); return; }
    let guard = 0; fights++;
    while (!B.isOver(b) && guard++ < 200) {
      const ms = B.moves(b).filter((m) => m.available);
      if (!ms.length) { stuck++; return; }
      const m = ms[Math.floor(r() * ms.length)];
      if (!B.chooseMove(b, m.id, m.targets[Math.floor(r() * m.targets.length)]).ok) { stuck++; return; }
      const q = B.nextQuestion(b).question;
      let s = B.submitAnswer(b, r() < 0.7 ? rightAnswer(q) : wrongAnswer(q));
      if (!s.ok) { stuck++; return; }
      if (s.pending) { pendings++; s = B.confirm(b, s.resultId, r() < 0.5 ? { overruled: true, ticked: [0] } : { overruled: false }); }
      if (!s.ok || !s.record || (!B.isOver(b) && !B.enemyTurn(b).ok)) { stuck++; return; }
    }
    if (!B.isOver(b)) stuck++; else if (b.won) wins++;
  };
  for (const d of salt.districts) for (const [tier, supp] of tiers) for (let seed = 1; seed <= 6; seed++) {
    for (const st of d.stops) play({ kind: "stop", stop: st.sub, slips: supp ? st.slips : st.slipsCore }, tier, supp, seed * 31 + fights);
    play({ kind: "chorus", district: d.id, stops: d.mainSubs, small: d.small, last: d.chorus.last, lastCore: d.chorus.lastCore }, tier, supp, seed * 17 + fights);
  }
  for (const [tier, supp] of tiers) play(Object.assign({}, salt.tutorial), tier, supp, 5);
  eq(stuck, 0, "no fight jams, with real questions, random moves and random overrules");
  eq(noPool.filter((x, i, a) => a.indexOf(x) === i), ["2.7/core"], "the only fight with nothing to ask is the side post for a Core player");
  ok(fights === 9 * 6 * 2 - 6 + 2 * 6 * 2 + 2 && pendings > 20 && wins > fights / 2, fights + " fights played, " + pendings + " answers went through confirm, " + wins + " won");
  const coreSide = B.create({ kind: "stop", stop: "2.7", allowSupplement: true, slips: salt.districts[1].stops.find((s) => s.sub === "2.7").slips }, freshPlayer({ tier: "core", supplement: false }), RQ, B.rng(2));
  ok(!coreSide.error && coreSide.rotes.length === 2, "a Core player who chooses the side post gets a fight there");
  /* the named sentences really are the ones the Rotes carry */
  for (const st of salt.districts[0].stops.concat(salt.districts[1].stops)) {
    const b = B.create({ kind: "stop", stop: st.sub, slips: st.slips }, freshPlayer(), RQ, B.rng(1));
    const byIdR = {}; RQ.forEach((q) => { byIdR[q.id] = q; });
    eq(b.rotes.slice(0, st.slips.length).map((r) => r.sentence), st.slips.map((id) => byIdR[id].wrong), "stop " + st.sub + ": the Rotes say the plot's sentences, first Rote first");
  }
});

group("everything together", () => {
  const store = fakeStorage(), clock = clockAt("2026-12-12");
  const w = makeWindow(store, null, dataFiles), L = w.LW, S = L.state; S._reset(store, clock);
  S.startSlot(0, { boat: "b", tier: "extended" });
  const b = L.battle.create({ kind: "stop", stop: "2.4" }, S.playerForBattle(), L.data.questions, L.battle.rng(77));
  let n = 0, crumbs = 0, missedId = null;
  while (!L.battle.isOver(b) && n < 100) {
    const ms = L.battle.moves(b).filter((m) => m.available), m = ms.find((x) => x.id === "setstraight") || ms[n % ms.length];
    L.battle.chooseMove(b, m.id, m.targets[0]);
    const q = L.battle.nextQuestion(b).question, wrong = n === 1;
    if (wrong) missedId = q.id;
    let s = L.battle.submitAnswer(b, wrong ? wrongAnswer(q) : rightAnswer(q));
    if (s.pending) s = L.battle.confirm(b, s.resultId, { overruled: false });
    crumbs += S.recordAnswer(s).crumbs;
    L.battle.enemyTurn(b); n++;
  }
  const res = L.battle.result(b), fin = S.finishBattle(res);
  ok(res.won && fin.firstClear && fin.newPages.length === res.pages.length && S.isCleared("2.4"), "a whole fight through the real save");
  eq(S.crumbs(), crumbs + 15, "crumbs: answers plus 5 for the win plus 10 for the first clear");
  ok(S.dueLater().length === 1 && S.dueLater()[0].id === missedId && S.dueLater()[0].on === "2026-12-13", "the one miss is a stray for tomorrow");
  clock.box.date = "2026-12-13";
  const p = S.playerForBattle();
  eq(p.due, [missedId], "tomorrow it is due");
  const b2 = L.battle.create({ kind: "strays" }, p, L.data.questions, L.battle.rng(1));
  ok(!b2.error && b2.rotes.length === 1 && b2.rotes[0].qid === missedId, "and a stray round can be fought with it");
});

/* ------------------------------------------------------------------ done ------------------ */
fs.rmSync(tmp, { recursive: true, force: true });
console.log((failed ? "FAILED: " : "All passed: ") + passed + " passed, " + failed + " failed (" + (passed + failed) + " checks)");
process.exit(failed ? 1 : 0);
