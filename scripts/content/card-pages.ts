/**
 * Pages about a graphics chip: every card with it, the power supply it needs, and one chip against another. Sizes, plugs
 * and power come from the card makers' pages, the fit from the builder's checker, the sums from src/logic/power.ts.
 */
import { partName, resolve } from "../../src/logic/catalog";
import { estimatePower, type PowerEstimate, FACTOR_OTHER } from "../../src/logic/power";
import { unconfirmedOn } from "../../src/logic/price-note";
import { PRESETS } from "../../src/logic/presets";
import { buyable, formatDate, formatMoney, shownPrice } from "../../src/logic/prices";
import { speedOf } from "../../src/logic/speed";
import { emptyBuild, type Part } from "../../src/logic/types";
import { article } from "./article";
import { BUILD_PAGES } from "./builds";
import { byPrice, chipOf, count, listPath, num, or, partLink, PRICE_NOTE, priceTag, shortName, SOLD, shareArt } from "./common";
import { CARD_FIT_PATH, fitOf } from "./fit-pages";
import { cat, esc, SITE, whileFresh } from "./kit";
import { pair } from "./pairs";
import { CHIPS, chipPath, fitText } from "./part-page";

type Card = Part<"gpu">;
export const PSU_PATH = "/guides/which-power-supply-for-my-graphics-card/";
export const VS_PATH = `${listPath("gpu")}rtx-5070-ti-vs-rx-9070-xt/`;
export const chipNames = (): string[] => [...CHIPS].sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
const cardsOf = (n: string): Card[] => SOLD("gpu").filter((g) => chipOf(g) === n);
const uniq = <T>(l: T[]) => [...new Set(l)];
const range = (l: number[], unit: string) => { const a = Math.min(...l), b = Math.max(...l); return a === b ? `${num(a)}${unit}` : `${num(a)} to ${num(b)}${unit}`; };
/** The value most cards have; between two equals, the higher one, to be safe. */
const usual = (l: number[]) => uniq(l).sort((a, b) => l.filter((x) => x === b).length - l.filter((x) => x === a).length || b - a)[0];
const plug = (g: Card) => (g.specs.connector_16pin_needed ? "16-pin" : `${g.specs.pcie_8pin_needed}× 8-pin`);
const surely = (p: Part) => buyable(p) && !unconfirmedOn(p);

export interface ChipFacts { name: string; cards: Card[]; lens: number[]; recs: number[]; rec: number; watts: number; plugs: string[]; vram: number; cheapest: Card | null; blocked: { c: Part<"case">; no: Card[] }[] }
export function chipFacts(name: string): ChipFacts {
  const cards = cardsOf(name).sort(byPrice), lens = cards.map((g) => g.specs.length_mm).filter((v): v is number => v !== null), recs = cards.map((g) => g.specs.recommended_psu_w).filter((v): v is number => !!v);
  const sized = cards.filter((g) => g.specs.length_mm !== null);
  return {
    name, cards, lens, recs, rec: usual(recs), watts: usual(cards.map((g) => g.specs.board_power_w)), plugs: uniq(cards.map(plug)), vram: cards[0].specs.vram_gb, cheapest: cards.find(surely) ?? null,
    blocked: SOLD("case").map((c) => ({ c, no: sized.filter((g) => "ln".includes(fitOf(g, c).code)) })).filter((x) => x.no.length).sort((a, b) => b.no.length - a.no.length || a.c.specs.max_gpu_length_mm! - b.c.specs.max_gpu_length_mm!),
  };
}

