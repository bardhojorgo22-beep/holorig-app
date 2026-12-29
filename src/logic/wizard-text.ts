/**
 * What "Build for me" says about a build: one plain reason per part, what you get, what changes with more or less money,
 * and where the prices come from. Every sentence is worked out from the build itself, so none of them can be untrue for
 * the parts shown. The Albanian versions are in ui/sq.ts, keyed on these sentences (tests/sq.test.ts).
 */
import { resolve, type Catalog, type ResolvedBuild } from "./catalog";
import type { UseCase, Wishes } from "./guide-link";
import { cpuPower, estimatePower, FACTOR_OTHER, roundUpTo50 } from "./power";
import { ddr4Saving } from "./presets";
import { buyable, formatMoney, shownPrice } from "./prices";
import { chipKey } from "./priceRisk";
import { moneyScale } from "./shop";
import { speedOf } from "./speed";
import type { Build, Category, Part } from "./types";
import { caseFans, coolingW, cpuFor, cpuStep, gpuStep, OWN_GPU, smoothAt, TARGET, type Step } from "./wizard";

export interface WizardPick { category: Category; /** "" for the cooler that comes with the CPU. */ partId: string; why: string }

/** "GeForce RTX 5060 Ti 16GB" -> "RTX 5060 Ti". */
export const chipName = (g: Part<"gpu">): string => g.specs.chip.replace(/^(GeForce|Radeon|Intel) /, "").replace(/ \d+ ?GB$/, "");
export const cpuName = (c: Part<"cpu">): string => c.model.replace(/^(AMD|Intel) /, "");
export const size = (gb: number): string => (gb >= 1000 ? `${+(gb / 1000).toFixed(1)} TB` : `${gb} GB`);
export const RESOLUTION = ["", "1080p", "1440p", "4K"];
const games = (u: UseCase) => u.startsWith("gaming") || u === "streaming";

