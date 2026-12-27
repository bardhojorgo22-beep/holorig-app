/** A shop's prices from its own Google Sheet: right prices win, a broken sheet changes nothing. */
import { afterEach, describe, expect, it, vi } from "vitest";
// @ts-expect-error plain JS (it runs on Cloudflare)
import { onRequestGet, SHEET_URL as SERVER_URL } from "../functions/api/shop-prices.js";
import { fullCatalog, partName } from "../src/logic/catalog";
import { applySheet, refreshShop } from "../src/logic/shop-sheet";
import { parseShop, SHEET_URL } from "../src/logic/shop";

const all = fullCatalog(), some = all.all().filter((p) => p.category === "gpu").slice(0, 10);
const shop = () => parseShop({ id: "x", name: "X", currency: "EUR", updated: "2026-01-02", parts: Object.fromEntries(some.map((p) => [p.id, { price: 100, url: "https://x.test/p" }])) })!;
const csv = (n: number, price: number) => ["Product,Price,Stock", ...some.slice(0, n).map((p, i) => `"${partName(p)}",${price},${i === 1 ? 0 : 5}`)].join("\n");
const SHEET = "https://docs.google.com/spreadsheets/d/e/2PACX-1vAbc_d-9/pub?gid=0&single=true&output=csv";
afterEach(() => { vi.unstubAllGlobals(); });

describe("prices from the shop's sheet", () => {
  it("replaces prices, stock and date, and keeps product links", () => {
    const s = shop();
    expect(applySheet(s, csv(9, 250), all, "2026-02-03")).toBe(true);
    expect(s.updated).toBe("2026-02-03");
    expect(Object.keys(s.parts)).toHaveLength(9);
    expect(s.parts[some[0].id]).toEqual({ price: 250, url: "https://x.test/p" });
    expect(s.parts[some[1].id].stock).toBe(false);
  });
  it("can change the price of an extra, and leaves the others", () => {
    const s = { ...shop(), extras: [{ name: "Assembly", price: 40 }, { name: "Monitor", price: 160 }] };
    expect(applySheet(s, csv(9, 250) + '\nassembly,55,1', all, "2026-02-03")).toBe(true);
    expect(s.extras).toEqual([{ name: "Assembly", price: 55 }, { name: "Monitor", price: 160 }]);
  });
  it("changes nothing when the sheet is empty, cut short or not a list", () => {
    for (const bad of ["", csv(5, 1), "<html>Sorry, unable to open the file</html>", "Product,Price"]) {
      const s = shop();
      expect(applySheet(s, bad, all, "2026-02-03")).toBe(false);
      expect(s).toEqual(shop());
    }
  });
  it("keeps the saved prices when the server or network fails", async () => {
    for (const f of [async () => new Response("", { status: 502 }), async () => { throw new Error("offline"); }]) {
      vi.stubGlobal("fetch", f);
      const s = shop();
      expect(await refreshShop(s, () => all, "2026-02-03")).toBe(false);
      expect(s).toEqual(shop());
    }
  });
  it("accepts only published Google Sheets, by the same rule on the page and the server", () => {
    expect(SHEET_URL.source).toBe(SERVER_URL.source);
    expect(SHEET_URL.test(SHEET)).toBe(true);
    for (const u of [SHEET.replace("https", "http"), "https://evil.test/?" + SHEET, SHEET.replace("google.com", "google.com.evil.test"), SHEET.replace("output=csv", "output=html"), SHEET + "#@evil.test"]) expect(SHEET_URL.test(u), u).toBe(false);
  });
  it("the server fetches only sheets from our own file, and never passes on a web page", async () => {
    const asked: string[] = [];
    let type = "text/csv";
    vi.stubGlobal("fetch", async (u: string) => { asked.push(u); return new Response("a,1", { headers: { "content-type": type } }); });
    const get = (id: string) => onRequestGet({ request: new Request(`https://s.test/api/shop-prices?shop=${encodeURIComponent(id)}`) }, { x: SHEET });
    for (const id of ["", "y", "constructor", "__proto__", "https://evil.test/"]) expect((await get(id)).status, id).toBe(404);
    expect(asked).toEqual([]);
    const ok = await get("x");
    expect([ok.status, await ok.text(), ok.headers.get("cache-control")]).toEqual([200, "a,1", "public, max-age=300"]);
    type = "text/html";
    expect((await get("x")).status).toBe(502);
    expect(asked).toEqual([SHEET, SHEET]);
  });
});
