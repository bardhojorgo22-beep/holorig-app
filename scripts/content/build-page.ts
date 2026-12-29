/** The starter builds: a page each with the reason for every part, and /builds/ where src/pages/builds.ts adds the 3D view. */
import { buildPicture } from "../../src/logic/pictures";
import { partName, resolve } from "../../src/logic/catalog";
import { guideHash, type UseCase } from "../../src/logic/guide-link";
import { foundersNote } from "../../src/logic/founders";
import { unconfirmedOn } from "../../src/logic/price-note";
import { defaultPriceProvider, formatDate, formatMoney, NO_PRICE, priceBasis, priceBuild, shownPrice, wholeTotal } from "../../src/logic/prices";
import { PRESETS, type Preset } from "../../src/logic/presets";
import { buildHash } from "../../src/logic/share";
import type { Category, Part } from "../../src/logic/types";
import { CATEGORY_INFO } from "../../src/ui/describe";
import { BUILD_PAGES, buildWords } from "./builds";
import { chipName, cpuName } from "../../src/logic/wizard-text";
import { sheet } from "./article";
import { BUDGETS, budgetPath, COST_PATH, UNDER_PATH, fits, moneySide, partRow } from "./budget-pages";
import { GUIDES } from "./guides";
import { cat, crumbs, esc, page, SITE, whileFresh } from "./kit";

const IDS = (p: Preset) => [p.build.cpu, p.build.gpu, p.build.motherboard, p.build.ram?.id, ...p.build.storage, p.build.cooler, p.build.psu, p.build.case, p.build.fan?.id].filter((x): x is string => !!x);
export const buildParts = (p: Preset): Part[] => IDS(p).map((id) => cat.get(id)!);

const NO_TOTAL = "Some parts have no current price, so there's no total today. The parts are still right.";
const sum = (p: Preset) => priceBuild(resolve(p.build, cat), defaultPriceProvider);
/** The sum with its shops and dates, only while every part has a current price: it hides itself in time. */
function buildTotal(p: Preset): string {
  const s = sum(p), total = wholeTotal(s);
  if (total === null) return `<p class="price-row">${NO_TOTAL}</p>`;
  return `<p class="price-row" data-checked="${s.oldestChecked}" data-stale="${NO_TOTAL}"><b>${total}</b> for the parts. Prices from ${esc(priceBasis(s))}. Not live, and without Windows, a monitor or a keyboard.</p>${restsOn(p)}`;
}
/**
 * What the total rests on: NVIDIA's own card at list price (src/logic/founders.ts), or a price somebody tried to confirm
 * again and couldn't.
 */
function restsOn(p: Preset): string {
  const n = foundersNote(p.build, cat);
  const other = buildParts(p).filter((x) => x.id !== n?.gpu.id && shownPrice(x) !== null && unconfirmedOn(x));
  const say = [...(n ? [n.long] : []), ...other.map((x) => `We tried to confirm the ${formatMoney(shownPrice(x)!)} for the ${partName(x)} on ${formatDate(unconfirmedOn(x)!)} and couldn't.`)];
  return say.length ? whileFresh([n?.checked, ...other.map((x) => x.price_checked)].filter((d): d is string => !!d), esc(say.join(" ")), "", "p").replace("<p ", '<p class="note rests" ') : "";
}

/** "1440p gaming PC build: RTX 5070 + Ryzen 7 7800X3D": the two parts people search for, never a price (it would have no date). */
export const buildH1 = (p: Preset): string => { const rb = resolve(p.build, cat); return `${BUILD_PAGES[p.id].title}: ${chipName(rb.gpu!)} + ${cpuName(rb.cpu!).replace(/^Core Ultra/, "Ultra")}`; };
export const buildTitle = (p: Preset): string => [`${buildH1(p)} | HoloRig`, buildH1(p), `${BUILD_PAGES[p.id].title}: ${chipName(resolve(p.build, cat).gpu!)}`, BUILD_PAGES[p.id].title].find((t) => t.length <= 60)!;

