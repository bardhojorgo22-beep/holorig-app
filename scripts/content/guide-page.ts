/** The guides: one page each with a drawing next to the answer, and the page that puts them in order. */
import { formatDate } from "../../src/logic/prices";
import { labelled } from "./article";
import { BIOS_PATH, BOARDS_9800_PATH } from "./bios-page";
import { COST_PATH, UNDER_PATH } from "./budget-pages";
import { PSU_PATH, VS_PATH } from "./card-pages";
import { CARD_FIT_PATH, COOLER_FIT_PATH } from "./fit-pages";
import { GLOSSARY_PATH } from "./glossary-page";
import { GUIDES, guideHtml, type Guide } from "./guides";
import { crumbs, esc, page, SITE } from "./kit";
import { pic } from "./pictures";

type Group = Guide["group"];
interface Entry { path: string; title: string; short: string; group: Group }
/** Every page a beginner can read: the guides, and the pages worked out from our list. */
export const ALL: Entry[] = [
  { path: COST_PATH, title: "What does a gaming PC cost?", short: "Where it starts for 1080p, 1440p and 4K, and what each budget buys.", group: "choose" },
  { path: UNDER_PATH, title: "A gaming PC for under $800", short: "What's possible, and the parts worth keeping from an old PC.", group: "choose" },
  ...GUIDES.map((g) => ({ path: `/guides/${g.slug}/`, title: g.title, short: g.short, group: g.group })),
  { path: CARD_FIT_PATH, title: "Will this graphics card fit my case?", short: "Pick a card and a case, and see it drawn to scale.", group: "choose" },
  { path: COOLER_FIT_PATH, title: "Will this CPU cooler fit my case?", short: "Pick a cooler and a case. Also: which CPUs come with a cooler.", group: "choose" },
  { path: PSU_PATH, title: "Which power supply for which graphics card?", short: "One table: watts and plugs for every chip.", group: "choose" },
  { path: BOARDS_9800_PATH, title: "Which motherboard for the Ryzen 7 9800X3D?", short: "Every board we list, and which ones start right away.", group: "choose" },
  { path: VS_PATH, title: "RTX 5070 Ti or RX 9070 XT?", short: "Side by side: price, size, power and plugs.", group: "choose" },
  { path: BIOS_PATH, title: "Do I need a BIOS update?", short: "Pick your CPU and board and find out before you buy.", group: "fix" },
  { path: GLOSSARY_PATH, title: "PC words, explained", short: "Every word on a spec sheet, in plain English.", group: "fix" },
];
const entry = (path: string): Entry => { const e = ALL.find((x) => x.path === path); if (!e) throw new Error(`No guide at ${path}`); return e; };
export const OG = (g: Group) => `/og/guides-${g}.jpg`;
const OG_ALT: Record<Group, string> = { choose: "A PC taken apart in 3D: case, board, cooler, graphics card and power supply floating next to each other", build: "A tower cooler standing on a motherboard, in 3D", fix: "An open PC that isn't switched on, in 3D" };
const cards = (l: Entry[]) => `<ul class="next">${l.map((e) => `<li><a href="${e.path}"><b>${esc(e.title)}</b><span>${esc(e.short)}</span></a></li>`).join("")}</ul>`;

