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
import { mainMpn, normalise, rejectReason, tokens } from "../../functions/_lib/ebay-match.js";

export interface PriceListResult {
  parts: { [partId: string]: ShopPart };
  matched: { line: string; part: Part; price: number }[];
  /** Lines with a price that we couldn't match to one part. */
  unmatched: string[];
  /** Lines without a readable price (headings, blank columns). */
  noPrice: string[];
}

/** "1.299,00" "1,299.00" "1 299" "45.000" -> number. Null when it isn't a price. */
export function readPrice(s: string): number | null {
  let t = s.replace(/(usd|eur|euro|gbp|lek[eë]?|all|\$|€|£)/gi, "").replace(/[\s\u00a0']/g, "");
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
  const m = /^(.*\S)\s+[-–:]?\s*((?:[$€£]\s*)?\d[\d.,]*\s*(?:usd|eur|euro|gbp|lek[eë]?|all|\$|€|£)?)$/i.exec(line.trim());
  const price = m ? readPrice(m[2]) : null;
  return m && price !== null ? { name: m[1].replace(/[-–:]\s*$/, "").trim(), price } : { name: line.trim(), price: null };
}

/** Shops often leave out the chip maker's name. */
function withBrand(name: string): string {
  let n = name;
  if (/\b(ryzen|threadripper)\b/i.test(n) && !/\bamd\b/i.test(n)) n = `AMD ${n}`;
  if (/\bcore\s+(ultra|i[3579])\b/i.test(n) && !/\bintel\b/i.test(n)) n = `Intel ${n}`;
  // "box" and "tray" say how a CPU is packed, not which one it is
  return /\b(ryzen|core)\b/i.test(n) ? n.replace(/\b(box(ed)?|tray|oem)\b/gi, " ") : n;
}

/** The one catalog part a name stands for, or null when none or several fit equally well. */
export function findPart(name: string, cat: Catalog): Part | null {
  const own = cat.get(name.trim());
  if (own) return own; // our own part id: how scripts/add-shop.ts is told which part an unclear line is
  const n = withBrand(name), flat = n.toLowerCase().replace(/[^a-z0-9]/g, "");
  const byMpn = cat.all().filter((p) => { const m = mainMpn(p); return m && m.length >= 7 && flat.includes(m.toLowerCase().replace(/[^a-z0-9]/g, "")); });
  if (byMpn.length === 1) return byMpn[0];
  const exact = cat.all().find((p) => partName(p).toLowerCase() === n.trim().toLowerCase());
  if (exact) return exact;
  const hits = cat.all().filter((p) => rejectReason(p, n) === null);
  return hits.length === 1 ? hits[0] : null;
}

const COMMON = new Set("geforce radeon rtx rx gtx amd intel nvidia gaming graphics card ddr4 ddr5 wifi black white rgb argb edition pc case cpu cooler ssd nvme m.2 ram memory kit gb atx".split(" "));
/** A model number: "5070", "b650m", "7500f". Not a size ("32gb", "850w"); the normaliser writes "8600G" as "8600gb". */
const isCode = (t: string) => /\d{3}/.test(t) && !/^(\d{1,3}(w|mm|gb|tb)|\d{4}(w|mm))$/.test(t);
const CHIP_MAKERS = ["amd", "intel", "nvidia"];
/**
 * Parts a line we couldn't match might mean, best first, for a person to choose from. A part only counts when it shares
 * a word that says something (a model number or line name), and never when both name a different chip or brand.
 */
export function suggestParts(name: string, cat: Catalog, limit = 6): Part[] {
  const have = new Set<string>(tokens(withBrand(name)));
  const strong = (t: string) => !COMMON.has(t) && t.length > 1;
  const codes = [...have].filter((t) => isCode(t));
  const norm = ` ${normalise(name)} `;
  const brandOf = (p: Part) => p.brand.toLowerCase().replace(/[^a-z .]/g, "").trim();
  const named = new Set(cat.all().map(brandOf).filter((b) => !CHIP_MAKERS.includes(b) && norm.includes(` ${b} `)));
  const scored = cat.all().filter((p) => !p.discontinued).map((p) => {
    const words = new Set<string>(tokens(partName(p)));
    const shared = [...have].filter((t) => words.has(t));
    const numbers = [...words].filter((t) => isCode(t));
    // "RTX 5070 Ti" must not offer a 5060, nor "850W" a 750 W unit
    const clash = (named.size > 0 && !named.has(brandOf(p))) || (codes.length > 0 && numbers.length > 0 && !codes.some((c) => numbers.includes(c)))
      || ["ti", "xt", "super"].some((v) => p.category === "gpu" && norm.includes(` ${v} `) !== words.has(v));
    const score = clash || shared.filter(strong).length < (codes.length ? 1 : 2) ? 0 : shared.length / Math.sqrt(have.size * words.size) + (words.has(p.brand.toLowerCase().split(" ")[0]) && have.has(p.brand.toLowerCase().split(" ")[0]) ? 0.2 : 0);
    return { p, score };
  }).filter((x) => x.score >= 0.3).sort((a, b) => b.score - a.score);
  // one line is one kind of part: the best match says which
  return scored.filter((x) => x.p.category === scored[0].p.category).slice(0, limit).map((x) => x.p);
}

export function readPriceList(textIn: string, cat: Catalog): PriceListResult {
  const out: PriceListResult = { parts: {}, matched: [], unmatched: [], noPrice: [] };
  for (const line of textIn.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(0, 3000)) {
    const { name, price } = splitLine(line);
    if (price === null) { out.noPrice.push(line); continue; }
    const part = findPart(name, cat);
    if (!part) { out.unmatched.push(line); continue; }
    // the same part twice: keep the cheaper line
    if (out.parts[part.id] && out.parts[part.id].price <= price) continue;
    out.parts[part.id] = { price };
    out.matched = out.matched.filter((m) => m.part.id !== part.id);
    out.matched.push({ line, part, price });
  }
  return out;
}
