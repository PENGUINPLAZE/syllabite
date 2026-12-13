#!/usr/bin/env node
/* Builds site/game/data/questions.js and site/game/data/lessons.js for Low Water.
 *
 *   node site/tools/build-game-data.mjs [path/to/chemistry-0620.json] [options]
 *
 * Reads   the content library's dist file for Chemistry 0620
 *           (argument, or env LW_CONTENT, or /mnt/project-files/content/dist/chemistry-0620.json,
 *            or ../content/dist/chemistry-0620.json next to site/)
 *         site/game/data/src/chemistry-pack.json, the game-only questions (may be missing)
 * Writes  site/game/data/questions.js   LW.data.questions
 *         site/game/data/lessons.js     LW.data.lessons
 *
 * Options
 *   --pack <file>     another pack file (env LW_PACK)
 *   --out <dir>       another output folder (env LW_OUT)
 *   --strict          exit with code 1 if any pack question is rejected or any formula fails
 *   --show-cards      print every flashcard that was turned into multiple choice, for checking
 *   --quiet           no count table
 *
 * Markdown, KaTeX and mhchem are rendered here, so the browser needs only vendor/katex/katex.min.css
 * and its fonts. katex and marked are installed in work/tools-node (env LW_NODE_MODULES to move it):
 *   cd tools-node && npm install katex marked
 *
 * Nothing in the library is rewritten. A question fixed in the library is fixed in the game by
 * running this again. What the game leaves out of the library or mends on the way in is listed, with
 * reasons, in EXCLUDE, EXCLUDE_PARTS, SPLIT, REPAIR and CARD_SKIP below; the run prints every one
 * that applied and writes the list into the header of questions.js.
 *
 * Keywords: a pack line's keywords are all needed, and "a|b" (or a nested array ["a", "b"]) is one
 * keyword with alternatives. A library line's keyword list means any one of them, so it is joined
 * into a single "a|b|c" keyword.
 *
 * Formulas: KaTeX HTML with MathML beside it (output "htmlAndMathml"), so a screen reader reads the
 * formula. Each different formula is written once into a table at the top of the data file and put
 * back as the file loads, which took questions.js from 550 KB to about 340 KB with the page's HTML
 * unchanged. Dropping MathML for an aria-label of the TeX would save about 25 KB more and make
 * every formula read out as backslashes, so it is not done.
 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createRequire } from "node:module";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SITE = path.dirname(HERE);

/* The first playable slice: Chemistry topics 1 and 2. Add stop ids here to widen it. */
const STOPS = ["1.1", "1.2", "2.1", "2.2", "2.3", "2.4", "2.5", "2.6", "2.7"];
const KINDS = ["mcq", "numeric", "short", "setstraight", "order", "match", "spot"];
const CREDIT = "Syllabus wording \u00a9 Cambridge University Press & Assessment (IGCSE Chemistry 0620, 2026-2028).";

/* ------------------------------------------------------------------ library fixes ---------
 * The library is not rewritten. These lists say what the game leaves out of it or mends on the
 * way in, and why. Every one that applies is printed by the build and listed in the header of
 * questions.js and in bible/15-answer-mechanics.md. Source: the table "Library questions a person
 * should look at" in bible/14-questions.md. */

/* Whole library questions the game does not use. */
const EXCLUDE = new Map([
  ["chem-1.2-q05", "asks for a ratio and a sentence in one numeric answer, so only the number could be marked; its explanation leans on Graham's law, which is not on the syllabus"],
  ["chem-2.3-q05", "works backwards from a relative atomic mass to an abundance; point 2.3.4 only asks for the relative atomic mass from the abundances"],
  ["chem-2.6-q04", "graphene is not in the 0620 syllabus"]
]);
/* Single parts of structured questions the game does not use ("<question id>-<part label>"). */
const EXCLUDE_PARTS = new Map([
  ["chem-2.4-q05-c", "needs the idea that ions with higher charges attract more strongly, which the syllabus does not list"]
]);
/* Short questions that ask two things in one line and are split into one question per letter
   (see splitLettered). Named one by one, because the split only reads well when the stem is
   "<lead> (a) <this>, (b) <that>." */
const SPLIT = new Map([
  ["chem-1.1-q04", "one line asked for two changes of volume, marked on the words increase and decrease, so an answer with them the wrong way round found both words and got 2 of 2"]
]);
/* Mends to a library question's text before it is converted. fix(q) returns how many places it
   changed; 0 means the library has moved on and the mend is reported as stale. */
function swapAll(q, fields, from, to) {
  let n = 0;
  const one = (s) => { const parts = String(s).split(from); n += parts.length - 1; return parts.join(to); };
  for (const f of fields) {
    if (Array.isArray(q[f])) q[f] = q[f].map(one); else if (typeof q[f] === "string") q[f] = one(q[f]);
  }
  return n;
}
const REPAIR = new Map([
  ["chem-1.2-q02", { why: "formulae were typed as plain text (NH3); set as chemistry so the subscripts show",
    fix: (q) => ["NH3", "CO2", "Cl2", "N2"].reduce((n, f) => n + swapAll(q, ["options", "explanation"], f, "$\\ce{" + f + "}$"), 0) }],
  ["chem-2.2-q02", { why: "ions were typed as plain text (Mg2+, Cl-); set as chemistry so the charges show",
    fix: (q) => swapAll(q, ["options", "explanation"], "Mg2+", "$\\ce{Mg^2+}$") + swapAll(q, ["options", "explanation"], "Cl-", "$\\ce{Cl-}$") }],
  ["chem-2.3-q02", { why: "the nuclide was typed as plain text (27/13 Al 3+); set as a nuclide symbol",
    fix: (q) => swapAll(q, ["stem"], "27/13 Al 3+", "$^{27}_{13}\\text{Al}^{3+}$") }],
  ["chem-2.1-q04", { why: "the explanation used the word allotropes, which is not a syllabus term; the bracket is dropped",
    fix: (q) => swapAll(q, ["explanation"], " (allotropes, like diamond and graphite)", "") }]
]);
/* Flashcards that pass the automatic checks but give themselves away as multiple choice, because
   the other cards' answers are about something else or are a different shape. Checked by hand. */
