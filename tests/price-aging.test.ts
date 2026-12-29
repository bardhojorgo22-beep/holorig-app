/** What happens as prices age: old amounts are labelled or gone, never counted, and the re-pricing list is right. */
import { afterEach, describe, expect, it } from "vitest";
import { resolve } from "../src/logic/catalog";
import { PRESETS, presetBuild } from "../src/logic/presets";
import { defaultPriceProvider, formatDateRange, isPriced, lastSeen, lastSeenLater, lastSeenText, LAST_SEEN_DAYS, lastShownDay, NO_PRICE, priceBasis, priceBuild, setPriceToday, shownPrice, STALE_DAYS, totalText, wholeTotal } from "../src/logic/prices";
import { buildForMe, oldPriceBuild, USE_CASES } from "../src/logic/wizard";
import { priceErrors, priceOutliers, pricePlan } from "../scripts/price-plan";
import { cat, mk } from "./helpers";

const part = () => ({ ...mk("amd-ryzen-7-9800x3d"), price_usd: 449.5, price_checked: "2026-12-18", price_source: "Newegg", in_stock: null as boolean | null, discontinued: false });
const LATER = ["2027-01-01", "2027-01-05", "2027-01-12", "2027-02-01"];
afterEach(() => setPriceToday(null));

describe("lastSeen: an expired price, clearly old", () => {
  it("is null while the price is current, then gives amount, date and shop, then stops", () => {
    expect(lastSeen(part(), "2027-01-01")).toBeNull(); // day 14: still the current price
    expect(lastSeen(part(), "2027-01-02")).toEqual({ amount: 449.5, date: "2026-12-18", source: "Newegg" });
    expect(lastSeen(part(), "2027-01-17")).not.toBeNull(); // day 30
    expect(lastSeen(part(), "2027-01-18")).toBeNull();
    expect(LAST_SEEN_DAYS).toBeGreaterThan(STALE_DAYS);
  });
  it("the sentence always has the amount, the shop, the date and the warning", () => {
    expect(lastSeenText(part(), "2027-01-05")).toBe("Last seen $449.50 at Newegg on Dec 18, 2026. It may have changed.");
    expect(lastSeenText({ ...part(), in_stock: false }, "2027-01-05")).toBe("Last seen $449.50 at Newegg on Dec 18, 2026, out of stock then. It may have changed.");
    expect(lastSeenText(part(), "2026-12-29")).toBeNull();
  });
  it("never for parts without a price, no longer sold, or from a shop whose prices we may not type in", () => {
    expect(lastSeen({ ...part(), price_usd: null }, "2027-01-05")).toBeNull();
    expect(lastSeen({ ...part(), discontinued: true }, "2027-01-05")).toBeNull();
    expect(lastSeen({ ...part(), price_source: "Amazon" }, "2027-01-05")).toBeNull();
  });
  it("a part has a current price or a last seen one, never both, and an old one is never a price", () => {
    for (const day of ["2026-12-29", ...LATER]) for (const p of cat.all()) {
      const l = lastSeen(p, day);
      if (!l) continue;
      expect(isPriced(p, day), `${p.id} on ${day}`).toBe(false);
      expect(shownPrice(p, day), `${p.id} on ${day}`).toBeNull();
      expect(l.amount, p.id).toBeGreaterThan(0);
      expect(lastSeenText(p, day), p.id).not.toMatch(/NaN|undefined|null|Invalid/);
    }
  });
  it("a page built today carries the sentence for later, except where there will be nothing to say", () => {
    expect(lastSeenLater(part())).toBe("Last seen $449.50 at Newegg on Dec 18, 2026. It may have changed.");
    expect(lastSeenLater({ ...part(), price_usd: null, price_checked: null })).toBeNull();
    expect(lastSeenLater({ ...part(), discontinued: true })).toBeNull();
    expect(lastSeenLater({ ...part(), price_source: "Walmart" })).toBeNull();
  });
  it("the words for no price promise nothing", () => {
    expect(NO_PRICE).toBe("No current price");
  });
});

