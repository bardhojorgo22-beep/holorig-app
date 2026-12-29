/** Where the parts go in the 3D view: true to the makers' measurements, nothing through anything else, in every case in the catalog. */
import { describe, expect, it } from "vitest";
import { evaluate } from "../src/logic/compat";
import { resolve, type ResolvedBuild } from "../src/logic/catalog";
import { PRESETS } from "../src/logic/presets";
import type { Build, RadPosition } from "../src/logic/types";
import { BACK_WALL, CM, FRONT_WALL, SLOT_WALL, airCooler, boardClass, boxCooler, caseClass, gpuFanCount, includedFans, makePlan, shroudTop, type CaseFan, type Plan } from "../src/scene/plan";
import { RULES_BASE, base, cat, mk } from "./helpers";

type Box = [number, number][];
const around = (c: number[], s: number[]): Box => c.map((x, i) => [x - s[i] / 2, x + s[i] / 2]);
/** How deep two boxes are in each other (smallest of the three directions); 0 or less = apart. */
const inside = (a: Box, b: Box) => Math.min(...a.map(([lo, hi], i) => Math.min(hi, b[i][1]) - Math.max(lo, b[i][0])));
const fanBox = (f: CaseFan): Box => around(f.pos, f.at === "floor" ? [f.size, 0.5, f.size] : f.axis === "x" ? [1.1, f.size, f.size] : f.axis === "y" ? [f.size, 1.1, f.size] : [f.size, f.size, 1.1]);
const radBox = (r: NonNullable<Plan["radiator"]>): Box => around(r.centre, r.axis === "x" ? [r.thick, r.length, r.width] : r.axis === "y" ? [r.length, r.thick, r.width] : [r.width, r.length, r.thick]);
const gpuBox = (p: Plan): Box => around(p.seat.GPU, p.gpu);
const ramBox = (p: Plan, sticks = 2): Box => around(p.seat.RAM, [sticks * 0.42, 6, 1.4]);
function coolerBox(rb: ResolvedBuild, p: Plan): Box {
  const a = airCooler(rb).size, [x, y, z] = p.seat.CPUCooler;
  return [[x - a[0] / 2, x + a[0] / 2], [y - a[1] / 2, y + a[1] / 2], [z - 1.76, z - 1.76 + a[2]]];
}
const fill = (b: Partial<Build>): { rb: ResolvedBuild; plan: Plan; mount: RadPosition | null; fits: boolean } => {
  const build = { ...RULES_BASE, ...b }, ev = evaluate(build, cat), rb = resolve(build, cat), mount = ev.radiator?.mount ?? null;
  return { rb, mount, plan: makePlan(rb, mount), fits: !ev.issues.some((i) => i.severity === "error" && i.parts.includes("case")) };
};
const CASES = cat.list("case").map((c) => c.id);

describe("sizes are the real ones", () => {
  it("a mid tower is as long, high and wide as its maker says, at one scale", () => {
    const { plan, rb } = fill({ case: "lian-li-lancool-207" }), d = rb.case!.dimensions;
    expect(plan.box[0]).toBeCloseTo(d.length_mm! * CM, 1);
    expect(plan.box[1]).toBeCloseTo(d.height_mm! * CM, 1);
    expect(plan.box[2]).toBeCloseTo(d.width_mm! * CM, 1);
  });
  it.each(cat.list("gpu").map((g) => g.id))("%s: right length, and the gap to the case's limit is the one the check reports", (id) => {
    const { rb, plan } = fill({ gpu: id });
    const len = rb.gpu!.specs.length_mm;
    if (len == null) return;
    expect(plan.gpu[0]).toBeCloseTo(len * CM, 1);
    const end = plan.seat.GPU[0] + plan.gpu[0] / 2;
    expect((plan.gpuLimit! - end) / CM).toBeCloseTo(rb.case!.specs.max_gpu_length_mm! - len, 0);
  });
  it("fans per card: the maker's number, else the name, else the length", () => {
    for (const g of cat.list("gpu")) if (g.specs.fan_count) expect(gpuFanCount(resolve({ ...RULES_BASE, gpu: g.id }, cat)), g.id).toBe(Math.min(3, g.specs.fan_count));
    const card = (model: string, length_mm: number | null) => { const rb = base(); rb.gpu = mk("asus-prime-geforce-rtx-5070-12gb-oc", { model, specs: { fan_count: null, length_mm } }); return gpuFanCount(rb); };
    expect(card("GeForce RTX 5070 Founders Edition", 242)).toBe(2);
    expect(card("GeForce RTX 5080 Founders Edition", 304)).toBe(2);
    expect(card("GeForce RTX 5060 Ventus 2X", 304)).toBe(2);
    expect(card("GeForce RTX 5080 Gaming Trio", 260)).toBe(3);
    // only the length to go by
    expect(card("Some card", 200)).toBe(2);
    expect(card("Some card", 242)).toBe(2);
    expect(card("Some card", 320)).toBe(3);
    expect(card("Some card", null)).toBe(3);
  });
  it("the length alone gets every card right whose maker states two or three fans", () => {
    // Founders Edition cards are long with two fans: the name says so, not the length (tested above)
    for (const g of cat.list("gpu")) if (g.specs.fan_count && g.specs.length_mm && !/founders/i.test(g.model)) {
      const rb = base();
      rb.gpu = mk(g.id, { model: "x", specs: { fan_count: null } });
      expect(gpuFanCount(rb), g.id).toBe(Math.min(3, g.specs.fan_count));
    }
  });
  it("a CPU that comes with a cooler shows it, until you pick another one", () => {
    const boxed = cat.list("cpu").find((c) => c.specs.cooler_included === true)!, bare = cat.list("cpu").find((c) => c.specs.cooler_included === false)!;
    const of = (cpu: string, cooler: string | null) => resolve({ ...RULES_BASE, cpu, cooler }, cat);
    expect(boxCooler(of(boxed.id, null))).toBe(true);
    expect(boxCooler(of(boxed.id, RULES_BASE.cooler))).toBe(false);
    expect(boxCooler(of(bare.id, null))).toBe(false);
    const { size, low } = airCooler(of(boxed.id, null));
    expect(low).toBe(true);
    expect(size[2]).toBeLessThan(3); // small
  });
});

