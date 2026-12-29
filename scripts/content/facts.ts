/** Numbers and names the hand-written pages (about/, credits/) quote as %PART_COUNT% and so on: vite.config.ts fills them in, so they can't go out of date. */
import type { Catalog } from "../../src/logic/catalog";
import { RULE_IDS } from "../../src/logic/compat";
import { STALE_DAYS } from "../../src/logic/prices";
import { homeFacts } from "./home";
import { esc } from "./kit";

/** "download.semiconductor.samsung.com" and "samsung.com" are one maker. */
export const site = (u: string): string => {
  const h = new URL(u).hostname.split(".");
  return h.slice(h.at(-2) === "com" ? -3 : -2).join(".");
};

export function facts(cat: Catalog): Record<string, string> {
  const shops = new Map<string, number>(), sites = new Map<string, number>();
  const add = (m: Map<string, number>, k: string) => m.set(k, (m.get(k) ?? 0) + 1);
  for (const p of cat.all()) {
    if (p.price_usd !== null && p.price_source) add(shops, p.price_source);
    for (const m of new Set([p.source_url, ...p.extra_sources].filter((u): u is string => !!u).map(site))) add(sites, m);
  }
  const byCount = (m: Map<string, number>) => [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  return {
    ...homeFacts(), // the home page's own sections (home.ts)
    PART_COUNT: String(cat.all().length),
    RULE_COUNT: String(RULE_IDS.length),
    STALE_DAYS: String(STALE_DAYS),
    SHOPS: byCount(shops).map(([s]) => esc(s)).join(", "),
    SPEC_SITES: byCount(sites).map(([s, n]) => `${esc(s)} (${n})`).join(", "),
  };
}
