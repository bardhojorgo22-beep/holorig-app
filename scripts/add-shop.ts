/**
 * Turns a shop's price list into its own builder page (data/shops/<id>.json -> /shop/<id>/).
 *   npm run add-shop -- list.csv --id=my-shop --name="My Shop" --currency=ALL --whatsapp=355690000000 [--email=] [--home=https://] [--note="VAT included"] [--lang=sq] [--sheet=<published CSV address>] [--extras=extras.csv]
 * --extras: things to add that have nothing to check (monitor, Windows, assembly), one "name;price" per line.
 * To update the prices, run it again with only the newer list and --id: everything you leave out stays as it was, and an
 * empty option (--email=) removes it. Lines it can't match are printed, never guessed.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fullCatalog, partName } from "../src/logic/catalog";
import { decodeList, readPriceList, readRows, suggestParts } from "../src/logic/pricelist";
import { bestSheet, isXlsx, readXlsx } from "../src/logic/xlsx";
import { parseShop, type Shop } from "../src/logic/shop";
import { CATEGORIES } from "../src/logic/types";

const args = process.argv.slice(2), file = args.find((a) => !a.startsWith("--"));
const opt = (k: string) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
const id = opt("id"), to = `data/shops/${id}.json`;
const was: Partial<Shop> = id && /^[a-z0-9-]+$/.test(id) && existsSync(to) ? JSON.parse(readFileSync(to, "utf8")) : {};
const name = opt("name") ?? was.name;
if (!file || !id || !name) { console.error("Usage: npm run add-shop -- list.csv --id=my-shop --name=\"My Shop\" --currency=EUR --whatsapp=..."); process.exit(1); }
const cat = fullCatalog(JSON.parse(readFileSync("data/shop-parts.json", "utf8"))), bytes = new Uint8Array(readFileSync(file));
const r = readPriceList(isXlsx(bytes) ? bestSheet(await readXlsx(bytes), (t) => readPriceList(t, cat).matched.length) : decodeList(bytes), cat);
const extras = opt("extras") ? readRows(decodeList(readFileSync(opt("extras")!))).filter((x) => x.price).map((x) => ({ name: x.name, price: x.price })) : opt("extras") === "" ? undefined : was.extras;
const raw = { ...was, id, name, currency: opt("currency") ?? was.currency ?? "EUR", updated: new Date().toISOString().slice(0, 10), whatsapp: opt("whatsapp") ?? was.whatsapp, email: opt("email") ?? was.email, home: opt("home") ?? was.home, price_note: opt("note") ?? was.price_note, lang: opt("lang") ?? was.lang, sheet: opt("sheet") ?? was.sheet, extras, parts: r.parts };
const shop = parseShop(raw);
if (!shop || id === "try") { console.error("✖ Not saved: check the id (a-z, 0-9, -), the name, the currency (USD, EUR, GBP, ALL) and that the list has parts we know."); process.exit(1); }
for (const k of ["whatsapp", "email", "home", "sheet"] as const) if (raw[k] && !shop[k]) { console.error(`✖ Not saved: --${k} isn't valid`); process.exit(1); }
writeFileSync(to, JSON.stringify(shop, null, 1) + "\n");
console.log(`✔ data/shops/${id}.json: ${r.matched.length} parts. ${CATEGORIES.map((c) => `${c} ${r.matched.filter((m) => m.part.category === c).length}`).join(", ")}`);
for (const m of r.matched) console.log(`  ${m.line}  ->  ${partName(m.part)}`);
if (r.unmatched.length) console.log(`\n${r.unmatched.length} not matched. If one of the ids under a line is right, put it in place of the name (keep the price and stock) and run this again:`);
for (const l of r.unmatched) console.log(`  ${l}${suggestParts(r.names.get(l)!, cat, 4).map((p) => `\n      ${p.id}`).join("") || "\n      (we don't have it: add it to data/shop-parts.json first, with real specs)"}`);
if (!shop.whatsapp && !shop.email) console.log("\n! No WhatsApp or e-mail: customers can only copy their list.");
