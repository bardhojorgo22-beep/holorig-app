/**
 * What a buyer should know about a price, in plain words. The data's price_note is a working note (how and where the
 * price was read, sometimes by whom), so it is never shown: only these facts are taken out of it. Pure.
 */
import { formatDate, storeName } from "./prices";
import type { Part } from "./types";

/** The day somebody tried to confirm this price again and couldn't (YYYY-MM-DD), or null. */
export const unconfirmedOn = (p: Part): string | null => /NOT confirmed on (\d{4}-\d{2}-\d{2})/.exec(p.price_note ?? "")?.[1] ?? (/so the price and stock are NOT confirmed/.test(p.price_note ?? "") ? /again on (\d{4}-\d{2}-\d{2})/.exec(p.price_note!)?.[1] ?? p.price_checked : null);

/** Short sentences for next to the price, the most important first. Empty when there's nothing special. */
export function buyerNotes(p: Part): string[] {
  const n = p.price_note ?? "", shop = storeName(p), out: string[] = [];
  if (p.price_usd === null) return out;
  const day = unconfirmedOn(p);
  if (day) out.push(`We tried to check this price again on ${formatDate(day)} and couldn't, so look at the shop before you count on it.`);
  else if (p.in_stock === null) out.push("We couldn't see whether it was in stock.");
  if (/can't be cancelled or returned/.test(n)) out.push(`${shop} says it can't be cancelled or returned.`);
  if (/pickup only|shipping not available|no shipping/i.test(n)) out.push(`Pickup in the store only: ${shop} doesn't ship it.`);
  const ship = /(\$\d+(?:\.\d\d)?) shipping/.exec(n);
  if (ship) out.push(`Shipping was ${ship[1]} extra.`);
  const was = /sale(?: price)? \(was (\$[\d,]+(?:\.\d\d)?)\)/i.exec(n);
  if (was && p.in_stock !== false) out.push(`On sale when we looked (it was ${was[1]}).`);
  return out;
}
