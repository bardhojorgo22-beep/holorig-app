/** Links into "Build for me", and prices that may not be there when you go to buy. */
import { afterEach, describe, expect, it } from "vitest";
import { Catalog } from "../src/logic/catalog";
import { GUIDE_USES, guideHash, parseGuide } from "../src/logic/guide-link";
import { chipKey, riskyPrice } from "../src/logic/priceRisk";
import { buyable, setPriceToday, shownPrice } from "../src/logic/prices";
import type { Part } from "../src/logic/types";
import { USE_CASES } from "../src/logic/wizard";
import { cat, TODAY } from "./helpers";

describe("#guide links", () => {
  it("open at the first question, at the budget, or at the result", () => {
    expect(parseGuide("#guide")).toEqual({});
    expect(parseGuide("#guide=gaming-1440")).toEqual({ use: "gaming-1440" });
    expect(parseGuide("#guide=gaming-1080,1000")).toEqual({ use: "gaming-1080", budget: 1000 });
    expect(parseGuide("#guide=gaming-1080,1000,wifi,quiet,have-gpu,have-monitor")).toEqual({ use: "gaming-1080", budget: 1000, wishes: { wifi: true, quiet: true, have: ["gpu", "monitor"] } });
  });
  it("take the value alone, the old #wizard, and other things around it", () => {
    expect(parseGuide("office,900")).toEqual({ use: "office", budget: 900 });
    expect(parseGuide(""), "a plain visit to the builder is no guide link").toBeNull();
    expect(parseGuide("#wizard")).toEqual({});
    expect(parseGuide("#s=abc&guide=office")).toEqual({ use: "office" });
  });
  it("drop what isn't known, so the guide asks it", () => {
    expect(parseGuide("#guide=vr,1000")).toEqual({ budget: 1000 });
    expect(parseGuide("#guide=gaming-4k,lots")).toEqual({ use: "gaming-4k" });
    expect(parseGuide("#guide=gaming-4k,-5,0,99999999999")).toEqual({ use: "gaming-4k" });
    expect(parseGuide("#guide=gaming-1080%2C1000")).toEqual({ use: "gaming-1080", budget: 1000 });
  });
  it("aren't seen in other links", () => { for (const h of ["#b=xyz", "#preset=1080p", "#s=1-2", "#empty", "#misguided=1"]) expect(parseGuide(h), h).toBeNull(); });
  it("round-trip", () => {
    for (const p of [{}, { use: "office" as const }, { use: "streaming" as const, budget: 1500 }, { use: "editing" as const, budget: 2000, wishes: { small: true, have: ["storage" as const, "windows" as const] } }]) expect(parseGuide(guideHash(p))).toEqual(p);
  });
  it("know the same uses as the wizard", () => expect(USE_CASES.map((u) => u.id)).toEqual([...GUIDE_USES]));
});

describe("prices that may not be there", () => {
  afterEach(() => setPriceToday(TODAY));
  const gpu = (id: string) => cat.get(id, "gpu")!, FE = "nvidia-geforce-rtx-5070-founders-edition";
  it("NVIDIA's own RTX 5070: stock unknown and far below the next one", () => {
    const r = riskyPrice(gpu(FE), cat)!, next = gpu(r.nextId);
    expect(chipKey(next)).toBe(chipKey(gpu(FE)));
    expect(shownPrice(next)).toBe(r.nextPrice);
    expect(buyable(next)).toBe(true);
    expect(r.nextPrice).toBeGreaterThan(shownPrice(gpu(FE))! * 1.25);
  });
  it("Intel's F chips are compared with the same chip that has graphics: the 245KF at half the 245K's price", () => {
    const kf = cat.get("intel-core-ultra-5-245kf")!, k = cat.get("intel-core-ultra-5-245k")!;
    expect(kf.in_stock, "still not confirmed in a shop").toBeNull();
    expect(riskyPrice(kf, cat)).toEqual({ nextPrice: shownPrice(k), nextId: k.id });
    expect(riskyPrice(k, cat), "the dearer one is fine").toBeNull();
    // a normal gap between the two is no reason to worry
    expect(riskyPrice(cat.get("intel-core-i3-14100f"), cat), "$40 less than the 14100").toBeNull();
    const normal = { ...kf, price_usd: shownPrice(k)! - 20 } as Part;
    expect(riskyPrice(normal, new Catalog([...cat.all().filter((p) => p.id !== kf.id), normal]))).toBeNull();
  });
  it("only then: not when the shop shows stock, not when the next one costs about the same, not for other parts", () => {
    const fe = gpu(FE), next = gpu(riskyPrice(fe, cat)!.nextId);
    const only = (list: Part[]) => new Catalog([...cat.all().filter((p) => p.category !== "gpu"), ...list]);
    const listed = { ...fe, in_stock: true } as Part, close = { ...next, price_usd: fe.price_usd! * 1.2 } as Part;
    expect(riskyPrice(listed, only([listed, next]))).toBeNull();
    expect(riskyPrice(fe, only([fe, close]))).toBeNull();
    expect(riskyPrice(fe, only([fe])), "nothing to compare it with").toBeNull();
    for (const c of ["ram", "psu", "motherboard", "case"] as const) for (const p of cat.list(c)) expect(riskyPrice(p, cat)).toBeNull();
    expect(riskyPrice(null, cat)).toBeNull();
    setPriceToday("2027-02-10");
    expect(riskyPrice(fe, cat), "no price, no risk").toBeNull();
  });
});
