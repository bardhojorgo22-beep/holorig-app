/**
 * The part of a price note that matters to somebody about to buy ("can't be returned", "in-store pickup only"). The
 * notes themselves are our own working notes: only these facts, which the shop states itself, are ever shown.
 */
import { shownPrice } from "./prices";
import type { Part } from "./types";

export function buyerNote(p: Part): string | null {
  const n = p.price_note;
  if (!n || shownPrice(p) === null) return null;
  const out: string[] = [], shop = p.price_source ?? "The shop";
  if (/can't be cancelled or returned/i.test(n)) out.push(`${shop} says this can't be cancelled or returned.`);
  if (/pick-?up only|shipping not available/i.test(n)) out.push("In-store pickup only: they don't ship it.");
  const ship = /\$(\d+(?:\.\d\d)?) shipping/.exec(n);
  if (ship) out.push(`Shipping was $${ship[1]} on top.`);
  return out.join(" ") || null;
}
