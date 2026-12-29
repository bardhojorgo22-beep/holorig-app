/**
 * Generates the static content pages at build time (run with vite-node, before `vite build`):
 *   parts/index.html, parts/<id>/index.html   one page per part in data/parts
 *   guides/index.html, guides/<slug>/index.html   the beginner guides
 *   builds/index.html, builds/<id>/index.html   the starter builds, with the reason for every part
 *   404.html   what a host shows for an address that does not exist
 * The output folders are generated (git-ignored); vite.config.ts picks every page up as a build input
 * and lists it in sitemap.xml.
 */
import { buildPicture } from "../src/logic/pictures";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { partName, resolve } from "../src/logic/catalog";
import { formatDate, formatMoney, listingUrl, partLinks, shownPrice } from "../src/logic/prices";
import { reportSpecUrl } from "../src/ui/report";
import { speedOf } from "../src/logic/speed";
import { CATEGORY_INFO, specLines } from "../src/ui/describe";
import { CATEGORIES, type Category, type Part } from "../src/logic/types";
import { GUIDES } from "./content/guides";
import { BUILD_PAGES } from "./content/builds";
import { PRESETS, type Preset } from "../src/logic/presets";
import { evaluate } from "../src/logic/compat";
import { buildHash } from "../src/logic/share";
import { foundersNote } from "../src/logic/founders";
import { cat, crumbs, esc, page, priceBlock, SITE, whileFresh } from "./content/kit";
import { facts } from "./content/facts";
import { forShops, shopPage, SHOPS } from "./content/shops";

const ROOT = join(import.meta.dirname, "..");

/** Parts someone still sells. The others keep their page for old links (noindex), so nothing links there. */
const SOLD = <C extends Category>(c: C) => cat.list(c).filter((p) => !p.discontinued);
/** Short "works with" notes from the catalog itself. */
function worksWith(p: Part): string {
  const s = p.specs as Record<string, any>;
  const link = (q: Part) => `<a href="/parts/${q.id}/">${esc(partName(q))}</a>`;
  const few = (list: Part[], n = 8) => list.slice(0, n).map((q) => `<li>${link(q)}</li>`).join("") + (list.length > n ? `<li>…and ${list.length - n} more in the builder</li>` : "");
  switch (p.category) {
    case "cpu": {
      const boards = SOLD("motherboard").filter((b) => b.specs.socket === s.socket);
      return `<h2>Motherboards for this CPU</h2><p>It uses the <strong>${esc(s.socket)}</strong> socket. ${boards.length} board${boards.length === 1 ? "" : "s"} in our list ${boards.length === 1 ? "has" : "have"} it (the builder also checks the BIOS):</p><ul>${few(boards)}</ul>`;
    }
    case "motherboard": {
      const cpus = SOLD("cpu").filter((c) => c.specs.socket === s.socket);
      const ram = SOLD("ram").filter((r) => r.specs.type === s.memory_type);
      return `<h2>What works with this board</h2><p>Socket <strong>${esc(s.socket)}</strong>, <strong>${esc(s.memory_type)}</strong> memory. ${cpus.length} CPUs and ${ram.length} memory kits in our list match.</p><ul>${few(cpus, 6)}</ul>`;
    }
    case "ram": {
      const boards = SOLD("motherboard").filter((b) => b.specs.memory_type === s.type);
      return `<h2>Boards that take this memory</h2><p>This is <strong>${esc(s.type)}</strong> memory: it only fits ${esc(s.type)} boards (${boards.length} in our list).</p><ul>${few(boards, 6)}</ul>`;
    }
    case "gpu": {
      if (s.length_mm == null) return "";
      const cases = SOLD("case").filter((c) => c.specs.max_gpu_length_mm != null);
      const fit = cases.filter((c) => c.specs.max_gpu_length_mm! >= s.length_mm);
      return `<h2>Cases it fits</h2><p>At <strong>${s.length_mm} mm</strong> long, it fits ${fit.length} of the ${cases.length} cases in our list by length. The builder also counts the slots it covers.</p>`;
    }
    case "cooler": {
      return s.supported_sockets?.length ? `<h2>Sockets</h2><p>Mounting hardware for: ${s.supported_sockets.map(esc).join(", ")}.</p>` : "";
    }
    case "case": {
      const gpus = SOLD("gpu").filter((g) => g.specs.length_mm != null);
      const fit = s.max_gpu_length_mm ? gpus.filter((g) => g.specs.length_mm! <= s.max_gpu_length_mm) : [];
      return s.max_gpu_length_mm ? `<h2>Graphics cards that fit</h2><p>Up to <strong>${s.max_gpu_length_mm} mm</strong> long: ${fit.length} of the ${gpus.length} cards in our list fit by length.</p>` : "";
    }
    default:
      return "";
  }
}

