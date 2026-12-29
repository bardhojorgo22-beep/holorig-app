/**
 * Pages about money: a gaming PC for $1,000 and for $1,500, one for under $800, and what a gaming PC costs. "Build for me"
 * (src/logic/wizard.ts) picks the parts when the site is built, so the picks follow the prices. The opinions are written by
 * hand as claims: each one carries the condition under which it is true, and one that isn't true for today's parts isn't
 * printed. tests/budget-pages.test.ts fails when too few are left, which means somebody has to write new ones.
 */
import { partName, resolve, type ResolvedBuild } from "../../src/logic/catalog";
import { evaluate } from "../../src/logic/compat";
import { guideHash, type Have, type UseCase } from "../../src/logic/guide-link";
import { ddr4Saving } from "../../src/logic/presets";
import { ageDays, buildLines, defaultPriceProvider, formatDateRange, formatMoney, priceBasis, priceBuild, priceToday, setPriceToday, shownPrice, STALE_DAYS, wholeTotal } from "../../src/logic/prices";
import { buildHash } from "../../src/logic/share";
import { speedOf } from "../../src/logic/speed";
import type { Build, Category, Part } from "../../src/logic/types";
import { buildForMe, startsAt, type Step } from "../../src/logic/wizard";
import { changes, chipName, cpuName, reasons, size } from "../../src/logic/wizard-text";
import { CATEGORY_INFO } from "../../src/ui/describe";
import { article } from "./article";
import { or, partPath, priceTag, SOLD } from "./common";
import { cat, esc, whileFresh } from "./kit";
import { moneyBar, moneyBars, moneyOf } from "./money";

export const COST_PATH = "/guides/what-does-a-gaming-pc-cost/", UNDER_PATH = "/guides/gaming-pc-under-800/";
export const BUDGETS: { usd: number; use: UseCase }[] = [{ usd: 1000, use: "gaming-1080" }, { usd: 1500, use: "gaming-1440" }];
export const budgetPath = (usd: number) => `/builds/${usd}/`;

/** The picks need prices. When all of them have expired, the last day they were read decides: the parts stay, the sums go. */
export function onPriceDay<T>(f: () => T): T {
  const day = priceToday(), last = cat.all().map((p) => p.price_checked ?? "").sort().at(-1)!;
  if (ageDays(last, day) <= STALE_DAYS / 2) return f();
  setPriceToday(last);
  try { return f(); } finally { setPriceToday(day); }
}
export const partsOf = (b: Build): Part[] => buildLines(resolve(b, cat)).map((l) => l.part);
const days = (l: Part[]) => l.map((p) => p.price_checked ?? "2000-01-01");
const about = (n: number) => formatMoney(Math.round(n));
const the = (chip: string) => `${/^(RTX|RX|Arc|8|11|18)/.test(chip) ? "an" : "a"} ${chip}`;
const readOn = (l: Part[]) => { const d = days(l).sort(); return formatDateRange(d[0], d.at(-1)!); };

