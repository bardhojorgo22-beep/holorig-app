/**
 * "Build for me": budget + use case -> a complete, compatible build from our own catalog, with a short
 * "why this part" per pick. Pure and deterministic.
 *
 * How: try graphics cards and CPUs in order of what suits the use case, fill every other slot with the
 * cheapest part that keeps the build error-free, and return the first combination that fits the budget.
 * Only prices that can be shown (checked within 14 days) count. CPUs and graphics cards must have one; other
 * slots use a priced part when one fits, else the best unpriced one (reported as "check price").
 * No FPS claims anywhere: reasons talk about classes, memory and fit.
 */
import type { Catalog } from "./catalog";
import { resolve, partName } from "./catalog";
import { evaluate } from "./compat";
import { estimatePower } from "./power";
import { classOf, CLASS_LABEL } from "./classes";
import { shownPrice } from "./prices";
import type { Build, Category, Part } from "./types";
import { emptyBuild } from "./types";

export type UseCase = "gaming-1080" | "gaming-1440" | "gaming-4k" | "streaming" | "editing" | "office";

export const USE_CASES: { id: UseCase; label: string; blurb: string }[] = [
  { id: "gaming-1080", label: "Gaming at 1080p", blurb: "Most monitors; the best value per dollar." },
  { id: "gaming-1440", label: "Gaming at 1440p", blurb: "Sharper, high-refresh monitors." },
  { id: "gaming-4k", label: "Gaming at 4K", blurb: "Big screens and the highest settings." },
  { id: "streaming", label: "Gaming + streaming", blurb: "Play and stream at the same time: more CPU cores." },
  { id: "editing", label: "Video & photo editing", blurb: "Lots of cores, RAM and fast storage." },
  { id: "office", label: "Office & study", blurb: "Quiet, cheap, no graphics card needed." },
];

interface Profile {
  gpuShare: number;
  cpuShare: number;
  minGpuTier: number;
  minVram: number;
  ramGb: number;
  storageGb: number;
  needGpu: boolean;
  /** CPU ranking: weight on cores vs. tier. */
  cores: number;
}

const PROFILES: Record<UseCase, Profile> = {
  "gaming-1080": { gpuShare: 0.4, cpuShare: 0.2, minGpuTier: 1, minVram: 8, ramGb: 32, storageGb: 1000, needGpu: true, cores: 0 },
  "gaming-1440": { gpuShare: 0.45, cpuShare: 0.2, minGpuTier: 2, minVram: 12, ramGb: 32, storageGb: 2000, needGpu: true, cores: 0 },
  "gaming-4k": { gpuShare: 0.5, cpuShare: 0.2, minGpuTier: 3, minVram: 16, ramGb: 32, storageGb: 2000, needGpu: true, cores: 0 },
  streaming: { gpuShare: 0.38, cpuShare: 0.26, minGpuTier: 2, minVram: 12, ramGb: 32, storageGb: 2000, needGpu: true, cores: 1 },
  editing: { gpuShare: 0.3, cpuShare: 0.3, minGpuTier: 1, minVram: 12, ramGb: 64, storageGb: 2000, needGpu: true, cores: 2 },
  office: { gpuShare: 0, cpuShare: 0.35, minGpuTier: 0, minVram: 0, ramGb: 16, storageGb: 1000, needGpu: false, cores: 0 },
};

export interface WizardPick {
  category: Category;
  partId: string;
  why: string;
}

export interface WizardResult {
  build: Build;
  picks: WizardPick[];
  totalUsd: number;
  unpriced: number;
  /** Plain note when the budget forced a compromise. */
  note: string | null;
}

const cost = (p: Part) => shownPrice(p) ?? Number.POSITIVE_INFINITY;
/** Cheapest first; unpriced parts last (they can't be budgeted). */
const byCost = (a: Part, b: Part) => cost(a) - cost(b) || a.id.localeCompare(b.id);

