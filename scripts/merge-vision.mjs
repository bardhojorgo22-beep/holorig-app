#!/usr/bin/env node
/**
 * Merges a Vision data delivery (a folder with <category>.json files, same schema as research/holorig/data) into
 * research/holorig/data, by part id. Never a blind overwrite:
 *  - price fields (price_usd, price_checked, price_source, price_url, in_stock) come from Vision;
 *  - any other field Vision changed (specs, dimensions, unverified, sources...) comes from Vision;
 *  - fields our copy has that Vision's doesn't are kept;
 *  - parts only in Vision's files are added, but only if they pass check-data: after writing, the script rebuilds
 *    data/parts, runs check-data --json and takes out every NEW part that has an error (listed as rejected);
 *  - optional fields price_note / price_read_on and motherboard specs.video_outputs come over like any other field;
 *  - parts only in ours are kept.
 * Then run `npm run build-data` to rebuild data/parts (derived fields + overlays are applied there).
 *   node scripts/merge-vision.mjs <folder> [--dry] [--devlog]
 *     prints one line per changed part, then a before/after table per category (parts, priced, priced but out of
 *     stock, new, rejected); --devlog also appends that table to DEVLOG.md.
 */
import { readFileSync, writeFileSync, existsSync, appendFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";

const ROOT = join(import.meta.dirname, "..");
const DEST = join(ROOT, "research/holorig/data");
const SRC = process.argv[2];
const DRY = process.argv.includes("--dry");
const DEVLOG = process.argv.includes("--devlog");
if (!SRC || !existsSync(SRC)) {
  console.error("usage: node scripts/merge-vision.mjs <folder with Vision's <category>.json> [--dry]");
  process.exit(1);
}
const CATS = ["cpu", "cooler", "motherboard", "ram", "gpu", "storage", "psu", "case", "fan"];
/** Vision's store names -> the names SCHEMA.md uses. */
const STORE_ALIAS = { "B&H Photo": "B&H", "B&H Photo Video": "B&H", "Microcenter": "Micro Center", "BestBuy": "Best Buy" };
const isObj = (v) => v && typeof v === "object" && !Array.isArray(v);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** Vision's value wins where Vision has the key; keys only we have stay. Returns the changed dotted paths. */
function mergeInto(ours, theirs, path = "", changed = []) {
  for (const [k, v] of Object.entries(theirs)) {
    const p = path ? `${path}.${k}` : k;
    if (isObj(v) && isObj(ours[k])) mergeInto(ours[k], v, p, changed);
    else if (!same(ours[k], v)) {
      changed.push({ path: p, from: ours[k], to: v });
      ours[k] = structuredClone(v);
    }
  }
  return changed;
}

const readCat = (c) => JSON.parse(readFileSync(join(DEST, `${c}.json`), "utf8"));
const counts = () => Object.fromEntries(CATS.map((c) => {
  const rows = readCat(c);
  const priced = rows.filter((p) => p.price_usd != null);
  return [c, { parts: rows.length, priced: priced.length, oos: priced.filter((p) => p.in_stock === false).length }];
}));
const before = counts();
const newIds = new Map(); // id -> category

const fmt = (v) => (v === undefined ? "–" : v === null ? "null" : typeof v === "number" ? `${v}` : typeof v === "string" ? (v.startsWith("http") ? new URL(v).hostname.replace(/^www\./, "") : v) : JSON.stringify(v));
const lines = [];
let changedParts = 0, added = 0;
for (const c of CATS) {
  const f = join(SRC, `${c}.json`);
  if (!existsSync(f)) continue;
  const theirs = JSON.parse(readFileSync(f, "utf8"));
  for (const t of theirs) if (t.price_source && STORE_ALIAS[t.price_source]) t.price_source = STORE_ALIAS[t.price_source];
  let fileChanged = false;
  const ours = JSON.parse(readFileSync(join(DEST, `${c}.json`), "utf8"));
  const byId = new Map(ours.map((p) => [p.id, p]));
  for (const t of theirs) {
    const o = byId.get(t.id);
    if (!o) {
      ours.push(structuredClone(t));
      added++;
      newIds.set(t.id, c);
      fileChanged = true;
      lines.push(`- ${c}/${t.id}: **new part** from Vision`);
      continue;
    }
    const ch = mergeInto(o, t);
    if (!ch.length) continue;
    changedParts++;
    fileChanged = true;
    const price = ch.find((x) => x.path === "price_usd");
    const other = ch.filter((x) => !["price_usd", "price_checked", "price_source", "price_url", "in_stock"].includes(x.path));
    const bits = [];
    if (price) bits.push(`price ${fmt(price.from)} → ${fmt(price.to)}`);
    const src = ch.find((x) => x.path === "price_source"), dt = ch.find((x) => x.path === "price_checked");
    if (src || dt) bits.push(`${fmt(t.price_source)} ${fmt(t.price_checked)}`);
    if (ch.some((x) => x.path === "price_url")) bits.push(t.price_url ? "listing url" : "listing url removed");
    const st = ch.find((x) => x.path === "in_stock");
    if (st) bits.push(`in_stock ${fmt(st.to)}`);
    for (const x of other) bits.push(`${x.path} ${fmt(x.from)} → ${fmt(x.to)}`);
    lines.push(`- ${c}/${t.id}: ${bits.join("; ")}`);
  }
  if (!DRY && fileChanged) writeFileSync(join(DEST, `${c}.json`), JSON.stringify(ours, null, 2) + "\n");
}

// New parts must pass check-data: rebuild data/parts, check, and take out every new part that has an error.
const rejected = new Map(); // id -> messages
if (!DRY && newIds.size) {
  const run = (script, args = []) => {
    try {
      return execFileSync(process.execPath, [join(ROOT, "scripts", script), ...args], { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    } catch (e) {
      return e.stdout ?? "";
    }
  };
  run("build-data.mjs");
  const out = run("check-data.mjs", ["--json"]);
  let report;
  try {
    report = JSON.parse(out.trim().split("\n").pop());
  } catch {
    console.error("check-data --json gave no report:\n" + out);
    process.exit(1);
  }
  for (const e of report.errors) if (e.id && newIds.has(e.id)) rejected.set(e.id, [...(rejected.get(e.id) ?? []), e.message]);
  if (rejected.size) {
    for (const c of CATS) {
      const rows = readCat(c);
      const kept = rows.filter((p) => !rejected.has(p.id));
      if (kept.length !== rows.length) writeFileSync(join(DEST, `${c}.json`), JSON.stringify(kept, null, 2) + "\n");
    }
    run("build-data.mjs");
  }
  const left = report.errors.filter((e) => !(e.id && rejected.has(e.id)));
  if (left.length) console.error(`! check-data still reports ${left.length} error(s) in parts that were already ours: run npm run check-data`);
}
for (const [id, msgs] of rejected) lines.push(`- ${newIds.get(id)}/${id}: **rejected** (check-data: ${msgs.map((m) => m.replace(/^[a-z]+\/[^:]+: /, "")).join("; ")})`);

console.log(lines.join("\n"));
console.log(`\n${changedParts} part(s) changed, ${added - rejected.size} added, ${rejected.size} new part(s) rejected${DRY ? " (dry run, nothing written)" : ""}.`);

const after = DRY ? null : counts();
const newBy = (c) => [...newIds].filter(([id, cat]) => cat === c && !rejected.has(id)).length;
const rejBy = (c) => [...rejected.keys()].filter((id) => newIds.get(id) === c).length;
const rows = CATS.map((c) => {
  const b = before[c], a = after?.[c];
  return `| ${c} | ${b.parts} → ${a ? a.parts : "?"} | ${b.priced} → ${a ? a.priced : "?"} | ${b.oos} → ${a ? a.oos : "?"} | ${newBy(c)} | ${rejBy(c)} |`;
});
const sum = (o, k) => (o ? CATS.reduce((s, c) => s + o[c][k], 0) : "?");
const table = [
  "| Category | Parts | Priced | Priced but out of stock | New | Rejected |",
  "|---|---|---|---|---|---|",
  ...rows,
  `| **total** | ${sum(before, "parts")} → ${sum(after, "parts")} | ${sum(before, "priced")} → ${sum(after, "priced")} | ${sum(before, "oos")} → ${sum(after, "oos")} | ${added - rejected.size} | ${rejected.size} |`,
].join("\n");
console.log("\n" + table);
if (DEVLOG && !DRY) {
  const today = new Date().toISOString().slice(0, 10);
  appendFileSync(join(ROOT, "DEVLOG.md"), `\n### ${today}: merge-vision ${SRC.split("/").filter(Boolean).slice(-2).join("/")}\n\nBefore → after, research/holorig/data (priced = price on file, any age).\n\n${table}\n`);
}