describe("totals as prices age", () => {
  it("add up current prices only, and say how many are missing", () => {
    for (const day of LATER) {
      setPriceToday(day);
      for (const p of PRESETS) {
        const sum = priceBuild(resolve(presetBuild(p, cat, day) ?? p.build, cat), defaultPriceProvider);
        const fresh = sum.lines.filter((l) => l.quote);
        for (const l of fresh) expect(day <= lastShownDay(l.quote!.checked), `${p.id} ${l.part.id} on ${day}`).toBe(true);
        expect(sum.total).toBeCloseTo(fresh.reduce((n, l) => n + l.quote!.amount * l.qty, 0), 2);
        const text = totalText(sum.total, sum.unpricedCount);
        expect(text).not.toMatch(/NaN|\$0(?!\.?\d)|undefined/);
        if (!fresh.length) expect(text).toBe("No current prices");
      }
    }
  });
  it("wholeTotal: a ready-made PC has a price only when all its parts have one", () => {
    expect(wholeTotal({ total: 2173.44, pricedCount: 8, unpricedCount: 0 })).toBe("$2,173.44");
    expect(wholeTotal({ total: 159.99, pricedCount: 1, unpricedCount: 6 })).toBeNull();
    expect(wholeTotal({ total: 0, pricedCount: 0, unpricedCount: 0 })).toBeNull();
  });
  it("priceBasis names the shops and the dates behind a total", () => {
    const b = (sources: string[], a: string | null, z = a) => priceBasis({ sources, oldestChecked: a, newestChecked: z });
    expect(b(["Newegg", "Corsair", "B&H", "SabrePC"], "2026-12-27", "2026-12-29")).toBe("Newegg, Corsair and 2 more shops, checked Dec 27 to 29, 2026");
    expect(b(["Newegg", "Corsair", "B&H"], "2026-12-29")).toBe("Newegg, Corsair and 1 more shop, checked Dec 29, 2026");
    expect(b(["Newegg", "Corsair"], "2026-12-29")).toBe("Newegg and Corsair, checked Dec 29, 2026");
    expect(b(["Newegg"], "2026-12-29")).toBe("Newegg, checked Dec 29, 2026");
    expect(b([], null)).toBe("");
    expect(formatDateRange("2026-11-30", "2026-12-02")).toBe("Nov 30 to Dec 2, 2026");
    expect(formatDateRange("2026-12-30", "2027-01-02")).toBe("Dec 30, 2026 to Jan 2, 2027");
  });
  it("a build's own basis covers every shop and both ends of the dates", () => {
    setPriceToday("2026-12-29");
    const sum = priceBuild(resolve(PRESETS[0].build, cat), defaultPriceProvider);
    const q = sum.lines.flatMap((l) => (l.quote ? [l.quote] : []));
    expect([...sum.sources].sort()).toEqual([...new Set(q.map((x) => x.source))].sort());
    expect(sum.oldestChecked).toBe(q.map((x) => x.checked).sort()[0]);
    expect(sum.newestChecked).toBe(q.map((x) => x.checked).sort().at(-1));
  });
});

describe("Build for me as prices age", () => {
  it("never picks a part by an expired price, and never puts an old part in the total", () => {
    for (const day of LATER) {
      setPriceToday(day);
      for (const u of USE_CASES) {
        const r = buildForMe(1500, u.id, cat);
        if (r) for (const p of r.picks) if (p.partId) expect(isPriced(cat.get(p.partId)!, day), `${u.id} ${p.partId} on ${day}`).toBe(true);
        const old = r ? null : oldPriceBuild(1500, u.id, cat);
        if (old) {
          expect(old.expired.length).toBeGreaterThan(0);
          expect(old).not.toHaveProperty("totalUsd");
          expect(old.picks.map((p) => p.why).join(" ")).not.toMatch(/\$\d/);
        }
      }
    }
  }, 60_000);
});

describe("npm run price-report: what to price again", () => {
  it("lists every part of every starter build with its last day, the most urgent first", () => {
    const { rows } = pricePlan(cat, "2026-12-29");
    const byId = new Map(rows.map((r) => [r.id, r]));
    for (const p of PRESETS) for (const id of [presetBuild(p, cat, "2026-12-29")!.gpu!, presetBuild(p, cat, "2026-12-29")!.psu!]) {
      expect(byId.get(id)?.builds, `${p.id} ${id}`).toContain(p.label);
      expect(byId.get(id)!.by).toBe(lastShownDay(cat.get(id)!.price_checked!));
    }
    const days = rows.map((r) => r.by).filter((d) => d !== "no price");
    expect(days).toEqual([...days].sort());
    expect(lastShownDay("2026-12-18")).toBe("2027-01-01");
    // once every price has run out it still lists the starter builds' own parts
    const gone = pricePlan(cat, "2027-02-01");
    for (const p of PRESETS) expect(gone.rows.find((r) => r.id === p.build.cpu)?.builds, p.id).toContain(p.label);
    expect(gone.empty.length).toBeGreaterThan(0);
  }, 60_000);
  it("puts the day back, so nothing after it uses a pretend date", () => {
    pricePlan(cat, "2027-01-05");
    expect(isPriced({ ...part(), price_checked: new Date().toISOString().slice(0, 10) })).toBe(true);
  }, 60_000);
});

describe("price audit", () => {
  it("every price has a shop and a link to that shop, and no two parts share a link", () => {
    expect(priceErrors(cat.all())).toEqual([]);
  });
  it("finds a wrong shop, a shared link, a missing link and a marketplace seller", () => {
    const url = "https://www.newegg.com/p/N82E1", ok = { ...part(), id: "a", price_url: url, price_note: null };
    expect(priceErrors([ok])).toEqual([]);
    expect(priceErrors([ok, { ...ok, id: "b" }])).toEqual(["b: same link as a"]);
    expect(priceErrors([{ ...ok, price_source: "B&H" }])[0]).toMatch(/B&H price links to www\.newegg\.com/);
    expect(priceErrors([{ ...ok, price_url: null }])[0]).toMatch(/needs its shop and link/);
    expect(priceErrors([{ ...ok, price_note: "sold by a marketplace seller" }])[0]).toMatch(/marketplace/);
    expect(priceErrors([{ ...ok, price_url: "https://newegg.com.evil.test/x" }])[0]).toMatch(/evil/);
  });
  it("outliers are compared with parts of the same kind and size only", () => {
    for (const line of priceOutliers(cat, "2026-12-29")) expect(line).toMatch(/^[a-z0-9-]+: \$[\d.]+, others like it \(.+\) are around \$[\d.]+ \[/);
  });
});
