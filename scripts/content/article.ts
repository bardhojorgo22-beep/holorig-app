/** The shell of the pages that are half guide, half data: answer on top, a drawing beside it, sources and dates below. */
import { formatDate } from "../../src/logic/prices";
import { crumbs, esc, page, SITE } from "./kit";

export interface Article {
  path: string;
  /** The browser title, 60 letters at most. */
  title: string;
  h1: string;
  description: string;
  /** The answer, in at most two sentences. HTML. */
  lead: string;
  /** Next to the answer. HTML. */
  side?: string;
  /** Under the answer, still next to the drawing. HTML. */
  top?: string;
  body?: string;
  /** Instead of `side`, `top` and `body`: a side column that stays in view (picture, sum, buttons), and the page next to it. */
  sheet?: { side: string; main: string };
  crumbs: [string, string][];
  nav: "parts" | "guides" | "builds";
  /** When the reasoning was last checked (YYYY-MM-DD). */
  updated: string;
  sources?: [string, string][];
  /** Links at the end: [text, address]. */
  next?: [string, string][];
  /** The picture shown when the page is shared; without one, the site's own. */
  image?: string;
  imageAlt?: string;
  head?: string;
  main?: string;
  jsonld?: object[];
}
/** On a phone a wide table's rows become small cards, so each cell gets its heading (src/styles/pages.css). */
export const labelled = (html: string): string => html.replace(/<table class="mini wide[^]*?<\/table>/g, (t) => {
  const heads = [...t.matchAll(/<th(?: class="[^"]*")?>([^<]*)<\/th>/g)].slice(0, t.slice(0, t.indexOf("</thead>")).split("<th").length - 2).map((m) => m[1]);
  return t.replace(/<tbody>[^]*<\/tbody>/, (b) => b.replace(/<tr>[^]*?<\/tr>/g, (r) => { let k = 0; return r.replace(/<td/g, () => `<td data-h="${heads[++k] ?? ""}"`); }));
});
/** The side column comes first in the page, so on a phone the sum and the buttons are on top. */
export const sheet = (lead: string, s: { side: string; main: string }): string => `<p class="lead">${lead}</p>
    <div class="bp-cols"><div class="bp-side"><div class="bp-stick">${s.side}</div></div><div class="bp-main">${labelled(s.main)}</div></div>`;
export function article(a: Article): string {
  return page({
    path: a.path, title: a.title, description: a.description, nav: a.nav, head: a.head, main: a.main, image: a.image, imageAlt: a.imageAlt,
    body: `<nav class="crumbs" aria-label="Breadcrumb">${a.crumbs.map(([t, h]) => `<a href="${h}">${esc(t)}</a>`).join(" › ")}</nav>
    <h1>${esc(a.h1)}</h1>
    ${a.sheet ? sheet(a.lead, a.sheet) : a.side ? `<div class="part-top"><div class="part-key"><p class="lead">${a.lead}</p>${a.top ?? ""}</div>${a.side}</div>` : `<p class="lead">${a.lead}</p>${a.top ?? ""}`}
    ${labelled(a.body ?? "")}
    ${a.next?.length ? `<h2>Read next</h2><p class="pills">${a.next.map(([t, h]) => `<a href="${h}">${esc(t)}</a>`).join("")}</p>` : ""}
    ${a.sources?.length ? `<h2>Sources</h2><p>Checked on ${formatDate(a.updated)}:</p><ul class="links">${a.sources.map(([t, u]) => `<li><a href="${esc(u)}" rel="noopener">${esc(t)}</a></li>`).join("")}</ul>` : ""}`,
    jsonld: [crumbs([...a.crumbs, [a.h1, a.path]]), { "@context": "https://schema.org", "@type": "Article", headline: a.h1, description: a.description, author: { "@type": "Organization", name: "HoloRig", url: `${SITE}/` }, publisher: { "@type": "Organization", name: "HoloRig", url: `${SITE}/` }, image: `${SITE}${a.image ?? "/og.jpg"}`, mainEntityOfPage: `${SITE}${a.path}`, datePublished: a.updated, dateModified: a.updated }, ...(a.jsonld ?? [])],
  });
}
