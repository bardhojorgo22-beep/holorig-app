/**
 * Prices. v1 only has dated reference prices from the data files; nothing is live, and the UI always
 * shows the date a price was checked. Everything price-related goes through a PriceProvider, so live
 * sources (eBay Browse API, Amazon PA-API, affiliate feeds) and other currencies (EUR / Albania) can be
 * added later without touching the UI or the build logic.
 */
import type { Part } from "./types";
import type { ResolvedBuild } from "./catalog";
import { partName } from "./catalog";

export type Currency = "USD" | "EUR";

export interface PriceQuote {
  amount: number;
  currency: Currency;
  /** YYYY-MM-DD the price was observed. */
  checked: string;
  /** Where it came from, in words. */
  source: string;
  /** True only for a provider that fetched the price just now (none in v1). */
  live: boolean;
}

export interface StoreLink {
  store: string;
  url: string;
}

export interface PriceProvider {
  readonly id: string;
  /** Best known price for a part, or null when none is on file. */
  quote(part: Part, currency: Currency): PriceQuote | null;
  /** "Check current price" links. v1: plain store search links (no affiliate tags). */
  links(part: Part): StoreLink[];
}

const q = (s: string) => encodeURIComponent(s);

export function storeSearchLinks(part: Part): StoreLink[] {
  const name = partName(part);
  return [
    { store: "Amazon", url: `https://www.amazon.com/s?k=${q(name)}` },
    { store: "Newegg", url: `https://www.newegg.com/p/pl?d=${q(name)}` },
    { store: "B&H", url: `https://www.bhphotovideo.com/c/search?q=${q(name)}` },
    { store: "eBay", url: `https://www.ebay.com/sch/i.html?_nkw=${q(name)}` },
  ];
}

/** v1 provider: the dated reference prices in data/parts (USD only). */
export class StaticPriceProvider implements PriceProvider {
  readonly id = "static";
  quote(part: Part, currency: Currency): PriceQuote | null {
    if (currency !== "USD" || part.price_usd === null || !part.price_checked) return null;
    return { amount: part.price_usd, currency: "USD", checked: part.price_checked, source: part.price_source ?? "reference price", live: false };
  }
  links(part: Part): StoreLink[] {
    return storeSearchLinks(part);
  }
}

export interface PriceLine {
  part: Part;
  qty: number;
  quote: PriceQuote | null;
  /** quote.amount x qty, or null. */
  total: number | null;
}

export interface PriceSummary {
  lines: PriceLine[];
  total: number;
  pricedCount: number;
  unpricedCount: number;
  /** Oldest checked date among priced parts. */
  oldestChecked: string | null;
}

export function buildLines(rb: ResolvedBuild): { part: Part; qty: number }[] {
  const lines: { part: Part; qty: number }[] = [];
  const push = (p: Part | null, qty = 1) => p && lines.push({ part: p, qty });
  push(rb.cpu);
  push(rb.cooler);
  push(rb.motherboard);
  if (rb.ram) push(rb.ram.part, rb.ram.qty);
  push(rb.gpu);
  for (const s of rb.storage) push(s);
  push(rb.psu);
  push(rb.case);
  if (rb.fans) push(rb.fans.part, rb.fans.qty);
  return lines;
}

export function priceBuild(rb: ResolvedBuild, provider: PriceProvider, currency: Currency = "USD"): PriceSummary {
  const lines: PriceLine[] = buildLines(rb).map(({ part, qty }) => {
    const quote = provider.quote(part, currency);
    return { part, qty, quote, total: quote ? Math.round(quote.amount * qty * 100) / 100 : null };
  });
  const priced = lines.filter((l) => l.total !== null);
  const total = Math.round(priced.reduce((s, l) => s + (l.total ?? 0), 0) * 100) / 100;
  const dates = priced.map((l) => l.quote!.checked).sort();
  return { lines, total, pricedCount: priced.length, unpricedCount: lines.length - priced.length, oldestChecked: dates[0] ?? null };
}

export function formatMoney(n: number, currency: Currency = "USD"): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: n % 1 === 0 ? 0 : 2 }).format(n);
}

export function formatDate(iso: string): string {
  const d = new Date(iso + "T00:00:00Z");
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}

export const defaultPriceProvider: PriceProvider = new StaticPriceProvider();
