/** The home page's generated parts: what it says about money and fit is what the builder says. */
import { existsSync, readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { evaluate, withPart } from "../src/logic/compat";
import { GUIDE_USES, parseGuide } from "../src/logic/guide-link";
import { PRESETS } from "../src/logic/presets";
import { buildForMe } from "../src/logic/wizard";
import { CLASH_LINK, homeFacts } from "../scripts/content/home";
import { cat } from "../scripts/content/kit";

const html = readFileSync("index.html", "utf8");
describe("home page", () => {
  let facts: Record<string, string>;
  beforeAll(() => { facts = homeFacts(); });
  afterAll(() => { vi.useRealTimers(); });

  it("promises for a budget exactly the PC that Build for me then shows", () => {
    const budgets = JSON.parse(facts.HOME_BUDGETS) as Record<string, [number, string, string, string][]>;
    expect(Object.keys(budgets).sort()).toEqual([...GUIDE_USES].sort());
    for (const use of GUIDE_USES) {
      const rows = budgets[use];
      expect(rows.length, use).toBeGreaterThan(1);
      expect(rows.map((r) => r[0])).toEqual([...rows.map((r) => r[0])].sort((a, b) => a - b));
      for (const usd of [800, 1000, 1300, 1750, 2400, 4000]) {
        const best = rows.filter((r) => r[0] <= usd).at(-1), r = buildForMe(usd, use, cat);
        expect(r?.totalUsd ?? null, `${use} ${usd}`).toBe(best?.[0] ?? null);
      }
      for (const [, last, gets, contents] of rows) {
        expect(last).toMatch(/^\d{4}-\d\d-\d\d$/);
        expect(gets).not.toMatch(/undefined|null|fps/i);
        expect(contents).toMatch(/GB of memory/);
      }
    }
  });

  it("has a picture, a page link and a 3D link for every starter build, and dates every price", () => {
    for (const p of PRESETS) {
      expect(existsSync(`public/home-img/${p.id}.webp`), p.id).toBe(true);
      expect(facts.HOME_BUILDS).toContain(`href="/builds/${p.id}/"`);
      expect(facts.HOME_BUILDS).toContain(`href="/builder/#preset=${p.id}"`);
    }
    for (const m of (facts.HOME_BUILDS + facts.HOME_PRICES).matchAll(/<b>\$[\d,.]+<\/b>/g)) expect((facts.HOME_BUILDS + facts.HOME_PRICES).slice(0, m.index).lastIndexOf("data-checked"), m[0]).toBeGreaterThan(-1);
  });

  it("shows a clash the checker really reports", () => {
    const base = PRESETS.find((p) => p.id === CLASH_LINK.preset)!.build, issues = evaluate(withPart(base, "gpu", CLASH_LINK.gpu), cat).issues.filter((i) => i.severity === "error");
    expect(issues.map((i) => i.code)).toEqual(["CASE-GPU-LEN"]);
    expect(facts.HOME_CLASH).toContain(issues[0].message);
  });

  it("is written for visitors of the free site, asks with real controls, and links to the guide", () => {
    const main = /<main[\s\S]*<\/main>/.exec(html)![0];
    expect(main).not.toMatch(/for-shops|\/shop\/|affiliate|bottleneck|\bfps\b/i);
    expect(main).not.toMatch(/—/);
    expect([...main.matchAll(/name="screen" value="([^"]+)"/g)].map((m) => m[1]).every((u) => (GUIDE_USES as readonly string[]).includes(u))).toBe(true);
    expect(parseGuide("#guide=gaming-1440,1500")).toMatchObject({ use: "gaming-1440", budget: 1500 });
    for (const m of main.matchAll(/%([A-Z_]+)%/g)) if (m[1].startsWith("HOME")) expect(facts[m[1]], m[1]).toBeTruthy();
    for (const m of main.matchAll(/src="(\/[^"]+\.(?:webp|jpg))"/g)) expect(existsSync(`public${m[1]}`), m[1]).toBe(true);
  });
});
