#!/usr/bin/env node
/**
 * eBay match report: runs the production lookup (functions/_lib/ebay-browse.js) for every priced part and reports
 * how many got a confident eBay match, how many were rejected, and the most suspicious prices to eyeball.
 *   npm run ebay-match-report [-- --limit 20] [-- --json out.json]
 * Uses up to 2 Browse calls per part (≈ 500 for the whole list; eBay allows 5,000 a day).
 * Keys only from EBAY_CLIENT_ID / EBAY_CLIENT_SECRET (environment or the git-ignored .env); never printed.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { lookupPart, ebayConfigured } from "../functions/_lib/ebay-browse.js";

const ROOT = join(import.meta.dirname, "..");
const envFile = join(ROOT, ".env");
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, "utf8").split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
    if (m && !line.trim().startsWith("#") && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^(["'])(.*)\1$/, "$2");
  }
}
if (!ebayConfigured(process.env)) {
  console.error("EBAY_CLIENT_ID and EBAY_CLIENT_SECRET are not set (see BLOCKED.md).");
  process.exit(2);
}
const arg = (k) => {
  const i = process.argv.indexOf(k);
  return i > 0 ? process.argv[i + 1] : null;
};
const index = JSON.parse(readFileSync(join(ROOT, "functions/_lib/parts-index.json"), "utf8"));
const parts = Object.values(index).slice(0, Number(arg("--limit")) || Infinity);
const env = { EBAY_CLIENT_ID: process.env.EBAY_CLIENT_ID, EBAY_CLIENT_SECRET: process.env.EBAY_CLIENT_SECRET };

const rows = [];
let calls = 0;
for (const [i, p] of parts.entries()) {
  try {
    const r = await lookupPart(env, p);
    calls += r.calls;
    const best = r.quote ?? r.implausible ?? null;
    rows.push({
      id: p.id, category: p.category, retailer: p.price_usd, how: r.how,
      ebay: best ? (best.amount ?? best.total) : null, shown: !!r.quote, url: best?.url ?? null, title: best?.title ?? null,
      rejectedListings: r.rejected.length, topReasons: topReasons(r.rejected),
    });
  } catch (e) {
    rows.push({ id: p.id, category: p.category, retailer: p.price_usd, error: String(e.message || e) });
  }
  if ((i + 1) % 25 === 0) process.stderr.write(`  ${i + 1}/${parts.length}\n`);
}

function topReasons(rej) {
  const n = {};
  for (const [, why] of rej) {
    const k = why.replace(/"[^"]*"/g, '"…"').replace(/\d+GB/g, "N GB");
    n[k] = (n[k] || 0) + 1;
  }
  return Object.entries(n).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${k} ×${v}`);
}

const shown = rows.filter((r) => r.shown);
const implausible = rows.filter((r) => r.ebay !== null && !r.shown);
const none = rows.filter((r) => r.ebay === null && !r.error);
const errors = rows.filter((r) => r.error);
const ratio = (r) => r.ebay / r.retailer;
const suspicious = rows
  .filter((r) => r.ebay !== null)
  .map((r) => ({ ...r, ratio: ratio(r), dev: Math.abs(Math.log(ratio(r))) }))
  .sort((a, b) => b.dev - a.dev)
  .slice(0, 20);

const byCat = {};
for (const r of rows) {
  const c = (byCat[r.category] ??= { parts: 0, shown: 0, hidden: 0, none: 0 });
  c.parts++;
  if (r.shown) c.shown++;
  else if (r.ebay !== null) c.hidden++;
  else c.none++;
}

const money = (n) => `$${n.toFixed(2)}`;
let md = `Parts checked: ${rows.length} (every part with a retailer price), ${calls} Browse calls.\n\n`;
md += `- **Confident match, shown: ${shown.length}** (${Math.round((100 * shown.length) / rows.length)}%), of them ${shown.filter((r) => r.how === "mpn").length} by MPN and ${shown.filter((r) => r.how === "keywords").length} by keywords\n`;
md += `- Matched but hidden (eBay total under 50% or over 200% of the retailer price): ${implausible.length}\n`;
md += `- No confident match: ${none.length}${errors.length ? `; errors: ${errors.length}` : ""}\n`;
md += `- Listings rejected by the matcher along the way: ${rows.reduce((s, r) => s + (r.rejectedListings || 0), 0)}\n\n`;
md += `| Category | Parts | Shown | Hidden (price band) | No match |\n|---|---|---|---|---|\n`;
for (const [c, v] of Object.entries(byCat)) md += `| ${c} | ${v.parts} | ${v.shown} | ${v.hidden} | ${v.none} |\n`;
md += `\nThe 20 most suspicious matches (furthest from our retailer price; ratio = eBay ÷ retailer):\n\n| # | Part | Retailer | eBay | Ratio | Shown? | eBay title |\n|---|---|---|---|---|---|---|\n`;
suspicious.forEach((r, i) => {
  md += `| ${i + 1} | \`${r.id}\` | ${money(r.retailer)} | [${money(r.ebay)}](${r.url}) | ${r.ratio.toFixed(2)} | ${r.shown ? "yes" : "no"} | ${String(r.title).replace(/\|/g, "/")} |\n`;
});
console.log(md);
const out = arg("--json");
if (out) writeFileSync(out, JSON.stringify(rows, null, 2));
