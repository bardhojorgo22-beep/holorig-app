/**
 * The builder for one PC shop: only the shop's own parts, at the shop's own prices and currency, and the finished build
 * goes to the shop. A shop page carries its data in <script type="application/json" id="shop-data"> (scripts/gen-pages.ts,
 * from data/shops/<id>.json). /shop/try/ reads it from this browser instead (the "try your own price list" tool).
 * No imports from the rest of the logic: catalog.ts and prices.ts build on this.
 */
import type { Part } from "./types";

export const CURRENCIES = ["USD", "EUR", "GBP", "ALL"] as const;
export type ShopCurrency = (typeof CURRENCIES)[number];

export interface ShopPart { price: number; stock?: boolean; url?: string }
/** Something the customer can add that has nothing to check: a monitor, Windows, putting the PC together. */
export interface Extra { name: string; price: number }

export interface Shop {
  id: string;
  name: string;
  currency: ShopCurrency;
  /** Day the price list was last updated, YYYY-MM-DD. */
  updated: string;
  parts: { [partId: string]: ShopPart };
  extras?: Extra[];
  /** Where builds are sent: WhatsApp number with country code (digits only) and / or an e-mail address. */
  whatsapp?: string;
  email?: string;
  /** The shop's own website. */
  home?: string;
  /** Short line under the total, e.g. "VAT included". */
  price_note?: string;
  /** Language customers see: English unless "sq" (Albanian). */
  lang?: "sq";
  /** Prices are kept in the shop's published Google Sheet (CSV address). On the page itself this is only `live`. */
  sheet?: string;
  live?: boolean;
  /** Not a real shop: says so on the page. */
  demo?: boolean;
}

export const MAX_EXTRAS = 30;
export const TRY_KEY = "holorig.tryshop";
/** Budgets and steps are written for dollars and euros; other currencies use bigger numbers. */
const SCALE: { [k in ShopCurrency]: number } = { USD: 1, EUR: 1, GBP: 1, ALL: 100 };

