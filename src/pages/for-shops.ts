/** /for-shops/: paste a price list, see which parts we recognise, open your own builder. Nothing leaves the browser. */
import "../styles/base.css";
import "../styles/shops.css";
import { installMenu, esc } from "../ui/dom";
import { fullCatalog, partName } from "../logic/catalog";
import { formatMoney } from "../logic/prices";
import { decodeList, readPriceList, suggestParts } from "../logic/pricelist";
import { bestSheet, isXlsx, readXlsx } from "../logic/xlsx";
import { CATEGORY_INFO } from "../ui/describe";
import { MAX_EXTRAS, parseShop, TRY_KEY, type Shop, type ShopCurrency } from "../logic/shop";
import { packShop, unpackShop } from "../logic/shop-link";
import { CATEGORIES } from "../logic/types";

installMenu();
const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!;
const form = $<HTMLFormElement>("#try-form"), out = $("#try-out"), list = $<HTMLTextAreaElement>("#try-list"), cur = $<HTMLSelectElement>("#try-currency");
const cat = fullCatalog();
/** Without one of each of these there is no PC to show. A cooler can come with the CPU, a graphics card can be built in. */
const NEEDED = ["cpu", "motherboard", "ram", "storage", "psu", "case"] as const;

$("#try-example").addEventListener("click", () => {
  list.value = ($("#example-list") as HTMLElement).textContent!.trim();
  cur.value = ($("#try-example") as HTMLElement).dataset.currency!;
  form.requestSubmit();
});
$<HTMLInputElement>("#try-file").addEventListener("change", async (e) => {
  const f = (e.target as HTMLInputElement).files?.[0];
  if (!f) return;
  if (f.size > 2_000_000) { out.innerHTML = `<p class="try-bad">${T.big}</p>`; return; }
  const bytes = new Uint8Array(await f.arrayBuffer());
  // the older .xls, and workbooks with a password
  if (bytes[0] === 0xd0 && bytes[1] === 0xcf) { out.innerHTML = `<p class="try-bad">${T.excel}</p>`; return; }
  try { list.value = isXlsx(bytes) ? bestSheet(await readXlsx(bytes), (t) => readPriceList(t, cat).matched.length) : decodeList(bytes); }
  catch { out.innerHTML = `<p class="try-bad">${T.excel}</p>`; return; }
  if (list.value.trim()) form.requestSubmit(); else out.innerHTML = `<p class="try-bad">${T.none}</p>`;
});

