// Builds site/game/bible/index.html from the design bible Markdown files.
// Run: node site/tools/build-bible.mjs [bibleDir]   (needs "marked"; set NODE_PATH or install it beside this script)
import fs from "node:fs"; import path from "node:path"; import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(process.env.LW_NODE_DEPS ? process.env.LW_NODE_DEPS + "/" : here + "/");
const { marked } = require("marked");
const dir = process.argv[2] || path.join(here, "../../bible");
const ORDER = [["00-core","Core decisions"],["01-plot","Plot"],["02-plot-check","Plot check"],["03-characters","Characters"],
 ["11-dialogue","Dialogue"],["06-lore","Lore and small details"],["04-cities","Cities and pathways"],["05-map","Map"],
 ["07-quests","Quests"],["08-events","Special events"],["09-cosmetics","Clothes, costumes, accessories"],["10-crew","Crew (pets)"],
 ["12-art","Art"],["13-ui","Screens"],["16-animation","Animation"],["14-questions","Questions"],["15-answer-mechanics","Answering and fights"],
 ["17-ads","Ads"],["18-slop-review","No-slop review"],["19-integration","Integration and testing"]];
let toc = "", body = "";
for (const [f, label] of ORDER) {
  const p = path.join(dir, f + ".md"); if (!fs.existsSync(p)) continue;
  const html = marked.parse(fs.readFileSync(p, "utf8"), { gfm: true }).replace(/<table>/g, '<div class="tw"><table>').replace(/<\/table>/g, "</table></div>");
  const id = "s-" + f.replace(/^\d+-/, "");
  toc += `<li><a href="#${id}">${label}</a></li>`;
  body += `<section id="${id}"><p class="kick">${label}</p>${html}</section>`;
}
const page = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Low Water design bible</title>
<meta name="claude:search" content="The design bible for Low Water, a turn-based revision game for Cambridge IGCSE students set on tidal islands. It holds the plot, characters, dialogue rules, map, quests, events, clothes, crew animals, art rules, question and fight rules, ads and test results. A long reference document printed in ink on paper colours.">
<style>
@font-face{font-family:"Bricolage";src:url("../../fonts/bricolage.woff2") format("woff2");font-weight:200 800;font-stretch:75% 100%;font-display:swap}
@font-face{font-family:"Atkinson";src:url("../../fonts/atkinson-400.woff2") format("woff2");font-weight:400;font-display:swap}
@font-face{font-family:"Atkinson";src:url("../../fonts/atkinson-700.woff2") format("woff2");font-weight:700;font-display:swap}
:root{--paper:#f3efe2;--ink:#22262e;--mud:#8a5a3c;--sea:#2f7f73;--lamp:#f08a24;--white:#fffdf6}
*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);font:400 17px/1.55 "Atkinson","Segoe UI",Verdana,sans-serif}
header{background:var(--ink);color:var(--paper);padding:28px 20px}header h1{font:800 44px/0.95 "Bricolage","Arial Narrow",sans-serif;font-stretch:75%;margin:0 0 10px}
header p{max-width:70ch;margin:0 0 8px}header a{color:var(--lamp)}
main,nav,header>div{width:min(900px,100%);margin:0 auto}nav{padding:18px 20px;border-bottom:3px solid var(--ink)}
nav ol{columns:2;margin:0;padding-left:22px}nav a{color:var(--ink)}
main{padding:0 20px 60px}section{border-bottom:3px solid var(--ink);padding:26px 0}
.kick{font:700 13px/1 "Atkinson",sans-serif;letter-spacing:.12em;text-transform:uppercase;color:var(--mud);margin:0 0 6px}
h1,h2,h3,h4{font-family:"Bricolage","Arial Narrow",sans-serif;font-stretch:75%;line-height:1.05;margin:1.3em 0 .4em}h1{font-size:36px;margin-top:0}h2{font-size:26px;border-top:2px solid var(--ink);padding-top:10px}h3{font-size:21px}
.tw{overflow-x:auto;border:2px solid var(--ink);background:var(--white);margin:12px 0}table{border-collapse:collapse;width:100%;font-size:15px}th,td{border-bottom:1px solid rgba(34,38,46,.25);padding:6px 9px;text-align:left;vertical-align:top}th{background:var(--ink);color:var(--paper)}
code{font-size:.9em;background:var(--white);border:1px solid rgba(34,38,46,.3);padding:0 3px}pre{overflow-x:auto;background:var(--white);border:2px solid var(--ink);padding:10px}pre code{border:0;padding:0}
blockquote{margin:10px 0;padding:4px 14px;border-left:6px solid var(--lamp);background:var(--white)}a{color:var(--sea)}
@media(max-width:600px){nav ol{columns:1}header h1{font-size:34px}}
</style></head><body>
<header><div><h1>Low Water design bible</h1>
<p>Low Water is the revision game inside Syllabite. You pole a ferry round a chain of tidal islands, one island per IGCSE subject, and every move in a fight is a question. Playable today: the Saltworks, which is Chemistry 0620 topics 1 and 2 (nine stops, two Choruses, 344 questions). Everything else here is designed on paper and marked as later.</p>
<p>Each section was written by a different Fable worker with one job, in the order alexey listed them, with a lead keeping them consistent. Content is AI-written draft and has not been checked by a teacher. <a href="../index.html">Play the game</a></p></div></header>
<nav><ol>${toc}</ol></nav><main>${body}</main></body></html>`;
const out = path.join(here, "../game/bible"); fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, "index.html"), page);
console.log("bible page", (page.length / 1024 | 0) + " KB");