// ------------------------------------------------------------------ what we think of it
interface Ctx { b: Build; rb: ResolvedBuild; parts: Part[] }
interface Claim { id: string; good: boolean; holds: (c: Ctx) => boolean; text: (c: Ctx) => string }
export const CLAIMS: Claim[] = [
  { id: "gpu-first", good: true, holds: (c) => { const l = moneyOf(c.parts); return !!c.rb.gpu && l.slice(1).every((s) => s.usd < l[0].usd); }, text: (c) => { const l = moneyOf(c.parts); return whileFresh(days(c.parts), `<b>The biggest share goes where games feel it.</b> The graphics card is ${l[0]?.pct}% of the price, more than any other part.`, "<b>The biggest share goes where games feel it:</b> into the graphics card."); } },
  { id: "am4", good: true, holds: (c) => c.rb.motherboard?.specs.socket === "AM4" && !!onPriceDay(() => ddr4Saving(c.b, cat)), text: (c) => { const s = ddr4Saving(c.b, cat); return `<b>An older platform on purpose.</b> AMD's AM4 boards take DDR4 memory, which costs less than DDR5.${s ? ` ${whileFresh(days(c.parts), `Right now that saves about ${formatMoney(s)}.`)}` : ""}`; } },
  { id: "am5", good: true, holds: (c) => c.rb.motherboard?.specs.socket === "AM5", text: () => "<b>Room to grow.</b> AM5 is AMD's current socket, so a newer processor can go into the same board later." },
  { id: "psu", good: true, holds: (c) => !!c.rb.psu && c.rb.psu.specs.wattage_w >= evaluate(c.b, cat).power.recommendedW + 100, text: (c) => `<b>The next graphics card can be a bigger one.</b> The parts need a ${evaluate(c.b, cat).power.recommendedW} W power supply and this one has ${c.rb.psu!.specs.wattage_w} W.` },
  { id: "flash", good: true, holds: (c) => !!c.rb.motherboard?.specs.wifi, text: () => "<b>Wi-Fi is built in.</b> Screw the two antennas onto the back of the board, or the signal will be weak." },
  { id: "am4-end", good: false, holds: (c) => c.rb.motherboard?.specs.socket === "AM4", text: () => "<b>AM4 gets no newer processors.</b> A much faster one later means a new board and new memory too." },
  { id: "ram16", good: false, holds: (c) => c.rb.ram?.part.specs.capacity_gb === 16, text: (c) => `<b>16 GB of memory is the minimum we'd buy for games.</b> ${c.rb.motherboard!.specs.dimm_slots > c.rb.ram!.part.specs.sticks * c.rb.ram!.qty ? "The board has free slots, but a matching pair of bigger sticks runs better than four." : "The board has only two slots, so more memory later means replacing these sticks."}` },
  { id: "ssd", good: false, holds: (c) => (c.rb.storage[0]?.specs.capacity_gb ?? 9999) <= 500, text: (c) => `<b>${size(c.rb.storage[0].specs.capacity_gb)} fills up quickly.</b> A handful of big games is enough.${(c.rb.motherboard?.specs.m2_slots.length ?? 0) > 1 ? " The board has a second M.2 slot, so you can add a drive without moving Windows." : ""}` },
  { id: "arc", good: false, holds: (c) => c.rb.gpu?.specs.chip_maker === "Intel", text: () => `<b>One switch to check.</b> Intel cards need <a href="https://www.intel.com/content/www/us/en/support/articles/000091128/graphics/intel-arc-dedicated-graphics-family.html" rel="nofollow noopener">Resizable BAR</a> for their best speed. Look for it in the BIOS, under Re-Size BAR Support or Smart Access Memory.` },
  { id: "cores6", good: false, holds: (c) => (c.rb.cpu?.specs.cores ?? 0) <= 6, text: () => "<b>Six cores are for games, not for heavy work.</b> For long video exports, or streaming while you play, look for eight or more." },
];
export function claimsFor(b: Build): { good: string[]; bad: string[]; ids: string[] } {
  const c: Ctx = { b, rb: resolve(b, cat), parts: partsOf(b) }, l = CLAIMS.filter((x) => (x.id === "gpu-first" ? onPriceDay(() => x.holds(c)) : x.holds(c)));
  return { good: l.filter((x) => x.good).map((x) => x.text(c)), bad: l.filter((x) => !x.good).map((x) => x.text(c)), ids: l.map((x) => x.id) };
}

// ------------------------------------------------------------------ the sheet: side column with the sum, the parts beside it
export const NO_SUM = "Some of these prices are too old to show, so there's no total today. The parts are still right.";
/** "$986.80 for the parts", with shops and dates, while every part has a current price. */
export function total(b: Build): string {
  const s = priceBuild(resolve(b, cat), defaultPriceProvider), t = wholeTotal(s);
  return t === null ? `<p class="price-row">${NO_SUM}</p>` : `<p class="price-row" data-checked="${s.oldestChecked}" data-stale="${esc(NO_SUM)}"><b>${t}</b> for the parts. Prices from ${esc(priceBasis(s))}. Not live, and without Windows, a monitor or a keyboard.</p>`;
}
const group = (c: Category) => ["gpu", "cpu", "ram", "storage", "motherboard"].indexOf(c) + 1 || 6;
export function partRow(p: Part | null, category: Category, why: string): string {
  return `<li data-g="${group(category)}"><div class="bp-h"><span class="bp-c">${esc(CATEGORY_INFO[category].label)}</span>${p ? `<a href="${partPath(p)}">${esc(partName(p))}</a>${priceTag(p)}` : "<b>The one in the processor's box</b>"}</div>${why ? `<p>${esc(why)}</p>` : ""}</li>`;
}
export const moneySide = (b: Build): string => { const l = partsOf(b); return l.every((p) => shownPrice(p) !== null) ? whileFresh(days(l), moneyBar(l), "", "div") : ""; };
export function fits(b: Build): string {
  const e = evaluate(b, cat), warn = e.issues.filter((i) => i.severity === "warning"), psu = resolve(b, cat).psu;
  return `<h2>Does it all fit?</h2>
    <p>Yes. Our checker finds ${warn.length ? "no errors in this build, and this to look at:" : "no errors or warnings in this build."}</p>
    ${warn.length ? `<ul>${warn.map((i) => `<li>${esc(i.message)}</li>`).join("")}</ul>` : ""}
    <p>It can draw about <b>${e.power.loadW} W</b> at full load. We recommend a power supply of at least ${e.power.recommendedW} W${psu ? `, and this one has ${psu.specs.wattage_w} W` : ""}. <a href="/guides/how-much-psu-do-i-need/">How we work that out</a></p>`;
}

