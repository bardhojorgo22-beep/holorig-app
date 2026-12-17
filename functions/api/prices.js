/**
 * Cloudflare Pages Function: GET /api/prices?ids=a,b&currency=USD
 * MOCK ONLY (v1). It returns no live prices: every quote is null, with a clear "mock" flag, so nothing on the
 * site can ever show a fake "live" price. To add a real source later (eBay Browse API, Amazon PA-API), call it
 * here with keys from the Pages project's encrypted environment variables (context.env), never from the browser.
 */
export async function onRequestGet(context) {
  const url = new URL(context.request.url);
  const ids = (url.searchParams.get("ids") || "").split(",").map((s) => s.trim()).filter(Boolean).slice(0, 50);
  const currency = url.searchParams.get("currency") === "EUR" ? "EUR" : "USD";
  const quotes = Object.fromEntries(ids.map((id) => [id, null]));
  return new Response(JSON.stringify({ source: "mock", live: false, currency, quotes }), {
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=300" },
  });
}
