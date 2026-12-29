/** The part panel: a drawer over the right sidebar (a bottom sheet on phones), never over the 3D view. */
import { hydrateEbay } from "../logic/ebay";
import { partName } from "../logic/catalog";
import { buyerNotes } from "../logic/price-note";
import { defaultPriceProvider as prices, formatDate, formatMoney, inStock, lastSeenText } from "../logic/prices";
import { currentShop } from "../logic/shop";
import { speedOf } from "../logic/speed";
import { unconfirmedCompatFields, type Category, type Part } from "../logic/types";
import { clearanceLi, noPrice, OOS, powerLi } from "./bits";
import { CATEGORY_INFO, specLines, summaryLine } from "./describe";
import { esc, sfx, smooth, stacked, term } from "./dom";
import { icon } from "./icons";
import { issueEl } from "./issues";
import { closeLayer, openLayer } from "./layers";
import { reportSpecUrl } from "./report";
import { shopPriceLine } from "./shop";
import { act, partsIn, S } from "./state";

const SHOP = currentShop();
const card = () => document.querySelector<HTMLElement>("#spec-card")!;
let from: HTMLElement | null = null;

export function closeCard(): void {
  const had = S.selected !== null, inside = card().contains(document.activeElement);
  S.selected = null;
  card().classList.add("hidden");
  card().inert = true;
  closeLayer("card");
  S.view?.select(null);
  if (had) S.view?.focus(null);
  document.querySelectorAll(".row.sel").forEach((r) => r.classList.remove("sel"));
  if (inside) from?.focus({ preventScroll: true });
  from = null;
}

/** Which fit bars belong to which part ("In this build" in the part panel). */
const FIT_FOR: Partial<Record<Category, string[]>> = {
  gpu: ["gpu-length", "gpu-slots", "gpu-thickness", "gpu-width"],
  cooler: ["cooler-height", "ram-cooler"],
  ram: ["ram-cooler"],
  psu: ["psu-length"],
  case: ["gpu-length", "cooler-height", "psu-length", "gpu-slots", "gpu-thickness", "gpu-width"],
};

const UNVERIFIED_TIP = "The maker's own page didn't confirm some of the specs our compatibility check uses (for example a size or a power figure). The check uses the best value we found; double-check those before you buy.";

function speedHtml(p: Part): string {
  const s = speedOf(p);
  return s ? `<p class="pd-speed">${esc(s.long)} <a href="${esc(s.source.url)}" target="_blank" rel="noopener nofollow">${esc(s.source.name)}, ${esc(formatDate(s.source.updated))}</a></p>` : "";
}

