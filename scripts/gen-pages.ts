/**
 * Generates the static content pages at build time (run with vite-node, before `vite build`):
 *   parts/index.html, parts/<id>/index.html   one page per part in data/parts
 *   guides/index.html, guides/<slug>/index.html   the beginner guides
 *   builds/index.html, builds/<id>/index.html   the starter builds, with the reason for every part
 *   404.html   what a host shows for an address that does not exist
 * The output folders are generated (git-ignored); vite.config.ts picks every page up as a build input
 * and lists it in sitemap.xml.
 */
import { hydrateEbay } from "../src/logic/ebay";
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { catalog, partName } from "../src/logic/catalog";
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
import { fitInCase, type Fit } from "../src/logic/fit";

const ROOT = join(import.meta.dirname, "..");
const cat = catalog();
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const SITE = "%SITE_URL%";
const REPO = "https://github.com/bardhojorgo22-beep/holorig-app";

function page(o: { path: string; title: string; description: string; body: string; nav?: "parts" | "guides" | "builds"; jsonld?: object[]; noindex?: boolean; lang?: string; head?: string; script?: string; image?: string; imageAlt?: string }): string {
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
  <header class="site-header">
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
  </header>
  <main id="main" class="prose${o.nav === "parts" ? " wide" : ""}">
${o.body}
  </main>
  <footer class="site-footer">
    <div class="inner">
      <a class="brand" href="/" style="font-size:18px"><span class="mark" aria-hidden="true" style="width:26px;height:26px"></span>HoloRig</a>
      <nav aria-label="Footer"><a href="/builder/">Builder</a><a href="/parts/">Parts</a><a href="/builds/">Builds</a><a href="/guides/">Guides</a><a href="/fit/">Will it fit?</a><a href="/for-shops/">For shops</a><a href="/about/">About</a><a href="/credits/">Credits &amp; 3D model licences</a><a href="/privacy/">Privacy</a><a href="${REPO}" rel="noopener">Source on GitHub</a></nav>
    </div>
  </footer>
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

/** Table of what fits, most room first; what doesn't fit goes under it. Parts no longer sold are left out. */
function fitTable(rows: { q: Part; f: Fit }[], head: [string, string], href: (q: Part) => string): string {
  const row = ({ q, f }: { q: Part; f: Fit }) => `<tr><td><a href="/parts/${q.id}/">${esc(partName(q))}</a></td><td class="n">${f.limit === null || f.size === null ? "" : head[1] === "Its limit" ? `${f.limit} mm` : `${f.size} mm`}</td><td class="n"><a href="${href(q)}">${f.spare === null ? (f.state === "no" ? "Doesn't fit" : "Fits") : f.state === "no" && f.spare >= 0 ? "Too thick or wide" : f.spare < 0 ? `${Math.round(-f.spare)} mm too big` : `${Math.round(f.spare)} mm${f.state === "tight" ? ", tight" : ""}`}</a></td></tr>`;
  const by = (a: { f: Fit }, b: { f: Fit }) => (b.f.spare ?? 0) - (a.f.spare ?? 0);
  const table = (list: typeof rows) => `<table class="specs fit-table"><thead><tr><th>${head[0]}</th><th>${head[1]}</th><th>Room left</th></tr></thead><tbody>${list.sort(by).map(row).join("")}</tbody></table>`;
  const yes = rows.filter((x) => x.f.state === "yes" || x.f.state === "tight"), no = rows.filter((x) => x.f.state === "no");
  const lots = yes.length > 12;
  return (yes.length ? (lots ? `<details class="fit-more"><summary>Show all ${yes.length} that fit</summary>${table(yes)}</details>` : table(yes)) : "") + (no.length ? `<details class="fit-more"><summary>${no.length} that ${no.length === 1 ? "doesn't" : "don't"} fit</summary>${table(no)}</details>` : "");
}
const sold = <C extends Category>(c: C) => (cat.list(c) as Part<C>[]).filter((p) => !p.discontinued);
const fitLink = (pc: string, part: string) => `/fit/?case=${pc}&amp;part=${part}`;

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
      const rows = sold("case").map((c) => ({ q: c as Part, f: fitInCase(p as Part<"gpu">, c, cat) })).filter((x) => x.f.state !== "unknown");
      const n = rows.filter((x) => x.f.state !== "no").length;
      return `<h2>Which cases does it fit?</h2><p>It's <strong>${s.length_mm} mm</strong> long and fits ${n} of the ${rows.length} cases in our list. A radiator at the front of the case takes some of that room, so check your full build in the builder.</p>${fitTable(rows, ["Case", "Its limit"], (q) => fitLink(q.id, p.id))}`;
    }
    case "cooler": {
      const rows = sold("case").map((c) => ({ q: c as Part, f: fitInCase(p as Part<"cooler">, c, cat) })).filter((x) => x.f.state !== "unknown");
      const n = rows.filter((x) => x.f.state !== "no").length;
      const cases = rows.length ? `<h2>Which cases does it fit?</h2><p>${s.height_mm ? `It's <strong>${s.height_mm} mm</strong> tall and` : "It"} fits ${n} of the ${rows.length} cases in our list.</p>${fitTable(rows, ["Case", "Its limit"], (q) => fitLink(q.id, p.id))}` : "";
      return cases + (s.supported_sockets?.length ? `<h2>Sockets</h2><p>Mounting hardware for: ${s.supported_sockets.map(esc).join(", ")}.</p>` : "");
    }
    case "case": {
      const pc = p as Part<"case">;
      const part = (c: "gpu" | "cooler") => (sold(c) as (Part<"gpu"> | Part<"cooler">)[]).map((q) => ({ q: q as Part, f: fitInCase(q, pc, cat) })).filter((x) => x.f.state !== "unknown");
      const g = part("gpu"), k = part("cooler").filter((x) => x.f.spare !== null), ok = (l: typeof g) => l.filter((x) => x.f.state !== "no").length;
      return (s.max_gpu_length_mm ? `<h2>Which graphics cards fit?</h2><p>Cards up to <strong>${s.max_gpu_length_mm} mm</strong> long. That's ${ok(g)} of the ${g.length} in our list. A radiator at the front takes some of that room.</p>${fitTable(g, ["Graphics card", "Length"], (q) => fitLink(p.id, q.id))}` : "")
        + (s.max_cooler_height_mm && k.length ? `<h2>Which air coolers fit?</h2><p>Coolers up to <strong>${s.max_cooler_height_mm} mm</strong> tall. That's ${ok(k)} of the ${k.length} in our list.</p>${fitTable(k, ["CPU cooler", "Height"], (q) => fitLink(p.id, q.id))}` : "");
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
  const s = p.specs as Record<string, any>;
  const desc = p.category === "case" && s.max_gpu_length_mm ? `Which graphics cards and coolers fit the ${name}? It takes cards up to ${s.max_gpu_length_mm} mm${s.max_cooler_height_mm ? ` and coolers up to ${s.max_cooler_height_mm} mm` : ""}. See every one with the room left over.`
    : p.category === "gpu" && s.length_mm ? `The ${name} is ${s.length_mm} mm long. See which cases it fits, how much room is left, and its full specs.`
    : `${name}: specs, dimensions and compatibility notes. ${info.whatItDoes} Add it to a 3D build and HoloRig checks that everything fits.`;
  const title = p.category === "case" && s.max_gpu_length_mm ? `${name}: which graphics cards fit?` : p.category === "gpu" && s.length_mm ? `${name}: size and cases it fits` : `${name}: specs and compatibility`;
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
    path: `/parts/${p.id}/`, title: `${title} | HoloRig`, description: desc, body, nav: "parts",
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
      <p class="jump">${CATEGORIES.map((c) => `<a href="#${c}">${esc(CATEGORY_INFO[c].label)}</a>`).join(" · ")}</p>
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
  const path = `/builds/${p.id}/`, img = `/builds-img/${p.id}.jpg`, alt = `The ${p.label} build drawn in 3D: ${partName(rb.case!)} with a ${partName(rb.gpu!)}`;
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

function buildsIndex(): string {
  return page({
    path: "/builds/", title: "PC builds for gaming and creators, explained | HoloRig", nav: "builds",
    description: "Seven complete PC builds for different budgets, from a first gaming PC to 4K and video editing. Every part explained, checked for fit and shown in 3D.",
    body: `<h1>Builds</h1><p class="lead">Seven complete PCs, each checked for fit. Every page says why each part is there, who the build is wrong for and what to change first.</p>
      <ul class="build-list">${PRESETS.map((p) => `<li><a href="/builds/${p.id}/"><img src="/builds-img/${p.id}.jpg" width="1200" height="630" loading="lazy" alt=""><b>${esc(BUILD_PAGES[p.id].title)}</b><span>${esc(p.blurb)}</span></a></li>`).join("")}</ul>
      <p>None of these quite right? <a href="/builder/">Open the builder</a> and press <strong>Build for me</strong>: it picks parts for your budget.</p>`,
    jsonld: [{ "@context": "https://schema.org", "@type": "ItemList", itemListElement: PRESETS.map((p, i) => ({ "@type": "ListItem", position: i + 1, name: BUILD_PAGES[p.id].title, url: `${SITE}/builds/${p.id}/` })) }],
  });
}

/** Will it fit? Any graphics card or cooler in any case. */
function fitPage(): string {
  const opts = (c: Category) => sold(c).map((p) => p as Part).sort((a, b) => partName(a).localeCompare(partName(b))).map((p) => `<option value="${p.id}">${esc(partName(p))}</option>`).join("");
  const cases = sold("case").filter((c) => c.specs.max_gpu_length_mm).sort((a, b) => partName(a).localeCompare(partName(b)));
  return page({
    path: "/fit/", title: "Will it fit? Graphics card and case checker | HoloRig", script: "/src/pages/fit.ts",
    description: "Pick a PC case and a graphics card or CPU cooler and see if they fit, with the millimetres left over.",
    body: `<h1>Will it fit?</h1>
    <p class="lead">Pick a case and a graphics card or cooler. We compare their measurements and tell you how much room is left.</p>
    <div class="fit-form"><label>Case<select id="fit-case">${opts("case")}</select></label>
    <label>Graphics card or cooler<select id="fit-part"><optgroup label="Graphics cards">${opts("gpu")}</optgroup><optgroup label="CPU coolers">${opts("cooler")}</optgroup></select></label></div>
    <div id="fit-out" aria-live="polite"></div>
    <h2>How to measure it yourself</h2>
    <ul>
      <li><strong>Graphics card:</strong> compare the card's length with the case's longest card. Leave about 10 mm so you can get it in and plug in the power cable.</li>
      <li><strong>Front radiator:</strong> a radiator and its fans sit where a long card would go. Take their thickness off the case's limit.</li>
      <li><strong>Air cooler:</strong> compare its height with the case's tallest cooler. If it's taller, the side panel won't close.</li>
    </ul>
    <h2>Longest card and tallest cooler for each case</h2>
    <table class="specs fit-table"><thead><tr><th>Case</th><th>Longest card</th><th>Tallest cooler</th></tr></thead><tbody>${cases.map((c) => `<tr><td><a href="/parts/${c.id}/">${esc(partName(c))}</a></td><td class="n">${c.specs.max_gpu_length_mm} mm</td><td class="n">${c.specs.max_cooler_height_mm ? `${c.specs.max_cooler_height_mm} mm` : "Not given"}</td></tr>`).join("")}</tbody></table>
    <div class="cta"><p><strong>Planning a whole PC?</strong> The builder checks everything else too, in 3D.</p><a class="btn primary" href="/builder/">Open the builder</a></div>`,
  });
}

// ------------------------------------------------------------------ PC shops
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
  const about = data.try ? "A demo with your shop's prices. Demo me çmimet e dyqanit tënd."
    : sq ? "Zgjidh pjesët, shiko PC-në në 3D dhe kontrollo nëse pjesët përputhen." : "Pick your parts, see the PC in 3D and check that everything fits.";
  put(/<title>[^<]*<\/title>/, `<title>${title}</title>`);
  for (const k of ['name="description"', 'property="og:description"', 'name="twitter:description"']) put(new RegExp(`<meta ${k} content="[^"]*">`), `<meta ${k} content="${about}">`);
  for (const k of ['property="og:title"', 'name="twitter:title"']) put(new RegExp(`<meta ${k} content="[^"]*">`), `<meta ${k} content="${title}">`);
  put(/<meta property="og:site_name" content="[^"]*">/, `<meta property="og:site_name" content="${name || "HoloRig"}">`);
  html = html.replaceAll("%SITE_URL%/builder/", `%SITE_URL%/shop/${id}/`);
  put(/ {2}<script type="module"/, `  <script type="application/json" id="shop-data">${json}</script>\n  <script type="module"`);
  return html;
}
const SHOPS = readdirSync(join(ROOT, "data/shops")).filter((f) => f.endsWith(".json")).map((f) => {
  const shop = parseShop(JSON.parse(readFileSync(join(ROOT, "data/shops", f), "utf8")));
  if (!shop || `${shop.id}.json` !== f || shop.id === "try") throw new Error(`data/shops/${f} is not a valid shop file`);
  const unknown = Object.keys(shop.parts).filter((p) => !cat.get(p));
  if (unknown.length) throw new Error(`data/shops/${f}: unknown parts ${unknown.join(", ")}`);
  return shop;
});

