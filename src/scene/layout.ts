/**
 * Explode layout, ported from the AR Lens' HoloRigLayout.ts: the same assembled / exploded positions
 * (cm, local to the PC root), stagger windows and ease-out-back overshoot. Pure math, no three.js.
 * Added for the web: positions inside the case scale with the case size class, and the exploded
 * layout is re-spread for a browser camera (wider, a little lower) instead of the Specs view band.
 */
import type { PartKind } from "./parts";
import type { Vec3 } from "./visualSpec";

const ASSEMBLED: Record<PartKind, Vec3> = {
  PCCase: [0, 0, 0],
  CaseSidePanel: [0, 0, 4.9],
  Motherboard: [1.5, 2.5, -4],
  CPU: [2, 5.5, -3.6],
  CPUCooler: [2, 5.5, -1.7],
  RAM: [6, 5.5, -3],
  GPU: [1.5, -1, -1.75],
  PSU: [-5.5, -7.6, -0.5],
  Storage: [5.5, -7.5, 0.5],
};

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

const STAGGER: Record<PartKind, [number, number]> = {
  CaseSidePanel: [0, 0.32],
  PCCase: [0.06, 0.5],
  Motherboard: [0.06, 0.5],
  GPU: [0.14, 0.52],
  CPUCooler: [0.2, 0.58],
  RAM: [0.26, 0.64],
  CPU: [0.32, 0.7],
  PSU: [0.46, 0.86],
  Storage: [0.6, 1],
};

const BACK_S = 1.1;
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : Number.isFinite(v) ? v : 0);

function easeOutBack(t: number): number {
  const c3 = BACK_S + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + BACK_S * Math.pow(t - 1, 2);
}

/** Raw 0..1 progress of a part through its stagger window. */
export function staggerProgress(kind: PartKind, amount: number): number {
  const [lo, hi] = STAGGER[kind] ?? [0.15, 1];
  return clamp01((clamp01(amount) - lo) / Math.max(1e-3, hi - lo));
}

/** Eased progress (0 = in its slot, 1 = exploded): soft start, small overshoot, settle. */
export function staggerT(kind: PartKind, amount: number): number {
  const p = staggerProgress(kind, amount);
  if (p <= 0) return 0;
  if (p >= 1) return 1;
  return easeOutBack(p * p);
}

/** Case size relative to the Lens' 20 x 20 x 9.5 case. */
export type CaseScale = Vec3;

export function assembledLocal(kind: PartKind, cs: CaseScale = [1, 1, 1]): Vec3 {
  const a = ASSEMBLED[kind];
  // parts on the board keep their place relative to the board's top-rear corner; the PSU and drives
  // follow the case floor; everything scales with the case so small cases stay closed
  return [a[0] * cs[0], a[1] * cs[1], a[2] * cs[2]];
}

export function partLocalAt(kind: PartKind, amount: number, cs: CaseScale = [1, 1, 1]): Vec3 {
  const a = assembledLocal(kind, cs);
  const e = EXPLODED[kind];
  const t = staggerT(kind, amount);
  return [a[0] + (e[0] - a[0]) * t, a[1] + (e[1] - a[1]) * t, a[2] + (e[2] - a[2]) * t];
}

/**
 * Board offset from its default spot so its top edge sits 0.75 cm under the case lid, in any case size
 * (smaller boards sit higher, so the CPU socket stays near the top like in a real case). Reproduces the
 * old fixed offsets in an ATX case: ATX 0, mATX 1.15, ITX ~2.4.
 */
export function boardOffset(form: "ATX" | "mATX" | "ITX", caseH = 20, boardH = form === "ATX" ? 13.5 : form === "mATX" ? 11.2 : 8.5): Vec3 {
  const csy = caseH / 20;
  const y = caseH / 2 - 0.75 - boardH / 2 - ASSEMBLED.Motherboard[1] * csy;
  return [form === "ITX" ? 1.0 : 0, Math.max(0, y), 0];
}

/** Height (cm) from the cooler's slot to just under the case lid: where a top radiator can go. */
export function coolerHeadroom(caseH: number, board: Vec3): number {
  const csy = caseH / 20;
  return caseH / 2 - 0.45 - (ASSEMBLED.CPUCooler[1] * csy + board[1]);
}
