/** /for-shops/: paste a price list, see which parts we recognise, open your own builder. Nothing leaves the browser. */
import "../styles/base.css";
import "../styles/shops.css";
import { installMenu, esc } from "../ui/dom";
import { catalog, partName } from "../logic/catalog";
import { formatMoney } from "../logic/prices";
import { decodeList, readPriceList, suggestParts } from "../logic/pricelist";
import { CATEGORY_INFO } from "../ui/describe";
import { parseShop, TRY_KEY, type ShopCurrency } from "../logic/shop";
import { CATEGORIES } from "../logic/types";

installMenu();
const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!;
const form = $<HTMLFormElement>("#try-form"), out = $("#try-out"), list = $<HTMLTextAreaElement>("#try-list"), cur = $<HTMLSelectElement>("#try-currency");
const cat = catalog();
/** Without one of each of these there is no PC to show. A cooler can come with the CPU, a graphics card can be built in. */
const NEEDED = ["cpu", "motherboard", "ram", "storage", "psu", "case"] as const;

$("#try-example").addEventListener("click", () => {
  list.value = ($("#example-list") as HTMLElement).textContent!.trim();
  cur.value = "USD";
  form.requestSubmit();
});
$<HTMLInputElement>("#try-file").addEventListener("change", async (e) => {
  const f = (e.target as HTMLInputElement).files?.[0];
  if (!f) return;
  if (f.size > 2_000_000) { out.innerHTML = `<p class="try-bad">That file is over 2 MB. Save just the PC parts as CSV and try again.</p>`; return; }
  const bytes = new Uint8Array(await f.arrayBuffer());
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) { out.innerHTML = `<p class="try-bad">That's an Excel workbook. In Excel, choose File, Save As, and pick CSV. Or copy the columns and paste them here.</p>`; return; }
  list.value = decodeList(bytes);
});

/** Lines the shop owner has explained: "this one is that part". */
const chosen = new Map<string, string>();
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

function draw(scroll: boolean): void {
  const c = cur.value as ShopCurrency, name = $<HTMLInputElement>("#try-name").value.trim() || "My shop";
  const r = readPriceList(list.value, cat, chosen);
  const maybe = r.unmatched.slice(0, 200).map((line) => ({ line, options: suggestParts(r.names.get(line)!, cat) }));
  const ask = maybe.filter((m) => m.options.length), unknown = maybe.filter((m) => !m.options.length);
  if (!r.matched.length && !ask.length) {
    out.innerHTML = `<p class="try-bad"><b>We didn't recognise any parts.</b> Put one product per line, with its full name and its price at the end, for example: AMD Ryzen 5 9600X 199.99</p>`;
    return;
  }
  const counts = CATEGORIES.map((k) => [k, r.matched.filter((m) => m.part.category === k).length] as const);
  const missing = NEEDED.filter((k) => !counts.find(([x]) => x === k)![1]);
  const shop = parseShop({ id: "try", name, currency: c, updated: new Date().toISOString().slice(0, 10), parts: r.parts, whatsapp: $<HTMLInputElement>("#try-phone").value, lang: $<HTMLSelectElement>("#try-lang").value });
  let saved = false;
  try { localStorage.setItem(TRY_KEY, JSON.stringify(shop)); localStorage.removeItem("holorig.last.v1.try"); saved = !!shop; } catch { /* storage blocked */ }
  const phone = $<HTMLInputElement>("#try-phone").value.trim();
  out.innerHTML = `<h3>We recognised ${r.matched.length} of ${plural(r.matched.length + r.unmatched.length, "product")}</h3>
    <p class="try-counts">${counts.filter(([, n]) => n).map(([k, n]) => `<span><b>${n}</b> ${esc(CATEGORY_INFO[k].label)}</span>`).join("")}</p>
    ${ask.length ? `<div class="try-ask"><h4>Which ones are these?</h4>${ask.map((m) => `<label>${esc(m.line)}<select data-line="${esc(m.line)}"><option value="">Choose, or leave it out</option>${m.options.map((p) => `<option value="${esc(p.id)}">${esc(partName(p))}</option>`).join("")}</select></label>`).join("")}</div>` : ""}
    ${phone && shop && !shop.whatsapp ? `<p class="try-bad">That WhatsApp number doesn't look right. Start with the country code, for example 355.</p>` : ""}
    ${missing.length ? `<p class="try-bad">To make a complete PC, the list also needs: ${missing.map((k) => esc(CATEGORY_INFO[k].label.toLowerCase().replace("cpu", "CPU"))).join(", ")}.</p>`
      : saved ? `<p><a class="btn primary" href="/shop/try/">Open ${esc(name)}'s builder</a></p><p class="note">Saved in this browser only. We don't receive your list.</p>` : `<p class="try-bad">This browser blocks storage, so we can't open the builder. Try a normal (not private) window.</p>`}
    <details><summary>${plural(r.matched.length, "recognised product")}</summary><ul>${r.matched.map((m) => `<li>${esc(partName(m.part))}: ${esc(formatMoney(m.price, c))}</li>`).join("")}</ul></details>
    ${unknown.length ? `<details><summary>${unknown.length} we don't have yet</summary><p>We only show a part once we have its real measurements and specs.</p><ul>${unknown.map((m) => `<li>${esc(m.line)}</li>`).join("")}</ul></details>` : ""}`;
  if (scroll) out.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
}
form.addEventListener("submit", (e) => { e.preventDefault(); chosen.clear(); draw(true); });
out.addEventListener("change", (e) => {
  const s = e.target as HTMLSelectElement;
  if (s.dataset.line && s.value) { chosen.set(s.dataset.line, s.value); draw(false); out.querySelector<HTMLElement>(".try-ask select, a.primary")?.focus({ preventScroll: true }); }
});
