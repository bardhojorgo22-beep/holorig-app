/** The parts of the guides that come from our own list: counted, priced and dated when the page is made. */
import type { Category, Part } from "../../src/logic/types";
import { unconfirmedOn } from "../../src/logic/price-note";
import { buyable, formatDateRange, formatMoney, shownPrice } from "../../src/logic/prices";
import { memoryPair } from "./budget-pages";
import { chipFacts, PSU_PATH, sumOf } from "./card-pages";
import { byPrice, chipOf, count, num, partLink, PRICE_NOTE, priceTag, shortName, SOLD, whilePriced } from "./common";
import { esc, whileFresh } from "./kit";

/** Why a part is in the list: always true, and what is only true while its price is ("the cheapest in stock"). */
type Why = string | [always: string, priced: string];
/** Real parts with a reason and a dated price. Without a current price the parts stay and the price goes. */
export function partsList(l: [Part | undefined, Why][]): string {
  const rows = l.filter((x): x is [Part, Why] => !!x[0]);
  return rows.length ? `<ul class="ww">${rows.map(([p, why]) => `<li><span class="ww-n">${partLink(p, shortName(p))}<small>${typeof why === "string" ? esc(why) : esc(why[0]) + whilePriced([p], esc(why[1]))}</small></span>${priceTag(p)}</li>`).join("")}</ul>${rows.some(([p]) => shownPrice(p) !== null) ? PRICE_NOTE : ""}` : "";
}
/** The cheapest one we could confirm; without prices, the first in the list. */
const cheapest = <C extends Category>(c: C, ok: (p: Part<C>) => boolean): Part<C> | undefined => {
  const l = SOLD(c).filter(ok).sort(byPrice);
  return l.find((p) => buyable(p) && !unconfirmedOn(p)) ?? l[0];
};
const span = (l: (number | null)[], unit: string) => { const v = l.filter((n): n is number => n !== null), a = Math.min(...v), b = Math.max(...v); return a === b ? `${num(a)} ${unit}` : `${num(a)} to ${num(b)} ${unit}`; };
const day = (l: Part[]) => l.map((p) => p.price_checked ?? "2000-01-01");

const readOn = (l: Part[]) => { const d = day(l).sort(); return formatDateRange(d[0], d.at(-1)!); };

const SOCKETS: [string, string][] = [["AM5", "AMD Ryzen 7000, 8000G and 9000"], ["AM4", "AMD Ryzen 1000 to 5000"], ["LGA1851", "Intel Core Ultra 200S and 200S Plus"], ["LGA1700", "Intel Core, 12th to 14th generation"]];
export function socketTable(): string {
  return `<table class="mini wide"><thead><tr><th>Socket</th><th>Processors</th><th>Memory</th><th>In our list</th></tr></thead><tbody>${SOCKETS.map(([s, what]) => {
    const cpus = SOLD("cpu").filter((p) => p.specs.socket === s), boards = SOLD("motherboard").filter((p) => p.specs.socket === s), types = [...new Set(boards.map((b) => b.specs.memory_type))].sort();
    return `<tr><th>${s}</th><td>${what}</td><td>${types.length > 1 ? "DDR4 or DDR5, depending on the board" : types[0]}</td><td><a href="/parts/cpus/?socket=${s}">${count(cpus.length, "processor")}</a>, <a href="/parts/motherboards/?socket=${s}">${count(boards.length, "board")}</a></td></tr>`;
  }).join("")}</tbody></table>`;
}

/** The PSU guide's example, from the same sum as the builder's. */
export const psuExample = () => sumOf("RTX 5070", "amd-ryzen-7-9700x");
export function psuExampleText(): string {
  const { est: e } = psuExample(), f = chipFacts("RTX 5070");
  return `<p>In the drawing: an RTX 5070 can draw ${e.gpuW} W, a Ryzen 7 9700X ${e.cpuW} W and the rest about ${e.restW} W. That's <strong>${e.loadW} W</strong> together, or ${Math.ceil(e.loadW * e.factor)} W with a quarter on top. NVIDIA asks for ${f.rec} W with this card, which is more, so <strong>${e.recommendedW} W</strong> is the answer.</p>`;
}
export const psuParts = () => partsList([650, 750, 850].map((w) => [cheapest("psu", (p) => p.specs.wattage_w === w && p.specs.form_factor === "ATX"), [`${w} W`, ", the cheapest of that size in stock"]]));

export function memoryGap(): string {
  const l = [16, 32].map((gb) => ({ gb, p: memoryPair(gb) })).filter((x): x is { gb: number; p: NonNullable<ReturnType<typeof memoryPair>> } => !!x.p);
  return l.length ? whileFresh(l.flatMap((x) => day(x.p)), `<h2>What they cost</h2><table class="mini"><thead><tr><th>Two sticks, together</th><th>Cheapest DDR4</th><th>Cheapest DDR5</th></tr></thead><tbody>${l.map(({ gb, p: [a, b] }) => `<tr><th>${gb} GB</th><td>${partLink(a, formatMoney(shownPrice(a)!))}</td><td>${partLink(b, formatMoney(shownPrice(b)!))}</td></tr>`).join("")}</tbody></table>
    <p class="note">Prices read on ${readOn(l.flatMap((x) => x.p))}. Each one opens the kit and its shop. Not live prices.</p>`, "", "div") : "";
}
/** "In our list 32 GB of DDR5 costs $330 more than DDR4", or a sentence without numbers. */
export function gapSentence(): string {
  const m = memoryPair(32);
  return m && shownPrice(m[1])! > shownPrice(m[0])! ? whileFresh(day(m), `In our list, 32 GB of DDR5 costs at least ${formatMoney(Math.round(shownPrice(m[1])! - shownPrice(m[0])!))} more than 32 GB of DDR4. That can pay for a better graphics card, which does more for games.`, "DDR5 has been the dearer one lately, so look at both prices before you choose.") : "Look at both prices before you choose.";
}

