/** The working notes in price_note never reach a page; only fixed sentences do (src/logic/price-note.ts). */
import { describe, expect, it } from "vitest";
import { buyerNotes, unconfirmedOn } from "../src/logic/price-note";
import type { Part } from "../src/logic/types";
import { cat } from "./helpers";

const p = (note: string | null, over: Partial<Part> = {}): Part => ({ ...cat.get("amd-ryzen-7-7800x3d")!, price_usd: 100, price_checked: "2026-12-28", price_source: "SabrePC", in_stock: true, price_note: note, ...over }) as Part;

describe("what a buyer is told about a price", () => {
  it("says when a price couldn't be confirmed again, and on which day", () => {
    const n = "From the price list of 28 Dec 2026; the list doesn't give stock. NOT confirmed on 2026-12-29: the shop refuses automated reading (403).";
    expect(unconfirmedOn(p(n))).toBe("2026-12-29");
    expect(buyerNotes(p(n, { in_stock: null }))).toEqual(["We tried to check this price again on Dec 29, 2026 and couldn't, so look at the shop before you count on it."]);
    const fe = "From a price list, 2026-12-28; stock not shown. Tried again on 2026-12-29: Best Buy's page didn't answer, so the price and stock are NOT confirmed. SabrePC lists others.";
    expect(unconfirmedOn(p(fe))).toBe("2026-12-29");
  });
  it("passes on returns, pickup, shipping, sale and unknown stock", () => {
    expect(buyerNotes(p("Read on SabrePC's own US store, In Stock; SabrePC says it can't be cancelled or returned"))).toEqual(["SabrePC says it can't be cancelled or returned."]);
    expect(buyerNotes(p("in-store pickup only, in stock at 6 stores", { price_source: "Micro Center" }))).toEqual(["Pickup in the store only: Micro Center doesn't ship it."]);
    expect(buyerNotes(p("sold by Newegg; $5.99 shipping."))).toEqual(["Shipping was $5.99 extra."]);
    expect(buyerNotes(p("Read on Corsair's own US store, In Stock; sale price (was $1,071.99)"))).toEqual(["On sale when we looked (it was $1,071.99)."]);
    expect(buyerNotes(p(null, { in_stock: null }))).toEqual(["We couldn't see whether it was in stock."]);
    expect(buyerNotes(p("Read on the shop's own page"))).toEqual([]);
  });
  it("never repeats the working note itself, for any part", () => {
    for (const x of cat.all()) for (const s of buyerNotes(x)) {
      expect(s, x.id).toMatch(/^(We tried to check this price again on |We couldn't see whether|[\w&' ]+ says it can't be cancelled|Pickup in the store only: |Shipping was \$|On sale when we looked)/);
      expect(s, x.id).not.toMatch(/price list|automated|403|Joani|stored copy|SKU/i);
    }
  });
});
