/**
 * "Build for me": budget + use + a few wishes -> a complete, compatible build from our own catalog, with a short "why
 * this part" per pick. Pure and deterministic.
 *
 * How: for each use we work out one LADDER of builds, whatever the budget is. Every step costs more than the one before
 * and is better: its quality score is higher, and its graphics card, processor, memory and drive are never worse. A
 * budget then simply gets the highest step it can pay for. So more money can never give a worse PC, "the cheapest PC for
 * this" is the first step, and moving a slider costs nothing once the ladder is there.
 *
 * The score is written in dollars: what we'd pay for a part's quality in this use (VALUE below). A step up is only taken
 * when it is worth its price, so the ladder ends by itself and we can say "you don't need to spend the rest".
 *
 * Every part must have a price that can be shown (checked within 14 days) and not be marked out of stock: we never pick
 * a part we can't price, so totals are always complete. When that finds nothing because prices have expired,
 * oldPriceBuild() picks with the last known shop prices instead. It returns their dates, never an amount.
 * No FPS claims anywhere: speed words come from logic/speed.ts, which names its source.
 */
import speed from "../../data/editorial/speed.json";
import { Catalog, resolve, partName, type ResolvedBuild } from "./catalog";
import { classOf } from "./classes";
import { boardOutputs, evaluate } from "./compat";
import { HAVE_PARTS, type Have, type UseCase, type Wishes } from "./guide-link";
import { cpuPower, estimatePower, isAtx3, FACTOR_ATX3, FACTOR_OTHER, roundUpTo50 } from "./power";
import { ageDays, buildLines, buyable, inStock, priceHiddenReason, priceToday, shownPrice } from "./prices";
import { chipKey, riskyPrice } from "./priceRisk";
import { currentShop, moneyScale } from "./shop";
import { speedOf } from "./speed";
import type { Build, Category, Part } from "./types";
import { emptyBuild } from "./types";
import { notesFor, reasons, type WizardPick } from "./wizard-text";

export type { Have, UseCase, Wishes } from "./guide-link";
export type { WizardPick } from "./wizard-text";
export { partName };

export const USE_CASES: { id: UseCase; label: string; blurb: string }[] = [
  { id: "gaming-1080", label: "Gaming at 1080p", blurb: currentShop() ? "Most monitors; the most for your money." : "Most monitors; the best value per dollar." },
  { id: "gaming-1440", label: "Gaming at 1440p", blurb: "Sharper, high-refresh monitors." },
  { id: "gaming-4k", label: "Gaming at 4K", blurb: "Big screens and the highest settings." },
  { id: "streaming", label: "Gaming + streaming", blurb: "Play and stream at the same time: more CPU cores." },
  { id: "editing", label: "Video & photo editing", blurb: "Lots of cores, RAM and fast storage." },
  { id: "office", label: "Office & study", blurb: "Quiet, cheap, no graphics card needed." },
];

