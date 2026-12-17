/**
 * Maps a resolved build to how each 3D part should look: size (cm in the half-scale desk model) and
 * options. Pure (no three.js objects), so it is unit-tested. One model per category stands in for
 * every product; these numbers make the swap visibly track the real part.
 */
import type { ResolvedBuild } from "../logic/catalog";
import type { PartKind, VisualOpts } from "./parts";
import type { RadPosition } from "../logic/types";

export type Vec3 = [number, number, number];

export interface PartLook {
  size: Vec3;
  opts: VisualOpts;
  /** Stable key: the part is only rebuilt (and pops) when this changes. */
  key: string;
}

export type CaseClass = "Full" | "ATX" | "mATX" | "ITX";
export type BoardClass = "ATX" | "mATX" | "ITX";

/** Case size classes: full tower, ATX mid tower, mATX, ITX (Lens case = 20 x 20 x 9.5). */
export const CASE_SIZE: Record<CaseClass, Vec3> = {
  Full: [22, 23.5, 10.5],
  ATX: [20, 20, 9.5],
  mATX: [18.5, 17.5, 9.2],
  ITX: [16, 14.5, 8.8],
};
export const BOARD_SIZE: Record<BoardClass, Vec3> = {
  ATX: [11, 13.5, 0.5],
  mATX: [11, 11.2, 0.5],
  ITX: [8.5, 8.5, 0.5],
};

/** GPU length (mm) -> visual length (cm): ~0.042 cm per mm, clamped to the model's sane range. */
export function gpuVisualLength(lengthMm: number | null | undefined): number {
  const mm = lengthMm ?? 290; // typical card when the exact length isn't on file
  return Math.round(Math.min(15.5, Math.max(8, mm * 0.042)) * 100) / 100;
}

/** Air cooler height (mm) -> visual height (cm). Under 80 mm counts as low profile. */
export function coolerVisualHeight(heightMm: number | null | undefined): number {
  const mm = heightMm ?? 155;
  return Math.round(Math.min(6.6, Math.max(1.5, mm * 0.039)) * 100) / 100;
}

export function ramSticks(rb: ResolvedBuild): number {
  if (!rb.ram) return 2;
  return Math.max(1, Math.min(4, rb.ram.part.specs.sticks * rb.ram.qty));
}

export function caseFanCount(rb: ResolvedBuild): { count: number; rgb: boolean } {
  if (!rb.fan) return { count: 4, rgb: false }; // most cases ship with a few plain fans
  const n = rb.fan.part.specs.pack_count * rb.fan.qty;
  return { count: Math.max(1, Math.min(6, n)), rgb: rb.fan.part.specs.rgb === true };
}

export function caseClass(rb: ResolvedBuild): CaseClass {
  const s = rb.case?.specs;
  if (!s) return "ATX";
  switch (s.type) {
    case "Full Tower": return "Full";
    case "Mid Tower": return "ATX";
    case "Micro-ATX": return "mATX";
    case "Mini-ITX":
    case "SFF": return "ITX";
  }
  return "ATX";
}

/** Board size class (E-ATX boards draw as ATX). */
export function boardClass(rb: ResolvedBuild): BoardClass {
  const f = rb.motherboard?.specs.form_factor ?? "ATX";
  return f === "Mini-ITX" ? "ITX" : f === "Micro-ATX" ? "mATX" : "ATX";
}

/** `radiatorMount`: where the compatibility engine placed the AIO radiator (top / front / side…). */
export function computeLooks(rb: ResolvedBuild, radiatorMount: RadPosition | null = null): Record<PartKind, PartLook> {
  const cc = caseClass(rb);
  const bc = boardClass(rb);
  const gs = rb.gpu?.specs;
  const gl = gpuVisualLength(gs?.length_mm);
  // Thickness from the slot count (2-slot ≈ 40 mm, 3.5-slot ≈ 70 mm), height from the card's width off the slot.
  const slots = gs?.slot_thickness ?? 2.5;
  const gpuThick = Math.round(Math.min(3.6, Math.max(1.4, slots * 0.78)) * 100) / 100;
  const gpuHeight = Math.round(Math.min(6.4, Math.max(4.2, (rb.gpu?.dimensions.width_mm ?? 125) * 0.042)) * 100) / 100;
  const gpuFans = Math.max(1, Math.min(3, gs?.fan_count ?? (gl < 10 ? 2 : 3)));
  const rs = rb.ram?.part.specs;
  // RAM height off the board (34 mm plain, ~46 mm RGB) -> the stick's depth in the model (z, 1.4 cm at 34 mm)
  const ramD = Math.round(Math.min(2.2, Math.max(1.2, (rs?.height_mm ?? 34) * 0.042)) * 100) / 100;
  const ramRgb = rs?.rgb === true;
  const fans = caseFanCount(rb);
  const sticks = ramSticks(rb);
  const cs = rb.cooler?.specs;
  const air = !cs || cs.type === "air";
  const h = coolerVisualHeight(cs?.height_mm);
  const lowProfile = air && (cs?.low_profile === true || (cs?.height_mm ?? 155) < 80);
  const radSize = cs?.radiator_mm ?? 240;
  const radFans = cs?.type === "aio" ? Math.max(1, Math.round(radSize / (radSize % 140 === 0 ? 140 : 120))) : 0;
  const radMount = cs?.type === "aio" ? radiatorMount ?? "top" : null;
  const drives: ("m2" | "2.5")[] = rb.storage.length ? rb.storage.map((s) => (s.specs.form_factor.startsWith("M.2") ? "m2" : "2.5")) : ["m2"];
  const psuSfx = rb.psu?.specs.form_factor === "SFX" || rb.psu?.specs.form_factor === "SFX-L";
  const coolerRgb = cs?.rgb === true;
  return {
    PCCase: { size: CASE_SIZE[cc], opts: { fanCount: fans.count, fanRgb: fans.rgb }, key: `${cc}|${fans.count}|${fans.rgb}` },
    CaseSidePanel: { size: [CASE_SIZE[cc][0] - 0.5, CASE_SIZE[cc][1] - 0.5, 0.3], opts: {}, key: cc },
    Motherboard: { size: BOARD_SIZE[bc], opts: {}, key: bc },
    CPU: { size: [1.8, 1.8, 0.3], opts: {}, key: "cpu" },
    CPUCooler: air
      ? {
          size: lowProfile ? [4.6, h, 4.0] : [h * (5 / 6), h, h * (3.5 / 6)],
          opts: { cooler: { type: "air", lowProfile, radiatorFans: 0, rgb: coolerRgb } },
          key: `air|${h}|${lowProfile}|${coolerRgb}`,
        }
      : { size: [5, 6, 3.5], opts: { cooler: { type: "aio", lowProfile: false, radiatorFans: radFans, rgb: coolerRgb, mount: radMount ?? "top" } }, key: `aio|${radFans}|${coolerRgb}|${radMount}` },
    RAM: { size: [1, 6, ramD], opts: { sticks, rgb: ramRgb }, key: `ram|${sticks}|${ramD}|${ramRgb}` },
    GPU: { size: [gl, gpuHeight, gpuThick], opts: { gpuFans }, key: `gpu|${gl}|${gpuHeight}|${gpuThick}|${gpuFans}` },
    PSU: { size: psuSfx ? [5.2, 3.2, 5.0] : [6.6, 3.8, 6.2], opts: {}, key: psuSfx ? "sfx" : "atx" },
    Storage: { size: [4.4, 3, 0.4], opts: { drives }, key: drives.join(",") },
  };
}
