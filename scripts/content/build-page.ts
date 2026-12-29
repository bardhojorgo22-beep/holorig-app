/** The starter builds: a page each with the reason for every part, and /builds/ where src/pages/builds.ts adds the 3D view. */
import { buildPicture } from "../../src/logic/pictures";
import { partName, resolve } from "../../src/logic/catalog";
import { evaluate } from "../../src/logic/compat";
import { foundersNote } from "../../src/logic/founders";
import { formatDate, formatMoney, shownPrice } from "../../src/logic/prices";
import { PRESETS, type Preset } from "../../src/logic/presets";
import { buildHash } from "../../src/logic/share";
import type { Category, Part } from "../../src/logic/types";
import { CATEGORY_INFO } from "../../src/ui/describe";
import { BUILD_PAGES } from "./builds";
import { GUIDES } from "./guides";
import { cat, crumbs, esc, page, SITE, whileFresh } from "./kit";

const IDS = (p: Preset) => [p.build.cpu, p.build.gpu, p.build.motherboard, p.build.ram?.id, ...p.build.storage, p.build.cooler, p.build.psu, p.build.case, p.build.fan?.id].filter((x): x is string => !!x);
export const buildParts = (p: Preset): Part[] => IDS(p).map((id) => cat.get(id)!);
const RECHECK = "being rechecked";

/** The sum, only while every part has a current price. It carries the oldest check date, so it hides itself in time. */
function buildTotal(p: Preset): string {
  const list = buildParts(p), prices = list.map((x) => shownPrice(x));
  if (prices.some((v) => v === null)) return `<p class="price-row">Some prices are being rechecked, so there's no total today. The parts are still right.</p>`;
  const oldest = list.map((x) => x.price_checked!).sort()[0];
  return `<p class="price-row" data-checked="${oldest}" data-stale="Some prices are being rechecked, so there's no total today. The parts are still right."><b>${formatMoney(prices.reduce<number>((a, b) => a + b!, 0))}</b> for the parts, at prices checked since ${formatDate(oldest)}. Not live prices, and without Windows, a monitor or a keyboard.</p>` + foundersLine(p);
}
/** What the total rests on, when it uses NVIDIA's own card at list price (src/logic/founders.ts). */
function foundersLine(p: Preset): string {
  const n = foundersNote(p.build, cat);
  return n ? whileFresh([n.checked], esc(n.long), "", "p").replace("<p ", '<p class="note rests" ') : "";
}