const SQ = document.documentElement.lang === "sq";
/** Part kinds in Albanian come from the builder's own word list. */
let say = (s: string): string => s;
const words: Promise<void> = SQ ? import("../ui/sq").then((m) => { say = m.sq; }).catch(() => { /* a bad connection: part kinds stay English */ }) : Promise.resolve();
const T = SQ ? {
  shop: "Dyqani im", big: "Skedari është mbi 2 MB. Ruani vetëm pjesët e PC-ve si CSV dhe provoni sërish.",
  excel: "Nuk e hapëm dot këtë skedar Excel. Në Excel zgjidhni File, Save As, pastaj CSV. Ose kopjoni kolonat dhe ngjitini këtu.",
  none: "<b>Nuk njohëm asnjë pjesë.</b> Shkruani një produkt për rresht, me emrin e plotë dhe çmimin në fund, për shembull: AMD Ryzen 5 9600X 20.000",
  found: (n: number, of: number) => `Njohëm ${n} nga ${of} produkte`, which: "Cilat janë këto?", choose: "Zgjidhni, ose lëreni jashtë",
  phone: "Numri i WhatsApp-it nuk duket i saktë. Filloni me kodin e shtetit, për shembull 355.", needs: "Për një PC të plotë, listës i duhen edhe:",
  open: (s: string) => `Hapni ndërtuesin: ${s}`, local: "Ruhet vetëm në këtë shfletues. Ne nuk e marrim listën tuaj.",
  blocked: "Ky shfletues e bllokon ruajtjen. Provoni në një dritare normale (jo private).", list: (n: number) => `${n} produkte që njohëm`, out: "s'ka gjendje",
  link: "Kopjoni linkun e demos", copied: "U kopjua", linkNote: "Kushdo që ka linkun i sheh këto çmime. Del si demo, pa numrin e WhatsApp-it.", noLink: "Nuk e bëmë dot linkun. Provoni me një listë më të shkurtër.", badLink: "Ky link demoje nuk është i plotë. Kërkoni ta dërgojnë sërish.",
  unknown: (n: number) => `${n} që nuk i kemi ende`, why: "Një pjesë shfaqet vetëm kur kemi përmasat dhe specifikimet e saj të vërteta. Monitorin, Windows-in ose montimin mund t'i ofroni si shtesa: shënojini këtu. Shtesat nuk kontrollohen për përputhshmëri.",
} : {
  shop: "My shop", big: "That file is over 2 MB. Save just the PC parts as CSV and try again.",
  excel: "We couldn't open this Excel file. In Excel, choose File, Save As, and pick CSV. Or copy the columns and paste them here.",
  none: "<b>We didn't recognise any parts.</b> Put one product per line, with its full name and its price at the end, for example: AMD Ryzen 5 9600X 199.99",
  found: (n: number, of: number) => `We recognised ${n} of ${of} product${of === 1 ? "" : "s"}`, which: "Which ones are these?", choose: "Choose, or leave it out",
  phone: "That WhatsApp number doesn't look right. Start with the country code, for example 355.", needs: "To make a complete PC, the list also needs:",
  open: (s: string) => `Open ${s}'s builder`, local: "Saved in this browser only. We don't receive your list.",
  blocked: "This browser blocks storage, so we can't open the builder. Try a normal (not private) window.", list: (n: number) => `${n} recognised product${n === 1 ? "" : "s"}`, out: "out of stock",
  link: "Copy a demo link", copied: "Copied", linkNote: "Anyone with the link can see these prices. It opens as a demo, without the WhatsApp number.", noLink: "We couldn't make the link. Try a shorter list.", badLink: "This demo link isn't complete. Ask for it to be sent again.",
  unknown: (n: number) => `${n} we don't have yet`, why: "We only show a part once we have its real measurements and specs. A monitor, Windows or your assembly fee can be offered as an extra: tick it here. Extras aren't checked for fit.",
};

/** Lines the shop owner has explained: "this one is that part". */
const chosen = new Map<string, string>();
/** Lines the shop owner wants to offer as extras. */
const extras = new Set<string>();
let made: Shop | null = null;

/** /for-shops/#demo=...: open the demo someone sent. */
async function openLink(): Promise<void> {
  const t = /^#demo=(.+)$/.exec(location.hash)?.[1];
  if (!t) return;
  const shop = await unpackShop(t);
  try {
    if (!shop) throw 0;
    sessionStorage.setItem(TRY_KEY, JSON.stringify(shop));
    localStorage.removeItem("holorig.last.v1.try");
    location.replace("/shop/try/");
  } catch {
    out.innerHTML = `<p class="try-bad">${shop ? T.blocked : T.badLink}</p>`;
    out.scrollIntoView({ block: "center" });
  }
}
void openLink();
addEventListener("hashchange", () => void openLink());