// ------------------------------------------------------------------ how much power
/** Three kinds of processor, from the calmest to the hungriest a gaming PC usually has. */
export const CPU_CLASSES: { id: string; label: string }[] = [{ id: "amd-ryzen-5-9600x", label: "Six-core" }, { id: "amd-ryzen-7-9800x3d", label: "Gaming" }, { id: "intel-core-i9-14900k", label: "Power-hungry" }];
/** The builder's own estimate for a plain PC: one drive, an air cooler, no lights, a modern (ATX 3) power supply. */
export function powerFor(g: Card, cpuId: string): PowerEstimate {
  const psu = SOLD("psu").find((p) => /ATX 3/.test(p.specs.atx_version ?? ""))!, ssd = SOLD("storage").find((s) => s.specs.type === "NVMe SSD")!;
  return estimatePower(resolve({ ...emptyBuild(), cpu: cpuId, gpu: g.id, psu: psu.id, storage: [ssd.id] }, cat));
}
/** The card whose power and recommendation are the usual ones for its chip. */
const typical = (f: ChipFacts) => f.cards.find((g) => g.specs.board_power_w === f.watts && g.specs.recommended_psu_w === f.rec) ?? f.cards.find((g) => g.specs.recommended_psu_w === f.rec)!;
export const psuNeeds = (name: string): { cpu: string; est: PowerEstimate }[] => { const g = typical(chipFacts(name)); return CPU_CLASSES.map((c) => ({ cpu: c.id, est: powerFor(g, c.id) })); };
/** The cheapest one that has the watts and the plugs for every card with this chip. */
export function cheapestPsu(name: string, watts: number): Part<"psu"> | null {
  const cards = cardsOf(name);
  return SOLD("psu").filter((p) => surely(p) && p.specs.form_factor === "ATX" && p.specs.wattage_w >= watts && cards.every((g) => pair(p, g).verdict === "yes")).sort(byPrice)[0] ?? null;
}

/** One chip with one processor: the sum and its drawing. */
export const sumOf = (name: string, cpuId: string) => ({ est: powerFor(typical(chipFacts(name)), cpuId), art: sumDrawing(name, cpuId) });
function sumDrawing(name: string, cpuId: string): string {
  const e = powerFor(typical(chipFacts(name)), cpuId), cpu = shortName(cat.get(cpuId)!).replace(/^(AMD|Intel) /, ""), k = 348 / Math.max(e.recommendedW, e.loadW * e.factor), seg = [[e.cpuW, 1, cpu], [e.gpuW, 2, name], [e.restW, 3, "Everything else"]] as [number, number, string][];
  let x = 16;
  const bars = seg.map(([w, s]) => { const r = `<rect x="${x.toFixed(1)}" y="34" width="${(w * k - 2).toFixed(1)}" height="40" class="sr${s}"/>`; x += w * k; return r; }).join("");
  const reserve = `<rect x="${x.toFixed(1)}" y="34" width="${(16 + e.recommendedW * k - x).toFixed(1)}" height="40" class="dw-ghost"/>`, end = 16 + e.recommendedW * k;
  return `<figure class="draw"><svg viewBox="0 0 380 190" class="dw" role="img" aria-label="${esc(`${cpu} ${e.cpuW} W, ${name} ${e.gpuW} W and everything else ${e.restW} W make ${e.loadW} W. With reserve that needs a ${e.recommendedW} W power supply.`)}">
    <text x="16" y="20" class="dw-n">${e.loadW} W at most</text><text x="${end.toFixed(1)}" y="20" class="dw-n" text-anchor="end">${e.recommendedW} W power supply</text>${bars}${reserve}
    ${[...seg.map(([w, s, t]) => [`sr${s}`, t, `${w} W`]), ["dw-ghost", "Reserve", `${e.recommendedW - e.loadW} W`]].map(([c, t, v], i) => `<rect x="16" y="${92 + i * 24}" width="13" height="13" rx="3" class="${c}"/><text x="38" y="${103 + i * 24}">${esc(t)}</text><text x="364" y="${103 + i * 24}" class="dw-n" text-anchor="end">${v}</text>`).join("")}</svg>
    <figcaption>What a ${e.recommendedW} W power supply is for, with ${/^(RTX|RX|Arc)/.test(name) ? `an ${name}` : name} and a ${esc(cpu)}.</figcaption></figure>`;
}

