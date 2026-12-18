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
 * - Errors never reach the client as details: a part that failed is just null.
 */
import { ebayBrowseQuotes, ebayConfigured } from "../_lib/ebay-browse.js";
import INDEX from "../_lib/parts-index.json";

export const MAX_IDS = 12;

const json = (body, maxAge = 300) =>
  new Response(JSON.stringify(body), {
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": `public, max-age=${maxAge}`, "x-content-type-options": "nosniff" },
  });

export async function onRequestGet(context) {
  const url = new URL(context.request.url);
  const ids = [...new Set((url.searchParams.get("ids") || "").split(",").map((s) => s.trim()).filter((s) => /^[a-z0-9-]{1,120}$/.test(s)))].slice(0, MAX_IDS);
  const empty = Object.fromEntries(ids.map((id) => [id, null]));
  if (ebayConfigured(context.env)) {
    const parts = ids.map((id) => INDEX[id]).filter(Boolean);
    try {
      const { quotes, pending, calls, cached } = await ebayBrowseQuotes(context.env, parts, { waitUntil: context.waitUntil?.bind(context) });
      return json({ source: "ebay-browse", live: true, currency: "USD", quotes: { ...empty, ...quotes }, pending, calls, cached }, pending.length ? 0 : 300);
    } catch {
      // fall through: never guess a price
    }
  }
  return json({ source: "mock", live: false, currency: "USD", quotes: empty, pending: [] });
}