function buildTotal(b: Build, cat: Catalog): { total: number; unpriced: number } {
  const rb = resolve(b, cat);
  let total = 0, unpriced = 0;
  const add = (p: Part | null, n = 1) => {
    if (!p) return;
    const v = shownPrice(p);
    if (v === null) unpriced++;
    else total += v * n;
  };
  add(rb.cpu); add(rb.cooler); add(rb.motherboard); add(rb.gpu); add(rb.psu); add(rb.case);
  if (rb.ram) add(rb.ram.part, rb.ram.qty);
  if (rb.fan) add(rb.fan.part, rb.fan.qty);
  rb.storage.forEach((s) => add(s));
  return { total: Math.round(total * 100) / 100, unpriced };
}

/** First part from `cands` that keeps the build free of errors, cheapest first. */
function fill(b: Build, cat: Catalog, c: Category, cands: Part[]): Build | null {
  for (const p of cands.slice().sort(byCost)) {
    const next: Build = { ...b, storage: b.storage.slice() };
    if (c === "ram") next.ram = { id: p.id, qty: 1 };
    else if (c === "storage") next.storage = [p.id];
    else if (c === "fan") next.fan = { id: p.id, qty: 1 };
    else (next as unknown as Record<string, string | null>)[c] = p.id;
    if (evaluate(next, cat).errorCount === 0) return next;
  }
  return null;
}

/** When nothing fits: the smallest of a few higher budgets that works, or null. */
export function suggestBudget(budgetUsd: number, use: UseCase, cat: Catalog): number | null {
  for (const step of [250, 500, 1000, 1500]) {
    const b = Math.ceil((budgetUsd + step) / 50) * 50;
    if (buildForMe(b, use, cat)) return b;
  }
  return null;
}

export function buildForMe(budgetUsd: number, use: UseCase, cat: Catalog): WizardResult | null {
  const strict = search(budgetUsd, use, cat, PROFILES[use]);
  if (strict || !PROFILES[use].needGpu) return strict;
  // tight budget: accept a graphics card one class lower / with less memory, and say so
  const relaxed = { ...PROFILES[use], minGpuTier: Math.max(0, PROFILES[use].minGpuTier - 1), minVram: 8, gpuShare: PROFILES[use].gpuShare + 0.05 };
  return search(budgetUsd, use, cat, relaxed, PROFILES[use]);
}

