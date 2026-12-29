/** The written pages: every starter build has one, links between guides and builds work, and no part is left unexplained. */
import { describe, expect, it } from "vitest";
import { BUILD_PAGES } from "../scripts/content/builds";
import { statSync } from "node:fs";
import { allPages } from "../scripts/content/all";
import { TERM_GROUPS } from "../scripts/content/glossary-page";
import { psuExample, psuExampleText, socketTable } from "../scripts/content/guide-data";
import { ALL } from "../scripts/content/guide-page";
import { GUIDES, guideHtml } from "../scripts/content/guides";
import { GLOSSARY } from "../src/logic/glossary";
import { PRESETS } from "../src/logic/presets";
import { repairBuild } from "../src/logic/repair";
import { evaluate } from "../src/logic/compat";
import type { Category, Part } from "../src/logic/types";
import { Catalog } from "../src/logic/catalog";
import { cat } from "./helpers";

const slugs = new Set(GUIDES.map((g) => g.slug)), PAGES = allPages();

describe("written pages", () => {
  it("guides: 16, unique, with titles and descriptions a search result can show", () => {
    expect(GUIDES.length).toBe(16);
    expect(slugs.size).toBe(16);
    for (const g of GUIDES) {
      expect(g.title.length, g.slug).toBeLessThanOrEqual(65);
      expect(g.description.length, g.slug).toBeGreaterThan(60);
      expect(g.description.length, g.slug).toBeLessThanOrEqual(210);
    }
  });
  it("links from guides go to pages that exist", () => {
    const paths = new Set(PAGES.filter((p) => !p.noindex).map((p) => p.path));
    for (const g of GUIDES) {
      const links = [...guideHtml(g).matchAll(/href="(\/(?:guides|builds|parts)\/[^"#?]*)/g)].map((m) => m[1]);
      for (const l of [...links, ...g.next]) expect(paths.has(l), `${g.slug} -> ${l}`).toBe(true);
    }
  });
  it("every guide has a drawing with words, sources, a date, and three other pages to read next", () => {
    for (const g of GUIDES) {
      expect(g.art(), g.slug).toMatch(/<svg[^>]* role="img" aria-label="[^"]{20,}|<img [^>]*alt="[^"]{20,}/);
      expect(g.sources.length, g.slug).toBeGreaterThan(0);
      for (const [, u] of g.sources) expect(new URL(u).protocol, u).toBe("https:");
      expect(g.updated, g.slug).toMatch(/^\d{4}-\d\d-\d\d$/);
      expect(new Set(g.next).size, g.slug).toBe(3);
      expect(g.next, g.slug).not.toContain(`/guides/${g.slug}/`);
    }
  });
  it("the guides page lists every guide-like page once, in one group", () => {
    const listed = ALL.map((e) => e.path), own = PAGES.filter((p) => p.path.startsWith("/guides/") && p.path !== "/guides/").map((p) => p.path);
    expect(new Set(listed).size).toBe(listed.length);
    for (const p of own) expect(listed, p).toContain(p);
  });
  it("every step of the build has its number, a picture and a mistake to avoid or a next place to go", () => {
    const html = guideHtml(GUIDES.find((g) => g.slug === "how-to-build-a-pc")!), steps = html.split('<section class="step">').slice(1);
    expect(steps.length).toBe(9);
    steps.forEach((t, i) => {
      expect(t).toContain(`id="step-${i + 1}">${i + 1}. `);
      expect(t, `step ${i + 1}`).toMatch(/<figure/);
      expect(t, `step ${i + 1}`).toMatch(/Avoid:|<a href/);
    });
    for (const [, f] of html.matchAll(/src="(\/guide-img\/[^"?]+)/g)) expect(statSync(`public${f}`).size, f).toBeLessThan(40_000);
  });
  it("the power supply example is the sum the builder makes", () => {
    const { est: e } = psuExample(), t = psuExampleText();
    expect(e.cpuW + e.gpuW + e.restW).toBe(e.loadW);
    for (const w of [e.cpuW, e.gpuW, e.restW, e.loadW, e.recommendedW]) expect(t).toContain(`${w} W`);
    // "NVIDIA asks for more than the sum, so its number counts" has to stay true
    expect(e.gpuRecW).toBeGreaterThan(e.loadW * e.factor);
    expect(e.recommendedW).toBe(e.gpuRecW);
  });
  it("the socket guide covers every socket we list, with the right memory", () => {
    const t = socketTable();
    for (const x of new Set([...cat.list("cpu"), ...cat.list("motherboard")].map((p) => (p as Part<"cpu">).specs.socket))) expect(t).toContain(`<th>${x}</th>`);
    // "AM5 and LGA1851: DDR5 only. AM4: DDR4 only."
    for (const b of cat.list("motherboard") as Part<"motherboard">[]) if (b.specs.socket !== "LGA1700") expect(b.specs.memory_type, b.id).toBe(b.specs.socket === "AM4" ? "DDR4" : "DDR5");
  });
  it("the case guide's words hold in our list", () => {
    const cases = (cat.list("case") as Part<"case">[]).filter((c) => !c.discontinued);
    for (const c of cases) {
      const takes = c.specs.motherboard_support;
      if (["SFF", "Mini-ITX"].includes(c.specs.type)) expect(takes, c.id).toEqual(["Mini-ITX"]);
      if (c.specs.type === "Micro-ATX") { expect(takes, c.id).toContain("Micro-ATX"); expect(takes, c.id).not.toContain("ATX"); }
      if (/Tower/.test(c.specs.type)) for (const b of ["ATX", "Micro-ATX", "Mini-ITX"]) expect(takes, c.id).toContain(b);
    }
    const full = cases.filter((c) => c.specs.type === "Full Tower");
    expect(full.filter((c) => c.specs.motherboard_support.includes("E-ATX")).length * 2).toBeGreaterThan(full.length);
  });
  it("every word in the glossary has an entry of its own", () => {
    const has = new Set(TERM_GROUPS.flatMap((g) => Object.keys(g.terms)));
    expect(Object.keys(GLOSSARY).filter((k) => !has.has(k))).toEqual([]);
  });
  it("every starter build explains every part it has, and nothing it doesn't", () => {
    for (const p of PRESETS) {
      const c = BUILD_PAGES[p.id], b = p.build;
      const has = (["cpu", "gpu", "motherboard", "psu", "case", "cooler", "ram", "fan"] as const).filter((k) => b[k]) as Category[];
      expect(Object.keys(c.why).sort(), p.id).toEqual([...has, "storage"].sort());
      for (const g of c.guides) expect(slugs.has(g), `${p.id} -> ${g}`).toBe(true);
    }
  });
});

describe("when every price has run out", () => {
  it("Fix it for me still finds a repair, and doesn't invent a price change", () => {
    const old = new Catalog(cat.all().map((p) => ({ ...p, price_usd: null, price_checked: null }) as Part));
    const b = { ...PRESETS.find((p) => p.id === "1440p")!.build, cpu: "intel-core-ultra-5-225f" };
    expect(evaluate(b, old).errorCount).toBeGreaterThan(0);
    const fix = repairBuild(b, old, "cpu")!;
    expect(evaluate(fix.build, old).errorCount).toBe(0);
    expect(fix.build.cpu).toBe(b.cpu);
    expect(fix.delta).toBeNull();
  });
});
