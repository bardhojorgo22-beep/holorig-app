/** Addresses, names and dated prices that the part, list, chip and tool pages share. */
import { partName } from "../../src/logic/catalog";
import { chipName } from "../../src/logic/founders";
import { unconfirmedOn } from "../../src/logic/price-note";
import { buyable, formatDate, formatMoney, inStock, shownPrice, storeName } from "../../src/logic/prices";
import type { Category, Part } from "../../src/logic/types";
import { cat, esc, whileFresh } from "./kit";

/** Parts someone still sells. The others keep their page for old links (noindex), so nothing links there. */
export const SOLD = <C extends Category>(c: C): Part<C>[] => cat.list(c).filter((p) => !p.discontinued);

/** The nine list pages: address, heading, and the words for one and many. */
export const LISTS: Record<Category, { slug: string; title: string; one: string; many: string }> = {
  cpu: { slug: "cpus", title: "CPUs (processors)", one: "CPU", many: "CPUs" },
  cooler: { slug: "cpu-coolers", title: "CPU coolers", one: "CPU cooler", many: "CPU coolers" },
  motherboard: { slug: "motherboards", title: "Motherboards", one: "motherboard", many: "motherboards" },
  ram: { slug: "memory", title: "Memory (RAM)", one: "memory kit", many: "memory kits" },
  gpu: { slug: "graphics-cards", title: "Graphics cards", one: "graphics card", many: "graphics cards" },
  storage: { slug: "storage", title: "SSDs and hard drives", one: "drive", many: "drives" },
  psu: { slug: "power-supplies", title: "Power supplies", one: "power supply", many: "power supplies" },
  case: { slug: "cases", title: "PC cases", one: "case", many: "cases" },
  fan: { slug: "case-fans", title: "Case fans", one: "case fan", many: "case fans" },
};
export const listPath = (c: Category): string => `/parts/${LISTS[c].slug}/`;
/** The picture shown when a page about this kind of part is shared: one of each kind from our 3D view, not the product. */
export const shareArt = (c: Category): { image: string; imageAlt: string } => ({ image: `/og/${LISTS[c].slug}.jpg`, imageAlt: `${LISTS[c].one[0].toUpperCase()}${LISTS[c].one.slice(1)}, drawn in 3D by HoloRig` });
export const partPath = (p: Part): string => `/parts/${p.id}/`;

/** "3 boards", "1 board". */
export const count = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;
export const or = (l: string[], word = "or"): string => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} ${word} ${l.at(-1)}`);
/** 2.5 slots, 3.125 slots, 2 slots. */
export const num = (n: number): string => String(+n.toFixed(2));

/** The name without what the reader already knows from the page: "MSI RTX 5070 Ti 16G Gaming Trio OC". */
export const shortName = (p: Part): string => {
  let n = partName(p).replace(/ \((rev\.|now |single|3-pack)[^)]*\)/g, "").replace(/\b(GeForce|Radeon) (?=(RTX|RX))/, "").replace(/ Mid-Tower, (Black|White)$/, "").replace(/ Case$/, "");
  if (p.category === "gpu") n = n.replace(/ \d+GB GDDR\d\w?/i, "").replace(/(?<!Founders)( Gaming)? Edition$/, "");
  if (p.category === "ram") n = n.replace(/ (AMD EXPO|Intel XMP|EXPO)( & (AMD EXPO|Intel XMP))? ?\w*$/, "").replace(/ DDR\d(?= .* DDR\d-)/, "").replace(/\((\d)x(\d+)GB\)/, "(2×$2 GB)").replace(/ (Black|White|Grey|Silver\/Black)$/, "");
  return n.trim();
};
/** A chip's own name and memory: "RTX 5060 Ti 16 GB" only where the same chip is sold with two sizes. */
export const chipOf = (p: Part<"gpu">): string => {
  const name = chipName(p.specs.chip);
  return TWO_SIZES.has(name) ? `${name} ${p.specs.vram_gb} GB` : name;
};
const TWO_SIZES = new Set((() => {
  const m = new Map<string, Set<number>>();
  for (const g of cat.list("gpu")) { const n = chipName(g.specs.chip); (m.get(n) ?? m.set(n, new Set()).get(n)!).add(g.specs.vram_gb); }
  return [...m].filter(([, s]) => s.size > 1).map(([n]) => n);
})());

export const partLink = (p: Part, text = partName(p)): string => `<a href="${partPath(p)}">${esc(text)}</a>`;

/** "$89.99, Newegg, Dec 28", gone once the price is too old. Nothing without a price. */
export function priceTag(p: Part): string {
  const v = shownPrice(p);
  if (v === null) return "";
  const day = formatDate(p.price_checked!).replace(/, \d{4}$/, "").replace(" ", "&nbsp;");
  return `<span class="p-tag" data-checked="${p.price_checked}" data-stale=""><b>${formatMoney(v)}</b> <small>${esc(storeName(p))}, ${day}${inStock(p) ? "" : "<br>out of stock"}${unconfirmedOn(p) ? "<br>not confirmed" : ""}</small></span>`;
}
/** Words about the price order of a list ("cheapest first"). They go when the last price in it does. */
export function whilePriced(l: Part[], yes: string, no = ""): string {
  const last = l.filter((p) => shownPrice(p) !== null).map((p) => p.price_checked!).sort().at(-1);
  return last ? whileFresh([last], yes, no) : no;
}
/** Buy-now order: in stock and cheapest first, then a price we couldn't confirm, then out of stock, then no price. */
export const byPrice = (a: Part, b: Part): number => {
  const rank = (p: Part) => (buyable(p) ? (unconfirmedOn(p) ? 1 : 0) : shownPrice(p) !== null ? 2 : 3);
  return rank(a) - rank(b) || (shownPrice(a) ?? 0) - (shownPrice(b) ?? 0) || partName(a).localeCompare(partName(b));
};
/** Under a list with priceTag prices. It goes when the newest price anywhere is too old, because then there are none left. */
export const PRICE_NOTE = (() => {
  const d = cat.all().map((p) => p.price_checked ?? "").sort().at(-1);
  return d ? `<p class="note" data-checked="${d}" data-stale="">Under each price: the shop, and the day we read it there. Not live prices.</p>` : "";
})();
