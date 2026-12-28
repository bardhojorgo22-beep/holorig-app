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
import { hydrateEbay } from "../src/logic/ebay";
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { catalog, fullCatalog, partName } from "../src/logic/catalog";
import { formatDate, formatMoney, inStock, listingUrl, partLinks, shownPrice, STALE_DAYS } from "../src/logic/prices";
import { reportSpecUrl } from "../src/ui/report";
import { speedOf } from "../src/logic/speed";
import { CATEGORY_INFO, specLines } from "../src/ui/describe";
import { CATEGORIES, type Category, type Part } from "../src/logic/types";
import { GUIDES } from "./content/guides";
import { BUILD_PAGES } from "./content/builds";
import { PRESETS, type Preset } from "../src/logic/presets";
import { evaluate } from "../src/logic/compat";
import { resolve } from "../src/logic/catalog";
import { buildHash } from "../src/logic/share";
import { parseShop, type Shop } from "../src/logic/shop";

const ROOT = join(import.meta.dirname, "..");
const cat = catalog();
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const SITE = "%SITE_URL%";
const REPO = "https://github.com/bardhojorgo22-beep/holorig-app";

function page(o: { path: string; title: string; description: string; body: string; nav?: "parts" | "guides" | "builds"; jsonld?: object[]; noindex?: boolean; lang?: string; plain?: { other: string; otherName: string; privacy: string }; head?: string; script?: string; main?: string; image?: string; imageAlt?: string }): string {
  const t = esc(o.title), d = esc(o.description);
  const ld = (o.jsonld ?? []).map((j) => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, "\\u003c")}</script>`).join("\n  ");
  return `<!DOCTYPE html>
<html lang="${o.lang ?? "en"}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>${t}</title>
  <meta name="description" content="${d}">
  ${o.path === "/404.html" ? "" : `<link rel="canonical" href="${SITE}${o.path}">`}${o.noindex ? '\n  <meta name="robots" content="noindex">' : ""}
  <meta name="theme-color" content="#07090e">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="icon" href="/favicon-32.png" sizes="32x32" type="image/png">
  <link rel="apple-touch-icon" href="/apple-touch-icon.png">
  <meta property="og:type" content="article">
  <meta property="og:site_name" content="HoloRig">
  <meta property="og:title" content="${t}">
  <meta property="og:description" content="${d}">
  <meta property="og:url" content="${SITE}${o.path}">
  <meta property="og:image" content="${SITE}${o.image ?? "/og.jpg"}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${esc(o.imageAlt ?? "A white gaming PC with glass side panel, drawn in 3D by HoloRig")}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${t}">
  <meta name="twitter:description" content="${d}">
  <meta name="twitter:image" content="${SITE}${o.image ?? "/og.jpg"}">
  ${ld}${o.head ?? ""}
</head>
<body>
  <a class="skip" href="#main">Skip to content</a>
${o.plain ? `  <header class="site-header">
    <span class="brand"><span class="mark" aria-hidden="true"></span>HoloRig</span>
    <span class="header-spacer"></span>
    <a class="btn small" href="${o.plain.other}">${o.plain.otherName}</a>
  </header>` : `  <header class="site-header">
    <a class="brand" href="/"><span class="mark" aria-hidden="true"></span>HoloRig</a>
    <nav class="site-nav" aria-label="Main">
      <a href="/builder/">Builder</a>
      <a href="/parts/"${o.nav === "parts" ? ' aria-current="page"' : ""}>Parts</a>
      <a href="/builds/"${o.nav === "builds" ? ' aria-current="page"' : ""}>Builds</a>
      <a href="/guides/"${o.nav === "guides" ? ' aria-current="page"' : ""}>Guides</a>
      <a href="/about/">About</a>
      <a href="/credits/">Credits</a>
    </nav>
    <span class="header-spacer"></span>
    <a class="btn small primary" href="/builder/">Open builder</a>
    <button class="btn small ghost menu-btn" type="button" aria-label="Menu" aria-expanded="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>
  </header>`}
  <main id="main" class="prose${o.nav === "parts" ? " wide" : ""}${o.main ? ` ${o.main}` : ""}">
