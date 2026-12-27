/** Fresh prices from the shop's own sheet (functions/api/shop-prices.js), put over the ones saved in the page. */
import type { Catalog } from "./catalog";
import { readPriceList, readRows } from "./pricelist";
import type { Shop } from "./shop";

/** A list this much shorter than the saved one is more likely half-edited or broken than a real clear-out. */
const MIN_SHARE = 0.6;

/** Puts the sheet's prices into `shop`. False, and nothing changed, when the list doesn't look right. `all`: every part we know. */
export function applySheet(shop: Shop, csv: string, all: Catalog, today: string): boolean {
  const { parts } = readPriceList(csv, all), n = Object.keys(parts).length;
  if (!n || n < Object.keys(shop.parts).length * MIN_SHARE) return false;
  for (const [id, p] of Object.entries(parts)) if (!p.url && shop.parts[id]?.url) p.url = shop.parts[id].url;
  shop.parts = parts;
  // extras keep their place; the sheet can change their price
  const rows = shop.extras ? new Map(readRows(csv).map((r) => [r.name.trim().toLowerCase(), r.price])) : null;
  shop.extras = shop.extras?.map((e) => ({ ...e, price: rows!.get(e.name.toLowerCase()) || e.price }));
  shop.updated = today;
  return true;
}

/** Asks for the sheet and applies it. Never throws, never waits more than a few seconds. */
export async function refreshShop(shop: Shop, all: () => Catalog, today: string): Promise<boolean> {
  try {
    const r = await fetch(`/api/shop-prices?shop=${encodeURIComponent(shop.id)}`, { signal: AbortSignal.timeout(3000) });
    return r.ok && applySheet(shop, await r.text(), all(), today);
  } catch { return false; }
}
