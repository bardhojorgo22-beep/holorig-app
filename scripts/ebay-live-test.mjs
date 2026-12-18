#!/usr/bin/env node
/**
 * One-off check that HoloRig's eBay production keyset can use the Browse API (Job 2, step 2 in REPORT.md).
 *   npm run ebay-live-test [-- <part-id>]      default part: the cheapest in-stock graphics card in data/parts
 * Keys come ONLY from the environment (EBAY_CLIENT_ID, EBAY_CLIENT_SECRET), or from a local .env file that git
 * ignores. They are never printed, logged or written anywhere.
 * 1. Gets an application token (client credentials, scope https://api.ebay.com/oauth/api_scope).
 * 2. Runs one Browse item_summary search for the part (its MPN if on file, else brand + model), new condition,
 *    Buy It Now, located in the US, cheapest first, and prints the top 3 listings.
 * Prints eBay's exact error text when either step fails, and exits 1.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dirname, "..");

// .env (KEY=value lines; quotes optional) fills in only what the environment doesn't already have
const envFile = join(ROOT, ".env");
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, "utf8").split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
    if (m && !line.trim().startsWith("#") && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^(["'])(.*)\1$/, "$2");
  }
}
const { EBAY_CLIENT_ID: id, EBAY_CLIENT_SECRET: secret } = process.env;
if (!id || !secret) {
  console.error("EBAY_CLIENT_ID and EBAY_CLIENT_SECRET are not set. Put them in .env (see BLOCKED.md, item 4) and run again.");
  process.exit(2);
}

const gpus = JSON.parse(readFileSync(join(ROOT, "data/parts/gpu.json"), "utf8"));
const wanted = process.argv[2];
const part = wanted
  ? [...["cpu", "gpu", "motherboard", "ram", "storage", "psu", "case", "cooler", "fan"].flatMap((c) => JSON.parse(readFileSync(join(ROOT, `data/parts/${c}.json`), "utf8")))].find((p) => p.id === wanted)
  : gpus.filter((g) => g.price_usd && g.in_stock !== false).sort((a, b) => a.price_usd - b.price_usd)[0];
if (!part) {
  console.error(`No part "${wanted}" in data/parts.`);
  process.exit(2);
}

const show = async (res) => {
  const text = await res.text();
  try {
    return JSON.stringify(JSON.parse(text), null, 2);
  } catch {
    return text.slice(0, 2000);
  }
};

// 1. application access token
const tokenRes = await fetch("https://api.ebay.com/identity/v1/oauth2/token", {
  method: "POST",
  headers: { "content-type": "application/x-www-form-urlencoded", authorization: "Basic " + Buffer.from(`${id}:${secret}`).toString("base64") },
  body: new URLSearchParams({ grant_type: "client_credentials", scope: "https://api.ebay.com/oauth/api_scope" }),
});
if (!tokenRes.ok) {
  console.error(`✗ Token request failed: HTTP ${tokenRes.status}\n${await show(tokenRes)}`);
  process.exit(1);
}
const { access_token: token, expires_in } = await tokenRes.json();
console.log(`✓ Application token OK (expires in ${Math.round(expires_in / 60)} min)`);

// 2. one Browse search
const mpn = part.specs?.part_number;
const q = mpn ? String(mpn) : `${part.brand} ${part.model}`;
const url = new URL("https://api.ebay.com/buy/browse/v1/item_summary/search");
url.searchParams.set("q", q);
url.searchParams.set("filter", "conditions:{NEW},buyingOptions:{FIXED_PRICE},itemLocationCountry:US");
url.searchParams.set("sort", "price");
url.searchParams.set("limit", "10");
console.log(`  Searching for ${part.id} by ${mpn ? `MPN "${q}"` : `"${q}"`} (new, Buy It Now, US)…`);
const res = await fetch(url, { headers: { authorization: `Bearer ${token}`, "X-EBAY-C-MARKETPLACE-ID": "EBAY_US", accept: "application/json" } });
if (!res.ok) {
  console.error(`✗ Browse search failed: HTTP ${res.status}\n${await show(res)}`);
  process.exit(1);
}
const body = await res.json();
console.log(`✓ Browse API works: ${body.total ?? 0} listing(s) matched`);
for (const it of (body.itemSummaries ?? []).slice(0, 3)) console.log(`  $${it.price?.value} ${it.price?.currency} · ${it.condition} · ${it.title}\n    ${it.itemWebUrl}`);
for (const w of body.warnings ?? []) console.log(`  ! eBay warning: ${w.message ?? JSON.stringify(w)}`);
