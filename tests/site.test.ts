/**
 * Every generated page, read the way a visitor or a search engine gets it: once with today's prices and once long after they
 * have run out. scripts/content/all.ts makes them; the hand-written pages (/, about, credits, privacy) are only link targets.
 */
import { existsSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { allPages, type Page } from "../scripts/content/all";
import { cat } from "../scripts/content/kit";
import { setPriceToday } from "../src/logic/prices";

const NEWEST = cat.all().map((p) => p.price_checked ?? "").sort().at(-1)!;
const HAND_MADE = new Set(["/", "/builder/", "/about/", "/credits/", "/privacy/"]);
/** Budgets, not prices: they may stand anywhere without a date. */
const BUDGET = new Set(["$800", "$900", "$1,000", "$1,200", "$1,500", "$2,000", "$2,500"]);

let now: Page[] = [], later: Page[] = [];
beforeAll(() => {
  setPriceToday(NEWEST);
  now = allPages();
  setPriceToday("2027-06-01");
  later = allPages();
}, 240_000);
afterAll(() => setPriceToday(null));

const VOID = new Set(["meta", "link", "img", "br", "input", "source", "hr"]);
/** The page's text, split into what stands inside something with a date (data-checked) and what doesn't. */
const seen = new Map<string, { dated: string; undated: string; text: string }>();
function read(html: string): { dated: string; undated: string; text: string } {
  const old = seen.get(html);
  if (old) return old;
  const body = html.slice(html.indexOf("<main"), html.indexOf("</main>")).replace(/<(script|style)\b[^]*?<\/\1>/g, "");
  let dated = "", undated = "";
  const stack: boolean[] = [];
  for (const m of body.matchAll(/<(\/?)([a-zA-Z0-9]+)([^>]*)>|([^<]+)/g)) {
    if (m[4]) { if (stack.at(-1)) dated += `${m[4]} `; else undated += `${m[4]} `; continue; }
    if (m[1]) stack.pop();
    else if (!VOID.has(m[2].toLowerCase()) && !m[3].endsWith("/")) stack.push(!!stack.at(-1) || /data-checked="\d{4}-\d\d-\d\d"/.test(m[3]));
  }
  const r = { dated, undated, text: dated + undated };
  seen.set(html, r);
  return r;
}
const lds = (p: Page) => [...p.html.matchAll(/<script type="application\/ld\+json"[^>]*>([^]*?)<\/script>/g)].map((m) => JSON.parse(m[1]) as Record<string, unknown>);
const meta = (p: Page) => ({ title: /<title>([^<]*)</.exec(p.html)![1].replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&quot;/g, '"'), description: /<meta name="description" content="([^"]*)"/.exec(p.html)![1].replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&quot;/g, '"') });
/** All the pages that break a rule, in one message: with 400 pages the first one alone doesn't help. */
const none = (l: string[]) => expect(l.slice(0, 12), `${l.length} in all`).toEqual([]);

