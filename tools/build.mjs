#!/usr/bin/env node
// Builds site/data/ from content/dist/*.json and content/links/*.yaml.
//   data/subjects.js          index: subjects > topics > lessons
//   data/questions.js         plain multiple-choice questions for the daily five
//   data/lessons/<key>.js     full lessons, questions, flashcards and links (loaded when a notebook opens)
// Needs marked and js-yaml. Install them anywhere and point SYB_MODULES at that folder:
//   mkdir /tmp/sbuild && cd /tmp/sbuild && npm i marked@14 js-yaml@4
//   SYB_MODULES=/tmp/sbuild node site/tools/build.mjs
// Run content/_tools/validate.py first so dist/ is fresh. Maths stays as $...$ in the output
// and is drawn in the browser by the KaTeX copy in vendor/.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const req = createRequire(process.env.SYB_MODULES ? path.join(process.env.SYB_MODULES, "x.js") : import.meta.url);
const { marked } = req("marked");
const yaml = req("js-yaml");
const ROOT = path.resolve(here, "..", "..");
const DIST = path.join(ROOT, "content", "dist");
const LINKS = path.join(ROOT, "content", "links");
const OUT = path.resolve(here, "..", "data");

// key = the #name in the address bar. exam = first written paper, June 2027, zone 5 (from the plan; re-check before launch).
const SUBJECTS = [
  ["chemistry", "chemistry-0620", "Chemistry", ["2027-04-27", "PM", "theory papers"]],
  ["physics", "physics-0625", "Physics", null],
  ["biology", "biology-0610", "Biology", ["2027-04-26", "PM", "theory papers"]],
  ["maths", "mathematics-0580", "Maths", ["2027-04-28", "AM", "Paper 1 or 2"]],
  ["cs", "computer-science-0478", "Computer Science", ["2027-05-10", "PM", "Paper 1"]],
  ["dt", "design-technology-0445", "D&T Resistant Materials", ["2027-05-10", "AM", "Paper 1"]],
  ["economics", "economics-0455", "Economics", ["2027-05-26", "PM", "Paper 2"]],
  ["business", "business-0264", "Business", ["2027-05-12", "PM", "Paper 1"]],
  ["literature", "english-literature-0475", "English Literature", null],
  ["english", "english-first-language-0500", "English Language", null],
];

