/** What the site says about its own checker has to be what the checker does. The numbers in the texts come from the engine; the words are held against it here. */
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BIOS_RULES, biosOf } from "../scripts/content/bios-page";
import { BUILD_PAGES, buildWords } from "../scripts/content/builds";
import { CHECKLIST, checksHtml, limitsHtml, topics } from "../scripts/content/checks";
import { facts } from "../scripts/content/facts";
import { GUIDES, guideHtml } from "../scripts/content/guides";
import { SOLD } from "../scripts/content/common";
import { fitOf } from "../scripts/content/fit-pages";
import { cat } from "../scripts/content/kit";
import { pair } from "../scripts/content/pairs";
import { COOLER_TIGHT_MM, GPU_TIGHT_MM, HOT_CPU_W, RULE_IDS } from "../src/logic/compat";
import { Catalog, resolve } from "../src/logic/catalog";
import { explain } from "../src/logic/glossary";
import { cpuPower, FACTOR_ATX3, roundUpTo50 } from "../src/logic/power";
import { PRESETS } from "../src/logic/presets";
import type { Part } from "../src/logic/types";

const guide = (slug: string) => guideHtml(GUIDES.find((g) => g.slug === slug)!);

describe("the site's words about the checker", () => {
  it("the About page has a place for every rule, once: decide what it says when you add one (scripts/content/checks.ts)", () => {
    const said = topics(cat).flatMap((t) => t.rules);
    expect(said.slice().sort()).toEqual([...RULE_IDS, "PAIRING"].sort());
  });
  it("every line with a tick in the checklist has a rule behind it", () => {
    for (const [text, rule] of CHECKLIST) expect(rule === "MISSING" || (RULE_IDS as readonly string[]).includes(rule), text).toBe(true);
    expect(guide("first-pc-build-checklist").split("<li>").length).toBeGreaterThan(CHECKLIST.length);
  });
  it("the counts of what isn't known are those of the data", () => {
    const cases = (cat.list("case") as Part<"case">[]).filter((c) => !c.discontinued), html = limitsHtml(cat);
    expect(html).toContain(`limit in mm for ${cases.filter((c) => c.specs.max_gpu_thickness_mm != null).length} of our ${cases.length} cases`);
    // a case with no place for a radiator at the front has an empty list there, not a missing one
    const front = cases.filter((c) => (c.specs.radiator_support?.front ?? []).length > 0);
    expect(front.length).toBeLessThan(cases.length);
    expect(html).toContain(`of the ${front.length} cases that take a radiator there`);
    expect(checksHtml(cat) + html).not.toMatch(/undefined|NaN|null| 0 of /);
  });
  it("the guides use the checker's own limits", () => {
    expect(guide("air-cooler-vs-aio")).toContain(`With ${COOLER_TIGHT_MM} mm or less to spare`);
    expect(guide("air-cooler-vs-aio")).toContain(`more than ${HOT_CPU_W} W`);
    expect(guide("pc-case-sizes")).toContain(`Leave ${GPU_TIGHT_MM} mm or more`);
    expect(explain("clearance")).toContain(`Under ~${GPU_TIGHT_MM} mm for a graphics card is tight`);
  });
  it("the power guide's sum is the checker's", () => {
    expect(FACTOR_ATX3, 'the guide says "a quarter on top"').toBe(1.25);
    expect(roundUpTo50(501), 'the guide says "round up to the next 50 W"').toBe(550);
    const i9 = (cat.list("cpu") as Part<"cpu">[]).find((c) => c.model === "Core i9-14900K")!;
    expect(guide("how-much-psu-do-i-need")).toContain(`${cpuPower(i9).w} W for a Core i9-14900K`);
  });
  it("the BIOS page never says \"no update needed\" about two parts the checker has something against", () => {
    let pairs = 0;
    for (const c of SOLD("cpu")) for (const b of SOLD("motherboard")) {
      if (c.specs.socket !== b.specs.socket) continue;
      pairs++;
      const against = pair(c, b).issues.filter((i) => i.code.startsWith("CPU-") && i.severity !== "info");
      expect(against.filter((i) => !(BIOS_RULES as Set<string>).has(i.code)).map((i) => i.code), `${c.id} + ${b.id}`).toEqual([]);
      if (against.length) expect(["m", "b"], `${c.id} + ${b.id}`).toContain(biosOf(c, b).code);
    }
    expect(pairs).toBeGreaterThan(300);
  });
  it("every %NAME% in the hand-written pages has a value", () => {
    const f = { ...facts(cat), SITE_URL: "x" } as Record<string, string>;
    for (const d of ["about", "credits", "privacy", "."]) for (const file of readdirSync(d).filter((x) => x === "index.html"))
      for (const [, k] of readFileSync(`${d}/${file}`, "utf8").matchAll(/%([A-Z_]+)%/g)) expect(f[k], `${d}/${file}: %${k}%`).toBeTruthy();
  });
});

