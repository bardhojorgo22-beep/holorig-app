/** Two builds side by side: price, power, clearances and the parts. Pure. */
import type { Catalog } from "./catalog";
import { resolve, partName } from "./catalog";
import { evaluate, Clearance } from "./compat";
import { classOf } from "./classes";
import { defaultPriceProvider, formatMoney, priceBuild } from "./prices";
import type { Build } from "./types";

export interface CompareRow {
  label: string;
  a: string;
  b: string;
  /** Which side is better on this row, when "better" is clear-cut (null = no winner / not comparable). */
  better: "a" | "b" | null;
  group: "summary" | "clearance" | "parts";
}

const gb = (n: number) => (n >= 1000 ? `${+(n / 1000).toFixed(1)} TB` : `${n} GB`);
const STATUS = { ok: "Compatible", warning: "Compatible, with heads-ups", error: "Has problems", incomplete: "Incomplete" } as const;
const spareText = (c: Clearance | undefined) => (!c ? "—" : c.spare >= 0 ? `${Math.round(c.spare)} ${c.unit} spare` : `${Math.round(-c.spare)} ${c.unit} too big`);

export function compareBuilds(a: Build, b: Build, cat: Catalog): CompareRow[] {
  const ra = resolve(a, cat), rb = resolve(b, cat);
  const ea = evaluate(a, cat), eb = evaluate(b, cat);
  const pa = priceBuild(ra, defaultPriceProvider), pb = priceBuild(rb, defaultPriceProvider);
  const num = (x: number, y: number, higher: boolean): "a" | "b" | null => (x === y ? null : (x > y) === higher ? "a" : "b");
  const rows: CompareRow[] = [];
  const row = (group: CompareRow["group"], label: string, av: string, bv: string, better: "a" | "b" | null = null) => rows.push({ group, label, a: av, b: bv, better });
  const total = (p: typeof pa) => formatMoney(p.total) + (p.unpricedCount ? ` + ${p.unpricedCount} to check` : "");

  row("summary", "Total", total(pa), total(pb), pa.unpricedCount || pb.unpricedCount ? null : num(pa.total, pb.total, false));
  row("summary", "Compatibility", STATUS[ea.status], STATUS[eb.status], ea.errorCount === eb.errorCount ? null : num(ea.errorCount, eb.errorCount, false));
  row("summary", "Estimated load", `~${ea.power.loadW} W`, `~${eb.power.loadW} W`, num(ea.power.loadW, eb.power.loadW, false));
  row("summary", "Recommended PSU", `${ea.power.recommendedW} W`, `${eb.power.recommendedW} W`);

  for (const id of ["gpu-length", "cooler-height", "psu-length", "gpu-slots"] as const) {
    const ca = ea.clearances.find((c) => c.id === id), cb = eb.clearances.find((c) => c.id === id);
    if (!ca && !cb) continue;
    row("clearance", (ca ?? cb)!.label, spareText(ca), spareText(cb), ca && cb ? num(ca.spare, cb.spare, true) : null);
  }

  const cpu = (r: typeof ra) => (r.cpu ? `${partName(r.cpu)} (${r.cpu.specs.cores} cores)` : "—");
  row("parts", "CPU", cpu(ra), cpu(rb), ra.cpu && rb.cpu ? num(classOf(ra.cpu) ?? 0, classOf(rb.cpu) ?? 0, true) : null);
  const gpu = (r: typeof ra) => (r.gpu ? `${partName(r.gpu)} (${r.gpu.specs.vram_gb} GB)` : r.cpu?.specs.integrated_graphics ? "Built-in graphics" : "—");
  row("parts", "Graphics", gpu(ra), gpu(rb), num(ra.gpu ? classOf(ra.gpu) ?? 0 : 0, rb.gpu ? classOf(rb.gpu) ?? 0 : 0, true));
  const ramGb = (r: typeof ra) => (r.ram ? r.ram.part.specs.capacity_gb * r.ram.qty : 0);
  const ram = (r: typeof ra) => (r.ram ? `${ramGb(r)} GB ${r.ram.part.specs.type}-${r.ram.part.specs.speed_mts}` : "—");
  row("parts", "Memory", ram(ra), ram(rb), num(ramGb(ra), ramGb(rb), true));
  const sto = (r: typeof ra) => r.storage.reduce((s, d) => s + d.specs.capacity_gb, 0);
  row("parts", "Storage", sto(ra) ? gb(sto(ra)) : "—", sto(rb) ? gb(sto(rb)) : "—", num(sto(ra), sto(rb), true));
  const psu = (r: typeof ra) => (r.psu ? `${r.psu.specs.wattage_w} W ${r.psu.specs.efficiency ?? ""}`.trim() : "—");
  row("parts", "Power supply", psu(ra), psu(rb));
  const pcCase = (r: typeof ra) => (r.case ? `${partName(r.case)} (${r.case.specs.type}${r.case.specs.volume_l ? `, ${r.case.specs.volume_l} L` : ""})` : "—");
  row("parts", "Case", pcCase(ra), pcCase(rb));
  row("parts", "Cooling", ra.cooler ? partName(ra.cooler) : "—", rb.cooler ? partName(rb.cooler) : "—");
  return rows;
}
