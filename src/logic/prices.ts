/**
 * Prices. v1 only has dated reference prices from the data files; nothing is live, and the UI always
 * shows the date a price was checked. Everything price-related goes through a PriceProvider, so live
 * sources (eBay Browse API, Amazon PA-API, affiliate feeds) and other currencies (EUR / Albania) can be
 * added later without touching the UI or the build logic.
 */
import type { Part } from "./types";
import type { ResolvedBuild } from "./catalog";
import { partName } from "./catalog";
import { currency as shopCurrency, currentShop, type ShopCurrency } from "./shop";

export type Currency = ShopCurrency;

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
  /** True for the exact listing the price came from (price_url): shown as "View at <store>". */
  exact?: boolean;
}

export interface PriceProvider {
  readonly id: string;
  /** Best known price for a part, or null when none is on file. */
  quote(part: Part, currency: Currency): PriceQuote | null;
  /** "Check current price" links. v1: plain store search links (no affiliate tags). */
  links(part: Part): StoreLink[];
}

const q = (s: string) => encodeURIComponent(s);

/** Store name for a listing: price_source, else the link's site name. */
export function storeName(part: Part): string {
  if (part.price_source) return part.price_source;
  try {
    return new URL(part.price_url ?? "").hostname.replace(/^www\./, "");
  } catch {
    return "the store";
  }
}

/**
 * Search results and category pages aren't a listing for one product (some research prices were read off them).
 * Such a price_url is never shown as "View at <store>"; check-data lists them for the next price pass.
 */
export const NOT_A_LISTING = /\/c\/(buy|search|accessories)\/|\/p\/pl\?|\/s\?|\/search\/|\/sch\/|[?&](q|k|d|N|_nkw|query|keyword)=/i;

/** The part's exact product listing, or null when there's none (or price_url is a search / category page). */
export function listingUrl(part: Part): string | null {
  return part.price_url && !NOT_A_LISTING.test(part.price_url) ? part.price_url : null;
}

/** The exact listing (price_url) first when there is one, then plain store searches (never affiliate-tagged). */
export function partLinks(part: Part): StoreLink[] {
  const search = currentShop() ? [] : storeSearchLinks(part); // a shop's page never sends its customer elsewhere
  const url = listingUrl(part);
  if (!url) return search;
  const exact: StoreLink = { store: storeName(part), url, exact: true };
  return [exact, ...search.filter((l) => l.store !== exact.store)];
}

export function storeSearchLinks(part: Part): StoreLink[] {
  const name = partName(part);
  return [
    { store: "Amazon", url: `https://www.amazon.com/s?k=${q(name)}` },
    { store: "Newegg", url: `https://www.newegg.com/p/pl?d=${q(name)}` },
    { store: "B&H", url: `https://www.bhphotovideo.com/c/search?q=${q(name)}` },
    { store: "eBay", url: `https://www.ebay.com/sch/i.html?_nkw=${q(name)}` },
  ];
}

/** Reference prices older than this are hidden ("Check price" instead). */
export const STALE_DAYS = 14;
/** Stores whose prices may only be shown from their official APIs (none connected): never show a typed-in one. */
export const API_ONLY_STORES = ["Amazon", "Walmart"];

let todayOverride: string | null = null;
/** For tests and the static page generator: pin "today" (YYYY-MM-DD). */
export function setPriceToday(iso: string | null): void {
  todayOverride = iso;
}
/** For trying out expired prices: ?today=2027-01-10. Later dates only, so it can hide prices but never revive one. */
export function pretendToday(search: string): void {
  const d = /[?&]today=(\d{4}-\d{2}-\d{2})(?:&|$)/.exec(search)?.[1];
  if (d && !isNaN(Date.parse(d)) && d > priceToday()) todayOverride = d;
}
export function priceToday(): string {
  return todayOverride ?? new Date().toISOString().slice(0, 10);
}
export function ageDays(checked: string, today = priceToday()): number {
  return Math.floor((Date.parse(today) - Date.parse(checked)) / 86_400_000);
}

/** The last day a price read on that day is still shown as the current one. */
export function lastShownDay(checked: string): string {
  return new Date(Date.parse(checked) + STALE_DAYS * 86_400_000).toISOString().slice(0, 10);
}

/** Why a part shows "Check price" instead of a number, or null when the price can be shown. */
export function priceHiddenReason(part: Part, today = priceToday()): "none" | "stale" | "api-only" | null {
  if (part.price_usd === null || !part.price_checked) return "none";
  if (currentShop()) return null; // the shop's own price list: it decides when that is out of date
  if (part.price_source && API_ONLY_STORES.includes(part.price_source)) return "api-only";
  if (ageDays(part.price_checked, today) > STALE_DAYS) return "stale";
  return null;
}

