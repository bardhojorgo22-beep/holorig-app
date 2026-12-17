/**
 * Maps a resolved build to how each 3D part should look: size (cm in the half-scale desk model) and
 * options. Pure (no three.js objects), so it is unit-tested. One model per category stands in for
 * every product; these numbers make the swap visibly track the real part.
 */
import type { ResolvedBuild } from "../logic/catalog";
import type { PartKind, VisualOpts } from "./parts";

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
  return Math.max(1, Math.min(4, rb.ram.part.specs.modules * rb.ram.qty));
}

export function caseFanCount(rb: ResolvedBuild): { count: number; rgb: boolean } {
  if (!rb.fans) return { count: 4, rgb: false }; // most cases ship with a few plain fans
  const n = rb.fans.part.specs.pack_count * rb.fans.qty;
  return { count: Math.max(1, Math.min(6, n)), rgb: rb.fans.part.specs.rgb === true };
}

export function caseClass(rb: ResolvedBuild): CaseClass {
  const s = rb.case?.specs;
  if (!s) return "ATX";
  switch (s.size_class) {
    case "Full tower": return "Full";
    case "Mid tower": return "ATX";
    case "mATX": return "mATX";
    case "ITX": return "ITX";
  }
  return s.form_factor === "E-ATX" ? "Full" : s.form_factor;
}

/** Board size class (E-ATX boards draw as ATX). */
export function boardClass(rb: ResolvedBuild): BoardClass {
  const f = rb.motherboard?.specs.form_factor ?? "ATX";
  return f === "E-ATX" ? "ATX" : f;
}

export function computeLooks(rb: ResolvedBuild): Record<PartKind, PartLook> {
  const cc = caseClass(rb);
  const bc = boardClass(rb);
  const gl = gpuVisualLength(rb.gpu?.dimensions.length_mm);
  const fans = caseFanCount(rb);
  const sticks = ramSticks(rb);
  const cs = rb.cooler?.specs;
  const air = !cs || cs.type === "air";
  const h = coolerVisualHeight(rb.cooler?.dimensions.height_mm);
  const lowProfile = air && (rb.cooler?.dimensions.height_mm ?? 155) < 80;
  const radFans = cs?.type === "aio" ? Math.max(1, Math.round((rb.cooler?.dimensions.radiator_mm ?? 240) / 120)) : 0;
  const drives = rb.storage.length ? rb.storage.map((s) => s.specs.form_factor) : (["m2"] as ("m2" | "2.5")[]);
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
      : { size: [5, 6, 3.5], opts: { cooler: { type: "aio", lowProfile: false, radiatorFans: radFans, rgb: coolerRgb } }, key: `aio|${radFans}|${coolerRgb}` },
    RAM: { size: [1, 6, 1.4], opts: { sticks }, key: `ram|${sticks}` },
    GPU: { size: [gl, 5 * (gl / 11), 2 * (gl / 11)], opts: {}, key: `gpu|${gl}` },
    PSU: { size: psuSfx ? [5.2, 3.2, 5.0] : [6.6, 3.8, 6.2], opts: {}, key: psuSfx ? "sfx" : "atx" },
    Storage: { size: [4.4, 3, 0.4], opts: { drives }, key: drives.join(",") },
  };
}
