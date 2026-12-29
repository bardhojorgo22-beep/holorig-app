/** The bar with the total: what it costs, where the prices come from, your budget, and the power supply's load. */
import { priceBuild, priceBasis, defaultPriceProvider as prices, formatDateRange, formatMoney, type PriceSummary } from "../logic/prices";
import { resolve } from "../logic/catalog";
import { writeBudget } from "../logic/budget";
import { currentShop, moneyScale } from "../logic/shop";
import type { Build } from "../logic/types";
import { clearanceLi } from "./bits";
import { closeDialog, dialog, esc, term } from "./dom";
import { extraTotal, shopPriceLine } from "./shop";
import { isEmpty, owned, S } from "./state";

const SHOP = currentShop();
const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!;

export const sumOf = (b: Build): PriceSummary => priceBuild(resolve(b, S.cat), prices);
/** The whole price, or null while a part in the build has no current price: then a sum would be too low to call a total. */
export const totalOf = (b: Build): number | null => { const s = sumOf(b); return s.unpricedCount ? null : s.total + (b === S.build ? extraTotal() : 0); };

/** "$48 left of your $1,000" or "$326 over your $1,000". "" without a budget or a whole total. */
export function budgetLine(total: number | null): string {
  const usd = S.guest ? null : S.budget?.usd;
  if (!usd || total === null || isEmpty()) return "";
  const d = Math.round((usd - total) * 100) / 100;
  return d >= 0 ? `${formatMoney(d)} left of your ${formatMoney(usd)}` : `${formatMoney(-d)} over your ${formatMoney(usd)}`;
}

let last: number | null = null;
export function renderTotal(): void {
  const rb = resolve(S.build, S.cat), sum = sumOf(S.build), n = sum.lines.length, un = sum.unpricedCount;
  const total = un ? null : sum.total + extraTotal(), sumEl = $("#total-sum"), text = total === null ? "No total" : formatMoney(total);
  sumEl.textContent = text;
  sumEl.classList.toggle("none", total === null);
  if (last !== null && total !== null && last !== total) {
    sumEl.classList.remove("bump");
    void sumEl.offsetWidth;
    sumEl.classList.add("bump");
    setTimeout(() => sumEl.classList.remove("bump"), 220);
  }
  last = total;
  const short = $("#total-unpriced");
  short.hidden = !un;
  short.textContent = un ? `${un} of ${n} without a price` : "";
  const known = un ? `${un === n ? "None" : `Only ${n - un}`} of the ${n} parts ${n - un === 1 ? "has" : "have"} a current price${sum.pricedCount ? `, ${formatMoney(sum.total + extraTotal())} together` : ""}. ` : "";
  const basis = priceBasis(sum);
  $("#total-sub").innerHTML = SHOP ? shopPriceLine() : `${esc(known)}${basis ? `${esc(basis)}. ` : ""}<a href="/about/#prices">About our prices</a>`;
  // phones have no room for the shops, but the dates always show
  $("#total-when").textContent = SHOP || !sum.oldestChecked ? "" : `Checked ${formatDateRange(sum.oldestChecked, sum.newestChecked!).replace(/, \d{4}$/, "")}`;
  const list = document.querySelector<HTMLButtonElement>("#shopping"); // a shop's page has "Send to the shop" instead
  if (list) list.disabled = !n;
  renderBudget(total);
  renderPower(rb.psu?.specs.wattage_w ?? 0);
  renderClearances();
}

function renderBudget(total: number | null): void {
  const box = $("#budget"), line = budgetLine(total), usd = S.budget?.usd ?? 0;
  box.hidden = !line;
  if (!line) { box.innerHTML = ""; return; }
  const over = total! > usd;
  box.classList.toggle("over", over);
  box.innerHTML = `<div class="bar" aria-hidden="true"><i style="width:${Math.min(100, (total! / usd) * 100).toFixed(1)}%"></i></div><span>${esc(line)}</span><button class="linkish" type="button" aria-label="Change your budget">Change</button>`;
  box.querySelector("button")!.addEventListener("click", budgetDialog);
}

