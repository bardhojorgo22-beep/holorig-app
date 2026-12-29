/**
 * The parts of the home page that come from the data: starter build cards, what a budget gets, a real clash and dated
 * prices. Written into index.html at build time (%HOME_...%, see facts.ts and vite.config.ts), so the page says all of
 * it without a script and without downloading the parts list. Whatever rests on a price hides itself in time (kit.ts).
 */
import { partName, resolve } from "../../src/logic/catalog";
import { evaluate, withPart } from "../../src/logic/compat";
import { foundersNote } from "../../src/logic/founders";
import { GUIDE_USES } from "../../src/logic/guide-link";
import { presetBuild, PRESETS } from "../../src/logic/presets";
import { defaultPriceProvider, formatDate, formatMoney, priceBasis, priceBuild, shownPrice, STALE_DAYS, storeName, wholeTotal } from "../../src/logic/prices";
import type { Build, Part } from "../../src/logic/types";
import { ladder } from "../../src/logic/wizard";
import { chipName, cpuName, gets, size } from "../../src/logic/wizard-text";
import { CATEGORY_INFO } from "../../src/ui/describe";
import { cat, esc, STALE_SCRIPT, whileFresh } from "./kit";

const partsOf = (b: Build): Part[] => { const r = resolve(b, cat); return [r.cpu, r.cooler, r.motherboard, r.ram?.part, r.gpu, ...r.storage, r.psu, r.case, r.fan?.part].filter((p) => !!p) as Part[]; };
/** "RTX 5070, Ryzen 7 7800X3D, 32 GB of memory, 2 TB of storage". */
const inside = (b: Build): string => {
  const r = resolve(b, cat), gb = r.storage.reduce((t, d) => t + d.specs.capacity_gb, 0);
  return [r.gpu && chipName(r.gpu), r.cpu && cpuName(r.cpu), r.ram && `${r.ram.part.specs.capacity_gb * r.ram.qty} GB of memory`, gb && `${size(gb)} of storage`].filter(Boolean).join(", ");
};

/** A card per starter build, cheapest first, and one that asks what you need. */
function builds(): string {
  const all = PRESETS.map((p) => { const build = presetBuild(p, cat) ?? p.build, sum = priceBuild(resolve(build, cat), defaultPriceProvider); return { p, build, sum, total: wholeTotal(sum) }; })
    .sort((a, b) => a.sum.total - b.sum.total);
  return all.map(({ p, build, sum, total }) => {
    const own = foundersNote(build, cat);
    const cost = total ? whileFresh([sum.oldestChecked!], `<b>${total}</b> <small>${esc(priceBasis(sum, 1))}</small>`, "<small>Some prices are out of date, so there's no total today.</small>", "p") : "<p><small>Some prices are out of date, so there's no total today.</small></p>";
    return `<li class="hb"><img src="/home-img/${p.id}.webp" width="640" height="336" loading="lazy" decoding="async" alt="">
        <div><h3><a href="/builds/${p.id}/">${esc(p.label)}</a></h3>
        <p class="hb-in">${esc(inside(build))}</p>
        <div class="hb-cost">${cost}${own && total ? whileFresh([own.checked], esc(own.short), "", "p").replace("<p ", '<p class="hb-own" ') : ""}</div>
        <a class="hb-3d" href="/builder/#preset=${p.id}" aria-label="Open ${esc(p.label)} in 3D">Open in 3D</a></div></li>`;
  }).join("\n      ");
}

/**
 * What a budget gets for each use: the steps of the same ladder "Build for me" climbs, each with the last day all its
 * prices count. The first screen shows it next to the budget, before anything else is downloaded.
 */
function budgets(): string {
  const last = (p: Part) => new Date(Date.parse(p.price_checked!) + STALE_DAYS * 864e5).toISOString().slice(0, 10);
  const uses = Object.fromEntries(GUIDE_USES.map((u) => [u, ladder(u, cat).map((s) => [s.total, partsOf(s.build).map(last).sort()[0], gets(s.build, cat, u)[0], inside(s.build)])]));
  return JSON.stringify(uses).replace(/</g, "\\u003c");
}

/** A real answer of the checker: the small starter build with a card that is too long for its case. */
const CLASH = { preset: "sff", gpu: "msi-geforce-rtx-5070-ti-16g-gaming-trio-oc" } as const;
function clash(): string {
  const base = PRESETS.find((p) => p.id === CLASH.preset)!.build, b = withPart(base, "gpu", CLASH.gpu), r = resolve(b, cat);
  const i = evaluate(b, cat).issues.find((x) => x.code === "CASE-GPU-LEN" && x.severity === "error");
  if (!i) throw new Error("home page: the example for the checks no longer clashes. Pick another in scripts/content/home.ts");
  return `<div class="say"><p class="say-t">${esc(i.title)}</p><p>${esc(i.message)}</p><p><b>What to do:</b> ${esc(i.howTo)}</p></div>
          <p class="say-from">What the checker says about the ${esc(partName(r.gpu!))} in the ${esc(partName(r.case!))}.</p>`;
}

/** Three parts of a starter build with what they cost, where and when. */
function prices(): string {
  const b = presetBuild(PRESETS.find((p) => p.id === "1080p")!, cat)!, r = resolve(b, cat);
  return [r.gpu, r.cpu, r.storage[0]].filter((p): p is Part<"gpu"> | Part<"cpu"> | Part<"storage"> => !!p && shownPrice(p) !== null).map((p) =>
    `<li><span><small>${esc(CATEGORY_INFO[p.category].label)}</small>${esc(partName(p))}</span>${whileFresh([p.price_checked!], `<b>${formatMoney(shownPrice(p)!)}</b><small>${esc(storeName(p))}, ${formatDate(p.price_checked!)}</small>`, "<small>No current price</small>")}</li>`).join("\n            ");
}

export const homeFacts = (): Record<string, string> => ({ HOME_BUILDS: builds(), HOME_BUDGETS: budgets(), HOME_CLASH: clash(), HOME_PRICES: prices(), STALE_SCRIPT });
/** The build in the picture next to the clash, for scripts/home-shots.mjs. */
export const CLASH_LINK = CLASH;