export function buildPage(p: Preset): string {
  const c = BUILD_PAGES[p.id], parts = buildParts(p), ev = evaluate(p.build, cat), rb = resolve(p.build, cat);
  const open = `/builder/${buildHash(p.build)}`;
  const seen = new Set<Category>();
  const rows = parts.map((x) => {
    const v = shownPrice(x), first = !seen.has(x.category);
    seen.add(x.category);
    return `<li><div class="bp-h"><span class="bp-c">${esc(CATEGORY_INFO[x.category].label)}</span><a href="/parts/${x.id}/">${esc(partName(x))}</a><b class="bp-p"${v === null ? "" : ` data-checked="${x.price_checked}" data-stale="${RECHECK}"`}>${v === null ? RECHECK : formatMoney(v)}</b></div>${first && c.why[x.category] ? `<p>${esc(c.why[x.category])}</p>` : ""}</li>`;
  }).join("");
  const li = (l: string[]) => `<ul>${l.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
  const notes = ev.issues.filter((i) => i.severity === "warning").map((i) => i.message);
  const w = ev.power;
  const path = `/builds/${p.id}/`, img = buildPicture(p.id), alt = `The ${p.label} build drawn in 3D: ${partName(rb.case!)} with a ${partName(rb.gpu!)}`;
  return page({
    path, title: `${c.title} | HoloRig`, description: c.description, nav: "builds", image: img, imageAlt: alt,
    body: `<nav class="crumbs" aria-label="Breadcrumb"><a href="/builds/">Builds</a></nav>
    <h1>${esc(c.title)}</h1>
    <p class="lead">${esc(c.lead)}</p>
    <a class="bp-img" href="${open}"><img src="${img}" width="1200" height="630" alt="${esc(alt)}"></a>
    <p class="note">The 3D view shows sizes and layout. Colours and looks are generic, not the exact products.</p>
    <p><a class="btn primary" href="${open}">Open this build in 3D</a></p>
    ${buildTotal(p)}
    <div class="bp-two"><div><h2>Good for</h2>${li(c.goodFor)}</div><div><h2>Not for</h2>${li(c.notFor)}</div></div>
    <h2>The parts, and why</h2>
    <ul class="bp-list">${rows}</ul>
    <h2>Does it all fit?</h2>
    <p>Yes. Our checker finds ${notes.length ? `no errors in this build, and one thing to look at:` : "no errors or warnings in this build."}</p>
    ${notes.length ? li(notes) : ""}
    <p>It can draw about <strong>${w.loadW} W</strong> at full load. We recommend a power supply of at least ${w.recommendedW} W, and this one is ${rb.psu!.specs.wattage_w} W. <a href="/guides/how-much-psu-do-i-need/">How we work that out</a>.</p>
    <h2>What to change first</h2>${li(c.change)}
    <h2>When you build it</h2>${li(c.tips)}
    <h2>Read next</h2>
    <ul>${c.guides.map((s) => { const g = GUIDES.find((x) => x.slug === s)!; return `<li><a href="/guides/${g.slug}/">${esc(g.title)}</a></li>`; }).join("")}</ul>
    <h2>Other builds</h2>
    <ul>${PRESETS.filter((x) => x.id !== p.id).map((x) => `<li><a href="/builds/${x.id}/">${esc(BUILD_PAGES[x.id].title)}</a></li>`).join("")}</ul>
    <p class="note">Parts last chosen on ${formatDate(p.checked)}. We don't quote frame rates, because we haven't measured any.</p>`,
    jsonld: [
      crumbs([["Builds", "/builds/"], [c.title, path]]),
      { "@context": "https://schema.org", "@type": "ItemList", name: c.title, description: c.description, image: `${SITE}${img}`, numberOfItems: parts.length, itemListElement: parts.map((x, i) => ({ "@type": "ListItem", position: i + 1, name: partName(x), url: `${SITE}/parts/${x.id}/` })) },
    ],
  });
}

/** The 3D view opens with this one (the home page's PC). */
const FIRST: Preset["id"] = "1440p";
/**
 * One PC on a stage and a row of seven to choose from. All seven sets of details are in the HTML, and the links with
 * their descriptions are plain text under it: the page works without a script, src/pages/builds.ts adds the live 3D.
 */
export function buildsIndex(): string {
  const sum = (p: Preset) => buildParts(p).reduce((a, x) => a + (x.price_usd ?? 0), 0);
  const row = PRESETS.map((p) => {
    const parts = buildParts(p), c = parts.find((x) => x.category === "case")!;
    const priced = parts.every((x) => shownPrice(x) !== null), oldest = parts.map((x) => x.price_checked ?? "").sort()[0];
    return { p, parts, case: c, priced, oldest, total: sum(p), alt: `The ${p.label} build drawn in 3D: ${partName(c)} with a ${partName(parts.find((x) => x.category === "gpu")!)}` };
  }).sort((a, b) => a.total - b.total);
  const first = row.find((b) => b.p.id === FIRST)!, old = "Price being rechecked";
  const tab = (b: (typeof row)[number]) => `<button type="button" role="tab" id="tab-${b.p.id}" data-build="${b.p.id}" aria-controls="build-${b.p.id}" aria-selected="${b === first}"${b === first ? "" : ' tabindex="-1"'}>${esc(b.p.label)}${b.priced ? `<small data-checked="${b.oldest}" data-stale="${old}">${formatMoney(Math.round(b.total))}</small>` : `<small>${old}</small>`}</button>`;
  const details = (b: (typeof row)[number]) => `<div class="show-panel" role="tabpanel" id="build-${b.p.id}" aria-labelledby="tab-${b.p.id}" data-case="${/black/i.test(b.case.model) ? "black" : "white"}" data-alt="${esc(b.alt)}"${b === first ? "" : " hidden"}>
          <h2>${esc(b.p.label)}</h2>
          <p class="for">${esc(BUILD_PAGES[b.p.id].goodFor[0])}</p>
          ${b.priced ? `<p class="cost" data-checked="${b.oldest}" data-stale="Some prices are being rechecked, so there's no total today."><b>${formatMoney(b.total)}</b> for the parts, checked since ${formatDate(b.oldest)}. Without Windows or a monitor.</p>` : `<p class="cost">Some prices are being rechecked, so there's no total today.</p>`}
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
      <p>None of these quite right? <a href="/builder/">Open the builder</a> and press <strong>Build for me</strong>: it picks parts for your budget. The 3D view shows sizes and layout. Colours and looks are generic, not the exact products.</p>
    </div>`,
    jsonld: [{ "@context": "https://schema.org", "@type": "ItemList", itemListElement: PRESETS.map((p, i) => ({ "@type": "ListItem", position: i + 1, name: BUILD_PAGES[p.id].title, url: `${SITE}/builds/${p.id}/` })) }],
  });
}