function search(budgetUsd: number, use: UseCase, cat: Catalog, prof: Profile, wanted: Profile = prof): WizardResult | null {
  const cpus = (cat.list("cpu") as Part<"cpu">[]).filter((p) => shownPrice(p) !== null && classOf(p) != null);
  const gpus = (cat.list("gpu") as Part<"gpu">[]).filter((p) => shownPrice(p) !== null && classOf(p) != null && p.specs.length_mm != null);
  const tier = (p: Part) => classOf(p) ?? 0;

  const gamingOnly = use.startsWith("gaming");
  const cpuScore = (p: Part<"cpu">) => {
    const s = p.specs;
    // office: the cheapest CPU with graphics and at least 6 cores is the right pick, not the fastest
    if (use === "office") return (s.cores ?? 0) >= 6 ? 1000 - cost(p) : -cost(p);
    let score = tier(p) * 10 + prof.cores * (s.cores ?? 0) * 0.5;
    // games use ~8 cores; 3D V-Cache helps games a lot; more cores is money better spent on the GPU
    if (gamingOnly) score += (/X3D/.test(p.model) ? 6 : 0) - Math.max(0, (s.cores ?? 8) - 8) * 0.6;
    return score;
  };
  const gpuScore = (p: Part<"gpu">) => tier(p) * 10 + Math.min(p.specs.vram_gb, 24) * 0.2;

  const gpuCands: (Part<"gpu"> | null)[] = prof.needGpu
    ? gpus
        .filter((g) => tier(g) >= prof.minGpuTier && g.specs.vram_gb >= prof.minVram && cost(g) <= budgetUsd * (prof.gpuShare + 0.12))
        .sort((a, b) => gpuScore(b) - gpuScore(a) || cost(b) - cost(a))
    : [null];
  // relax the minimums when the budget is tight, rather than returning nothing
  if (prof.needGpu && gpuCands.length === 0) gpuCands.push(...gpus.filter((g) => cost(g) <= budgetUsd * (prof.gpuShare + 0.12)).sort((a, b) => gpuScore(b) - gpuScore(a)));
  const cpuCands = cpus
    .filter((c) => cost(c) <= budgetUsd * (prof.cpuShare + 0.1) && (prof.needGpu || c.specs.integrated_graphics))
    .sort((a, b) => cpuScore(b) - cpuScore(a) || cost(a) - cost(b));

  const ramFor = (type: string) => {
    const all = (cat.list("ram") as Part<"ram">[]).filter((r) => r.specs.type === type);
    const exact = all.filter((r) => r.specs.capacity_gb === prof.ramGb && r.specs.sticks === 2);
    return exact.length ? exact : all.filter((r) => r.specs.capacity_gb >= Math.min(prof.ramGb, 32));
  };
  const drives = (cat.list("storage") as Part<"storage">[]).filter((s) => s.specs.type === "NVMe SSD");
  const driveCands = () => {
    const ex = drives.filter((s) => s.specs.capacity_gb >= prof.storageGb && s.specs.capacity_gb <= prof.storageGb * 2.1);
    return ex.length ? ex : drives;
  };

  let tries = 0;
  for (const gpu of gpuCands.slice(0, 20)) {
    for (const cpu of cpuCands.slice(0, 12)) {
      if (++tries > 240) break;
      if (cost(cpu) + (gpu ? cost(gpu) : 0) > budgetUsd * 0.8) continue;
      let b: Build | null = { ...emptyBuild(), cpu: cpu.id, gpu: gpu?.id ?? null };
      // board: same socket, supported chipset; prefer ATX/mATX (the 3D and most cases)
      const boards = (cat.list("motherboard") as Part<"motherboard">[]).filter((m) => m.specs.socket === cpu.specs.socket && m.specs.form_factor !== "Mini-ITX");
      b = fill(b, cat, "motherboard", boards);
      if (!b) continue;
      const mb = cat.get(b.motherboard!, "motherboard") as Part<"motherboard">;
      b = fill(b, cat, "ram", ramFor(mb.specs.memory_type));
      if (!b) continue;
      b = fill(b, cat, "storage", driveCands());
      if (!b) continue;
      // cooler: skip when the CPU has a box cooler and it's an office build; prefer ones rated for the CPU
      if (!(use === "office" && cpu.specs.cooler_included === true)) {
        const cpuW = estimatePower(resolve(b, cat)).cpuW;
        const coolers = (cat.list("cooler") as Part<"cooler">[]).filter((c) => c.specs.supported_sockets.includes(cpu.specs.socket) && (!c.specs.tdp_rating_w || c.specs.tdp_rating_w >= cpuW));
        const air = coolers.filter((c) => c.specs.type === "air" && !c.specs.low_profile);
        b = fill(b, cat, "cooler", cpuW >= 200 ? coolers.filter((c) => c.specs.type === "aio") : air) ?? fill(b, cat, "cooler", coolers);
        if (!b) continue;
      }
      // PSU: smallest that covers the recommendation (fill's error check covers wattage, plugs and size)
      const rec = estimatePower(resolve(b, cat)).recommendedW;
      const psus = (cat.list("psu") as Part<"psu">[]).filter((p) => p.specs.wattage_w >= rec && p.specs.form_factor === "ATX");
      b = fill(b, cat, "psu", psus);
      if (!b) continue;
      b = fill(b, cat, "case", cat.list("case") as Part[]);
      if (!b) continue;
      const ev = evaluate(b, cat);
      if (ev.errorCount) continue;
      const { total, unpriced } = buildTotal(b, cat);
      if (total > budgetUsd) continue;
      return { build: b, picks: reasons(b, cat, use, budgetUsd), totalUsd: total, unpriced, note: noteFor(b, cat, wanted, gpu) };
    }
  }
  return null;
}

function noteFor(b: Build, cat: Catalog, prof: Profile, gpu: Part<"gpu"> | null): string | null {
  if (gpu && (classOf(gpu) ?? 0) < prof.minGpuTier) return "This budget is tight for that use, so the graphics card is a class lower than we'd like. Raise the budget for a stronger card.";
  const rb = resolve(b, cat);
  if (rb.ram && rb.ram.part.specs.capacity_gb < prof.ramGb) return `We picked ${rb.ram.part.specs.capacity_gb} GB of RAM to stay on budget; ${prof.ramGb} GB would be better for this.`;
  return null;
}

