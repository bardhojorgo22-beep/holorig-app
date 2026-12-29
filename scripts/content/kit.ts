/**
 * What every generated page shares: the HTML shell, dated prices that hide themselves, and small text helpers.
 * scripts/gen-pages.ts writes the pages; the files next to this one make them.
 */
import { catalog } from "../../src/logic/catalog";
import { buyerNotes } from "../../src/logic/price-note";
import { ageDays, formatDate, formatMoney, inStock, LAST_SEEN_DAYS, lastSeenLater, lastSeenText, listingUrl, NO_PRICE, shownPrice, STALE_DAYS } from "../../src/logic/prices";
import type { Part } from "../../src/logic/types";

export const cat = catalog();
export const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
export const SITE = "%SITE_URL%";
export const REPO = "https://github.com/bardhojorgo22-beep/holorig-app";

export function page(o: { path: string; title: string; description: string; body: string; nav?: "parts" | "guides" | "builds"; jsonld?: object[]; noindex?: boolean; lang?: string; plain?: { other: string; otherName: string; privacy: string }; head?: string; script?: string; main?: string; image?: string; imageAlt?: string }): string {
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

export const crumbs = (items: [string, string][]) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: items.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: `${SITE}${path}` })),
});

/** After a price has run out: no promise that it comes back. */
export const GONE = `<b>${NO_PRICE}</b>. The store links on this page show what it costs today.`;
/**
 * Reference price: amount, day, shop and what a buyer should know about it. Pages are static, prices are not, so the row
 * carries what it has to say later: "No current price", with the old amount named as old until it is 30 days old, then
 * without it (STALE_SCRIPT). The same words are used when the page is built after that day.
 */
export function priceBlock(p: Part): string {
  if (p.discontinued) {
    return `<p class="price-row"><b>${p.discontinued_reason === "marketplace-only" ? "Only sold by marketplace sellers" : "No longer sold new"}</b>. ${p.discontinued_reason === "marketplace-only" ? "None of the shops we use sells it itself right now, so we show no price" : "The shops we use no longer sell it new, so we show no price"}. It stays here for old builds and links.</p>`;
  }
  const v = shownPrice(p), ebay = p.price_usd !== null ? `<div data-ebay="${esc(p.id)}" data-ebay-style="line"></div>` : "";
  const later = v === null ? lastSeenText(p) : lastSeenLater(p), old = later ? `<b>${NO_PRICE}</b>. ${esc(later)}` : GONE;
  const life = later ? ` data-checked="${p.price_checked}" data-stale="${esc(old)}" data-gone="${esc(GONE)}"` : "";
  if (v === null) return `<p class="price-row"${life}>${old}</p>${ebay}`;
  const url = listingUrl(p), shop = p.price_source ? ` at ${url ? `<a href="${esc(url)}" rel="nofollow noopener">${esc(p.price_source)}</a>` : esc(p.price_source)}` : "";
  const oos = inStock(p) ? "" : ` <span class="badge-oos">Out of stock</span>`;
  return `<p class="price-row"${life}><b>${formatMoney(v)}</b>${oos}${shop}, checked on ${formatDate(p.price_checked!)}. ${esc(buyerNotes(p).join(" "))} Not a live price.</p>${ebay}`;
}
/**
 * Anything that rests on a price carries the date that price was checked (data-checked). Once it is over 14 days old it
 * becomes its data-stale text, and its data-gone text after 30 days, also when the page was never rebuilt. An empty
 * data-stale removes it: sentences that only make sense with a price, and the price data for search engines.
 * ?today=2027-01-20 shows the page as it will be then, like in the builder.
 */
export const STALE_SCRIPT = `<script>(function(){var q=/[?&]today=(\\d{4}-\\d\\d-\\d\\d)/.exec(location.search),n=Math.max(Date.now(),q?Date.parse(q[1]):0);document.querySelectorAll("[data-checked]").forEach(function(e){var a=Math.floor((n-Date.parse(e.getAttribute("data-checked")))/864e5),s=e.getAttribute("data-stale"),g=e.getAttribute("data-gone");if(!(a>${STALE_DAYS}))return;if(!s){e.remove();return}e.innerHTML=a>${LAST_SEEN_DAYS}&&g!==null?g:s;e.removeAttribute("data-checked")})})()</script>`;
/** HTML that is only true while its prices are current. `dates`: when each price in it was checked. */
export function whileFresh(dates: string[], html: string, stale = "", tag = "span"): string {
  const oldest = dates.slice().sort()[0];
  // built after that day already: the page says it itself, without waiting for the script
  if (!oldest || ageDays(oldest) > STALE_DAYS) return stale ? `<${tag}>${stale}</${tag}>` : "";
  return `<${tag} data-checked="${oldest}" data-stale="${esc(stale)}">${html}</${tag}>`;
}
