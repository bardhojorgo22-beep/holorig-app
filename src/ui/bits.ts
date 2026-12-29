/** Small pieces of HTML the parts list, the picker and the part panel share: prices, chips, fit bars. */
import type { Evaluation } from "../logic/compat";
import { defaultPriceProvider as prices, formatDate, formatMoney, inStock, lastSeenText, NO_PRICE } from "../logic/prices";
import { currentShop } from "../logic/shop";
import { speedOf } from "../logic/speed";
import type { Part } from "../logic/types";
import { specChips } from "./describe";
import { esc, term } from "./dom";
import { S } from "./state";

const SHOP = currentShop();

export const OOS = `<span class="chip oos">Out of stock</span>`;
/** Discontinued / marketplace-only parts have no price on purpose. */
const goneText = (p: Part) => (p.discontinued_reason === "marketplace-only" ? "Marketplace only" : "No longer sold");
/** In place of a price we don't have. Never an old number. */
export const noPrice = (p: Part, tag = "span"): string => `<${tag} class="price soon${p.discontinued ? " gone" : ""}">${p.discontinued ? goneText(p) : NO_PRICE}</${tag}>`;

export function priceHtml(p: Part, qty = 1): string {
  const q = prices.quote(p, "USD");
  if (!q) { const old = SHOP ? null : lastSeenText(p); return `${noPrice(p)}${old ? `<span class="date seen">${esc(old)}</span>` : ""}`; }
  return `<span class="price">${formatMoney(q.amount * qty)}</span><span class="date">${inStock(p) ? "" : OOS}${SHOP ? "" : `${esc(formatDate(q.checked))} · ${esc(q.source)}`}</span>`;
}

/** How fast it is, in a few words, when a published test covers it. */
export const speedChip = (p: Part): string => { const s = speedOf(p); return s ? `<span class="chip speed">${esc(s.short)}</span>` : ""; };
/** In a list to choose from, "6 cores" says more to most people than "6C/12T" (the part's panel has both numbers). */
const plain = (t: string) => t.replace(/^(\d+)C\/\d+T$/, "$1 cores");
/** Boards: whether there is Wi-Fi is what people ask first, so a board without it says so too. */
const wifiChip = (p: Part): string => (p.category !== "motherboard" ? "" : `<span class="chip${(p as Part<"motherboard">).specs.wifi ? " wifi" : ""}">${(p as Part<"motherboard">).specs.wifi ? "Wi-Fi" : "No Wi-Fi"}</span>`);
export const chipsHtml = (p: Part): string => specChips(p).filter((c) => !/^(no )?wi-?fi/i.test(c.text)).map((c) => `<span class="chip">${term(plain(c.text), c.term)}</span>`).join("") + wifiChip(p);

/** One fit bar ("Graphics card length · 135 mm spare", 199 / 335 mm): the sidebar and the part panel share it. */
export function clearanceLi(c: Evaluation["clearances"][number]): string {
  const cls = c.spare < 0 ? "bad" : (c.unit === "mm" && c.spare < 10) ? "tight" : "ok";
  const txt = c.spare < 0 ? `too big by ${Math.round(-c.spare * 10) / 10} ${c.unit}` : `${Math.round(c.spare * 10) / 10} ${c.unit} spare`;
  const pct = Math.max(4, Math.min(100, (c.value / c.limit) * 100));
  return `<li class="${cls}"><div class="l"><span>${esc(c.label)}</span><b>${txt}</b></div><div class="bar"><i style="width:${pct}%"></i></div><div class="d">${c.value} / ${c.limit} ${c.unit} max${c.note ? ` · ${esc(c.note)}` : ""}</div></li>`;
}

/** The power supply's load bar in the part panel. */
export function powerLi(psuW: number): string {
  const draw = S.ev.power.loadW, need = S.ev.power.recommendedW;
  const cls = draw > psuW ? "bad" : need > psuW ? "tight" : "ok";
  return `<ul class="fit-list"><li class="${cls}"><div class="l"><span>${term("Estimated load", "draw", true)}</span><b>${psuW - draw >= 0 ? `${psuW - draw} W spare` : `over by ${draw - psuW} W`}</b></div><div class="bar"><i style="width:${Math.max(4, Math.min(100, (draw / psuW) * 100))}%"></i></div><div class="d">~${draw} / ${psuW} W · recommended ${need} W+</div></li></ul>`;
}
