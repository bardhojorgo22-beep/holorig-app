/**
 * What a build's total rests on when its graphics card is a Founders Edition: NVIDIA sells those itself at list price,
 * often far below every other card with the same chip, and we usually can't see whether one is in stock. A total that
 * depends on such a card has to say so. Pure; null when there's nothing to say (another card, no current price, or the
 * next card costs about the same). Used by the build pages; home and /builds/ can use `short`.
 */
import type { Catalog } from "./catalog";
import { resolve } from "./catalog";
import { evaluate, withPart } from "./compat";
import { unconfirmedOn } from "./price-note";
import { buyable, formatDate, formatMoney, inStock, priceToday, shownPrice } from "./prices";
import type { Build, Part } from "./types";

/** "GeForce RTX 5060 Ti 16GB" -> "RTX 5060 Ti". */
export const chipName = (chip: string): string => chip.replace(/^(GeForce|Radeon) /, "").replace(/ \d+ ?GB$/, "");

export interface FoundersNote {
  gpu: Part<"gpu">;
  /** The cheapest other card with the same chip and memory that fits this build and isn't out of stock. */
  next: Part<"gpu"> | null;
  /** The older of the two price dates: the note is out of date when this price is. */
  checked: string;
  /** For a card or a small panel. */
  short: string;
  /** For the build's own page, right under the total. */
  long: string;
}

/** Below this difference the two prices tell the same story. */
const WORTH_SAYING = 1.1;

export function foundersNote(build: Build, cat: Catalog, today = priceToday()): FoundersNote | null {
  const gpu = cat.get(build.gpu, "gpu");
  if (!gpu || !/Founders Edition/i.test(gpu.model)) return null;
  const own = shownPrice(gpu, today);
  if (own === null) return null;
  const errors = evaluate(build, cat).errorCount;
  const next = cat.list("gpu")
    .filter((g) => g.id !== gpu.id && !g.discontinued && buyable(g, today) && chipName(g.specs.chip) === chipName(gpu.specs.chip) && g.specs.vram_gb === gpu.specs.vram_gb)
    .sort((a, b) => shownPrice(a, today)! - shownPrice(b, today)!)
    .find((g) => evaluate(withPart(build, "gpu", g.id), cat).errorCount <= errors) ?? null;
  const other = next ? shownPrice(next, today)! : null;
  if (other !== null && other < own * WORTH_SAYING) return null;
  const chip = chipName(gpu.specs.chip), stock = !inStock(gpu) ? "out of stock when we checked" : gpu.in_stock ? null : "unknown";
  const rb = resolve(build, cat);
  const prices = [rb.cpu, rb.cooler, rb.motherboard, rb.gpu, rb.psu, rb.case, ...rb.storage].filter((p) => !!p).map((p) => shownPrice(p!, today));
  for (const x of [rb.ram, rb.fan]) if (x) prices.push(shownPrice(x.part, today) === null ? null : shownPrice(x.part, today)! * x.qty);
  const total = prices.every((v) => v !== null) ? prices.reduce<number>((a, b) => a + b!, 0) : null;
  const own$ = formatMoney(own), other$ = other === null ? null : formatMoney(other);
  const tried = unconfirmedOn(gpu);
  const long = `This total uses NVIDIA's own ${chip} at ${own$}${tried ? `. We tried to confirm that price on ${formatDate(tried)} and couldn't, and we don't know whether it's in stock` : stock === "unknown" ? ", and we couldn't see whether it was in stock" : stock ? `, which was ${stock}` : ""}. ` +
    (other$ ? `The next cheapest ${chip} in our list is ${other$}${total === null ? "." : `. With that one the parts come to ${formatMoney(Math.round((total - own + other!) * 100) / 100)}.`}` : `No other ${chip} in our list has a current price.`);
  const short = `With NVIDIA's own ${chip} at ${own$}, ${tried ? "which we couldn't confirm" : stock === "unknown" ? "stock unknown" : stock ?? "in stock when we checked"}. ${other$ ? `Next cheapest: ${other$}.` : ""}`.trim();
  return { gpu, next, checked: [gpu.price_checked!, next?.price_checked ?? gpu.price_checked!].sort()[0], short, long };
}
