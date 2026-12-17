import { describe, expect, it } from "vitest";
import { checkBuild, evaluate, suggestFixes, withPart, Issue, IssueCode, Severity } from "../src/logic/compat";
import { estimatePower } from "../src/logic/power";
import { resolve } from "../src/logic/catalog";
import { goodBuild, testCatalog as cat } from "./fixtures";
import type { Build } from "../src/logic/types";

const issues = (b: Build) => evaluate(b, cat).issues;
const find = (b: Build, code: IssueCode, sev?: Severity): Issue | undefined =>
  issues(b).find((i) => i.code === code && (!sev || i.severity === sev));
const edit = (patch: Partial<Build>): Build => ({ ...goodBuild(), ...patch });

describe("a fully compatible build", () => {
  it("has no errors, no warnings and status ok", () => {
    const ev = evaluate(goodBuild(), cat);
    expect(ev.errorCount).toBe(0);
    expect(ev.warningCount).toBe(0);
    expect(ev.status).toBe("ok");
  });
  it("an empty build is incomplete, not broken", () => {
    const ev = evaluate({ cpu: null, cooler: null, motherboard: null, ram: null, gpu: null, storage: [], psu: null, case: null, fans: null }, cat);
    expect(ev.status).toBe("incomplete");
    expect(ev.errorCount).toBe(0);
  });
});

describe("socket", () => {
  it("flags a CPU socket that differs from the board", () => {
    const i = find(edit({ motherboard: "mb-1700-ddr4", ram: { id: "ram-ddr4-32", qty: 1 } }), "socket");
    expect(i?.severity).toBe("error");
    expect(i?.message).toContain("AM5");
    expect(i?.message).toContain("LGA1700");
    expect(i?.parts).toEqual(["cpu", "motherboard"]);
  });
  it("passes when sockets match", () => {
    expect(find(goodBuild(), "socket")).toBeUndefined();
  });
});

describe("chipset and BIOS", () => {
  it("errors when the board's chipset isn't on the CPU's list", () => {
    expect(find(edit({ cpu: "cpu-am5-old", motherboard: "mb-am5-b650" }), "chipset")?.severity).toBe("error");
  });
  it("warns that an older chipset may need a BIOS update", () => {
    const i = find(edit({ motherboard: "mb-am5-b650" }), "bios");
    expect(i?.severity).toBe("warning");
    expect(i?.message).toMatch(/BIOS/);
  });
  it("does not add a chipset error on top of a socket error", () => {
    expect(find(edit({ cpu: "cpu-1700" }), "chipset")).toBeUndefined();
  });
});

describe("memory", () => {
  it("errors when DDR4 RAM goes in a DDR5 board", () => {
    const i = find(edit({ ram: { id: "ram-ddr4-32", qty: 1 } }), "ram-type");
    expect(i?.severity).toBe("error");
    expect(i?.message).toContain("DDR4");
  });
  it("accepts DDR4 on a DDR4 board with an LGA1700 CPU", () => {
    const b = edit({ cpu: "cpu-1700", motherboard: "mb-1700-ddr4", ram: { id: "ram-ddr4-32", qty: 1 } });
    expect(find(b, "ram-type")).toBeUndefined();
    expect(find(b, "ram-cpu")).toBeUndefined();
  });
  it("errors when the CPU doesn't support the RAM type (no board picked)", () => {
    expect(find(edit({ motherboard: null, ram: { id: "ram-ddr4-32", qty: 1 } }), "ram-cpu")?.severity).toBe("error");
  });
  it("errors when there are more sticks than slots", () => {
    const i = find(edit({ motherboard: "mb-am5-itx", ram: { id: "ram-ddr5-32", qty: 2 }, case: "case-atx" }), "ram-slots");
    expect(i?.severity).toBe("error");
    expect(i?.message).toContain("4 sticks");
  });
  it("allows two kits when the board has four slots", () => {
    expect(find(edit({ ram: { id: "ram-ddr5-32", qty: 2 } }), "ram-slots")).toBeUndefined();
  });
  it("errors when total RAM exceeds the board maximum", () => {
    expect(find(edit({ ram: { id: "ram-ddr5-128", qty: 2 } }), "ram-capacity")?.severity).toBe("error");
  });
});

describe("M.2 slots", () => {
  it("errors when there are more M.2 drives than slots", () => {
    expect(find(edit({ storage: ["ssd-m2", "ssd-m2-b", "ssd-m2"] }), "m2-slots")?.severity).toBe("error");
  });
  it("doesn't count 2.5-inch SATA drives against M.2 slots", () => {
    expect(find(edit({ storage: ["ssd-m2", "ssd-m2-b", "ssd-sata"] }), "m2-slots")).toBeUndefined();
  });
});

