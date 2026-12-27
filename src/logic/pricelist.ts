/**
 * Reads a shop's own price list (pasted from Excel, a CSV or plain lines) and finds the parts we have specs for.
 * Uses the strict title matcher from the eBay prices: when a line isn't clearly one of our parts it is left out and
 * reported, never guessed.
 */
import type { Catalog } from "./catalog";
import { partName } from "./catalog";
import type { Part } from "./types";
import type { ShopPart } from "./shop";
// @ts-expect-error plain JS shared with the Pages Function
import { identity, mainMpn, normalise, rejectReason, tokens } from "../../functions/_lib/ebay-match.js";

export interface PriceListResult {
  parts: { [partId: string]: ShopPart };
  matched: { line: string; part: Part; price: number }[];
  /** Lines with a price that we couldn't match to one part. */
  unmatched: string[];
  /** The product name in each unmatched line, without its price and stock columns. */
  names: Map<string, string>;
  prices: Map<string, number>;
  /** Lines without a readable price (headings, blank columns). */
  noPrice: string[];
}

const MONEY = "usd|eur|euro|gbp|lek[eë]?|all|l|\\$|€|£";
const AMOUNT = new RegExp(`^(.*\\S)\\s+[-–:]?\\s*((?:[$€£]\\s*)?\\d[\\d.,]*\\s*(?:${MONEY})?)$`, "i");
/** "39 000 lekë": a space between the thousands, only for lek (in euro, "RM 850 120 €" is a 120 € power supply). */
const LEK_SPACED = /^(.*?\S)\s+[-–:]?\s*(\d{1,3}(?:[\s\u00a0]\d{3})+(?:[.,]\d{1,2})?\s*(?:lek[eë]?|all|l))$/i;
/** "1.299,00" "1,299.00" "1 299" "45.000 L" -> number. Null when it isn't a price. */
export function readPrice(s: string): number | null {
  let t = s.trim().replace(new RegExp(`^(?:${MONEY})(?![a-z])|(?:${MONEY})$`, "gi"), "").replace(/[\s\u00a0']/g, "");
  if (!/^\d[\d.,]*$/.test(t)) return null;
  const dot = t.lastIndexOf("."), com = t.lastIndexOf(",");
  if (dot >= 0 && com >= 0) t = dot > com ? t.replace(/,/g, "") : t.replace(/\./g, "").replace(",", ".");
  // one kind of separator: three digits after it means thousands
  else if (/^\d{1,3}([.,]\d{3})+$/.test(t)) t = t.replace(/[.,]/g, "");
  else t = t.replace(",", ".");
  const n = Number(t);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** One line -> name and price. The price is the last cell (or last word) that reads as one. */
export function splitLine(line: string): { name: string; price: number | null } {
  const cells = (/[\t;|]/.test(line) ? line.split(/[\t;|]/) : line.match(/("[^"]*"|[^,"]+(?:,(?=\d{2}\b(?!\d))\d{2})?)+/g) ?? [line]).map((c) => c.trim().replace(/^"|"$/g, "").trim()).filter(Boolean);
  if (cells.length > 1) {
    for (let i = cells.length - 1; i > 0; i--) {
      const price = readPrice(cells[i]);
      if (price !== null) return { name: cells.slice(0, i).join(" "), price };
    }
  }
  const end = line.replace(/[^\p{L}\p{N})€$£]+$/u, "").trim(), m = LEK_SPACED.exec(end) ?? AMOUNT.exec(end); // "… 39.000 L ✅" ends at the L
  const price = m ? readPrice(m[2]) : null;
  return m && price !== null ? { name: m[1].replace(/[-–:]\s*$/, "").trim(), price } : { name: line.trim(), price: null };
}

const DELIMITERS = ["\t", ";", "|", ","] as const;
/** Splits one CSV line, keeping delimiters inside quotes. */
function cellsOf(line: string, d: string): string[] {
  const out: string[] = [];
  let cur = "", quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"' && quoted && line[i + 1] === '"') { cur += '"'; i++; }
    // a quote opens a cell only at its start: 27" inside a name is inches
    else if (c === '"' && (quoted || !cur.trim())) quoted = !quoted;
    else if (c === d && !quoted) { out.push(cur.trim()); cur = ""; }
    else cur += c;
  }
  return [...out, cur.trim()];
}