/** `old`: made with prices that have expired, so nothing here may talk about price. */
export function reasons(b: Build, cat: Catalog, use: UseCase, wishes: Wishes = {}, old = false): WizardPick[] {
  const rb = resolve(b, cat), out: WizardPick[] = [];
  const pick = (category: Category, p: Part | null | undefined, ...why: (string | false | 0 | null | undefined)[]) => { if (p) out.push({ category, partId: p.id, why: why.filter(Boolean).join(" ") }); };
  const { cpu, gpu, motherboard: mb, cooler } = rb;
  if (cpu) {
    const n = cpu.specs.cores, fast = speedOf(cpu)?.short, slow = games(use) && !!gpu && cpuStep(cpu) < cpuFor(gpuStep(gpu));
    pick("cpu", cpu, use === "office" ? `${n} cores are plenty for office work and study.` : use === "streaming" ? `${n} cores: enough to play and stream at the same time.` : use === "editing" ? `${n} cores: exports and renders finish sooner with more of them.` : fast ? `${fast}, with ${n} cores.` : slow ? `${n} cores, enough for games.` : gpu ? `${n} cores, enough for games with this graphics card.` : `${n} cores, enough for games.`,
      slow && "The graphics card could do a bit more with a faster CPU.",
      !gpu && cpu.specs.integrated_graphics && (wishes.have?.includes("gpu") ? "It can also show a picture without your graphics card, which helps if you ever have to find a fault." : "It has graphics built in, so you don't need a graphics card."));
  }
  if (gpu) {
    const same = cat.list("gpu").filter((g) => chipKey(g) === chipKey(gpu) && buyable(g)), res = smoothAt(gpu);
    pick("gpu", gpu, games(use) ? (res ? `Smooth at ${RESOLUTION[res]}, with ${gpu.specs.vram_gb} GB of video memory.` : `It has ${gpu.specs.vram_gb} GB of video memory.`) : `${gpu.specs.vram_gb} GB of video memory helps with previews, effects and exports.`,
      !old && same.length > 1 && same.every((g) => shownPrice(g)! >= shownPrice(gpu)!) && `The cheapest ${chipName(gpu)} in our list.`);
  }
  if (mb) {
    const n = mb.specs.m2_slots.length;
    pick("motherboard", mb, `The right socket for this CPU (${mb.specs.socket}), with room for ${n} fast drive${n === 1 ? "" : "s"}.`, mb.specs.wifi ? "Wi-Fi is built in." : "No Wi-Fi: use a network cable or add an adapter.");
  }
  if (rb.ram) {
    const gb = rb.ram.part.specs.capacity_gb, save = old ? null : ddr4Saving(b, cat);
    pick("ram", rb.ram.part, use === "office" ? `${gb} GB is plenty, even with lots of browser tabs open.` : use === "editing" ? `${gb} GB, because big photo and video projects fill memory fast.` : gb >= 32 ? `${gb} GB is a comfortable amount for new games.` : `${gb} GB is enough to start with. If you upgrade one thing later, make it this.`,
      save && `DDR4 saves about ${formatMoney(save)} over DDR5 today. The catch: there are no newer CPUs for this board.`);
  }
  for (const s of rb.storage) {
    const gb = s.specs.capacity_gb, spare = (mb?.specs.m2_slots.length ?? 0) > 1;
    pick("storage", s, use === "office" ? `${size(gb)}: Windows, your programs and documents.` : use === "editing" ? `${size(gb)}: room for footage and projects, on a fast drive.` : gb >= 2000 ? `${size(gb)}: room for a big game library.` : gb >= 1000 ? `${size(gb)}: Windows and a good number of games.` : `${size(gb)}: Windows and a few big games.`,
      gb < 2000 && spare && "You can add a second drive later.");
  }
  if (cooler && cpu) {
    const w = cpuPower(cpu).w;
    pick("cooler", cooler, cooler.specs.type === "aio" ? `This CPU can use up to ${w} W, so it gets a ${cooler.specs.radiator_mm} mm liquid cooler.` : cpu.specs.cooler_included ? "Bigger and quieter than the cooler that comes with the CPU." : "This CPU comes without a cooler, so you need one.",
      cooler.specs.type === "air" && coolingW(cooler) >= w * 1.25 && "It's bigger than it has to be, so it can stay quiet.");
  } else if (cpu?.specs.cooler_included) {
    out.push({ category: "cooler", partId: "", why: "It comes with the CPU, does the job and costs nothing extra. A bigger one would be quieter." });
  }
  if (rb.psu) {
    const p = estimatePower(rb), s = rb.psu.specs, own = wishes.have?.includes("gpu"), load = p.loadW + (own ? OWN_GPU.watts : 0);
    pick("psu", rb.psu, `The parts use about ${load} W at most and this gives ${s.wattage_w} W, so there's room to spare.`, own && `That counts ${OWN_GPU.watts} W for your graphics card.`,
      p.gpuRecW > 0 && `The graphics card's maker asks for ${p.gpuRecW} W.`, wishes.quiet && /Noise A/.test(s.cybenetics ?? "") && "The test lab Cybenetics gives it an A for noise.");
  }
  if (rb.case) {
    const c = rb.case.specs, fans = caseFans(rb.case);
    pick("case", rb.case, gpu?.specs.length_mm ? `Room for the ${gpu.specs.length_mm} mm graphics card and everything else here.` : use === "office" ? "There's room for a graphics card if you ever want one." : `Takes graphics cards up to ${c.max_gpu_length_mm} mm long.`,
      wishes.small && c.volume_l != null && `${Math.round(c.volume_l)} litres: smaller than a normal tower, and it still takes normal parts.`, fans ? `${fans} fan${fans === 1 ? " comes" : "s come"} with it.` : null);
  }
  return out;
}

const about = (n: number) => { const k = 10 * moneyScale(); return formatMoney(Math.ceil(n / k) * k); };

/** Where the budget forced a compromise, most important first. `start`: the first build that does what the use asks for. */
export function notesFor(b: Build, cat: Catalog, use: UseCase, wishes: Wishes, start: Step | null): string[] {
  const rb = resolve(b, cat), out: string[] = [], res = smoothAt(rb.gpu), want = TARGET[use] ?? 0, gb = rb.ram?.part.specs.capacity_gb ?? 0;
  if (rb.gpu && res && res < want) out.push(`This isn't a ${RESOLUTION[want]} PC yet: its graphics card is smooth at ${RESOLUTION[res]}.`, ...(start ? [`A PC for ${RESOLUTION[want]} starts at about ${about(start.total)} today.`] : []));
  const drive = rb.storage[0]?.specs.capacity_gb;
  if (use !== "office" && gb && gb <= 16) out.push(drive && drive <= 500 && !rb.cooler
    ? `To stay on budget it uses the cooler that comes with the CPU, ${gb} GB of memory and a ${drive} GB drive. All three are easy to upgrade later.`
    : `${gb} GB of memory keeps it on budget. More memory is the first thing to add later.`);
  if (use === "editing" && gb === 32) out.push("For long 4K videos, 64 GB of memory would be better.");
  return out;
}

