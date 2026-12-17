#!/usr/bin/env node
/**
 * Merges a Vision data delivery (a folder with <category>.json files, same schema as research/holorig/data) into
 * research/holorig/data, by part id. Never a blind overwrite:
 *  - price fields (price_usd, price_checked, price_source, price_url, in_stock) come from Vision;
 *  - any other field Vision changed (specs, dimensions, unverified, sources...) comes from Vision;
 *  - fields our copy has that Vision's doesn't are kept;
 *  - parts only in Vision's files are added (npm run check-data then has to pass, or the build fails);
 *  - parts only in ours are kept.
 * Then run `npm run build-data` to rebuild data/parts (derived fields + overlays are applied there).
 *   node scripts/merge-vision.mjs <folder> [--dry]       prints one line per changed part (for DEVLOG)
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dirname, "..");
const DEST = join(ROOT, "research/holorig/data");
const SRC = process.argv[2];
const DRY = process.argv.includes("--dry");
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
console.log(lines.join("\n"));
console.log(`\n${changedParts} part(s) changed, ${added} added${DRY ? " (dry run, nothing written)" : ""}.`);