export function buildPage(p: Preset): string {
  const c = buildWords(p), parts = buildParts(p), rb = resolve(p.build, cat);
  const open = `/builder/${buildHash(p.build)}`, seen = new Set<Category>();
  const rows = parts.map((x) => { const first = !seen.has(x.category); seen.add(x.category); return partRow(x, x.category, first ? c.why[x.category] ?? "" : ""); }).join("");
  const li = (l: string[]) => `<ul>${l.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
  const path = `/builds/${p.id}/`, img = buildPicture(p.id), alt = `The ${p.label} build drawn in 3D: ${partName(rb.case!)} with a ${partName(rb.gpu!)}`;
  return page({
    path, title: buildTitle(p), description: c.description, nav: "builds", image: img, imageAlt: alt, main: "wide",
    body: `<nav class="crumbs" aria-label="Breadcrumb"><a href="/builds/">Builds</a></nav>
    <h1>${esc(buildH1(p)).replace(/(RTX|RX|Arc|Ryzen \d|Ultra \d) /g, "$1&nbsp;")}</h1>
    ${sheet(esc(c.lead), {
      side: `<a class="bp-img" href="${open}"><img src="${img}" width="1200" height="630" alt="${esc(alt)}" fetchpriority="high"></a>
    ${buildTotal(p)}
    <p class="acts"><a class="btn primary" href="${open}">Open it in 3D</a> <a class="btn" href="/builder/${guideHash({ use: USE_OF[p.id] })}">Change the budget</a></p>
    ${moneySide(p.build)}`,
      main: `<div class="bp-two"><div><h2 class="first">Good for</h2>${li(c.goodFor)}</div><div><h2 class="first">Not for</h2>${li(c.notFor)}</div></div>
    <h2>The parts, and why</h2>
    <ul class="bp-list">${rows}</ul>
    ${fits(p.build)}
    <h2>What to change first</h2>${li(c.change)}
    <h2>When you build it</h2><ul>${c.tips.map((t) => `<li>${esc(t)}</li>`).join("")}${rb.gpu!.specs.chip_maker === "Intel" ? `<li>${ARC_TIP}</li>` : ""}</ul>
    <p class="note">Parts last chosen on ${formatDate(p.checked)}. We don't quote frame rates, because we haven't measured any. The 3D view shows sizes and layout. Colours and looks are generic, not the exact products.</p>`,
    })}
    <h2>Read next</h2>
    <p class="pills">${c.guides.map((s) => { const g = GUIDES.find((x) => x.slug === s)!; return `<a href="/guides/${g.slug}/">${esc(g.title)}</a>`; }).join("")}</p>
    <h2>Other builds</h2>
    <p class="pills">${[...BUDGETS.map((b) => [`Under ${formatMoney(b.usd)}`, budgetPath(b.usd)]), ...PRESETS.filter((x) => x.id !== p.id).map((x) => [x.label, `/builds/${x.id}/`])].map(([t, h]) => `<a href="${h}">${esc(t)}</a>`).join("")}</p>`,
    jsonld: [
      crumbs([["Builds", "/builds/"], [c.title, path]]),
      { "@context": "https://schema.org", "@type": "ItemList", name: c.title, description: c.description, image: `${SITE}${img}`, numberOfItems: parts.length, itemListElement: parts.map((x, i) => ({ "@type": "ListItem", position: i + 1, name: partName(x), url: `${SITE}/parts/${x.id}/` })) },
    ],
  });
}
/** What Intel says about its own cards: https://www.intel.com/content/www/us/en/support/articles/000091128/ */
const ARC_TIP = 'Turn on <a href="https://www.intel.com/content/www/us/en/support/articles/000091128/graphics/intel-arc-dedicated-graphics-family.html" rel="nofollow noopener">Resizable BAR</a> in the BIOS. Intel says its cards need it for their best speed. It may be called Re-Size BAR Support or Smart Access Memory, and new boards usually have it on.';
/** The question "Build for me" starts from when somebody wants this build for another budget. */
const USE_OF: Record<Preset["id"], UseCase> = { budget: "gaming-1080", "1080p": "gaming-1080", "1440p": "gaming-1440", "4k": "gaming-4k", workstation: "editing", sff: "gaming-1440", "sff-value": "gaming-1080" };

/** The 3D view opens with this one (the home page's PC). */
const FIRST: Preset["id"] = "1440p";
/**
 * One PC on a stage and a row of seven to choose from. All seven sets of details are in the HTML, and the links with
 * their descriptions are plain text under it: the page works without a script, src/pages/builds.ts adds the live 3D.
 */
export function buildsIndex(): string {
  const row = PRESETS.map((p) => {
    const parts = buildParts(p), c = parts.find((x) => x.category === "case")!, price = sum(p);
    return { p, parts, case: c, total: wholeTotal(price), price, order: parts.reduce((a, x) => a + (x.price_usd ?? 0), 0), alt: `The ${p.label} build drawn in 3D: ${partName(c)} with a ${partName(parts.find((x) => x.category === "gpu")!)}` };
  }).sort((a, b) => a.order - b.order);
  const first = row.find((b) => b.p.id === FIRST)!, old = NO_PRICE;
  const tab = (b: (typeof row)[number]) => `<button type="button" role="tab" id="tab-${b.p.id}" data-build="${b.p.id}" aria-controls="build-${b.p.id}" aria-selected="${b === first}"${b === first ? "" : ' tabindex="-1"'}>${esc(b.p.label)}${b.total ? `<small data-checked="${b.price.oldestChecked}" data-stale="${old}">${formatMoney(Math.round(b.price.total))}</small>` : `<small>${old}</small>`}</button>`;
  const details = (b: (typeof row)[number]) => `<div class="show-panel" role="tabpanel" id="build-${b.p.id}" aria-labelledby="tab-${b.p.id}" data-case="${/black/i.test(b.case.model) ? "black" : "white"}" data-alt="${esc(b.alt)}"${b === first ? "" : " hidden"}>
          <h2>${esc(b.p.label)}</h2>
          <p class="for">${esc(buildWords(b.p).goodFor[0])}</p>
          ${b.total ? `<p class="cost" data-checked="${b.price.oldestChecked}" data-stale="${NO_TOTAL}"><b>${b.total}</b> for the parts. Prices from ${esc(priceBasis(b.price))}. Without Windows or a monitor.</p>${restsOn(b.p)}` : `<p class="cost">${NO_TOTAL}</p>`}
          <p class="acts"><a class="btn primary" href="/builder/${buildHash(b.p.build)}">Open in builder</a><a href="/builds/${b.p.id}/">Why these parts</a></p>
          <ul>${b.parts.map((x) => `<li><button type="button" class="pt" data-cat="${x.category}" aria-pressed="false" disabled><span>${esc(CATEGORY_INFO[x.category].label)} </span>${esc(partName(x))}</button></li>`).join("")}</ul>
        </div>`;
  return page({
    path: "/builds/", title: "PC builds for gaming and creators, explained | HoloRig", nav: "builds", script: "/src/pages/builds.ts", main: "builds",
    description: "Seven complete PC builds for different budgets, from a first gaming PC to 4K and video editing. Every part explained, checked for fit and shown in 3D.",
    body: `<noscript><style>.show-pick{display:none}</style></noscript>
    <section class="show theme-dark" aria-label="The builds in 3D">
      <div class="show-words" id="show-words"><h1>Seven PC builds</h1><p class="lead">Seven complete PCs, each checked for fit. Every page says why each part is there, who the build is wrong for and what to change first.</p></div>
      <div class="show-stage" id="show-stage">
        <img id="show-pic" src="${buildPicture(FIRST)}" width="1200" height="630" fetchpriority="high" alt="${esc(first.alt)}">
        <div class="show-canvas" id="show-canvas"></div>
        <canvas class="show-ghost" id="show-ghost" aria-hidden="true" hidden></canvas>
        <p class="show-spot" id="show-spot" role="status" hidden></p>
        <div class="show-tools"><button type="button" class="btn" id="show-explode" aria-pressed="false" hidden>Explode</button><p id="show-hint" hidden>Drag to turn it</p><p id="show-note" hidden></p></div>
      </div>
      <div class="show-pick" id="show-pick" role="tablist" aria-label="Choose a build, cheapest first">${row.map(tab).join("")}</div>
      <div class="show-panels" id="show-panels">${row.map(details).join("\n        ")}</div>
    </section>
    <div class="builds-list">
      <h2>What each build is for</h2>
      <ul>${PRESETS.map((p) => `<li><a href="/builds/${p.id}/">${esc(BUILD_PAGES[p.id].title)}</a><span>${esc(p.blurb)}</span></li>`).join("")}</ul>
      <h2>By budget</h2>
      <ul>${[...BUDGETS.map((b) => [budgetPath(b.usd), `A gaming PC for under ${formatMoney(b.usd)}`, "The best the builder finds for the money, with the reason for every part."]), [UNDER_PATH, "A gaming PC for under $800", "What new parts cost at the least, and the parts worth keeping."], [COST_PATH, "What does a gaming PC cost?", "What each budget buys, and where the money goes."]].map(([h, t, d]) => `<li><a href="${h}">${esc(t)}</a><span>${esc(d)}</span></li>`).join("")}</ul>
      <p>None of these quite right? <a href="/builder/">Open the builder</a> and press <strong>Build for me</strong>: it picks parts for your budget. The 3D view shows sizes and layout. Colours and looks are generic, not the exact products.</p>
    </div>`,
    jsonld: [{ "@context": "https://schema.org", "@type": "ItemList", itemListElement: PRESETS.map((p, i) => ({ "@type": "ListItem", position: i + 1, name: BUILD_PAGES[p.id].title, url: `${SITE}/builds/${p.id}/` })) }],
  });
}
