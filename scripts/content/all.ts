/**
 * Every generated page, as data: scripts/gen-pages.ts writes them, tests/site.test.ts reads them. A page's address, its
 * date for the sitemap and whether search engines may list it all come from here.
 */
import { BIOS_PATH, biosPage, BOARDS_9800_PATH, boards9800Page } from "./bios-page";
import { budgetPage, budgetPath, BUDGETS, COST_PATH, costPage, UNDER_PATH, underPage } from "./budget-pages";
import { buildPage, buildParts, buildsIndex } from "./build-page";
import { chipNames, chipPage, PSU_PATH, psuPage, versusPage, VS_PATH } from "./card-pages";
import { CARD_FIT_PATH, cardFitPage, COOLER_FIT_PATH, coolerFitPage } from "./fit-pages";
import { glossaryPage, GLOSSARY_PATH } from "./glossary-page";
import { GUIDES } from "./guides";
import { guidePage, guidesIndex } from "./guide-page";
import { cat, page } from "./kit";
import { listPage, partsIndex } from "./list-page";
import { pic } from "./pictures";
import { chipPath, partPage } from "./part-page";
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
  body: `<div class="part-top"><div class="part-key"><h1>This part doesn't fit anywhere</h1><p class="lead">There's no page at this address. The link may be old, or it has a typo.</p>
    <form class="find" action="/parts/" role="search"><input type="search" name="q" placeholder="Search ${cat.all().filter((p) => !p.discontinued).length} parts" aria-label="Search the parts" autocomplete="off"><button class="btn primary" type="submit">Search</button></form>
    <p class="acts"><a class="btn" href="/builder/">Open the builder</a> <a class="btn" href="/builds/">Builds</a> <a class="btn" href="/guides/">Guides</a></p></div>
    <figure class="shot">${pic("/guide-img/exploded.webp", 960, 640, "A PC that has come apart: case, cooler, processor, drive, power supply and graphics card floating in the air", { eager: true })}</figure></div>`,
});

export function allPages(): Page[] {
  const day = "2026-12-29", tools: Page[] = [
    { path: CARD_FIT_PATH, html: cardFitPage(), updated: day }, { path: COOLER_FIT_PATH, html: coolerFitPage(), updated: day },
    { path: BIOS_PATH, html: biosPage(), updated: day }, { path: BOARDS_9800_PATH, html: boards9800Page(), updated: newest([day, priced(SOLD("motherboard"))]) },
    { path: COST_PATH, html: costPage(), updated: newest([day, priced(cat.all())]) }, { path: UNDER_PATH, html: underPage(), updated: newest([day, priced(cat.all())]) },
    { path: PSU_PATH, html: psuPage(), updated: newest([day, priced(SOLD("psu"))]) },
  ];
  const cards: Page[] = [...chipNames().map((n) => ({ path: chipPath(n), html: chipPage(n), updated: newest([day, priced(SOLD("gpu"))]) })), { path: VS_PATH, html: versusPage(), updated: newest([day, priced(SOLD("gpu"))]) }];
  const guides: Page[] = [...GUIDES.map((g) => ({ path: `/guides/${g.slug}/`, html: guidePage(g), updated: g.updated })), { path: GLOSSARY_PATH, html: glossaryPage(), updated: "2026-12-29" }, ...tools];
  const builds: Page[] = [...BUDGETS.map((b) => ({ path: budgetPath(b.usd), html: budgetPage(b), updated: newest([day, priced(cat.all())]) })), ...PRESETS.map((p) => ({ path: `/builds/${p.id}/`, html: buildPage(p), updated: newest([p.checked, priced(buildParts(p))]) }))];
  const parts: Page[] = cat.all().map((p) => ({ path: partPath(p), html: partPage(p), noindex: !!p.discontinued, updated: p.price_checked ?? undefined }));
  const lists: Page[] = CATEGORIES.map((c) => ({ path: listPath(c), html: listPage(c), updated: priced(SOLD(c)) }));
  return [
    { path: "/parts/", html: partsIndex(), updated: newest(parts.map((p) => p.updated)) }, ...lists, ...cards, ...parts,
    { path: "/guides/", html: guidesIndex(), updated: newest(guides.map((p) => p.updated)) }, ...guides,
    { path: "/builds/", html: buildsIndex(), updated: newest(builds.map((p) => p.updated)) }, ...builds,
    { path: "/404.html", html: notFound(), noindex: true },
  ];
}
