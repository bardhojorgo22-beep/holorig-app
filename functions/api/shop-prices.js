/**
 * Cloudflare Pages Function: GET /api/shop-prices?shop=<id>
 *
 * The price list a shop keeps in its own published Google Sheet, as CSV. The address comes from our own file
 * (functions/_lib/shop-sheets.json, written by scripts/gen-pages.ts from data/shops), never from the request, so this
 * can't be used to fetch anything else. Kept 5 minutes. Any problem is a 502 and the page keeps the last saved prices.
 */
import SHEETS from "../_lib/shop-sheets.json";

export const MAX_BYTES = 1_000_000;
export const SHEET_URL = /^https:\/\/docs\.google\.com\/spreadsheets\/d\/e\/[\w-]+\/pub\?(?:[\w=]+&)*output=csv(?:&[\w=]+)*$/;

const reply = (body, status, maxAge) =>
  new Response(body, { status, headers: { "content-type": "text/csv; charset=utf-8", "cache-control": maxAge ? `public, max-age=${maxAge}` : "no-store", "x-content-type-options": "nosniff" } });

export async function onRequestGet(context, sheets = SHEETS) {
  const id = new URL(context.request.url).searchParams.get("shop") || "";
  const sheet = Object.hasOwn(sheets, id) ? sheets[id] : null;
  if (!sheet || !SHEET_URL.test(sheet)) return reply("", 404, 0);
  try {
    const r = await fetch(sheet, { signal: AbortSignal.timeout(4000), cf: { cacheTtl: 300, cacheEverything: true } });
    // a sheet that is no longer published answers with a web page
    if (!r.ok || !(r.headers.get("content-type") || "").startsWith("text/csv")) return reply("", 502, 0);
    const text = await r.text();
    return text.length > MAX_BYTES ? reply("", 502, 0) : reply(text, 200, 300);
  } catch {
    return reply("", 502, 0);
  }
}