const TIER = CLASS_LABEL.map((x) => x.toLowerCase());

function reasons(b: Build, cat: Catalog, use: UseCase, budget: number): WizardPick[] {
  const rb = resolve(b, cat);
  const out: WizardPick[] = [];
  const pick = (category: Category, p: Part | null | undefined, why: string) => p && out.push({ category, partId: p.id, why });
  const gaming = use.startsWith("gaming") || use === "streaming";
  if (rb.cpu) {
    const s = rb.cpu.specs;
    pick("cpu", rb.cpu, use === "office"
      ? `Plenty for office work, with built-in graphics so you don't need a graphics card${s.cooler_included ? ", and a cooler in the box" : ""}.`
      : prof(use).cores > 0
        ? `${s.cores} cores${s.threads ? ` / ${s.threads} threads` : ""}: ${use === "editing" ? "exports and renders scale with cores" : "room to game and encode a stream at once"}.`
        : `A ${TIER[classOf(rb.cpu) ?? 0] || "solid"} CPU that keeps up with the graphics card in games${/X3D/.test(rb.cpu.model) ? "; the extra 3D V-Cache helps a lot in games" : ""}.`);
  }
  if (rb.gpu) {
    const s = rb.gpu.specs;
    pick("gpu", rb.gpu, gaming
      ? `The strongest card in our list that fits your budget for ${use === "gaming-4k" ? "4K" : use === "gaming-1440" ? "1440p" : use === "gaming-1080" ? "1080p" : "gaming"}: ${TIER[classOf(rb.gpu) ?? 0]} class with ${s.vram_gb} GB of video memory.`
      : `${s.vram_gb} GB of video memory speeds up previews, effects and GPU encoding.`);
  }
  if (rb.motherboard) {
    const s = rb.motherboard.specs;
    pick("motherboard", rb.motherboard, `The best-priced ${s.socket} board that fits this CPU (${s.chipset}), with ${s.m2_slots.length} M.2 slot${s.m2_slots.length === 1 ? "" : "s"} for fast drives${s.wifi ? " and Wi-Fi" : ""}.`);
  }
  if (rb.ram) {
    const s = rb.ram.part.specs;
    pick("ram", rb.ram.part, `${s.capacity_gb} GB (${s.sticks} sticks, so both memory channels are used)${use === "editing" ? ": editing large files eats RAM" : use === "office" ? ": comfortable for lots of tabs" : ": the sweet spot for games in 2026"}.`);
  }
  for (const s of rb.storage) pick("storage", s, `${s.specs.capacity_gb >= 1000 ? `${s.specs.capacity_gb / 1000} TB` : `${s.specs.capacity_gb} GB`} NVMe SSD: fast loading${use.startsWith("gaming") ? ", with room for a good game library" : ""}.`);
  if (rb.cooler) {
    const s = rb.cooler.specs;
    pick("cooler", rb.cooler, s.type === "aio"
      ? `A ${s.radiator_mm} mm liquid cooler: this CPU can draw ~${estimatePower(rb).cpuW} W at full boost.`
      : `Quieter and cooler than a stock fan${s.tdp_rating_w ? `, rated for ${s.tdp_rating_w} W` : ""}, and it fits the case.`);
  } else if (rb.cpu?.specs.cooler_included) {
    out.push({ category: "cooler", partId: "", why: "No extra cooler: the one in the CPU's box is enough for office work." });
  }
  if (rb.psu) {
    const p = estimatePower(rb);
    pick("psu", rb.psu, `${rb.psu.specs.wattage_w} W covers the ~${p.loadW} W this build can draw with healthy headroom${rb.gpu?.specs.connector_16pin_needed && (rb.psu.specs.connector_12v2x6_count ?? 0) > 0 ? ", with a native 16-pin cable for the card" : ""}.`);
  }
  if (rb.case) pick("case", rb.case, `Fits everything: the board, the ${rb.gpu?.specs.length_mm ? `${rb.gpu.specs.length_mm} mm graphics card` : "parts"} and the cooler, for the lowest price that does.`);
  void budget;
  return out;
}

const prof = (u: UseCase) => PROFILES[u];
export { partName };