/** Type a budget and the total bar keeps count against it. It lives as long as the tab. */
export function budgetDialog(): void {
  const step = 50 * moneyScale();
  const d = dialog(`<h2>Your budget</h2><p>We show how much is left as you change parts. Windows, a monitor and a keyboard are not in the total.</p>
    <label class="field"><span>Budget</span><input type="number" inputmode="numeric" min="1" step="${step}" value="${S.budget?.usd ?? ""}" placeholder="${1000 * moneyScale()}"></label>
    <div class="row-btns"><button class="btn close" type="button">Cancel</button>${S.budget?.usd ? `<button class="btn none" type="button">No budget</button>` : ""}<button class="btn primary ok" type="button">Set budget</button></div>`);
  const inp = d.querySelector("input")!;
  const done = (usd: number | null) => {
    S.budget = usd || S.budget?.wishes ? { ...S.budget, usd } : null;
    writeBudget(S.budget);
    closeDialog();
    renderTotal();
  };
  d.querySelector(".ok")!.addEventListener("click", () => done(+inp.value > 0 ? Math.round(+inp.value) : null));
  d.querySelector(".none")?.addEventListener("click", () => done(null));
  inp.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); done(+inp.value > 0 ? Math.round(+inp.value) : null); } }); // or the same Enter presses the button behind it
}

function renderPower(psuW: number): void {
  const { power, issues } = S.ev, draw = power.loadW, bar = $("#power-bar"), has = (...c: string[]) => issues.some((i) => c.includes(i.code));
  bar.style.width = `${psuW ? Math.round(Math.min(1, draw / psuW) * 100) : 0}%`;
  bar.className = has("PSU-WATT-ERROR") ? "err" : has("PSU-WATT-LOW", "PSU-WATT-GPU-REC") ? "warn" : "";
  $("#power-txt").innerHTML = isEmpty() ? "" : `<span>${term("Estimated load", "draw", true)} ~${draw} W</span><span>${psuW ? `PSU ${psuW} W · ` : ""}recommended ${power.recommendedW} W+</span>`;
  $("#power-breakdown").innerHTML = `${owned("gpu") ? `<p>Your own graphics card isn't in this estimate. Check the power supply its maker recommends.</p>` : ""}${power.breakdown.length
    ? `<ul>${power.breakdown.map((l) => `<li><span>${esc(l.label)}${l.note ? `<small>${esc(l.note)}</small>` : ""}</span><b>${l.watts} W</b></li>`).join("")}
        <li class="sum"><span>Estimated load</span><b>${draw} W</b></li>
        <li><span>× ${power.factor} headroom<small>${power.factor === 1.25 ? "ATX 3.x power supply" : "1.4 for older or no PSU picked"}</small></span><b>${Math.round(draw * power.factor)} W</b></li>
        ${power.gpuRecW ? `<li><span>Card maker's recommended PSU</span><b>${power.gpuRecW} W</b></li>` : ""}
        <li class="sum"><span>Recommended (rounded up to 50 W)</span><b>${power.recommendedW} W</b></li></ul>`
    : "<p>Add a CPU and graphics card to see the estimate.</p>"}`;
}

function renderClearances(): void {
  const all = S.ev.clearances;
  $("#room").hidden = !all.length;
  $("#clearances").innerHTML = `<ul>${all.map(clearanceLi).join("")}</ul>`;
  // one line for most people: the place with the least room, measured in millimetres
  const mm = all.filter((c) => c.unit === "mm").sort((a, b) => a.spare - b.spare)[0];
  $("#room-line").textContent = !mm ? "" : mm.spare < 0 ? `${mm.label}: too big by ${Math.round(-mm.spare)} mm` : `Tightest: ${mm.label.toLowerCase()}, ${Math.round(mm.spare)} mm spare`;
}

