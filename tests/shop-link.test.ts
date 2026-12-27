/** Demo links: they carry a shop's prices, never a way to take orders in its name. */
import { describe, expect, it } from "vitest";
import { packShop, unpackShop } from "../src/logic/shop-link";
import { parseShop } from "../src/logic/shop";
import { cat } from "./helpers";

const b64 = async (s: string) => Buffer.from(await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer()).toString("base64url");
const raw = { id: "try", name: "Dyqani Çelës <b>", currency: "ALL", lang: "sq", updated: "2026-01-02", whatsapp: "355690000000", email: "a@b.al", home: "https://x.test", price_note: "Paguaj këtu", sheet: "https://docs.google.com/spreadsheets/d/e/x/pub?output=csv", extras: [{ name: "Montimi", price: 3000, url: "https://x.test" }, { name: "", price: 5 }, { name: "Falas", price: 0 }], parts: { "amd-ryzen-5-5600x": { price: 18000, url: "https://x.test/p" }, "corsair-rm750e-2025": { price: 9000, stock: false } } };

describe("demo links", () => {
  it("bring back the name, prices and stock, as a demo without contacts or links", async () => {
    const s = await unpackShop((await packShop(parseShop(raw)!))!);
    expect(s).toEqual({ id: "try", name: "Dyqani Çelës <b>", currency: "ALL", lang: "sq", updated: "2026-01-02", demo: true, extras: [{ name: "Montimi", price: 3000 }], parts: { "amd-ryzen-5-5600x": { price: 18000 }, "corsair-rm750e-2025": { price: 9000, stock: false } } });
  });
  it("drop contacts even from a link someone wrote by hand", async () => {
    const s = (await unpackShop(await b64(JSON.stringify({ ...raw, demo: false, live: true }))))!;
    expect(s.demo).toBe(true);
    for (const k of ["whatsapp", "email", "home", "price_note", "sheet", "live"] as const) expect(s[k], k).toBeUndefined();
    expect(JSON.stringify(s)).not.toContain("x.test");
  });
  it("refuse damaged, foreign and exploding links", async () => {
    const good = (await packShop(parseShop(raw)!))!;
    for (const t of ["", "abc", good.slice(0, 40), "<script>", await b64("[]"), await b64("x".repeat(5_000_000)), "A".repeat(30_000)]) expect(await unpackShop(t), t.slice(0, 20)).toBeNull();
  });
  it("stay short enough to send for every part we know", async () => {
    const parts = Object.fromEntries(cat.all().map((p, i) => [p.id, { price: 1000 + i * 37 }]));
    expect((await packShop(parseShop({ ...raw, parts })!))!.length).toBeLessThan(12_000);
  });
});