// ------------------------------------------------------------------ what quality is worth, in dollars
/** Worth of each graphics step, processor step, memory size (GB) and drive size (GB) in one use. */
interface Value {
  gpu: Record<number, number>;
  /** Added for the card's memory (GB): the largest key it reaches. */
  vram: Record<number, number>;
  /** Games: how quick the processor is, 0 (not tested, old) to 4 (among the fastest). */
  cpu: number[];
  /** Per "worker" above nine, up to 18 and beyond: cores that exports, renders and streams keep busy. */
  many: [number, number];
  ram: Record<number, number>;
  ssd: Record<number, number>;
  minCores: number;
  /** How much better surroundings (CLASS_WORTH) count: an office PC hardly warms up. */
  around: number;
}
const GAME_RAM = { 16: 0, 32: 280, 64: 300 }, GAME_SSD = { 500: 0, 1000: 170, 2000: 330, 4000: 390 };
const VALUE: Record<UseCase, Value> = {
  "gaming-1080": { gpu: { 2: 0, 3: 200, 4: 400, 5: 700, 6: 960, 7: 1200, 8: 1380 }, vram: { 8: -130, 10: -20, 12: 0, 16: 20 }, cpu: [0, 120, 260, 420, 520], many: [0, 0], ram: { 16: 0, 32: 230, 64: 245 }, ssd: { 500: 0, 1000: 150, 2000: 290, 4000: 330 }, minCores: 6, around: 1 },
  "gaming-1440": { gpu: { 2: 0, 3: 220, 4: 500, 5: 980, 6: 1430, 7: 2050, 8: 2600 }, vram: { 8: -260, 10: -100, 12: 0, 16: 60 }, cpu: [0, 100, 230, 390, 480], many: [0, 0], ram: GAME_RAM, ssd: GAME_SSD, minCores: 6, around: 1 },
  "gaming-4k": { gpu: { 2: 0, 3: 240, 4: 560, 5: 1100, 6: 1950, 7: 2950, 8: 4200 }, vram: { 8: -450, 10: -250, 12: -150, 16: 0 }, cpu: [0, 80, 190, 340, 430], many: [0, 0], ram: GAME_RAM, ssd: GAME_SSD, minCores: 6, around: 1 },
  streaming: { gpu: { 2: 0, 3: 210, 4: 450, 5: 850, 6: 1180, 7: 1650, 8: 2050 }, vram: { 8: -200, 10: -60, 12: 0, 16: 50 }, cpu: [0, 100, 220, 370, 450], many: [30, 10], ram: { 16: 0, 32: 330, 64: 400 }, ssd: { 500: 0, 1000: 180, 2000: 360, 4000: 450 }, minCores: 8, around: 1 },
  editing: { gpu: { 2: 0, 3: 120, 4: 220, 5: 330, 6: 420, 7: 560, 8: 750 }, vram: { 8: -160, 10: -60, 12: 0, 16: 110, 24: 200, 32: 300 }, cpu: [0, 20, 40, 60, 70], many: [60, 40], ram: { 32: 0, 64: 340 }, ssd: { 1000: 0, 2000: 320, 4000: 600 }, minCores: 8, around: 1 },
  office: { gpu: {}, vram: {}, cpu: [0, 20, 40, 50, 50], many: [8, 0], ram: { 16: 0, 32: 70 }, ssd: { 500: 0, 1000: 90, 2000: 130 }, minCores: 4, around: 0.4 },
};
/** A dollar that isn't spent is still worth this much. Under 1, because the visitor told us what they want to spend. */
const KEEP = 0.5;
/** What it's worth to avoid a heads-up from the checker (it's work or worry for a first-time builder). */
const HEADS_UP = 70, STABILITY_BIOS = 90;
/** Built-in Wi-Fi saves buying an adapter; a socket that still gets new processors is easier to upgrade. */
const WIFI = 25, LIVE_SOCKET = 40, DDR5 = 40;
/** With your own graphics card: a picture without it helps to find a fault, and until you add it in the builder. */
const SPARE_PICTURE = 60;
/** Better surroundings: board, cooler, case and power supply one class up. */
const CLASS_WORTH = { board: [0, 25, 55], cooler: [0, 30, 55], case: [0, 30, 50], psu: [0, 30, 50] };
/** A processor slower than its graphics card deserves wastes part of the card. */
const PAIR_PENALTY = 250;
/** From this graphics step up, a build gets at least 32 GB of memory and 1 TB: never a bigger card paid for with those. */
const BALANCED_FROM = 5;
export const cpuFor = (gpuStep: number) => (gpuStep >= 8 ? 4 : gpuStep === 7 ? 3 : gpuStep === 6 ? 2 : gpuStep === 5 ? 1 : 0);

const RES: Record<string, number> = { "1080p": 1, "1440p": 2, "4K": 3 };
/** The resolution a card is smooth at in the tests our speed words come from: 1 = 1080p, 2 = 1440p, 3 = 4K, 0 = not tested. */
export const smoothAt = (p: Part | null): number => RES[/Smooth at (\S+)/.exec((p && speedOf(p)?.short) ?? "")?.[1] ?? ""] ?? 0;
/** 2 (entry) to 8 (the fastest): our class plus the tested resolution, and one more for the 24 GB+ flagship. */
export function gpuStep(p: Part<"gpu">): number {
  const c = classOf(p) ?? 0, r = smoothAt(p);
  return (r ? c + r : [2, 2, 3, 5, 7][c]) + (c === 4 && p.specs.vram_gb >= 24 ? 1 : 0);
}
const BAND: Record<string, number> = { good: 1, fast: 2, "very-fast": 3, top: 4 };
/** 0 to 4: the tested group, or one below our own class for a processor nobody tested. */
export function cpuStep(p: Part<"cpu">): number {
  const b = (speed.cpu as Record<string, { band: string }>)[p.id]?.band;
  return b ? BAND[b] : Math.max(0, (classOf(p) ?? 1) - 1);
}
/** Rough size of the workforce: between cores and threads. Good enough to rank; never shown. */
const workers = (p: Part<"cpu">) => (p.specs.cores + (p.specs.threads ?? p.specs.cores)) / 2;
const step = (table: Record<number, number>, n: number) => { let v = 0; for (const k in table) if (n >= +k) v = table[k]; return v; };