describe("every page", { timeout: 60_000 }, () => {
  it("has its own address, title and description, short enough for a search result", () => {
    const open = now.filter((p) => !p.noindex), used = new Map<string, string>(), bad: string[] = [];
    expect(new Set(now.map((p) => p.path)).size).toBe(now.length);
    for (const p of open) {
      const { title, description } = meta(p);
      if (title.length > 60) bad.push(`${p.path} title ${title.length}: ${title}`);
      if (description.length < 70 || description.length > 160) bad.push(`${p.path} description ${description.length}: ${description}`);
      for (const t of [title, description]) { if (used.has(t)) bad.push(`${p.path} repeats ${used.get(t)}: ${t}`); used.set(t, p.path); }
    }
    none(bad);
  });
  it("has one heading, pictures with sizes, and at most 60 KB of HTML", () => {
    const bad: string[] = [];
    for (const p of now) {
      if (p.html.split("<h1").length !== 2) bad.push(`${p.path}: h1`);
      for (const [img] of p.html.matchAll(/<img [^>]*>/g)) if (!/ width="\d+"/.test(img) || !/ height="\d+"/.test(img) || !/ alt="/.test(img)) bad.push(`${p.path}: ${img}`);
      if (Buffer.byteLength(p.html) > 60 * 1024) bad.push(`${p.path}: ${Math.round(Buffer.byteLength(p.html) / 1024)} KB`);
    }
    none(bad);
  });
  it("opens and closes its blocks in order, now and when the prices are gone", () => {
    const bad: string[] = [];
    for (const p of [...now, ...later]) {
      const stack: string[] = [], body = p.html.slice(p.html.indexOf("<main"), p.html.indexOf("</main>") + 7).replace(/<(script|style|svg)\b[^]*?<\/\1>/g, "");
      for (const [, end, tag] of body.matchAll(/<(\/?)(main|div|section|figure|table|tbody|thead|ul|ol|form|details|nav|p|h1|h2|h3)\b[^>]*>/g)) {
        if (!end) stack.push(tag);
        else if (stack.pop() !== tag) { bad.push(`${p.path}: </${tag}>`); break; }
      }
    }
    none(bad);
  });
  it("shows only pictures we have, on the page and when it is shared", () => {
    const bad: string[] = [];
    for (const p of now) {
      const files = [...p.html.matchAll(/<(?:img|source)[^>]* src(?:set)?="(\/[^" ?]+)/g)].map((m) => m[1]), og = /property="og:image" content="(?:%SITE_URL%|https?:\/\/[^/"]+)(\/[^"?]+)/.exec(p.html)?.[1];
      if (!og) bad.push(`${p.path}: no share picture`);
      for (const f of [...files, ...(og ? [og] : [])]) if (!existsSync(`public${f}`)) bad.push(`${p.path}: ${f}`);
    }
    none(bad);
  });
  it("links only to pages that exist, and never from a page in search results to one that isn't", () => {
    const by = new Map(now.map((p) => [p.path, p])), bad: string[] = [];
    for (const p of now) for (const [, href] of p.html.matchAll(/ href="(\/[^"]*)"/g)) {
      const path = href.replace(/[?#].*$/, "");
      if (/\.\w+$/.test(path) && path !== "/404.html") { if (!existsSync(`public${path}`)) bad.push(`${p.path} -> ${href}`); continue; }
      const to = by.get(path);
      if (!to && !HAND_MADE.has(path)) bad.push(`${p.path} -> ${href}`);
      if (to?.noindex && !p.noindex) bad.push(`${p.path} -> ${href} (noindex)`);
    }
    none([...new Set(bad)]);
  });
  it("has data for search engines that can be read, with breadcrumbs below the top pages", () => {
    const top = new Set(["/parts/", "/guides/", "/builds/", "/404.html"]), bad: string[] = [];
    for (const p of now) {
      const l = lds(p);
      if (!top.has(p.path) && !l.some((x) => x["@type"] === "BreadcrumbList")) bad.push(`${p.path}: no breadcrumbs`);
      if (/undefined|NaN|\bnull\b/.test(JSON.stringify(l))) bad.push(`${p.path}: ${/.{30}(undefined|NaN|\bnull\b).{10}/.exec(JSON.stringify(l))?.[0]}`);
    }
    none(bad);
  });
  it("never shows a hole in the data as text", () => {
    const bad: string[] = [];
    for (const p of [...now, ...later]) for (const t of [read(p.html).text, (p.html.slice(p.html.indexOf("<main")).match(/ (alt|aria-label|title|href|src)="[^"]*"/g) ?? []).join(" ")]) {
      const at = t.search(/\bundefined\b|\bNaN\b|\bnull\b|\[object|Infinity|\$\{/);
      if (at >= 0) bad.push(`${p.path}: ${t.slice(Math.max(0, at - 40), at + 30)}`);
    }
    none(bad);
  });
  it("shows no price without the date it was read on", () => {
    const bad: string[] = [];
    for (const p of now) for (const [amount] of read(p.html).undated.matchAll(/\$\d[\d,]*(\.\d\d)?/g)) if (!BUDGET.has(amount)) bad.push(`${p.path}: ${amount}`);
    none(bad);
  });
});

describe("after the prices have run out", { timeout: 60_000 }, () => {
  it("no page shows an amount, or offers one to search engines", () => {
    const bad: string[] = [];
    for (const p of later) {
      for (const [amount] of read(p.html).text.matchAll(/\$\d[\d,]*(\.\d\d)?/g)) if (!BUDGET.has(amount)) bad.push(`${p.path}: ${amount}`);
      if (/"@type":"(Offer|AggregateOffer)"/.test(p.html)) bad.push(`${p.path}: Offer`);
    }
    none(bad);
  });
  it("no list still calls itself cheapest first, and no part the cheapest", () => {
    none(later.filter((p) => /cheapest (first|in stock|of that|tower)/i.test(read(p.html.replace(/<form[^]*?<\/form>/g, "")).text)).map((p) => p.path));
  });
  it("the same pages are there, each with its heading and its parts", () => {
    expect(later.map((p) => p.path)).toEqual(now.map((p) => p.path));
    for (const p of later) expect(read(p.html).text.length, p.path).toBeGreaterThan(p.path === "/404.html" ? 40 : 300);
  });
});
