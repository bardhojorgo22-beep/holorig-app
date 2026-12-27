/** A shop's own builder: its data file, its prices, the order message and the price-list reader. */
import { readdirSync, readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { Catalog, partName } from "../src/logic/catalog";
import { findPart, readPrice, readPriceList, splitLine, suggestParts } from "../src/logic/pricelist";
import { formatMoney, partLinks, shownPrice } from "../src/logic/prices";
import { mailUrl, orderText, parseShop, setShop, shopParts, whatsappUrl, type Shop } from "../src/logic/shop";
import { cat } from "./helpers";

const demo = parseShop(JSON.parse(readFileSync("data/shops/demo.json", "utf8")))!;
const shop = (over: object = {}): Shop | null => parseShop({ id: "x", name: "X", currency: "EUR", updated: "2026-01-02", parts: { "amd-ryzen-7-9800x3d": { price: 500 } }, ...over });
afterEach(() => setShop(null));

describe("shop files", () => {
  it("every shop file is valid and only lists parts we have", () => {
    for (const f of readdirSync("data/shops")) {
      const s = parseShop(JSON.parse(readFileSync(`data/shops/${f}`, "utf8")));
      expect(s, f).not.toBeNull();
      expect(Object.keys(s!.parts).filter((p) => !cat.get(p)), f).toEqual([]);
    }
  });
  it("the demo says it is one", () => expect(demo.demo).toBe(true));
  it("rejects data it can't use", () => {
    for (const bad of [{ name: "" }, { currency: "XYZ" }, { updated: "soon" }, { parts: {} }, { id: "A b" }, { parts: { "amd-ryzen-7-9800x3d": { price: -1 } } }]) expect(shop(bad)).toBeNull();
  });
  it("drops contact details and links that aren't safe", () => {
    const s = shop({ whatsapp: "call me", email: "a@b?bcc=c@d.com", home: "javascript:alert(1)" })!;
    expect([s.whatsapp, s.email, s.home]).toEqual([undefined, undefined, undefined]);
    expect(shop({ whatsapp: "+355 69 000 0000" })!.whatsapp).toBe("355690000000");
  });
});

describe("a shop's catalog", () => {
  it("has only the shop's parts, at the shop's prices, however old the list is", () => {
    const s = shop()!;
    const c = new Catalog(shopParts(cat.all(), s));
    setShop(s);
    expect(c.all()).toHaveLength(1);
    expect(shownPrice(c.all()[0], "2026-12-27")).toBe(500);
  });
  it("never links to another store", () => {
    const s = shop()!;
    setShop(s);
    expect(partLinks(shopParts(cat.all(), s)[0])).toEqual([]);
  });
  it("leaves the normal site's prices alone", () => {
    const before = cat.get("amd-ryzen-7-9800x3d")!.price_usd;
    shopParts(cat.all(), shop()!);
    expect(cat.get("amd-ryzen-7-9800x3d")!.price_usd).toBe(before);
  });
  it("shows the shop's currency", () => {
    setShop(shop());
    expect(formatMoney(1299)).toContain("€");
    setShop(shop({ currency: "ALL" }));
    expect(formatMoney(45000)).toBe("45,000 L");
  });
});

describe("the order message", () => {
  const msg = orderText(demo, [{ label: "Case", name: "Case & Co", qty: 2, price: "$10" }], "$20", "https://x.test/#s=2.a", ["Too long"]);
  it("lists parts, total, problems and the link", () => {
    for (const x of ["Case & Co x2 ($10)", "Total: $20", "- Too long", "https://x.test/#s=2.a"]) expect(msg).toContain(x);
  });
  it("survives being put in a link", () => {
    const wa = new URL(whatsappUrl({ ...demo, whatsapp: "355690000000" }, msg)!);
    expect(wa.searchParams.get("text")).toBe(msg);
    expect(mailUrl({ ...demo, email: "a@b.com" }, msg)).toContain(encodeURIComponent("Case & Co"));
    expect(whatsappUrl(demo, msg)).toBeNull();
  });
});

describe("price lists", () => {
  it.each([["1.299,00", 1299], ["1,299.00", 1299], ["1 299", 1299], ["45.000", 45000], ["199.99", 199.99], ["199,99 €", 199.99], ["$89", 89], ["25000 lekë", 25000], ["RM850e", null], ["0", null]])("reads %s", (s, n) => expect(readPrice(s as string)).toBe(n));
  it.each([["AMD Ryzen 5 9600X\t199.99", "AMD Ryzen 5 9600X", 199.99], ["Corsair RM850e;129,99", "Corsair RM850e", 129.99], ["Corsair RM850e 129.99", "Corsair RM850e", 129.99], ['"Corsair RM850e","1,299.00"', "Corsair RM850e", 1299]])("splits %s", (l, name, price) => expect(splitLine(l as string)).toEqual({ name, price }));
  it("finds every part by its own full name, and never a different one", () => {
    const wrong = cat.all().filter((p) => { const f = findPart(partName(p), cat); return f && partName(f) !== partName(p); });
    expect(wrong.map(partName)).toEqual([]);
  });
  it("offers the likely parts for an unclear line, and only the same chip", () => {
    const s = suggestParts("GeForce RTX 5070 Ti", cat);
    expect(s.length).toBeGreaterThan(0);
    expect(s.every((p) => /5070 Ti/i.test(partName(p)))).toBe(true);
    expect(suggestParts("Ryzen 5 7500F", cat)).toEqual([]);
    expect(suggestParts("MSI B850 GAMING PLUS WIFI", cat).every((p) => p.brand === "MSI")).toBe(true);
    expect(suggestParts("Kingston Fury Beast 32GB DDR5 6000", cat).every((p) => p.category === "ram")).toBe(true);
    expect(suggestParts("Logitech G502 mouse", cat)).toEqual([]);
    expect(findPart(s[0].id, cat)).toBe(s[0]);
  });
  it("understands how shops write CPU names", () => expect(findPart("Ryzen 7 9800X3D BOX", cat)?.id).toBe("amd-ryzen-7-9800x3d"));
  it("reports what it doesn't know instead of guessing", () => {
    const r = readPriceList("Product;Price\nAMD Ryzen 7 9800X3D;500\nAMD Ryzen 7 9800X3D;480\nGeForce RTX 9999;700\nMouse pad", cat);
    expect(r.parts).toEqual({ "amd-ryzen-7-9800x3d": { price: 480 } });
    expect(r.unmatched).toEqual(["GeForce RTX 9999;700"]);
    expect(r.noPrice).toHaveLength(2);
  });
});