/** What changes from one build to another, in a few words each: "RTX 5070 instead of Arc B580". */
export function changes(from: Build, to: Build, cat: Catalog): string[] {
  const a = resolve(from, cat), b = resolve(to, cat), out: string[] = [];
  const say = (x: string | undefined, y: string | undefined, what = "") => { if (x && y && x !== y) out.push(`${y}${what} instead of ${x}`); };
  say(a.gpu ? chipName(a.gpu) : undefined, b.gpu ? chipName(b.gpu) : undefined);
  say(a.cpu ? cpuName(a.cpu) : undefined, b.cpu ? cpuName(b.cpu) : undefined);
  const gb = (r: ResolvedBuild) => (r.ram ? `${r.ram.part.specs.capacity_gb} GB` : undefined), ssd = (r: ResolvedBuild) => (r.storage[0] ? size(r.storage[0].specs.capacity_gb) : undefined);
  say(gb(a), gb(b), " of memory");
  say(ssd(a), ssd(b), " of storage");
  return out;
}

/** What the PC does for you, in a few short lines. */
export function gets(b: Build, cat: Catalog, use: UseCase): string[] {
  const rb = resolve(b, cat), res = smoothAt(rb.gpu), out: string[] = [];
  if (games(use) && res) out.push(`New games at ${RESOLUTION[res]}, smooth at high settings`);
  if (use === "streaming" && rb.cpu) out.push(`${rb.cpu.specs.cores} cores for playing and streaming together`);
  if (use === "editing" && rb.cpu) out.push(`${rb.cpu.specs.cores} cores for exports and renders`);
  if (use === "office") out.push("Quick with documents, browsing, calls and video");
  if (!rb.gpu && use !== "office") out.push("Ready for your own graphics card");
  if (rb.ram && rb.storage[0]) out.push(`${rb.ram.part.specs.capacity_gb} GB of memory and ${size(rb.storage[0].specs.capacity_gb)} of storage`);
  else if (rb.ram) out.push(`${rb.ram.part.specs.capacity_gb} GB of memory`);
  if (rb.motherboard) out.push(rb.motherboard.specs.wifi ? "Wi-Fi built in" : "No Wi-Fi: it needs a network cable or an adapter");
  return out;
}

/** What a part you already have must be able to do to go with the rest. Only what the makers' figures say. */
export function ownParts(b: Build, cat: Catalog, wishes: Wishes): { category: Category; why: string }[] {
  const rb = resolve(b, cat), have = wishes.have ?? [], out: { category: Category; why: string }[] = [], len = rb.case?.specs.max_gpu_length_mm;
  if (have.includes("gpu")) out.push({ category: "gpu", why: len && rb.psu ? `It can be up to ${len} mm long and use up to ${OWN_GPU.watts} W.` : len ? `It can be up to ${len} mm long.` : rb.psu ? `It can use up to ${OWN_GPU.watts} W.` : "Pick it in the builder and we check that it fits." });
  if (have.includes("storage")) out.push({ category: "storage", why: rb.motherboard?.specs.sata_ports ? "The board takes M.2 drives, and SATA drives with a cable." : "The board takes M.2 drives." });
  if (have.includes("psu")) {
    const p = estimatePower(rb), w = roundUpTo50(Math.max((p.loadW + (rb.gpu ? 0 : have.includes("gpu") ? OWN_GPU.watts : 0)) * FACTOR_OTHER, p.gpuRecW)), g = rb.gpu?.specs;
    out.push({ category: "psu", why: `It has to give at least ${w} W.${g?.connector_16pin_needed ? " The graphics card needs a 16-pin cable, or the adapter in its box." : g?.pcie_8pin_needed ? ` The graphics card needs ${g.pcie_8pin_needed} PCIe 8-pin plug${g.pcie_8pin_needed === 1 ? "" : "s"}.` : ""}` });
  }
  if (have.includes("case")) {
    const g = rb.gpu?.specs.length_mm, h = rb.cooler?.specs.type === "air" ? rb.cooler.specs.height_mm : null, ff = rb.motherboard?.specs.form_factor;
    out.push({ category: "case", why: `It has to take ${ff === "ATX" || ff === "E-ATX" ? "an" : "a"} ${ff} board${g ? `${h ? "," : " and"} a graphics card of ${g} mm` : ""}${h ? ` and a cooler ${h} mm tall` : ""}.` });
  }
  return out;
}
