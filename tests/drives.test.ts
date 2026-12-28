import { describe, expect, it } from "vitest";
import { BAY_DRIVE, M2_SIZE, M2_SLOTS, M2_TILT, baySeat, m2Route, m2Seat, shroudTop } from "../src/scene/drives";
import { assembledLocal, boardOffset } from "../src/scene/layout";
import { BUILD_ORDER } from "../src/scene/install";
import { BOARD_SIZE, CASE_SIZE, type BoardClass, type CaseClass, type Vec3 } from "../src/scene/visualSpec";

const boardAt = (cc: CaseClass, bc: BoardClass): Vec3 => {
  const c = CASE_SIZE[cc], a = assembledLocal("Motherboard", [c[0] / 20, c[1] / 20, c[2] / 9.5]), o = boardOffset(bc, c[1], BOARD_SIZE[bc][1]);
  return [a[0] + o[0], a[1] + o[1], a[2]];
};
const FITS: [CaseClass, BoardClass][] = [["Full", "ATX"], ["ATX", "ATX"], ["ATX", "mATX"], ["ATX", "ITX"], ["mATX", "mATX"], ["mATX", "ITX"], ["ITX", "ITX"]];

describe("M.2 drives sit on the motherboard", () => {
  it.each(FITS)("%s case, %s board: every slot is on the board, flat against it, and above the power supply cover", (cc, bc) => {
    const b = boardAt(cc, bc), size = BOARD_SIZE[bc];
    for (let i = 0; i < M2_SLOTS.length; i++) {
      const { pos, scale } = m2Seat(i, b, size);
      const left = pos[0] - M2_SIZE.length * scale[0], half = (M2_SIZE.width / 2) * scale[1];
      expect(left).toBeGreaterThan(b[0] - size[0] / 2);
      expect(pos[0]).toBeLessThan(b[0] + size[0] / 2);
      expect(pos[1] + half).toBeLessThan(b[1] + size[1] / 2);
      expect(pos[1] - half).toBeGreaterThan(b[1] - size[1] / 2);
      expect(pos[1] - half).toBeGreaterThan(shroudTop(CASE_SIZE[cc][1]));
      expect(Math.abs(pos[2] - b[2])).toBeLessThan(0.5);
    }
  });
  it.each(FITS)("%s case, %s board: the first slot is between the CPU and the top graphics card slot", (cc, bc) => {
    const b = boardAt(cc, bc), k = BOARD_SIZE[bc][1] / 13.5, y = m2Seat(0, b, BOARD_SIZE[bc]).pos[1];
    // on the ATX board model the socket's lower edge is 1.1 cm above the centre, the top long slot starts 1.15 cm below it
    expect(y + (M2_SIZE.width / 2) * k).toBeLessThan(b[1] + 1.1 * k);
    expect(y - (M2_SIZE.width / 2) * k).toBeGreaterThan(b[1] - 1.15 * k);
  });
  it("no two sticks overlap", () => {
    const r = M2_SLOTS.map(([x, y]) => [x - M2_SIZE.length, x, y - M2_SIZE.width / 2, y + M2_SIZE.width / 2]);
    for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) expect(r[i][0] < r[j][1] && r[j][0] < r[i][1] && r[i][2] < r[j][3] && r[j][2] < r[i][3], `${i} and ${j}`).toBe(false);
  });
});

describe("2.5\" drives stay in the bay", () => {
  it.each(Object.keys(CASE_SIZE) as CaseClass[])("%s case: on the cover, inside the case, stacked without touching", (cc) => {
    const c = CASE_SIZE[cc];
    for (let n = 0; n < 4; n++) {
      const [x, y, z] = baySeat(n, c);
      expect(y - shroudTop(c[1])).toBeCloseTo(0.01 + n * 0.45, 6);
      expect(x + BAY_DRIVE[0] / 2).toBeLessThan(c[0] / 2 - 1);
      expect(Math.abs(z) + BAY_DRIVE[2] / 2).toBeLessThan(c[2] / 2 - 1);
    }
  });
});

describe("how an M.2 stick goes in", () => {
  it("comes from outside, slides into the connector at an angle, and only then lies flat", () => {
    expect(Math.hypot(...m2Route(0).offset)).toBeGreaterThan(15);
    const sliding = m2Route(0.62);
    expect(sliding.tilt).toBe(M2_TILT);
    expect(sliding.offset[0]).toBeLessThan(-0.1); // still to the left of the connector
    expect(sliding.offset[1]).toBeCloseTo(0, 6);
    expect(sliding.offset[2] / -sliding.offset[0]).toBeCloseTo(Math.tan(M2_TILT), 6); // along its own length
    const pushed = m2Route(0.79);
    expect(Math.hypot(...pushed.offset)).toBeCloseTo(0, 6);
    expect(pushed.tilt).toBeCloseTo(M2_TILT, 6);
    expect(m2Route(1).tilt).toBe(0);
    let last = Infinity;
    for (let u = 0; u <= 1.0001; u += 0.01) { const d = Math.hypot(...m2Route(u).offset); expect(d).toBeLessThanOrEqual(last + 1e-6); last = d; }
  });
  it("goes in after the board and before the cooler", () => {
    const at = (k: (typeof BUILD_ORDER)[number]) => BUILD_ORDER.indexOf(k);
    expect(at("Motherboard")).toBeLessThan(at("Storage"));
    expect(at("Storage")).toBeLessThan(at("CPUCooler"));
  });
});