const escHtml = (s) => String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
/** Markdown to HTML with maths kept out of marked's way. */
function md(src, inline) {
  if (src == null || src === "") return "";
  const maths = [];
  const keep = (x) => { maths.push(x); return "ZZMATH" + (maths.length - 1) + "ZZ"; };
  let s = String(src).replace(/\$\$[\s\S]+?\$\$/g, keep).replace(/\$[^$\n]+?\$/g, keep);
  let h = inline ? marked.parseInline(s) : marked.parse(s);
  h = h.replace(/ZZMATH(\d+)ZZ/g, (_, i) => escHtml(maths[+i]));
  h = h.replace(/<a href="http/g, '<a target="_blank" rel="noopener" href="http');
  h = h.replace(/<table>/g, '<div class="tw"><table>').replace(/<\/table>/g, "</table></div>");
  return h.trim();
}
const one = (src) => { const h = md(src); return /^<p>[\s\S]*<\/p>$/.test(h) && h.indexOf("<p>", 3) < 0 ? h.slice(3, -4) : h; };

function lessonHtml(body) {
  const parts = String(body).split(/^(?=## )/m).filter((p) => !/^## Media ideas/.test(p));
  let html = md(parts.join("")), ext = false;
  html = html.split(/(?=<h[23]>)/).map((chunk) => {
    const m = chunk.match(/^<h3>(?:\[([^\]]+)\]\s*)?([\s\S]*?)\s*(?:\{(\w+)\})?<\/h3>/);
    if (!m) return chunk;
    const tier = /supp|ext/.test(m[3] || "") ? "ext" : "core";
    if (tier === "ext") ext = true;
    const head = "<h3>" + m[2] + (tier === "ext" ? ' <em class="tier">Extended only</em>' : "") + "</h3>" +
      (m[1] ? '<p class="pts">Syllabus ' + m[1].split(/,\s*/).join(" · ") + "</p>" : "");
    return '<div class="blk" data-tier="' + tier + '">' + head + chunk.slice(m[0].length) + "</div>";
  }).join("");
  return { html, ext };
}
const scheme = (list) => (list || []).map((x) => (typeof x === "string" ? { t: md(x, true), m: 1 } : { t: md(x.text, true), m: x.marks }));
const lines = (list) => (list || []).map((x) => md(x, true));
function question(q) {
  const o = { id: q.id, type: q.type, level: q.level, style: q.style, marks: q.marks };
  if (q.context) o.context = md(q.context);
  if (q.stem) o.stem = md(q.stem);
  if (q.hint) o.hint = md(q.hint, true);
  if (q.type === "mcq") {
    o.options = q.options.map((x) => md(x.length > 2 && x[1] === " " ? x.slice(2).trim() : x, true));
    o.answer = "ABCDEF".indexOf(String(q.answer).trim()[0]);
  } else if (q.type === "numeric") o.num = q.answer;
  if (q.mark_scheme) o.ms = scheme(q.mark_scheme);
  for (const k of ["accept", "reject", "checklist"]) if (q[k]) o[k] = lines(q[k]);
  if (q.max) o.max = q.max;
  if (q.marking) o.levels = true;
  if (q.model_answer) o.model = md(q.model_answer);
  if (q.explanation) o.why = one(q.explanation);
  if (q.parts) o.parts = q.parts.map((p) => {
    const r = { label: p.label || "", marks: p.marks, prompt: md(p.prompt || p.stem || "") };
    if (p.mark_scheme) r.ms = scheme(p.mark_scheme);
    for (const k of ["accept", "reject", "checklist"]) if (p[k]) r[k] = lines(p[k]);
    if (p.max) r.max = p.max;
    if (p.model_answer) r.model = md(p.model_answer);
    if (p.answer != null) r.answer = typeof p.answer === "object" ? p.answer.value + " " + (p.answer.unit || "") : String(p.answer);
    return r;
  });
  return o;
}
const isPlain = (q) => { const s = JSON.stringify(q); return !(s.includes("$") || s.includes("\\\\") || s.includes("`") || s.includes("*") || (q.stem || "").includes("|")); };
const natural = (a, b) => a.localeCompare(b, "en", { numeric: true });

fs.mkdirSync(path.join(OUT, "lessons"), { recursive: true });
const index = [], quick = {};
for (const [key, folder, name, exam] of SUBJECTS) {
  const d = JSON.parse(fs.readFileSync(path.join(DIST, folder + ".json"), "utf8"));
  const syl = d.syllabus, full = {}, byTopic = {}, covered = new Set(), qs = [];
  let nq = 0;
  for (const l of [...d.lessons].sort((a, b) => natural(a.meta.id, b.meta.id))) {
    const m = l.meta, tid = String(m.topic).split(" ")[0];
    const subs = String(m.subtopic).split(/;\s*/);
    subs.forEach((s) => covered.add(s.split(" ")[0]));
    const slug = key + "-" + m.id.slice(m.id.indexOf("-") + 1).toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const { html, ext } = lessonHtml(l.body_markdown);
    const questions = l.questions.map(question);
    nq += questions.length;
    full[m.id] = { html, ext, points: m.points, flags: m.flags || [], year: m.set_text_year || null,
      cards: (l.flashcards || []).map((c) => ({ f: one(c.front), b: one(c.back) })), qs: questions };
    let nquick = 0;
    for (const q of l.questions) if (q.type === "mcq" && isPlain(q)) {
      nquick++;
      qs.push({ id: q.id, lesson: m.id, where: name + " " + subs[0], stem: q.stem,
        options: q.options.map((x) => (x.length > 2 && x[1] === " " ? x.slice(2).trim() : x)),
        answer: "ABCDEF".indexOf(String(q.answer).trim()[0]), why: q.explanation || "" });
    }
    (byTopic[tid] = byTopic[tid] || []).push({ id: m.id, slug, title: subs.join("; "), mins: m.est_minutes, q: questions.length,
      cards: (l.flashcards || []).length, quick: nquick, status: m.status });
  }
  const topics = syl.topics.map((t) => ({ id: t.id, title: t.title, lessons: byTopic[t.id] || [],
    missing: (t.subtopics || []).filter((s) => !covered.has(s.id)).map((s) => ({ id: s.id, title: s.title })) }));
  index.push({ key, folder, name, full: syl.subject || name, code: syl.code, years: syl.syllabus_years || "",
    lessons: d.lessons.length, questions: nq, quick: qs.length,
    exam: exam && { date: exam[0], session: exam[1], paper: exam[2] }, topics });
  quick[key] = qs;

  let links = null;
  const lf = path.join(LINKS, folder + ".yaml");
  if (fs.existsSync(lf)) {
    const y = yaml.load(fs.readFileSync(lf, "utf8")), off = y.official || {}, tp = {};
    for (const t of y.topics || []) tp[t.topic] = { papers: t.papers || [], tip: t.examiner_report_tip || "",
      res: (t.resources || []).map((r) => ({ title: r.title, url: r.url, type: r.type, why: r.why || "", sub: r.subtopic || "" })) };
    links = { checked: y.checked, page: off.subject_page, papersPage: off.past_papers_page, archive: off.archive_note,
      sessions: off.sessions || [],
      papers: (off.papers || []).map((p) => ({ title: p.title, url: p.url, session: p.session, kind: p.kind, comp: p.component || "", paper: p.paper || "" })),
      general: (y.general || []).map((r) => ({ title: r.title, url: r.url, type: r.type, why: r.why || "" })), topics: tp };
  }
  fs.writeFileSync(path.join(OUT, "lessons", key + ".js"),
    "// Generated by tools/build.mjs. Do not edit by hand.\n(window.SYB_LESSONS = window.SYB_LESSONS || {})[" + JSON.stringify(key) + "] = " +
    JSON.stringify({ lessons: full, links }) + ";\n");
  console.log(key.padEnd(11), syl.code, "lessons", String(d.lessons.length).padStart(3), "questions", String(nq).padStart(3), "quick", String(qs.length).padStart(3),
    "papers", links ? links.papers.length : 0);
}
const head = "// Generated by tools/build.mjs. Do not edit by hand.\n";
fs.writeFileSync(path.join(OUT, "subjects.js"), head + "window.SYB_SUBJECTS = " + JSON.stringify(index) + ";\n");
fs.writeFileSync(path.join(OUT, "questions.js"), head + "window.SYB_QUESTIONS = " + JSON.stringify(quick) + ";\n");
