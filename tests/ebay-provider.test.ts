/** eBay provider with mocked eBay responses: token reuse, MPN then keyword search, cache, call caps, no key leaks. */
import { beforeEach, describe, expect, it, vi } from "vitest";
// @ts-expect-error plain JS shared with the Pages Function
import { CACHE_SECONDS, DEADLINE_MS, MAX_LOOKUPS_PER_REQUEST, PAUSE_LIMIT_MS, PAUSE_TOKEN_MS, _resetForTests, cacheGet, ebayBrowseQuotes, lookupPart } from "../functions/_lib/ebay-browse.js";
import INDEX from "../functions/_lib/parts-index.json";
// @ts-expect-error plain JS
import { MAX_PER_MINUTE, onRequestGet, tooMany } from "../functions/api/prices.js";

const ENV = { EBAY_CLIENT_ID: "client-id-123", EBAY_CLIENT_SECRET: "secret-456" };
const cpu = INDEX["amd-ryzen-7-7800x3d"];

const listing = (title: string, price: number, ship = 0, id = "123456789012", extra: Record<string, unknown> = {}) => ({
  title, price: { value: price.toFixed(2), currency: "USD" }, conditionId: "1000", buyingOptions: ["FIXED_PRICE"],
  itemLocation: { country: "US" }, seller: { feedbackScore: 900, feedbackPercentage: "99.8", username: "someone" },
  shippingOptions: [{ shippingCostType: "FIXED", shippingCost: { value: ship.toFixed(2), currency: "USD" } }],
  itemWebUrl: `https://www.ebay.com/itm/${id}?_skw=x&hash=item1&amdata=enc%3A1`, ...extra,
});

/** Fake eBay: answers the token call and searches from a map keyed by the q parameter. */
function fakeEbay(results: Record<string, unknown[]>) {
  const calls: { url: string; init?: RequestInit }[] = [];
  const fetcher = vi.fn(async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    if (url.includes("/oauth2/token")) return new Response(JSON.stringify({ access_token: "tok-abc", expires_in: 7200 }));
    const q = new URL(url).searchParams.get("q")!;
    return new Response(JSON.stringify({ itemSummaries: results[q] ?? [] }));
  });
  return { fetcher, calls, searches: () => calls.filter((c) => c.url.includes("/item_summary/search")) };
}

beforeEach(() => _resetForTests());