/** The build for a budget; when nothing costs that little, the cheapest one we can make. */
export function budgetBuild(usd: number, use: UseCase): { build: Build; under: boolean; cheaper: Step | null; stronger: Step | null } {
  return onPriceDay(() => {
    const r = buildForMe(usd, use, cat);
    if (r) return { build: r.build, under: true, cheaper: r.cheaper, stronger: r.stronger };
    return { build: startsAt(use, cat)!.build, under: false, cheaper: null, stronger: null };
  });
}
const step = (s: Step | null, from: Build, use: UseCase, words: string): string => {
  if (!s) return "";
  const usd = Math.ceil(s.total / 10) * 10, l = changes(from, s.build, cat);
  return l.length ? `<li><b>${words} ${about(s.total)}:</b> ${esc(or(l, "and"))}. <a href="/builder/${guideHash({ use, budget: usd })}">See this one</a></li>` : "";
};
export function budgetPage({ usd, use }: { usd: number; use: UseCase }): string {
  const r = budgetBuild(usd, use), rb = resolve(r.build, cat), parts = partsOf(r.build), say = claimsFor(r.build), money = formatMoney(usd), gpu = chipName(rb.gpu!), cpu = cpuName(rb.cpu!), fast = speedOf(rb.gpu!);
  const why = reasons(r.build, cat, use, {}, true), others = [r.cheaper, r.stronger].filter((s): s is Step => !!s), path = budgetPath(usd), other = BUDGETS.filter((b) => b.usd !== usd);
  const more = `${step(r.cheaper, r.build, use, "A little less, about")}${step(r.stronger, r.build, use, "A little more, about")}`;
  return article({
    path, title: `Gaming PC build under ${money}: every part and why`, h1: `A gaming PC for ${r.under ? "under" : "about"} ${money}`, nav: "builds", crumbs: [["Builds", "/builds/"]], updated: parts.map((p) => p.price_checked!).sort().at(-1)!, main: "wide",
    description: `A complete gaming PC for ${r.under ? "under" : "about"} ${money} with ${the(gpu)} and a ${cpu}: every part, the reason for it, and what a little more money changes.`,
    lead: `${the(gpu).replace(/^a/, "A")} graphics card, a ${esc(cpu)} processor and ${rb.ram!.part.specs.capacity_gb} GB of memory. ${fast ? `${fast.short} in new games at the highest settings.` : ""}`,
    sheet: {
      side: `${moneySide(r.build)}${total(r.build)}<p class="acts"><a class="btn primary" href="/builder/${buildHash(r.build)}">Open it in 3D</a> <a class="btn" href="/builder/${guideHash({ use, budget: usd })}">Change the budget</a></p>`,
      main: `<h2 class="first">The parts, and why</h2>
    <ul class="bp-list">${why.map((w) => partRow(w.partId ? cat.get(w.partId) : null, w.category, w.why)).join("")}</ul>
    <h2>What's good about it</h2><ul>${say.good.map((t) => `<li>${t}</li>`).join("")}</ul>
    <h2>What you give up</h2><ul>${say.bad.map((t) => `<li>${t}</li>`).join("")}</ul>
    ${more && others.length ? whileFresh(days([...parts, ...others.flatMap((s) => partsOf(s.build))]), `<h2>A little less, or a little more</h2><ul>${more}</ul>`, "", "div") : ""}
    ${fits(r.build)}
    <h2>What isn't in the price</h2>
    <p>Windows, a monitor, a keyboard and a mouse. Already have some of the parts? <a href="/builder/${guideHash({ use, budget: usd })}">Tell the builder</a> and the money goes into the rest.</p>
    <p class="note">The builder picks these parts from our list by price and fit, and we wrote the reasons. ${fast ? `How smooth games run: <a href="${esc(fast.source.url)}" rel="nofollow noopener">${esc(fast.source.name)}</a>. ` : ""}We don't quote frame rates, because we haven't measured any.</p>`,
    },
    next: [...other.map((b) => [`A gaming PC for ${formatMoney(b.usd)}`, budgetPath(b.usd)] as [string, string]), ["Under $800", UNDER_PATH], ["What does a gaming PC cost?", COST_PATH], ["How to build a PC", "/guides/how-to-build-a-pc/"], ["All seven starter builds", "/builds/"]],
    jsonld: [{ "@context": "https://schema.org", "@type": "ItemList", name: `Gaming PC for ${money}`, numberOfItems: parts.length, itemListElement: parts.map((x, i) => ({ "@type": "ListItem", position: i + 1, name: partName(x), url: `%SITE_URL%${partPath(x)}` })) }],
  });
}

