/**
 * Cloudflare Pages Function: GET /api/prices?ids=a,b&currency=USD
 * MOCK ONLY (v1). It returns no live prices: every quote is null, with a clear "mock" flag, so nothing on the
 * site can ever show a fake "live" price. The eBay Browse provider (functions/_lib/ebay-browse.js) is a stub:
 * it's tried only when its keys exist in the Pages project's encrypted environment variables (context.env),
 * never from the browser, and any failure falls back to this mock answer.
 */
import { ebayBrowseQuotes, ebayConfigured } from "../_lib/ebay-browse.js";

const json = (body) =>
  new Response(JSON.stringify(body), {
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=300" },
  });

export async function onRequestGet(context) {
  const url = new URL(context.request.url);
  const ids = (url.searchParams.get("ids") || "").split(",").map((s) => s.trim()).filter((s) => /^[a-z0-9-]{1,120}$/.test(s)).slice(0, 50);
  const currency = url.searchParams.get("currency") === "EUR" ? "EUR" : "USD";
  const empty = Object.fromEntries(ids.map((id) => [id, null]));
  if (ebayConfigured(context.env)) {
    try {
      const quotes = await ebayBrowseQuotes(context.env, ids, currency);
      return json({ source: "ebay-browse", live: true, currency, quotes: { ...empty, ...quotes } });
    } catch {
      // fall through to the mock: never guess a price
    }
  }
  return json({ source: "mock", live: false, currency, quotes: empty });
}
