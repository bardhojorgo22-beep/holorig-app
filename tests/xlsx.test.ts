/** Excel price lists. The fixture was saved by Excel itself (made-up prices, author removed). */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { readPriceList } from "../src/logic/pricelist";
import { bestSheet, isXlsx, readXlsx } from "../src/logic/xlsx";
import { fullCatalog } from "../src/logic/catalog";

const cat = fullCatalog(JSON.parse(readFileSync("data/shop-parts.json", "utf8")));

const file = (n: string) => new Uint8Array(readFileSync(`tests/fixtures/${n}`));

describe("Excel price lists", () => {
  it("reads a workbook saved by Excel: text, numbers, formulas, empty cells", async () => {
    const b = file("list.xlsx"), sheets = await readXlsx(b);
    expect(isXlsx(b)).toBe(true);
    expect(sheets[0]).toBe("Dyqani & Ko <test>\nLista e fundit");
    expect(sheets[1].split("\n").slice(0, 2)).toEqual(["Kodi\tProdukti\tCmimi\tGjendja", "5901234123457\tAMD Ryzen 5 5600X\t18000\t4"]);
    expect(sheets[1].split("\n").at(-1)).toBe("\tKingston NV3 1TB\t6000\t3");
  });
  it("never reads a hidden sheet", async () => {
    expect((await readXlsx(file("list.xlsx"))).join("\n")).not.toContain("9800X3D");
  });
  it("picks the sheet with the products, with the right prices and stock", async () => {
    const text = bestSheet(await readXlsx(file("list.xlsx")), (t) => readPriceList(t, cat).matched.length), r = readPriceList(text, cat);
    expect(r.unmatched).toEqual([]);
    expect(r.parts["amd-ryzen-5-5600x"]).toEqual({ price: 18000 });
    expect(r.parts["intel-core-i5-12400f"]).toEqual({ price: 14500.5, stock: false });
    expect(r.parts["asus-dual-geforce-rtx-4060-8gb-oc"].price).toBeCloseTo(12.35, 1);
    expect(Object.keys(r.parts)).toHaveLength(6);
  });
  it("refuses files it can't read instead of guessing", async () => {
    const cut = file("list.xlsx").slice(0, 3000), noise = Uint8Array.from({ length: 500 }, (_, i) => (i < 2 ? [0x50, 0x4b][i] : (i * 73) % 256));
    for (const b of [cut, noise, new Uint8Array([0x50, 0x4b])]) await expect(readXlsx(b)).rejects.toThrow();
  });
});