// ------------------------------------------------------------------ how good the parts around them are: 0, 1 or 2
/** How much heat a cooler moves, as a rule of thumb from its size (makers' ratings aren't comparable). Never shown. */
export function coolingW(c: Part<"cooler">): number {
  const s = c.specs, d = c.dimensions;
  if (s.type === "aio") return (s.radiator_mm ?? 240) >= 360 ? 320 : (s.radiator_mm ?? 240) >= 280 ? 270 : 240;
  if (s.low_profile) return 100;
  const size = ((d.height_mm ?? s.height_mm ?? 150) * (d.width_mm ?? 120) * (d.depth_mm ?? 70)) / 1e6;
  const guess = size >= 3 ? 250 : size >= 1.7 ? 210 : 150;
  return s.tdp_rating_w ? Math.min(s.tdp_rating_w, guess + 30) : guess;
}
/** The number of fans in the box, or null when the maker doesn't say. */
export function caseFans(c: Part<"case">): number | null {
  const t = c.specs.included_fans;
  if (!t) return null;
  if (/^none/i.test(t)) return 0;
  let n = 0;
  for (const m of t.matchAll(/(\d+)x\s*(?:[A-Z]\d+-)?(\d{3})/g)) n += +m[1] * (+m[2] >= 240 ? Math.round(+m[2] / 120) : 1); // "1x S25-360" is three fans in one frame
  return n || null;
}
const boardClass = (m: Part<"motherboard">) => {
  const s = m.specs;
  if (/^(A\d20|H\d10)/.test(s.chipset) || s.m2_slots.length < 2) return 0;
  return s.wifi && s.bios_flashback && s.dimm_slots >= 4 && s.form_factor !== "Micro-ATX" ? 2 : 1;
};
const coolerClass = (c: Part<"cooler"> | null, w: number) => { const r = c ? coolingW(c) / w : w <= 125 ? 1 : 0; return r < 1 ? -1 : r < 1.15 ? 0 : r < 1.25 ? 1 : 2; };
/** Remembers the answer per part: the same few parts are asked about thousands of times. */
const once = <P extends Part, R>(f: (p: P) => R) => { const m = new WeakMap<P, R>(); return (p: P): R => { let r = m.get(p); if (r === undefined) m.set(p, (r = f(p))); return r; }; };
const caseClass = once((c: Part<"case">) => { const n = caseFans(c) ?? 1; return n >= 4 || (n === 3 && /1[4-9]0\s?mm/.test(c.specs.included_fans ?? "")) ? 2 : n === 3 ? 1 : 0; });
const psuClass = once((p: Part<"psu">) => {
  const s = p.specs, gold = /gold|platinum|titanium/i.test(`${s.efficiency} ${s.cybenetics}`), y = s.warranty_years ?? 0;
  return gold && y >= 7 && s.modular === "full" ? 2 : gold && y >= 5 ? 1 : 0;
});
/** Parts that run hot need better ones around them, whatever the budget. */
const classNeeded = (cpuW: number, gpuW: number) => (gpuW >= 450 || cpuW >= 200 ? 2 : gpuW >= 300 ? 1 : 0);

/** What we plan for when you bring your own graphics card: enough power and room for most cards. */
export const OWN_GPU = { watts: 300, lengthMm: 340 };
/** "Small PC": a compact Micro-ATX tower that still takes normal, normally priced parts. */
export const SMALL_LITRES = 40;