const shortUrl = (u: string) => {
  const x = new URL(u);
  const path = x.pathname.replace(/\/$/, "");
  return x.hostname.replace(/^www\./, "") + (path.length > 44 ? path.slice(0, 42) + "…" : path);
};

/** A blank is a blank: "not stated" and "unverified" next to each other read like a contradiction. */
const NOT_STATED = /^(Not stated|Not published|Slots not stated|\? \/ \?)$/;
function partPage(p: Part): string {
  const name = partName(p);
  const info = CATEGORY_INFO[p.category];
  const lines = specLines(p);
  const dims = p.dimensions ?? {};
  // sizes the table above already has (a card's length, thickness and height; a case's outside size) aren't repeated
  const told = lines.map((l) => l.value).join(" ");
  const dimRows = Object.entries(dims).filter(([, v]) => v != null && !new RegExp(`(^|[^\\d.])${v}( |$)`).test(told)).map(([k, v]) => `<tr><th>${esc(k.replace(/_mm$/, "").replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()))}</th><td>${v} mm</td></tr>`).join("");
  const marked = lines.filter((l) => l.unverified && !NOT_STATED.test(l.value)).length;
  const unv = marked
    ? `<p class="note warn"><span class="badge-unconf" title="The maker&#39;s own page didn&#39;t confirm some specs our compatibility check uses. Double-check those before you buy.">Some specs unverified</span> The maker's page didn't confirm ${marked === 1 ? "one value" : `${marked} values`} (marked above). Check ${marked === 1 ? "it" : "them"} before you buy.</p>` : "";
  const fast = speedOf(p);
  const sources = [p.source_url, ...p.extra_sources].filter((u, i, a) => u && a.indexOf(u) === i) as string[];
  const report = reportSpecUrl(p);
  const desc = `${name}: specs, dimensions and compatibility notes. ${info.whatItDoes} Add it to a 3D build and HoloRig checks that everything fits.`;
  const body = `
    <nav class="crumbs" aria-label="Breadcrumb"><a href="/parts/">Parts</a> › <a href="/parts/#${p.category}">${esc(info.label)}</a></nav>
    <h1>${esc(name)}</h1>
    <p class="lead">${esc(info.title)}. ${esc(info.whatItDoes)}</p>
    ${priceBlock(p)}
    <p><a class="btn primary" href="/builder/#add=${p.id}">Add to my build</a> <a class="btn" href="/builder/#add=${p.id}">See it in 3D</a></p>
    ${fast ? `<p><b>How fast is it?</b> ${esc(fast.long)} Source: <a href="${esc(fast.source.url)}" rel="nofollow noopener">${esc(fast.source.name)}</a>, updated ${esc(formatDate(fast.source.updated))}.</p>` : ""}
    <h2>Specs</h2>
    <table class="specs"><tbody>${lines.map((l) => `<tr><th>${esc(l.label)}</th><td>${esc(NOT_STATED.test(l.value) ? `Not published by ${p.brand}` : l.value)}${l.unverified && !NOT_STATED.test(l.value) ? ' <span class="badge-unconf" title="Not confirmed on the maker&#39;s own page">unverified</span>' : ""}</td></tr>`).join("")}${dimRows}</tbody></table>
    ${unv}
    ${worksWith(p)}
    ${usedIn(p)}
    <h2>Sources</h2>
    <p>Specs come from the maker's own pages only:</p>
    <ul>${sources.map((u) => `<li><a href="${esc(u)}" rel="nofollow noopener">${esc(shortUrl(u))}</a></li>`).join("")}</ul>
    <p>Spotted a wrong value? <a href="${esc(report)}" rel="noopener">Report wrong spec</a>.</p>
    <h2>Check current prices</h2>
    ${listingUrl(p) ? `<p><a class="btn" href="${esc(listingUrl(p)!)}" rel="nofollow noopener">View at ${esc(partLinks(p)[0].store)}</a></p>` : ""}
    <p>${listingUrl(p) ? "Or search other stores" : "Plain store searches"}, no affiliate links: ${partLinks(p).filter((l) => !l.exact).map((l) => `<a href="${esc(l.url)}" rel="nofollow noopener"${l.store === "eBay" ? ` data-ebay-dup="${esc(p.id)}"` : ""}>${esc(l.store)}</a>`).join(" · ")}</p>`;
  return page({
    path: `/parts/${p.id}/`, title: `${name}: specs and compatibility | HoloRig`, description: desc, body, nav: "parts",
    jsonld: [crumbs([["Parts", "/parts/"], [info.label, `/parts/#${p.category}`], [name, `/parts/${p.id}/`]])],
    // discontinued / marketplace-only: kept for old links, but not for search engines (and not in sitemap.xml)
    noindex: !!p.discontinued,
  });
}

