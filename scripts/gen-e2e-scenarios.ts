/**
 * Finds, for every compatibility error the real catalog can produce, one build that triggers it with a single part
 * swap from a starter build (and the swap that caused it). Writes e2e/scenarios.json for the Playwright tests.
 *   npx vite-node scripts/gen-e2e-scenarios.ts
 */
import { writeFileSync } from "node:fs";
import { catalog } from "../src/logic/catalog";
import { evaluate, suggestFixes, withPart, RULE_IDS } from "../src/logic/compat";
import { PRESETS, getPreset } from "../src/logic/presets";
import { setPriceToday } from "../src/logic/prices";
import { encodeBuild } from "../src/logic/share";
import { CATEGORIES, copyBuild, type Build, type Category } from "../src/logic/types";

setPriceToday("2026-12-17");
const cat = catalog();
type Scenario = { code: string; preset: string; category: Category; partId: string; build: Build; fixable: boolean };
const found = new Map<string, Scenario>();

for (const pr of PRESETS) {
  const base = getPreset(pr.id)!.build;
  const baseCodes = new Set(evaluate(base, cat).issues.filter((i) => i.severity === "error").map((i) => i.code));
  for (const c of CATEGORIES) {
    for (const p of cat.list(c)) {
      const b = c === "ram" ? { ...copyBuild(base), ram: { id: p.id, qty: 1 } } : c === "fan" ? { ...copyBuild(base), fan: { id: p.id, qty: 1 } } : withPart(base, c, p.id, 0);
      const ev = evaluate(b, cat);
      for (const i of ev.issues) {
        if (i.severity !== "error" || baseCodes.has(i.code)) continue;
        const prev = found.get(i.code);
        const fixable = i.fix.length > 0 && suggestFixes(b, i, cat, { limit: 3 }).length > 0;
        // prefer scenarios with a one-click fix and the fewest other errors
        const others = ev.issues.filter((x) => x.severity === "error").length;
        const score = (fixable ? 0 : 100) + others;
        if (!prev || score < (prev as Scenario & { score: number }).score) found.set(i.code, Object.assign({ code: i.code, preset: pr.id, category: c, partId: p.id, build: b, fixable }, { score }));
      }
    }
  }
}
const list = [...found.values()].sort((a, b) => a.code.localeCompare(b.code)).map(({ score: _s, ...rest }: Scenario & { score?: number }) => rest);
writeFileSync("e2e/scenarios.json", JSON.stringify(list, null, 2) + "\n");
// a v1 (#b=) share code for the 1080p starter: old links must keep opening the same build
writeFileSync("e2e/share-v1.json", JSON.stringify({ preset: "1080p", code: encodeBuild(getPreset("1080p")!.build) }, null, 2) + "\n");
const errorRules = RULE_IDS.length;
console.log(`${list.length} error codes reachable with one real-part swap (of ${errorRules} rule ids, which include warnings/info).`);
console.log(list.map((s) => `${s.code}${s.fixable ? "" : " (no one-click fix)"}`).join("\n"));
