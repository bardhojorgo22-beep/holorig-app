/**
 * Generates the static content pages at build time (run with vite-node, before `vite build`): parts/, guides/, builds/,
 * the shop pages and 404.html. The pages themselves come from scripts/content/ (all.ts lists them).
 * The output folders are generated (git-ignored); vite.config.ts picks every page up as a build input and lists it in
 * sitemap.xml.
 */
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { allPages } from "./content/all";
import { facts } from "./content/facts";
import { cat } from "./content/kit";
import { forShops, shopPage, SHOPS } from "./content/shops";

const ROOT = join(import.meta.dirname, "..");
function write(rel: string, html: string): void {
  const f = join(ROOT, rel);
  mkdirSync(dirname(f), { recursive: true });
  writeFileSync(f, html);
}

// These folders are fully generated: start clean so removed parts don't leave stale pages.
for (const d of ["parts", "guides", "builds", "shop", "for-shops"]) rmSync(join(ROOT, d), { recursive: true, force: true });
const pages = allPages();
for (const p of pages) write(p.path.endsWith("/") ? `${p.path.slice(1)}index.html` : p.path.slice(1), p.html);

// the sheet's address stays on the server (functions/api/shop-prices.js); the page only knows there is one
for (const { sheet, ...s } of SHOPS) write(`shop/${s.id}/index.html`, shopPage(s.id, { ...s, live: sheet ? true : undefined }));
write("functions/_lib/shop-sheets.json", JSON.stringify(Object.fromEntries(SHOPS.filter((s) => s.sheet).map((s) => [s.id, s.sheet]))) + "\n");
write("shop/try/index.html", shopPage("try", { try: true }));
write("for-shops/index.html", forShops(false));
write("for-shops/sq/index.html", forShops(true));

// vite.config.ts reads these three: sitemap dates (only where we know when a page's content really changed), the pages
// that are built but left out of the sitemap, and the numbers that about/ and credits/ quote
const dates = Object.fromEntries(pages.flatMap((p) => (p.updated ? [[p.path, p.updated]] : [])));
dates["/"] = dates["/builds/"]; // the home page shows the builds and their totals
dates["/builder/"] = dates["/parts/"]; // and the builder every price
write("parts/dates.json", JSON.stringify(dates) + "\n");
write("parts/unlisted.json", JSON.stringify(pages.filter((p) => p.noindex && p.path !== "/404.html").map((p) => p.path), null, 2) + "\n");
write("parts/facts.json", JSON.stringify(facts(cat)) + "\n");
const n = (dir: string) => pages.filter((p) => p.path.startsWith(dir)).length;
console.log(`✔ generated ${n("/parts/")} pages in /parts/ (${pages.filter((p) => p.noindex).length - 1} noindex: discontinued), ${n("/guides/")} in /guides/, ${n("/builds/")} in /builds/`);