describe.each(CASES)("%s", (id) => {
  it.each(PRESETS.map((p) => p.id))("with the parts of the %s starter build, nothing sticks out or goes through anything", (preset) => {
    const { rb, plan, fits } = fill({ ...PRESETS.find((p) => p.id === preset)!.build, case: id });
    if (!fits) return;
    const [w, h, d] = plan.box.map((x) => x / 2), g = gpuBox(plan);
    expect(g[0][0]).toBeCloseTo(-w + SLOT_WALL, 6); // screwed to the slots in the back
    expect(g[0][1]).toBeLessThan(w - 0.4);
    expect(g[1][0]).toBeGreaterThan(shroudTop(plan.box[1]));
    expect(g[2][1]).toBeLessThan(d);
    expect(inside(g, ramBox(plan)), "card and memory").toBeLessThan(0.05);
    if (rb.cooler?.specs.type === "air" || boxCooler(rb)) {
      const c = coolerBox(rb, plan);
      expect(c[1][1]).toBeLessThan(h);
      expect(c[2][1]).toBeLessThan(d);
      expect(inside(g, c), "card and cooler").toBeLessThan(0.45);
    }
    for (const f of plan.fans) {
      const b = fanBox(f);
      [w, h, d].forEach((m, i) => { expect(b[i][0], `${f.at} fan`).toBeGreaterThan(-m - 1e-6); expect(b[i][1], `${f.at} fan`).toBeLessThan(m + 1e-6); });
      expect(b[0][0], `${f.at} fan in the back wall`).toBeGreaterThan(-BACK_WALL * w - 0.02);
      expect(b[0][1], `${f.at} fan in the front wall`).toBeLessThan(FRONT_WALL * w + 0.02);
      expect(inside(b, g), `${f.at} fan and card`).toBeLessThan(0.15); // a millimetre in the drawing can't be seen
      if (plan.radiator) expect(inside(b, radBox(plan.radiator)), `${f.at} fan and radiator`).toBeLessThan(0.05);
      if (rb.cooler?.specs.type === "air") expect(inside(b, coolerBox(rb, plan)), `${f.at} fan and cooler`).toBeLessThan(0.4);
      for (const o of plan.fans) if (o !== f) expect(inside(b, fanBox(o)), `${f.at} and ${o.at} fan`).toBeLessThan(0.05);
    }
    if (plan.radiator) {
      const r = radBox(plan.radiator);
      [w, h, d].forEach((m, i) => { expect(r[i][0]).toBeGreaterThan(-m); expect(r[i][1]).toBeLessThan(m); });
      expect(inside(r, g), "radiator and card").toBeLessThan(0.05);
    }
  });
});

describe("case fans", () => {
  it("reads the makers' wording", () => {
    expect(includedFans("2x 140mm ARGB front, 2x 120mm PWM above PSU shroud")).toEqual([{ n: 2, mm: 140, rgb: true, at: "front" }, { n: 2, mm: 120, rgb: false, at: "floor" }]);
    expect(includedFans("3x 120mm Aspect 12 (2 front, 1 rear)")).toEqual([{ n: 2, mm: 120, rgb: false, at: "front" }, { n: 1, mm: 120, rgb: false, at: "rear" }]);
    expect(includedFans("3x 120mm ARGB front, 1x 120mm ARGB rear (3-pin DC)").map((f) => [f.n, f.at, f.rgb])).toEqual([[3, "front", true], [1, "rear", true]]);
    expect(includedFans("1x 120mm M25-120 (position not stated by Phanteks)")).toEqual([{ n: 1, mm: 120, rgb: false, at: null }]);
    expect(includedFans("1x S25-360 D-RGB + 1x S25-120 D-RGB, pre-installed").map((f) => [f.n, f.mm])).toEqual([[3, 120], [1, 120]]);
    expect(includedFans("none")).toEqual([]);
    expect(includedFans(null)).toEqual([]);
  });
  it.each(CASES)("%s: shows as many fans as it comes with", (id) => {
    const { rb, plan } = fill({ case: id, cooler: null });
    const n = includedFans(rb.case!.specs.included_fans).reduce((a, g) => a + g.n, 0);
    expect(plan.fans.length).toBe(n);
  });
  it("adds the fans you pick, and lights only the lit ones", () => {
    const fan = cat.list("fan").find((f) => f.specs.rgb && f.specs.pack_count === 1 && f.specs.size_mm === 120) ?? cat.list("fan").find((f) => f.specs.rgb)!;
    const { plan } = fill({ case: "asus-prime-ap201", fan: { id: fan.id, qty: 1 } });
    expect(plan.fans.length).toBe(1 + fan.specs.pack_count);
    expect(plan.fans.filter((f) => f.rgb).length).toBe(fan.specs.pack_count);
  });
});

describe("sizes in classes", () => {
  it("a small board only for small boards and small cases", () => {
    expect(boardClass(fill({}).rb)).toBe("ATX");
    expect(caseClass(fill({ case: "cooler-master-masterbox-nr200p-v2" }).rb)).toBe("ITX");
    const none = resolve({ ...RULES_BASE, motherboard: null, case: "cooler-master-masterbox-nr200p-v2" }, cat);
    expect(boardClass(none)).toBe("ITX"); // the stand-in board has to fit the case
  });
});
