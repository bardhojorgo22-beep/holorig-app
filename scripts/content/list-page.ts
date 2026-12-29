/**
 * /parts/ and the nine list pages. Every list is a plain table that is complete and in a useful order without a script;
 * src/pages/parts-list.ts adds sorting and filtering from the data-* attributes on the rows.
 */
import { partName } from "../../src/logic/catalog";
import { shownPrice, NO_PRICE } from "../../src/logic/prices";
import { speedOf } from "../../src/logic/speed";
import { CATEGORIES, type Category, type Part } from "../../src/logic/types";
import { CATEGORY_INFO } from "../../src/ui/describe";
import { byPrice, chipOf, count, LISTS, listPath, or, partPath, PRICE_NOTE, priceTag, shortName, shareArt, SOLD, whilePriced } from "./common";
import { crumbs, esc, page, SITE } from "./kit";
import { CHIPS, chipPath } from "./part-page";
import { pic } from "./pictures";

/** One fact column: heading, what the cell says, and the number it sorts by (bigger first when `big`). */
interface Col { head: string; cell: (p: never) => string; n?: (p: never) => number; big?: boolean }
/** One filter: its key in the address (?socket=AM5), its label, and the value(s) a part has. */
interface Filter { key: string; label: string; of: (p: never) => string | string[]; order?: string[] }
interface ListText {
  /** The page's own title and h1. */
  h1: string; title: string; description: (n: number) => string;
  /** Two sentences: how to choose. */
  lead: string;
  more: string;
  links: [string, string][];
  cols: Col[];
  filters: Filter[];
}

const size = (gb: number) => (gb >= 960 ? `${+(gb / 1000).toFixed(gb === 960 ? 2 : 1)} TB` : `${gb} GB`);
const BOARDS = ["E-ATX", "ATX", "Micro-ATX", "Mini-ITX"];
type P<C extends Category> = Part<C>;

