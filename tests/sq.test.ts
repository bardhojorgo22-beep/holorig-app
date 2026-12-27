/** Albanian shop pages: what a customer meets first is translated, and names and numbers survive. */
import { describe, expect, it } from "vitest";
import { sq } from "../src/ui/sq";
import { CATEGORY_INFO } from "../src/ui/describe";
import { buildForMe, USE_CASES } from "../src/logic/wizard";
import { PRESETS } from "../src/logic/presets";
import { orderText, parseShop } from "../src/logic/shop";
import { cat } from "./helpers";

describe("Albanian", () => {
  it("covers the part names, starter builds and uses", () => {
    const same = new Set(["CPU", "Motherboard"]); // the same word in Albanian
    const texts = [...Object.values(CATEGORY_INFO).flatMap((c) => [c.label, c.title, c.whatItDoes]), ...PRESETS.map((p) => p.label), ...USE_CASES.flatMap((u) => [u.label, u.blurb])];
    expect(texts.filter((t) => !same.has(t) && sq(t) === t)).toEqual([]);
  });
  it("covers every reason Build for me gives", () => {
    const missing = new Set<string>();
    for (const u of USE_CASES) for (const b of [900, 1300, 2000, 3500, 6000]) {
      const r = buildForMe(b, u.id, cat);
      for (const p of r?.picks ?? []) if (sq(p.why) === p.why) missing.add(p.why);
    }
    expect([...missing]).toEqual([]);
  });
  it("keeps names and numbers, and leaves what it doesn't know alone", () => {
    expect(sq("Step 3 of 9.")).toBe("Hapi 3 nga 9.");
    expect(sq("Send to PC & Co")).toBe("Dërgo te PC & Co");
    expect(sq("AMD Ryzen 7 9800X3D")).toBe("AMD Ryzen 7 9800X3D");
    expect(sq("constructor")).toBe("constructor");
  });
  it("writes the order in Albanian", () => {
    const s = parseShop({ id: "x", name: "X", currency: "ALL", lang: "sq", updated: "2026-01-02", parts: { a: { price: 1 } } })!;
    expect(orderText(s, [], "45,000 L", "https://x.test/")).toContain("Totali: 45,000 L");
  });
});
