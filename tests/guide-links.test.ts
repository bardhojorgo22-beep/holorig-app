/** The builder's links to our guides go to guides that exist. */
import { readdirSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { GUIDES } from "../scripts/content/guides";

it("every guide the builder links to exists", () => {
  const slugs = new Set(GUIDES.map((g) => g.slug)), files = [...readdirSync("src/ui").map((f) => `src/ui/${f}`), "src/pages/builder.ts", "src/logic/steps.ts", "builder/index.html"], used = new Map<string, string>();
  for (const f of files) {
    const t = readFileSync(f, "utf8");
    for (const m of t.matchAll(/\/guides\/([a-z0-9-]+)\//g)) used.set(m[1], f);
  }
  // the ones named in a list: [rule, slug, title] in issues.ts, guide: slug in partlist.ts
  for (const m of readFileSync("src/ui/issues.ts", "utf8").matchAll(/^ .*?\/, "([a-z0-9-]+)", "/gm)) used.set(m[1], "src/ui/issues.ts");
  for (const m of readFileSync("src/ui/partlist.ts", "utf8").matchAll(/guide: \[?"([a-z0-9-]+)"/g)) used.set(m[1], "src/ui/partlist.ts");
  expect(used.size).toBeGreaterThan(5);
  expect([...used].filter(([s]) => !slugs.has(s))).toEqual([]);
});