const text = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined);
const web = (v: unknown) => { const s = text(v, 500); return s && /^https:\/\/[^\s"'<>]+$/i.test(s) ? s : undefined; };

/** "File > Share > Publish to web > CSV" in Google Sheets gives this kind of address. Same rule as functions/api/shop-prices.js. */
export const SHEET_URL = /^https:\/\/docs\.google\.com\/spreadsheets\/d\/e\/[\w-]+\/pub\?(?:[\w=]+&)*output=csv(?:&[\w=]+)*$/;

/** Checks shop data from a file or from the visitor's browser. Null when it can't be used. */
export function parseShop(v: unknown): Shop | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const id = text(o.id, 40), name = text(o.name, 60), updated = text(o.updated, 10);
  if (!id || !/^[a-z0-9-]+$/.test(id) || !name || !updated || !/^\d{4}-\d{2}-\d{2}$/.test(updated) || isNaN(Date.parse(updated))) return null;
  if (!CURRENCIES.includes(o.currency as ShopCurrency) || !o.parts || typeof o.parts !== "object") return null;
  const parts: Shop["parts"] = {};
  for (const [pid, raw] of Object.entries(o.parts as Record<string, ShopPart>)) {
    const price = Number(raw?.price);
    if (!/^[a-z0-9-]+$/.test(pid) || !Number.isFinite(price) || price <= 0) continue;
    parts[pid] = { price, ...(raw.stock === false ? { stock: false } : {}), ...(web(raw.url) ? { url: web(raw.url) } : {}) };
  }
  if (!Object.keys(parts).length) return null;
  const extras = (Array.isArray(o.extras) ? (o.extras as Partial<Extra>[]) : []).flatMap((e) => {
    const n = text(e?.name, 80), price = Number(e?.price);
    return n && Number.isFinite(price) && price > 0 ? [{ name: n, price }] : [];
  }).slice(0, MAX_EXTRAS);
  const phone = text(o.whatsapp, 30)?.replace(/[\s+()-]/g, ""), mail = text(o.email, 100), sheet = text(o.sheet, 300);
  return {
    id, name, updated, parts, ...(extras.length ? { extras } : {}), currency: o.currency as ShopCurrency,
    whatsapp: phone && /^[1-9]\d{7,14}$/.test(phone) ? phone : undefined,
    email: mail && /^[^\s@?&"'<>]+@[^\s@?&"'<>]+\.[a-z]{2,}$/i.test(mail) ? mail : undefined,
    home: web(o.home), price_note: text(o.price_note, 80), demo: o.demo === true, lang: o.lang === "sq" ? "sq" : undefined,
    sheet: sheet && SHEET_URL.test(sheet) ? sheet : undefined, live: o.live === true || undefined,
  };
}

/** The shop's catalog: our specs, the shop's prices. Parts the shop doesn't list aren't there at all. */
export function shopParts(all: Part[], shop: Shop): Part[] {
  return all.flatMap((p) => {
    const s = shop.parts[p.id];
    if (!s) return [];
    return [{ ...p, price_usd: s.price, price_checked: shop.updated, price_source: shop.name, price_url: s.url ?? null, price_read_on: null, price_note: null, in_stock: s.stock !== false, discontinued: false, discontinued_reason: null }];
  });
}

/** A demo opened from a link (src/logic/shop-link.ts) lives in its tab only, so it never replaces your own list. */
const fromLink = (): string | null => { try { return sessionStorage.getItem(TRY_KEY); } catch { return null; } };

let current: Shop | null | undefined;
/** On a shop page at all, even if its data couldn't be read. */
export const onShopPage = (): boolean => typeof document !== "undefined" && !!document.getElementById?.("shop-data");
/** The shop this page belongs to; null on the normal site (and in Node). */
export function currentShop(): Shop | null {
  if (current !== undefined) return current;
  current = null;
  if (!onShopPage()) return current;
  try {
    const v = JSON.parse(document.getElementById("shop-data")!.textContent || "null");
    current = parseShop(v?.try ? JSON.parse(fromLink() || localStorage.getItem(TRY_KEY) || "null") : v);
  } catch { /* broken data: null */ }
  return current;
}
/** For tests. */
export function setShop(s: Shop | null): void { current = s; }
export const currency = (): ShopCurrency => currentShop()?.currency ?? "USD";
export const moneyScale = (): number => SCALE[currency()];

export interface OrderLine { label: string; name: string; qty: number; price: string }
/** The message a customer sends to the shop. */
export function orderText(shop: Shop, lines: OrderLine[], total: string, link: string, problems: string[] = []): string {
  if (shop.lang === "sq") return [
    `Përshëndetje ${shop.name}, dua këtë PC:`, "",
    ...lines.map((l) => `- ${l.label}: ${l.name}${l.qty > 1 ? ` x${l.qty}` : ""} (${l.price})`), "",
    `Totali: ${total}`,
    ...(problems.length ? ["", "Ndërtuesi paralajmëroi për:", ...problems.map((p) => `- ${p}`)] : []),
    ...(link ? ["", `Shihe në 3D: ${link}`] : []),
  ].join("\n");
  return [
    `Hi ${shop.name}, I'd like this PC:`, "",
    ...lines.map((l) => `- ${l.label}: ${l.name}${l.qty > 1 ? ` x${l.qty}` : ""} (${l.price})`), "",
    `Total: ${total}`,
    ...(problems.length ? ["", "The builder warned about:", ...problems.map((p) => `- ${p}`)] : []),
    ...(link ? ["", `See it in 3D: ${link}`] : []),
  ].join("\n");
}
export const whatsappUrl = (shop: Shop, msg: string) => (shop.whatsapp ? `https://wa.me/${shop.whatsapp}?text=${encodeURIComponent(msg)}` : null);
export const mailUrl = (shop: Shop, msg: string) => (shop.email ? `mailto:${shop.email}?subject=${encodeURIComponent("PC build request")}&body=${encodeURIComponent(msg)}` : null);
