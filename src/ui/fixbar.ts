/**
 * The bar above the total after a pick that doesn't fit: what's wrong in one line, one button that fixes it, one that
 * lets you carry on. It never blocks anything and never covers the 3D view. After a fix it offers Undo.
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

export interface FixBarCtx { cat: Catalog; get(): { build: Build; ev: Evaluation }; apply(b: Build, changed: Category[]): void; /** The build before the last change. */ before?(): Build | null; /** "I need Wi-Fi": a fix must keep to it. */ opts?(): EvalOptions }

const nameOf = (cat: Catalog, id: string | null) => { const p = id ? cat.get(id) : undefined; return p ? partName(p) : ""; };
const money = (d: number | null) => (d === null ? "" : Math.abs(d) < 0.5 ? "Same price." : d > 0 ? `Adds ${formatMoney(d)}.` : `Saves ${formatMoney(-d)}.`);
const label = (c: Category) => CATEGORY_INFO[c].label.toLowerCase().replace("cpu", "CPU");
const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);

export function hideFixBar(): void {
  document.querySelector("#fix-bar")?.remove();
}

function bar(html: string, cls: string): HTMLElement {
  hideFixBar();
  const b = el("div", `fix-bar ${cls}`, html);
  b.id = "fix-bar";
  b.setAttribute("role", "status");
  document.querySelector(".total")!.prepend(b);
  return b;
}

/** No errors, but the power supply is a weak match (too small, or needs an adapter): offer one that isn't. */
export function showPsuBar(ctx: FixBarCtx): void {
  const { build, ev } = ctx.get();
  const issue = ev.issues.find((i) => i.severity === "warning" && /^(PSU|PWR)-/.test(i.code) && i.fix.includes("psu"));
  const to = issue && psuSwap(build, ctx.cat, ctx.opts?.());
  if (!to) return hideFixBar();
  const price = shownPrice(to);
  const b = bar(`<div class="fb-t">${icon("warning")}<b>${esc(issue.title)}</b></div>
    <p>${esc(`${partName(to)} (${to.specs.wattage_w} W${price === null ? "" : `, ${formatMoney(price)}`}) clears this.`)}</p>
    <div class="fb-b"><button class="btn primary" type="button" data-psu>Swap the power supply</button><button class="btn" type="button" data-keep>Keep mine</button></div>`, "warn");
  b.querySelector("[data-keep]")!.addEventListener("click", hideFixBar);
  b.querySelector("[data-psu]")!.addEventListener("click", () => {
    ctx.apply(withPart(build, "psu", to.id), ["psu"]);
    const done = bar(`<div class="fb-t">${icon("check")}<b>Swapped the power supply.</b></div><div class="fb-b"><button class="btn" type="button" data-undo>Undo</button><button class="btn" type="button" data-keep>OK</button></div>`, "good");
    done.querySelector("[data-keep]")!.addEventListener("click", hideFixBar);
    done.querySelector("[data-undo]")!.addEventListener("click", () => { ctx.apply(build, ["psu"]); showPsuBar(ctx); });
  });
}

const idOf = (b: Build, c: Category): string | null => (c === "ram" || c === "fan" ? b[c]?.id ?? null : c === "storage" ? b.storage.at(-1) ?? null : b[c]);
const smaller = (r: ReturnType<typeof repairBuild>, than: number): Build | null => (r && r.swaps.length < than ? r.build : null);

/** Call after a pick. `keep` is the part just chosen: the fix never replaces it. */
export function showFixBar(ctx: FixBarCtx, keep: Category | null): void {
  const { build, ev } = ctx.get();
  const errors = ev.issues.filter((i) => i.severity === "error");
  if (!errors.length) return hideFixBar();
  const opts = ctx.opts?.(), fix = repairBuild(build, ctx.cat, keep, opts) ?? repairBuild(build, ctx.cat, null, opts);
  // keeping the pick means changing several other parts: undoing the pick is the smaller step, so offer that first
  const old = ctx.before?.() ?? null, back = keep && old && old[keep] && !evaluate(old, ctx.cat, opts).errorCount ? old : null;
  const other = keep && fix && fix.swaps.length > 1 ? back ?? smaller(repairBuild(build, ctx.cat, null, opts), fix.swaps.length) : null;
  const kept = keep && fix && !fix.swaps.some((s) => s.category === keep) ? ` Keeps your ${label(keep)}.` : "";
  const plan = fix
    ? `<ul>${fix.swaps.map((s) => `<li><span>${esc(CATEGORY_INFO[s.category].label)}</span> ${esc(nameOf(ctx.cat, s.to))}</li>`).join("")}</ul><p>${esc(`${money(fix.delta)}${kept}`.trim())}</p>`
    : "<p>You can keep building and come back to this.</p>";
  const b = bar(`<div class="fb-t">${icon("error")}<b>${esc(errors[0].title)}</b>${errors.length > 1 ? `<span>and ${errors.length - 1} more</span>` : ""}</div>
    ${other ? `<p>${esc(nameOf(ctx.cat, idOf(other, keep!)))}</p>` : ""}
    ${fix ? `<details><summary>Changing the ${esc(list(fix.swaps.map((s) => label(s.category))))} fixes ${errors.length > 1 ? "all of it" : "it"}</summary>${plan}</details>` : plan}
    <div class="fb-b">${other ? `<button class="btn primary" type="button" data-back>${esc(back ? `Put back my old ${label(keep!)}` : `Use ${label(keep!)} that fits`)}</button><button class="btn" type="button" data-fix>${esc(`Change the ${list(fix!.swaps.map((s) => label(s.category)))} instead`)}</button>` : fix ? `<button class="btn primary" type="button" data-fix>Fix it for me</button>` : ""}<button class="btn" type="button" data-keep>Keep going</button></div>`, "bad");
  b.querySelector("[data-keep]")!.addEventListener("click", hideFixBar);
  b.querySelector("[data-back]")?.addEventListener("click", () => ctx.apply(other!, [keep!]));
  b.querySelector("[data-fix]")?.addEventListener("click", () => {
    ctx.apply(fix!.build, fix!.swaps.map((s) => s.category));
    const done = bar(`<div class="fb-t">${icon("check")}<b>Fixed. New ${esc(list(fix!.swaps.map((s) => label(s.category))))}.</b></div>
      <div class="fb-b"><button class="btn" type="button" data-undo>Undo</button><button class="btn" type="button" data-keep>OK</button></div>`, "good");
    done.querySelector("[data-keep]")!.addEventListener("click", hideFixBar);
    done.querySelector("[data-undo]")!.addEventListener("click", () => {
      ctx.apply(build, fix!.swaps.map((s) => s.category));
      showFixBar(ctx, keep);
    });
    done.querySelector<HTMLElement>("[data-undo]")!.focus({ preventScroll: true });
  });
}