describe("the words on the starter builds are true for their parts", () => {
  const of = (id: string) => { const p = PRESETS.find((x) => x.id === id)!; return { ...resolve(p.build, cat), words: buildWords(p) }; };
  it("no size or wattage of a case, power supply, card or cooler is typed into the text", () => {
    // what is left are numbers that aren't a spec of one of the build's parts
    const fine = /a 750 W power supply now|16-pin|8-pin/g;
    const typed = Object.entries(BUILD_PAGES).flatMap(([id, c]) => (JSON.stringify(c).replace(fine, "").match(/\d[\d.]* ?-?(?:mm|W|litres?)\b/g) ?? []).map((m) => `${id}: ${m}`));
    expect(typed).toEqual([]);
  });
  it("every {{part.spec}} finds its number, on pages of the right length", () => {
    for (const p of PRESETS) {
      const w = buildWords(p);
      expect(JSON.stringify(w), p.id).not.toMatch(/\{\{|undefined|NaN|null/);
      expect(w.description.length, p.id).toBeLessThanOrEqual(160);
    }
  });
  it("a sentence whose number isn't known any more leaves the page, and the rest stays", () => {
    const p = PRESETS.find((x) => x.id === "sff-value")!, id = p.build.case!;
    const less = new Catalog(cat.all().map((x) => (x.id === id ? { ...x, specs: { ...x.specs, max_gpu_length_mm: null } } : x) as Part));
    const now = buildWords(p).change.join(" "), then = buildWords(p, less).change.join(" ");
    expect(now).toContain("the case takes cards up to");
    expect(then).not.toMatch(/cards up to|null| mm/);
    expect(then).toContain("Check the power supply when you swap.");
  });
  it("the claims around those numbers hold", () => {
    for (const p of PRESETS) {
      const b = resolve(p.build, cat);
      expect(b.psu!.specs.wattage_w, p.id).toBeGreaterThanOrEqual(b.gpu!.specs.recommended_psu_w ?? 0);
      if (/16-pin/.test(buildWords(p).why.psu!)) expect(b.psu!.specs.connector_12v2x6_count, p.id).toBeGreaterThan(0);
      if (/fits almost any case/.test(buildWords(p).why.gpu!)) expect(SOLD("case").filter((c) => "yt".includes(fitOf(b.gpu!, c).code)).length / SOLD("case").length, p.id).toBeGreaterThan(0.85);
    }
    const work = of("workstation"), tiny = of("sff"), small = of("sff-value"), big = of("4k");
    expect(work.case!.specs.radiator_support!.top).toContain(work.cooler!.specs.radiator_mm);
    expect(tiny.case!.specs.motherboard_support).toEqual(["Mini-ITX"]);
    expect(tiny.case!.specs.psu_form_factor).not.toContain("ATX");
    expect(tiny.gpu!.dimensions.thickness_mm!).toBeLessThanOrEqual(tiny.case!.specs.max_gpu_thickness_mm!);
    expect(tiny.case!.specs.layouts!.length).toBeGreaterThan(1); // "movable middle wall"
    expect(small.case!.specs.psu_form_factor).toContain("ATX");
    expect(big.case!.specs.included_fans).toMatch(/1[4-9]0 ?mm front/);
  });
  it("the short lines under the pictures name the same sizes (src/logic/presets.ts)", () => {
    for (const p of PRESETS) {
      const b = resolve(p.build, cat), has = (re: RegExp) => re.exec(p.blurb)?.[1];
      const said: [string | undefined, number][] = [[has(/(\d+)-litre/), Math.floor(b.case!.specs.volume_l ?? 0)], [has(/(\d+) W power supply/), b.psu!.specs.wattage_w], [has(/(\d+) mm liquid/), b.cooler?.specs.radiator_mm ?? 0], [has(/a (\d+) W \d+-core/), b.cpu!.specs.tdp_w]];
      for (const [text, spec] of said) if (text) expect(+text, `${p.id}: ${p.blurb}`).toBe(spec);
    }
  });
  it("the power supply list's two examples are what the makers ask for", () => {
    const asks = (chip: RegExp) => [...new Set(SOLD("gpu").filter((g) => chip.test(g.model)).map((g) => g.specs.recommended_psu_w))];
    expect(asks(/RTX 5060(?! Ti)/), 'list-page.ts says "550 W with an RTX 5060"').toEqual([550]);
    expect(asks(/RTX 5080/), 'list-page.ts says "850 W with an RTX 5080"').toEqual([850]);
  });
});