${o.body}
  </main>
${o.plain ? `  <footer class="site-footer"><div class="inner"><span>HoloRig</span><nav aria-label="Footer"><a href="/privacy/">${o.plain.privacy}</a></nav></div></footer>` : `  <footer class="site-footer">
    <div class="inner">
      <a class="brand" href="/" style="font-size:18px"><span class="mark" aria-hidden="true" style="width:26px;height:26px"></span>HoloRig</a>
      <nav aria-label="Footer"><a href="/builder/">Builder</a><a href="/parts/">Parts</a><a href="/builds/">Builds</a><a href="/guides/">Guides</a><a href="/about/">About</a><a href="/credits/">Credits &amp; 3D model licences</a><a href="/privacy/">Privacy</a><a href="${REPO}" rel="noopener">Source on GitHub</a></nav>
    </div>
  </footer>`}
  <script type="module" src="${o.script ?? "/src/pages/static.ts"}"></script>
${STALE_SCRIPT}
</body>
</html>
`;
}

const crumbs = (items: [string, string][]) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: items.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: `${SITE}${path}` })),
});

const SOON = `<b>Price coming soon</b>. We're checking current prices for this part; the store links below work today.`;
/**
 * Reference price, "checked on <date> at <store>". Pages are static, so the price also carries its date and a tiny
 * script (STALE_SCRIPT) swaps it for "Price coming soon" once it is more than 14 days old, even if the page isn't
 * rebuilt. Parts without a current price keep their page (search engines, links) and say "Price coming soon".
 */
function priceBlock(p: Part): string {
  if (p.discontinued) {
    return `<p class="price-row"><b>${p.discontinued_reason === "marketplace-only" ? "Only sold by marketplace sellers" : "No longer sold new"}</b>. ${p.discontinued_reason === "marketplace-only" ? "None of the shops we use sells it itself right now, so we show no price" : "The shops we use no longer sell it new, so we show no price"}. It stays here for old builds and links.</p>`;
  }
  const v = shownPrice(p);
  if (v == null) return `<p class="price-row">${SOON}</p>` + (p.price_usd !== null ? `<div data-ebay="${esc(p.id)}" data-ebay-style="line"></div>${EBAY_SCRIPT}` : "");
  const url = listingUrl(p);
  const src = p.price_source ? ` at ${url ? `<a href="${esc(url)}" rel="nofollow noopener">${esc(p.price_source)}</a>` : esc(p.price_source)}` : "";
  const oos = inStock(p) ? "" : ` <span class="badge-oos">Out of stock</span>`;
  return `<p class="price-row" data-checked="${esc(p.price_checked!)}"><b>${formatMoney(v)}</b>${oos} checked on ${formatDate(p.price_checked!)}${src}. Not a live price: it may have changed.</p>` + `<div data-ebay="${esc(p.id)}" data-ebay-style="line"></div>${EBAY_SCRIPT}`;
}
/** Fills the eBay box after the page has painted (src/logic/ebay.ts, inlined: part pages load no bundle). */
const EBAY_SCRIPT = `<script>(${hydrateEbay.toString()})(document)</script>`;
/** Once a price is over 14 days old: the part page says "Price coming soon"; in the parts list the part becomes unpriced. */
const STALE_SCRIPT = `<script>(function(){var d=${STALE_DAYS}*864e5;document.querySelectorAll("[data-checked]").forEach(function(e){if(Date.now()-Date.parse(e.getAttribute("data-checked")+"T00:00:00Z")>d+864e5){if(e.tagName==="SPAN"){e.parentNode.classList.add("unpriced");e.remove()}else{e.innerHTML=e.getAttribute("data-stale")||${JSON.stringify(SOON)};e.removeAttribute("data-checked")}}})})()</script>`;

