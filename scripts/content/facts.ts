/** Numbers and names the hand-written pages (about/, credits/) quote as %PART_COUNT% and so on: vite.config.ts fills them in, so they can't go out of date. */
import type { Catalog } from "../../src/logic/catalog";
import { RULE_IDS } from "../../src/logic/compat";
import { AMD_PPT_RATIO, FACTOR_ATX3, FACTOR_OTHER, REST_BASE_W, REST_CAP_W } from "../../src/logic/power";
import { LAST_SEEN_DAYS, NO_PRICE, STALE_DAYS } from "../../src/logic/prices";
import { checksHtml, limitsHtml } from "./checks";
import { homeFacts } from "./home";
import { esc } from "./kit";
import { OTHER_SITES, site, sourcesOf } from "./sources";

export function facts(cat: Catalog): Record<string, string> {
  const shops = new Map<string, number>(), sites = new Map<string, number>(), others = new Map<string, number>();
  const add = (m: Map<string, number>, k: string) => m.set(k, (m.get(k) ?? 0) + 1);
  for (const p of cat.all()) {
    if (p.price_usd !== null && p.price_source) add(shops, p.price_source);
    for (const m of new Set(sourcesOf(p).map(site))) add(m in OTHER_SITES ? others : sites, m);
  }
  const byCount = (m: Map<string, number>) => [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  return {
    ...homeFacts(), // the home page's own sections (home.ts)
    PART_COUNT: String(cat.all().length),
    /** Still sold new, and the ones kept so that old builds and links still work: /parts/ lists only the first. */
    SOLD_COUNT: String(cat.all().filter((p) => !p.discontinued).length),
    OLD_COUNT: String(cat.all().filter((p) => p.discontinued).length),
    RULE_COUNT: String(RULE_IDS.length),
    STALE_DAYS: String(STALE_DAYS),
    LAST_SEEN_DAYS: String(LAST_SEEN_DAYS), NO_PRICE: esc(NO_PRICE),
    CHECKS: checksHtml(cat), LIMITS: limitsHtml(cat),
    PPT_RATIO: String(AMD_PPT_RATIO), REST_MIN_W: String(REST_BASE_W), REST_MAX_W: String(REST_CAP_W), PSU_FACTOR_NEW: String(FACTOR_ATX3), PSU_FACTOR_OLD: String(FACTOR_OTHER),
    SHOPS: byCount(shops).map(([s]) => esc(s)).join(", "),
    SPEC_SITES: byCount(sites).map(([s, n]) => `${esc(s)} (${n})`).join(", "),
    OTHER_SITES: byCount(others).map(([s, n]) => `${esc(OTHER_SITES[s])} (${n})`).join(", "),
  };
}
