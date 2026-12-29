/** What the site says about its own checker has to be what the checker does. The numbers in the texts come from the engine; the words are held against it here. */
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BIOS_RULES, biosOf } from "../scripts/content/bios-page";
import { CHECKLIST, checksHtml, limitsHtml, topics } from "../scripts/content/checks";
import { facts } from "../scripts/content/facts";
import { GUIDES, guideHtml } from "../scripts/content/guides";
import { SOLD } from "../scripts/content/common";
import { cat } from "../scripts/content/kit";
import { pair } from "../scripts/content/pairs";
import { COOLER_TIGHT_MM, GPU_TIGHT_MM, HOT_CPU_W, RULE_IDS } from "../src/logic/compat";
import { explain } from "../src/logic/glossary";
import { cpuPower, FACTOR_ATX3, roundUpTo50 } from "../src/logic/power";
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
