/** The live-price hook: off by default, mock-safe, never overrides a newer reference price with a stale one. */
import { describe, expect, it, vi } from "vitest";
import { LayeredPriceProvider, LIVE_PRICES, PagesFunctionPriceSource, StaticPriceProvider } from "../src/logic/prices";
import { mk } from "./helpers";
// @ts-expect-error plain JS Pages Function
import { onRequestGet } from "../functions/api/prices.js";
// @ts-expect-error plain JS
import { _resetForTests } from "../functions/_lib/ebay-browse.js";

describe("live prices hook", () => {
  it("is off in v1", () => expect(LIVE_PRICES).toBe(false));
  it("the mock function returns no prices and says it's a mock", async () => {
    const res: Response = await onRequestGet({ request: new Request("https://x.test/api/prices?ids=a,b&currency=USD") });
    const body = await res.json();
    expect(body).toMatchObject({ source: "mock", live: false, quotes: { a: null, b: null } });
  });
  it("with keys but eBay unreachable, every quote is null (never a guess)", async () => {
    _resetForTests();
    vi.stubGlobal("fetch", async () => new Response("nope", { status: 503 }));
    try {
      const env = { EBAY_CLIENT_ID: "x", EBAY_CLIENT_SECRET: "y" };
      const res: Response = await onRequestGet({ request: new Request("https://x.test/api/prices?ids=amd-ryzen-7-7800x3d,a"), env });
      const body = await res.json();
      expect(body.quotes).toEqual({ "amd-ryzen-7-7800x3d": null, a: null });
      expect(JSON.stringify(body)).not.toMatch(/x:y|eBay token|HTTP/);
    } finally {
      vi.unstubAllGlobals();
    }
  });
  it("ignores ids that aren't part ids", async () => {
    const res: Response = await onRequestGet({ request: new Request("https://x.test/api/prices?ids=a,<script>,b,a") });
    expect(Object.keys((await res.json()).quotes)).toEqual(["a", "b"]);
  });
  it("the client drops malformed quotes", async () => {
    const fake = (async () => new Response(JSON.stringify({ quotes: { a: { amount: -5, checked: "2026-12-17" }, b: { amount: 99, checked: "2026-12-17", live: true, source: "Test" } } }))) as unknown as typeof fetch;
    const out = await new PagesFunctionPriceSource("/api/prices", fake).fetchQuotes(["a", "b", "c"], "USD");
    expect(out.a).toBeNull();
    expect(out.b?.amount).toBe(99);
    expect(out.c).toBeNull();
  });
  it("a live quote only replaces the reference price when it is live and newer", () => {
    const lp = new LayeredPriceProvider(new StaticPriceProvider());
    const part = { ...mk("amd-ryzen-7-9800x3d"), price_usd: 100, price_checked: "2026-12-10", price_source: "Newegg" };
    lp.setLive({ [part.id]: { amount: 90, currency: "USD", checked: "2026-12-01", source: "old", live: true } });
    expect(lp.quote(part, "USD")!.amount).toBe(100);
    lp.setLive({ [part.id]: { amount: 90, currency: "USD", checked: "2026-12-17", source: "new", live: true } });
    expect(lp.quote(part, "USD")!.amount).toBe(90);
    lp.setLive({ [part.id]: { amount: 80, currency: "USD", checked: "2026-12-18", source: "not live", live: false } });
    expect(lp.quote(part, "USD")!.amount).toBe(100);
  });
});