export function psuPage(): string {
  const names = uniq(SOLD("gpu").map(chipOf)).map(chipFacts).sort((a, b) => a.watts - b.watts || a.rec - b.rec), top = names.at(-1)!;
  const ex = powerFor(typical(chipFacts("RTX 5070")), "amd-ryzen-7-9800x3d"), split = names.filter((f) => new Set(f.recs).size > 1);
  const best = names.map((f) => ({ f, need: psuNeeds(f.name)[1].est.recommendedW })).map((x) => ({ ...x, psu: cheapestPsu(x.f.name, x.need) }));
  const groups = uniq(best.map((x) => x.psu)).filter((p): p is Part<"psu"> => !!p).map((p) => [p, best.filter((x) => x.psu === p).map((x) => x.f.name)] as const), none = best.filter((x) => !x.psu).map((x) => x.f.name);
  const cpu = (id: string) => cat.get(id) as Part<"cpu">, small = names.filter((f) => psuNeeds(f.name)[1].est.recommendedW <= 650);
  return article({
    ...shareArt("psu"), path: PSU_PATH, title: "Which power supply for which graphics card? A table", h1: "Which power supply for which graphics card?", nav: "guides", crumbs: [["Guides", "/guides/"]], updated: "2026-12-29", main: "wide",
    description: `How many watts and which plugs each current graphics card needs, from an ${names[0].name} to the ${top.name}, with three kinds of processor and the sum behind it.`,
    lead: `Find your card in the table. With a normal gaming processor, 650 W is enough for ${small.length} of the ${names.length} chips below; only the ${top.name} needs ${psuNeeds(top.name)[1].est.recommendedW} W.`,
    side: sumDrawing("RTX 5070", "amd-ryzen-7-9800x3d"),
    top: `<p>The drawing shows the sum for one PC. The parts can draw ${ex.loadW} W together at the very most. We add a quarter as reserve, and never go below what the card's maker asks for.</p>`,
    body: `<h2>The table</h2>
    <p>Find your graphics card, then your kind of processor.</p>
    <table class="mini wide three"><thead><tr><th>Graphics card</th><th>Uses up to</th>${CPU_CLASSES.map((c) => `<th>${c.label}</th>`).join("")}<th>Plug</th></tr></thead><tbody>${names.map((f) => `<tr><th>${CHIPS.has(f.name) ? `<a href="${chipPath(f.name)}">${esc(f.name)}</a>` : partLink(f.cards[0], f.name)}</th><td>${f.watts} W</td>${psuNeeds(f.name).map((n) => `<td><b>${n.est.recommendedW} W</b></td>`).join("")}<td>${f.plugs.join(" or ")}</td></tr>`).join("")}</tbody></table>
    <p class="note">${CPU_CLASSES.map((c) => `${c.label}: a ${esc(shortName(cpu(c.id)).replace(/^(AMD|Intel) /, ""))}, up to ${powerFor(names[0].cards[0], c.id).cpuW} W`).join(". ")}. For power supplies made to the ATX 3.0 or 3.1 standard. With an older one, go one size up.</p>
    <h2>The cheapest that does the job</h2>
    <p>With the gaming processor from the table. Each one has enough watts and the right plugs for every card with these chips.</p>
    <ul class="ww">${groups.map(([p, l]) => `<li><span class="ww-n">${partLink(p, shortName(p))}<small>${p.specs.wattage_w} W, enough for ${esc(or(l, "and"))}</small></span>${priceTag(p)}</li>`).join("")}</ul>${none.length ? `<p>For ${esc(or(none, "and"))} we have no current price for one that fits.</p>` : ""}
    ${PRICE_NOTE}
    <h2>How we do the sum</h2>
    <ol>
      <li><b>Processor:</b> its maximum power, not the smaller "TDP" number on the box.</li>
      <li><b>Graphics card:</b> the power its maker lists.</li>
      <li><b>Everything else:</b> ${ex.restW} W for the board, memory, a drive and fans.</li>
      <li><b>Reserve:</b> a quarter on top, because graphics cards jump above their number for tiny moments. ATX 3 power supplies are built for that; for older ones we add ${Math.round((FACTOR_OTHER - 1) * 100)}%.</li>
      <li><b>The maker's word:</b> if the card's maker asks for more than our sum, we take the maker's number.</li>
    </ol>
    <h2>Good to know</h2>
    <ul>
      ${split.length ? `<li>Card makers don't always agree. ${split.slice(0, 2).map((f) => `For the ${f.name} they ask for ${or(uniq(f.recs).sort((a, b) => a - b).map((w) => `${w} W`))}`).join("; ")}. The table uses what most of them say, so check your card's own page too.</li>` : ""}
      <li>A bigger power supply doesn't use more electricity. It only gives what the parts ask for.</li>
      <li>The 16-pin plug has to click in all the way, with no gap. <a href="/guides/graphics-card-power-cables/">Graphics card power cables</a></li>
      <li>Never use a cable from another power supply, even if the plug fits. It can destroy your parts.</li>
    </ul>`,
    next: [["How much power do I need?", "/guides/how-much-psu-do-i-need/"], ["Graphics card power cables", "/guides/graphics-card-power-cables/"], ["All power supplies", listPath("psu")], ["All graphics cards", listPath("gpu")]],
  });
}

