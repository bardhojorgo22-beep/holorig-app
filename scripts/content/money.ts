/** "Where the money goes": one bar per PC, cut by kind of part, with the amounts under it. Colours: src/styles/pages.css. */
import { formatMoney, shownPrice } from "../../src/logic/prices";
import type { Category, Part } from "../../src/logic/types";
import { esc } from "./kit";

/** Fixed order and colour, so the same colour is the same kind of part on every page. */
export const GROUPS: [string, Category[]][] = [["Graphics card", ["gpu"]], ["Processor", ["cpu"]], ["Memory", ["ram"]], ["Storage", ["storage"]], ["Motherboard", ["motherboard"]], ["Case, power, cooling", ["case", "psu", "cooler", "fan"]]];
export interface Slice { name: string; usd: number; /** Whole percent of the PC. */ pct: number; n: number }
export function moneyOf(parts: Part[]): Slice[] {
  const total = parts.reduce((a, p) => a + (shownPrice(p) ?? 0), 0);
  return GROUPS.map(([name, cats], i) => { const usd = parts.filter((p) => cats.includes(p.category)).reduce((a, p) => a + (shownPrice(p) ?? 0), 0); return { name, usd, pct: Math.round((usd / total) * 100), n: i + 1 }; }).filter((s) => s.usd > 0);
}
const bar = (l: Slice[], y: number, width: number, h: number) => { const sum = l.reduce((a, s) => a + s.usd, 0); let x = 16; return l.map((s) => { const w = (s.usd / sum) * width, r = `<rect x="${x.toFixed(1)}" y="${y}" width="${Math.max(1, w - 2).toFixed(1)}" height="${h}" class="sr${s.n}"><title>${esc(s.name)}: ${formatMoney(Math.round(s.usd))}, ${s.pct}%</title></rect>`; x += w; return r; }).join(""); };

export function moneyBar(parts: Part[], caption = "Where the money goes."): string {
  const l = moneyOf(parts);
  return `<figure class="draw money"><svg viewBox="0 0 380 ${l.length * 25 + 72}" class="dw" role="img" aria-label="${esc(l.map((s) => `${s.name} ${formatMoney(Math.round(s.usd))}, ${s.pct}%`).join("; "))}">${bar(l, 14, 348, 38)}${l.map((s, i) => `<rect x="16" y="${70 + i * 25}" width="13" height="13" rx="3" class="sr${s.n}"/><text x="38" y="${81 + i * 25}">${esc(s.name)}</text><text x="316" y="${81 + i * 25}" class="dw-n" text-anchor="end">${formatMoney(Math.round(s.usd))}</text><text x="364" y="${81 + i * 25}" text-anchor="end">${s.pct}%</text>`).join("")}</svg><figcaption>${caption}</figcaption></figure>`;
}
/** Several PCs under each other, each as long as its price. */
export function moneyBars(rows: { name: string; parts: Part[] }[], caption: string): string {
  const all = rows.map((r) => ({ ...r, l: moneyOf(r.parts), sum: r.parts.reduce((a, p) => a + (shownPrice(p) ?? 0), 0) })), top = Math.max(...all.map((r) => r.sum)), y0 = rows.length * 58 + 12;
  return `<figure class="draw money"><svg viewBox="0 0 380 ${y0 + 72}" class="dw" role="img" aria-label="${esc(all.map((r) => `${r.name}, ${formatMoney(Math.round(r.sum))}: ${r.l.map((s) => `${s.name} ${s.pct}%`).join(", ")}`).join(". "))}">${all.map((r, i) => `<text x="16" y="${i * 58 + 22}" class="dw-n">${esc(r.name)}</text><text x="364" y="${i * 58 + 22}" class="dw-n" text-anchor="end">${formatMoney(Math.round(r.sum))}</text>${bar(r.l, i * 58 + 30, (348 * r.sum) / top, 24)}`).join("")}${GROUPS.map(([g], i) => `<rect x="${16 + (i % 2) * 176}" y="${y0 + Math.floor(i / 2) * 22}" width="12" height="12" rx="3" class="sr${i + 1}"/><text x="${34 + (i % 2) * 176}" y="${y0 + 11 + Math.floor(i / 2) * 22}">${g}</text>`).join("")}</svg><figcaption>${caption}</figcaption></figure>`;
}