// ------------------------------------------------------------------ the ladder
export interface Step {
  build: Build;
  /** In the page's currency. */
  total: number;
  /** Quality in this use, in dollars of worth. Rises on every step. */
  score: number;
  /** Graphics, processor, memory, storage, Wi-Fi: none of them ever goes down from one step to the next. */
  quality: [number, number, number, number, number];
  /** Heads-ups the checker gives this build. */
  warnings: number;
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

/** The parts among the things someone already has. */
const partsOf = (w: Wishes): Category[] => (w.have ?? []).filter((h) => (HAVE_PARTS as readonly string[]).includes(h)) as Category[];
const wishKey = (w: Wishes) => [w.wifi && "wifi", w.small && "small", w.quiet && "quiet", ...partsOf(w).sort()].filter(Boolean).join();
const ladders = new WeakMap<Catalog, Map<string, Step[]>>();

/**
 * Every build we'd offer for a use, cheapest first. Prices that may not be there when you go to buy (logic/priceRisk.ts)
 * are left out, unless `risky`. Worked out once per page, day and set of wishes.
 */
export function ladder(use: UseCase, cat: Catalog, wishes: Wishes = {}, risky = false): Step[] {
  let m = ladders.get(cat);
  if (!m) ladders.set(cat, (m = new Map()));
  const key = `${priceToday()}|${use}|${wishKey(wishes)}|${risky}`;
  let l = m.get(key);
  if (!l) m.set(key, (l = climb(combinations(use, cat, wishes, risky))));
  return l;
}

interface Combo { build: Build; usd: number; score: number; quality: Step["quality"]; warnings: number }

/** All sensible combinations: a CPU, a card, the parts around them at three levels, and every memory and drive size. */
function combinations(use: UseCase, cat: Catalog, wishes: Wishes, risky: boolean): Combo[] {
  const v = VALUE[use], K = moneyScale(), have = new Set<Category>(partsOf(wishes)), gaming = use !== "office" && use !== "editing";
  const list = <C extends Category>(c: C) => (cat.list(c) as Part<C>[]).filter((p) => buyable(p) && (risky || !riskyPrice(p, cat)));
  const prices = new Map<Part, number>();
  const usd = (p: Part | null | undefined) => { if (!p) return 0; let n = prices.get(p); if (n === undefined) prices.set(p, (n = shownPrice(p)! / K)); return n; };
  /** Cheapest first by price plus a dollar figure for its flaws. */
  const cheapest = <T extends Part>(l: T[], extra: (p: T) => number = () => 0) =>
    l.map((p) => ({ p, c: usd(p) + extra(p) })).sort((a, b) => a.c - b.c || a.p.id.localeCompare(b.p.id)).map((x) => x.p);

  // graphics: the cheapest card of each chip. A dearer card with the same chip is the same speed.
  const wantGpu = use !== "office" && !have.has("gpu");
  const cards = new Map<string, Part<"gpu">>();
  if (wantGpu) for (const g of cheapest(list("gpu").filter((p) => classOf(p) != null && p.specs.length_mm != null))) if (!cards.has(chipKey(g))) cards.set(chipKey(g), g);
  const gpuWorth = (g: Part<"gpu">) => step(v.gpu, gpuStep(g)) + step(v.vram, g.specs.vram_gb);
  // a cheaper, faster card only makes this one pointless when it goes with the same processors
  const gpus: (Part<"gpu"> | null)[] = wantGpu ? undominated([...cards.values()], usd, gpuWorth, undefined, (q, p) => !gaming || (classOf(q)! <= classOf(p)! && cpuFor(gpuStep(q)) <= cpuFor(gpuStep(p)))) : [null];

  // processors: enough cores for the use, no beta BIOS, and a picture without a graphics card when there's none to buy
  const beta = betaBiosModels(cat);
  let cpus = list("cpu").filter((p) => classOf(p) != null && !beta.some((m) => p.model.endsWith(m)));
  const need = (f: (p: Part<"cpu">) => boolean, must = false) => { const l = cpus.filter(f); if (l.length || must) cpus = l; };
  need((p) => p.specs.cores >= v.minCores);
  if (use === "office") need((p) => p.specs.integrated_graphics, true);
  const cpuWorth = (p: Part<"cpu">) => v.cpu[cpuStep(p)] + Math.min(9, Math.max(0, workers(p) - 9)) * v.many[0] + Math.min(8, Math.max(0, workers(p) - 18)) * v.many[1];

  const boards = list("motherboard").filter((b) => b.specs.form_factor !== "Mini-ITX" && (!wishes.wifi || b.specs.wifi) && (!(wishes.small || have.has("case")) || b.specs.form_factor === "Micro-ATX"));
  // some boards have only an odd-sized M.2 slot (the Gigabyte A620M S2H lists 2580): no use for a normal drive
  // and without a graphics card the board's own HDMI or DisplayPort has to be confirmed, or the screen may stay black
  const good = (f: (b: Part<"motherboard">) => boolean, l: Part<"motherboard">[]) => { const x = l.filter(f); return x.length ? x : l; };
  const usable = good((b) => wantGpu || have.has("gpu") || boardOutputs(b) === "some", good((b) => b.specs.m2_slots.some((s) => /\b2280\b/.test(s.sizes ?? "")), boards));
  const coolers = list("cooler").filter((c) => !c.specs.low_profile);
  const cases = list("case").filter((c) => c.specs.type !== "SFF" && c.specs.type !== "Mini-ITX");
  const small = cases.filter((c) => c.specs.volume_l != null && c.specs.volume_l <= SMALL_LITRES);
  const psus = list("psu").filter((p) => p.specs.form_factor === "ATX");
  const quietPsus = psus.filter((p) => /Noise A/.test(p.specs.cybenetics ?? ""));
  const sizes = <C extends "ram" | "storage">(c: C, l: Part<C>[], bands: number[]) => {
    const out: { gb: number; p: Part<C> }[] = [];
    for (const p of cheapest(l)) {
      const gb = (p.specs as { capacity_gb: number }).capacity_gb, band = bands.find((b) => Math.abs(gb - b) <= b * 0.07);
      if (band && !out.some((o) => o.gb === band)) out.push({ gb: band, p });
    }
    return out.sort((a, b) => a.gb - b.gb);
  };
  const kits = (type: string) => sizes("ram", list("ram").filter((r) => r.specs.type === type && r.specs.sticks === 2), Object.keys(v.ram).map(Number));
  const ram = { DDR4: kits("DDR4"), DDR5: kits("DDR5") } as Record<string, { gb: number; p: Part<"ram"> }[]>;
  const drives = have.has("storage") ? [null] : sizes("storage", list("storage").filter((d) => d.specs.type === "NVMe SSD"), Object.keys(v.ssd).map(Number));

  // the best board for a processor at each level, by price and heads-ups. Never one that may need a BIOS update a
  // beginner can't do (no Flashback button).
  const boardFor = (cpu: Part<"cpu">) => {
    const l: { b: Part<"motherboard">; c: number; cls: number }[] = [];
    for (const b of usable) {
      if (b.specs.socket !== cpu.specs.socket || !ram[b.specs.memory_type]?.length) continue;
      const iss = evaluate({ ...emptyBuild(), cpu: cpu.id, motherboard: b.id }, cat).issues.filter((i) => i.code !== "COOL-STOCK" && !(wantGpu && /^IGPU/.test(i.code)));
      if (iss.some((i) => i.severity === "error" && i.code !== "IGPU-NEEDED") || (b.specs.bios_flashback !== true && iss.some((i) => i.code === "BIOS-FLASHBACK"))) continue;
      const kit = ram[b.specs.memory_type];
      l.push({ b, cls: boardClass(b), c: usd(b) + iss.filter((i) => i.severity === "warning").length * HEADS_UP - (b.specs.wifi ? WIFI : 0) + usd((kit[1] ?? kit[0]).p) - (b.specs.memory_type === "DDR5" ? DDR5 : 0) });
    }
    l.sort((x, y) => x.c - y.c || x.b.id.localeCompare(y.b.id));
    return [0, 1, 2].map((lv) => (l.find((x) => x.cls >= lv) ?? l.filter((x) => x.cls === Math.max(...l.map((y) => y.cls)))[0])?.b ?? null);
  };
  const best = <T extends Part>(l: T[], cls: (p: T) => number, lv: number, extra?: (p: T) => number): T[] => {
    const top = Math.max(-1, ...l.map(cls)), want = Math.min(lv, top);
    return cheapest(l.filter((p) => cls(p) >= want), extra);
  };

  const out: Combo[] = [];
  const add = (cpu: Part<"cpu">, gpu: Part<"gpu"> | null, board: Part<"motherboard">, lv: number) => {
    const w = cpuPower(cpu).w, gpuW = have.has("gpu") ? OWN_GPU.watts : gpu?.specs.board_power_w ?? 0;
    const boxedOk = cpu.specs.cooler_included === true && coolerClass(null, w) >= 0 && lv === 0 && !wishes.quiet;
    const fitting = coolers.filter((c) => c.specs.supported_sockets.includes(cpu.specs.socket) && (!have.has("case") || (c.specs.type === "air" && (c.specs.height_mm ?? 999) <= 160)));
    const cooler = boxedOk ? null : best(fitting, (c) => coolerClass(c, w), wishes.quiet ? 2 : lv)[0] ?? null;
    if (!cooler && !cpu.specs.cooler_included) return;
    const lines = estimatePower({ cpu, cooler, motherboard: board, gpu, ram: null, storage: [], psu: null, case: null, fan: null });
    const load = lines.loadW + (have.has("gpu") ? OWN_GPU.watts : 0) + 5;
    // enough watts for this unit's own kind (ATX 3.x units take the short spikes, so they need less room), the plugs
    // the card needs, and no 16-pin adapter
    const enough = (p: Part<"psu">) => {
      const s = p.specs, g = gpu?.specs, plugs = g ? g.pcie_8pin_needed + g.pcie_6pin_needed : 0;
      return s.wattage_w >= roundUpTo50(Math.max(load * (isAtx3(p) ? FACTOR_ATX3 : FACTOR_OTHER), g?.recommended_psu_w ?? 0)) &&
        (!g?.connector_16pin_needed || (s.connector_12v2x6_count ?? 0) > 0) && (s.pcie_8pin_cables ?? s.pcie_8pin_count ?? 0) >= plugs;
    };
    const units = have.has("psu") ? [null] : best((wishes.quiet && quietPsus.some(enough) ? quietPsus : psus).filter(enough), psuClass, lv).slice(0, 2);
    const len = have.has("gpu") ? OWN_GPU.lengthMm : gpu?.specs.length_mm ?? 0;
    const roomy = (l: Part<"case">[], spare: number) => l.filter((c) => c.specs.motherboard_support.includes(board.specs.form_factor) && (c.specs.max_gpu_length_mm ?? 0) >= len + spare && (cooler?.specs.type !== "air" || (c.specs.max_cooler_height_mm ?? 0) >= (cooler.specs.height_mm ?? 0) + 3));
    const from = wishes.small && small.length ? small : cases, fits = roomy(from, 20);
    const boxes = have.has("case") ? [null] : best(fits.length ? fits : roomy(from, 0), caseClass, Math.max(lv, wishes.quiet ? 1 : 0),
      (c) => (c.specs.psu_form_factor?.length ? 0 : 5) - (wishes.quiet && gpuW < 260 && /sound-dampen/i.test(c.specs.side_panel ?? "") ? 40 : 0)).slice(0, 4);
    const kit = ram[board.specs.memory_type], drive = drives[Math.min(1, drives.length - 1)];
    // the finished PC goes through every check: take the first case and power supply with no problem and no new heads-up
    let done: { b: Build; warn: number; penalty: number; cost: number; cls: number } | null = null;
    for (const box of boxes) for (const unit of units) {
      if (done && done.warn === 0) break;
      const b: Build = { ...emptyBuild(), cpu: cpu.id, cooler: cooler?.id ?? null, motherboard: board.id, ram: { id: (kit[1] ?? kit[0]).p.id, qty: 1 }, gpu: gpu?.id ?? null, storage: drive ? [drive.p.id] : [], psu: unit?.id ?? null, case: box?.id ?? null };
      const iss = evaluate(b, cat, { wantWifi: wishes.wifi }).issues.filter((i) => i.severity !== "info" && !(have.has("gpu") && i.code === "IGPU-NEEDED"));
      if (iss.some((i) => i.severity === "error")) continue;
      const penalty = iss.reduce((n, i) => n + (i.code === "CPU-LGA1700-0X12B" ? STABILITY_BIOS : HEADS_UP), 0);
      const cost = usd(box) + usd(unit), cls = (box ? CLASS_WORTH.case[caseClass(box)] : 0) + (unit ? CLASS_WORTH.psu[psuClass(unit)] : 0);
      if (!done || cost + penalty < done.cost + done.penalty) done = { b, warn: iss.length, penalty, cost, cls };
    }
    if (!done) return;
    const pair = gaming ? Math.max(0, cpuFor(gpu ? gpuStep(gpu) : have.has("gpu") ? 5 : 0) - cpuStep(cpu)) * PAIR_PENALTY : 0;
    const base = usd(cpu) + usd(cooler) + usd(board) + usd(gpu) + done.cost;
    const worth = (gpu ? gpuWorth(gpu) : 0) + cpuWorth(cpu) - pair - done.penalty + v.around * (done.cls + CLASS_WORTH.board[boardClass(board)] + CLASS_WORTH.cooler[Math.max(0, coolerClass(cooler, w))]) +
      (board.specs.wifi ? WIFI : 0) + (cpu.specs.socket === "AM5" ? LIVE_SOCKET : 0) + (have.has("gpu") && cpu.specs.integrated_graphics ? SPARE_PICTURE : 0) + (board.specs.memory_type === "DDR5" ? DDR5 : 0) - Math.max(0, w - 100) * 0.6;
    const big = use !== "office" && (have.has("gpu") || (gpu && gpuStep(gpu) >= BALANCED_FROM));
    for (const r of kit) for (const d of drives) {
      if (big && ((r.gb < 32 && kit.some((k) => k.gb >= 32)) || (d && d.gb < 1000 && drives.length > 1))) continue;
      if (r.gb > (board.specs.max_memory_gb ?? 128)) continue;
      out.push({
        build: { ...done.b, ram: { id: r.p.id, qty: 1 }, storage: d ? [d.p.id] : [] }, usd: base + usd(r.p) + usd(d?.p), warnings: done.warn,
        score: worth + v.ram[r.gb] + (d ? v.ssd[d.gb] : 0), quality: [gpu ? gpuWorth(gpu) : 0, cpuWorth(cpu), r.gb, d?.gb ?? 0, board.specs.wifi ? 1 : 0],
      });
    }
  };

  for (const strict of [true, false]) {
    for (const cpu of undominated(cpus, usd, (c) => cpuWorth(c) - Math.max(0, cpuPower(c).w - 100) * 0.6 + (c.specs.socket === "AM5" ? LIVE_SOCKET : 0), (c) => `${c.specs.socket}${c.specs.integrated_graphics && !wantGpu}`)) {
      const by = boardFor(cpu);
      if (!by[0]) continue;
      for (const gpu of gpus) {
        // in games a processor more than one class below the card holds it back (the checker's "rough guide")
        if (strict && gaming && gpu && classOf(cpu)! < classOf(gpu)! - 1) continue;
        const low = classNeeded(cpuPower(cpu).w, have.has("gpu") ? OWN_GPU.watts : gpu?.specs.board_power_w ?? 0);
        for (let lv = low; lv <= 2; lv++) add(cpu, gpu, by[lv]!, lv);
      }
    }
    if (out.length) break; // a shop may not sell a processor strong enough for its cards: then any pair
  }
  return out;
}

/** Drops every part that another one beats: costs no more and is worth at least as much (within its group). */
function undominated<T extends Part>(l: T[], usd: (p: T) => number, worth: (p: T) => number, group: (p: T) => string = () => "", may: (q: T, p: T) => boolean = () => true): T[] {
  return l.filter((p) => !l.some((q) => q !== p && group(q) === group(p) && may(q, p) && usd(q) <= usd(p) && worth(q) >= worth(p) && (usd(q) < usd(p) || worth(q) > worth(p) || q.id < p.id)));
}

/** Budgets the ladder is tuned for: the better a step is over this range (on a log scale), the more it counts. */
const TOP_BUDGET = 8000;

/**
 * The best ladder through all combinations: starts at the cheapest one, never lets the graphics card, processor, memory
 * or drive get worse, and is as good as possible over the whole range of budgets (longest path, not step by step, so an
 * early step can't block a better one later).
 */
function climb(all: Combo[]): Step[] {
  const K = moneyScale(), net = (c: Combo) => c.score - KEEP * c.usd;
  all.sort((a, b) => a.usd - b.usd || net(b) - net(a) || JSON.stringify(a.build).localeCompare(JSON.stringify(b.build)));
  // only combinations near the best one can reach for that money
  let top = -Infinity;
  const near = all.filter((c) => { const n = net(c); if (n < top - 200) return false; top = Math.max(top, n); return true; });
  const n = near.length;
  if (!n) return [];
  const nets = near.map(net), left = near.map((c) => Math.max(0, Math.log(TOP_BUDGET / c.usd)));
  const gain = new Float64Array(n).fill(-Infinity), prev = new Int32Array(n).fill(-1);
  gain[0] = 0;
  let end = 0;
  for (let i = 1; i < n; i++) {
    const q = near[i].quality;
    for (let j = 0; j < i; j++) {
      if (gain[j] === -Infinity || nets[j] >= nets[i] || near[j].score >= near[i].score) continue;
      const p = near[j].quality;
      if (p[0] > q[0] || p[1] > q[1] || p[2] > q[2] || p[3] > q[3] || p[4] > q[4]) continue;
      // another card or CPU only when it's really a better one, not back and forth between equals
      const a = near[j].build, b = near[i].build;
      if ((a.gpu !== b.gpu && p[0] === q[0]) || (a.cpu !== b.cpu && p[1] === q[1])) continue;
      const g = gain[j] + (nets[i] - nets[j]) * left[i];
      if (g > gain[i] + 1e-9) { gain[i] = g; prev[i] = j; }
    }
    if (gain[i] > gain[end] + 1e-9) end = i;
  }
  const path: Step[] = [];
  for (let i = end; i >= 0; i = prev[i]) path.unshift({ build: near[i].build, total: Math.round(near[i].usd * K * 100) / 100, score: near[i].score, quality: near[i].quality, warnings: near[i].warnings });
  return path;
}

// ------------------------------------------------------------------ answers
export interface WizardResult {
  build: Build;
  picks: WizardPick[];
  totalUsd: number;
  /** Always 0: we only pick parts with a price. */
  unpriced: number;
  /** Plain notes when the budget forced a compromise; `note` is all of them in one text. */
  notes: string[];
  note: string | null;
  /** What the visitor already has: those slots are empty in the build. */
  have: Have[];
  score: number;
  quality: Step["quality"];
  /** Money the budget leaves over. */
  leftUsd: number;
  /** The build one real change down or up, or null at either end. */
  cheaper: Step | null;
  stronger: Step | null;
  /** Parts whose price may not be there when you go to buy, and what plan B costs. Always empty unless `risky`. */
  risks: Risk[];
}
export interface Risk { id: string; price: number; nextPrice: number; nextId: string; /** The PC with plan B in it. Null when that doesn't fit. */ nextTotal: number | null }

const total = (rb: ResolvedBuild) => Math.round(buildLines(rb).reduce((t, l) => t + (shownPrice(l.part) ?? 0) * l.qty, 0) * 100) / 100;
/** A step someone would notice: another card, processor, or more memory or space. */
const real = (a: Step, b: Step) => a.build.gpu !== b.build.gpu || a.build.cpu !== b.build.cpu || a.quality[2] !== b.quality[2] || a.quality[3] !== b.quality[3];

/** The lowest resolution a gaming use needs its card to be smooth at. */
export const TARGET: Partial<Record<UseCase, number>> = { "gaming-1080": 1, "gaming-1440": 2, "gaming-4k": 3 };
/** The first step that really does what the use asks for ("a 4K PC" needs a card that's smooth at 4K). */
export function startsAt(use: UseCase, cat: Catalog, wishes: Wishes = {}, risky = false): Step | null {
  const l = ladder(use, cat, wishes, risky), t = TARGET[use] ?? 0;
  if (!t || wishes.have?.includes("gpu") || !l.some((s) => smoothAt(cat.get(s.build.gpu)) > 0)) return l[0] ?? null;
  return l.find((s) => smoothAt(cat.get(s.build.gpu)) >= t) ?? null;
}

/** The best build for this money, or null when even the cheapest one costs more. */
export function buildForMe(budgetUsd: number, use: UseCase, cat: Catalog, wishes: Wishes = {}, risky = false): WizardResult | null {
  const l = ladder(use, cat, wishes, risky);
  let i = l.length - 1;
  while (i >= 0 && l[i].total > budgetUsd) i--;
  return i < 0 ? null : resultAt(l, i, budgetUsd, use, cat, wishes, risky);
}
function resultAt(l: Step[], i: number, budgetUsd: number, use: UseCase, cat: Catalog, wishes: Wishes, risky: boolean): WizardResult {
  const s = l[i], rb = resolve(s.build, cat), have = wishes.have ?? [];
  const notes = notesFor(s.build, cat, use, wishes, startsAt(use, cat, wishes, risky));
  const risks = ([rb.cpu, rb.gpu] as (Part | null)[]).flatMap((p): Risk[] => {
    const r = p && riskyPrice(p, cat);
    if (!r) return [];
    const other = { ...s.build, [p.category]: r.nextId };
    return [{ id: p.id, price: shownPrice(p)!, ...r, nextTotal: evaluate(other, cat).errorCount <= evaluate(s.build, cat).errorCount ? total(resolve(other, cat)) : null }];
  });
  return {
    build: s.build, totalUsd: s.total, unpriced: 0, have, score: s.score, quality: s.quality, leftUsd: Math.max(0, Math.round((budgetUsd - s.total) * 100) / 100),
    picks: reasons(s.build, cat, use, wishes), notes, note: notes.join(" ") || null,
    cheaper: l.slice(0, i).reverse().find((x) => real(x, s)) ?? null, stronger: l.slice(i + 1).find((x) => real(s, x)) ?? null, risks,
  };
}

/**
 * What this money buys if a price we can't rely on turns out to be there: NVIDIA's own card at list price, for example.
 * Only a PC with a faster graphics card or CPU and nothing slower, or one that is as good in everything for at least
 * $100 less. Null when there's no such chance. Shown as a tip next to the result, never as the result.
 */
export function luckyBuild(budgetUsd: number, use: UseCase, cat: Catalog, wishes: Wishes = {}): WizardResult | null {
  const safe = buildForMe(budgetUsd, use, cat, wishes);
  if (!safe) return null;
  const a = safe.quality, l = ladder(use, cat, wishes, true);
  for (let i = l.length - 1; i >= 0; i--) {
    const b = l[i].quality, faster = b[0] > a[0] || b[1] > a[1], fits = l[i].total <= budgetUsd && [0, 1, 2, 4].every((k) => b[k] >= a[k]);
    if (!fits || !(faster || (b[3] >= a[3] && l[i].total <= safe.totalUsd - 100 * moneyScale()))) continue;
    const r = resultAt(l, i, budgetUsd, use, cat, wishes, true);
    if (r.risks.length) return r;
  }
  return null;
}

/** When nothing fits: the smallest budget that does, to the next $10. Null when no budget does. */
export function suggestBudget(budgetUsd: number, use: UseCase, cat: Catalog, wishes: Wishes = {}): number | null {
  const first = ladder(use, cat, wishes)[0], k = 10 * moneyScale();
  return first ? Math.max(Math.ceil(first.total / k) * k, Math.ceil(budgetUsd / k) * k) : null;
}

// ------------------------------------------------------------------ when prices have expired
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

const known = new WeakMap<Catalog, { today: string; cat: Catalog | null }>();
/** The catalog as if each expired (but not ancient) shop price were still current. Null when none has expired. */
function lastKnown(cat: Catalog): Catalog | null {
  const today = priceToday(), memo = known.get(cat);
  if (memo?.today === today) return memo.cat;
  let any = false;
  const parts = cat.all().map((p) => {
    if (priceHiddenReason(p, today) !== "stale" || !inStock(p) || ageDays(p.price_checked!, today) > MAX_OLD_DAYS) return p;
    any = true;
    return { ...p, price_checked: today } as Part;
  });
  const old = any ? new Catalog(parts) : null;
  known.set(cat, { today, cat: old });
  return old;
}

/** A build picked with the last known shop prices, for when buildForMe() finds nothing. No amounts, only dates. */
export function oldPriceBuild(budgetUsd: number, use: UseCase, cat: Catalog, wishes: Wishes = {}): OldPriceResult | null {
  const old = lastKnown(cat);
  const s = old && ladder(use, old, wishes).filter((x) => x.total <= budgetUsd).at(-1);
  if (!s) return null;
  const picks = reasons(s.build, old, use, wishes, true);
  const expired = picks.map((p) => p.partId).filter((id) => id && shownPrice(cat.get(id)!) === null);
  const dates = expired.map((id) => cat.get(id)!.price_checked!).sort();
  return expired.length ? { build: s.build, picks, note: notesFor(s.build, old, use, wishes, null).join(" ") || null, expired, oldest: dates[0], newest: dates.at(-1)! } : null;
}

/** suggestBudget() with the last known prices. */
export function suggestOldBudget(budgetUsd: number, use: UseCase, cat: Catalog, wishes: Wishes = {}): number | null {
  const old = lastKnown(cat);
  return old && suggestBudget(budgetUsd, use, old, wishes);
}
