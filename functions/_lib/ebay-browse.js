/**
 * eBay Browse API provider (server-side only: Cloudflare Pages Function and local scripts).
 *
 * Keys come only from the environment: EBAY_CLIENT_ID, EBAY_CLIENT_SECRET (encrypted Pages secrets in production,
 * a git-ignored .env locally). They are never logged, returned or sent anywhere but eBay's token endpoint.
 *
 * Per part (at most 2 Browse calls):
 *   1. search the part's MPN in its eBay category, new (conditionIds 1000), Buy It Now, located in the US;
 *   2. if nothing passes the strict title matcher (ebay-match.js), search brand + model words + key spec.
 * The lowest valid total (item + shipping) wins, and only if it's within PRICE_BAND of our retailer price.
 * Results (including "no match") are cached for 6 hours: eBay's API License Agreement (s. 2.b(c)) allows displayed
 * item listing information to be at most 6 hours older than eBay's own page (DECISIONS 66).
 */
import { EBAY_CATEGORY, keywordQuery, mainMpn, pickBest, plausible } from "./ebay-match.js";

export const CACHE_SECONDS = 6 * 3600;
/** Uncached parts looked up per request; the rest come back as `pending` (the client asks again once). */
export const MAX_LOOKUPS_PER_REQUEST = 10;
/** Soft cap per isolate per UTC day, far below eBay's 5,000 Browse calls/day. */
export const MAX_CALLS_PER_ISOLATE_DAY = 1500;

/** One slow answer from eBay must not hold up the visitor's request. */
export const CALL_TIMEOUT_MS = 5000;
/** No new lookups start after this long; the parts not reached come back as `pending`. */
export const DEADLINE_MS = 12_000;
/** How long we leave eBay alone after it refused the keys (or didn't answer), and after "too many requests". */
export const PAUSE_TOKEN_MS = 60_000;
export const PAUSE_LIMIT_MS = 10 * 60_000;

const TOKEN_URL = "https://api.ebay.com/identity/v1/oauth2/token";
const SEARCH_URL = "https://api.ebay.com/buy/browse/v1/item_summary/search";

export class EbayNotConfigured extends Error {
  constructor() {
    super("eBay Browse API keys are not configured");
    this.name = "EbayNotConfigured";
  }
}

export function ebayConfigured(env) {
  return !!(env && env.EBAY_CLIENT_ID && env.EBAY_CLIENT_SECRET);
}

// ------------------------------------------------------------------ token (kept in isolate memory)
let token = null; // { value, exp }
let tokenInFlight = null;
const memory = new Map(); // id -> { quote, at }
const usage = { day: "", calls: 0 };
let pausedUntil = 0;
const paused = () => Date.now() < pausedUntil;
const pause = (ms) => (pausedUntil = Math.max(pausedUntil, Date.now() + ms));

export function _resetForTests() {
  token = null;
  tokenInFlight = null;
  memory.clear();
  pausedUntil = 0;
  usage.day = "";
  usage.calls = 0;
}

const b64 = (s) => (typeof btoa === "function" ? btoa(s) : Buffer.from(s).toString("base64"));

function getToken(env, fetcher) {
  if (token && token.exp - Date.now() > 5 * 60_000) return Promise.resolve(token.value);
  // parallel lookups share one token request
  tokenInFlight ??= fetchToken(env, fetcher).finally(() => (tokenInFlight = null));
  return tokenInFlight;
}

async function fetchToken(env, fetcher) {
  try {
    return await requestToken(env, fetcher);
  } catch (e) {
    pause(PAUSE_TOKEN_MS);
    throw e;
  }
}

async function requestToken(env, fetcher) {
  const res = await fetcher(TOKEN_URL, {
    method: "POST",
    signal: AbortSignal.timeout(CALL_TIMEOUT_MS),
    headers: { "content-type": "application/x-www-form-urlencoded", authorization: "Basic " + b64(`${env.EBAY_CLIENT_ID}:${env.EBAY_CLIENT_SECRET}`) },
    body: "grant_type=client_credentials&scope=" + encodeURIComponent("https://api.ebay.com/oauth/api_scope"),
  });
  if (!res.ok) throw new Error(`eBay token request failed: HTTP ${res.status}`);
  const body = await res.json();
  if (!body.access_token) throw new Error("eBay token response had no access_token");
  token = { value: body.access_token, exp: Date.now() + Number(body.expires_in || 7200) * 1000 };
  return token.value;
}

// ------------------------------------------------------------------ call budget
function spend(n = 1) {
  const day = new Date().toISOString().slice(0, 10);
  if (usage.day !== day) Object.assign(usage, { day, calls: 0 });
  if (usage.calls + n > MAX_CALLS_PER_ISOLATE_DAY) throw new Error("daily eBay call budget reached");
  usage.calls += n;
}
export const callsToday = () => usage.calls;

/** One Browse search; returns item summaries. */
export async function search(env, q, categoryId, fetcher = fetch) {
  if (paused()) throw new Error("eBay calls are paused");
  const tok = await getToken(env, fetcher);
  spend();
  const u = new URL(SEARCH_URL);
  u.searchParams.set("q", q.slice(0, 100));
  if (categoryId) u.searchParams.set("category_ids", categoryId);
  u.searchParams.set("filter", "conditionIds:{1000},buyingOptions:{FIXED_PRICE},itemLocationCountry:US,deliveryCountry:US,priceCurrency:USD");
  u.searchParams.set("sort", "price");
  u.searchParams.set("limit", "50");
  const res = await fetcher(u.toString(), {
    signal: AbortSignal.timeout(CALL_TIMEOUT_MS),
    headers: {
      authorization: `Bearer ${tok}`,
      "X-EBAY-C-MARKETPLACE-ID": "EBAY_US",
      "X-EBAY-C-ENDUSERCTX": "contextualLocation=country%3DUS",
      accept: "application/json",
    },
  });
  if (res.status === 401) token = null;
  if (res.status === 429) pause(PAUSE_LIMIT_MS);
  if (!res.ok) throw new Error(`eBay search failed: HTTP ${res.status}`);
  const body = await res.json();
  return body.itemSummaries || [];
}

