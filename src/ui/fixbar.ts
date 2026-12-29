/**
 * The bar above the total after a pick that doesn't fit: what's wrong in one line, one button that fixes it, one that
 * lets you carry on. Every button says what it does to the price. It never blocks anything and never covers the 3D
 * view. After a fix it offers Undo.
 */
import type { Build, Category } from "../logic/types";
import type { Catalog } from "../logic/catalog";
import { evaluate, psuSwap, withPart, type EvalOptions, type Evaluation } from "../logic/compat";
import { partName } from "../logic/catalog";
import { formatMoney, shownPrice } from "../logic/prices";
import { repairBuild } from "../logic/repair";
import { CATEGORY_INFO } from "./describe";
import { icon } from "./icons";
import { el, esc } from "./dom";
import { inText } from "./state";
import { budgetLine, totalOf } from "./total";

export interface FixBarCtx { cat: Catalog; get(): { build: Build; ev: Evaluation }; apply(b: Build, changed: Category[]): void; /** The build before the last change. */ before?(): Build | null; /** "I need Wi-Fi": a fix must keep to it. */ opts?(): EvalOptions }

const nameOf = (cat: Catalog, id: string | null) => { const p = id ? cat.get(id) : undefined; return p ? partName(p) : ""; };
/** What a change does to the price: "adds $20", "saves $15". "" when a part has no current price. */
export const priceChange = (d: number | null): string => (d === null ? "" : Math.abs(d) < 0.5 ? "same price" : d > 0 ? `adds ${formatMoney(d)}` : `saves ${formatMoney(-d)}`);
const label = (c: Category) => inText(CATEGORY_INFO[c].label);
const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);

export function hideFixBar(): void {
  document.querySelector("#fix-bar")?.remove();
}

function bar(html: string, cls: string): HTMLElement {
  const had = document.querySelector("#fix-bar")?.contains(document.activeElement);
  hideFixBar();
  const b = el("div", `fix-bar ${cls}`, html);
  b.id = "fix-bar";
  b.dataset.at = String(Date.now());
  b.setAttribute("role", "group");
  b.setAttribute("aria-label", "Does it fit?");
  b.querySelector(".fb-t")?.setAttribute("role", "status");
  document.querySelector(".total")!.prepend(b);
  if (had) b.querySelector<HTMLElement>(".btn")?.focus({ preventScroll: true });
  return b;
}

/** A button with what it does to the price under it. */
const button = (attr: string, text: string, change = "", primary = false): string =>
  `<button class="btn${primary ? " primary" : ""}" type="button" ${attr}><span>${esc(text)}</span>${change ? `<small>${esc(change)}</small>` : ""}</button>`;

/** "Total $1,283 → $1,303", and how that sits with the budget. */
function totals(from: Build, to: Build): string {
  const a = totalOf(from), b = totalOf(to), money = budgetLine(b);
  return a === null || b === null ? "" : `<p class="fb-sum">${esc(`Total ${formatMoney(a)} → ${formatMoney(b)}`)}${money ? ` <b>${esc(money)}</b>` : ""}</p>`;
}

function done(ctx: FixBarCtx, said: string, was: Build, undo: () => void): void {
  const b = bar(`<div class="fb-t">${icon("check")}<b>${esc(said)}</b></div>${totals(was, ctx.get().build)}<div class="fb-b">${button("data-undo", "Undo")}${button("data-keep", "OK")}</div>`, "good");
  b.querySelector("[data-keep]")!.addEventListener("click", hideFixBar);
  b.querySelector("[data-undo]")!.addEventListener("click", undo);
  b.querySelector<HTMLElement>("[data-undo]")!.focus({ preventScroll: true });
}

/** No errors, but the power supply is a weak match (too small, or needs an adapter): offer one that isn't. */
export function showPsuBar(ctx: FixBarCtx): void {
  const { build, ev } = ctx.get();
  const issue = ev.issues.find((i) => i.severity === "warning" && /^(PSU|PWR)-/.test(i.code) && i.fix.includes("psu"));
  const to = issue && psuSwap(build, ctx.cat, ctx.opts?.());
  if (!to) return hideFixBar();
  const next = withPart(build, "psu", to.id), was = ctx.cat.get(build.psu ?? ""), old = was ? shownPrice(was) : null, price = shownPrice(to);
  const b = bar(`<div class="fb-t">${icon("warning")}<b>${esc(issue.title)}</b></div>
    <p>${esc(`${partName(to)} (${to.specs.wattage_w} W${price === null ? "" : `, ${formatMoney(price)}`}) clears this.`)}</p>
    <div class="fb-b">${button("data-psu", "Swap the power supply", priceChange(price !== null && old !== null ? price - old : null), true)}${button("data-keep", "Keep mine")}</div>`, "warn");
  b.querySelector("[data-keep]")!.addEventListener("click", hideFixBar);
  b.querySelector("[data-psu]")!.addEventListener("click", () => {
    ctx.apply(next, ["psu"]);
    done(ctx, "Swapped the power supply.", build, () => { ctx.apply(build, ["psu"]); showPsuBar(ctx); });
  });
}