/** The part's reference price when it can be shown (fresh, from an allowed store), else null. */
export function shownPrice(part: Part, today = priceToday()): number | null {
  return priceHiddenReason(part, today) ? null : part.price_usd;
}

/** True when the part has a price we can show (on file, from an allowed store, checked within 14 days). */
export function isPriced(part: Part, today = priceToday()): boolean {
  return shownPrice(part, today) !== null;
}

/** False only when the store said out of stock when the price was checked (null = not recorded = fine). */
export function inStock(part: Part): boolean {
  return part.in_stock !== false;
}

/** What a part says when it has no price we can show. Not "coming soon": nobody has promised one. */
export const NO_PRICE = "No current price";
/**
 * An expired price may still be mentioned, clearly as an old one, until it is this many days old. Then only the shop
 * links are left. Kept short on purpose: in December 2026 one memory kit rose 12% in 3 days and a CPU fell 13% in 11.
 */
export const LAST_SEEN_DAYS = 30;

export interface LastSeen {
  amount: number;
  /** YYYY-MM-DD the price was read. */
  date: string;
  source: string;
}

/**
 * The price a part had before it expired, or null (current, never priced, too old, no longer sold new, or from a shop
 * whose prices we may not type in). For display next to NO_PRICE only: it never counts in a total, a budget or a pick,
 * and it must always be shown with its date and shop (lastSeenText does that).
 */
export function lastSeen(part: Part, today = priceToday()): LastSeen | null {
  if (part.discontinued || priceHiddenReason(part, today) !== "stale" || ageDays(part.price_checked!, today) > LAST_SEEN_DAYS) return null;
  return { amount: part.price_usd!, date: part.price_checked!, source: storeName(part) };
}

/** "Last seen $549.99 at Best Buy on Dec 28, 2026. It may have changed." or null. */
export function lastSeenText(part: Part, today = priceToday()): string | null {
  const l = lastSeen(part, today);
  return l && `Last seen ${formatMoney(l.amount, "USD")} at ${l.source} on ${formatDate(l.date)}${inStock(part) ? "" : ", out of stock then"}. It may have changed.`;
}

/**
 * The same sentence for pages built while the price is still current: put it in the page, and let the page's script show
 * it (after NO_PRICE) from the day after lastShownDay() until the price is LAST_SEEN_DAYS old. null = nothing to say later.
 */
export function lastSeenLater(part: Part): string | null {
  if (!part.price_checked) return null;
  return lastSeenText(part, new Date(Date.parse(lastShownDay(part.price_checked)) + 86_400_000).toISOString().slice(0, 10));
}

/** Usable in a starter build or "Build for me": priced and not marked out of stock. */
export function buyable(part: Part, today = priceToday()): boolean {
  return isPriced(part, today) && inStock(part);
}

/** "$1,234" or "$1,234 + 2 unpriced": the build total with unpriced parts counted next to the number (never "$0"). */
export function totalText(total: number, unpriced: number, currency: Currency = shopCurrency()): string {
  if (!total && unpriced) return "No current prices";
  return formatMoney(total, currency) + (unpriced ? ` + ${unpriced} unpriced` : "");
}

/** v1 provider: the dated reference prices in data/parts (USD only), hidden when older than 14 days. */
export class StaticPriceProvider implements PriceProvider {
  readonly id = "static";
  quote(part: Part, currency: Currency): PriceQuote | null {
    if (currency !== "USD" || priceHiddenReason(part)) return null;
    return { amount: part.price_usd!, currency: "USD", checked: part.price_checked!, source: part.price_source ?? "reference price", live: false };
  }
  links(part: Part): StoreLink[] {
    return partLinks(part);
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
  newestChecked: string | null;
  /** The shops behind the total, the one with the most parts first. */
  sources: string[];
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
  if (rb.fan) push(rb.fan.part, rb.fan.qty);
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
  const count = new Map<string, number>();
  for (const l of priced) count.set(l.quote!.source, (count.get(l.quote!.source) ?? 0) + 1);
  const sources = [...count].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([s]) => s);
  return { lines, total, pricedCount: priced.length, unpricedCount: lines.length - priced.length, oldestChecked: dates[0] ?? null, newestChecked: dates.at(-1) ?? null, sources };
}

/**
 * What a ready-made PC costs, or null unless every part has a current price. For cards and headlines: there
 * "$160 + 6 unpriced" reads like the price of a $2,173 PC. The builder's own total keeps totalText().
 */
export function wholeTotal(sum: Pick<PriceSummary, "total" | "pricedCount" | "unpricedCount">, currency: Currency = shopCurrency()): string | null {
  return sum.pricedCount && !sum.unpricedCount ? formatMoney(sum.total, currency) : null;
}