/** How a shop reaches us. Empty until Joani picks a public address (docs/EARN.md); then the page shows it. */
const CONTACT = JSON.parse(readFileSync(join(ROOT, "data/contact.json"), "utf8")) as { email: string | null; whatsapp: string | null };
/** The "try it with your own prices" form, in English or Albanian (src/pages/for-shops.ts runs both). */
function tryForm(demoId: string, sq: boolean): string {
  const demo = SHOPS.find((s) => s.id === demoId)!, w = (en: string, al: string) => (sq ? al : en), on = (yes: boolean) => (yes ? " selected" : "");
  const example = ["cpu", "cooler", "motherboard", "ram", "gpu", "storage", "psu", "case"].flatMap((c) => Object.keys(demo.parts).map((id) => cat.get(id)!).filter((p) => p.category === c).slice(0, 6)).map((p) => `${partName(p)}\t${demo.parts[p.id].price}`).join("\n");
  return `<form id="try-form">
      <label>${w("Price list", "Lista e çmimeve")}<textarea id="try-list" required spellcheck="false" placeholder="AMD Ryzen 5 9600X    ${w("199.99", "20.000")}&#10;Corsair RM850e    ${w("129.99", "13.000")}"></textarea></label>
      <div class="two"><label>${w("Shop name", "Emri i dyqanit")}<input id="try-name" maxlength="60" autocomplete="organization" placeholder="${w("My shop", "Dyqani im")}"></label>
      <label>${w("Currency", "Monedha")}<select id="try-currency"><option value="EUR">Euro (€)</option><option value="ALL"${on(sq)}>${w("Lek (ALL)", "Lekë (ALL)")}</option><option value="USD">${w("US dollar ($)", "Dollar ($)")}</option><option value="GBP">${w("Pound (£)", "Paund (£)")}</option></select></label>
      <label>${w("WhatsApp (optional)", "WhatsApp (jo e detyrueshme)")}<input id="try-phone" inputmode="tel" autocomplete="tel" maxlength="30" placeholder="355 6X XXX XXXX"></label>
      <label>${w("Your customers read", "Klientët lexojnë")}<select id="try-lang"><option value="en">${w("English", "Anglisht")}</option><option value="sq"${on(sq)}>${w("Albanian (Shqip)", "Shqip")}</option></select></label></div>
      <label>${w("Or choose an Excel or CSV file", "Ose zgjidh një skedar Excel ose CSV")}<input id="try-file" type="file" accept=".xlsx,.csv,.txt,.tsv,text/csv,text/plain,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"></label>
      <div class="row"><button class="btn primary" type="submit">${w("Make my builder", "Krijo ndërtuesin tim")}</button><button class="btn" type="button" id="try-example" data-currency="${demo.currency}">${w("Use an example list", "Përdor një listë shembull")}</button></div>
    </form>
    <div id="try-out" aria-live="polite"></div>
    <pre id="example-list" hidden>${esc(example)}</pre>`;
}
function forShops(): string {
  const ways = [CONTACT.whatsapp ? `<a class="btn primary" href="https://wa.me/${esc(CONTACT.whatsapp)}">WhatsApp</a>` : "", CONTACT.email ? `<a class="btn" href="mailto:${esc(CONTACT.email)}">${esc(CONTACT.email)}</a>` : ""].join(" ").trim();
  return page({
    path: "/for-shops/", head: ALTERNATE, title: "3D PC builder for your computer shop | HoloRig", script: "/src/pages/for-shops.ts",
    description: "Let customers build a PC from your own stock in 3D. Every build is checked for fit, and the finished list comes to your WhatsApp or e-mail.",
    body: `<h1>A 3D PC builder for your shop</h1>
    <p class="lead">Your customers build a PC from the parts you sell, at your prices, and watch it come together in 3D. Then they send you the finished list.</p>
    <p><a class="btn primary" href="/shop/demo/">Try the demo shop</a> <a class="btn" href="#try">Use my price list</a></p>
    <a class="shop-shot" href="/shop/demo/"><img src="/builds-img/1440p.jpg" width="1200" height="630" alt="A PC in the 3D builder, glowing in sunset light"></a>
    <p><a href="/for-shops/sq/" hreflang="sq" lang="sq">Shqip</a></p>
    <h2>What it does for you</h2>
    <ul class="shop-points">
      <li><b>You get complete orders</b>The whole parts list arrives in one WhatsApp message or e-mail, with a link to the PC in 3D. You can also print it as an offer.</li>
      <li><b>Fewer wrong parts</b>It checks sockets, sizes, power and cables, and explains any problem in plain words.</li>
      <li><b>Only your parts</b>Your products, your prices, your name. No links to other stores.</li>
      <li><b>Helps beginners decide</b>They give a budget and it suggests a PC from your stock.</li>
      <li><b>Sell the rest too</b>Offer a monitor, Windows or your assembly fee as an extra. It goes into the same total and order.</li>
    </ul>
    <h2 id="try">See it with your own prices</h2>
    <p>Paste a few lines from your price list: a product name and a price on each line. You can copy the columns straight from Excel, or choose the file. If there is a stock column, we read that too. Your list stays in this browser.</p>
    ${tryForm("demo", false)}
    <h2>Good to know</h2>
    <ul>
      <li>We have measurements and specs for ${cat.all().length} parts. If you sell something we don't have, it needs adding before it shows up.</li>
      <li>It works on your own website (one line of code) or as a link you can share.</li>
      <li>The 3D parts are lookalikes with the right sizes, not photos of the exact products.</li>
      <li>It doesn't take payments. You confirm the price and stock with the customer yourself.</li>
    </ul>
    <h2>Put it on your site</h2>
    <p>Once your shop has its own page, this one line shows it on your website (it has to start with https://):</p>
    <pre class="code"><code>&lt;iframe src="%SITE_URL%/shop/demo/" title="Build your PC" style="width:100%;height:850px;border:0" allow="web-share; clipboard-write"&gt;&lt;/iframe&gt;</code></pre>
    ${ways ? `<h2>Want it for your shop?</h2><p>${ways}</p>` : ""}`,
  });
}

