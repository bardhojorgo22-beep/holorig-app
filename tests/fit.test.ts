/** /fit/ and the fit tables must agree with the measurements and with the builder's own checker. */
import { describe, expect, it } from "vitest";
import { fitInCase } from "../src/logic/fit";
import { evaluate } from "../src/logic/compat";
import { emptyBuild } from "../src/logic/types";
import { cat } from "./helpers";

describe("fit in a case", () => {
  it("agrees with the lengths for every card and case", () => {
    for (const g of cat.list("gpu")) for (const c of cat.list("case")) {
      const f = fitInCase(g, c, cat), len = g.specs.length_mm ?? g.dimensions.length_mm, max = c.specs.max_gpu_length_mm;
      if (len == null || max == null) { expect(f.spare).toBeNull(); continue; }
      expect(f.spare).toBeCloseTo(max - len, 1);
      if (len > max) expect(f.state, `${g.id} in ${c.id}`).toBe("no");
    }
  });
  it("says no exactly when the builder shows an error between the two", () => {
    for (const k of cat.list("cooler")) for (const c of cat.list("case")) {
      const err = evaluate({ ...emptyBuild(), cooler: k.id, case: c.id }, cat).issues.some((i) => i.severity === "error" && i.code !== "MISSING" && i.parts.includes("cooler") && i.parts.includes("case"));
      expect(fitInCase(k, c, cat).state === "no", `${k.id} in ${c.id}`).toBe(err);
    }
  });
});
