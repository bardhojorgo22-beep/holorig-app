/** /for-shops/: paste a price list, see which parts we recognise, open your own builder. Nothing leaves the browser. */
import "../styles/base.css";
import "../styles/shops.css";
import { installMenu, esc } from "../ui/dom";
import { catalog, partName } from "../logic/catalog";
import { formatMoney } from "../logic/prices";
import { readPriceList } from "../logic/pricelist";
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
  list.value = await f.text();
});

form.addEventListener("submit", (e) => {
  e.preventDefault();
  const r = readPriceList(list.value, cat), c = cur.value as ShopCurrency;
  const name = $<HTMLInputElement>("#try-name").value.trim() || "My shop";
  if (!r.matched.length) {
    out.innerHTML = `<p class="try-bad"><b>We didn't recognise any parts.</b> Put one product per line, with its full name and its price at the end, for example: AMD Ryzen 5 9600X 199.99</p>`;
    return;
  }
  const counts = CATEGORIES.map((k) => [k, r.matched.filter((m) => m.part.category === k).length] as const);
  const missing = NEEDED.filter((k) => !counts.find(([x]) => x === k)![1]);
  const shop = parseShop({ id: "try", name, currency: c, updated: new Date().toISOString().slice(0, 10), parts: r.parts, whatsapp: $<HTMLInputElement>("#try-phone").value });
  let saved = false;
  try { localStorage.setItem(TRY_KEY, JSON.stringify(shop)); localStorage.removeItem("holorig.last.v1.try"); saved = !!shop; } catch { /* storage blocked */ }
  const total = r.matched.length + r.unmatched.length;
  out.innerHTML = `<h3>We recognised ${r.matched.length} of ${total} products</h3>
    <p class="try-counts">${counts.filter(([, n]) => n).map(([k, n]) => `<span><b>${n}</b> ${esc(CATEGORY_INFO[k].label)}</span>`).join("")}</p>
    ${missing.length ? `<p class="try-bad">To show a complete PC, the list also needs: ${missing.map((k) => esc(CATEGORY_INFO[k].label)).join(", ")}.</p>` : ""}
    ${saved ? `<p><a class="btn primary" href="/shop/try/">Open ${esc(name)}'s builder</a></p><p class="note">Saved in this browser only. We don't receive your list.</p>` : `<p class="try-bad">This browser blocks storage, so we can't open the builder. Try a normal (not private) window.</p>`}
    <details><summary>Recognised products</summary><ul>${r.matched.map((m) => `<li>${esc(partName(m.part))}: ${esc(formatMoney(m.price, c))}</li>`).join("")}</ul></details>
    ${r.unmatched.length ? `<details><summary>${r.unmatched.length} we don't know yet</summary><p>We only show a part once we have its real measurements and specs, so nothing is guessed.</p><ul>${r.unmatched.slice(0, 200).map((l) => `<li>${esc(l)}</li>`).join("")}</ul></details>` : ""}`;
  out.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "nearest" });
});
