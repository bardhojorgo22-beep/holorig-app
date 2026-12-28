/**
 * Where drives sit and how an M.2 stick goes in. Pure math (cm in the half-scale model), so it can be tested without a GPU.
 *
 * M.2 sticks lie flat on the motherboard, plugged into a slot, and move and scale with the board. 2.5" and 3.5" drives lie
 * in the bay on top of the power supply cover, whatever the board.
 */
import type { Vec3 } from "./visualSpec";

/** An M.2 2280 stick (80 x 22 mm) at the board's scale. */
export const M2_SIZE = { length: 3.6, width: 1, thick: 0.07 };
/** The board the slots below were measured on (the ATX model). Smaller boards squeeze the same model. */
export const M2_BOARD: Vec3 = [11, 13.5, 0.5];
/**
 * The plugged-in end of each stick, from the board's centre; the stick runs left from there. The first is the connector the
 * board model has between the CPU and the top graphics card slot. The others are clear of the long slots, further down.
 */
export const M2_SLOTS: Vec3[] = [
  [1.38, -0.62, -0.06],
  [4.7, -5, 0.3],
  [1.1, -2.8, 0.12],
  [1.05, -5, 0.3],
];

export const BAY_DRIVE: Vec3 = [3.5, 0.35, 5];
const BAY_STEP = 0.45;

/** Centre of the board model plus a slot on it, for a board of this size at this place in the case. */
export function m2Seat(slot: number, board: Vec3, boardSize: Vec3): { pos: Vec3; scale: [number, number] } {
  const s = M2_SLOTS[Math.min(slot, M2_SLOTS.length - 1)];
  const sx = boardSize[0] / M2_BOARD[0], sy = boardSize[1] / M2_BOARD[1];
  return { pos: [board[0] + s[0] * sx, board[1] + s[1] * sy, board[2] + s[2]], scale: [sx, sy] };
}

/** Top of the power supply cover (parts.ts builds it at this height). */
export const shroudTop = (caseH: number): number => -caseH / 2 + 4.7 * (caseH / 20);

/** Underside centre of the nth drive in the bay. */
export function baySeat(n: number, caseSize: Vec3): Vec3 {
  return [3.95 * (caseSize[0] / 20), shroudTop(caseSize[1]) + 0.01 + n * BAY_STEP, 0];
}

/** How far the free end is held off the board while the stick slides in (radians, about 29 degrees). */
export const M2_TILT = 0.5;
const GAP = 1.6, FAR: Vec3 = [-2, 1.5, 17];
const smooth = (t: number): number => { const x = t < 0 ? 0 : t > 1 ? 1 : t; return x * x * (3 - 2 * x); };

/** An M.2 stick at progress `u`: carried in, slid into the connector at an angle, then pressed flat. */
export function m2Route(u: number): { offset: Vec3; tilt: number } {
  const line: Vec3 = [-GAP * Math.cos(M2_TILT), 0, GAP * Math.sin(M2_TILT)];
  const come = smooth(u / 0.45), push = smooth((u - 0.5) / 0.27), press = smooth((u - 0.8) / 0.2);
  return {
    offset: [0, 1, 2].map((i) => (FAR[i] + (line[i] - FAR[i]) * come) * (1 - push)) as Vec3,
    tilt: M2_TILT * (1 - press),
  };
}
