/**
 * "Build for me": budget + use case -> a complete, compatible build from our own catalog, with a short
 * "why this part" per pick. Pure and deterministic.
 *
 * How: try graphics cards and CPUs in order of what suits the use case, fill every other slot with the
 * cheapest part that keeps the build error-free, and return the first combination that fits the budget.
 * Every part must have a price that can be shown (checked within 14 days) and not be marked out of stock: the
 * wizard never picks a part it can't price, so totals are always complete.
 * When that finds nothing because prices have expired, oldPriceBuild() picks with the last known shop prices instead.
 * It returns their dates, never an amount: the page says how old they are and shows no total.
 * No FPS claims anywhere: reasons talk about classes, memory and fit.
 */
import { Catalog, resolve, partName } from "./catalog";
import { evaluate } from "./compat";
import { estimatePower } from "./power";
import { classOf, CLASS_LABEL } from "./classes";
import { ageDays, buyable, inStock, priceHiddenReason, priceToday, shownPrice } from "./prices";
import { currentShop, moneyScale } from "./shop";
import type { Build, Category, Part } from "./types";
import { emptyBuild } from "./types";

export type UseCase = "gaming-1080" | "gaming-1440" | "gaming-4k" | "streaming" | "editing" | "office";

export const USE_CASES: { id: UseCase; label: string; blurb: string }[] = [
  { id: "gaming-1080", label: "Gaming at 1080p", blurb: currentShop() ? "Most monitors; the most for your money." : "Most monitors; the best value per dollar." },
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
  /** Lowest budgets: use the cooler that comes with the CPU when there is one. */
  boxed?: boolean;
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

/**
 * Errors that count while a build is half-filled. "This CPU doesn't come with a cooler" is ignored until the cooler
 * step: since Vision pass 3 most unlocked CPUs say cooler_included: false, which would otherwise reject every board.
 * complete() still checks the finished build with every error.
 */
function fillErrors(b: Build, cat: Catalog): number {
  const ev = evaluate(b, cat);
  if (b.cooler) return ev.errorCount;
  return ev.issues.filter((i) => i.severity === "error" && i.code !== "COOL-STOCK").length;
}

/** First part from `cands` that keeps the build free of errors, cheapest first. */
function fill(b: Build, cat: Catalog, c: Category, cands: Part[]): Build | null {
  for (const p of cands.slice().sort(byCost)) {
    const next: Build = { ...b, storage: b.storage.slice() };
    if (c === "ram") next.ram = { id: p.id, qty: 1 };
    else if (c === "storage") next.storage = [p.id];
    else if (c === "fan") next.fan = { id: p.id, qty: 1 };
    else (next as unknown as Record<string, string | null>)[c] = p.id;
    if (fillErrors(next, cat) === 0) return next;
  }
  return null;
}

/** CPU model names ("Ryzen 5 5500F") that any board's bios_update_notes say need "the latest beta BIOS". */
export function betaBiosModels(cat: Catalog): string[] {
  const out = new Set<string>();
  for (const b of cat.list("motherboard") as Part<"motherboard">[]) {
    const n = b.specs.bios_update_notes ?? "";
    for (const sentence of n.split(/[.;]/)) {
      if (!/beta BIOS/i.test(sentence)) continue;
      for (const m of sentence.matchAll(/(Ryzen [3579] \d{4}[A-Z0-9]*|Core (?:Ultra [3579] |i[3579]-)\d{3,5}[A-Z]*)/g)) out.add(m[1]);
    }
  }
  return [...out];
}

/** When nothing fits: the smallest of a few higher budgets that works, or null. */
export function suggestBudget(budgetUsd: number, use: UseCase, cat: Catalog): number | null {
  for (const step of [250, 500, 1000, 1500]) {
    const k = moneyScale(), b = Math.ceil((budgetUsd + step * k) / (50 * k)) * 50 * k;
    if (buildForMe(b, use, cat)) return b;
  }
  return null;
}

/** Beyond this, a price says nothing useful about a budget, so there's no fallback either. */
export const MAX_OLD_DAYS = 90;

export interface OldPriceResult {
  build: Build;
  picks: WizardPick[];
  note: string | null;
  /** Parts in the build whose price is too old to show, and when those prices were checked. */
  expired: string[];
  oldest: string;
  newest: string;
}

/** The catalog as if each expired (but not ancient) shop price were still current. Null when none has expired. */
function lastKnown(cat: Catalog): Catalog | null {
  const today = priceToday();
  let any = false;
  const parts = cat.all().map((p) => {
    if (priceHiddenReason(p, today) !== "stale" || !inStock(p) || ageDays(p.price_checked!, today) > MAX_OLD_DAYS) return p;
    any = true;
    return { ...p, price_checked: today } as Part;
  });
  return any ? new Catalog(parts) : null;
}

/** A build picked with the last known shop prices, for when buildForMe() finds nothing. No amounts, only dates. */
export function oldPriceBuild(budgetUsd: number, use: UseCase, cat: Catalog): OldPriceResult | null {
  const old = lastKnown(cat);
  const r = old && buildForMe(budgetUsd, use, old);
  if (!r) return null;
  const expired = r.picks.map((p) => p.partId).filter((id) => id && shownPrice(cat.get(id)!) === null);
  const dates = expired.map((id) => cat.get(id)!.price_checked!).sort();
  // the usual reasons say "best-priced", "lowest price" and "fits your budget", which we can't claim with old prices
  const picks = r.picks.map((p) => ({ ...p, why: p.why.replace("The best-priced", "A good-value").replace("that fits your budget for", "that fit your budget at our last known prices, for").replace(", for the lowest price that does.", ".") }));
  return expired.length ? { build: r.build, picks, note: r.note, expired, oldest: dates[0], newest: dates.at(-1)! } : null;
}

/** suggestBudget() with the last known prices. */
export function suggestOldBudget(budgetUsd: number, use: UseCase, cat: Catalog): number | null {
  const old = lastKnown(cat);
  return old && suggestBudget(budgetUsd, use, old);
}

export function buildForMe(budgetUsd: number, use: UseCase, cat: Catalog): WizardResult | null {
  const want = PROFILES[use];
  // tight budget: accept a graphics card one class lower / with less memory, and say so
  const relaxed = { ...want, minGpuTier: Math.max(0, want.minGpuTier - 1), minVram: 8, gpuShare: want.gpuShare + 0.05 };
  const passes: [Profile, number][] = [[want, 32], ...(want.needGpu ? [[relaxed, 32] as [Profile, number]] : [])];
  // last resort, only when nothing fits with 32 GB: 16 GB of RAM (not for editing), so the lowest budgets still
  // get a full build; noteFor() says so. Never used when a 32 GB build fits, so it can't trade RAM for a bigger card.
  if (want.ramGb < 64) passes.push([want, 16], ...(want.needGpu ? [[relaxed, 16] as [Profile, number]] : []));
  // the very lowest budgets: what the Budget starter build does (boxed cooler, 500 GB drive, 16 GB of RAM)
  if (use === "gaming-1080") passes.push([{ ...relaxed, storageGb: 500, boxed: true }, 16]);
  for (const [prof, ramFloor] of passes) {
    const r = search(budgetUsd, use, cat, prof, ramFloor, want);
    if (r) return r;
  }
  return null;
}

function search(budgetUsd: number, use: UseCase, cat: Catalog, prof: Profile, ramFloor: number, wanted: Profile = prof): WizardResult | null {
  const priced = <C extends Category>(c: C) => (cat.list(c) as Part<C>[]).filter((p) => buyable(p));
  // CPUs that a board maker's CPU list says need "the latest beta BIOS" (e.g. MSI's B550 lists for the Ryzen 5 5500F)
  // are left out: a first build shouldn't depend on a beta BIOS on a board that may not have Flashback
  const beta = betaBiosModels(cat);
  const cpus = priced("cpu").filter((p) => classOf(p) != null && !beta.some((m) => p.model.endsWith(m)));
  const gpus = priced("gpu").filter((p) => classOf(p) != null && p.specs.length_mm != null);
  const tier = (p: Part) => classOf(p) ?? 0;

  const boxed = (c: Part<"cpu">) => (use === "office" || !!prof.boxed) && c.specs.cooler_included === true;
  // boards for a CPU: same socket, and never one that may need a BIOS update a beginner can't do (no Flashback button)
  const boardMemo = new Map<string, Part<"motherboard">[]>();
  const boardsFor = (c: Part<"cpu">) => {
    let l = boardMemo.get(c.id);
    if (!l) {
      l = priced("motherboard").filter((m) => m.specs.socket === c.specs.socket && m.specs.form_factor !== "Mini-ITX" &&
        (m.specs.bios_flashback === true || !evaluate({ ...emptyBuild(), cpu: c.id, motherboard: m.id }, cat).issues.some((i) => i.code === "BIOS-FLASHBACK")));
      boardMemo.set(c.id, l);
    }
    return l;
  };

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

  // RAM, best first: the profile's capacity as a 2-stick kit, then smaller sizes (cheapest first in each), so a
  // priced-but-expensive kit (64 GB DDR5 is $1,000+) can't sink a build that fits the budget with less. The floor
  // (ramFloor) is set by buildForMe; noteFor() says when we went below the profile.
  const ramOptions = (type: string): Part<"ram">[][] => {
    const all = priced("ram").filter((r) => r.specs.type === type);
    const exact = all.filter((r) => r.specs.capacity_gb === prof.ramGb && r.specs.sticks === 2);
    const rest = all.filter((r) => !exact.includes(r) && r.specs.capacity_gb >= Math.min(prof.ramGb, ramFloor));
    const sizes = [...new Set(rest.map((r) => r.specs.capacity_gb))].sort((a, b) => b - a);
    const byCost = (l: Part<"ram">[]) => [...l].sort((a, b) => cost(a) - cost(b));
    return [exact, ...sizes.map((gb) => rest.filter((r) => r.specs.capacity_gb === gb))].filter((l) => l.length).map(byCost);
  };
  const drives = priced("storage").filter((s) => s.specs.type === "NVMe SSD");
  const driveCands = () => {
    const ex = drives.filter((s) => s.specs.capacity_gb >= prof.storageGb && s.specs.capacity_gb <= prof.storageGb * 2.1);
    return ex.length ? ex : drives;
  };

  // the cheapest the rest of a build can be around a CPU: skip CPUs that can't fit before picking the top 12, or a
  // budget whose best-scoring CPUs all sit on pricey platforms (DDR5 kits are $280+) would find nothing at all
  const minCost = (l: Part[]) => (l.length ? Math.min(...l.map(cost)) : Infinity);
  const fixedFloor = minCost(drives) + minCost(priced("psu")) + minCost(priced("case"));
  const floorFor = new Map<Part<"cpu">, number>();
  for (const c of cpuCands) {
    const boards = boardsFor(c);
    const platform = Math.min(...boards.map((m) => cost(m) + minCost(ramOptions(m.specs.memory_type).flat())), Infinity);
    const cooling = boxed(c) ? 0 : minCost(priced("cooler").filter((x) => x.specs.supported_sockets.includes(c.specs.socket)));
    floorFor.set(c, cost(c) + platform + cooling + fixedFloor);
  }

  let tries = 0;
  for (const strictBalance of [true, false])
  for (const gpu of gpuCands.slice(0, 20)) {
    // balance: in games, a CPU more than one class below the card holds it back (the "rough guide" pairing hint), so
    // such pairs are tried only after every balanced one (a 5600X with an RTX 5080 is a $2,000 build to avoid)
    const balanced = (c: Part<"cpu">) => !gpu || use === "editing" || tier(c) >= tier(gpu) - 1;
    const fits = cpuCands.filter((c) => floorFor.get(c)! + (gpu ? cost(gpu) : 0) <= budgetUsd && (!strictBalance || balanced(c)));
    for (const cpu of fits.slice(0, 12)) {
      if (++tries > 240) break;
      if (cost(cpu) + (gpu ? cost(gpu) : 0) > budgetUsd * 0.8) continue;
      const start: Build = { ...emptyBuild(), cpu: cpu.id, gpu: gpu?.id ?? null };
      // board: same socket, supported chipset; prefer ATX/mATX (the 3D and most cases)
      const boards = boardsFor(cpu);
      // the board is picked before the drive, and nothing backtracks: prefer boards with an M.2 slot for ordinary
      // 2280 drives (the Gigabyte A620M S2H lists only 2580, which would sink every build it's picked for)
      const m2ok = boards.filter((m) => m.specs.m2_slots.some((s) => /\b2280\b/.test(s.sizes ?? "")));
      const withBoard = fill(start, cat, "motherboard", m2ok) ?? fill(start, cat, "motherboard", boards);
      if (!withBoard) continue;
      const mb = cat.get(withBoard.motherboard!, "motherboard") as Part<"motherboard">;
      for (const rams of ramOptions(mb.specs.memory_type)) {
        const r = complete(fill(withBoard, cat, "ram", rams), cpu, gpu);
        if (r) return r;
      }
    }
  }
  return null;

  function complete(b: Build | null, cpu: Part<"cpu">, gpu: Part<"gpu"> | null): WizardResult | null {
    if (!b) return null;
    b = fill(b, cat, "storage", driveCands());
    if (!b) return null;
    // cooler: skip when the CPU has a box cooler and it's an office build; prefer ones rated for the CPU
    if (!boxed(cpu)) {
      const cpuW = estimatePower(resolve(b, cat)).cpuW;
      const coolers = priced("cooler").filter((c) => c.specs.supported_sockets.includes(cpu.specs.socket) && (!c.specs.tdp_rating_w || c.specs.tdp_rating_w >= cpuW));
      const air = coolers.filter((c) => c.specs.type === "air" && !c.specs.low_profile);
      b = fill(b, cat, "cooler", cpuW >= 200 ? coolers.filter((c) => c.specs.type === "aio") : air) ?? fill(b, cat, "cooler", coolers);
      if (!b) return null;
    }
    // PSU: smallest that covers the recommendation (fill's error check covers wattage, plugs and size)
    const rec = estimatePower(resolve(b, cat)).recommendedW;
    const psus = priced("psu").filter((p) => p.specs.wattage_w >= rec && p.specs.form_factor === "ATX");
    b = fill(b, cat, "psu", psus);
    if (!b) return null;
    b = fill(b, cat, "case", priced("case"));
    if (!b) return null;
    const ev = evaluate(b, cat);
    if (ev.errorCount) return null;
    const { total, unpriced } = buildTotal(b, cat);
    if (total > budgetUsd) return null;
    return { build: b, picks: reasons(b, cat, use, budgetUsd), totalUsd: total, unpriced, note: noteFor(b, cat, wanted, gpu) };
  }
}

function noteFor(b: Build, cat: Catalog, prof: Profile, gpu: Part<"gpu"> | null): string | null {
  const low = resolve(b, cat);
  if (prof.needGpu && !low.cooler && low.ram) return `To fit this budget we used the cooler that comes with the CPU, ${low.ram.part.specs.capacity_gb} GB of RAM and a ${low.storage[0]?.specs.capacity_gb} GB drive. All three are easy to upgrade later.`;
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
    out.push({ category: "cooler", partId: "", why: use === "office" ? "No extra cooler: the one in the CPU's box is enough for office work." : "No extra cooler: the one in the CPU's box works, and saves money. A bigger one would be quieter." });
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
