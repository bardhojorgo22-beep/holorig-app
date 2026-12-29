/**
 * Price coverage, to track Vision's price pass: per category, how many parts are priced (shown on the site),
 * stale (a price older than 14 days, hidden), unpriced (no price), plus exact listings (price_url) and out of stock.
 * Uses the site's own rules (src/logic/prices.ts), so "priced" here means "shown on the site today".
 *   npm run price-report                       today
 *   npm run price-report -- --today=2026-12-31 as of another day (e.g. to see what goes stale next)
 *   npm run price-report -- --list             also list every unpriced and stale part id
 *   npm run price-report -- --json             machine-readable
 * It ends with the to-do list: which parts to price again by which day, so that every starter build and Build for me
 * at the popular budgets keep working, and which prices look odd enough to check by hand (scripts/price-plan.ts).
 */
import { catalog } from "../src/logic/catalog";
import { listingUrl, priceHiddenReason, setPriceToday, priceToday, STALE_DAYS, ageDays } from "../src/logic/prices";
import { PRESETS, availablePresets } from "../src/logic/presets";
import { CATEGORIES, type Part } from "../src/logic/types";
import { priceErrors, priceOutliers, pricePlan } from "./price-plan";

const arg = (k: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split("=")[1];
if (arg("today")) setPriceToday(arg("today")!);
const today = priceToday();
const cat = catalog();

type Row = { category: string; total: number; priced: number; stale: number; unpriced: number; apiOnly: number; withUrl: number; outOfStock: number; staleSoon: number };
const rows: Row[] = [];
const lists: Record<string, { stale: string[]; unpriced: string[] }> = {};
for (const c of CATEGORIES) {
  const parts = cat.list(c) as Part[];
  const r: Row = { category: c, total: parts.length, priced: 0, stale: 0, unpriced: 0, apiOnly: 0, withUrl: 0, outOfStock: 0, staleSoon: 0 };
  lists[c] = { stale: [], unpriced: [] };
  for (const p of parts) {
    const why = priceHiddenReason(p, today);
    if (why === null) {
      r.priced++;
      if (STALE_DAYS - ageDays(p.price_checked!, today) <= 3) r.staleSoon++;
    } else if (why === "stale") { r.stale++; lists[c].stale.push(`${p.id} (${p.price_checked})`); }
    else if (why === "api-only") { r.apiOnly++; lists[c].unpriced.push(`${p.id} (${p.price_source}: API only)`); }
    else { r.unpriced++; lists[c].unpriced.push(p.id); }
    if (listingUrl(p)) r.withUrl++; // exact product listings only (not search / category pages)
    if (p.in_stock === false) r.outOfStock++;
  }
  rows.push(r);
}
const sum = rows.reduce((a, r) => { for (const k of Object.keys(a) as (keyof Row)[]) if (k !== "category") (a[k] as number) += r[k] as number; return a; },
  { category: "all", total: 0, priced: 0, stale: 0, unpriced: 0, apiOnly: 0, withUrl: 0, outOfStock: 0, staleSoon: 0 } as Row);

// starter builds: which are offered today, and which of their own parts need a price
const offered = new Set(availablePresets(cat, today).map((x) => x.preset.id));
const wanted = PRESETS.map((p) => {
  const b = p.build;
  const ids = [b.cpu, b.cooler, b.motherboard, b.ram?.id, b.gpu, ...b.storage, b.psu, b.case, b.fan?.id].filter((x): x is string => !!x);
  return { preset: p.id, offered: offered.has(p.id), needPrice: ids.filter((id) => priceHiddenReason(cat.get(id)!, today) !== null) };
});

const plan = pricePlan(cat, today);
const odd = [...priceErrors(cat.all()), ...priceOutliers(cat, today)];

if (process.argv.includes("--json")) {
  console.log(JSON.stringify({ today, categories: rows, total: sum, presets: wanted, lists, plan, odd }, null, 2));
  process.exit(0);
}

const pct = (n: number, d: number) => (d ? `${Math.round((n / d) * 100)}%` : "-");
const cols: [string, (r: Row) => string][] = [
  ["category", (r) => r.category], ["parts", (r) => String(r.total)], ["priced", (r) => String(r.priced)], ["%", (r) => pct(r.priced, r.total)],
  ["stale", (r) => String(r.stale)], ["unpriced", (r) => String(r.unpriced + r.apiOnly)], ["listing url", (r) => String(r.withUrl)],
  ["out of stock", (r) => String(r.outOfStock)], ["stale in ≤3 d", (r) => String(r.staleSoon)],
];
const table = [...rows, sum].map((r) => cols.map(([, f]) => f(r)));
const widths = cols.map(([h], i) => Math.max(h.length, ...table.map((t) => t[i].length)));
const line = (cells: string[]) => cells.map((c, i) => (i === 0 ? c.padEnd(widths[i]) : c.padStart(widths[i]))).join("  ");
console.log(`price-report as of ${today} (priced = shown on the site: price on file, checked within ${STALE_DAYS} days)\n`);
console.log(line(cols.map(([h]) => h)));
console.log(widths.map((w) => "-".repeat(w)).join("  "));
table.forEach((t, i) => { if (i === table.length - 1) console.log(widths.map((w) => "-".repeat(w)).join("  ")); console.log(line(t)); });
console.log(`\nStarter builds offered: ${[...offered].join(", ") || "none"}${offered.size < PRESETS.length ? ` (hidden: ${PRESETS.filter((p) => !offered.has(p.id)).map((p) => p.id).join(", ")})` : ""}`);
for (const w of wanted) if (w.needPrice.length) console.log(`  ${w.preset}: price these to keep its own parts: ${w.needPrice.join(", ")}`);

console.log(`\nPrice these again, by the day shown (their last day on the site), to keep the starter builds and Build for me alive:`);
for (const by of [...new Set(plan.rows.map((r) => r.by))]) {
  const l = plan.rows.filter((r) => r.by === by);
  console.log(`  ${by === "no price" ? "now (no price)" : by < today ? `now (gone since ${by})` : by}: ${l.length} part${l.length === 1 ? "" : "s"}`);
  for (const r of l) console.log(`    ${r.id}  [${r.source ?? "no shop"}]  ${r.builds.slice(0, 3).join(", ")}${r.builds.length > 3 ? ` and ${r.builds.length - 3} more` : ""}${r.url ? `\n      ${r.url}` : ""}`);
}
if (plan.empty.length) console.log(`  Build for me finds nothing today for: ${plan.empty.join(", ")}`);
if (odd.length) console.log(`\nCheck by hand:\n${odd.map((x) => `  ${x}`).join("\n")}`);
if (process.argv.includes("--list")) {
  for (const c of CATEGORIES) {
    const l = lists[c];
    if (!l.stale.length && !l.unpriced.length) continue;
    console.log(`\n${c}:`);
    for (const x of l.stale) console.log(`  stale     ${x}`);
    for (const x of l.unpriced) console.log(`  unpriced  ${x}`);
  }
}