describe("eBay provider", () => {
  it("searches the MPN first, in the CPU category, new + Buy It Now + US, cheapest total wins", async () => {
    const eb = fakeEbay({ "100-100000910WOF": [listing("AMD Ryzen 7 7800X3D 8-Core Processor", 320, 0, "111111111111"), listing("AMD Ryzen 7 7800X3D Desktop Processor", 300, 9.99, "222222222222"), listing("AMD Ryzen 7 7700X Processor", 200)] });
    const r = await lookupPart(ENV, cpu, eb.fetcher, new Date("2026-12-18T10:30:00Z"));
    expect(r.how).toBe("mpn");
    expect(r.calls).toBe(1);
    expect(r.quote).toMatchObject({ amount: 309.99, price: 300, shipping: 9.99, url: "https://www.ebay.com/itm/222222222222", at: "2026-12-18T10:30:00.000Z", source: "eBay listing", live: true });
    const u = new URL(eb.searches()[0].url);
    expect(u.searchParams.get("category_ids")).toBe("164");
    expect(u.searchParams.get("filter")).toContain("conditionIds:{1000}");
    expect(u.searchParams.get("filter")).toContain("buyingOptions:{FIXED_PRICE}");
    expect(u.searchParams.get("filter")).toContain("itemLocationCountry:US");
    expect(JSON.stringify(r.quote)).not.toMatch(/someone|skw|amdata/); // no seller ids, no tracking params
  });
  it("falls back to a keyword search when the MPN finds nothing valid", async () => {
    const gpu = INDEX["asrock-intel-arc-b570-challenger-10gb-oc"];
    const eb = fakeEbay({ "ASRock b570 challenger 10GB": [listing("ASRock Intel Arc B570 Challenger OC 10GB GDDR6", 239)] });
    const r = await lookupPart(ENV, gpu, eb.fetcher);
    expect(eb.searches().map((c) => new URL(c.url).searchParams.get("q"))).toEqual(["B570 CL 10GO", "ASRock b570 challenger 10GB"]);
    expect(r).toMatchObject({ how: "keywords", calls: 2 });
    expect(r.quote.amount).toBe(239);
  });
  it("shows nothing when the only match is far from our retailer price", async () => {
    const eb = fakeEbay({ "100-100000910WOF": [listing("AMD Ryzen 7 7800X3D 8-Core Processor", 99)] });
    const r = await lookupPart(ENV, cpu, eb.fetcher);
    expect(r.quote).toBeNull();
    expect(r.implausible.total).toBe(99);
  });
  it("gets one token and reuses it; the keys go only to eBay's token endpoint, as Basic auth", async () => {
    const eb = fakeEbay({});
    await ebayBrowseQuotes(ENV, [INDEX["amd-ryzen-7-7700x"], INDEX["amd-ryzen-5-7600x"]], { fetcher: eb.fetcher });
    const tokenCalls = eb.calls.filter((c) => c.url.includes("/oauth2/token"));
    expect(tokenCalls).toHaveLength(1);
    expect((tokenCalls[0].init!.headers as Record<string, string>).authorization).toBe("Basic " + btoa("client-id-123:secret-456"));
    for (const c of eb.searches()) expect(JSON.stringify(c)).not.toMatch(/secret-456|client-id-123/);
  });
  it("caches answers (including 'no match') for 6 hours, so a second request makes no calls", async () => {
    const eb = fakeEbay({ "100-100000910WOF": [listing("AMD Ryzen 7 7800X3D 8-Core Processor", 320)] });
    const first = await ebayBrowseQuotes(ENV, [cpu, INDEX["amd-ryzen-7-7700x"]], { fetcher: eb.fetcher });
    expect(first.calls).toBe(3); // 7800X3D by MPN; 7700X by MPN then keywords (nothing found)
    const n = eb.calls.length;
    const second = await ebayBrowseQuotes(ENV, [cpu, INDEX["amd-ryzen-7-7700x"]], { fetcher: eb.fetcher });
    expect(eb.calls.length).toBe(n);
    expect(second).toMatchObject({ calls: 0, cached: 2 });
    expect(second.quotes[cpu.id].amount).toBe(320);
    expect(second.quotes["amd-ryzen-7-7700x"]).toBeNull();
    expect(await cacheGet(ENV, cpu.id, Date.now() + (CACHE_SECONDS + 60) * 1000)).toBeNull(); // expired after 6 h
  });
  it("uses a KV namespace when one is bound", async () => {
    const store = new Map<string, string>();
    const kv = { get: async (k: string) => (store.has(k) ? JSON.parse(store.get(k)!) : null), put: async (k: string, v: string) => void store.set(k, v) };
    const eb = fakeEbay({ "100-100000910WOF": [listing("AMD Ryzen 7 7800X3D 8-Core Processor", 320)] });
    await ebayBrowseQuotes({ ...ENV, EBAY_CACHE: kv }, [cpu], { fetcher: eb.fetcher });
    expect([...store.keys()]).toEqual([`ebay:v3:${cpu.id}`]);
    _resetForTests(); // a new isolate: memory is empty, KV still has it
    const again = await ebayBrowseQuotes({ ...ENV, EBAY_CACHE: kv }, [cpu], { fetcher: eb.fetcher });
    expect(again).toMatchObject({ calls: 0, cached: 1 });
  });
  it("looks up at most 10 uncached parts per request; the rest are pending", async () => {
    const eb = fakeEbay({});
    const parts = Object.values(INDEX).slice(0, 15);
    const r = await ebayBrowseQuotes(ENV, parts, { fetcher: eb.fetcher });
    expect(r.pending).toHaveLength(15 - MAX_LOOKUPS_PER_REQUEST);
    expect(eb.searches().length).toBeLessThanOrEqual(2 * MAX_LOOKUPS_PER_REQUEST);
  });
  it("the endpoint caps ids, skips unknown ones and never echoes errors", async () => {
    const eb = fakeEbay({});
    vi.stubGlobal("fetch", eb.fetcher);
    try {
      const ids = Object.keys(INDEX).slice(0, 20).concat("not-a-part");
      const res: Response = await onRequestGet({ request: new Request(`https://x.test/api/prices?ids=${ids.join(",")}`), env: ENV });
      const body = await res.json();
      expect(body.source).toBe("ebay-browse");
      expect(Object.keys(body.quotes)).toHaveLength(12);
      expect(JSON.stringify(body)).not.toMatch(/secret|client-id|tok-abc/);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe("eBay provider when things go wrong", () => {
  const two = [cpu, INDEX["amd-ryzen-7-7700x"]];
  it("every call to eBay has a time limit", async () => {
    const eb = fakeEbay({});
    await ebayBrowseQuotes(ENV, [cpu], { fetcher: eb.fetcher });
    expect(eb.calls.length).toBeGreaterThan(1);
    for (const c of eb.calls) expect(c.init!.signal, c.url).toBeInstanceOf(AbortSignal);
  });
  it("stops starting lookups after the deadline; the rest are pending, not 'no match'", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      const eb = fakeEbay({});
      const slow = async (url: string, init?: RequestInit) => {
        vi.setSystemTime(Date.now() + DEADLINE_MS / 2);
        return eb.fetcher(url, init);
      };
      const parts = Object.values(INDEX).slice(0, 8);
      const r = await ebayBrowseQuotes(ENV, parts, { fetcher: slow });
      expect(r.pending).toEqual(parts.slice(2).map((p) => p.id));
      for (const id of r.pending) expect(r.quotes).not.toHaveProperty(id);
    } finally {
      vi.useRealTimers();
    }
  });
  it("refused keys: one try, then a pause, then it tries again", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      const f = vi.fn(async () => new Response("{}", { status: 401 }));
      const r = await ebayBrowseQuotes(ENV, two, { fetcher: f });
      expect(r.quotes).toEqual({ [two[0].id]: null, [two[1].id]: null });
      expect(f).toHaveBeenCalledTimes(1);
      await ebayBrowseQuotes(ENV, two, { fetcher: f });
      expect(f).toHaveBeenCalledTimes(1);
      vi.setSystemTime(Date.now() + PAUSE_TOKEN_MS + 1);
      await ebayBrowseQuotes(ENV, two, { fetcher: f });
      expect(f).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });
  it("'too many requests' stops all searches for a while, and nothing from it is cached", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      let busy = true;
      const eb = fakeEbay({ "100-100000910WOF": [listing("AMD Ryzen 7 7800X3D 8-Core Processor", 320)] });
      const f = vi.fn(async (url: string, init?: RequestInit) => (busy && url.includes("/item_summary/") ? new Response("", { status: 429 }) : eb.fetcher(url, init)));
      expect((await ebayBrowseQuotes(ENV, [cpu], { fetcher: f })).quotes[cpu.id]).toBeNull();
      const n = f.mock.calls.length;
      busy = false;
      expect((await ebayBrowseQuotes(ENV, [cpu], { fetcher: f })).quotes[cpu.id]).toBeNull();
      expect(f.mock.calls.length).toBe(n);
      vi.setSystemTime(Date.now() + PAUSE_LIMIT_MS + 1);
      expect((await ebayBrowseQuotes(ENV, [cpu], { fetcher: f })).quotes[cpu.id].amount).toBe(320);
    } finally {
      vi.useRealTimers();
    }
  });
  it("names every object has, like 'constructor', are not parts", async () => {
    const eb = fakeEbay({});
    vi.stubGlobal("fetch", eb.fetcher);
    try {
      const res: Response = await onRequestGet({ request: new Request("https://x.test/api/prices?ids=constructor,valueof,__proto__,../x"), env: ENV });
      expect((await res.json()).pending).toEqual([]);
      expect(eb.calls).toHaveLength(0);
    } finally {
      vi.unstubAllGlobals();
    }
  });
  it("one visitor gets a limited number of requests a minute; others are not affected", async () => {
    const t = Date.now();
    for (let i = 0; i < MAX_PER_MINUTE; i++) expect(tooMany("203.0.113.7", t)).toBe(false);
    expect(tooMany("203.0.113.7", t)).toBe(true);
    expect(tooMany("203.0.113.8", t)).toBe(false);
    expect(tooMany("203.0.113.7", t + 60_001)).toBe(false);
    expect(tooMany(null, t)).toBe(false);
    for (let i = 0; i <= MAX_PER_MINUTE; i++) tooMany("203.0.113.9");
    const res: Response = await onRequestGet({ request: new Request("https://x.test/api/prices?ids=" + cpu.id, { headers: { "cf-connecting-ip": "203.0.113.9" } }), env: ENV });
    expect(res.status).toBe(429);
    expect(res.headers.get("retry-after")).toBe("60");
    expect(await res.text()).not.toContain("203.0.113.9");
  });
});