/** "Newegg, Corsair and 3 more shops, checked Dec 27 to 29, 2026": goes next to every total. "" when nothing is priced. */
export function priceBasis(sum: Pick<PriceSummary, "sources" | "oldestChecked" | "newestChecked">, named = 2): string {
  const s = sum.sources;
  if (!s.length || !sum.oldestChecked) return "";
  const rest = s.length - named;
  const shops = rest > 0 ? `${s.slice(0, named).join(", ")} and ${rest} more shop${rest === 1 ? "" : "s"}` : s.length > 1 ? `${s.slice(0, -1).join(", ")} and ${s.at(-1)}` : s[0];
  return `${shops}, checked ${formatDateRange(sum.oldestChecked, sum.newestChecked ?? sum.oldestChecked)}`;
}

export function formatMoney(n: number, currency: Currency = shopCurrency()): string {
  if (currency === "ALL") return `${Math.round(n).toLocaleString("en-US")} L`; // how prices in lek are written in shops
  return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: n % 1 === 0 ? 0 : 2 }).format(n);
}

export function formatDate(iso: string): string {
  const d = new Date(iso + "T00:00:00Z");
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}

/** "Dec 27, 2026", "Dec 27 to 29, 2026", "Nov 30 to Dec 2, 2026" or "Dec 30, 2026 to Jan 2, 2027". */
export function formatDateRange(from: string, to: string): string {
  if (from === to) return formatDate(from);
  const [a, b] = [formatDate(from), formatDate(to)];
  if (from.slice(0, 4) !== to.slice(0, 4)) return `${a} to ${b}`;
  return `${a.replace(/, \d+$/, "")} to ${from.slice(0, 7) === to.slice(0, 7) ? b.replace(/^\w+ /, "") : b}`;
}

export const defaultPriceProvider: PriceProvider = new StaticPriceProvider();

// ------------------------------------------------------------------ live prices (future hook, off in v1)
/**
 * A source of live prices (e.g. eBay Browse API, Amazon PA-API) that runs server-side in a Cloudflare Pages
 * Function, so API keys never reach the browser. v1 ships only a mock function (functions/api/prices.js) and
 * keeps LIVE_PRICES off: the site shows dated reference prices and never pretends they're live.
 */
export interface LivePriceSource {
  readonly id: string;
  fetchQuotes(partIds: string[], currency: Currency): Promise<Record<string, PriceQuote | null>>;
}

/** Stays false: eBay listing prices (src/logic/ebay.ts) are shown beside the reference price, never in totals. */
export const LIVE_PRICES = false;

/** Calls the site's own /api/prices endpoint. */
export class PagesFunctionPriceSource implements LivePriceSource {
  readonly id = "pages-function";
  constructor(private endpoint = "/api/prices", private fetcher: typeof fetch = (...a) => fetch(...a)) {}
  async fetchQuotes(partIds: string[], currency: Currency): Promise<Record<string, PriceQuote | null>> {
    if (!partIds.length) return {};
    const url = `${this.endpoint}?currency=${currency}&ids=${partIds.map(encodeURIComponent).join(",")}`;
    const res = await this.fetcher(url, { headers: { accept: "application/json" } });
    if (!res.ok) throw new Error(`price API ${res.status}`);
    const body = (await res.json()) as { quotes?: Record<string, PriceQuote | null> };
    const out: Record<string, PriceQuote | null> = {};
    for (const id of partIds) {
      const qv = body.quotes?.[id] ?? null;
      // only accept well-formed quotes; anything else counts as "no price"
      out[id] = qv && typeof qv.amount === "number" && qv.amount > 0 && typeof qv.checked === "string" ? { ...qv, currency } : null;
    }
    return out;
  }
}

/**
 * Layers live quotes over a base provider. A live quote is used only when it's marked live and fresher than
 * the reference price; otherwise the dated reference price stays.
 */
export class LayeredPriceProvider implements PriceProvider {
  readonly id = "layered";
  private live = new Map<string, PriceQuote>();
  constructor(private base: PriceProvider) {}
  setLive(quotes: Record<string, PriceQuote | null>): void {
    for (const [id, qv] of Object.entries(quotes)) if (qv?.live) this.live.set(id, qv); else this.live.delete(id);
  }
  quote(part: Part, currency: Currency): PriceQuote | null {
    const ref = this.base.quote(part, currency);
    const lv = this.live.get(part.id);
    if (lv && lv.currency === currency && (!ref || lv.checked >= ref.checked)) return lv;
    return ref;
  }
  links(part: Part): StoreLink[] {
    return this.base.links(part);
  }
}
