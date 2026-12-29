/**
 * Maps a resolved build to how each 3D part should look: its size (cm in the model, see plan.ts for the scale) and
 * options. Pure (no three.js objects), so it is unit-tested. One model per category stands in for
 * every product; these numbers make the swap visibly track the real part.
 */
import type { ResolvedBuild } from "../logic/catalog";
import type { PartKind, VisualOpts } from "./parts";
import { airCooler, boardClass, gpuFanCount, psuSize, ramDepth, type Plan } from "./plan";

export type Vec3 = [number, number, number];

export interface PartLook {
  size: Vec3;
  opts: VisualOpts;
  /** Stable key: the part is only rebuilt (and pops) when this changes. */
  key: string;
}

export function ramSticks(rb: ResolvedBuild): number {
  if (!rb.ram) return 2;
  return Math.max(1, Math.min(4, rb.ram.part.specs.sticks * rb.ram.qty));
}

/** `plan`: where everything goes for this build (plan.ts). */
export function computeLooks(rb: ResolvedBuild, plan: Plan): Record<PartKind, PartLook> {
  const rs = rb.ram?.part.specs, ramD = ramDepth(rb), ramRgb = rs?.rgb === true, sticks = ramSticks(rb);
  const gpuFans = gpuFanCount(rb);
  const drives: ("m2" | "2.5")[] = rb.storage.length ? rb.storage.map((s) => (s.specs.form_factor.startsWith("M.2") ? "m2" : "2.5")) : ["m2"];
  const rgb = rb.cooler?.specs.rgb === true, bc = boardClass(rb), at = plan.seat.CPUCooler;
  const air = airCooler(rb), rad = plan.radiator && { ...plan.radiator, hoses: Math.round((plan.radiator.hoses - at[1]) * 100) / 100, centre: plan.radiator.centre.map((x, i) => Math.round((x - at[i]) * 100) / 100) as Vec3 };
  const of = (size: Vec3, opts: VisualOpts, ...key: unknown[]): PartLook => ({ size, opts, key: JSON.stringify([size, ...key]) });
  return {
    PCCase: of(plan.box, { fans: plan.fans }, plan.fans),
    CaseSidePanel: of([plan.box[0] - 0.5, plan.box[1] - 0.5, 0.3], {}),
    Motherboard: of(plan.board, {}, bc),
    CPU: of([1.8, 1.8, 0.3], {}),
    CPUCooler: rad ? of([2.5, 2.5, 1.9], { cooler: { radiator: rad, rgb } }, rad, rgb) : of(air.size, { cooler: { air, rgb } }, air, rgb),
    RAM: of([1, 6, ramD], { sticks, rgb: ramRgb }, sticks, ramRgb),
    GPU: of(plan.gpu, { gpuFans }, gpuFans),
    PSU: of(psuSize(rb), {}),
    Storage: of([4.4, 3, 0.4], { drives }, drives),
  };
}
