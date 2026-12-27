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
import { mainMpn, rejectReason } from "../../functions/_lib/ebay-match.js";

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
  const n = withBrand(name), flat = n.toLowerCase().replace(/[^a-z0-9]/g, "");
  const byMpn = cat.all().filter((p) => { const m = mainMpn(p); return m && m.length >= 7 && flat.includes(m.toLowerCase().replace(/[^a-z0-9]/g, "")); });
  if (byMpn.length === 1) return byMpn[0];
  const exact = cat.all().find((p) => partName(p).toLowerCase() === n.trim().toLowerCase());
  if (exact) return exact;
  const hits = cat.all().filter((p) => rejectReason(p, n) === null);
  return hits.length === 1 ? hits[0] : null;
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
