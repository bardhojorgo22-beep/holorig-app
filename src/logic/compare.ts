/** Two builds side by side: what they cost, whether they fit together, and part by part what's in them. Pure. */
import type { Catalog, ResolvedBuild } from "./catalog";
import { resolve, partName } from "./catalog";
import { evaluate, type Clearance, type Evaluation } from "./compat";
import { classOf } from "./classes";
import { defaultPriceProvider, formatMoney, priceBasis, priceBuild, shownPrice, totalText, wholeTotal } from "./prices";
import { speedOf } from "./speed";
import type { Build, Part } from "./types";

export interface CompareRow {
  label: string;
  a: string;
  b: string;
  /** What the part costs today; "" when it has no current price, or when the row isn't a part. */
  aPrice: string;
  bPrice: string;
  /** Which side is really better: only a lower total, fewer problems, or a faster chip. More watts, litres or millimetres is just different. */
  better: "a" | "b" | null;
  group: "summary" | "parts" | "clearance";
}

const gb = (n: number) => (n >= 1000 ? `${+(n / 1000).toFixed(1)} TB` : `${n} GB`);
const status = (e: Evaluation): string => {
  const n = e.errorCount, w = e.warningCount;
  return n ? `${n} problem${n === 1 ? "" : "s"} to fix` : e.status === "incomplete" ? "Parts missing" : w ? `Fits, ${w} thing${w === 1 ? "" : "s"} to know` : "Everything fits";
};
const spare = (c: Clearance | undefined) => (!c ? "—" : c.spare >= 0 ? `${Math.round(c.spare)} ${c.unit} spare` : `${Math.round(-c.spare)} ${c.unit} too big`);

export function compareBuilds(a: Build, b: Build, cat: Catalog): CompareRow[] {
  const ra = resolve(a, cat), rb = resolve(b, cat), ea = evaluate(a, cat), eb = evaluate(b, cat);
  const pa = priceBuild(ra, defaultPriceProvider), pb = priceBuild(rb, defaultPriceProvider);
  const more = (x: number, y: number): "a" | "b" | null => (x === y ? null : x > y ? "a" : "b"), less = (x: number, y: number) => more(y, x);
  const rows: CompareRow[] = [];
  const row = (group: CompareRow["group"], label: string, av: string, bv: string, better: "a" | "b" | null = null, aPrice = "", bPrice = "") => rows.push({ group, label, a: av, b: bv, aPrice, bPrice, better });
  const cost = (parts: (Part | null | undefined)[], qty = 1) => { const p = parts.map((x) => (x ? shownPrice(x) : null)); return p.length && p.every((x) => x !== null) ? formatMoney(p.reduce((t, x) => t! + x!, 0)! * qty) : ""; };

  row("summary", "Total", totalText(pa.total, pa.unpricedCount), totalText(pb.total, pb.unpricedCount), wholeTotal(pa) && wholeTotal(pb) ? less(pa.total, pb.total) : null);
  row("summary", "Compatibility", status(ea), status(eb), less(ea.errorCount, eb.errorCount));

  const chip = (p: Part | null, text: string) => (p ? `${partName(p)} (${text})${speedOf(p) ? `. ${speedOf(p)!.short}.` : ""}` : "");
  const cpu = (r: ResolvedBuild) => chip(r.cpu, `${r.cpu?.specs.cores} cores`) || "—";
  row("parts", "CPU", cpu(ra), cpu(rb), ra.cpu && rb.cpu ? more(classOf(ra.cpu) ?? 0, classOf(rb.cpu) ?? 0) : null, cost([ra.cpu]), cost([rb.cpu]));
  const gpu = (r: ResolvedBuild) => chip(r.gpu, `${r.gpu?.specs.vram_gb} GB`) || (r.cpu?.specs.integrated_graphics ? "Built-in graphics" : "—");
  row("parts", "Graphics", gpu(ra), gpu(rb), more(ra.gpu ? classOf(ra.gpu) ?? 0 : 0, rb.gpu ? classOf(rb.gpu) ?? 0 : 0), cost([ra.gpu]), cost([rb.gpu]));
  const ram = (r: ResolvedBuild) => (r.ram ? `${r.ram.part.specs.capacity_gb * r.ram.qty} GB ${r.ram.part.specs.type}-${r.ram.part.specs.speed_mts}` : "—");
  row("parts", "Memory", ram(ra), ram(rb), null, cost([ra.ram?.part], ra.ram?.qty), cost([rb.ram?.part], rb.ram?.qty));
  const sto = (r: ResolvedBuild) => (r.storage.length ? gb(r.storage.reduce((s, d) => s + d.specs.capacity_gb, 0)) : "—");
  row("parts", "Storage", sto(ra), sto(rb), null, cost(ra.storage), cost(rb.storage));
  const board = (r: ResolvedBuild) => (r.motherboard ? `${partName(r.motherboard)} (${r.motherboard.specs.wifi ? "with Wi-Fi" : "no Wi-Fi"})` : "—");
  row("parts", "Motherboard", board(ra), board(rb), null, cost([ra.motherboard]), cost([rb.motherboard]));
  const psu = (r: ResolvedBuild) => (r.psu ? `${partName(r.psu)} (${r.psu.specs.wattage_w} W)` : "—");
  row("parts", "Power supply", psu(ra), psu(rb), null, cost([ra.psu]), cost([rb.psu]));
  const box = (r: ResolvedBuild) => (r.case ? `${partName(r.case)}${r.case.specs.volume_l ? ` (${Math.round(r.case.specs.volume_l)} litres)` : ""}` : "—");
  row("parts", "Case", box(ra), box(rb), null, cost([ra.case]), cost([rb.case]));
  const cooler = (r: ResolvedBuild) => (r.cooler ? partName(r.cooler) : r.cpu?.specs.cooler_included ? "In the CPU's box" : "—");
  row("parts", "Cooling", cooler(ra), cooler(rb), null, cost([ra.cooler]), cost([rb.cooler]));

  row("clearance", "Estimated load", `~${ea.power.loadW} W`, `~${eb.power.loadW} W`);
  row("clearance", "Recommended PSU", `${ea.power.recommendedW} W`, `${eb.power.recommendedW} W`);
  for (const id of ["gpu-length", "cooler-height", "psu-length", "gpu-slots"] as const) {
    const ca = ea.clearances.find((c) => c.id === id), cb = eb.clearances.find((c) => c.id === id);
    if (ca || cb) row("clearance", (ca ?? cb)!.label, spare(ca), spare(cb));
  }
  return rows;
}

/** Whose prices a build's total is made of, and when they were read. "" on a shop's own pages, or with no price at all. */
export const basisOf = (b: Build, cat: Catalog): string => priceBasis(priceBuild(resolve(b, cat), defaultPriceProvider));