function partsIndex(): string {
  const sections = CATEGORIES.map((c: Category) => {
    const list = SOLD(c).slice().sort((a, b) => partName(a).localeCompare(partName(b)));
    const priced = list.filter((p) => shownPrice(p) != null).length;
    // unpriced parts stay in the page (search engines, part pages) but are hidden until "Show unpriced parts" is on
    return `<section id="${c}"><h2>${esc(CATEGORY_INFO[c].title)} <small class="n-priced">${priced}</small><small class="n-all">${list.length}</small></h2>
      ${priced ? "" : `<p class="none-priced">No ${esc(CATEGORY_INFO[c].label.toLowerCase())}s with a current price yet.</p>`}
      <ul class="part-index">${list.map((p) => shownPrice(p) != null ? `<li><a href="/parts/${p.id}/">${esc(partName(p))}</a> <span data-checked="${esc(p.price_checked!)}" data-stale="">${formatMoney(shownPrice(p)!)}</span></li>` : `<li class="unpriced"><a href="/parts/${p.id}/">${esc(partName(p))}</a></li>`).join("")}</ul></section>`;
  }).join("\n");
  const n = CATEGORIES.reduce((a, c) => a + SOLD(c).length, 0);
  return page({
    path: "/parts/", title: "PC parts list: specs and compatibility | HoloRig", nav: "parts",
    description: `Specs, dimensions and compatibility notes for ${n} PC parts: CPUs, motherboards, memory, graphics cards, storage, power supplies, cases, coolers and fans.`,
    body: `<h1>Parts</h1><p class="lead">Every part in HoloRig (${n}), with specs from the makers' own pages. Prices are dated reference prices, not live.</p>
      <p class="jump">${CATEGORIES.map((c) => `<a href="#${c}">${esc(CATEGORY_INFO[c].label)}</a>`).join("")}</p>
      <label class="toggle small"><input type="checkbox" id="show-unpriced"> Show unpriced parts</label>${sections}`,
  });
}

function guidePage(g: (typeof GUIDES)[number]): string {
  const others = GUIDES.filter((x) => x.slug !== g.slug);
  return page({
    path: `/guides/${g.slug}/`, title: `${g.title} | HoloRig guides`, description: g.description, nav: "guides",
    body: `<nav class="crumbs" aria-label="Breadcrumb"><a href="/guides/">Guides</a></nav>
    <h1>${esc(g.title)}</h1>${g.html}
    ${g.sources ? `<h2>Sources</h2><p>Checked on ${formatDate(g.updated!)}:</p><ul>${g.sources.map(([t, u]) => `<li><a href="${esc(u)}" rel="noopener">${esc(t)}</a></li>`).join("")}</ul>` : ""}
    <div class="cta"><p><strong>Try it:</strong> the builder checks all of this for you as you pick parts.</p><a class="btn primary" href="/builder/">Open the builder</a></div>
    <h2>More guides</h2><ul>${others.map((o) => `<li><a href="/guides/${o.slug}/">${esc(o.title)}</a></li>`).join("")}</ul>`,
    jsonld: [
      crumbs([["Guides", "/guides/"], [g.title, `/guides/${g.slug}/`]]),
      { "@context": "https://schema.org", "@type": "Article", headline: g.title, description: g.description, author: { "@type": "Organization", name: "HoloRig", url: `${SITE}/` }, publisher: { "@type": "Organization", name: "HoloRig", url: `${SITE}/` }, image: `${SITE}/og.jpg`, mainEntityOfPage: `${SITE}/guides/${g.slug}/`, ...(g.updated ? { datePublished: g.updated, dateModified: g.updated } : {}) },
    ],
  });
}

function guidesIndex(): string {
  return page({
    path: "/guides/", title: "Beginner PC building guides | HoloRig", nav: "guides",
    description: "Short, plain-English guides for first-time PC builders: building step by step, fixing a black screen, installing Windows, and choosing a power supply, memory, cooler and case.",
    body: `<h1>Guides</h1><p class="lead">Short guides for first-time builders. No jargon without an explanation.</p>
      <ul class="guide-list">${GUIDES.map((g) => `<li><a href="/guides/${g.slug}/"><b>${esc(g.title)}</b><span>${esc(g.short)}</span></a></li>`).join("")}</ul>`,
  });
}

