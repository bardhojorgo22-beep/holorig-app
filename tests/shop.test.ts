/** A shop's own builder: its data file, its prices, the order message and the price-list reader. */
import { PRESETS as READY } from "../src/logic/presets";
// @ts-expect-error plain JS
import { identity, normalise, rejectReason } from "../functions/_lib/ebay-match.js";
import { readdirSync, readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { Catalog, fullCatalog, partName } from "../src/logic/catalog";
import { decodeList, findPart, readPrice, readPriceList, splitLine, suggestParts } from "../src/logic/pricelist";
import { formatMoney, partLinks, shownPrice } from "../src/logic/prices";
import type { Part } from "../src/logic/types";
import { mailUrl, orderText, parseShop, setShop, shopParts, whatsappUrl, type Shop } from "../src/logic/shop";
import { cat as siteCat } from "./helpers";

const shopOnly = JSON.parse(readFileSync("data/shop-parts.json", "utf8")) as Part[];
/** What a shop can sell: the site's parts and the shop-only ones. */
const cat = fullCatalog(shopOnly);
const demo = parseShop(JSON.parse(readFileSync("data/shops/demo.json", "utf8")))!;
const shop = (over: object = {}): Shop | null => parseShop({ id: "x", name: "X", currency: "EUR", updated: "2026-01-02", parts: { "amd-ryzen-7-9800x3d": { price: 500 } }, ...over });
afterEach(() => setShop(null));

it("the demo shops sell every part of the ready builds, so none of them opens with a hole in it", () => {
  for (const f of ["demo", "demo-sq"]) {
    const sold = JSON.parse(readFileSync(`data/shops/${f}.json`, "utf8")).parts as Record<string, unknown>;
    for (const { id, build: b } of READY) for (const part of [b.cpu, b.cooler, b.motherboard, b.ram!.id, b.gpu, ...b.storage, b.psu, b.case]) if (part) expect(sold[part], `${f}, ${id}: ${part}`).toBeDefined();
  }
});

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
  it("never offers another brand's part for a brand we don't have", () => {
    for (const n of ["Crucial P3 Plus 1TB", "G.Skill Trident Z5 RGB 32GB DDR5 6000 CL30", "Zotac GeForce RTX 5070 Twin Edge 12GB"]) expect(suggestParts(n, cat), n).toEqual([]);
    expect(suggestParts("GeForce RTX 5070 12GB", cat).length).toBeGreaterThan(1);
  });
  it.each([["i5 12400F tray", "intel-core-i5-12400f"], ["Intel i3-12100F", "intel-core-i3-12100f"], ["CPU Intel Core i5-13400F 2.5GHz LGA1700", "intel-core-i5-13400f"], ["ASUS DUAL-RTX4060-O8G", "asus-dual-geforce-rtx-4060-8gb-oc"], ["Sapphire Pulse RX 6600 8GB", "sapphire-pulse-radeon-rx-6600-8gb"], ["MB ASUS PRIME A520M-K", "asus-prime-a520m-k"]])("knows %s", (n, id) => expect(findPart(n, cat)?.id).toBe(id));
  it.each([["DeepCool PK650D 650W 80+ Bronze", "deepcool-pk650d"], ["Cooler Master MWE 650 Bronze V3", "cooler-master-mwe-bronze-650-v3"], ["DeepCool CC560 V2", "deepcool-cc560-v2-black"], ["Matrexx 55 Deepcool", "deepcool-matrexx-55-black"]])("knows %s", (n, id) => expect(findPart(n, cat)?.id).toBe(id));
  it("doesn't take another version for the one we know", () => {
    for (const n of ["DeepCool MATREXX 55 MESH", "DeepCool MATREXX 55 V3", "Cooler Master MWE 650 Bronze V2", "DeepCool PK750D"]) expect(findPart(n, cat), n).toBeNull();
    expect(suggestParts("DeepCool PK750D", cat).map((p) => p.id)).toEqual([]);
  });
  it("reports what it doesn't know instead of guessing", () => {
    const r = readPriceList("Product;Price\nAMD Ryzen 7 9800X3D;500\nAMD Ryzen 7 9800X3D;480\nGeForce RTX 9999;700\nMouse pad", cat);
    expect(r.parts).toEqual({ "amd-ryzen-7-9800x3d": { price: 480 } });
    expect(r.unmatched).toEqual(["GeForce RTX 9999;700"]);
    expect(r.noPrice).toHaveLength(2);
  });
});