export function guidePage(g: Guide): string {
  const html = labelled(guideHtml(g)), cut = html.indexOf("</p>") + 4, lead = html.slice(0, cut), rest = html.slice(cut), path = `/guides/${g.slug}/`;
  // what belongs to the answer stays next to the drawing: everything before the first heading (or the block it is in, when that leaves with its prices)
  const h = rest.search(/<h2|<section|<div data-checked/), top = h < 0 ? "" : rest.slice(0, h), body = h < 0 ? rest : rest.slice(h);
  return page({
    path, title: [`${g.title} | HoloRig guides`, `${g.title} | HoloRig`, g.title].find((t) => t.length <= 60)!, description: g.description, nav: "guides", image: OG(g.group), imageAlt: OG_ALT[g.group],
    body: `<nav class="crumbs" aria-label="Breadcrumb"><a href="/guides/">Guides</a></nav>
    <h1>${esc(g.title)}</h1>
    <div class="part-top"><div class="part-key">${lead}${top}</div>${g.art()}</div>${body}
    <h2>Read next</h2>${cards(g.next.map(entry))}
    <h2>Sources</h2><p>Checked on ${formatDate(g.updated)}:</p><ul class="links">${g.sources.map(([t, u]) => `<li><a href="${esc(u)}" rel="noopener">${esc(t)}</a></li>`).join("")}</ul>`,
    jsonld: [
      crumbs([["Guides", "/guides/"], [g.title, path]]),
      { "@context": "https://schema.org", "@type": "Article", headline: g.title, description: g.description, author: { "@type": "Organization", name: "HoloRig", url: `${SITE}/` }, publisher: { "@type": "Organization", name: "HoloRig", url: `${SITE}/` }, image: `${SITE}${OG(g.group)}`, mainEntityOfPage: `${SITE}${path}`, datePublished: g.updated, dateModified: g.updated },
    ],
  });
}

const PATH: { href: string; img: string; alt: string; title: string; text: string }[] = [
  { href: COST_PATH, img: "parts", alt: "A PC with its parts floating apart", title: "Set a budget", text: "What a gaming PC costs, and what a bit more money changes." },
  { href: "/builder/#guide", img: "cpu", alt: "A processor in its socket", title: "Pick the parts", text: "Answer three questions, or pick each part yourself. The builder checks that they fit." },
  { href: "/guides/first-pc-build-checklist/", img: "ram", alt: "Memory sticks on a motherboard", title: "Check before you buy", text: "One list for the parts, one for the tools." },
  { href: "/guides/how-to-build-a-pc/", img: "gpu", alt: "A graphics card in an open case", title: "Build it", text: "Nine steps, each with a picture and the mistake to avoid." },
  { href: "/guides/install-windows-on-a-new-pc/", img: "done", alt: "A finished PC with its lights on", title: "Install Windows", text: "From a USB stick, with the drivers ready." },
];
const GROUPS: { id: Group; title: string; text: string }[] = [
  { id: "choose", title: "Choose the parts", text: "Before you spend money." },
  { id: "build", title: "Put it together", text: "While the screwdriver is out." },
  { id: "fix", title: "Something's wrong, or unclear", text: "Start with the first one if the screen stays black." },
];
export function guidesIndex(): string {
  return page({
    path: "/guides/", title: "Beginner PC building guides | HoloRig", nav: "guides", image: OG("choose"), imageAlt: OG_ALT.choose,
    description: "Plain-English guides for first-time PC builders: choosing the parts, building step by step, installing Windows, and what to do when the screen stays black.",
    body: `<div class="g-top"><div><h1>PC building guides</h1><p class="lead">Never built a PC? Follow the five steps below. Everything else is here when you need it.</p></div>
      <a class="g-help" href="/guides/pc-wont-turn-on-or-no-display/"><b>Black screen?</b><span>What to check, in order. It's usually a loose plug.</span></a></div>
      <h2>Your first PC in five steps</h2>
      <ol class="g-path">${PATH.map((s, i) => `<li><a href="${s.href}">${pic(`/guide-img/s-${s.img}.webp`, 480, 320, s.alt, { eager: i === 0 })}<b><span class="g-n">${i + 1}</span> ${esc(s.title)}</b><span>${esc(s.text)}</span></a></li>`).join("")}</ol>
      ${GROUPS.map((g) => `<h2 id="${g.id}">${esc(g.title)}</h2><p class="g-say">${esc(g.text)}</p>${cards(ALL.filter((e) => e.group === g.id))}`).join("\n      ")}`,
    jsonld: [{ "@context": "https://schema.org", "@type": "ItemList", itemListElement: ALL.map((e, i) => ({ "@type": "ListItem", position: i + 1, name: e.title, url: `${SITE}${e.path}` })) }],
  });
}