export const LIST_TEXT: Record<Category, ListText> = {
  cpu: {
    h1: "CPUs (processors)", title: "CPU list: sockets, cores and prices | HoloRig",
    description: (n) => `${n} processors side by side: socket, cores, how fast they are in games, and dated shop prices. Filter by socket or brand, then see which boards fit.`,
    lead: "For a gaming PC, six or eight cores are plenty: put the rest of the money into the graphics card. The socket decides which motherboards you can use, so pick the processor first.",
    more: "A processor without built-in graphics needs a graphics card, or the screen stays black.",
    links: [["What is a CPU socket?", "/guides/what-is-a-cpu-socket/"], ["Do I need a BIOS update?", "/guides/do-i-need-a-bios-update/"], ["Which CPUs come with a cooler?", "/guides/will-my-cpu-cooler-fit/#in-the-box"]],
    cols: [
      { head: "Socket", cell: (p: P<"cpu">) => p.specs.socket },
      { head: "Cores", cell: (p: P<"cpu">) => String(p.specs.cores), n: (p: P<"cpu">) => p.specs.cores, big: true },
      { head: "In games", cell: (p: P<"cpu">) => speedOf(p)?.short.replace(/ (in|for) games$/, "").replace("Good for everyday gaming", "Good for everyday") ?? "Not tested", n: (p: P<"cpu">) => ["Good for everyday gaming", "Fast in games", "Very fast in games", "Among the fastest for games"].indexOf(speedOf(p)?.short ?? "") + 1, big: true },
    ],
    filters: [
      { key: "socket", label: "Socket", of: (p: P<"cpu">) => p.specs.socket, order: ["AM5", "AM4", "LGA1851", "LGA1700"] },
      { key: "brand", label: "Brand", of: (p: Part) => p.brand },
      { key: "graphics", label: "Built-in graphics", of: (p: P<"cpu">) => (p.specs.integrated_graphics ? "Yes" : "No"), order: ["Yes", "No"] },
      { key: "cooler", label: "Cooler in the box", of: (p: P<"cpu">) => (p.specs.cooler_included ? "Yes" : "No"), order: ["Yes", "No"] },
    ],
  },
  gpu: {
    h1: "Graphics cards", title: "Graphics card list: length, memory, prices | HoloRig",
    description: (n) => `${n} graphics cards side by side: chip, video memory, length in mm and dated shop prices. Filter by chip, then see which cases and power supplies fit.`,
    lead: "Pick for your screen first: the list says at which resolution each chip runs new games smoothly. Cards with the same chip are almost equally fast, so the cheapest one that fits your case is usually the right one.",
    more: "The length matters in small cases, and big cards need a stronger power supply.",
    links: [["Will my graphics card fit?", "/guides/will-my-graphics-card-fit/"], ["Which power supply for which card?", "/guides/which-power-supply-for-my-graphics-card/"], ["Graphics card power cables", "/guides/graphics-card-power-cables/"]],
    cols: [
      { head: "Smooth at", cell: (p: P<"gpu">) => speedOf(p)?.short.replace("Smooth at ", "") ?? "Not tested", n: (p: P<"gpu">) => ["1080p", "1440p", "4K"].indexOf(speedOf(p)?.short.replace("Smooth at ", "") ?? "") + 1, big: true },
      { head: "Memory", cell: (p: P<"gpu">) => `${p.specs.vram_gb} GB`, n: (p: P<"gpu">) => p.specs.vram_gb, big: true },
      { head: "Length", cell: (p: P<"gpu">) => (p.specs.length_mm ? `${p.specs.length_mm} mm` : "Not stated"), n: (p: P<"gpu">) => p.specs.length_mm ?? 9999 },
    ],
    filters: [
      { key: "chip", label: "Chip", of: (p: P<"gpu">) => chipOf(p) },
      { key: "smooth", label: "Smooth at", of: (p: P<"gpu">) => speedOf(p)?.short.replace("Smooth at ", "") ?? "Not tested", order: ["1080p", "1440p", "4K", "Not tested"] },
      { key: "plug", label: "Power plug", of: (p: P<"gpu">) => ((p.specs.connector_16pin_needed ?? 0) > 0 ? "16-pin" : `${p.specs.pcie_8pin_needed}x 8-pin`) },
    ],
  },
  motherboard: {
    h1: "Motherboards", title: "Motherboard list: socket, size, Wi-Fi, prices | HoloRig",
    description: (n) => `${n} motherboards side by side: socket, size, memory type, Wi-Fi and dated shop prices. Filter by your processor's socket and see what fits.`,
    lead: "Match three things: the socket to your processor, the size to your case, and DDR4 or DDR5 to your memory. After that, pay for what you'll use (Wi-Fi, more SSD slots), because a dearer board doesn't make games faster.",
    more: "Check the Wi-Fi column if you can't run a network cable to the PC.",
    links: [["What is a CPU socket?", "/guides/what-is-a-cpu-socket/"], ["Boards for the Ryzen 7 9800X3D", "/guides/motherboard-for-ryzen-7-9800x3d/"], ["PC case and board sizes", "/guides/pc-case-sizes/"]],
    cols: [
      { head: "Socket", cell: (p: P<"motherboard">) => `${p.specs.socket}<small>${esc(p.specs.memory_type)}</small>` },
      { head: "Size", cell: (p: P<"motherboard">) => p.specs.form_factor, n: (p: P<"motherboard">) => BOARDS.indexOf(p.specs.form_factor) },
      { head: "Wi-Fi", cell: (p: P<"motherboard">) => p.specs.wifi ?? "No Wi-Fi", n: (p: P<"motherboard">) => +(p.specs.wifi?.replace(/\D/g, "") ?? 0) + (p.specs.wifi?.endsWith("E") ? 0.5 : 0), big: true },
    ],
    filters: [
      { key: "socket", label: "Socket", of: (p: P<"motherboard">) => p.specs.socket, order: ["AM5", "AM4", "LGA1851", "LGA1700"] },
      { key: "size", label: "Size", of: (p: P<"motherboard">) => p.specs.form_factor, order: BOARDS },
      { key: "memory", label: "Memory", of: (p: P<"motherboard">) => p.specs.memory_type, order: ["DDR5", "DDR4"] },
      { key: "wifi", label: "Wi-Fi", of: (p: P<"motherboard">) => (p.specs.wifi ? "Yes" : "No"), order: ["Yes", "No"] },
    ],
  },
  ram: {
    h1: "Memory (RAM)", title: "RAM list: DDR4 and DDR5 kits and prices | HoloRig",
    description: (n) => `${n} memory kits side by side: DDR4 or DDR5, size, speed and dated shop prices. Your motherboard decides the type; the list shows what fits it.`,
    lead: "Your motherboard takes either DDR4 or DDR5, never both, so check that first. Then buy one kit of two sticks: 32 GB is comfortable for games, 16 GB still works when money is tight.",
    more: "The speed on the box only counts once you switch on XMP or EXPO in the BIOS.",
    links: [["DDR4 or DDR5?", "/guides/ddr4-vs-ddr5/"], ["Which slots do the sticks go in?", "/guides/which-ram-slots/"], ["Turn on XMP or EXPO", "/guides/turn-on-xmp-or-expo/"]],
    cols: [
      { head: "Type", cell: (p: P<"ram">) => p.specs.type },
      { head: "Size", cell: (p: P<"ram">) => `${p.specs.capacity_gb} GB<small>${p.specs.sticks} × ${p.specs.capacity_per_stick_gb}</small>`, n: (p: P<"ram">) => p.specs.capacity_gb, big: true },
      { head: "Speed", cell: (p: P<"ram">) => `${p.specs.speed_mts}<small>${p.specs.cas_latency ? `CL${p.specs.cas_latency}` : ""}</small>`, n: (p: P<"ram">) => p.specs.speed_mts, big: true },
    ],
    filters: [
      { key: "type", label: "Type", of: (p: P<"ram">) => p.specs.type, order: ["DDR5", "DDR4"] },
      { key: "size", label: "Size", of: (p: P<"ram">) => `${p.specs.capacity_gb} GB`, order: ["16 GB", "32 GB", "64 GB", "96 GB"] },
      { key: "low", label: "Low (up to 35 mm)", of: (p: P<"ram">) => (p.specs.height_mm && p.specs.height_mm <= 35 ? "Yes" : "No"), order: ["Yes", "No"] },
    ],
  },
  storage: {
    h1: "SSDs and hard drives", title: "SSD and hard drive list with prices | HoloRig",
    description: (n) => `${n} drives side by side: NVMe SSD, SATA SSD or hard drive, size, speed and dated shop prices, plus which motherboard slots they need.`,
    lead: "Get an NVMe SSD for Windows and your games: it's a small stick that screws straight onto the board, without cables. 1 TB holds Windows and a handful of big games; a hard drive is only for files you rarely open.",
    more: "A Gen5 drive also works in a Gen4 slot, only slower. In games the difference is hard to notice.",
    links: [["NVMe or SATA SSD?", "/guides/nvme-vs-sata-ssd/"]],
    cols: [
      { head: "Type", cell: (p: P<"storage">) => `${p.specs.type}${p.specs.pcie_gen ? `<small>Gen${p.specs.pcie_gen}</small>` : ""}` },
      { head: "Size", cell: (p: P<"storage">) => size(p.specs.capacity_gb), n: (p: P<"storage">) => p.specs.capacity_gb, big: true },
      { head: "Reads up to", cell: (p: P<"storage">) => (p.specs.read_mbps ? `${p.specs.read_mbps.toLocaleString("en-US")} MB/s` : "Not stated"), n: (p: P<"storage">) => p.specs.read_mbps ?? 0, big: true },
    ],
    filters: [
      { key: "type", label: "Type", of: (p: P<"storage">) => p.specs.type, order: ["NVMe SSD", "SATA SSD", "HDD"] },
      { key: "size", label: "Size", of: (p: P<"storage">) => size(p.specs.capacity_gb === 960 ? 1000 : p.specs.capacity_gb), order: ["500 GB", "1 TB", "2 TB", "4 TB"] },
    ],
  },
  psu: {
    h1: "Power supplies", title: "Power supply list: watts, plugs, prices | HoloRig",
    description: (n) => `${n} power supplies side by side: watts, size, graphics card plugs and dated shop prices. See which one your graphics card needs before you buy.`,
    lead: "Your graphics card decides how many watts you need: makers ask for 550 W with an RTX 5060 and 850 W with an RTX 5080. Buy a known model with a long warranty and the right plugs, because this is the part that protects all the others.",
    more: "SFX is the small size for tiny cases. Never mix cables from two power supplies.",
    links: [["How much power do I need?", "/guides/how-much-psu-do-i-need/"], ["Which power supply for which card?", "/guides/which-power-supply-for-my-graphics-card/"]],
    cols: [
      { head: "Watts", cell: (p: P<"psu">) => `${p.specs.wattage_w} W`, n: (p: P<"psu">) => p.specs.wattage_w, big: true },
      { head: "Size", cell: (p: P<"psu">) => p.specs.form_factor ?? "Not stated" },
      { head: "Card plugs", cell: (p: P<"psu">) => [p.specs.connector_12v2x6_count ? `${p.specs.connector_12v2x6_count > 1 ? `${p.specs.connector_12v2x6_count}× ` : ""}16-pin` : "", p.specs.pcie_8pin_count ? `${p.specs.pcie_8pin_count}× 8-pin` : ""].filter(Boolean).join("<br>") || "Not stated" },
    ],
    filters: [
      { key: "watts", label: "Watts", of: (p: P<"psu">) => `${p.specs.wattage_w} W`, order: ["650 W", "750 W", "850 W", "1000 W", "1200 W"] },
      { key: "size", label: "Size", of: (p: P<"psu">) => p.specs.form_factor ?? "Not stated", order: ["ATX", "SFX", "SFX-L"] },
      { key: "plug", label: "16-pin plug", of: (p: P<"psu">) => ((p.specs.connector_12v2x6_count ?? 0) > 0 ? "Yes" : "No"), order: ["Yes", "No"] },
    ],
  },
  case: {
    h1: "PC cases", title: "PC case list: what fits inside, and prices | HoloRig",
    description: (n) => `${n} PC cases side by side: biggest motherboard, longest graphics card, tallest CPU cooler and dated shop prices. See what fits before you buy.`,
    lead: "Check three numbers against your parts: the biggest board, the longest graphics card and the tallest cooler the case takes. A normal mid tower is the easiest first case, because there's room for your hands.",
    more: "A mesh front and included fans matter more for temperatures than the price does.",
    links: [["Case sizes explained", "/guides/pc-case-sizes/"], ["Will my graphics card fit?", "/guides/will-my-graphics-card-fit/"], ["Will my CPU cooler fit?", "/guides/will-my-cpu-cooler-fit/"], ["Where do the fans go?", "/guides/pc-case-fan-setup/"]],
    cols: [
      { head: "Biggest board", cell: (p: P<"case">) => BOARDS.find((b) => p.specs.motherboard_support.includes(b)) ?? "Not stated", n: (p: P<"case">) => BOARDS.findIndex((b) => p.specs.motherboard_support.includes(b)) },
      { head: "Longest card", cell: (p: P<"case">) => (p.specs.max_gpu_length_mm ? `${p.specs.max_gpu_length_mm} mm` : "Not stated"), n: (p: P<"case">) => p.specs.max_gpu_length_mm ?? 0, big: true },
      { head: "Tallest cooler", cell: (p: P<"case">) => (p.specs.max_cooler_height_mm ? `${p.specs.max_cooler_height_mm} mm` : "Not stated"), n: (p: P<"case">) => p.specs.max_cooler_height_mm ?? 0, big: true },
    ],
    filters: [
      { key: "board", label: "Takes a board of size", of: (p: P<"case">) => p.specs.motherboard_support.filter((b) => BOARDS.includes(b)), order: BOARDS },
      { key: "type", label: "Case size", of: (p: P<"case">) => (["Mini-ITX", "SFF"].includes(p.specs.type) ? "Small" : p.specs.type), order: ["Full Tower", "Mid Tower", "Micro-ATX", "Small"] },
    ],
  },
  cooler: {
    h1: "CPU coolers", title: "CPU cooler list: height, type and prices | HoloRig",
    description: (n) => `${n} CPU coolers side by side: air tower or liquid, height in mm, fans and dated shop prices. Check the height against your case before you buy.`,
    lead: "An air tower is quiet, cheap and enough for almost every gaming PC; check that its height fits your case. Liquid coolers make sense for the hottest processors or for the look, and need a place in the case for the radiator.",
    more: "Some processors have a cooler in the box, so look there before you buy one.",
    links: [["Air or liquid?", "/guides/air-cooler-vs-aio/"], ["Will my CPU cooler fit?", "/guides/will-my-cpu-cooler-fit/"], ["How to apply thermal paste", "/guides/how-to-apply-thermal-paste/"]],
    cols: [
      { head: "Type", cell: (p: P<"cooler">) => (p.specs.type === "aio" ? "Liquid" : p.specs.low_profile ? "Low air" : "Air tower") },
      { head: "Size", cell: (p: P<"cooler">) => (p.specs.type === "aio" ? `${p.specs.radiator_mm} mm radiator` : p.specs.height_mm === null ? "Height not published" : `${p.specs.height_mm} mm tall`), n: (p: P<"cooler">) => (p.specs.type === "aio" ? 1000 + (p.specs.radiator_mm ?? 0) : p.specs.height_mm ?? 999) },
      { head: "Fans", cell: (p: P<"cooler">) => (p.specs.fan_size_mm ? `${p.specs.fan_count ?? "?"}× ${p.specs.fan_size_mm} mm` : "Not stated"), n: (p: P<"cooler">) => (p.specs.fan_count ?? 0) * (p.specs.fan_size_mm ?? 0), big: true },
    ],
    filters: [
      { key: "type", label: "Type", of: (p: P<"cooler">) => (p.specs.type === "aio" ? "Liquid" : p.specs.low_profile ? "Low air" : "Air tower"), order: ["Air tower", "Low air", "Liquid"] },
      { key: "socket", label: "Socket", of: (p: P<"cooler">) => p.specs.supported_sockets, order: ["AM5", "AM4", "LGA1851", "LGA1700"] },
    ],
  },
  fan: {
    h1: "Case fans", title: "Case fan list: size, air, noise and prices | HoloRig",
    description: (n) => `${n} case fans side by side: size, how much air they move, noise and dated shop prices. Two at the front and one at the back is enough for most PCs.`,
    lead: "Look at what your case came with first: many already have enough fans. If not, two pulling in at the front and one blowing out at the back is plenty for a gaming PC.",
    more: "Look up which size your case takes: a 140 mm fan doesn't fit holes made for 120 mm.",
    links: [["Which way do the fans go?", "/guides/pc-case-fan-setup/"]],
    cols: [
      { head: "Size", cell: (p: P<"fan">) => `${p.specs.size_mm} mm`, n: (p: P<"fan">) => p.specs.size_mm, big: true },
      { head: "Air", cell: (p: P<"fan">) => (p.specs.airflow_cfm ? `${Math.round(p.specs.airflow_cfm)} CFM` : "Not stated"), n: (p: P<"fan">) => p.specs.airflow_cfm ?? 0, big: true },
      { head: "Noise at full speed", cell: (p: P<"fan">) => (p.specs.noise_dba ? `${p.specs.noise_dba} dBA` : "Not stated"), n: (p: P<"fan">) => p.specs.noise_dba ?? 999 },
    ],
    filters: [
      { key: "size", label: "Size", of: (p: P<"fan">) => `${p.specs.size_mm} mm`, order: ["120 mm", "140 mm"] },
      { key: "rgb", label: "RGB light", of: (p: P<"fan">) => (p.specs.rgb ? "Yes" : "No"), order: ["Yes", "No"] },
    ],
  },
};

