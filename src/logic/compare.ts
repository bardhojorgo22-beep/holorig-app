/** Two builds side by side: the numbers people actually compare. Pure. */
import type { Catalog } from "./catalog";
import { resolve, partName } from "./catalog";
import { evaluate } from "./compat";
import { defaultPriceProvider, formatMoney, priceBuild } from "./prices";
import type { Build } from "./types";

export interface CompareRow {
  label: string;
  a: string;
  b: string;
  /** Which side is better on this row, when "better" is clear-cut (null = no winner / not comparable). */
  better: "a" | "b" | null;
}

const gb = (n: number) => (n >= 1000 ? `${+(n / 1000).toFixed(1)} TB` : `${n} GB`);
const STATUS = { ok: "Compatible", warning: "Compatible, with heads-ups", error: "Has problems", incomplete: "Incomplete" } as const;

export function compareBuilds(a: Build, b: Build, cat: Catalog): CompareRow[] {
  const ra = resolve(a, cat), rb = resolve(b, cat);
  const ea = evaluate(a, cat), eb = evaluate(b, cat);
  const pa = priceBuild(ra, defaultPriceProvider), pb = priceBuild(rb, defaultPriceProvider);
  const num = (x: number, y: number, higher: boolean): "a" | "b" | null => (x === y ? null : (x > y) === higher ? "a" : "b");
  const rows: CompareRow[] = [];
  const row = (label: string, av: string, bv: string, better: "a" | "b" | null = null) => rows.push({ label, a: av, b: bv, better });

  row("Total", formatMoney(pa.total) + (pa.unpricedCount ? ` + ${pa.unpricedCount} unpriced` : ""), formatMoney(pb.total) + (pb.unpricedCount ? ` + ${pb.unpricedCount} unpriced` : ""),
    pa.unpricedCount || pb.unpricedCount ? null : num(pa.total, pb.total, false));
  row("Compatibility", STATUS[ea.status], STATUS[eb.status], ea.errorCount === eb.errorCount ? null : num(ea.errorCount, eb.errorCount, false));
  row("Estimated draw", `~${ea.power.drawW} W`, `~${eb.power.drawW} W`, num(ea.power.drawW, eb.power.drawW, false));
  const cpu = (r: typeof ra) => (r.cpu ? `${partName(r.cpu)}${r.cpu.specs.cores ? ` (${r.cpu.specs.cores} cores)` : ""}` : "—");
  row("CPU", cpu(ra), cpu(rb), ra.cpu && rb.cpu ? num(ra.cpu.specs.perf_tier ?? 0, rb.cpu.specs.perf_tier ?? 0, true) : null);
  const gpu = (r: typeof ra) => (r.gpu ? `${partName(r.gpu)} (${r.gpu.specs.vram_gb} GB)` : r.cpu?.specs.igpu ? "Built-in graphics" : "—");
  row("Graphics", gpu(ra), gpu(rb), num(ra.gpu?.specs.perf_tier ?? 0, rb.gpu?.specs.perf_tier ?? 0, true));
  const ramGb = (r: typeof ra) => (r.ram ? r.ram.part.specs.capacity_gb * r.ram.qty : 0);
  const ram = (r: typeof ra) => (r.ram ? `${ramGb(r)} GB ${r.ram.part.specs.memory_type}${r.ram.part.specs.speed_mts ? `-${r.ram.part.specs.speed_mts}` : ""}` : "—");
  row("Memory", ram(ra), ram(rb), num(ramGb(ra), ramGb(rb), true));
  const sto = (r: typeof ra) => r.storage.reduce((s, d) => s + d.specs.capacity_gb, 0);
  row("Storage", sto(ra) ? gb(sto(ra)) : "—", sto(rb) ? gb(sto(rb)) : "—", num(sto(ra), sto(rb), true));
  row("Power supply", ra.psu ? `${ra.psu.specs.wattage_w} W ${ra.psu.specs.efficiency ?? ""}`.trim() : "—", rb.psu ? `${rb.psu.specs.wattage_w} W ${rb.psu.specs.efficiency ?? ""}`.trim() : "—");
  row("Case", ra.case ? `${partName(ra.case)} (${ra.case.specs.size_class ?? ra.case.specs.form_factor})` : "—", rb.case ? `${partName(rb.case)} (${rb.case.specs.size_class ?? rb.case.specs.form_factor})` : "—");
  row("Cooling", ra.cooler ? partName(ra.cooler) : "—", rb.cooler ? partName(rb.cooler) : "—");
  return rows;
}