/**
 * Look one part up. Returns { quote, calls, how, rejected, implausible? }; quote is null without a confident match.
 * `part` needs id, category, brand, model, specs, price_usd.
 */
export async function lookupPart(env, part, fetcher = fetch, now = new Date()) {
  const cat = EBAY_CATEGORY[part.category];
  const rejected = [];
  let calls = 0;
  const attempts = [];
  const mpn = mainMpn(part);
  if (mpn) attempts.push({ q: mpn, byMpn: true, how: "mpn" });
  attempts.push({ q: keywordQuery(part), byMpn: false, how: "keywords" });
  for (const a of attempts) {
    const items = await search(env, a.q, cat, fetcher);
    calls++;
    const { best, rejected: r } = pickBest(part, items, { byMpn: a.byMpn });
    rejected.push(...r);
    if (!best) continue;
    if (!plausible(best.total, part.price_usd)) return { quote: null, calls, how: a.how, rejected, implausible: best };
    return {
      quote: {
        amount: best.total,
        price: best.price,
        shipping: best.shipping,
        currency: "USD",
        url: best.url,
        title: best.title,
        checked: now.toISOString().slice(0, 10),
        at: now.toISOString(),
        source: "eBay listing",
        live: true,
      },
      calls,
      how: a.how,
      rejected,
    };
  }
  return { quote: null, calls, how: "none", rejected };
}

// ------------------------------------------------------------------ cache: isolate memory, then KV (if bound), then the Cache API
const cacheKey = (id) => `https://holorig-cache.internal/ebay/v3/${id}`;
const fresh = (entry, nowMs) => !!entry && typeof entry.at === "string" && nowMs - Date.parse(entry.at) < CACHE_SECONDS * 1000;

export async function cacheGet(env, id, nowMs = Date.now()) {
  const m = memory.get(id);
  if (fresh(m, nowMs)) return { ...m, layer: "memory" };
  try {
    if (env?.EBAY_CACHE) {
      const v = await env.EBAY_CACHE.get(`ebay:v3:${id}`, "json");
      if (fresh(v, nowMs)) return memory.set(id, v), { ...v, layer: "kv" };
    }
    if (typeof caches !== "undefined" && caches.default) {
      const r = await caches.default.match(cacheKey(id));
      if (r) {
        const v = await r.json();
        if (fresh(v, nowMs)) return memory.set(id, v), { ...v, layer: "cache" };
      }
    }
  } catch {
    // a cache miss, not an error
  }
  return null;
}

export async function cachePut(env, id, entry, waitUntil) {
  memory.set(id, entry);
  const body = JSON.stringify(entry);
  const jobs = [];
  try {
    if (env?.EBAY_CACHE) jobs.push(env.EBAY_CACHE.put(`ebay:v3:${id}`, body, { expirationTtl: CACHE_SECONDS }));
    if (typeof caches !== "undefined" && caches.default) {
      jobs.push(caches.default.put(cacheKey(id), new Response(body, { headers: { "content-type": "application/json", "cache-control": `max-age=${CACHE_SECONDS}` } })));
    }
  } catch {
    // memory still has it
  }
  const all = Promise.allSettled(jobs);
  if (waitUntil) waitUntil(all);
  else await all;
}

/**
 * Quotes for many parts: cached ones straight away, then up to MAX_LOOKUPS_PER_REQUEST uncached ones (2 at a time),
 * for at most about DEADLINE_MS. While eBay calls are paused the uncached ones are null, not pending: asking again won't help.
 * Returns { quotes: {id: quote|null}, pending: [ids not looked up yet], calls, cached }.
 */
export async function ebayBrowseQuotes(env, parts, { fetcher = fetch, waitUntil, now = () => new Date() } = {}) {
  if (!ebayConfigured(env)) throw new EbayNotConfigured();
  const quotes = {};
  const todo = [];
  let cached = 0;
  for (const p of parts) {
    const c = await cacheGet(env, p.id);
    if (c) {
      quotes[p.id] = c.quote;
      cached++;
    } else todo.push(p);
  }
  const doNow = todo.slice(0, MAX_LOOKUPS_PER_REQUEST);
  const pending = todo.slice(MAX_LOOKUPS_PER_REQUEST).map((p) => p.id);
  let calls = 0;
  const started = Date.now();
  for (let i = 0; i < doNow.length; i += 2) {
    if (Date.now() - started > DEADLINE_MS) {
      pending.unshift(...doNow.slice(i).map((p) => p.id));
      break;
    }
    await Promise.all(
      doNow.slice(i, i + 2).map(async (p) => {
        try {
          const t = now();
          const r = await lookupPart(env, p, fetcher, t);
          calls += r.calls;
          quotes[p.id] = r.quote;
          await cachePut(env, p.id, { quote: r.quote, at: t.toISOString() }, waitUntil);
        } catch {
          quotes[p.id] = null; // not cached: tried again on a later request
        }
      }),
    );
  }
  return { quotes, pending, calls, cached };
}