const none = `<small class="no-price">${NO_PRICE}</small>`;
/** The price cell keeps its place when the price runs out. */
const priceCell = (p: Part) => (shownPrice(p) === null ? none : priceTag(p).replace('data-stale=""', `data-stale="${esc(none)}"`));
const list = (v: string | string[]) => (Array.isArray(v) ? v : [v]);

export function listPage(c: Category): string {
  const t = LIST_TEXT[c], L = LISTS[c], parts = (SOLD(c) as Part[]).slice().sort(byPrice), path = listPath(c), n = parts.length;
  const values = t.filters.map((f) => {
    const all = [...new Set(parts.flatMap((p) => list(f.of(p as never))))];
    return f.order ? f.order.filter((v) => all.includes(v)) : all.sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  });
  const rows = parts.map((p) => {
    const data = t.filters.map((f) => ` data-${f.key}="${esc(list(f.of(p as never)).join("|"))}"`).join("");
    const sort = t.cols.map((k) => (k.n ? +k.n(p as never).toFixed(2) : "")).join(",");
    return `<tr role="row"${data} data-s="${sort}"><th scope="row" role="rowheader"><a href="${partPath(p)}">${esc(shortName(p))}</a></th>${t.cols.map((k) => `<td role="cell" data-h="${k.head}">${k.cell(p as never)}</td>`).join("")}<td role="cell" class="pr">${priceCell(p)}</td></tr>`;
  }).join("\n");
  const selects = t.filters.map((f, i) => (values[i].length < 2 ? "" : `<label>${f.label}<select name="${f.key}"><option value="">All</option>${values[i].map((v) => `<option>${esc(v)}</option>`).join("")}</select></label>`)).join("");
  const sorts = `<label>Sort by<select name="sort"><option value="">Price, cheapest first</option>${t.cols.map((k, i) => (k.n ? `<option value="${i}">${k.head}</option>` : "")).join("")}<option value="name">Name</option></select></label>`;
  return page({
    path, title: t.title, nav: "parts", ...shareArt(c), description: t.description(n), jsonld: [
      crumbs([["Parts", "/parts/"], [t.h1, path]]),
      { "@context": "https://schema.org", "@type": "ItemList", name: t.h1, numberOfItems: n, itemListElement: parts.slice(0, 20).map((p, i) => ({ "@type": "ListItem", position: i + 1, name: partName(p), url: `${SITE}${partPath(p)}` })) },
    ],
    head: '\n  <noscript><style>.pl-tools{display:none!important}</style></noscript>',
    body: `<nav class="crumbs" aria-label="Breadcrumb"><a href="/parts/">Parts</a></nav>
    <div class="list-top"><div><h1>${esc(t.h1)}</h1>
    <p class="lead">${esc(t.lead)}</p>
    <p>${esc(t.more)}</p>
    <p class="pills">${t.links.map(([a, h]) => `<a href="${h}">${esc(a)}</a>`).join("")}</p></div>
    ${pic(`/parts-img/${c}.webp`, 640, 427, "", { eager: true, cls: "list-pic" })}</div>
    ${c === "gpu" ? `<h2>By chip</h2><p>Many makers sell the same chip. These pages compare every card with it:</p><p class="pills">${[...CHIPS].sort((a, b) => a.localeCompare(b, "en", { numeric: true })).map((x) => `<a href="${chipPath(x)}">${esc(x)}</a>`).join("")}<a href="${listPath("gpu")}rtx-5070-ti-vs-rx-9070-xt/">RTX 5070 Ti or RX 9070 XT?</a></p><h2>Every card</h2>` : ""}
    <form class="pl-tools" data-list="${c}" aria-label="Sort and filter">${selects}${sorts}<label class="check"><input type="checkbox" name="priced" value="1"> Only with a price</label><button class="btn small ghost" type="reset">Clear</button><output class="pl-count" data-one="${esc(L.one)}" data-many="${esc(L.many)}">${count(n, L.one, L.many)}</output></form>
    <table class="plist" role="table"><caption class="sr-only">${esc(t.h1)}${whilePriced(parts, ", cheapest in stock first")}</caption><thead role="rowgroup"><tr role="row"><th scope="col" role="columnheader">Name</th>${t.cols.map((k) => `<th scope="col" role="columnheader"${k.big ? ' data-big="1"' : ""}>${k.head}</th>`).join("")}<th scope="col" role="columnheader" class="pr">Price</th></tr></thead>
    <tbody role="rowgroup">
${rows}
</tbody></table>
    <p class="pl-none" hidden>Nothing in the list matches all of that. Take one filter off.</p>
    ${PRICE_NOTE}
    <p class="cta"><a class="btn primary" href="/builder/">Try one in the builder</a> <a class="btn" href="/builds/">See ready-made builds</a></p>
    <p class="note">The sizes and specs come from the makers' own pages, linked on each part's page. This isn't every ${esc(L.one)} there is.</p>`,
  });
}

