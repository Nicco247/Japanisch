// Lists every Japanese text the app can speak, as JSON for gen_audio.py.
// Keys and filenames must match clip() in public/index.html.
import { readFileSync } from "node:fs";
import vm from "node:vm";

const html = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
const code = html.slice(html.indexOf("const LESSONS=["), html.indexOf("/* ---- storage"));
const { LESSONS, DIALOGS, KATA } = vm.runInNewContext(code + ";({LESSONS,DIALOGS,KATA})");

const norm = (t) => t.replace(/[〜 ]/g, "");
const joinJP = (t) => t.split(" / ").map((x) => x.split("|")[0]).join("");
const tokens = (t) => t.split(" / ").filter((x) => x.includes("|")).map((x) => x.split("|")[0]);
const fnv = (s) => {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, "0");
};

const out = new Map();
const add = (text, voice, slow) => {
  const t = norm(text);
  if (!t) return;
  const file = fnv(voice + "|" + t) + (slow ? "-s" : "") + ".mp3";
  out.set(file, { file, text: t, voice, slow });
};
const both = (text, voice = "n") => { add(text, voice, false); add(text, voice, true); };

for (const L of LESSONS) {
  for (const w of L.words) {
    both(w.j);
    if (w.ex) { both(joinJP(w.ex.t)); tokens(w.ex.t).forEach((t) => add(t, "n", false)); }
  }
  for (const s of L.sents) { both(joinJP(s.t)); tokens(s.t).forEach((t) => add(t, "n", false)); }
}
for (const D of DIALOGS) {
  D.lines.forEach((l) => both(l[1], l[0] === (D.m || "B") ? "k" : "n"));
  if (D.v) tokens(D.v).forEach((t) => add(t, "n", false));
}
for (const [c] of KATA) add(c, "n", false);
add("こんにちは、ニコさん", "n", false);

console.assert(fnv("n|あ") === fnv("n|あ") && fnv("n|あ") !== fnv("k|あ"), "fnv self-check");
process.stdout.write(JSON.stringify([...out.values()]));
