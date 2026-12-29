/**
 * Cloudflare Pages Function: GET /api/prices?ids=a,b
 *
 * The lowest new, Buy It Now, US eBay listing for each part (functions/_lib/ebay-browse.js), as extra information
 * next to our dated retailer price. Builds and totals never use it.
 * - Keys stay server-side (encrypted Pages secrets EBAY_CLIENT_ID / EBAY_CLIENT_SECRET); without them this returns
 *   the mock answer (every quote null), so nothing can show a made-up price.
 * - Only parts in our index (priced parts) are looked up; at most 12 ids per request, at most 10 uncached lookups;
 *   results are cached 6 hours (eBay's limit for displayed listing data). Ids not looked up yet come back in
 *   `pending` for the client to ask once more.
 * - One visitor gets at most MAX_PER_MINUTE requests a minute. Counted in this isolate's memory only, so it slows a
 *   single noisy client down; it is no shield against many (that would be a Cloudflare rate limiting rule).
 * - Errors never reach the client as details: a part that failed is just null.
 */
import { ebayBrowseQuotes, ebayConfigured } from "../_lib/ebay-browse.js";
import INDEX from "../_lib/parts-index.json";

export const MAX_IDS = 12;
export const MAX_PER_MINUTE = 60;
const MAX_VISITORS = 5000;

const visitors = new Map(); // address -> { n, until }: never logged, stored or returned
export function tooMany(address, now = Date.now()) {
  if (!address) return false;
  const v = visitors.get(address);
  if (v && now < v.until) return ++v.n > MAX_PER_MINUTE;
  if (visitors.size >= MAX_VISITORS) visitors.clear(); // bounded memory matters more than a perfect count
  visitors.set(address, { n: 1, until: now + 60_000 });
  return false;
}

const json = (body, maxAge = 300) =>
  new Response(JSON.stringify(body), {
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": `public, max-age=${maxAge}`, "x-content-type-options": "nosniff" },
  });

export async function onRequestGet(context) {
  const url = new URL(context.request.url);
  const ids = [...new Set((url.searchParams.get("ids") || "").split(",").map((s) => s.trim()).filter((s) => /^[a-z0-9-]{1,120}$/.test(s)))].slice(0, MAX_IDS);
  const empty = Object.fromEntries(ids.map((id) => [id, null]));
  if (ebayConfigured(context.env)) {
    if (tooMany(context.request.headers.get("cf-connecting-ip"))) return new Response("{}", { status: 429, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "retry-after": "60" } });
    const parts = ids.filter((id) => Object.hasOwn(INDEX, id)).map((id) => INDEX[id]); // hasOwn: "constructor" is no part
    try {
      const { quotes, pending, calls, cached } = await ebayBrowseQuotes(context.env, parts, { waitUntil: context.waitUntil?.bind(context) });
      return json({ source: "ebay-browse", live: true, currency: "USD", quotes: { ...empty, ...quotes }, pending, calls, cached }, pending.length ? 0 : 300);
    } catch {
      // fall through: never guess a price
    }
  }
  return json({ source: "mock", live: false, currency: "USD", quotes: empty, pending: [] });
}