// ------------------------------------------------------------------ starter builds
const IDS = (p: Preset) => [p.build.cpu, p.build.gpu, p.build.motherboard, p.build.ram?.id, ...p.build.storage, p.build.cooler, p.build.psu, p.build.case, p.build.fan?.id].filter((x): x is string => !!x);
const buildParts = (p: Preset): Part[] => IDS(p).map((id) => cat.get(id)!);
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

/** Links from a part's page to the starter builds that use it. */
function usedIn(p: Part): string {
  const l = PRESETS.filter((x) => IDS(x).includes(p.id));
  return l.length ? `<h2>In our starter builds</h2><ul>${l.map((x) => `<li><a href="/builds/${x.id}/">${esc(BUILD_PAGES[x.id].title)}</a></li>`).join("")}</ul>` : "";
}

function buildPage(p: Preset): string {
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
function buildsIndex(): string {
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


const notFound = page({
  path: "/404.html", title: "Page not found | HoloRig", description: "This page doesn't exist.", noindex: true,
  body: `<h1>We can't find that page</h1><p class="lead">The link may be old, or the address has a typo.</p>
  <p><a class="btn primary" href="/builder/">Open the builder</a> <a class="btn" href="/parts/">Parts</a> <a class="btn" href="/builds/">Builds</a> <a class="btn" href="/guides/">Guides</a></p>`,
});

function write(rel: string, html: string): void {
  const f = join(ROOT, rel);
  mkdirSync(dirname(f), { recursive: true });
  writeFileSync(f, html);
}

// The two output folders are fully generated: start clean so removed parts don't leave stale pages.
for (const d of ["parts", "guides", "builds", "shop", "for-shops"]) rmSync(join(ROOT, d), { recursive: true, force: true });
write("parts/index.html", partsIndex());
for (const p of cat.all()) write(`parts/${p.id}/index.html`, partPage(p));
write("guides/index.html", guidesIndex());
for (const g of GUIDES) write(`guides/${g.slug}/index.html`, guidePage(g));
write("builds/index.html", buildsIndex());
for (const p of PRESETS) write(`builds/${p.id}/index.html`, buildPage(p));
write("404.html", notFound);
// the sheet's address stays on the server (functions/api/shop-prices.js); the page only knows there is one
for (const { sheet, ...s } of SHOPS) write(`shop/${s.id}/index.html`, shopPage(s.id, { ...s, live: sheet ? true : undefined }));
write("functions/_lib/shop-sheets.json", JSON.stringify(Object.fromEntries(SHOPS.filter((s) => s.sheet).map((s) => [s.id, s.sheet]))) + "\n");
write("shop/try/index.html", shopPage("try", { try: true }));
write("for-shops/index.html", forShops(false));
write("for-shops/sq/index.html", forShops(true));
// sitemap dates: only where we know when the page's content really changed
const dates: Record<string, string> = {};
for (const p of cat.all()) if (p.price_checked) dates[`/parts/${p.id}/`] = p.price_checked;
for (const g of GUIDES) if (g.updated) dates[`/guides/${g.slug}/`] = g.updated;
for (const p of PRESETS) dates[`/builds/${p.id}/`] = buildParts(p).map((x) => x.price_checked ?? p.checked).sort().at(-1)!;
const latest = (dir: string) => Object.entries(dates).filter(([k]) => k.startsWith(dir)).map(([, d]) => d).sort().at(-1)!;
for (const dir of ["/parts/", "/guides/", "/builds/"]) dates[dir] = latest(dir);
dates["/"] = dates["/builds/"]; // the home page shows the builds and their totals
dates["/builder/"] = dates["/parts/"]; // and the builder every price
write("parts/dates.json", JSON.stringify(dates) + "\n");
write("parts/facts.json", JSON.stringify(facts(cat)) + "\n");
// vite.config.ts reads this: these pages are built but left out of sitemap.xml
const noindex = cat.all().filter((p) => p.discontinued).map((p) => `/parts/${p.id}/`);
write("parts/unlisted.json", JSON.stringify(noindex, null, 2) + "\n");
console.log(`✔ generated ${cat.all().length} part pages (${noindex.length} noindex: discontinued) + ${GUIDES.length} guides + ${PRESETS.length} builds`);
