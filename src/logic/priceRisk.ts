/**
 * A price that may not be there when you go to buy: the shop didn't show whether the part is in stock, and every other
 * part of the same kind costs far more. That is how a maker's own card at list price looks (an RTX 5070 at $550 while
 * the next one is $900), and how a leftover price looks (a 245KF at half the price of the 245K).
 * "Build for me" never lets a total rest on such a price. It shows it as a tip, with the price of plan B.
 */
import type { Catalog } from "./catalog";
import { buyable, priceToday, shownPrice } from "./prices";
import { currentShop } from "./shop";
import type { Part } from "./types";

/** The next one has to cost this much more, as a share and in dollars, before we warn. Below that, plan B hardly matters. */
export const RISK_RATIO = 1.25, RISK_GAP = 60;

export interface PriceRisk { nextPrice: number; nextId: string }

/** "GeForce RTX 5060 Ti 16GB" and "GeForce RTX 5060 Ti" are one chip; the memory size is compared on its own. */
export const chipKey = (p: Part<"gpu">): string => `${p.specs.chip.replace(/ \d+ ?GB$/, "")}|${p.specs.vram_gb}`;
/** Intel's F chips are the same chip without graphics: 245KF and 245K, 14700F and 14700. */
const cpuKey = (p: Part): string | null => (p.brand === "Intel" ? p.model.replace(/(\d{3,5}K?)F(?= |$)/, "$1") : null);
const kind = (p: Part): string | null => (p.category === "gpu" ? chipKey(p as Part<"gpu">) : p.category === "cpu" ? cpuKey(p) : null);

/** Null when the price is fine to rely on, or when there is nothing to compare it with. */
export function riskyPrice(part: Part | null | undefined, cat: Catalog, today = priceToday()): PriceRisk | null {
  if (!part || part.in_stock !== null || currentShop()) return null; // a shop knows its own stock
  const key = kind(part), own = key && shownPrice(part, today);
  if (!key || !own) return null;
  let next: Part | null = null;
  for (const p of cat.list(part.category)) {
    if (p.id === part.id || kind(p) !== key || !buyable(p, today)) continue;
    if (!next || shownPrice(p, today)! < shownPrice(next, today)!) next = p;
  }
  const nextPrice = next && shownPrice(next, today);
  return next && nextPrice! >= own * RISK_RATIO && nextPrice! >= own + RISK_GAP ? { nextPrice: nextPrice!, nextId: next.id } : null;
}
