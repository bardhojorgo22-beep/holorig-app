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
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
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

const ROOT = join(import.meta.dirname, "..");
const cat = catalog();
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const SITE = "%SITE_URL%";
const REPO = "https://github.com/bardhojorgo22-beep/holorig-app";

function page(o: { path: string; title: string; description: string; body: string; nav?: "parts" | "guides" | "builds"; jsonld?: object[]; noindex?: boolean; image?: string; imageAlt?: string }): string {
  const t = esc(o.title), d = esc(o.description);
  const ld = (o.jsonld ?? []).map((j) => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, "\\u003c")}</script>`).join("\n  ");
  return `<!DOCTYPE html>
<html lang="en">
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
  ${ld}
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
      <nav aria-label="Footer"><a href="/builder/">Builder</a><a href="/parts/">Parts</a><a href="/builds/">Builds</a><a href="/guides/">Guides</a><a href="/about/">About</a><a href="/credits/">Credits &amp; 3D model licences</a><a href="/privacy/">Privacy</a><a href="${REPO}" rel="noopener">Source on GitHub</a></nav>
    </div>
  </footer>
  <script type="module" src="/src/pages/static.ts"></script>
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
for (const d of ["parts", "guides", "builds"]) rmSync(join(ROOT, d), { recursive: true, force: true });
write("parts/index.html", partsIndex());
for (const p of cat.all()) write(`parts/${p.id}/index.html`, partPage(p));
write("guides/index.html", guidesIndex());
for (const g of GUIDES) write(`guides/${g.slug}/index.html`, guidePage(g));
write("builds/index.html", buildsIndex());
for (const p of PRESETS) write(`builds/${p.id}/index.html`, buildPage(p));
write("404.html", notFound);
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
