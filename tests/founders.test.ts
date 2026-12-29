/** A total that rests on NVIDIA's own card at list price has to say so (src/logic/founders.ts). */
import { describe, expect, it } from "vitest";
import { Catalog } from "../src/logic/catalog";
import { chipName, foundersNote } from "../src/logic/founders";
import { getPreset } from "../src/logic/presets";
import type { Part } from "../src/logic/types";
import { cat, TODAY } from "./helpers";

const FE = "nvidia-geforce-rtx-5070-founders-edition";
const build = { ...getPreset("1440p")!.build, gpu: FE };
/** The catalog with every RTX 5070 unpriced, except the ones named here. */
const withPrices = (prices: Record<string, [number, boolean | null, string?]>) => new Catalog(cat.all().map((p) => {
  if (p.category !== "gpu" || (p as Part<"gpu">).specs.chip !== "GeForce RTX 5070") return p.price_usd === null ? p : { ...p, price_checked: TODAY };
  const v = prices[p.id];
  return { ...p, price_usd: v?.[0] ?? null, price_checked: v ? TODAY : null, in_stock: v?.[1] ?? null, price_note: v?.[2] ?? null, discontinued: false } as Part;
}));

describe("Founders Edition totals", () => {
  it("names the price, the unknown stock and the next cheapest card, with the total it leads to", () => {
    const n = foundersNote(build, withPrices({ [FE]: [549.99, null], "msi-geforce-rtx-5070-12g-ventus-2x-oc": [899.99, null], "asus-prime-geforce-rtx-5070-12gb-oc": [929.99, null] }), TODAY)!;
    expect(n.next!.id).toBe("msi-geforce-rtx-5070-12g-ventus-2x-oc");
    expect(n.long).toContain("NVIDIA's own RTX 5070 at $549.99, and we couldn't see whether it was in stock");
    expect(n.long).toMatch(/next cheapest RTX 5070 in our list is \$899\.99\. With that one the parts come to \$\d,\d{3}/);
    expect(n.checked).toBe(TODAY);
  });
  it("says so when the price couldn't be confirmed again", () => {
    const n = foundersNote(build, withPrices({ [FE]: [549.99, null, "stock not shown. NOT confirmed on 2026-12-29: no answer."], "msi-geforce-rtx-5070-12g-ventus-2x-oc": [899.99, null] }), TODAY)!;
    expect(n.long).toContain("We tried to confirm that price on Dec 29, 2026 and couldn't, and we don't know whether it's in stock.");
    expect(n.short).toContain("which we couldn't confirm");
  });
  it("skips a card that is sold out, and says when no other card has a price", () => {
    const n = foundersNote(build, withPrices({ [FE]: [549.99, null], "msi-geforce-rtx-5070-12g-ventus-2x-oc": [899.99, false] }), TODAY)!;
    expect(n.next).toBeNull();
    expect(n.long).toContain("No other RTX 5070 in our list has a current price.");
  });
  it("doesn't claim an unknown stock when the shop said it was there", () => {
    expect(foundersNote(build, withPrices({ [FE]: [549.99, true], "msi-geforce-rtx-5070-12g-ventus-2x-oc": [899.99, true] }), TODAY)!.long).not.toContain("stock");
  });
  it("says nothing when there is nothing to say: another card, no price, or about the same price", () => {
    expect(foundersNote({ ...build, gpu: "msi-geforce-rtx-5070-12g-ventus-2x-oc" }, withPrices({}), TODAY)).toBeNull();
    expect(foundersNote(build, withPrices({}), TODAY)).toBeNull();
    expect(foundersNote(build, withPrices({ [FE]: [549.99, null], "msi-geforce-rtx-5070-12g-ventus-2x-oc": [559.99, null] }), TODAY)).toBeNull();
  });
  it("shortens chip names", () => {
    expect(["GeForce RTX 5060 Ti 16GB", "Radeon RX 9070 XT", "Arc B580"].map(chipName)).toEqual(["RTX 5060 Ti", "RX 9070 XT", "Arc B580"]);
  });
});