// ------------------------------------------------------------------ under $800
const HAVES: { have: Have[]; label: string }[] = [
  { have: ["storage"], label: "an SSD" }, { have: ["case", "psu"], label: "a case and a power supply" }, { have: ["storage", "case", "psu"], label: "an SSD, a case and a power supply" }, { have: ["gpu"], label: "a graphics card" },
];
/** What it costs when some parts are there already: the cheapest build that leaves them out. */
export const reuse = () => onPriceDay(() => HAVES.map((h) => ({ ...h, s: startsAt("gaming-1080", cat, { have: h.have }) })).filter((h): h is typeof h & { s: Step } => !!h.s));
/** The cheapest PC without a graphics card that still shows a picture. */
export const noCard = () => onPriceDay(() => startsAt("office", cat));

export function underPage(): string {
  const start = onPriceDay(() => startsAt("gaming-1080", cat))!, rb = resolve(start.build, cat), parts = partsOf(start.build), possible = start.total <= 800, own = reuse().filter((h) => h.s.total <= 800), office = noCard(), D = days(parts);
  const why = reasons(start.build, cat, "gaming-1080", {}, true), gpu = chipName(rb.gpu!);
  const gap = Math.ceil((start.total - 800) / 10) * 10;
  return article({
    path: UNDER_PATH, title: "Gaming PC under $800: what's possible right now", h1: "Can you build a gaming PC for under $800?", nav: "guides", crumbs: [["Guides", "/guides/"]], updated: "2026-12-29", main: "wide",
    description: "An honest answer with dated prices: what the cheapest complete gaming PC costs today, how to get under $800 with parts you already have, and where not to save.",
    lead: whileFresh(D, possible ? `Yes, just. The cheapest complete gaming PC we'd build costs ${about(start.total)} today.` : `With only new parts, not quite: the cheapest complete gaming PC we'd build costs ${about(start.total)}, about ${formatMoney(gap)} more. With one or two parts you already have, it works.`, "With only new parts it's very tight. With one or two parts you already have, it works."),
    sheet: {
      side: `${moneySide(start.build)}${total(start.build)}<p class="acts"><a class="btn primary" href="/builder/${buildHash(start.build)}">Open it in 3D</a></p>`,
      main: `<h2 class="first">Use what you already have</h2>
    <p>An old PC is full of parts that still work. An SSD, a case and often the power supply can move into the new one.</p>
    ${own.length ? whileFresh(days(own.flatMap((h) => partsOf(h.s.build))), `<ul class="ww">${own.map((h) => `<li><span class="ww-n">You have ${h.label}<small>${h.have.includes("gpu") ? "everything except the card" : `with ${the(chipName(resolve(h.s.build, cat).gpu!))}`}</small></span><span class="p-tag"><b>${about(h.s.total)}</b> <small><a href="/builder/${guideHash({ use: "gaming-1080", budget: Math.ceil(h.s.total / 10) * 10, wishes: { have: h.have } })}">See the parts</a></small></span></li>`).join("")}</ul>`, "<p>The builder works out the price of the day: open Build for me and tick what you have.</p>", "div") : ""}
    <p>Check an old power supply first: it needs enough watts and the right plug for the graphics card, and one that's ten years old has earned its rest. <a href="/guides/which-power-supply-for-my-graphics-card/">Which power supply for which card?</a></p>
    <h2>The cheapest one with only new parts</h2>
    <p>${esc(speedOf(rb.gpu!)?.short ?? "Good for 1080p")} in new games. This is as low as we'd go.</p>
    <ul class="bp-list">${why.map((w) => partRow(w.partId ? cat.get(w.partId) : null, w.category, w.why)).join("")}</ul>
    <h2>Other ways to spend less</h2>
    <ul>
      <li><b>Buy the graphics card used.</b> It's the most expensive part, so that's where a used price helps most. Ask to see it running, and measure its length against your case.</li>
      ${office && office.total > start.total - 150 ? `<li><b>Leaving the graphics card out doesn't help.</b> ${whileFresh(days(partsOf(office.build)), `A new PC without one, with graphics inside the processor, still costs ${about(office.total)} in our list.`)} And it isn't made for new games.</li>` : ""}
      <li><b>Look at consoles and finished PCs too.</b> If $800 is a hard limit and you only want to play, one of those can be the better buy this year.</li>
    </ul>
    <h2>Where not to save</h2>
    <ul>
      <li><b>The power supply.</b> Never buy one without a name or a warranty. It's connected to every other part.</li>
      <li><b>Memory below 16 GB.</b> New games need more than 8 GB, and one stick alone is slower than two.</li>
      <li><b>A hard drive for Windows.</b> Even a small SSD makes the whole PC feel faster.</li>
    </ul>`,
    },
    next: [...BUDGETS.map((b) => [`A gaming PC for ${formatMoney(b.usd)}`, budgetPath(b.usd)] as [string, string]), ["What does a gaming PC cost?", COST_PATH], [`Every ${gpu}`, "/parts/graphics-cards/"], ["How to build a PC", "/guides/how-to-build-a-pc/"]],
  });
}

