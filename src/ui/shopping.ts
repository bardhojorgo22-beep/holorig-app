/**
 * The shopping list: every part with the shop we read its price at, the date and the stock, a box to tick when you have
 * it (kept in this browser), what a parts list leaves out, and a version for paper. Free site only: on a shop's page you
 * send the build to that shop instead.
 */
import { buyerNotes } from "../logic/price-note";
import { partName } from "../logic/catalog";
import { HAVE_EXTRAS } from "../logic/guide-link";
import { defaultPriceProvider as prices, formatDate, formatMoney, lastSeenText, NO_PRICE, priceToday, type PriceLine, shownPrice } from "../logic/prices";
import { CATEGORY_INFO } from "./describe";
import { closeDialog, dialog, el, esc, smooth, toast } from "./dom";
import { icon } from "./icons";
import { guideLink, NOT_INCLUDED } from "./partlist";
import { copy, link } from "./sharing";
import { act, isEmpty, missing, owned, S, store, stored } from "./state";
import { budgetLine, sumOf, totalOf } from "./total";

const KEY = "holorig.got";
const readGot = (): Set<string> => { try { const v = JSON.parse(stored(KEY) || "[]"); return new Set(Array.isArray(v) ? v : []); } catch { return new Set(); } };

interface Item { key: string; line: PriceLine; name: string; buy: { store: string; url: string; exact: boolean } | null; price: string; from: string; note: string | null }