/** /parts/: nine picture tiles, and a search over everything that also works as a plain list. */
export function partsIndex(): string {
  const n = CATEGORIES.reduce((a, c) => a + SOLD(c).length, 0);
  const tiles = CATEGORIES.map((c, i) => `<li><a class="tile" href="${listPath(c)}">${pic(`/parts-img/${c}.webp`, 640, 427, "", { eager: i < 3 })}<b>${esc(LIST_TEXT[c].h1)}</b><span>${esc(CATEGORY_INFO[c].whatItDoes)}</span><small>${count(SOLD(c).length, LISTS[c].one, LISTS[c].many)}</small></a></li>`).join("");
  const all = CATEGORIES.map((c) => `<h3>${esc(LIST_TEXT[c].h1)}</h3><ul class="all-parts" data-words="${esc(`${LISTS[c].one} ${LISTS[c].many} ${CATEGORY_INFO[c].title}`.toLowerCase())}">${(SOLD(c) as Part[]).slice().sort((a, b) => partName(a).localeCompare(partName(b))).map((p) => `<li><a href="${partPath(p)}">${esc(partName(p))}</a></li>`).join("")}</ul>`).join("\n");
  return page({
    path: "/parts/", title: "PC parts: specs, sizes and what fits | HoloRig", nav: "parts", jsonld: [crumbs([["Parts", "/parts/"]])],
    description: `${n} PC parts in nine lists: ${or(CATEGORIES.slice(0, 4).map((c) => LISTS[c].many), "and")} and more. Each with real sizes, what it works with and dated shop prices.`,
    head: '\n  <noscript><style>.find{display:none!important}</style></noscript>',
    body: `<h1>PC parts</h1>
    <p class="lead">A PC is made of eight kinds of parts, plus extra fans if you want them. Pick one to see the list, or look up a part you already have in mind.</p>
    <form class="find" action="/parts/" role="search"><label class="sr-only" for="q">Look up a part</label><input id="q" name="q" type="search" placeholder="RTX 5070 or 9800X3D" autocomplete="off" spellcheck="false"><button class="btn">Search</button></form>
    <p class="find-said" role="status"></p>
    <ul class="tiles">${tiles}</ul>
    <details class="all" id="all"><summary>Show all ${n} parts by name</summary>
    ${all}
    </details>
    <p class="note">These are the parts you can still buy new. Their specs come from the makers' own pages, linked on each part's page. Prices are read from shops, carry a date, and disappear after 14 days. <a href="/credits/">Where our data comes from</a>.</p>`,
  });
}