const CARD_SKIP = new Map([
  ["chem-2.2-f04", "the answer is a configuration; no other card's answer is"],
  ["chem-2.3-f02", "the answer is a sum; no other card's answer is"],
  ["chem-2.5-f02", "the answer is one word; no other card's answer is"],
  ["chem-2.6-f01", "the answer is a pair of numbers; no other card's answer is"],
  ["chem-2.4-f06", "the only option about ions; the others are about molecules, graphite and isotopes"],
  ["chem-2.5-f05", "the only option about molecules; the others are about ions and graphite"],
  ["chem-2.6-f04", "the only option that mentions silicon"]
]);
/* What was done, for the report: { id, did: "left out" | "mended" | "split" | "card left as a card", why } */
const libraryNotes = [];
function noteLibrary(id, did, why) { libraryNotes.push({ id, did, why }); }

/* ------------------------------------------------------------------ arguments ------------- */
const argv = process.argv.slice(2);
const opt = { strict: false, quiet: false, showCards: false, pack: process.env.LW_PACK || "", out: process.env.LW_OUT || "", content: process.env.LW_CONTENT || "" };
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === "--strict") opt.strict = true;
  else if (a === "--quiet") opt.quiet = true;
  else if (a === "--show-cards") opt.showCards = true;
  else if (a === "--pack") opt.pack = argv[++i];
  else if (a === "--out") opt.out = argv[++i];
  else if (!a.startsWith("--")) opt.content = a;
  else { console.error("Unknown option " + a); process.exit(2); }
}
const contentPath = [opt.content, "/mnt/project-files/content/dist/chemistry-0620.json",
  path.join(SITE, "..", "content", "dist", "chemistry-0620.json")].filter(Boolean).find((p) => fs.existsSync(p));
if (!contentPath) { console.error("Cannot find chemistry-0620.json. Pass its path as the first argument."); process.exit(2); }
const packPath = opt.pack || path.join(SITE, "game", "data", "src", "chemistry-pack.json");
const outDir = opt.out || path.join(SITE, "game", "data");

/* ------------------------------------------------------------------ libraries ------------- */
const modDir = process.env.LW_NODE_MODULES || path.join(SITE, "..", "tools-node");
let katex, marked;
try {
  const req = createRequire(pathToFileURL(path.join(modDir, "package.json")));
  katex = req("katex");
  req("katex/contrib/mhchem");
  marked = req("marked").marked;
} catch (e) {
  console.error("katex and marked are not installed in " + modDir + "\n  cd " + modDir + " && npm install katex marked\n" + e.message);
  process.exit(2);
}

/* The marker's own word rules, so keywords made here match the way answers are read there. */
const sandbox = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(SITE, "game", "js", "marking.js"), "utf8"), sandbox);
const M = sandbox.window.LW.marking;

/* ------------------------------------------------------------------ rendering ------------- */
const problems = [];
let where = "";
function problem(msg) { problems.push((where ? where + ": " : "") + msg); }

function tex(src, display) {
  try {
    return katex.renderToString(src, { displayMode: display, throwOnError: true, output: "htmlAndMathml", strict: "ignore" });
  } catch (e) {
    problem("formula failed: " + src + " (" + e.message.split("\n")[0] + ")");
    return "<code>" + esc(src) + "</code>";
  }
}
function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }

/* Every formula's HTML is kept once, in this table. In the built text "\u0001<n>\u0001" stands for
   formula n; the data files carry the table and put the HTML back when they load. One formula is
   0.5 to 3 KB of spans and the same seventy or so are used hundreds of times. */
const FORMULA = "\u0001";
const formulas = [], formulaAt = new Map();
function formulaToken(html) {
  if (!formulaAt.has(html)) { formulaAt.set(html, formulas.length); formulas.push(html); }
  return FORMULA + formulaAt.get(html) + FORMULA;
}
function expand(text) { return String(text).replace(/\u0001(\d+)\u0001/g, (_, i) => formulas[+i]); }

