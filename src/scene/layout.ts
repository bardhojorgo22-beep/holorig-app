/**
 * Explode layout, ported from the AR Lens' HoloRigLayout.ts: exploded positions (cm, local to the PC root) and stagger
 * windows; where the parts sit when the PC is together comes from plan.ts. Each part leaves along the way it's installed (out of its
 * socket or slot) and then glides to its exploded spot, with an ease-out curve and no overshoot. Pure math.
 * Added for the web: the exploded layout is re-spread for a browser camera (wider, a little lower) instead of the
 * Specs view band.
 */
import type { PartKind } from "./parts";
import type { Vec3 } from "./visualSpec";

// Browser exploded view: case and board recede, parts fan out to both sides with room for labels.
const EXPLODED: Record<PartKind, Vec3> = {
  PCCase: [0, 0, -16],
  CaseSidePanel: [0, 0, -26],
  Motherboard: [1.5, 2.5, -10],
  CPU: [-2, 9.5, 8],
  CPUCooler: [10, 12, 8],
  RAM: [19, 6, 6],
  GPU: [13, -6, 10],
  PSU: [-16, -6, 6],
  Storage: [-15, 5, 7],
};

// Outer parts first (the way you'd take a PC apart), each over ~40 % of the explode time.
const STAGGER: Record<PartKind, [number, number]> = {
  CaseSidePanel: [0, 0.3],
  PCCase: [0.04, 0.5],
  Motherboard: [0.04, 0.5],
  GPU: [0.08, 0.5],
  CPUCooler: [0.18, 0.6],
  RAM: [0.28, 0.7],
  CPU: [0.38, 0.8],
  PSU: [0.46, 0.88],
  Storage: [0.56, 1],
};

/** Install direction (the way a part comes out of its socket / slot / bay) and how far it travels that way first. */
const PULL: Record<PartKind, [Vec3, number]> = {
  CaseSidePanel: [[0, 0, 1], 3],
  PCCase: [[0, 0, -1], 0],
  Motherboard: [[0, 0, 1], 0],
  CPU: [[0, 0, 1], 2.5],
  CPUCooler: [[0, 0, 1], 4],
  RAM: [[0, 0, 1], 3],
  GPU: [[0, 0, 1], 4],
  PSU: [[-1, 0, 0], 4],
  Storage: [[0, 0, 1], 2.5],
};

/** Unit vector a part is installed along (swaps slide in and out this way). */
export function installDir(kind: PartKind): Vec3 {
  return (PULL[kind] ?? [[0, 1, 0], 0])[0];
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : Number.isFinite(v) ? v : 0);
/** Ease-out (cubic): fast start, soft landing, never past the target. */
export const easeOut = (t: number): number => 1 - Math.pow(1 - clamp01(t), 3);

/** Raw 0..1 progress of a part through its stagger window. */
export function staggerProgress(kind: PartKind, amount: number): number {
  const [lo, hi] = STAGGER[kind] ?? [0.15, 1];
  return clamp01((clamp01(amount) - lo) / Math.max(1e-3, hi - lo));
}

/** Eased progress (0 = in its slot, 1 = exploded), monotonic: no overshoot. */
export function staggerT(kind: PartKind, amount: number): number {
  return easeOut(staggerProgress(kind, amount));
}

/** `seat`: where the part sits in the case (plan.ts); `spread`: shift of its exploded spot (several drives). */
export function partLocalAt(kind: PartKind, amount: number, seat: Vec3, spread: Vec3 = [0, 0, 0]): Vec3 {
  const e = EXPLODED[kind].map((v, i) => v + spread[i]);
  const p = staggerProgress(kind, amount);
  // two overlapping moves: out along the install direction first, then over to the exploded spot
  const [dir, dist] = PULL[kind] ?? [[0, 0, 1], 0];
  const out = easeOut(p / 0.45) * dist;
  const glide = easeOut((p - 0.2) / 0.8);
  // the pull-out is folded back in as the glide finishes, so the part ends exactly on its exploded spot
  const k = out * (1 - glide);
  return [0, 1, 2].map((i) => seat[i] + (e[i] - seat[i]) * glide + dir[i] * k) as Vec3;
}