// ------------------------------------------------------------------ what it costs
export const STARTS: { use: UseCase; name: string }[] = [{ use: "gaming-1080", name: "1080p" }, { use: "gaming-1440", name: "1440p" }, { use: "gaming-4k", name: "4K" }];
export const STEPS = [900, 1000, 1200, 1500, 2000, 2500];
export const starts = () => onPriceDay(() => STARTS.map((s) => ({ ...s, step: startsAt(s.use, cat)! })));
export const ladderRows = () => onPriceDay(() => STEPS.map((usd) => ({ usd, r: buildForMe(usd, usd >= 1800 ? "gaming-4k" : usd >= 1450 ? "gaming-1440" : "gaming-1080", cat) })).filter((x): x is typeof x & { r: NonNullable<typeof x.r> } => !!x.r));
/** What the same amount of memory costs more as DDR5: [cheapest DDR4 kit, cheapest DDR5 kit] of two sticks. */
export function memoryPair(gb: number): [Part<"ram">, Part<"ram">] | null {
  const low = (t: string) => SOLD("ram").filter((r) => r.specs.type === t && r.specs.capacity_gb === gb && r.specs.sticks === 2 && shownPrice(r) !== null).sort((a, b) => shownPrice(a)! - shownPrice(b)!)[0];
  const a = low("DDR4"), b = low("DDR5");
  return a && b ? [a, b] : null;
}
export function costPage(): string {
  const S = starts(), all = S.flatMap((s) => partsOf(s.step.build)), D = days(all), rows = ladderRows(), rowParts = rows.flatMap((r) => partsOf(r.r.build)), mem = memoryPair(32);
  const pct = (b: Build, names: string[]) => onPriceDay(() => { const l = moneyOf(partsOf(b)), sum = l.reduce((a, s) => a + s.usd, 0); return Math.round((l.filter((s) => names.includes(s.name)).reduce((a, s) => a + s.usd, 0) / sum) * 100); });
  const six = Math.max(0, ...rows.filter((r) => resolve(r.r.build, cat).cpu!.specs.cores <= 6).map((r) => r.usd));
  const card = S.map((s) => pct(s.step.build, ["Graphics card"])), memo = pct(S[0].step.build, ["Memory", "Storage"]);
  return article({
    path: COST_PATH, title: "What does a gaming PC cost? Real prices, with dates", h1: "What does a gaming PC cost?", nav: "guides", crumbs: [["Guides", "/guides/"]], updated: "2026-12-29", main: "wide",
    description: "Where a new gaming PC starts for 1080p, 1440p and 4K, what each budget from $900 to $2,500 buys, and where the money goes. From shop prices with their dates.",
    lead: whileFresh(D, `A new one you build yourself starts at about ${about(S[0].step.total)} for 1080p, ${about(S[1].step.total)} for 1440p and ${about(S[2].step.total)} for 4K. Windows, a monitor and a keyboard come on top.`, "It depends on your screen: 1080p is the cheapest, 1440p costs clearly more and 4K the most. Windows, a monitor and a keyboard come on top."),
    top: `${whileFresh(D, `These are sums of real shop prices, read ${readOn(all)}. Each PC is the cheapest complete one in our list that new games run smoothly on at that resolution.`, "Our shop prices are more than two weeks old, so we show no sums today. The builder shows what we have.", "p")}<p class="acts"><a class="btn primary" href="/builder/#guide">Build one for my budget</a></p>`,
    side: whileFresh(D, moneyBars(S.map((s) => ({ name: s.name, parts: partsOf(s.step.build) })), "The cheapest PC for each resolution, and where its money goes."), "", "div"),
    body: `${rows.length ? whileFresh(days(rowParts), `<h2>What each budget buys</h2>
    <table class="mini wide"><thead><tr><th>Budget</th><th>Graphics card</th><th>Processor</th><th>Memory</th><th>Storage</th><th>New games are</th><th>The parts</th></tr></thead><tbody>${rows.map(({ usd, r }) => { const x = resolve(r.build, cat), f = x.gpu && speedOf(x.gpu); return `<tr><th>${formatMoney(usd)}</th><td>${esc(chipName(x.gpu!))}</td><td>${esc(cpuName(x.cpu!))}</td><td>${x.ram!.part.specs.capacity_gb} GB ${x.ram!.part.specs.type}</td><td>${size(x.storage[0].specs.capacity_gb)}</td><td>${f ? f.short.replace("Smooth", "smooth") : "Not tested"}</td><td><a href="${BUDGETS.some((b) => b.usd === usd) ? budgetPath(usd) : `/builder/${guideHash({ use: usd >= 1800 ? "gaming-4k" : usd >= 1450 ? "gaming-1440" : "gaming-1080", budget: usd })}`}">${about(r.totalUsd)}</a></td></tr>`; }).join("")}</tbody></table>
    <p class="note">Picked by the builder from prices read ${readOn(rowParts)}. "Smooth" means over 60 frames a second on average at the highest settings, without ray tracing, in Tom's Hardware's tests of that graphics chip.</p>`, "", "div") : ""}
    <h2>Where the money goes</h2>
    <ul>
      <li><b>The graphics card is the biggest part of it.</b> ${whileFresh(D, `In these three PCs it's ${Math.min(...card)}% to ${Math.max(...card)}% of the price.`)} It also decides how games run, so that's as it should be.</li>
      <li><b>Memory and storage cost more than people expect.</b> ${whileFresh(D, `In the 1080p PC they are ${memo}% of the price.`)}${mem ? ` ${whileFresh(days(mem), `32 GB of DDR5 costs ${about(shownPrice(mem[1])!)} at the least in our list, and 32 GB of DDR4 ${about(shownPrice(mem[0])!)}.`)}` : ""} <a href="/guides/ddr4-vs-ddr5/">DDR4 or DDR5?</a></li>
      ${six ? `<li><b>The processor matters less than you'd think.</b> Even with ${formatMoney(six)} to spend the builder picks one with six cores and puts the rest into the graphics card.</li>` : ""}
      <li><b>Nobody sees a dear motherboard in a game.</b> Buy the size, the slots and the Wi-Fi you need, and stop there.</li>
    </ul>
    <h2>What comes on top</h2>
    <ul>
      <li><b>Windows.</b> You can install it first and buy the licence later; until then some settings are locked. The price is on <a href="https://www.microsoft.com/en-us/d/windows-11-home/dg7gmgf0krt0" rel="noopener">Microsoft's own page</a>.</li>
      <li><b>A monitor.</b> Buy it together with the graphics card in mind: a 1440p card on an old 1080p screen is wasted money. <a href="/guides/monitor-refresh-rate/">Monitors and refresh rates</a></li>
      <li><b>A keyboard, a mouse and a headset.</b> Any that work are fine to start with.</li>
    </ul>
    <h2>How to spend less</h2>
    <ul>
      <li>Keep parts from your old PC: an SSD, a case, sometimes the power supply. <a href="${UNDER_PATH}">A gaming PC for under $800</a></li>
      <li>Start with 1 TB of storage and add a drive later. It's the easiest upgrade there is.</li>
      <li>Skip coloured lights, glass on three sides and a liquid cooler. Games don't notice.</li>
    </ul>`,
    next: [...BUDGETS.map((b) => [`A gaming PC for ${formatMoney(b.usd)}`, budgetPath(b.usd)] as [string, string]), ["Under $800", UNDER_PATH], ["Seven starter builds", "/builds/"], ["First PC checklist", "/guides/first-pc-build-checklist/"]],
  });
}