describe("price lists with columns", () => {
  const cpu = "AMD Ryzen 5 9600X", id = "amd-ryzen-5-9600x";
  const other = "AMD Ryzen 7 9800X3D";
  it.each([
    ["name, price, stock", `${cpu},199.99,12\n${other},479.00,5`, 199.99],
    ["one line with stock", `${cpu},199.99,5`, 199.99],
    ["semicolons and decimal commas", `${cpu};199,99;5\n${other};479,00;0`, 199.99],
    ["barcode last", `${cpu};199.99;5901234123457\n${other};479;5901234123458`, 199.99],
    ["code first", `10234;${cpu};199.99\n10235;${other};479.00`, 199.99],
    ["headings decide", `Sasia;Produkti;Cmimi;Garancia\n4;${cpu};24500;36\n2;${other};51000;36`, 24500],
    ["Albanian spelling", `Produkti\tÇmimi\tGjendja\n${cpu}\t24.500\t3`, 24500],
    ["quoted cells", `"${cpu}, box","1,199.00","3"\n"${other}","1,479.00","2"`, 1199],
    ["decimal comma, no columns", `${cpu} 199,99\n${other} 479,00`, 199.99],
    ["old price, then today's", `${cpu};249.99;199.99\n${other};529;479`, 199.99],
  ])("%s", (_n, list, price) => expect(readPriceList(list as string, cat).parts[id]).toMatchObject({ price }));
  it("marks what is out of stock", () => {
    const r = readPriceList(`Product;Price;Stock\n${cpu};199;0\n${other};479;3`, cat);
    expect(r.parts[id]).toEqual({ price: 199, stock: false });
    expect(r.parts["amd-ryzen-7-9800x3d"]).toEqual({ price: 479 });
  });
  it("never takes a stock count for a price when the price is missing", () => {
    expect(readPriceList(`Product;Price;Stock\n${cpu};ask us;7\n${other};479;3`, cat).parts[id]).toBeUndefined();
  });
  it("uses the part a person chose for a line", () => {
    const line = "GeForce RTX 5070 Ti;900;2", list = `${line}\n${cpu};199;3`;
    const p = suggestParts(readPriceList(list, cat).names.get(line)!, cat)[0];
    expect(readPriceList(list, cat, new Map([[line, p.id]])).parts[p.id]).toEqual({ price: 900 });
  });
  it("reads files saved by Excel", () => {
    const u16 = new Uint8Array([0xff, 0xfe, ...Buffer.from("Çmimi", "utf16le")]);
    expect(decodeList(u16)).toBe("Çmimi");
    expect(decodeList(new Uint8Array([0xc7, 0x6d]))).toBe("Çm");
  });
  it("skipping parts early changes no result", () => {
    for (const p of cat.all()) for (const n of [partName(p), `${partName(p)} new`, p.model]) {
      const slow = cat.all().filter((q) => rejectReason(q, n) === null);
      const fast = cat.all().filter((q) => identity(q).every((w: string) => normalise(n).includes(w)) && rejectReason(q, n) === null);
      if (slow.length !== fast.length) throw new Error(n);
    }
  }, 60000);
});

it("one-line prices, the ways shops really write them", () => {
  const ryzen = "AMD Ryzen 7 7800X3D";
  const read = (list: string) => readPriceList(list, cat).matched.map((m) => m.price);
  for (const p of ["39.000 L", "39,000 L", "39 000 lekë", "39.000,00 Lekë", "39000 ALL", "- 39.000 lek", "– 39.000L ✅"]) expect(read(`${ryzen} ${p}`), p).toEqual([39000]);
  expect(read(`${ryzen} 2.499,00 EUR`)).toEqual([2499]);
  expect(read("Corsair RM850e 850 120 €")).toEqual([120]); // not 850 120
  expect(read(`${ryzen},389.99,12`)).toEqual([389.99]); // the 12 is stock
  expect(read(`Produkti\tÇmimi pa TVSH\tÇmimi me TVSH\n${ryzen}\t32500\t39000`)).toEqual([39000]);
});

describe("the free site and the shop version", () => {
  it("keeps the parts only shops get out of the free site", () => {
    expect(shopOnly.length).toBe(32);
    for (const p of shopOnly) { expect(siteCat.get(p.id), p.id).toBeNull(); expect(cat.get(p.id), p.id).not.toBeNull(); expect(p.source_url, p.id).toMatch(/^https:\/\//); }
    expect(cat.all().length).toBe(siteCat.all().length + shopOnly.length);
  });
  it("speaks to shop owners formally in Albanian", () => {
    const gen = readFileSync("scripts/gen-pages.ts", "utf8"), page = gen.slice(gen.indexOf("function tryForm"), gen.indexOf("const notFound = page(")) + readFileSync("src/pages/for-shops.ts", "utf8");
    expect(page.match(/(?<![\p{L}])(ti|tënde?|jote|yt|e tua|shet|fiton|provo|zgjidh|përdor|kopjo|ngjit|shkruaj|ruaj|kërko)(?![\p{L}])/giu)).toBeNull();
  });
});