describe("form factor", () => {
  it("errors when an ATX board goes in an ITX case", () => {
    const i = find(edit({ case: "case-itx", cooler: "cooler-low", gpu: "gpu-short" }), "form-factor");
    expect(i?.severity).toBe("error");
    expect(i?.fix[0]).toBe("case");
  });
  it("accepts an ITX board in an ATX case", () => {
    expect(find(edit({ motherboard: "mb-am5-itx", storage: ["ssd-m2"] }), "form-factor")).toBeUndefined();
  });
});

describe("GPU length", () => {
  it("errors when the card is longer than the case allows", () => {
    const i = find(edit({ case: "case-itx", motherboard: "mb-am5-itx", cooler: "cooler-low", gpu: "gpu-big" }), "gpu-length", "error");
    expect(i?.message).toContain("358 mm");
    expect(i?.message).toContain("330 mm");
  });
  it("a 358 mm card in a 360 mm case with a 341 mm front-fan limit is a warning, not an error", () => {
    expect(find(edit({ case: "case-restricted", gpu: "gpu-big" }), "gpu-length")?.severity).toBe("warning");
  });
  it("reports one length issue per build, not several", () => {
    expect(issues(edit({ case: "case-restricted", gpu: "gpu-big" })).filter((x) => x.code === "gpu-length").length).toBe(1);
  });
  it("warns about a restricted layout fit", () => {
    // gpu-mid (304) fits under both; make a build where length lands between 341 and 360
    const c = { ...cat.get("case-restricted", "case")!, specs: { ...cat.get("case-restricted", "case")!.specs, gpu_length_restricted_mm: 300 } };
    const rb = resolve(edit({ case: "case-restricted" }), cat);
    rb.case = c;
    const i = checkBuild(rb).find((x) => x.code === "gpu-length");
    expect(i?.severity).toBe("warning");
    expect(i?.message).toContain("with the front fan");
  });
  it("warns on a tight fit (under 10 mm spare)", () => {
    const rb = resolve(goodBuild(), cat);
    rb.case = { ...rb.case!, specs: { ...rb.case!.specs, max_gpu_length_mm: 310 } };
    const i = checkBuild(rb).find((x) => x.code === "gpu-length");
    expect(i?.severity).toBe("warning");
    expect(i?.message).toContain("6 mm");
  });
  it("says it couldn't check when the card length is unknown", () => {
    const i = find(edit({ gpu: "gpu-family" }), "unknown");
    expect(i?.severity).toBe("info");
    expect(find(edit({ gpu: "gpu-family" }), "gpu-length")).toBeUndefined();
  });
});

describe("CPU cooler", () => {
  it("errors when an air cooler is taller than the case allows", () => {
    expect(find(edit({ case: "case-restricted", cooler: "cooler-tall" }), "cooler-height")?.severity).toBe("error");
  });
  it("warns when the cooler fits with under 5 mm to spare", () => {
    const i = find(edit({ cooler: "cooler-tall" }), "cooler-height");
    expect(i?.severity).toBe("warning");
    expect(i?.message).toContain("2 mm");
  });
  it("errors when the cooler doesn't list the CPU socket", () => {
    expect(find(edit({ cooler: "cooler-intel" }), "cooler-socket")?.severity).toBe("error");
  });
  it("reports unknown height and sockets as info, never as a pass or fail", () => {
    const list = issues(edit({ cooler: "cooler-unknown" }));
    expect(list.filter((i) => i.code === "unknown").length).toBe(2);
    expect(list.some((i) => i.code === "cooler-height" || i.code === "cooler-socket")).toBe(false);
  });
  it("errors when a 360 mm radiator goes in a case that takes 120 mm", () => {
    const b = edit({ motherboard: "mb-am5-itx", case: "case-itx", cooler: "aio-360", gpu: "gpu-short", psu: "psu-850" });
    expect(find(b, "radiator")?.severity).toBe("error");
  });
  it("accepts a 360 mm radiator in a case with a 360 mm mount", () => {
    expect(find(edit({ cooler: "aio-360" }), "radiator")).toBeUndefined();
  });
  it("warns when no cooler is picked and the CPU has none in the box", () => {
    expect(find(edit({ cooler: null }), "no-cooler")?.severity).toBe("warning");
  });
  it("is only a note when the CPU comes with a box cooler", () => {
    expect(find(edit({ cooler: null, cpu: "cpu-am5-mid" }), "no-cooler")?.severity).toBe("info");
  });
});

