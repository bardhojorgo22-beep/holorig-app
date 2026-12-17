/**
 * Power estimate. Deliberately simple and conservative, so a beginner can follow it:
 *   estimated draw = CPU power + GPU board power + 100 W for everything else (board, RAM, drives, fans)
 *   recommended PSU = draw x 1.35 (35 % headroom), rounded up to the next 50 W,
 *                     and never below the GPU maker's or card maker's minimum system power.
 */
import type { ResolvedBuild } from "./catalog";

export const SYSTEM_OVERHEAD_W = 100;
export const HEADROOM = 1.35;
/** Below draw x this, the PSU is too weak to run the build at all. */
export const HARD_MIN_FACTOR = 1.1;

export interface PowerEstimate {
  cpuW: number;
  gpuW: number;
  otherW: number;
  drawW: number;
  /** Recommended PSU size (W). */
  recommendedW: number;
  /** The GPU's minimum system PSU (max of the chip maker's and the card maker's figure), or 0. */
  gpuMinW: number;
  gpuMinSource: string | null;
}

export function gpuMinimum(b: ResolvedBuild): { w: number; source: string | null } {
  const g = b.gpu?.specs;
  if (!g) return { w: 0, source: null };
  const chip = g.psu_min_w ?? 0;
  const board = g.board_psu_w ?? 0;
  if (board > chip) return { w: board, source: "the card maker" };
  if (chip > 0) return { w: chip, source: g.psu_min_vendor ?? "the GPU maker" };
  return { w: 0, source: null };
}

export function estimatePower(b: ResolvedBuild): PowerEstimate {
  const cpuW = b.cpu?.specs.tdp_w ?? 0;
  const gpuW = b.gpu?.specs.board_power_w ?? 0;
  const otherW = b.cpu || b.gpu || b.motherboard ? SYSTEM_OVERHEAD_W : 0;
  const drawW = cpuW + gpuW + otherW;
  const min = gpuMinimum(b);
  const headroom = drawW > 0 ? Math.ceil((drawW * HEADROOM) / 50) * 50 : 0;
  return { cpuW, gpuW, otherW, drawW, recommendedW: Math.max(headroom, min.w), gpuMinW: min.w, gpuMinSource: min.source };
}
