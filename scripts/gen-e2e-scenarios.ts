/**
 * Finds, for every compatibility error the real catalog can produce, one build that triggers it with a single part
 * swap from a starter build (and the swap that caused it). Writes e2e/scenarios.json for the Playwright tests.
 *   npx vite-node scripts/gen-e2e-scenarios.ts
 */
import { writeFileSync } from "node:fs";
import { catalog } from "../src/logic/catalog";
import { evaluate, suggestFixes, withPart, RULE_IDS } from "../src/logic/compat";
import { PRESETS, presetBuild } from "../src/logic/presets";
import { setPriceToday } from "../src/logic/prices";
import { CATEGORIES, copyBuild, type Build, type Category } from "../src/logic/types";

setPriceToday("2026-12-17");
const cat = catalog();
type Scenario = { code: string; preset: string; category: Category; partId: string; build: Build; fixable: boolean };
const found = new Map<string, Scenario>();

/**
 * Starting builds: what "#preset=<id>" opens (the priced version, or the preset as written when it can't be fully
 * priced), plus the 1440p and 4K starters as they were before the priced-parts presets (its card has a confirmed board power,
 * so a too-small PSU is a hard error rather than an "unconfirmed" warning). The test opens the page with the preset,
 * then sets the scenario build, so the starting build only needs to be a real one.
 */
const LEGACY_1440P: Build = {
  cpu: "amd-ryzen-7-9800x3d", cooler: "thermalright-phantom-spirit-120-se", motherboard: "msi-mag-x870e-tomahawk-wifi",
  ram: { id: "kingston-fury-beast-rgb-ddr5-32gb-6000-cl30-kf560c30bbeak2-32", qty: 1 }, gpu: "asus-prime-geforce-rtx-5070-12gb-oc",
  storage: ["samsung-990-pro-2tb"], psu: "corsair-rm850e-2025", case: "lian-li-lancool-207", fan: null,
};
/** The 4K starter before the priced-parts presets: its fan pack pushes the load past a 450 W PSU even without the CPU estimate. */
const LEGACY_4K: Build = {
  cpu: "amd-ryzen-7-9850x3d", cooler: "be-quiet-light-loop-360", motherboard: "gigabyte-x870e-aorus-elite-wifi7",
  ram: { id: "teamgroup-t-force-delta-rgb-ddr5-32gb-6000-cl28-white-ff4d532g6000hc28adc01", qty: 1 }, gpu: "asus-prime-geforce-rtx-5080-16gb-oc",
  storage: ["samsung-9100-pro-2tb"], psu: "be-quiet-power-zone-2-1000w", case: "lian-li-o11-vision-compact", fan: { id: "lian-li-uni-fan-tl-120-3-pack", qty: 1 },
};
// the pre-2026-12-17 Budget build: a box-cooled CPU and no cooler, so a CPU swap reaches COOL-STOCK
const LEGACY_BUDGET: Build = {
  cpu: "amd-ryzen-5-5600x", cooler: null, motherboard: "asus-tuf-gaming-b550-plus-wifi-ii",
  ram: { id: "corsair-vengeance-lpx-ddr4-16gb-3200-cl16-cmk16gx4m2e3200c16", qty: 1 }, gpu: "asrock-intel-arc-b580-challenger-12gb-oc",
  storage: ["samsung-990-evo-plus-1tb"], psu: "be-quiet-pure-power-13-m-750w", case: "nzxt-h6-flow", fan: null,
};
const BASES = [
  ...PRESETS.map((pr) => ({ id: pr.id, build: presetBuild(pr, cat) ?? pr.build })),
  { id: "1440p", build: LEGACY_1440P }, { id: "4k", build: LEGACY_4K }, { id: "budget", build: LEGACY_BUDGET },
];
for (const pr of BASES) {
  const base = pr.build;
  const baseCodes = new Set(evaluate(base, cat).issues.filter((i) => i.severity === "error").map((i) => i.code));
  for (const c of CATEGORIES) {
    for (const p of cat.list(c)) {
      const b = c === "ram" ? { ...copyBuild(base), ram: { id: p.id, qty: 1 } } : c === "fan" ? { ...copyBuild(base), fan: { id: p.id, qty: 1 } } : withPart(base, c, p.id, 0);
      const ev = evaluate(b, cat);
      for (const i of ev.issues) {
        if (i.severity !== "error" || baseCodes.has(i.code)) continue;
        const prev = found.get(i.code);
        const fixable = i.fix.length > 0 && suggestFixes(b, i, cat, { limit: 3, pricedOnly: true }).length > 0; // the builder suggests priced parts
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
// e2e/share-v1.json (a v1 #b= link from 2026-12-17 and the part names it must open) is frozen: never regenerated
const errorRules = RULE_IDS.length;
console.log(`${list.length} error codes reachable with one real-part swap (of ${errorRules} rule ids, which include warnings/info).`);
console.log(list.map((s) => `${s.code}${s.fixable ? "" : " (no one-click fix)"}`).join("\n"));
