import { describe, expect, it } from "vitest";
import { catalog, resolve } from "../src/logic/catalog";
import { checkBuild, type Clearance } from "../src/logic/compat";
import { availablePresets } from "../src/logic/presets";
import { AIRFLOW_NOTE, CAN_MM, blowDir, gpuGap, sizeFacts, streaks } from "../src/scene/measure";
import { NUDGE_SECONDS, POWER_SECONDS, POWERED, nudgeAt, powerAt } from "../src/scene/moment";
import { CM, makePlan } from "../src/scene/plan";

const cat = catalog();
const builds = availablePresets(cat).map(({ preset, build }) => ({ id: preset.id, rb: resolve(build, cat) }));

describe("switching on", () => {
  const steps = Array.from({ length: 221 }, (_, i) => powerAt(i * (POWER_SECONDS / 220)));
  it("goes dark first, then the light only ever climbs, and it ends exactly as it always is", () => {
    expect(steps[0]).toEqual({ lit: 0, lamp: 1, fans: 1 });
    for (let i = 1; i < steps.length; i++) expect(steps[i].lit).toBeGreaterThanOrEqual(steps[i - 1].lit);
    expect(powerAt(POWER_SECONDS)).toEqual(POWERED);
    expect(powerAt(NaN)).toEqual(POWERED);
    const end = powerAt(POWER_SECONDS - 0.01);
    for (const k of ["lit", "lamp", "fans"] as const) expect(end[k]).toBeCloseTo(1, 1);
  });
  it("never flashes and never stops dead: no jumps, lamps between a third and a third too much", () => {
    for (const s of steps) { expect(s.lamp).toBeGreaterThan(0.3); expect(s.lamp).toBeLessThan(1.35); expect(s.fans).toBeGreaterThan(0.05); expect(s.fans).toBeLessThan(2); }
    for (let i = 1; i < steps.length; i++) expect(Math.abs(steps[i].lamp - steps[i - 1].lamp)).toBeLessThan(0.08);
  });
});

describe("the nudge when a part lands", () => {
  it("is tiny, bigger for a heavy part, and always comes back", () => {
    let most = 0;
    for (let t = 0; t <= NUDGE_SECONDS; t += 0.005) {
      const g = nudgeAt(t, "GPU"), c = nudgeAt(t, "CPU");
      most = Math.max(most, Math.hypot(...g));
      expect(Math.hypot(...g)).toBeGreaterThanOrEqual(Math.hypot(...c));
    }
    expect(most).toBeGreaterThan(0.05);
    expect(most).toBeLessThan(0.6); // the camera is about 70 away
    expect(nudgeAt(0, "GPU").map(Math.abs)).toEqual([0, 0]);
    expect(nudgeAt(NUDGE_SECONDS, "GPU")).toEqual([0, 0]);
    expect(nudgeAt(-1, "GPU")).toEqual([0, 0]);
  });
});

describe("how big is it", () => {
  it("compares with the maker's own size, and says nothing without one", () => {
    let known = 0;
    for (const c of cat.list("case")) {
      const rb = { ...builds[0].rb, case: c }, box = makePlan(rb).box, f = sizeFacts(rb, box), d = c.dimensions;
      if (!d.height_mm || !d.width_mm || !d.length_mm) { expect(f, c.id).toBeNull(); continue; }
      known++;
      // the can has to be as much smaller than the drawn case as a real can is than the real one
      expect((CAN_MM.height * f!.scale) / box[1], c.id).toBeCloseTo(CAN_MM.height / d.height_mm, 6);
      expect(f!.scale, c.id).toBeGreaterThan(CM * 0.98);
      expect(f!.text).toBe(`${Math.round(d.height_mm / 10)} cm tall, ${Math.round(d.width_mm / 10)} cm wide, ${Math.round(d.length_mm / 10)} cm deep`);
    }
    expect(known).toBeGreaterThan(40);
    expect(sizeFacts({ ...builds[0].rb, case: null }, [20, 20, 9])).toBeNull();
  });
});

describe("room left for the graphics card", () => {
  const clear = (spare: number): Clearance[] => [{ id: "gpu-length", label: "Graphics card length", value: 300, limit: 300 + spare, unit: "mm", spare }];
  it("draws the number the check gives, from the end of the card", () => {
    for (const { id, rb } of builds) {
      const { clearances, radiator } = checkBuild(rb), c = clearances.find((x) => x.id === "gpu-length");
      const plan = makePlan(rb, radiator?.mount ?? null), g = gpuGap(plan, clearances);
      if (!c) { expect(g, id).toBeNull(); continue; }
      expect(g!.text, id).toBe(`${Math.round(c.spare)} mm spare`);
      expect(g!.from[0], id).toBeCloseTo(plan.seat.GPU[0] + plan.gpu[0] / 2, 6);
      expect((g!.to[0] - g!.from[0]) / CM, id).toBeCloseTo(c.spare, 6);
      expect(g!.to[0], `${id}: the line stays in the case`).toBeLessThan(plan.box[0] / 2);
    }
  });
  it("says when it's tight, exact or too long", () => {
    const plan = makePlan(builds[0].rb);
    expect(gpuGap(plan, clear(133))).toMatchObject({ text: "133 mm spare", tone: "ok" });
    expect(gpuGap(plan, clear(4))).toMatchObject({ text: "4 mm spare", tone: "tight" });
    expect(gpuGap(plan, clear(0))).toMatchObject({ text: "Fits exactly", tone: "tight" });
    expect(gpuGap(plan, clear(-12))).toMatchObject({ text: "12 mm too long", tone: "over" });
    expect(gpuGap(plan, [])).toBeNull();
  });
});

describe("airflow", () => {
  it("in at the front, the side and the floor; out at the back and the top", () => {
    expect(blowDir("front")).toEqual([-1, 0, 0]);
    expect(blowDir("floor")).toEqual([0, 1, 0]);
    expect(blowDir("side")).toEqual([0, 0, 1]);
    expect(blowDir("rear")).toEqual([-1, 0, 0]);
    expect(blowDir("top")).toEqual([0, 1, 0]);
  });
  it("every fan and radiator place gets streaks that go through it, and nothing else does", () => {
    for (const { id, rb } of builds) {
      const plan = makePlan(rb, checkBuild(rb).radiator?.mount ?? null), s = streaks(plan);
      expect(s.length % 9, id).toBe(0);
      expect(s.length / 9, id).toBe(plan.fans.length + (plan.radiator?.fans ?? 0));
      for (const x of s) { expect(Math.hypot(...x.dir)).toBe(1); expect(x.phase).toBeGreaterThanOrEqual(0); expect(x.phase).toBeLessThan(1); }
    }
  });
  it("is called what it is", () => expect(AIRFLOW_NOTE).toMatch(/usually.*isn't a simulation/));
});