const height = (p: Part<"cooler">) => p.specs.height_mm;
export function coolerParts(): string {
  const tower = cheapest("cooler", (p) => p.specs.type === "air" && (height(p) ?? 0) > 140), quiet = cheapest("cooler", (p) => p.specs.type === "air" && (height(p) ?? 0) > 140 && (p.specs.tdp_rating_w ?? 0) >= 220), aio = cheapest("cooler", (p) => p.specs.type === "aio" && (p.specs.radiator_mm ?? 0) >= 240);
  return partsList([[tower, [`Air, ${num(tower!.specs.height_mm!)} mm tall`, ". The cheapest tower in stock"]], [quiet && quiet.id !== tower?.id ? quiet : undefined, quiet ? `Air, ${num(quiet.specs.height_mm!)} mm tall, rated for ${quiet.specs.tdp_rating_w} W` : ""], [aio, [`Liquid, ${aio?.specs.radiator_mm} mm radiator`, ". The cheapest in stock from 240 mm up"]]]);
}
export function radiatorSpots(): string {
  const cases = SOLD("case"), at = (mm: number, w: "top" | "front") => cases.filter((c) => (c.specs.radiator_support[w] ?? []).includes(mm)).length;
  return `Of the ${cases.length} cases in our list, ${at(360, "top")} take a 360 mm radiator at the top and ${at(240, "top")} a 240 mm one.`;
}

const CLASSES: [string, string[], string][] = [["Tiny (Mini-ITX)", ["SFF", "Mini-ITX"], "Mini-ITX only"], ["Micro-ATX", ["Micro-ATX"], "Micro-ATX and Mini-ITX"], ["Mid tower", ["Mid Tower"], "ATX and smaller"], ["Full tower", ["Full Tower"], "ATX and smaller, most also E-ATX"]];
export function caseTable(): string {
  return `<table class="mini wide"><thead><tr><th>Kind of case</th><th>Boards</th><th>Takes graphics cards up to</th><th>Takes air coolers up to</th><th>In our list</th></tr></thead><tbody>${CLASSES.map(([n, types, boards]) => {
    const l = SOLD("case").filter((c) => types.includes(c.specs.type));
    return `<tr><th>${n}</th><td>${boards}</td><td>${span(l.map((c) => c.specs.max_gpu_length_mm), "mm")}</td><td>${span(l.map((c) => c.specs.max_cooler_height_mm), "mm")}</td><td>${l.length}</td></tr>`;
  }).join("")}</tbody></table><p class="note">The smallest and the biggest number in each group, from the case makers' pages.</p>`;
}
export const caseParts = () => partsList([
  [cheapest("case", (c) => ["SFF", "Mini-ITX"].includes(c.specs.type)), ["For Mini-ITX boards", ", the cheapest in stock"]],
  [cheapest("case", (c) => c.specs.type === "Micro-ATX"), ["For Micro-ATX boards", ", the cheapest in stock"]],
  [cheapest("case", (c) => c.specs.type === "Mid Tower"), ["A mid tower, for any normal board", ". The cheapest in stock"]],
]);
export const driveParts = () => partsList([
  [cheapest("storage", (d) => d.specs.type === "NVMe SSD" && d.specs.capacity_gb === 1000), ["1 TB NVMe", ", the cheapest in stock"]],
  [cheapest("storage", (d) => d.specs.type === "NVMe SSD" && d.specs.capacity_gb === 2000), ["2 TB NVMe", ", the cheapest in stock"]],
  [cheapest("storage", (d) => d.specs.type === "SATA SSD"), "SATA, for a PC without a free M.2 slot"],
]);
export const kitParts = () => partsList((["DDR4", "DDR5"] as const).map((t) => [cheapest("ram", (r) => r.specs.type === t && r.specs.capacity_gb === 32 && r.specs.sticks === 2), `${t}, two sticks of 16 GB`]));
export const fanParts = () => partsList([
  [cheapest("fan", (f) => f.specs.size_mm === 120), "120 mm, the size most cases take"],
  [cheapest("fan", (f) => f.specs.size_mm === 140), "140 mm: moves the same air more slowly, if your case has room"],
]);
/** Which chips use which plug, from the cards' own pages. */
export function plugTable(): string {
  const by = (need16: boolean) => [...new Set(SOLD("gpu").filter((g) => !!g.specs.connector_16pin_needed === need16).map(chipOf))].sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  const a = by(false), b = by(true);
  return `<table class="specs"><tbody>
<tr><th>8-pin PCIe (6+2)</th><td>Two rows of four pins. The two pieces, 6 and 2, slide together to make eight. Chips in our list with cards that use it: ${esc(a.join(", "))}.</td></tr>
<tr><th>16-pin (12V-2x6 or 12VHPWR)</th><td>One small wide plug with four tiny extra pins. 12V-2x6 is the newer version of 12VHPWR. Chips in our list with cards that use it: ${esc(b.join(", "))}.</td></tr>
</tbody></table><p><a href="${PSU_PATH}">Which power supply for which card</a> has the plug and the watts for every chip.</p>`;
}