/** Short "works with" notes from the catalog itself. */
function worksWith(p: Part): string {
  const s = p.specs as Record<string, any>;
  const link = (q: Part) => `<a href="/parts/${q.id}/">${esc(partName(q))}</a>`;
  const few = (list: Part[], n = 8) => list.slice(0, n).map((q) => `<li>${link(q)}</li>`).join("") + (list.length > n ? `<li>…and ${list.length - n} more in the builder</li>` : "");
  switch (p.category) {
    case "cpu": {
      const boards = cat.list("motherboard").filter((b) => b.specs.socket === s.socket);
      return `<h2>Motherboards for this CPU</h2><p>It uses the <strong>${esc(s.socket)}</strong> socket. ${boards.length} board${boards.length === 1 ? "" : "s"} in our list ${boards.length === 1 ? "has" : "have"} it (the builder also checks the BIOS):</p><ul>${few(boards)}</ul>`;
    }
    case "motherboard": {
      const cpus = cat.list("cpu").filter((c) => c.specs.socket === s.socket);
      const ram = cat.list("ram").filter((r) => r.specs.type === s.memory_type);
      return `<h2>What works with this board</h2><p>Socket <strong>${esc(s.socket)}</strong>, <strong>${esc(s.memory_type)}</strong> memory. ${cpus.length} CPUs and ${ram.length} memory kits in our list match.</p><ul>${few(cpus, 6)}</ul>`;
    }
    case "ram": {
      const boards = cat.list("motherboard").filter((b) => b.specs.memory_type === s.type);
      return `<h2>Boards that take this memory</h2><p>This is <strong>${esc(s.type)}</strong> memory: it only fits ${esc(s.type)} boards (${boards.length} in our list).</p><ul>${few(boards, 6)}</ul>`;
    }
    case "gpu": {
      if (s.length_mm == null) return "";
      const cases = cat.list("case").filter((c) => c.specs.max_gpu_length_mm != null);
      const fit = cases.filter((c) => c.specs.max_gpu_length_mm! >= s.length_mm);
      return `<h2>Cases it fits</h2><p>At <strong>${s.length_mm} mm</strong> long, it fits ${fit.length} of the ${cases.length} cases in our list by length (the builder also checks thickness, slots and front radiators).</p>`;
    }
    case "cooler": {
      return s.supported_sockets?.length ? `<h2>Sockets</h2><p>Mounting hardware for: ${s.supported_sockets.map(esc).join(", ")}.</p>` : "";
    }
    case "case": {
      const gpus = cat.list("gpu").filter((g) => g.specs.length_mm != null);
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

function partPage(p: Part): string {
  const name = partName(p);
  const info = CATEGORY_INFO[p.category];
  const lines = specLines(p);
  const dims = p.dimensions ?? {};
  const dimRows = Object.entries(dims).filter(([, v]) => v != null).map(([k, v]) => `<tr><th>${esc(k.replace(/_mm$/, "").replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()))}</th><td>${v} mm</td></tr>`).join("");
  const unvSpecs = p.unverified.filter((x) => x.startsWith("specs.") || x.startsWith("dimensions."));
  const unv = unvSpecs.length
    ? `<p class="note warn"><span class="badge-unconf" title="The maker&#39;s own page didn&#39;t confirm some specs our compatibility check uses. Double-check those before you buy.">Some specs unverified</span> The maker's page didn't confirm ${unvSpecs.length === 1 ? "one value" : `${unvSpecs.length} values`} (marked above). Check them before you buy.</p>` : "";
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
    <table class="specs"><tbody>${lines.map((l) => `<tr><th>${esc(l.label)}</th><td>${esc(l.value)}${l.unverified ? ' <span class="badge-unconf" title="Not confirmed on the maker&#39;s own page">unverified</span>' : ""}</td></tr>`).join("")}${dimRows}</tbody></table>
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
    const list = cat.list(c).slice().sort((a, b) => partName(a).localeCompare(partName(b)));
    const priced = list.filter((p) => shownPrice(p) != null).length;
    // unpriced parts stay in the page (search engines, part pages) but are hidden until "Show unpriced parts" is on
    return `<section id="${c}"><h2>${esc(CATEGORY_INFO[c].title)} <small class="n-priced">${priced}</small><small class="n-all">${list.length}</small></h2>
      ${priced ? "" : `<p class="none-priced">No ${esc(CATEGORY_INFO[c].label.toLowerCase())}s with a current price yet.</p>`}
      <ul class="part-index">${list.map((p) => shownPrice(p) != null ? `<li><a href="/parts/${p.id}/">${esc(partName(p))}</a> <span data-checked="${esc(p.price_checked!)}">${formatMoney(shownPrice(p)!)}</span></li>` : `<li class="unpriced"><a href="/parts/${p.id}/">${esc(partName(p))}</a></li>`).join("")}</ul></section>`;
  }).join("\n");
  const n = cat.all().length;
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
  return `<p class="price-row" data-checked="${oldest}" data-stale="Some prices are being rechecked, so there's no total today. The parts are still right."><b>${formatMoney(prices.reduce<number>((a, b) => a + b!, 0))}</b> for the parts, at prices checked since ${formatDate(oldest)}. Not live prices, and without Windows, a monitor or a keyboard.</p>`;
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

// ------------------------------------------------------------------ PC shops
/** Parts only shops get: they travel inside the shop pages, never in the free site's lists or code. */
const SHOP_ONLY = JSON.parse(readFileSync(join(ROOT, "data/shop-parts.json"), "utf8")) as Part[];
const shopCat = fullCatalog(SHOP_ONLY);
const shopPartsTag = (list: Part[]) => (list.length ? `<script type="application/json" id="shop-parts">${JSON.stringify(list).replace(/</g, "\\u003c")}</script>\n  ` : "");
/**
 * A shop's builder is builder/index.html with the shop's data inside it (src/logic/shop.ts). Shown inside a shop's own
 * site, the browser may block storage: then settings are kept in memory for the visit.
 */
const MEMORY_STORE = `<script>(function(){try{localStorage.getItem("x")}catch(e){var m={};Object.defineProperty(window,"localStorage",{value:{getItem:function(k){return k in m?m[k]:null},setItem:function(k,v){m[k]=String(v)},removeItem:function(k){delete m[k]}}})}})()</script>`;
function shopPage(id: string, data: Partial<Shop> & { try?: boolean }): string {
  const json = JSON.stringify(data).replace(/</g, "\\u003c");
  let html = readFileSync(join(ROOT, "builder/index.html"), "utf8");
  const put = (from: RegExp, to: string) => { if (!from.test(html)) throw new Error(`builder/index.html changed: ${from}`); html = html.replace(from, () => to); };
  put(/<link rel="canonical"[^>]*>/, `<meta name="robots" content="noindex">\n  ${MEMORY_STORE}`);
  // What WhatsApp and the browser tab show: the shop and its language, not HoloRig. /shop/try/ is shared by every demo link.
  const sq = data.lang === "sq", name = data.name ? esc(data.name) : "";
  const title = data.try ? "PC builder in 3D | Ndërtues PC-je në 3D" : sq ? `Ndërto PC-në tënde në 3D | ${name}` : `Build your PC in 3D | ${name}`;
  const about = data.try ? "A demo with your shop's prices. Demo me çmimet e dyqanit tuaj."
    : sq ? "Zgjidh pjesët, shiko PC-në në 3D dhe kontrollo nëse pjesët përputhen." : "Pick your parts, see the PC in 3D and check that everything fits.";
  put(/<title>[^<]*<\/title>/, `<title>${title}</title>`);
  for (const k of ['name="description"', 'property="og:description"', 'name="twitter:description"']) put(new RegExp(`<meta ${k} content="[^"]*">`), `<meta ${k} content="${about}">`);
  for (const k of ['property="og:title"', 'name="twitter:title"']) put(new RegExp(`<meta ${k} content="[^"]*">`), `<meta ${k} content="${title}">`);
  put(/<meta property="og:site_name" content="[^"]*">/, `<meta property="og:site_name" content="${name || "HoloRig"}">`);
  html = html.replaceAll("%SITE_URL%/builder/", `%SITE_URL%/shop/${id}/`);
  put(/ {2}<script type="module"/, `  ${shopPartsTag(SHOP_ONLY.filter((p) => data.try || data.live || data.parts?.[p.id]))}<script type="application/json" id="shop-data">${json}</script>\n  <script type="module"`);
  return html;
}
const SHOPS = readdirSync(join(ROOT, "data/shops")).filter((f) => f.endsWith(".json")).map((f) => {
  const shop = parseShop(JSON.parse(readFileSync(join(ROOT, "data/shops", f), "utf8")));
  if (!shop || `${shop.id}.json` !== f || shop.id === "try") throw new Error(`data/shops/${f} is not a valid shop file`);
  const unknown = Object.keys(shop.parts).filter((p) => !shopCat.get(p));
  if (unknown.length) throw new Error(`data/shops/${f}: unknown parts ${unknown.join(", ")}`);
  return shop;
});

/** How a shop reaches us. Empty until Joani picks a public address (docs/EARN.md); then the page shows it. */
const CONTACT = JSON.parse(readFileSync(join(ROOT, "data/contact.json"), "utf8")) as { email: string | null; whatsapp: string | null };
/** The "try it with your own prices" form, in English or Albanian (src/pages/for-shops.ts runs both). */
function tryForm(demoId: string, sq: boolean): string {
  const demo = SHOPS.find((s) => s.id === demoId)!, w = (en: string, al: string) => (sq ? al : en), on = (yes: boolean) => (yes ? " selected" : "");
  const example = ["cpu", "cooler", "motherboard", "ram", "gpu", "storage", "psu", "case"].flatMap((c) => Object.keys(demo.parts).map((id) => shopCat.get(id)!).filter((p) => p.category === c).slice(0, 6)).map((p) => `${partName(p)}\t${demo.parts[p.id].price}`).join("\n");
  return `<form id="try-form">
      <label>${w("Price list", "Lista e çmimeve")}<textarea id="try-list" required spellcheck="false" placeholder="AMD Ryzen 5 9600X    ${w("199.99", "20.000")}&#10;Corsair RM850e    ${w("129.99", "13.000")}"></textarea></label>
      <label>${w("Or choose an Excel or CSV file", "Ose zgjidhni një skedar Excel ose CSV")}<input id="try-file" type="file" accept=".xlsx,.csv,.txt,.tsv,text/csv,text/plain,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"></label>
      <label>${w("Shop name", "Emri i dyqanit")}<input id="try-name" maxlength="60" autocomplete="organization" placeholder="${w("My shop", "Dyqani im")}"></label>
      <details><summary>${w("More choices: currency, language, WhatsApp", "Më shumë: monedha, gjuha, WhatsApp")}</summary><div class="two"><label>${w("Currency", "Monedha")}<select id="try-currency"><option value="EUR">Euro (€)</option><option value="ALL"${on(sq)}>${w("Lek (ALL)", "Lekë (ALL)")}</option><option value="USD">${w("US dollar ($)", "Dollar ($)")}</option><option value="GBP">${w("Pound (£)", "Paund (£)")}</option></select></label>
      <label>${w("WhatsApp (optional)", "WhatsApp (jo e detyrueshme)")}<input id="try-phone" inputmode="tel" autocomplete="tel" maxlength="30" placeholder="355 6X XXX XXXX"></label>
      <label>${w("Your customers read", "Gjuha e klientëve")}<select id="try-lang"><option value="en">${w("English", "Anglisht")}</option><option value="sq"${on(sq)}>${w("Albanian (Shqip)", "Shqip")}</option></select></label></div></details>
      <div class="row"><button class="btn primary" type="submit">${w("Make my builder", "Krijoni ndërtuesin tuaj")}</button><button class="btn" type="button" id="try-example" data-currency="${demo.currency}">${w("Use an example list", "Përdorni një listë shembull")}</button></div>
    </form>
    <div id="try-out" aria-live="polite"></div>
    ${shopPartsTag(SHOP_ONLY)}<pre id="example-list" hidden>${esc(example)}</pre>`;
}
/** The page for shop owners. One layout, two languages; `w(English, Albanian)`. */
const ALTERNATE = `\n  <link rel="alternate" hreflang="en" href="${SITE}/for-shops/">\n  <link rel="alternate" hreflang="sq" href="${SITE}/for-shops/sq/">`;
function forShops(sq: boolean): string {
  const w = (en: string, al: string) => (sq ? al : en), L = sq ? "sq" : "en", demo = sq ? "/shop/demo-sq/" : "/shop/demo/";
  const ways = [CONTACT.whatsapp ? `<a class="btn primary" href="https://wa.me/${esc(CONTACT.whatsapp)}">WhatsApp</a>` : "", CONTACT.email ? `<a class="btn" href="mailto:${esc(CONTACT.email)}">${esc(CONTACT.email)}</a>` : ""].join(" ").trim();
  const whole = (s: string) => s.replace(/(PC|e)-(?=\p{L})/gu, "$1\u2011"); // "PC-në" and "e-mail" stay on one line
  const step = (n: number, title: string, text: string, alt: string) => `<li><img src="/shop-img/${L}-${n}.jpg" width="780" height="900" loading="lazy" alt="${alt}"><b>${n}. ${whole(title)}</b><span>${whole(text)}</span></li>`;
  const ask = (q: string, a: string) => `<details><summary>${q}</summary><p>${a}</p></details>`;
  return page({
    path: sq ? "/for-shops/sq/" : "/for-shops/", lang: L, head: ALTERNATE, script: "/src/pages/for-shops.ts",
    plain: { other: sq ? "/for-shops/" : "/for-shops/sq/", otherName: w("Shqip", "English"), privacy: w("Privacy", "Privatësia (anglisht)") },
    title: w("3D PC builder for your computer shop | HoloRig", "Ndërtues PC-je në 3D për dyqanin tuaj | HoloRig"),
    description: w("Customers build a PC from the parts you sell, in 3D, and send you the order on WhatsApp or e-mail.", "Klientët ndërtojnë një PC në 3D me pjesët që shisni ju dhe ju dërgojnë porosinë në WhatsApp ose e-mail."),
    body: `<h1>${w("A 3D PC builder for your shop", "Ndërtues PC-je në 3D për dyqanin tuaj")}</h1>
    <p class="lead">${w("Your customers build a PC from the parts you sell and send you the order on WhatsApp.", "Klientët ndërtojnë një PC me pjesët që shisni ju dhe ju dërgojnë porosinë në WhatsApp.")}</p>
    <p><a class="btn primary big" href="${demo}">${w("Try the demo shop", "Provoni dyqanin demo")}</a></p>
    <a class="shop-shot" href="${demo}"><img src="${buildPicture("1440p")}" width="1200" height="630" alt="${w("A PC in the 3D builder", "Një PC në ndërtuesin 3D")}"></a>
    <h2>${w("How it works", "Si funksionon")}</h2>
    <ol class="shop-steps">
      ${step(1, w("You give your price list", "Jepni listën e çmimeve"), w("An Excel file or a few lines of text is enough.", "Mjafton një skedar Excel ose disa rreshta tekst."), w("A price list", "Një listë çmimesh"))}
      ${step(2, w("The customer builds a PC", "Klienti ndërton PC-në"), w("With your parts and your prices. If something doesn't fit, they see why and how to fix it.", "Me pjesët dhe çmimet tuaja. Nëse diçka nuk përshtatet, i tregon pse dhe si rregullohet."), w("The 3D builder on a phone", "Ndërtuesi 3D në telefon"))}
      ${step(3, w("You get the whole order", "Ju merrni porosinë e plotë"), w("On WhatsApp or by e-mail. You confirm the price and stock, and take payment as you do now.", "Në WhatsApp ose me e-mail. Ju konfirmoni çmimin dhe gjendjen, dhe pagesën e merrni si zakonisht."), w("The finished order as a message", "Porosia e gatshme si mesazh"))}
    </ol>
    <h2 id="try">${w("Try it with your own prices", "Provojeni me çmimet tuaja")}</h2>
    <p>${w("Paste some lines from your price list, or choose the file. It stays in this browser: we don't receive it.", "Ngjisni disa rreshta nga lista juaj e çmimeve, ose zgjidhni skedarin. Lista mbetet në këtë shfletues: ne nuk e marrim.")}</p>
    ${tryForm(sq ? "demo-sq" : "demo", sq)}
    <h2>${w("Questions", "Pyetje")}</h2>
    <div class="shop-faq">
      ${ask(w("What if you don't have a product I sell?", "Po nëse shisni diçka që nuk e kemi?"), w(`We have sizes and specs for ${shopCat.all().length} parts. Anything else has to be added before customers can pick it.`, `Kemi përmasat dhe specifikimet e ${shopCat.all().length} pjesëve. Pjesët e tjera duhen shtuar para se t'i zgjedhin klientët.`))}
      ${ask(w("Can I sell a monitor, Windows or assembly too?", "Shisni edhe gjërat e tjera?"), w("Yes. The customer adds them as extras, in the same order and total.", "Po. Ofroni monitorin, Windows-in ose montimin si shtesë. Hyjnë në të njëjtin total dhe në të njëjtën porosi."))}
      ${ask(w("What if the customer knows nothing about PCs?", "Po nëse klienti nuk di shumë për PC-të?"), w("They give a budget and the builder suggests a PC from the parts you sell.", "Jep buxhetin dhe ndërtuesi sugjeron një PC nga pjesët që shisni ju."))}
      ${ask(w("Does it take payments?", "A merr pagesa?"), w("No. The order goes from your customer straight to you, not to us. You can also print it as an offer.", "Jo. Porosia shkon nga klienti direkt te ju, jo te ne. Mund ta printoni edhe si ofertë."))}
      ${ask(w("Are these photos of the real products?", "A janë foto të produkteve?"), w("No. They are 3D lookalikes with the right sizes.", "Jo. Janë modele 3D të ngjashme, me përmasat e duhura."))}
      ${ask(w("Can it go on my website?", "A mund ta vendos në faqen time?"), w("Yes, with one line of code, if your address starts with https://. Or share it as a link on Instagram and WhatsApp.", "Po, me një rresht kodi, nëse adresa juaj fillon me https://. Ose shpërndajeni si link në Instagram dhe WhatsApp."))}
    </div>
    ${ways ? `<h2>${w("Want it for your shop?", "E doni për dyqanin tuaj?")}</h2><p>${ways}</p>` : ""}`,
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
write("parts/dates.json", JSON.stringify(dates) + "\n");
// vite.config.ts reads this: these pages are built but left out of sitemap.xml
const noindex = cat.all().filter((p) => p.discontinued).map((p) => `/parts/${p.id}/`);
write("parts/unlisted.json", JSON.stringify(noindex, null, 2) + "\n");
console.log(`✔ generated ${cat.all().length} part pages (${noindex.length} noindex: discontinued) + ${GUIDES.length} guides + ${PRESETS.length} builds`);