/* Pull the maths out first so Markdown cannot touch it, then put the rendered HTML back. */
function render(text, block) {
  if (text == null) return "";
  const held = [];
  const hold = (html) => { held.push(html); return "\u0000" + (held.length - 1) + "\u0000"; };
  let s = String(text).replace(/\r\n?/g, "\n");
  s = s.replace(/\$\$([\s\S]+?)\$\$/g, (_, t) => hold(tex(t.trim(), true)));
  s = s.replace(/\$((?:\\.|[^$\\\n])+?)\$/g, (_, t) => hold(tex(t.trim(), false)));
  let html = block ? marked.parse(s, { gfm: true, breaks: false }) : marked.parseInline(s, { gfm: true });
  html = html.replace(/\u0000(\d+)\u0000/g, (_, i) => formulaToken(held[+i])).trim();
  html = html.replace(/<table>/g, '<div class="lw-table"><table>').replace(/<\/table>/g, "</table></div>");
  return html;
}
function needsBlock(text) { return /\n\s*\n|\n\s*\||^\s*\||\n\s*[-*] |\n\s*\d+\. |\$\$/.test(String(text)); }
function rich(text) { return needsBlock(text) ? render(text, true) : render(String(text).trim(), false); }
function inline(text) { return render(String(text == null ? "" : text).trim(), false); }
function plain(text) {
  return String(text == null ? "" : text).replace(/\$\\ce\{([^}]*)\}\$/g, "$1").replace(/\$([^$]*)\$/g, "$1")
    .replace(/\*\*|__|`/g, "").replace(/\s+/g, " ").trim();
}

/* ------------------------------------------------------------------ read the library ------ */
const lib = JSON.parse(fs.readFileSync(contentPath, "utf8"));
const pointInfo = {};           // "2.4.5" -> {tier, text, stop}
const stopInfo = {};            // "2.4" -> {title, topic}
for (const topic of lib.syllabus.topics) {
  for (const sub of topic.subtopics) {
    if (!STOPS.includes(sub.id)) continue;
    stopInfo[sub.id] = { title: sub.title, topic: { id: topic.id, title: topic.title }, points: sub.points };
    for (const p of sub.points) pointInfo[p.id] = { tier: p.tier === "supplement" ? "supplement" : "core", text: p.text, stop: sub.id };
  }
}
const lessonByStop = {};
for (const l of lib.lessons) {
  const stop = String(l.meta.id).replace(/^chem-/, "");
  if (STOPS.includes(stop)) lessonByStop[stop] = l;
}
for (const s of STOPS) if (!lessonByStop[s] || !stopInfo[s]) { console.error("The library has no lesson or syllabus entry for stop " + s); process.exit(2); }

function tierOf(points, fallback) {
  const known = (points || []).filter((p) => pointInfo[p]);
  if (!known.length) return fallback || "core";
  return known.some((p) => pointInfo[p].tier === "supplement") ? "supplement" : "core";
}

/* ------------------------------------------------------------------ mark schemes ---------- */
/* A mark-scheme line without keywords gets them from its own text. "a / b" are alternatives;
   brackets hold optional words; "walls/inside" is one slot that either word fills. */
const ROMAN = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8 };
function altsFrom(text) {
  let t = plain(text).replace(/^\s*(?:[MAB]\d+|\([a-z]\)|\([ivx]+\))\s+/i, "");
  t = t.replace(/\([^)]*\)/g, " ").replace(/\[[^\]]*\]/g, " ");
  const alts = [];
  for (const part of t.split(/\s+\/\s+|\s+OR\s+/)) {
    const slots = [];
    let prev = "";
    for (const tok of part.split(/\s+/)) {
      if (!tok) continue;
      /* "Group I": the marker's word list drops a lone "i", so the numeral is kept by hand, and
         "Group 1" earns the same mark */
      const roman = /^group$/i.test(prev) ? ROMAN[tok.replace(/[.,;:]+$/, "")] : 0;
      prev = tok;
      if (roman) { slots.push(tok.replace(/[.,;:]+$/, "").toLowerCase() + "|" + roman); continue; }
      if (/[a-z0-9]\/[a-z0-9]/i.test(tok)) {
        const sides = tok.split("/").map((x) => M.words(x).join(" ")).filter(Boolean);
        if (sides.length) slots.push(sides.join("|"));
      } else for (const w of M.words(tok)) slots.push(w);
    }
    const uniq = [...new Set(slots)];
    if (uniq.length) alts.push(uniq);
  }
  return alts;
}
/* In the library a line's keywords are signals: any one of them shows the point was made
   (["intermolecular", "between molecules"]). In the pack every keyword is needed, and one keyword
   may hold alternatives ("slide|move past"). The game uses the pack's form, so library lists are
   joined into one keyword of alternatives. */
function schemeFrom(list, anyOf) {
  return (list || []).map((pt) => {
    const o = { text: inline(pt.text), marks: Math.max(1, Number(pt.marks) || 1) };
    /* a nested array is a list of alternatives: ["ion", ["free", "mobile"]] becomes ["ion", "free|mobile"] */
    const alt = (k) => (Array.isArray(k) ? k.flat(Infinity) : [k]).map((x) => String(x).trim()).filter(Boolean).join("|");
    const keys = Array.isArray(pt.keywords) ? (anyOf ? [alt(pt.keywords)] : pt.keywords.map(alt)).filter(Boolean) : [];
    if (keys.length) o.keywords = keys;
    else o.alts = altsFrom(pt.text);
    return o;
  });
}

/* ------------------------------------------------------------------ library questions ----- */
const questions = [];
const seenIds = new Set();
function push(q) {
  if (seenIds.has(q.id)) { problem("duplicate id " + q.id + " dropped"); return; }
  seenIds.add(q.id); questions.push(q);
}

function stripLetters(options) {
  const letters = "ABCDEF";
  const all = options.every((o, i) => new RegExp("^" + letters[i] + "(?:[\\s.):]+|$)").test(String(o)));
  if (!all) return { options: options.map(String), lettered: false };
  const stripped = options.map((o) => String(o).replace(/^[A-F][\s.):]*/, "").trim());
  if (stripped.some((o) => !o)) return { options: options.map(String), lettered: true };   // options are just "A", "B"...
  return { options: stripped, lettered: false };
}
function answerIndex(answer, n) {
  if (typeof answer === "number") return answer >= 0 && answer < n ? answer : -1;
  const m = /^\s*([A-F])\s*$/i.exec(String(answer));
  if (m) { const i = "ABCDEF".indexOf(m[1].toUpperCase()); return i < n ? i : -1; }
  return -1;
}
function fixedOrder(options, lettered) {
  return lettered || options.some((o) => /\b(both|neither|all of|none of|[A-D] and [A-D])\b/.test(o));
}

/* A short question that asks two things in one line, "... when (a) this, (b) that", with one
   mark-scheme line per letter, is marked by keywords from both lines at once: "increase" and
   "decrease" the wrong way round would still find both words. It becomes one question per letter.
   Only for the ids in SPLIT. */
function splitLettered(q) {
  const stem = String(q.stem || ""), marks = [...stem.matchAll(/\(([a-h])\)\s*/g)], ms = q.mark_scheme || [];
  if (marks.length < 2 || !ms.length || !ms.every((m) => /^\s*\([a-h]\)/.test(String(m.text)))) return null;
  const lead = stem.slice(0, marks[0].index).trim();
  const parts = marks.map((m, i) => {
    const text = stem.slice(m.index + m[0].length, i + 1 < marks.length ? marks[i + 1].index : undefined).trim().replace(/[\s,;.]+$/, "");
    const lines = ms.filter((x) => new RegExp("^\\s*\\(" + m[1] + "\\)").test(String(x.text)))
      .map((x) => ({ ...x, text: String(x.text).replace(/^\s*\([a-h]\)\s*/, "") }));
    return { label: m[1], type: "short", prompt: lead + " " + text + ".", mark_scheme: lines, explanation: q.explanation };
  });
  return lead && parts.every((p) => p.mark_scheme.length && p.prompt.length > lead.length + 2) ? parts : null;
}

function fromLibraryQuestion(q, stop) {
  if (EXCLUDE.has(q.id)) return noteLibrary(q.id, "left out", EXCLUDE.get(q.id));
  if (REPAIR.has(q.id)) {
    q = JSON.parse(JSON.stringify(q));
    if (REPAIR.get(q.id).fix(q) > 0) noteLibrary(q.id, "mended", REPAIR.get(q.id).why);
    else problem("the mend for this question no longer applies (the library text has changed)");
  }
  const base = { id: q.id, stop, points: q.points || [], tier: tierOf(q.points), level: q.level || "core", src: "library" };
  if (q.type === "mcq") {
    const s = stripLetters(q.options || []);
    const ans = answerIndex(q.answer, s.options.length);
    if (s.options.length < 2 || ans < 0) return problem("mcq has no usable answer");
    const out = { ...base, kind: "mcq", stem: rich(q.stem), options: s.options.map(inline), answer: ans, why: rich(q.explanation || "") };
    if (fixedOrder(s.options, s.lettered)) out.fixed = true;
    return push(out);
  }
  if (q.type === "numeric") return push(numericFrom(q, base, q.stem, q.explanation));
  const lettered = q.type === "short" && SPLIT.has(q.id) ? splitLettered(q) : null;
  if (lettered) noteLibrary(q.id, "split", SPLIT.get(q.id) + "; now " + lettered.map((p) => q.id + "-" + p.label).join(" and "));
  else if (SPLIT.has(q.id)) problem("cannot split this question any more (the library text has changed); used whole");
  if (q.type === "short" && !lettered) return push(shortFrom(q, base, q.stem, q.explanation));
  if (q.type === "structured" || lettered) {
    const parts = (lettered || q.parts || []).filter((p) => p.type === "short" || p.type === "numeric").filter((p) => {
      const pid = q.id + "-" + p.label;
      if (EXCLUDE_PARTS.has(pid)) noteLibrary(pid, "left out", EXCLUDE_PARTS.get(pid));
      return !EXCLUDE_PARTS.has(pid);
    });
    parts.forEach((p, i) => {
      const b = { ...base, id: q.id + "-" + p.label, group: q.id, part: p.label, partIndex: i, partCount: parts.length };
      if (q.context) b.context = rich(q.context);
      if (/\(\s*[a-z]\s*\)|your answer|\bpart [a-z]\b|\babove\b/i.test(p.prompt || "")) b.solo = false;
      push(p.type === "numeric" ? numericFrom(p, b, p.prompt, p.explanation || q.explanation) : shortFrom(p, b, p.prompt, p.explanation || q.explanation));
    });
  }
  /* drawing and extended are left on the classic side of the site */
}
function numericFrom(src, base, stem, explanation) {
  const a = src.answer || {};
  const out = { ...base, kind: "numeric", stem: rich(stem),
    answer: { value: Number(a.value), unit: a.unit || "", tolerance: Number(a.tolerance) || 0 },
    why: rich(explanation || (src.mark_scheme || []).map((m) => m.text).join("; ")) };
  if (a.sig_figs) out.sigFigs = a.sig_figs;
  if (Array.isArray(src.units)) out.units = src.units;
  if (src.mark_scheme) out.working = src.mark_scheme.map((m) => inline(String(m.text).replace(/^\s*[MAB]\d+\s+/, "")));
  if (!isFinite(out.answer.value)) problem("numeric answer is not a number");
  return out;
}
function shortFrom(src, base, stem, explanation) {
  const scheme = schemeFrom(src.mark_scheme, true);
  const total = scheme.reduce((n, p) => n + p.marks, 0);
  const marks = Math.min(Number(src.max) || Number(src.marks) || total, total || 1);
  const out = { ...base, kind: "short", stem: rich(stem), marks, scheme,
    accept: (src.accept || []).map(plain), reject: (src.reject || []).map(plain),
    model: src.model_answer ? rich(src.model_answer) : "",
    why: rich(explanation || src.model_answer || (src.mark_scheme || []).map((m) => m.text).join("; ")) };
  return out;
}

/* ------------------------------------------------------------------ flashcards ------------ */
/* A card becomes multiple choice only when three other cards' backs make honest wrong options:
   the same sort of answer, a similar length, not a longer or shorter way of saying the right
   answer, and (for a Core card) written for Core. */
function cardClass(front) {
  const f = front.trim().toLowerCase();
  if (/^(define|what is (a|an)\b|what is meant by|describe)/.test(f)) return "describe";
  if (/^why\b/.test(f)) return "why";
  return "other";
}
function contentSet(text) { return new Set(M.words(plain(text)).map((w) => M.stem(w))); }
function overlap(a, b) {
  let n = 0; for (const x of a) if (b.has(x)) n++;
  return n / Math.max(1, Math.min(a.size, b.size));
}
function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

const cards = [];
STOPS.forEach((stop, si) => (lessonByStop[stop].flashcards || []).forEach((c) => cards.push({ ...c, stop, si,
  topic: stopInfo[stop].topic.id, cls: cardClass(c.front), set: contentSet(c.back), len: plain(c.back).length,
  ctier: c.tier === "supplement" ? "supplement" : tierOf(c.points) })));

function cardToMcq(card) {
  if (CARD_SKIP.has(card.id)) { noteLibrary(card.id, "card left as a card", CARD_SKIP.get(card.id)); return null; }
  if (card.cls === "other") return null;
  const frontSet = contentSet(card.front);
  const pool = cards.filter((o) => o.id !== card.id && o.cls === card.cls && o.topic === card.topic &&
      Math.abs(o.si - card.si) <= 2 && (card.ctier === "supplement" || o.ctier === "core"))
    .filter((o) => o.len <= card.len * 3 && o.len * 3 >= card.len)
    .filter((o) => overlap(o.set, card.set) < 0.75)
    /* a wrong option that is the textbook answer to nearly the same question would be unfair */
    .filter((o) => overlap(contentSet(o.front), frontSet) < 0.75 || o.stop === card.stop)
    .sort((a, b) => Math.abs(a.si - card.si) - Math.abs(b.si - card.si) || (hash(card.id + a.id) - hash(card.id + b.id)));
  const picked = [];
  for (const o of pool) {
    if (picked.every((p) => overlap(p.set, o.set) < 0.75)) picked.push(o);
    if (picked.length === 3) break;
  }
  if (picked.length < 3) return null;
  /* the right answer must not be the only option that repeats a word of the question */
  const echo = [...card.set].filter((w) => frontSet.has(w) && !picked.some((o) => o.set.has(w)));
  if (echo.length) { noteLibrary(card.id, "card left as a card", "the right answer is the only option that repeats a word from the question (" + echo.join(", ") + ")"); return null; }
  const opts = [card, ...picked];
  /* fixed, shuffled-looking order; the game shuffles again when it asks */
  const order = [0, 1, 2, 3].sort((a, b) => hash(card.id + ":" + a) - hash(card.id + ":" + b));
  return { id: card.id, stop: card.stop, points: card.points || [], tier: card.ctier, level: "core", src: "library", card: true,
    kind: "mcq", stem: inline(card.front), options: order.map((i) => inline(opts[i].back)), answer: order.indexOf(0),
    why: inline(card.front + " " + card.back) };
}

/* ------------------------------------------------------------------ the pack -------------- */
function collectPack(node, out) {
  if (Array.isArray(node)) node.forEach((n) => collectPack(n, out));
  else if (node && typeof node === "object") {
    if (typeof node.kind === "string" && typeof node.id === "string") out.push(node);
    else Object.values(node).forEach((n) => collectPack(n, out));
  }
  return out;
}
function isText(x) { return typeof x === "string" && x.trim().length > 0; }

function fromPack(p) {
  const fail = (msg) => { problem("pack question rejected: " + msg); return null; };
  if (!/^[a-z0-9][a-z0-9.-]*$/.test(p.id)) return fail("id must be lowercase letters, digits, dots and hyphens");
  if (!KINDS.includes(p.kind)) return fail("unknown kind " + p.kind);
  const points = Array.isArray(p.points) ? p.points.map(String) : [];
  const stop = p.stop ? String(p.stop) : (points[0] || "").split(".").slice(0, 2).join(".");
  if (!STOPS.includes(stop)) return fail("stop " + JSON.stringify(stop) + " is not in the slice");
  const unknown = points.filter((x) => !pointInfo[x]);
  if (unknown.length) return fail("unknown syllabus point " + unknown.join(", "));
  if (!points.length) return fail("no syllabus points");
  let tier = p.tier === "core" || p.tier === "supplement" ? p.tier : tierOf(points);
  if (tier === "core" && tierOf(points) === "supplement") { problem("marked core but tests a supplement point; kept as supplement"); tier = "supplement"; }
  const q = { id: p.id, stop, points, tier, level: p.level || (tier === "supplement" ? "extended" : "core"), src: "pack", kind: p.kind };
  if (isText(p.context)) q.context = rich(p.context);
  const why = isText(p.why) ? p.why : p.explanation;
  if (!isText(why)) return fail("no explanation (why)");
  q.why = rich(why);

  if (p.kind === "mcq") {
    if (!isText(p.stem)) return fail("no stem");
    if (!Array.isArray(p.options) || p.options.length !== 4 || !p.options.every(isText)) return fail("mcq needs four options");
    const s = stripLetters(p.options), ans = answerIndex(p.answer, 4);
    if (ans < 0) return fail("answer must be 0 to 3 or A to D");
    if (new Set(s.options.map((o) => o.trim().toLowerCase())).size !== 4) return fail("two options are the same");
    q.stem = rich(p.stem); q.options = s.options.map(inline); q.answer = ans;
    if (p.fixed || fixedOrder(s.options, s.lettered)) q.fixed = true;
  } else if (p.kind === "numeric") {
    if (!isText(p.stem)) return fail("no stem");
    const a = p.answer || {};
    if (typeof a.value !== "number" || !isFinite(a.value)) return fail("answer.value must be a number");
    q.stem = rich(p.stem);
    q.answer = { value: a.value, unit: a.unit ? String(a.unit) : "", tolerance: Math.abs(Number(a.tolerance) || 0) };
    if (Array.isArray(p.units)) q.units = p.units.map(String);
    if (p.askUnit) q.askUnit = true;
    if (a.sig_figs || p.sigFigs) q.sigFigs = Number(a.sig_figs || p.sigFigs);
    if (Array.isArray(p.working)) q.working = p.working.map(inline);
  } else if (p.kind === "short") {
    if (!isText(p.stem)) return fail("no stem");
    if (!Array.isArray(p.scheme) || !p.scheme.length || !p.scheme.every((s) => s && isText(s.text))) return fail("short needs a scheme of {text, keywords}");
    q.stem = rich(p.stem);
    q.scheme = schemeFrom(p.scheme);
    if (q.scheme.some((s) => !s.keywords && !(s.alts && s.alts.length))) return fail("a scheme line has no usable keywords");
    const total = q.scheme.reduce((n, s) => n + s.marks, 0);
    q.marks = Math.min(Number(p.marks) || total, total);
    q.accept = (p.accept || []).map(plain); q.reject = (p.reject || []).map(plain);
    q.model = isText(p.model) ? rich(p.model) : "";
  } else if (p.kind === "setstraight") {
    if (!isText(p.wrong) || !isText(p.right)) return fail("setstraight needs wrong and right");
    if (!Array.isArray(p.options) || p.options.length !== 4 || !p.options.every(isText)) return fail("setstraight needs four options");
    const ans = answerIndex(p.answer, 4);
    if (ans < 0) return fail("answer must be 0 to 3 or A to D");
    q.stem = isText(p.stem) ? rich(p.stem) : "What is wrong with this?";
    q.wrong = inline(p.wrong); q.right = inline(p.right); q.options = p.options.map(inline); q.answer = ans;
  } else if (p.kind === "order") {
    if (!isText(p.stem)) return fail("no stem");
    if (!Array.isArray(p.items) || p.items.length < 3 || p.items.length > 6 || !p.items.every(isText)) return fail("order needs 3 to 6 items");
    if (new Set(p.items.map((o) => o.trim().toLowerCase())).size !== p.items.length) return fail("two items are the same");
    q.stem = rich(p.stem); q.items = p.items.map(inline);
  } else if (p.kind === "match") {
    if (!isText(p.stem)) return fail("no stem");
    if (!Array.isArray(p.pairs) || p.pairs.length < 3 || p.pairs.length > 5 ||
        !p.pairs.every((x) => Array.isArray(x) && x.length === 2 && x.every(isText))) return fail("match needs 3 to 5 [left, right] pairs");
    if (new Set(p.pairs.map((x) => x[1].trim().toLowerCase())).size !== p.pairs.length) return fail("two right-hand items are the same");
    q.stem = rich(p.stem); q.pairs = p.pairs.map((x) => [inline(x[0]), inline(x[1])]);
  } else if (p.kind === "spot") {
    if (!Array.isArray(p.lines) || p.lines.length < 3 || p.lines.length > 5 || !p.lines.every(isText)) return fail("spot needs 3 to 5 lines");
    const ans = answerIndex(p.answer, p.lines.length);
    if (ans < 0) return fail("answer must be the index of the wrong line");
    if (!isText(p.fix)) return fail("spot needs fix");
    q.stem = isText(p.stem) ? rich(p.stem) : "One of these lines is wrong. Which one?";
    q.lines = p.lines.map(inline); q.answer = ans; q.fix = inline(p.fix);
  }
  return q;
}

/* ------------------------------------------------------------------ lessons --------------- */
function sections(md) {
  const out = {}; let name = null;
  for (const line of String(md).replace(/\r\n?/g, "\n").split("\n")) {
    const m = /^##\s+(.+?)\s*$/.exec(line);
    if (m && !line.startsWith("###")) { name = m[1]; out[name] = []; } else if (name) out[name].push(line);
  }
  for (const k of Object.keys(out)) out[k] = out[k].join("\n").trim();
  return out;
}
function bullets(md) {
  const items = [];
  for (const line of String(md || "").split("\n")) {
    const m = /^\s*[-*]\s+(.*)$/.exec(line);
    if (m) items.push(m[1]); else if (items.length && line.trim()) items[items.length - 1] += " " + line.trim();
  }
  return items;
}
function keyBlocks(md) {
  const blocks = []; let cur = null;
  for (const line of String(md || "").split("\n")) {
    const m = /^###\s+\[([^\]]+)\]\s*(.*?)\s*(?:\{(\w+)\})?\s*$/.exec(line);
    if (m) { cur = { points: m[1].split(",").map((x) => x.trim()), heading: m[2], tier: m[3] || "core", lines: [] }; blocks.push(cur); }
    else if (/^###\s+/.test(line)) { cur = null; }
    else if (cur) cur.lines.push(line);
  }
  for (const b of blocks) {
    /* text diagrams in the notes are specs for a drawing, not something to show a student */
    b.md = b.lines.join("\n").replace(/```[\s\S]*?```/g, "").replace(/^\(The site should render[^\n]*\)\s*$/gm, "").trim();
  }
  return blocks;
}

function buildLessons() {
  const stops = {}, pages = {};
  for (const stop of STOPS) {
    where = "lesson " + stop;
    const lesson = lessonByStop[stop], info = stopInfo[stop], sec = sections(lesson.body_markdown);
    const blocks = keyBlocks(sec["Key notes"]);
    stops[stop] = {
      stop, lesson: lesson.meta.id, title: info.title, topic: info.topic, minutes: lesson.meta.est_minutes || null,
      oneMinute: render(sec["In one minute"] || "", true),
      mistakes: bullets(sec["Common mistakes"]).map(inline),
      points: info.points.map((p) => ({ id: p.id, tier: pointInfo[p.id].tier, text: p.text }))
    };
    for (const p of info.points) {
      let block = blocks.find((b) => b.points.includes(p.id));
      if (!block && blocks.length) {
        const want = contentSet(p.text);
        block = blocks.map((b) => ({ b, s: overlap(contentSet(b.heading + " " + b.md), want) })).sort((x, y) => y.s - x.s)[0].b;
      }
      if (!block) problem("no Key notes block for point " + p.id);
      pages[p.id] = {
        point: p.id, stop, tier: pointInfo[p.id].tier, text: p.text,
        heading: block ? plain(block.heading) : info.title,
        html: block ? render(block.md, true) : "",
        shares: block ? block.points.filter((x) => x !== p.id && pointInfo[x]) : []
      };
    }
  }
  where = "";
  return { credit: CREDIT, syllabus: lib.syllabus.code + " " + lib.syllabus.syllabus_years, order: STOPS.slice(), stops, pages };
}

/* ------------------------------------------------------------------ run ------------------- */
for (const stop of STOPS) {
  for (const q of lessonByStop[stop].questions || []) { where = q.id; fromLibraryQuestion(q, stop); }
}
const madeCards = [];
for (const c of cards) { where = c.id; const q = cardToMcq(c); if (q) { push(q); madeCards.push(q); } }

let packCount = 0, packSeen = 0, packNote = "";
if (fs.existsSync(packPath)) {
  let raw = null;
  try { raw = JSON.parse(fs.readFileSync(packPath, "utf8")); }
  catch (e) { where = ""; problem("pack file is not valid JSON yet, skipped (" + e.message + ")"); packNote = "unreadable"; }
  if (raw) for (const p of collectPack(raw, [])) {
    packSeen++; where = p.id;
    const q = fromPack(p);
    if (q) { const before = questions.length; push(q); if (questions.length > before) packCount++; }
  }
} else packNote = "missing";
where = "";

const stopOrder = (s) => STOPS.indexOf(s);
questions.sort((a, b) => stopOrder(a.stop) - stopOrder(b.stop) || (a.src === b.src ? 0 : a.src === "library" ? -1 : 1) || a.id.localeCompare(b.id, "en", { numeric: true }));
const lessons = buildLessons();

function js(value) { return JSON.stringify(value).replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029").replace(/<\/script/gi, "<\\/script"); }

/* One data file: the formulas it uses, once each, then the data with tokens, opened as it loads.
   `lines` is the data as JS source lines (already through js()). */
function dataFile(header, name, lines, wrap) {
  const used = [], at = new Map();
  const body = lines.map((line) => line.replace(/\\u0001(\d+)\\u0001/g, (_, i) => {
    if (!at.has(i)) { at.set(i, used.length); used.push(formulas[+i]); }
    return "\\u0001" + at.get(i) + "\\u0001";
  }));
  return `/* ${header}
 */
(function () {
  "use strict";
  window.LW = window.LW || {}; LW.data = LW.data || {};
  /* F holds each formula's HTML once. In the data, "\\u0001<n>\\u0001" stands for F[n]; open() puts
     the HTML back, so what the game reads is plain HTML with nothing left to expand. */
  var F = [
${used.map(js).join(",\n")}
  ];
  function open(v) {
    if (typeof v === "string") return v.indexOf("\\u0001") < 0 ? v : v.replace(/\\u0001(\\d+)\\u0001/g, function (_, i) { return F[+i]; });
    if (v && typeof v === "object") for (var k in v) v[k] = open(v[k]);
    return v;
  }
  LW.data.${name} = open(${wrap[0]}
${body.join(",\n")}
${wrap[1]});
})();
`;
}
const fixesText = libraryNotes.length
  ? libraryNotes.map((n) => " *   " + n.id + "  " + n.did + ": " + n.why).join("\n")
  : " *   (none)";
const stamp = "Generated by site/tools/build-game-data.mjs. Do not edit by hand: fix the library or the pack and run it again.";

const questionsJs = dataFile(`${stamp}
 *
 * LW.data.questions: array of questions for stops ${STOPS[0]} to ${STOPS[STOPS.length - 1]} (Chemistry 0620).
 * All text fields are HTML, already rendered (KaTeX needs only vendor/katex/katex.min.css).
 *
 * Every question:
 *   id       string, never changes. Library ids are the library's own ("chem-2.4-q01"); one part of
 *            a structured question is "<parent id>-<label>" ("chem-2.4-q05-b"); a flashcard turned
 *            into multiple choice keeps the card's id ("chem-2.4-f01") and has card: true.
 *   stop     "2.4"            points  ["2.4.5", ...] syllabus points it tests
 *   tier     "core" | "supplement" (supplement if any point is Extended-only)
 *   level    "core" | "extended" | "challenge" (the library's difficulty label)
 *   src      "library" | "pack"
 *   kind     "mcq" | "numeric" | "short" | "setstraight" | "order" | "match" | "spot"
 *   stem     HTML             why     HTML shown after a wrong answer
 *   context  HTML, optional shared text shown above the stem
 * Parts of a structured question also have:
 *   group    parent id        part    "a", "b"...     partIndex, partCount   position among the parts kept
 *   solo     false when the part only makes sense after the one before it (Chorus last sheet only)
 * By kind:
 *   mcq          options [HTML x4], answer (index). fixed: true means do not shuffle the options.
 *   numeric      answer {value, unit, tolerance}; optional units [other accepted spellings],
 *                askUnit (the unit must be typed), sigFigs, working [HTML lines of the method]
 *   short        marks, scheme [{text HTML, marks, keywords [..] or alts [[..], ..]}],
 *                accept [..], reject [..], model (HTML or "")
 *                keywords: every item must be in the answer; "a|b c" inside an item means a, or b and c.
 *                alts (made from the line's text when it had no keywords): any one list, six words in ten.
 *   setstraight  wrong (the Rote's sentence), options [x4], answer (index), right (corrected sentence)
 *   order        items [in the correct order]
 *   match        pairs [[left, right], ...]
 *   spot         lines [..], answer (index of the wrong line), fix (the corrected line)
 *
 * Formulas are KaTeX HTML with MathML beside it for screen readers (see F below).
 *
 * Library entries the build left out or mended (reasons in tools/build-game-data.mjs):
${fixesText}`, "questions", questions.map(js), ["[", "]"]);

const lessonsJs = dataFile(`${stamp}
 *
 * LW.data.lessons = {
 *   credit    the line to show wherever syllabus wording appears
 *   syllabus  "0620 2026-2028"
 *   order     stop ids in syllabus order
 *   stops     { "2.4": { stop, lesson ("chem-2.4"), title, topic {id, title}, minutes,
 *                        oneMinute (HTML of the lesson's "In one minute"),
 *                        mistakes [HTML, one per "Common mistakes" bullet],
 *                        points [{id, tier ("core" | "supplement"), text (syllabus wording)}] } }
 *   pages     { "2.4.5": { point, stop, tier, text (syllabus wording), heading (title of the notes
 *                          block), html (the Key notes block for this point), shares [other point
 *                          ids taught by the same block] } }      one Almanac page per syllabus point
 * }
 * ${CREDIT}`, "lessons", [js(lessons)], ["", ""]);

fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, "questions.js"), questionsJs);
fs.writeFileSync(path.join(outDir, "lessons.js"), lessonsJs);

/* ------------------------------------------------------------------ report ---------------- */
if (opt.showCards) {
  console.log("Flashcards turned into multiple choice:");
  for (const q of madeCards) {
    const show = (s) => s.replace(/\u0001\d+\u0001/g, "[formula]").replace(/<[^>]+>/g, "");
    console.log("  " + q.id + "  " + show(q.stem));
    q.options.forEach((o, i) => console.log("     " + (i === q.answer ? "*" : " ") + " " + show(o)));
  }
}
if (!opt.quiet) {
  const cols = [];
  for (const k of KINDS) for (const t of ["core", "supplement"]) cols.push([k, t]);
  const head = ["stop"].concat(KINDS.map((k) => k.slice(0, 7))).concat(["all"]);
  const line = (cells) => cells.map((c, i) => String(c).padEnd(i === 0 ? 6 : 9)).join("");
  console.log("Questions per stop and kind, written core+supplement");
  console.log(line(head));
  const total = {};
  for (const stop of STOPS.concat(["all"])) {
    const cells = [stop];
    let all = 0;
    for (const k of KINDS) {
      const c = questions.filter((q) => (stop === "all" || q.stop === stop) && q.kind === k && q.tier === "core").length;
      const s = questions.filter((q) => (stop === "all" || q.stop === stop) && q.kind === k && q.tier === "supplement").length;
      cells.push(c + "+" + s); all += c + s;
    }
    cells.push(all); console.log(line(cells));
  }
  const groups = new Set(questions.filter((q) => q.group).map((q) => q.group)).size;
  console.log(`\n${questions.length} questions: ${questions.filter((q) => q.src === "library").length} from the library ` +
    `(${madeCards.length} of ${cards.length} flashcards made multiple choice, ${groups} structured questions kept as parts), ` +
    `${packCount} from the pack` + (packNote ? ` (pack ${packNote}: ${packPath})` : packSeen > packCount ? ` (${packSeen - packCount} rejected)` : "") + ".");
  console.log(`${Object.keys(lessons.pages).length} Almanac pages for ${STOPS.length} stops.`);
  const kb = (s) => Math.round(Buffer.byteLength(s) / 1024) + " KB";
  console.log(`${formulas.length} different formulas, each stored once: questions.js ${kb(questionsJs)}, lessons.js ${kb(lessonsJs)}.`);
  if (libraryNotes.length) {
    console.log("\nLibrary entries left out or mended (" + libraryNotes.length + "):");
    for (const n of libraryNotes) console.log("  " + n.id + "  " + n.did + ": " + n.why);
  }
  console.log("Wrote " + path.relative(process.cwd(), path.join(outDir, "questions.js")) + " and lessons.js from " + contentPath);
}
if (problems.length) {
  console.log("\n" + problems.length + " thing(s) to look at:");
  for (const p of problems) console.log("  - " + p);
  if (opt.strict) process.exit(1);
}