function draw(scroll: boolean): void {
  const c = cur.value as ShopCurrency, name = $<HTMLInputElement>("#try-name").value.trim() || T.shop;
  const r = readPriceList(list.value, cat, chosen);
  const maybe = r.unmatched.slice(0, 200).map((line) => ({ line, options: suggestParts(r.names.get(line)!, cat) }));
  const ask = maybe.filter((m) => m.options.length), unknown = maybe.filter((m) => !m.options.length);
  if (!r.matched.length && !ask.length) {
    out.innerHTML = `<p class="try-bad">${T.none}</p>`;
    return;
  }
  const counts = CATEGORIES.map((k) => [k, r.matched.filter((m) => m.part.category === k).length] as const);
  const missing = NEEDED.filter((k) => !counts.find(([x]) => x === k)![1]);
  const shop = parseShop({ id: "try", name, currency: c, updated: new Date().toISOString().slice(0, 10), parts: r.parts, extras: r.unmatched.filter((l) => extras.has(l)).map((l) => ({ name: r.names.get(l), price: r.prices.get(l) })), whatsapp: $<HTMLInputElement>("#try-phone").value, lang: $<HTMLSelectElement>("#try-lang").value });
  let saved = false;
  made = shop;
  try { sessionStorage.removeItem(TRY_KEY); localStorage.setItem(TRY_KEY, JSON.stringify(shop)); localStorage.removeItem("holorig.last.v1.try"); saved = !!shop; } catch { /* storage blocked */ }
  const phone = $<HTMLInputElement>("#try-phone").value.trim();
  out.innerHTML = `<h3>${T.found(r.matched.length, r.matched.length + r.unmatched.length)}</h3>
    <p class="try-counts">${counts.filter(([, n]) => n).map(([k, n]) => `<span><b>${n}</b> ${esc(say(CATEGORY_INFO[k].label))}</span>`).join("")}</p>
    ${ask.length ? `<div class="try-ask"><h4>${T.which}</h4>${ask.map((m) => `<label>${esc(m.line)}<select data-line="${esc(m.line)}"><option value="">${T.choose}</option>${m.options.map((p) => `<option value="${esc(p.id)}">${esc(partName(p))}</option>`).join("")}</select></label>`).join("")}</div>` : ""}
    ${phone && shop && !shop.whatsapp ? `<p class="try-bad">${T.phone}</p>` : ""}
    ${missing.length ? `<p class="try-bad">${T.needs} ${missing.map((k) => esc(say(CATEGORY_INFO[k].label).toLowerCase().replace("cpu", "CPU").replace("ram", "RAM"))).join(", ")}.</p>`
      : saved ? `<p><a class="btn primary" href="/shop/try/">${T.open(esc(name))}</a> <button class="btn" type="button" data-link>${T.link}</button></p><p class="note">${T.local} ${T.linkNote}</p>` : `<p class="try-bad">${T.blocked}</p>`}
    <details><summary>${T.list(r.matched.length)}</summary><ul>${r.matched.map((m) => `<li>${esc(partName(m.part))}: ${esc(formatMoney(m.price, c))}${r.parts[m.part.id].stock === false ? ` (${T.out})` : ""}</li>`).join("")}</ul></details>
    ${unknown.length ? `<details class="try-unknown"${extras.size ? " open" : ""}><summary>${T.unknown(unknown.length)}</summary><p>${T.why}</p>${unknown.map((m) => `<label class="try-extra"><input type="checkbox" data-extra="${esc(m.line)}"${extras.has(m.line) ? " checked" : ""}> ${esc(r.names.get(m.line)!)}: ${esc(formatMoney(r.prices.get(m.line)!, c))}</label>`).join("")}</details>` : ""}`;
  if (scroll) out.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
}
form.addEventListener("submit", (e) => { e.preventDefault(); chosen.clear(); extras.clear(); void words.then(() => draw(true)); });
out.addEventListener("click", async (e) => {
  const b = (e.target as HTMLElement).closest<HTMLButtonElement>("[data-link]");
  if (!b || !made) return;
  const t = await packShop(made), url = `${location.origin}${location.pathname}#demo=${t}`;
  if (!t) { b.textContent = T.noLink; return; }
  try { await navigator.clipboard.writeText(url); b.textContent = T.copied; setTimeout(() => { b.textContent = T.link; }, 2500); }
  catch { b.insertAdjacentHTML("afterend", `<input class="demo-link" readonly aria-label="${T.link}" value="${esc(url)}">`); b.parentElement!.querySelector<HTMLInputElement>(".demo-link")!.select(); }
});
out.addEventListener("change", (e) => {
  const x = (e.target as HTMLInputElement).dataset.extra;
  if (x !== undefined) {
    if (!(e.target as HTMLInputElement).checked) extras.delete(x); else if (extras.size < MAX_EXTRAS) extras.add(x);
    draw(false);
    return [...out.querySelectorAll<HTMLInputElement>("[data-extra]")].find((i) => i.dataset.extra === x)?.focus({ preventScroll: true });
  }
  const s = e.target as HTMLSelectElement;
  if (s.dataset.line && s.value) { chosen.set(s.dataset.line, s.value); draw(false); out.querySelector<HTMLElement>(".try-ask select, a.primary")?.focus({ preventScroll: true }); }
});