const HEAD = {
  price: /\b(price|prices|cmimi|cena|preis|prix|prezzo|pvp|msrp)\b/, stock: /\b(stock|qty|quantity|sasia|gjendja?|available|availability|pcs|cope|copa|units?)\b/,
  other: /\b(ean|barcode|barkod\w*|gtin|upc|sku|id|kodi?|code|warranty|garanci\w*|discount|zbritje|cost|kosto|purchase|blerje|weight|vat|tvsh)\b/,
};
/** A column that isn't the shop's price. "Price incl. VAT" is one; "price without VAT" isn't what a customer pays. */
const isOther = (h: string) => HEAD.other.test(h) && !(HEAD.price.test(h) && /\b(me|incl|including|inc|with)\b/.test(h));
const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[_.:]/g, " ");
const median = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];

interface Row { line: string; name: string; price: number | null; stock?: boolean }
/**
 * The whole list -> name, price and (if there is such a column) stock. Which column is the price is decided once for
 * the list: shops export "name; price; stock", and taking the last number would sell a processor for 5.
 */
export function readRows(textIn: string): Row[] {
  const lines = textIn.replace(/^\ufeff/, "").split(/\r?\n/).filter((l) => l.trim()).slice(0, 5000);
  const plainRows = () => lines.map((line) => ({ line: line.trim(), ...splitLine(line) }));
  const d = DELIMITERS.find((x) => lines.filter((l) => cellsOf(l, x).length > 1).length >= lines.length * 0.6);
  if (!d) return plainRows();
  const table = lines.map((l) => cellsOf(l, d));
  // "Ryzen 5 7600 199,99": the comma is a decimal comma, not a column
  if (d === ",") {
    const body = table.filter((r) => r.length > 1);
    // "… 39,000 L" is one price too, but "Arc B 580,250" is a name and a price
    const thousands = (r: string[]) => /^(\d{3}\s*(lek[eë]?|all|l)|000)$/i.test(r.at(-1)!) && /[a-z].*\s\d{1,3}$/i.test(r.at(-2)!);
    const decimal = body.filter((r) => thousands(r) || (/\d$/.test(r.at(-2)!) && (!/[.,]\d/.test(r.at(-2)!) || /[a-z].*\s\d{1,3}(\.\d{3})+$/i.test(r.at(-2)!)) && /^\d{2}\s*(€|eur|euro|usd|\$|gbp|£|lek[eë]?|all)?$/i.test(r.at(-1)!))).length;
    if (decimal > body.length / 2) return plainRows();
  }
  const width = Math.max(0, ...table.map((r) => r.length));
  const cols = [...Array(width).keys()];
  const headAt = table.slice(0, 5).findIndex((r) => r.some((c) => readPrice(c) === null && c.length < 40 && HEAD.price.test(plain(c))) && r.every((c) => readPrice(c) === null));
  const heads = headAt >= 0 ? table[headAt].map(plain) : [];
  const body = table.slice(headAt + 1);
  const nums = cols.map((c) => body.map((r) => r[c] ?? "").filter((v) => !/^\d{8,}$/.test(v)).map(readPrice).filter((n): n is number => n !== null));
  // a price column has a number in a good share of the rows; barcodes (8+ digits in one go) don't count
  const numeric = cols.filter((c) => nums[c].length >= Math.max(1, body.length * 0.3) && !isOther(heads[c] ?? ""));
  const isStock = (c: number) => HEAD.stock.test(heads[c] ?? "")
    // no heading: small whole numbers next to a column of real prices
    || (!heads[c] && body.every((r) => !r[c] || readPrice(r[c]) === null || /^\d{1,3}$/.test(r[c])) && median(nums[c]) <= 30 && numeric.some((o) => o !== c && median(nums[o]) > 30));
  // a number before the name is an article number, unless its heading says price
  const prices = numeric.filter((c) => (c > 0 || HEAD.price.test(heads[0] ?? "")) && !isStock(c)), named = prices.filter((c) => HEAD.price.test(heads[c] ?? ""));
  const priceCol = (named.length ? named : prices).at(-1);
  if (priceCol === undefined) return plainRows().map((r) => ({ ...r, price: null }));
  const stockCol = cols.find((c) => c !== priceCol && (HEAD.stock.test(heads[c] ?? "") || (numeric.includes(c) && isStock(c))));
  const skip = new Set([priceCol, stockCol, ...numeric, ...cols.filter((c) => HEAD.other.test(heads[c] ?? ""))]);
  return lines.map((line, i) => {
    const r = table[i];
    if (i <= headAt) return { line: line.trim(), name: r.join(" "), price: null };
    const s = stockCol === undefined ? "" : plain(r[stockCol] ?? "").trim();
    const none = s !== "" && /^(0+([.,]0+)?|no|jo|none|out|out of stock|ska|s'ka|pa gjendje|false)$/.test(s);
    return { line: line.trim(), name: r.filter((c, k) => c && !skip.has(k) && !/^\d{8,}$/.test(c)).join(" "), price: readPrice(r[priceCol] ?? ""), ...(none ? { stock: false } : {}) };
  });
}

/** Shops often leave out the chip maker's name. */
function withBrand(name: string): string {
  // "i5 12400F", "i5-12400F" -> "Core i5-12400F"
  let n = name.replace(/(?<!core\s)\bi([3579])[\s-]?(\d{4,5}[a-z]{0,2})\b/i, "Core i$1-$2");
  if (/\b(ryzen|threadripper)\b/i.test(n) && !/\bamd\b/i.test(n)) n = `AMD ${n}`;
  if (/\bcore\s+(ultra|i[3579])\b/i.test(n) && !/\bintel\b/i.test(n)) n = `Intel ${n}`;
  // "box" and "tray" say how a CPU is packed, not which one it is
  return /\b(ryzen|core)\b/i.test(n) ? n.replace(/\b(box(ed)?|tray|oem)\b/gi, " ") : n;
}

/** What a part is recognised by, worked out once: a price list can have thousands of lines. */
const keys = new WeakMap<Part, { mpn: string; id: string[]; full: string; words: Set<string> }>();
function keyOf(p: Part) {
  let k = keys.get(p);
  if (!k) {
    const m = mainMpn(p) as string | null;
    keys.set(p, (k = { mpn: m && m.length >= 7 ? m.toLowerCase().replace(/[^a-z0-9]/g, "") : "", id: identity(p), full: partName(p).toLowerCase(), words: new Set(tokens(partName(p))) }));
  }
  return k;
}

/** "MATREXX 55 MESH" is another product than "MATREXX 55", and a V3 isn't a V2: words that must be in our name too. */
const VERSION = /\b(mesh|mini|lite|elite|v[2-9])\b/gi;

/** The one catalog part a name stands for, or null when none or several fit equally well. */
export function findPart(name: string, cat: Catalog): Part | null {
  const own = cat.get(name.trim());
  if (own) return own; // our own part id: how scripts/add-shop.ts is told which part an unclear line is
  const n = withBrand(name), flat = n.toLowerCase().replace(/[^a-z0-9]/g, "");
  const byMpn = cat.all().filter((p) => { const m = keyOf(p).mpn; return m && flat.includes(m); });
  if (byMpn.length === 1) return byMpn[0];
  const exact = cat.all().find((p) => keyOf(p).full === n.trim().toLowerCase());
  if (exact) return exact;
  // the full check needs every model word in the line, so parts without them can be skipped cheaply
  const norm = normalise(n) as string;
  const hits = cat.all().filter((p) => keyOf(p).id.every((w) => norm.includes(w)) && rejectReason(p, n) === null);
  if (hits.length !== 1) return null;
  return (n.match(VERSION) ?? []).every((v) => new RegExp(`\\b${v}\\b`, "i").test(keyOf(hits[0]).full)) ? hits[0] : null;
}

const COMMON = new Set("geforce radeon rtx rx gtx amd intel nvidia gaming graphics card ddr4 ddr5 wifi black white rgb argb edition pc case cpu cooler ssd nvme m.2 ram memory kit gb atx".split(" "));
/** A model number: "5070", "b650m", "7500f". Not a size ("32gb", "850w"); the normaliser writes "8600G" as "8600gb". */
const isCode = (t: string) => /\d{3}/.test(t) && !/^(\d{1,3}(w|mm|gb|tb)|\d{4}(w|mm))$/.test(t);
const CHIP_MAKERS = ["amd", "intel", "nvidia"];
/** Brands small shops sell that may not be in our catalog: a line naming one never means another brand's part. */
const OTHER_BRANDS = /\b(crucial|g[. ]?skill|adata|xpg|patriot|lexar|hynix|apacer|goodram|zotac|palit|gainward|inno3d|pny|biostar|seasonic|aerocool|zalman|fsp|chieftec|antec|xilence|gamemax|evga|toshiba|intenso|verbatim)\b/i;
/**
 * Parts a line we couldn't match might mean, best first, for a person to choose from. A part only counts when it shares
 * a word that says something (a model number or line name), and never when both name a different chip or brand.
 */
export function suggestParts(name: string, cat: Catalog, limit = 6): Part[] {
  const have = new Set<string>(tokens(withBrand(name)));
  const strong = (t: string) => !COMMON.has(t) && t.length > 1;
  const codes = [...have].filter((t) => isCode(t));
  const norm = ` ${normalise(name)} `;
  const other = OTHER_BRANDS.exec(name)?.[1].toLowerCase().replace(/[. ]/g, "");
  const brandOf = (p: Part) => p.brand.toLowerCase().replace(/[^a-z .]/g, "").trim();
  const named = new Set(cat.all().map(brandOf).filter((b) => !CHIP_MAKERS.includes(b) && norm.includes(` ${b} `)));
  if (other && !cat.all().some((p) => brandOf(p).replace(/[. ]/g, "") === other)) return [];
  // parts big shops stopped selling stay in: a small shop may still have them
  const scored = cat.all().map((p) => {
    const words = keyOf(p).words;
    const shared = [...have].filter((t) => words.has(t));
    const numbers = [...words].filter((t) => isCode(t));
    // "RTX 5070 Ti" must not offer a 5060, nor "850W" a 750 W unit
    const clash = (named.size > 0 && !named.has(brandOf(p))) || (codes.length > 0 && numbers.length > 0 && !codes.some((c) => numbers.includes(c)))
      || ["ti", "xt", "super"].some((v) => p.category === "gpu" && norm.includes(` ${v} `) !== words.has(v));
    // the brand alone says nothing: a DeepCool power supply isn't a DeepCool case
    const says = shared.filter((t) => strong(t) && !brandOf(p).split(" ").includes(t)).length;
    const score = clash || !says || shared.filter(strong).length < (codes.length ? 1 : 2) ? 0 : shared.length / Math.sqrt(have.size * words.size) + (words.has(p.brand.toLowerCase().split(" ")[0]) && have.has(p.brand.toLowerCase().split(" ")[0]) ? 0.2 : 0);
    return { p, score };
  }).filter((x) => x.score >= 0.3).sort((a, b) => b.score - a.score);
  // one line is one kind of part: the best match says which
  return scored.filter((x) => x.p.category === scored[0].p.category).slice(0, limit).map((x) => x.p);
}

/** `chosen`: line -> part id, for lines a person has explained. */
export function readPriceList(textIn: string, cat: Catalog, chosen?: Map<string, string>): PriceListResult {
  const out: PriceListResult = { parts: {}, matched: [], unmatched: [], names: new Map(), prices: new Map(), noPrice: [] };
  const byName = new Map<string, Part | null>();
  for (const { line, name, price, stock } of readRows(textIn)) {
    if (price === null) { out.noPrice.push(line); continue; }
    const said = chosen?.get(line);
    if (!said && !byName.has(name)) byName.set(name, findPart(name, cat));
    const part = said ? cat.get(said) : byName.get(name);
    if (!part) { out.unmatched.push(line); out.names.set(line, name); out.prices.set(line, price); continue; }
    // the same part twice: the one in stock, then the cheaper one
    const had = out.parts[part.id];
    if (had && (had.stock !== false) === (stock !== false) ? had.price <= price : had && stock === false) continue;
    out.parts[part.id] = { price, ...(stock === false ? { stock } : {}) };
    out.matched = out.matched.filter((m) => m.part.id !== part.id);
    out.matched.push({ line, part, price });
  }
  return out;
}

/** Text of a saved list. Excel writes "Unicode text" as UTF-16 and plain CSV in the old Windows encoding. */
export function decodeList(b: Uint8Array): string {
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder("utf-16le").decode(b);
  if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder("utf-16be").decode(b);
  try { return new TextDecoder("utf-8", { fatal: true }).decode(b); } catch { return new TextDecoder("windows-1252").decode(b); }
}
