/** The written guides: one page each, and the list of them. */
import { formatDate } from "../../src/logic/prices";
import { GUIDES } from "./guides";
import { crumbs, esc, page, SITE } from "./kit";

export function guidePage(g: (typeof GUIDES)[number]): string {
  const others = GUIDES.filter((x) => x.slug !== g.slug);
  return page({
    path: `/guides/${g.slug}/`, title: [`${g.title} | HoloRig guides`, `${g.title} | HoloRig`, g.title].find((t) => t.length <= 60)!, description: g.description, nav: "guides",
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

export function guidesIndex(): string {
  return page({
    path: "/guides/", title: "Beginner PC building guides | HoloRig", nav: "guides",
    description: "Plain-English guides for first-time PC builders: choosing the parts, building step by step, installing Windows, and what to do when the screen stays black.",
    body: `<h1>Guides</h1><p class="lead">Short guides for first-time builders. No jargon without an explanation.</p>
      <ul class="guide-list">${GUIDES.map((g) => `<li><a href="/guides/${g.slug}/"><b>${esc(g.title)}</b><span>${esc(g.short)}</span></a></li>`).join("")}</ul>`,
  });
}
