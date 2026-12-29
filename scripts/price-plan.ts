/** For npm run price-report and its tests: which prices must be read again by when, and what looks wrong on file. */
import type { Catalog } from "../src/logic/catalog";
import { ageDays, listingUrl, priceHiddenReason, setPriceToday, STALE_DAYS } from "../src/logic/prices";
import { PRESETS, presetBuild } from "../src/logic/presets";
import type { Build, Part } from "../src/logic/types";
import { buildForMe, USE_CASES, type UseCase } from "../src/logic/wizard";

/** Budgets people type most; an office PC at $3,000 isn't one of them. */
export const POPULAR = [800, 1000, 1200, 1500, 2000, 2500, 3000];
export const POPULAR_OFFICE = [600, 800, 1000];

export interface PlanRow {
  id: string;
  /** Last day the price can still be shown; before today = already gone. */
  by: string;
  source: string | null;
  url: string | null;
  builds: string[];
}

export function lastDay(checked: string): string {
  return new Date(Date.parse(checked) + STALE_DAYS * 86_400_000).toISOString().slice(0, 10);
}

export const buildIds = (b: Build): string[] =>
  [b.cpu, b.cooler, b.motherboard, b.ram?.id, b.gpu, ...b.storage, b.psu, b.case, b.fan?.id].filter((x): x is string => !!x);

/** Every part that a starter build or Build for me (popular budgets) uses on that day, the most urgent first. */
export function pricePlan(cat: Catalog, today: string): { rows: PlanRow[]; empty: string[] } {
  const users = new Map<string, Set<string>>();
  const empty: string[] = [];
  const add = (b: Build, name: string) => { for (const id of buildIds(b)) users.set(id, (users.get(id) ?? new Set()).add(name)); };
  setPriceToday(today); // buildForMe() reads the day from there
  try {
    for (const p of PRESETS) add(presetBuild(p, cat, today) ?? p.build, p.label); // null = not offered now: its own parts need prices most
    for (const u of USE_CASES) for (const usd of u.id === "office" ? POPULAR_OFFICE : POPULAR) {
      const r = buildForMe(usd, u.id as UseCase, cat);
      if (r) add(r.build, `${u.id} $${usd}`);
      else empty.push(`${u.id} $${usd}`);
    }
  } finally {
    setPriceToday(null);
  }
  const rows = [...users].map(([id, set]) => {
    const p = cat.get(id)!;
    const has = p.price_usd !== null && p.price_checked;
    return { id, by: has ? lastDay(p.price_checked!) : "no price", source: p.price_source, url: listingUrl(p), builds: [...set] };
  });
  const key = (r: PlanRow) => (r.by === "no price" ? "0" : r.by);
  return { rows: rows.sort((a, b) => key(a).localeCompare(key(b)) || b.builds.length - a.builds.length || a.id.localeCompare(b.id)), empty };
}

/** Which website each shop's prices must link to. A new shop needs a line here (and in check-data.mjs). */
export const SHOP_HOSTS: Record<string, RegExp> = {
  Newegg: /(^|\.)newegg\.com$/, "B&H": /(^|\.)bhphotovideo\.com$/, "Micro Center": /(^|\.)microcenter\.com$/, "Best Buy": /(^|\.)bestbuy\.com$/,
  Adorama: /(^|\.)adorama\.com$/, "Central Computers": /(^|\.)centralcomputer\.com$/, SabrePC: /(^|\.)sabrepc\.com$/, Corsair: /(^|\.)corsair\.com$/,
};

/** Things that are certainly wrong. The unit tests fail on any of them. */
export function priceErrors(parts: Part[]): string[] {
  const out: string[] = [];
  const seen = new Map<string, string>();
  for (const p of parts) {
    if (p.price_usd === null) {
      if (p.in_stock === true) out.push(`${p.id}: in stock without a price`);
      continue;
    }
    if (!p.price_source || !p.price_url) { out.push(`${p.id}: a price needs its shop and link`); continue; }
    const host = new URL(p.price_url).hostname;
    const want = SHOP_HOSTS[p.price_source] ?? new RegExp(p.price_source.toLowerCase().replace(/[^a-z0-9]/g, ""));
    if (!want.test(host)) out.push(`${p.id}: ${p.price_source} price links to ${host}`);
    const twin = seen.get(p.price_url);
    if (twin) out.push(`${p.id}: same link as ${twin}`);
    seen.set(p.price_url, p.id);
    const n = p.price_note ?? "";
    if (/marketplace seller/i.test(n) && !/not .*marketplace/i.test(n)) out.push(`${p.id}: note says marketplace seller`);
  }
  return out;
}

const median = (l: number[]) => l.sort((a, b) => a - b)[Math.floor(l.length / 2)];
/** Worth a second look by hand: much cheaper or dearer than parts of the same kind and size, read on or before that day. */
export function priceOutliers(cat: Catalog, today: string): string[] {
  const groups = new Map<string, Part[]>();
  for (const p of cat.all()) {
    if (priceHiddenReason(p, today) !== null) continue;
    const s = p.specs as unknown as Record<string, unknown>;
    const k = p.category === "ram" ? `${s.type} ${s.capacity_gb} GB` : p.category === "storage" ? `${s.type} ${s.interface} ${s.capacity_gb} GB` : p.category === "gpu" ? String(s.chipset ?? "") : "";
    if (k) groups.set(k, [...(groups.get(k) ?? []), p]);
  }
  const out: string[] = [];
  for (const [k, l] of groups) {
    if (l.length < 3) continue;
    const m = median(l.map((p) => p.price_usd!));
    for (const p of l) if (p.price_usd! < m * 0.7 || p.price_usd! > m * 1.6) out.push(`${p.id}: $${p.price_usd}, others like it (${k}) are around $${m} [${p.price_source}, ${ageDays(p.price_checked!, today)} days old${p.in_stock == null ? ", stock not shown" : ""}]`);
  }
  return out;
}