/** Two of the same drive are two things to tick. */
export function items(): Item[] {
  const n = new Map<string, number>();
  return sumOf(S.build).lines.map((line) => {
    const p = line.part, k = (n.get(p.id) ?? 0) + 1, links = prices.links(p), exact = links.find((l) => l.exact), at = line.quote;
    n.set(p.id, k);
    const stock = p.in_stock === true ? "in stock then" : p.in_stock === false ? "out of stock then" : "stock not shown";
    const buy = exact ?? links.find((l) => l.store !== "eBay") ?? null;
    return {
      key: k > 1 ? `${p.id}#${k}` : p.id, line, name: `${partName(p)}${line.qty > 1 ? ` × ${line.qty}` : ""}`,
      buy: buy && { store: buy.store, url: buy.url, exact: !!exact },
      price: line.total === null ? NO_PRICE : formatMoney(line.total),
      from: at ? `${at.source}, ${formatDate(at.checked)}, ${stock}` : p.discontinued ? "The shops we use no longer sell it new." : lastSeenText(p) ?? "Look it up in the shop.",
      // "stock not shown" says it already, on every row it's true for
      note: shownPrice(p) === null ? null : buyerNotes(p).filter((x) => !/^We couldn't see whether/.test(x)).join(" ") || null,
    };
  });
}

export function shoppingDialog(): void {
  if (isEmpty()) { toast("Your list is empty: pick a part first"); return; }
  const list = items(), got = readGot(), total = totalOf(S.build), sum = sumOf(S.build), left = missing();
  const have = new Set<string>(S.guest ? [] : (S.budget?.wishes?.have ?? []).filter((h) => (HAVE_EXTRAS as readonly string[]).includes(h)));
  const errors = S.ev.errorCount, money = budgetLine(total);
  const tick = (key: string, what: string, on: boolean) => `<label class="tick"><input type="checkbox" data-got="${esc(key)}"${on ? " checked" : ""} aria-label="I have it: ${esc(what)}"></label>`;
  const d = dialog(`<h2>Shopping list</h2>
    <div class="sl-top"><p class="sl-sum"><b>${total === null ? "No total" : formatMoney(total)}</b> <span>${total === null ? esc(`${sum.unpricedCount} of ${list.length} parts have no current price${sum.pricedCount ? `. The others come to ${formatMoney(sum.total)}` : ""}.`) : `for ${list.length} part${list.length > 1 ? "s" : ""}, before tax and shipping`}</span></p>${money ? `<p class="sl-budget">${esc(money)}</p>` : ""}</div>
    ${errors || left.length ? `<div class="sl-warn">${icon(errors ? "error" : "info")}<span>${errors ? `This build has ${errors} problem${errors > 1 ? "s" : ""}. Fix ${errors > 1 ? "them" : "it"} before you buy.` : `${left.length} part${left.length > 1 ? "s are" : " is"} still missing.`}</span><button class="btn small show" type="button">Show me</button></div>` : ""}
    <p class="fine">These are the prices we read on the date next to them. The shop's own page has today's price${list.some((i) => i.line.quote && i.line.part.in_stock === null) ? " and says if it's in stock, which we couldn't always see" : ""}. We earn nothing from these links.</p>
    <ul class="sl">${list.map((i) => `<li>${tick(i.key, i.name, got.has(i.key))}<div class="mid"><span class="cat">${esc(CATEGORY_INFO[i.line.part.category].label)}</span><b class="n">${esc(i.name)}</b><span class="d"><b class="price${i.line.total === null ? " soon" : ""}">${esc(i.price)}</b> ${esc(i.from)}</span>${i.note ? `<span class="nb">${esc(i.note)}</span>` : ""}</div>${i.buy ? `<a class="btn small buy" href="${esc(i.buy.url)}" target="_blank" rel="noopener nofollow" aria-label="${esc(`${i.buy.exact ? "Open at" : "Search at"} ${i.buy.store}: ${i.name}`)}">${i.buy.exact ? "" : "Search "}${esc(i.buy.store)} ${icon("external")}</a>` : ""}</li>`).join("")}</ul>
    <p class="sl-done" hidden>${icon("check")}<span>Everything is here.</span> <button class="btn small primary watch" type="button">Watch how it goes together</button></p>
    <h3>Not in the total</h3>
    <ul class="sl extra">${NOT_INCLUDED.map((n) => { const on = have.has(n.id); return `<li>${tick(n.id, n.name, on || got.has(n.id))}<div class="mid"><b class="n">${esc(n.name)}</b><span class="d">${on ? "You already have this." : esc(n.text)}${on ? "" : guideLink(n.guide)}</span></div></li>`; }).join("")}</ul>
    <p class="fine">Keep every box and receipt until the PC has run for a few days: returns are easier that way.</p>
    <div class="row-btns"><button class="btn close" type="button">Close</button><button class="btn copy" type="button">${icon("text")} Copy as text</button><button class="btn primary print" type="button">Print</button></div>`, "wide shopping");
  const all = () => {
    const boxes = [...d.querySelectorAll<HTMLInputElement>(".sl:not(.extra) input")];
    d.querySelector<HTMLElement>(".sl-done")!.hidden = !boxes.every((b) => b.checked) || !!left.length;
  };
  d.addEventListener("change", (e) => {
    const t = e.target as HTMLInputElement, now = readGot(), key = t.dataset.got;
    if (!key) return;
    if (t.checked) now.add(key); else now.delete(key);
    store(KEY, JSON.stringify([...now]));
    all();
  });
  all();
  d.querySelector(".show")?.addEventListener("click", () => { closeDialog(); document.querySelector("#issues")!.scrollIntoView({ behavior: smooth(), block: "start" }); });
  d.querySelector(".watch")!.addEventListener("click", () => { closeDialog(); act.watch(); });
  d.querySelector(".copy")!.addEventListener("click", (e) => void copy(asText(list, total), "List copied", e.currentTarget as HTMLElement));
  d.querySelector(".print")!.addEventListener("click", () => print(list, total));
}

function asText(list: Item[], total: number | null): string {
  return [...list.map((i) => `${CATEGORY_INFO[i.line.part.category].label}: ${i.name}\n  ${i.price}${i.line.quote ? ` (${i.from})` : ""}${i.buy ? `\n  ${i.buy.url}` : ""}`), "", total === null ? "" : `Total: ${formatMoney(total)}`, `Not included: ${NOT_INCLUDED.map((n) => n.name).join(", ")}`, `This build in 3D: ${link()}`].filter((x, k, a) => x || a[k - 1]).join("\n");
}

/** The same list on paper, with empty boxes to tick by hand. The stylesheet hides the rest of the page while printing. */
function print(list: Item[], total: number | null): void {
  document.querySelector("#offer")?.remove();
  const s = el("section", "offer list", `
    <header><div><h1>${esc(S.name || "My PC shopping list")}</h1><p>Prices as read on the dates shown. Check them in the shop.</p></div><p class="when"><b>HoloRig</b><br>${esc(formatDate(priceToday()))}</p></header>
    <table><thead><tr><th></th><th>Part</th><th>Product</th><th>Shop and date</th><th>Price</th></tr></thead>
      <tbody>${list.map((i) => `<tr><td class="bx"><i></i></td><td>${esc(CATEGORY_INFO[i.line.part.category].label)}</td><td>${esc(i.name)}${i.note ? `<br><small>${esc(i.note)}</small>` : ""}</td><td>${esc(i.from)}</td><td>${esc(i.price)}</td></tr>`).join("")}
      ${NOT_INCLUDED.map((n) => `<tr><td class="bx"><i></i></td><td>Not included</td><td colspan="3">${esc(n.name)}</td></tr>`).join("")}</tbody>
      <tfoot><tr><td colspan="4">Total for the parts${total === null ? " (some have no current price)" : ""}</td><td>${total === null ? "" : formatMoney(total)}</td></tr></tfoot></table>
    <p class="small">${esc(link())}</p>`);
  s.id = "offer";
  document.body.append(s);
  addEventListener("afterprint", () => s.remove(), { once: true });
  window.print();
}