export function renderCard(c: Category): void {
  const items = partsIn(c), info = CATEGORY_INFO[c], box = card();
  if (!items.length) return closeCard();
  const { part: p, qty = 1 } = items[0];
  const q = prices.quote(p, "USD");
  const issues = S.ev.issues.filter((i) => i.parts.includes(c) && i.code !== "MISSING" && i.code !== "OS-TPM");
  const sources = [p.source_url, ...p.extra_sources].filter((u, k, a) => u && a.indexOf(u) === k);
  const host = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; } };
  const links = prices.links(p), exact = links.find((l) => l.exact), others = links.filter((l) => !l.exact);
  const fits = S.ev.clearances.filter((x) => (FIT_FOR[c] ?? []).includes(x.id));
  const psuW = c === "psu" ? (p as Part<"psu">).specs.wattage_w : 0;
  const unv = p.unverified.some((x) => x.startsWith("specs.") || x.startsWith("dimensions."));
  const priceBlock = q
    ? `<div class="pd-amount"><span class="price">${formatMoney(q.amount * qty)}</span>${qty > 1 ? `<span class="qty-x">${qty} × ${formatMoney(q.amount)}</span>` : ""}${inStock(p) ? "" : OOS}</div>
       <div class="checked">${SHOP ? shopPriceLine() : `Checked ${esc(formatDate(q.checked))} at ${esc(q.source)}${p.in_stock === true ? ", in stock then" : p.in_stock === false ? ", out of stock then" : ". Stock not checked"}`}</div>
       ${buyerNotes(p).map((n) => `<p class="nb">${esc(n)}</p>`).join("")}
       ${exact ? `<a class="btn primary pd-buy" href="${esc(exact.url)}" target="_blank" rel="noopener nofollow">View at ${esc(exact.store)} ${icon("external")}</a>` : ""}
       ${SHOP ? "" : `<div data-ebay="${esc(p.id)}" data-ebay-style="line"></div>`}`
    : p.discontinued
      ? `<div class="pd-amount">${noPrice(p)}</div><div class="checked">${p.discontinued_reason === "marketplace-only" ? "None of the shops we use sells it itself right now." : "The shops we use no longer sell it new."}</div>`
      : `<div class="pd-amount">${noPrice(p)}</div><div class="checked">${esc((SHOP ? null : lastSeenText(p)) ?? "We couldn't confirm a price for this part.")}</div>${exact ? `<a class="btn pd-buy" href="${esc(exact.url)}" target="_blank" rel="noopener nofollow">See today's price at ${esc(exact.store)} ${icon("external")}</a>` : ""}${p.price_usd !== null ? `<div data-ebay="${esc(p.id)}" data-ebay-style="line"></div>` : ""}`;
  box.innerHTML = `
    <div class="pd-head">
      <button class="btn small ghost back" type="button">${icon("back")} Back to build</button>
      <button class="btn small ghost close" type="button" aria-label="Close">${icon("close")}</button>
    </div>
    <div class="pd-body" tabindex="-1">
      <span class="kicker">${icon(c)}${esc(info.title)}</span>
      <h3>${esc(partName(p))}</h3>
      <p class="pd-sum">${esc(summaryLine(p))}</p>
      ${speedHtml(p)}
      <section class="pd-price" aria-label="Price">
        ${priceBlock}
        ${others.length ? `<div class="pd-other"><span>Other stores:</span> <span class="pd-links">${others.map((l) => `<a href="${esc(l.url)}" target="_blank" rel="noopener nofollow"${l.store === "eBay" ? ` data-ebay-dup="${esc(p.id)}"` : ""}>${esc(l.store)}</a>`).join("")}</span></div>` : ""}
      </section>
      <section class="pd-fit" aria-label="In this build">
        <h4>In this build</h4>
        <div class="issues-in-card"></div>
        ${fits.length ? `<ul class="fit-list">${fits.map(clearanceLi).join("")}</ul>` : ""}
        ${psuW ? powerLi(psuW) : ""}
        ${!issues.some((i) => i.severity !== "info") && !fits.length && !psuW ? `<p class="pd-ok">${icon("check")}Fits the rest of this build: no problems found.</p>` : ""}
      </section>
      <details class="pd-specs">
        <summary>Show all specs</summary>
        ${unv ? `<div class="note">${icon("info")} Values marked “unverified” weren't confirmed on the maker's page${unconfirmedCompatFields(p).length ? ", including some the compatibility check uses" : ""}. Double-check them before buying.</div>` : ""}
        <p class="what">${esc(info.whatItDoes)} ${esc(info.connectsTo)}</p>
        <table class="spec-table"><tbody>${specLines(p).map((s) => `<tr${s.unverified ? ' class="unv"' : ""}><th scope="row">${term(s.label, s.term, true)}</th><td>${esc(s.value)}${s.unverified ? ` <span class="chip unconf" title="${esc(UNVERIFIED_TIP)}">unverified</span>` : ""}</td></tr>`).join("")}</tbody></table>
        ${p.notes ? `<div class="note">${esc(p.notes)}</div>` : ""}
        <div class="src">Specs from the maker: ${sources.map((u) => `<a href="${esc(u)}" target="_blank" rel="noopener nofollow">${esc(host(u))}</a>`).join(" · ")}. ${SHOP ? "" : `<a href="/parts/${esc(p.id)}/">Part page</a> · <a class="report" href="${esc(reportSpecUrl(p))}" target="_blank" rel="noopener">Report wrong spec</a>`}</div>
      </details>
    </div>
    <div class="pd-foot actions"><button class="btn primary change" type="button">${icon("swap")} Change</button><button class="btn danger remove" type="button">Remove</button></div>`;
  if (!SHOP) hydrateEbay(box);
  const inCard = box.querySelector(".issues-in-card")!;
  for (const i of issues) inCard.appendChild(issueEl(i));
  box.querySelector(".close")!.addEventListener("click", closeCard);
  box.querySelector(".back")!.addEventListener("click", closeCard);
  box.querySelector(".change")!.addEventListener("click", () => act.openPicker(c, items[0].slot));
  box.querySelector(".remove")!.addEventListener("click", () => act.removePart(c, items[0].slot));
  const wasHidden = box.classList.contains("hidden");
  box.classList.remove("hidden");
  box.inert = false;
  if (wasHidden) box.querySelector<HTMLElement>(".pd-body")!.scrollTop = 0;
}

export function showCard(c: Category | null): void {
  if (!c || !partsIn(c).length) return c ? act.openPicker(c) : closeCard();
  if (S.selected === null) from = document.activeElement as HTMLElement | null;
  S.selected = c;
  S.view?.select(c);
  S.view?.focus(c);
  renderCard(c);
  openLayer("card", closeCard);
  document.querySelectorAll<HTMLElement>(".row").forEach((r) => r.classList.toggle("sel", r.dataset.cat === c));
  // on phones the panel is a bottom sheet: scrolling the list would push the 3D view out of sight
  if (!stacked()) document.querySelector<HTMLElement>(`.row[data-cat="${c}"]`)?.scrollIntoView({ block: "nearest", behavior: smooth() });
  card().querySelector<HTMLElement>(".back")?.focus({ preventScroll: true });
  sfx("UITap");
}
