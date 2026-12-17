/**
 * eBay Browse API provider: STUB, no keys configured, never called in v1.
 *
 * When Joani has an eBay developer keyset (and an eBay Partner Network account for tracked links), add these as
 * encrypted environment variables on the Cloudflare Pages project, never in code:
 *   EBAY_CLIENT_ID, EBAY_CLIENT_SECRET   (production keyset)
 *   EBAY_MARKETPLACE = "EBAY_US"
 * Plan (research/holorig/docs/live-prices-options.md, section 1.2):
 *   1. POST https://api.ebay.com/identity/v1/oauth2/token (client_credentials, scope https://api.ebay.com/oauth/api_scope)
 *   2. GET  https://api.ebay.com/buy/browse/v1/item_summary/search?q=<part name>&filter=conditions:{NEW},buyingOptions:{FIXED_PRICE}
 *   3. Take the lowest new, Buy-It-Now price; label it "eBay listing price", with the time it was fetched.
 *   4. Cache short (e.g. 15 min) and respect the API License Agreement (no derived average prices).
 * Open questions (unverified): whether production Browse access needs the extra "Buy API" licence approval.
 */
export class EbayNotConfigured extends Error {
  constructor() {
    super("eBay Browse API keys are not configured");
    this.name = "EbayNotConfigured";
  }
}

export function ebayConfigured(env) {
  return !!(env && env.EBAY_CLIENT_ID && env.EBAY_CLIENT_SECRET);
}

/**
 * Would return { [partId]: { amount, currency, checked, source: "eBay listing", live: true } | null }.
 * Stub: throws EbayNotConfigured without keys, and stays unimplemented until keys and the licence question are
 * settled, so it can never produce a made-up price.
 */
export async function ebayBrowseQuotes(env, _items, _currency) {
  if (!ebayConfigured(env)) throw new EbayNotConfigured();
  throw new Error("eBay Browse provider not implemented yet: see the plan at the top of functions/_lib/ebay-browse.js");
}
