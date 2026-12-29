/**
 * Keeps starter builds on parts we can price. When a part in a build has no current price (none on file, older
 * than 14 days, out of stock, or one we couldn't confirm), it is swapped for the most similar part that does, as long as the build stays
 * free of errors (and gains no warnings when that's possible). Optional fans with no priced alternative are
 * dropped; a required slot with no priced alternative keeps its part (the total then says "+ N unpriced").
 */
import type { Catalog } from "./catalog";
import { classOf } from "./classes";
import { evaluate } from "./compat";
import { unconfirmedOn } from "./price-note";
import { buyable, priceToday, shownPrice } from "./prices";
import type { Build, Category, Part } from "./types";
import { copyBuild } from "./types";

/** A price a total may rest on: current, and not one somebody tried to confirm and couldn't. */
const sure = (p: Part, today: string) => buyable(p, today) && !unconfirmedOn(p);

const ORDER: Category[] = ["cpu", "motherboard", "ram", "gpu", "cooler", "storage", "psu", "case", "fan"];

const lg = (a: number | null | undefined, b: number | null | undefined) => (a && b ? Math.abs(Math.log2(a / b)) : 1);
const diff = (a: unknown, b: unknown) => (a === b ? 0 : 1);
const cls = (a: Part, b: Part) => Math.abs((classOf(a) ?? 0) - (classOf(b) ?? 0));

/** How unlike `want` a candidate is (0 = the same kind of part). Per category, the things a builder would notice. */
export function distance(want: Part, cand: Part): number {
  const a = want.specs as unknown as Record<string, any>, b = cand.specs as unknown as Record<string, any>;
  switch (want.category) {
    case "cpu": return cls(want, cand) * 3 + lg(a.cores, b.cores) * 2 + diff(/X3D/.test(want.model), /X3D/.test(cand.model)) + diff(a.integrated_graphics, b.integrated_graphics) * 0.5;
    case "gpu": return cls(want, cand) * 3 + lg(a.vram_gb, b.vram_gb) * 2 + diff(a.chip, b.chip) * 0.5 + lg(a.length_mm, b.length_mm);
    case "motherboard": return diff(a.form_factor, b.form_factor) * 3 + diff(a.chipset, b.chipset) * 0.7 + diff(!!a.wifi, !!b.wifi);
    case "ram": return lg(a.capacity_gb, b.capacity_gb) * 3 + lg(a.speed_mts, b.speed_mts) * 2 + diff(a.sticks, b.sticks) + diff(!!a.rgb, !!b.rgb) * 0.3;
    case "storage": return lg(a.capacity_gb, b.capacity_gb) * 3 + diff(a.type, b.type) * 3 + Math.abs((a.pcie_gen ?? 0) - (b.pcie_gen ?? 0)) * 0.4;
    case "psu": return (b.wattage_w < a.wattage_w ? 2 : 1) * lg(a.wattage_w, b.wattage_w) * 3 + diff(a.form_factor, b.form_factor) * 3;
    case "case": return diff(a.type, b.type) * 3 + lg(a.volume_l, b.volume_l) * 2;
    case "cooler": return diff(a.type, b.type) * 3 + lg(a.radiator_mm, b.radiator_mm) + diff(a.low_profile, b.low_profile) * 2 + lg(a.tdp_rating_w, b.tdp_rating_w);
    case "fan": return diff(a.size_mm, b.size_mm) * 2 + diff(!!a.rgb, !!b.rgb) * 0.5;
  }
}

function idsIn(b: Build, c: Category): string[] {
  if (c === "storage") return b.storage;
  if (c === "ram" || c === "fan") return b[c] ? [b[c]!.id] : [];
  const v = b[c as Exclude<Category, "storage" | "ram" | "fan">];
  return v ? [v] : [];
}

function put(b: Build, c: Category, id: string | null, slot = 0): Build {
  const n = copyBuild(b);
  if (c === "storage") { if (id) n.storage[slot] = id; else n.storage.splice(slot, 1); }
  else if (c === "ram" || c === "fan") n[c] = id ? { id, qty: b[c]?.qty ?? 1 } : null;
  else (n as unknown as Record<string, string | null>)[c] = id;
  return n;
}

export interface PricedResult {
  build: Build;
  /** What was swapped (from -> to; to = null when an optional part was dropped). */
  swaps: { category: Category; from: string; to: string | null }[];
}

/** The build with every unpriced part replaced by its closest priced alternative that keeps it compatible. */
export function pricedVersion(build: Build, cat: Catalog, today = priceToday()): PricedResult {
  let b = copyBuild(build);
  const swaps: PricedResult["swaps"] = [];
  for (const c of ORDER) {
    idsIn(b, c).forEach((id, slot) => {
      const cur = cat.get(id);
      if (!cur || sure(cur, today)) return;
      const before = evaluate(b, cat);
      const ranked = (cat.list(c) as Part[])
        .filter((p) => p.id !== id && sure(p, today))
        .map((p) => ({ p, d: distance(cur, p) }))
        .sort((x, y) => x.d - y.d || (shownPrice(x.p, today) ?? 0) - (shownPrice(y.p, today) ?? 0) || x.p.id.localeCompare(y.p.id));
      let fallback: Build | null = null, fallbackId: string | null = null;
      for (const { p } of ranked) {
        const next = put(b, c, p.id, slot);
        const ev = evaluate(next, cat);
        if (ev.errorCount > 0) continue;
        if (ev.warningCount <= before.warningCount) { b = next; swaps.push({ category: c, from: id, to: p.id }); return; }
        if (!fallback) { fallback = next; fallbackId = p.id; }
      }
      if (fallback) { b = fallback; swaps.push({ category: c, from: id, to: fallbackId }); return; }
      if (c === "fan") { b = put(b, c, null); swaps.push({ category: c, from: id, to: null }); }
    });
  }
  return { build: b, swaps };
}