describe("power supply", () => {
  it("estimates draw as CPU + GPU + 100 W and recommends 35 % headroom, rounded up to 50 W", () => {
    const p = estimatePower(resolve(goodBuild(), cat));
    expect(p.drawW).toBe(120 + 250 + 100);
    // 470 W x 1.35 = 634.5 -> 650 W, but the card maker asks for 750 W, so 750 W wins
    expect(p.recommendedW).toBe(750);
  });
  it("uses the higher of the chip maker's and the card maker's minimum", () => {
    // gpu-mid: chip maker 650 W, card maker 750 W
    expect(estimatePower(resolve(goodBuild(), cat)).gpuMinW).toBe(750);
  });
  it("errors when the PSU is below the GPU's minimum", () => {
    const i = find(edit({ psu: "psu-550" }), "psu-wattage");
    expect(i?.severity).toBe("error");
    expect(i?.message).toContain("750 W");
  });
  it("warns when the PSU runs it but without the recommended headroom", () => {
    const b = edit({ gpu: "gpu-short", cpu: "cpu-1700-f", motherboard: "mb-1700-ddr4", ram: { id: "ram-ddr4-32", qty: 1 }, psu: "psu-550", cooler: "cooler-tower" });
    // draw 253 + 145 + 100 = 498; 550 >= 498 * 1.1 = 547.8 but < 700 recommended
    const i = find(b, "psu-headroom");
    expect(i?.severity).toBe("warning");
    expect(find(b, "psu-wattage")).toBeUndefined();
  });
  it("warns that a 16-pin card on a PSU without a 16-pin cable needs an adapter", () => {
    expect(find(edit({ psu: "psu-1000-old" }), "psu-connector")?.severity).toBe("warning");
  });
  it("doesn't warn about connectors for an 8-pin card", () => {
    expect(find(edit({ psu: "psu-1000-old", gpu: "gpu-short" }), "psu-connector")).toBeUndefined();
  });
});

describe("graphics", () => {
  it("errors when there is no GPU and the CPU has no graphics", () => {
    const b = edit({ gpu: null, cpu: "cpu-1700-f", motherboard: "mb-1700-ddr4", ram: { id: "ram-ddr4-32", qty: 1 } });
    expect(find(b, "no-gpu")?.severity).toBe("error");
  });
  it("is only a note when the CPU has built-in graphics", () => {
    expect(find(edit({ gpu: null }), "no-gpu")?.severity).toBe("info");
  });
});

describe("bottleneck (rough guide)", () => {
  it("notes a much faster GPU than CPU", () => {
    const b = edit({ cpu: "cpu-1700-f", motherboard: "mb-1700-ddr4", ram: { id: "ram-ddr4-32", qty: 1 }, gpu: "gpu-mid", psu: "psu-850" });
    const i = find(b, "bottleneck");
    expect(i?.severity).toBe("info");
    expect(i?.title).toMatch(/^Rough guide/);
  });
  it("notes a much faster CPU than GPU", () => {
    expect(find(edit({ gpu: "gpu-short" }), "bottleneck")?.title).toContain("GPU is the weak link");
  });
  it("stays quiet when CPU and GPU are within one tier", () => {
    expect(find(goodBuild(), "bottleneck")).toBeUndefined();
  });
});

describe("Fix it suggestions", () => {
  it("suggests boards with the right socket for a socket mismatch, cheapest first", () => {
    const b = edit({ motherboard: "mb-1700-ddr4", ram: { id: "ram-ddr4-32", qty: 1 } });
    const issue = find(b, "socket")!;
    const fixes = suggestFixes(b, issue, cat, { avoid: "cpu" });
    expect(fixes.length).toBeGreaterThan(0);
    for (const f of fixes) {
      const after = evaluate(withPart(b, f.category, f.partId), cat);
      expect(after.issues.some((i) => i.code === "socket")).toBe(false);
    }
  });
  it("suggests a stronger PSU for a weak one", () => {
    const b = edit({ psu: "psu-550" });
    const fixes = suggestFixes(b, find(b, "psu-wattage")!, cat);
    expect(fixes.map((f) => f.partId)).toContain("psu-850");
    expect(fixes.map((f) => f.partId)).not.toContain("psu-550");
  });
  it("never suggests a swap that adds a new error", () => {
    const b = edit({ case: "case-itx", cooler: "cooler-low", gpu: "gpu-short" });
    const issue = find(b, "form-factor")!;
    for (const f of suggestFixes(b, issue, cat)) {
      expect(evaluate(withPart(b, f.category, f.partId), cat).errorCount).toBeLessThan(evaluate(b, cat).errorCount);
    }
  });
});
