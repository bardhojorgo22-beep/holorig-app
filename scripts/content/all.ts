/**
 * Every generated page, as data: scripts/gen-pages.ts writes them, tests/site.test.ts reads them. A page's address, its
 * date for the sitemap and whether search engines may list it all come from here.
 */
import { buildPage, buildParts, buildsIndex } from "./build-page";
import { glossaryPage, GLOSSARY_PATH } from "./glossary-page";
import { GUIDES } from "./guides";
import { guidePage, guidesIndex } from "./guide-page";
import { cat, page } from "./kit";
import { listPage, partsIndex } from "./list-page";
import { partPage } from "./part-page";
import { listPath, partPath, SOLD } from "./common";
import { PRESETS } from "../../src/logic/presets";
import { CATEGORIES, type Part } from "../../src/logic/types";

export interface Page {
  /** "/parts/cpus/", or "/404.html". */
  path: string;
  html: string;
  /** Built, but not for search engines: not in the sitemap, and no page that is may link to it. */
  noindex?: boolean;
  /** When its content last really changed (YYYY-MM-DD), where we know it. */
  updated?: string;
}

const newest = (l: (string | null | undefined)[]): string | undefined => l.filter((d): d is string => !!d).sort().at(-1);
const priced = (l: Part[]) => newest(l.map((p) => p.price_checked));

const notFound = (): string => page({
  path: "/404.html", title: "Page not found | HoloRig", description: "This page doesn't exist.", noindex: true,
  body: `<h1>We can't find that page</h1><p class="lead">The link may be old, or the address has a typo.</p>
  <p><a class="btn primary" href="/builder/">Open the builder</a> <a class="btn" href="/parts/">Parts</a> <a class="btn" href="/builds/">Builds</a> <a class="btn" href="/guides/">Guides</a></p>`,
});

export function allPages(): Page[] {
  const guides: Page[] = [...GUIDES.map((g) => ({ path: `/guides/${g.slug}/`, html: guidePage(g), updated: g.updated })), { path: GLOSSARY_PATH, html: glossaryPage(), updated: "2026-12-29" }];
  const builds: Page[] = PRESETS.map((p) => ({ path: `/builds/${p.id}/`, html: buildPage(p), updated: newest([p.checked, priced(buildParts(p))]) }));
  const parts: Page[] = cat.all().map((p) => ({ path: partPath(p), html: partPage(p), noindex: !!p.discontinued, updated: p.price_checked ?? undefined }));
  const lists: Page[] = CATEGORIES.map((c) => ({ path: listPath(c), html: listPage(c), updated: priced(SOLD(c)) }));
  return [
    { path: "/parts/", html: partsIndex(), updated: newest(parts.map((p) => p.updated)) }, ...lists, ...parts,
    { path: "/guides/", html: guidesIndex(), updated: newest(guides.map((p) => p.updated)) }, ...guides,
    { path: "/builds/", html: buildsIndex(), updated: newest(builds.map((p) => p.updated)) }, ...builds,
    { path: "/404.html", html: notFound(), noindex: true },
  ];
}