// ------------------------------------------------------------------ one chip
function lengthBars(f: ChipFacts): string {
  const l = f.cards.filter((g) => g.specs.length_mm !== null).sort((a, b) => a.specs.length_mm! - b.specs.length_mm!), k = 290 / Math.max(...f.lens, 300);
  return `<figure class="draw"><svg viewBox="0 0 380 ${l.length * 36 + 12}" class="dw" role="img" aria-label="${esc(`Length of each ${f.name} card: ${l.map((g) => `${shortName(g)} ${num(g.specs.length_mm!)} mm`).join(", ")}`)}">${l.map((g, i) => `<text x="16" y="${i * 36 + 14}">${esc(shortName(g).replace(new RegExp(` ?${f.name.replace(/ \d+ GB$/, "")}`), ""))}</text><rect x="16" y="${i * 36 + 20}" width="${(g.specs.length_mm! * k).toFixed(1)}" height="10" rx="3" class="dw-part"/><text x="${(24 + g.specs.length_mm! * k).toFixed(1)}" y="${i * 36 + 30}" class="dw-n">${num(g.specs.length_mm!)} mm</text>`).join("")}</svg><figcaption>How long each card is, to scale.</figcaption></figure>`;
}
export function chipPage(name: string): string {
  const f = chipFacts(name), t = speedOf(f.cards[0]), path = chipPath(name), need = psuNeeds(name), cases = SOLD("case").length, base = "/builder/";
  const used = PRESETS.filter((p) => p.build.gpu && chipOf(cat.get(p.build.gpu) as Card) === name);
  const low = f.cards.filter(surely)[0], short = f.cards.filter((g) => g.specs.length_mm !== null).sort((a, b) => a.specs.length_mm! - b.specs.length_mm!)[0], shaky = f.cards.find((g) => unconfirmedOn(g) && shownPrice(g) !== null && (!low || shownPrice(g)! < shownPrice(low)!));
  const n = f.cards.length, brand = f.cards[0].specs.chip_maker;
  return article({
    ...shareArt("gpu"), path, title: `${name}: every card compared, power supply, cases`.length <= 60 ? `${name}: every card compared, power supply, cases` : `${name}: all cards, power supply, cases`, h1: `${name}: every card compared`, nav: "parts", crumbs: [["Parts", "/parts/"], ["Graphics cards", listPath("gpu")]], updated: "2026-12-29", main: "wide",
    description: fitText([`${n} ${name} cards side by side: ${range(f.lens, " mm")} long, with ${f.vram} GB of memory.`, "Which power supply they need, which cases they fit, and dated prices."]),
    lead: `${t ? `${t.short} in new games, with ${f.vram} GB of memory. ` : `It has ${f.vram} GB of memory. `}The cards below all play about equally fast, so buy the cheapest one that fits your case and that you can get.`,
    side: lengthBars(f),
    top: `${low ? whileFresh([low.price_checked!], `<b>${formatMoney(shownPrice(low)!)}</b> is the lowest price we could confirm: the ${partLink(low, shortName(low))} at ${esc(low.price_source ?? "the shop")}, read on ${formatDate(low.price_checked!)}.`, "", "p") : ""}${shaky ? whileFresh([shaky.price_checked!], `The ${partLink(shaky, shortName(shaky))} is listed at ${formatMoney(shownPrice(shaky)!)}, but we couldn't confirm that price or whether it's in stock. Don't plan your budget around it.`, "", "p") : ""}
      <p>They need a power supply of <b>${need[0].est.recommendedW === need[1].est.recommendedW ? `${need[1].est.recommendedW} W` : `${need[0].est.recommendedW} to ${need[1].est.recommendedW} W`}</b> with ${f.plugs.length > 1 ? "the right plug" : f.plugs[0] === "16-pin" ? "a 16-pin plug" : `${f.plugs[0].replace("1×", "one").replace("2×", "two").replace("3×", "three")} plug${f.plugs[0].startsWith("1") ? "" : "s"}`}, and ${f.blocked.length ? `fit ${cases - f.blocked.length} of our ${cases} cases without exception` : `fit every case in our list`}.</p>`,
    body: `<h2>All ${n} cards</h2>
    <table class="mini wide"><thead><tr><th>Card</th><th>Length</th><th>Thickness</th><th>Plug</th><th>Maker asks for</th><th class="pr">Price</th></tr></thead><tbody>${f.cards.map((g) => `<tr><th>${partLink(g, shortName(g))}</th><td>${g.specs.length_mm === null ? "Not published" : `${num(g.specs.length_mm)} mm`}</td><td>${g.specs.slot_thickness ? `${num(g.specs.slot_thickness)} slots` : "Not published"}</td><td>${plug(g)}</td><td>${g.specs.recommended_psu_w ? `${g.specs.recommended_psu_w} W` : "Not published"}</td><td class="pr">${priceTag(g)}</td></tr>`).join("")}</tbody></table>
    ${PRICE_NOTE}
    ${short && f.lens.length > 1 && Math.max(...f.lens) - Math.min(...f.lens) > 15 ? `<p>The shortest is the ${partLink(short, shortName(short))}, ${num(Math.max(...f.lens) - short.specs.length_mm!)} mm shorter than the longest. That only matters in a small case.</p>` : ""}
    <h2>Which power supply?</h2>
    <p>Each card uses up to ${range(f.cards.map((g) => g.specs.board_power_w), " W")}. ${new Set(f.recs).size > 1 ? `The makers ask for ${or(uniq(f.recs).sort((a, b) => a - b).map((w) => `${w} W`))}, although the chip is the same. ` : `The makers ask for ${f.rec} W. `}With the rest of the PC added up:</p>
    <table class="mini"><thead><tr><th>Processor</th><th>At most</th><th>Power supply</th></tr></thead><tbody>${need.map((x) => `<tr><th>${partLink(cat.get(x.cpu)!, shortName(cat.get(x.cpu)!).replace(/^(AMD|Intel) /, ""))}</th><td>${x.est.loadW} W</td><td><b>${x.est.recommendedW} W</b></td></tr>`).join("")}</tbody></table>
    <p class="more-link"><a href="${PSU_PATH}">Every card, and how the sum works</a></p>
    <h2>Which cases?</h2>
    ${f.blocked.length ? `<p>${count(f.blocked.length, "case")} of ${cases} ${f.blocked.length === 1 ? "turns" : "turn"} at least one of these cards away:</p><ul class="cols">${f.blocked.map((x) => `<li>${partLink(x.c, shortName(x.c))}: ${x.no.length === f.lens.length ? "none of them fits" : x.no.length <= 2 ? `not the ${or(x.no.map((g) => shortName(g)))}` : `${x.no.length} of ${f.lens.length} don't fit`}</li>`).join("")}</ul>` : `<p>All ${cases} cases in our list take every one of these cards.</p>`}
    <p class="more-link"><a href="${CARD_FIT_PATH}?card=${f.cards[0].id}">Check a card against your case</a></p>
    ${brand === "Intel" ? `<h2>One switch to turn on</h2><p>Intel says <a href="https://www.intel.com/content/www/us/en/support/articles/000091128/graphics/intel-arc-dedicated-graphics-family.html" rel="nofollow noopener">Resizable BAR must be on for the best speed</a>. It's a setting in the BIOS, called Re-Size BAR Support or Smart Access Memory. New boards usually have it on.</p>` : ""}
    ${t ? `<h2>How fast is it?</h2><p>${esc(t.long)} We don't test games ourselves. Source: <a href="${esc(t.source.url)}" rel="nofollow noopener">${esc(t.source.name)}</a>, updated ${formatDate(t.source.updated)}.</p>` : ""}
    ${used.length ? `<h2>Complete PCs with it</h2><ul>${used.map((p) => `<li><a href="/builds/${p.id}/">${esc(BUILD_PAGES[p.id].title)}</a></li>`).join("")}</ul>` : ""}
    <p class="acts"><a class="btn primary" href="${base}#add=${(low ?? f.cards[0]).id}">Put one in the 3D builder</a></p>`,
    next: [...(VS.includes(name) ? [["RTX 5070 Ti or RX 9070 XT?", VS_PATH] as [string, string]] : []), ...chipNames().filter((x) => x !== name).map((x) => ({ x, d: Math.abs(chipFacts(x).watts - f.watts) })).sort((a, b) => a.d - b.d).slice(0, 3).map(({ x }) => [x, chipPath(x)] as [string, string]), ["All graphics cards", listPath("gpu")]],
    jsonld: [{ "@context": "https://schema.org", "@type": "ItemList", name: `${name} graphics cards`, numberOfItems: n, itemListElement: f.cards.map((g, i) => ({ "@type": "ListItem", position: i + 1, name: partName(g), url: `${SITE}/parts/${g.id}/` })) }],
  });
}

// ------------------------------------------------------------------ two chips
const VS = ["RTX 5070 Ti", "RX 9070 XT"];
export function versusPage(): string {
  const [a, b] = VS.map(chipFacts), low = (f: ChipFacts) => f.cards.filter(surely)[0] ?? null, la = low(a), lb = low(b), ta = speedOf(a.cards[0]), tb = speedOf(b.cards[0]);
  const gap = la && lb ? shownPrice(la)! - shownPrice(lb)! : null, dates = [la, lb].filter((p): p is Card => !!p).map((p) => p.price_checked!);
  const cheap = gap === null ? null : gap > 0 ? b : a, row = (h: string, x: string, y: string) => `<tr><th>${h}</th><td>${x}</td><td>${y}</td></tr>`;
  const same = ta && tb && ta.short === tb.short;
  const answer = `Both ${same ? `are ${ta!.short.replace("Smooth", "smooth")}` : "are strong cards"} and have 16 GB of memory, so for most people the cheaper one is the right one.`;
  const cost = gap !== null && cheap ? whileFresh(dates, `When we last looked that was the <b>${cheap.name}</b>: from ${formatMoney(shownPrice(low(cheap)!)!)}, against ${formatMoney(shownPrice(low(cheap === a ? b : a)!)!)} for the ${cheap === a ? b.name : a.name}. The difference, ${formatMoney(Math.round(Math.abs(gap)))}, is worth more in other parts.`, "Compare today's prices first.", "p") : "<p>Compare today's prices first.</p>";
  const fits = (f: ChipFacts) => `${SOLD("case").length - f.blocked.length} of ${SOLD("case").length}`;
  return article({
    ...shareArt("gpu"), path: VS_PATH, title: "RTX 5070 Ti vs RX 9070 XT: price, size and power", h1: "RTX 5070 Ti or RX 9070 XT?", nav: "parts", crumbs: [["Parts", "/parts/"], ["Graphics cards", listPath("gpu")]], updated: "2026-12-29", main: "wide",
    description: `The real cards side by side: ${a.cards.length} with the RTX 5070 Ti and ${b.cards.length} with the RX 9070 XT. Dated prices, length, power, plugs, and what each does that the other doesn't.`,
    lead: answer, top: cost, side: `<figure class="draw"><svg viewBox="0 0 380 176" class="dw" role="img" aria-label="${esc(`Length: ${a.name} ${range(a.lens, " mm")}, ${b.name} ${range(b.lens, " mm")}. Power: ${a.watts} W and ${b.watts} W.`)}">${[["Length", a.lens, b.lens, 360, " mm"], ["Power", a.cards.map((g) => g.specs.board_power_w), b.cards.map((g) => g.specs.board_power_w), 360, " W"]].map(([h, x, y, m, u], i) => { const k = 280 / (m as number), at = i * 88; return `<text x="16" y="${at + 14}" class="dw-n">${h}</text>${[[a.name, x], [b.name, y]].map(([nm, l], j) => { const lo = Math.min(...(l as number[])), hi = Math.max(...(l as number[])), yy = at + 24 + j * 26; return `<rect x="16" y="${yy}" width="${(hi * k).toFixed(1)}" height="16" rx="3" class="sr${j + 1}" opacity="0.35"/><rect x="16" y="${yy}" width="${(lo * k).toFixed(1)}" height="16" rx="3" class="sr${j + 1}"/><text x="${(24 + hi * k).toFixed(1)}" y="${yy + 13}" class="dw-r">${hi === lo ? num(lo) : `${num(lo)}-${num(hi)}`}${u}</text><title>${nm}</title>`; }).join("")}`; }).join("")}</svg><figcaption><span class="key sr1"></span>${a.name} <span class="key sr2"></span>${b.name}. The pale end is the range between the smallest and the biggest card.</figcaption></figure>`,
    body: `<h2>Side by side</h2>
    <table class="mini vs"><thead><tr><th></th><th><a href="${chipPath(a.name)}">${a.name}</a></th><th><a href="${chipPath(b.name)}">${b.name}</a></th></tr></thead><tbody>
      ${row("Lowest price we confirmed", la ? priceTag(la) : "No current price", lb ? priceTag(lb) : "No current price")}
      ${row("Games run smoothly at", ta ? ta.short.replace("Smooth at ", "") : "Not tested", tb ? tb.short.replace("Smooth at ", "") : "Not tested")}
      ${row("Video memory", `${a.vram} GB ${a.cards[0].specs.vram_type ?? ""}`, `${b.vram} GB ${b.cards[0].specs.vram_type ?? ""}`)}
      ${row("Uses up to", range(a.cards.map((g) => g.specs.board_power_w), " W"), range(b.cards.map((g) => g.specs.board_power_w), " W"))}
      ${row("Makers ask for", or(uniq(a.recs).sort((x, y) => x - y).map((w) => `${w} W`)), or(uniq(b.recs).sort((x, y) => x - y).map((w) => `${w} W`)))}
      ${row("Power plug", a.plugs.join(" or "), b.plugs.join(" or "))}
      ${row("Length", range(a.lens, " mm"), range(b.lens, " mm"))}
      ${row("Cases that take every card", fits(a), fits(b))}
      ${row("Picture tricks", "DLSS, with Multi Frame Generation", "FSR 4, with frame generation")}
    </tbody></table>
    ${PRICE_NOTE}
    <h2>Take the ${a.name} if</h2>
    <ul><li>a game you play a lot supports DLSS and you want to use it. Only NVIDIA cards have it.</li><li>you also use programs that ask for an NVIDIA card, such as some 3D and AI tools.</li></ul>
    <h2>Take the ${b.name} if</h2>
    <ul><li>it's clearly cheaper on the day you buy.</li><li>your power supply has 8-pin plugs but no 16-pin one. Most of these cards use ${esc(usualPlug(b))}, so you may not need a new power supply.</li></ul>
    <h2>What we can't tell you</h2>
    <p>How many frames a second each one makes: we don't test games, so we don't print numbers. ${ta ? `The line about smooth games comes from <a href="${esc(ta.source.url)}" rel="nofollow noopener">${esc(ta.source.name)}</a>, updated ${formatDate(ta.source.updated)}. For your own games, look up a test there.` : ""}</p>
    <h2>The cards</h2>
    ${[a, b].map((f) => `<h3>${f.name}</h3><ul class="ww">${f.cards.map((g) => `<li><span class="ww-n">${partLink(g, shortName(g))}<small>${g.specs.length_mm === null ? "length not published" : `${num(g.specs.length_mm)} mm long`}, ${plug(g)}</small></span>${priceTag(g)}</li>`).join("")}</ul>`).join("")}`,
    next: [[`Every ${a.name}`, chipPath(a.name)], [`Every ${b.name}`, chipPath(b.name)], ["Which power supply for which card?", PSU_PATH], ["Will my graphics card fit?", CARD_FIT_PATH]],
    sources: [["NVIDIA: GeForce RTX 5070 family", "https://www.nvidia.com/en-us/geforce/graphics-cards/50-series/rtx-5070-family/"], ["AMD: Radeon RX 9070 XT", "https://www.amd.com/en/products/graphics/desktops/radeon/9000-series/amd-radeon-rx-9070xt.html"], ["AMD: FSR", "https://www.amd.com/en/products/graphics/technologies/fidelityfx/super-resolution.html"]],
  });
}
const usualPlug = (f: ChipFacts) => { const l = f.cards.map(plug); return uniq(l).sort((a, b) => l.filter((x) => x === b).length - l.filter((x) => x === a).length)[0].replace("2× 8-pin", "two 8-pin plugs").replace("3× 8-pin", "three 8-pin plugs"); };