const idOf = (b: Build, c: Category): string | null => (c === "ram" || c === "fan" ? b[c]?.id ?? null : c === "storage" ? b.storage.at(-1) ?? null : b[c]);
const smaller = (r: ReturnType<typeof repairBuild>, than: number): ReturnType<typeof repairBuild> => (r && r.swaps.length < than ? r : null);

/** Call after a pick. `keep` is the part just chosen: the fix never replaces it. */
export function showFixBar(ctx: FixBarCtx, keep: Category | null): void {
  const { build, ev } = ctx.get();
  const errors = ev.issues.filter((i) => i.severity === "error");
  if (!errors.length) return hideFixBar();
  const opts = ctx.opts?.(), fix = repairBuild(build, ctx.cat, keep, opts) ?? repairBuild(build, ctx.cat, null, opts);
  // keeping the pick means changing several other parts: undoing the pick is the smaller step, so offer that first
  const old = ctx.before?.() ?? null, back = keep && old && idOf(old, keep) && !evaluate(old, ctx.cat, opts).errorCount ? old : null;
  const swap = keep && fix && fix.swaps.length > 1 && !back ? smaller(repairBuild(build, ctx.cat, null, opts), fix.swaps.length) : null;
  const other = keep && fix && fix.swaps.length > 1 ? back ?? swap?.build ?? null : null;
  const diff = (to: Build): number | null => { const a = totalOf(build), z = totalOf(to); return a === null || z === null ? null : z - a; };
  const kept = keep && fix && !fix.swaps.some((s) => s.category === keep) ? `Keeps your ${label(keep)}.` : "";
  const parts = fix ? list(fix.swaps.map((s) => label(s.category))) : "";
  const plan = fix
    ? `<ul>${fix.swaps.map((s) => `<li><span>${esc(CATEGORY_INFO[s.category].label)}</span> ${esc(nameOf(ctx.cat, s.to))}</li>`).join("")}</ul>${kept ? `<p>${esc(kept)}</p>` : ""}${totals(build, fix.build)}`
    : "<p>You can keep building and come back to this.</p>";
  const b = bar(`<div class="fb-t">${icon("error")}<b>${esc(errors[0].title)}</b>${errors.length > 1 ? `<span>and ${errors.length - 1} more</span>` : ""}</div>
    ${other ? `<p class="fb-was"><span>${esc(back ? `Your old ${label(keep!)}` : `${CATEGORY_INFO[keep!].label} that fits`)}</span> ${esc(nameOf(ctx.cat, idOf(other, keep!)))}</p>` : ""}
    ${fix ? `<details><summary>Changing the ${esc(parts)} fixes ${errors.length > 1 ? "all of it" : "it"}</summary>${plan}</details>` : plan}
    <div class="fb-b">${other ? `${button("data-back", back ? `Put back my old ${label(keep!)}` : `Use ${label(keep!)} that fits`, priceChange(diff(other)), true)}${button("data-fix", `Change the ${parts} instead`, priceChange(fix!.delta))}` : fix ? button("data-fix", "Fix it for me", priceChange(fix.delta), true) : ""}${button("data-keep", "Keep going")}</div>`, "bad");
  b.querySelector("[data-keep]")!.addEventListener("click", hideFixBar);
  b.querySelector("[data-back]")?.addEventListener("click", () => ctx.apply(other!, back ? [keep!] : swap!.swaps.map((s) => s.category)));
  b.querySelector("[data-fix]")?.addEventListener("click", () => {
    const cats = fix!.swaps.map((s) => s.category);
    ctx.apply(fix!.build, cats);
    done(ctx, `Fixed. New ${parts}.`, build, () => { ctx.apply(build, cats); showFixBar(ctx, keep); });
  });
}

/** Phones: once you scroll on, the bar folds to its first line so it doesn't sit over the list. A tap opens it again. */
export function foldFixBarOnScroll(small: () => boolean): void {
  let from = 0;
  addEventListener("scroll", () => {
    const b = document.querySelector<HTMLElement>("#fix-bar.bad, #fix-bar.warn");
    if (!b || !small() || b.classList.contains("folded")) { from = scrollY; return; }
    // the page moves by itself right after a pick (back to the PC): that isn't you scrolling on
    if (Date.now() - +(b.dataset.at ?? 0) < 1200) { from = scrollY; return; }
    if (Math.abs(scrollY - from) < 160 || b.contains(document.activeElement)) return;
    b.classList.add("folded");
    const open = el("button", "btn small fb-open", "Show the fix");
    open.type = "button";
    open.addEventListener("click", () => { b.classList.remove("folded"); b.dataset.at = String(Date.now()); open.remove(); b.querySelector<HTMLElement>(".fb-b .btn")?.focus({ preventScroll: true }); });
    b.querySelector(".fb-t")!.append(open);
  }, { passive: true });
}