/** The same page for shops in Albania and Kosovo. */
const ALTERNATE = `\n  <link rel="alternate" hreflang="en" href="${SITE}/for-shops/">\n  <link rel="alternate" hreflang="sq" href="${SITE}/for-shops/sq/">`;
function forShopsSq(): string {
  const ways = [CONTACT.whatsapp ? `<a class="btn primary" href="https://wa.me/${esc(CONTACT.whatsapp)}">WhatsApp</a>` : "", CONTACT.email ? `<a class="btn" href="mailto:${esc(CONTACT.email)}">${esc(CONTACT.email)}</a>` : ""].join(" ").trim();
  return page({
    path: "/for-shops/sq/", lang: "sq", head: ALTERNATE, title: "Ndërtues PC-je në 3D për dyqanin tënd | HoloRig", script: "/src/pages/for-shops.ts",
    description: "Klientët ndërtojnë një PC në 3D me pjesët që shet ti. Çdo PC kontrollohet nëse pjesët përshtaten, dhe lista të vjen në WhatsApp ose e-mail.",
    body: `<h1>Ndërtues PC-je në 3D për dyqanin tënd</h1>
    <p class="lead">Klientët ndërtojnë një PC me pjesët që shet ti, me çmimet e tua, dhe e shohin në 3D. Pastaj të dërgojnë listën e plotë.</p>
    <p><a class="btn primary" href="/shop/demo-sq/">Provo dyqanin demo</a> <a class="btn" href="#try">Provo me çmimet e tua</a></p>
    <a class="shop-shot" href="/shop/demo-sq/"><img src="/builds-img/1440p.jpg" width="1200" height="630" alt="Një PC në ndërtuesin 3D"></a>
    <p><a href="/for-shops/" hreflang="en" lang="en">English</a></p>
    <h2>Çfarë fiton</h2>
    <ul class="shop-points">
      <li><b>Porosi të plota</b>E gjithë lista e pjesëve të vjen në një mesazh WhatsApp ose e-mail, me një link ku PC-ja shihet në 3D. Mund ta printosh edhe si ofertë.</li>
      <li><b>Më pak pjesë të gabuara</b>Kontrollon soketin, përmasat, fuqinë dhe kabllot, dhe e shpjegon çdo problem thjesht.</li>
      <li><b>Vetëm pjesët e tua</b>Produktet, çmimet dhe emri yt. Asnjë link për dyqane të tjera.</li>
      <li><b>Ndihmon fillestarët</b>Ata japin buxhetin dhe ai sugjeron një PC nga pjesët që shet ti.</li>
      <li><b>Shit edhe pjesën tjetër</b>Ofro monitorin, Windows-in ose montimin si shtesë. Hyjnë në të njëjtin total dhe në të njëjtën porosi.</li>
    </ul>
    <h2 id="try">Provoje me çmimet e tua</h2>
    <p>Ngjit disa rreshta nga lista jote: emri i produktit dhe çmimi në çdo rresht. Mund t'i kopjosh kolonat direkt nga Excel-i, ose të zgjedhësh skedarin. Nëse ka një kolonë për gjendjen, e lexojmë edhe atë. Lista mbetet në këtë shfletues.</p>
    ${tryForm("demo-sq", true)}
    <h2>Mirë të dihet</h2>
    <ul>
      <li>Çmimet mund të jenë në lekë ose në euro.</li>
      <li>Kemi përmasat dhe specifikimet e ${cat.all().length} pjesëve. Nëse shet diçka që nuk e kemi, duhet shtuar para se të shfaqet.</li>
      <li>Klientët e shohin ndërtuesin në shqip. Vetëm shënimet e vetë prodhuesve mbeten në anglisht.</li>
      <li>Pjesët në 3D janë të ngjashme dhe me përmasat e duhura, jo foto të produktit.</li>
      <li>Nuk merr pagesa. Çmimin dhe gjendjen i konfirmon ti me klientin.</li>
    </ul>
    ${ways ? `<h2>E do për dyqanin tënd?</h2><p>${ways}</p>` : ""}`,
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
for (const d of ["parts", "guides", "builds", "shop", "for-shops", "fit"]) rmSync(join(ROOT, d), { recursive: true, force: true });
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
write("for-shops/index.html", forShops());
write("for-shops/sq/index.html", forShopsSq());
write("fit/index.html", fitPage());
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
