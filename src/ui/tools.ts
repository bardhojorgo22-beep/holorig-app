/** Builder tools in dialogs: Compare, and the way in to "Build for me" (ui/wizard.ts). */
import type { Catalog } from "../logic/catalog";
import { basisOf, compareBuilds } from "../logic/compare";
import { availablePresets } from "../logic/presets";
import { listSaved } from "../logic/saved";
import { currentShop } from "../logic/shop";
import type { Build, Category } from "../logic/types";
import { closeDialog, dialog, esc } from "./dom";

export { openWizard, startGuide } from "./wizard";

export interface ToolCtx {
  cat: Catalog;
  current: () => Build;
  apply: (b: Build, label: string) => void;
  /** Show a build in the 3D view only, with just these parts in place; null = the page's own build again. */
  show?: (b: Build | null, parts?: Category[]) => void;
  /** The browser's Back: `open` when something opens on top, `close` when it's gone (openLayer and closeLayer of ui/layers.ts). */
  layer?: { open: (id: string, close: () => void) => void; close: (id: string) => void };
}

export function openCompare(ctx: ToolCtx): void {
  const saved = listSaved();
  const sources: { key: string; label: string; build: Build }[] = [
    { key: "current", label: "Your build now", build: ctx.current() },
    ...saved.map((s) => ({ key: `s:${s.id}`, label: `Saved: ${s.name}`, build: s.build })),
    ...availablePresets(ctx.cat).map(({ preset: p, build }) => ({ key: `p:${p.id}`, label: p.label, build })),
  ];
  // your own build against the last one you saved, or else against a starter that isn't the same PC
  const same = JSON.stringify(ctx.current()), other = sources.find((s) => s.key !== "current" && JSON.stringify(s.build) !== same) ?? sources[0];
  const opts = (sel: string) => sources.map((s) => `<option value="${esc(s.key)}"${s.key === sel ? " selected" : ""}>${esc(s.label)}</option>`).join("");
  const d = dialog(`<h2>Compare builds</h2>
    <div class="bcmp-pick"><label><span>First</span> <select class="a" aria-label="First build">${opts("current")}</select></label><label><span>Second</span> <select class="b" aria-label="Second build">${opts(other.key)}</select></label></div>
    <div class="bcmp-table" aria-live="polite"></div>
    <div class="row-btns"><button class="btn close">Close</button><button class="btn use-b">Open the second build</button></div>`, "wide");
  const a = d.querySelector<HTMLSelectElement>(".a")!, b = d.querySelector<HTMLSelectElement>(".b")!;
  const get = (k: string) => sources.find((s) => s.key === k)!;
  const HEAD = { summary: "", parts: "The parts", clearance: "Power and space" };
  const draw = () => {
    const A = get(a.value), B = get(b.value), rows = compareBuilds(A.build, B.build, ctx.cat);
    const cell = (text: string, price: string, win: boolean) => `<td role="cell"${win ? ' class="win"' : ""}><span>${esc(text)}</span>${price ? `<b class="cp">${esc(price)}</b>` : ""}${win ? '<span class="sr-only"> (better)</span>' : ""}</td>`;
    const basis = currentShop() ? [] : [A, B].map((s) => [s.label, basisOf(s.build, ctx.cat)]).filter(([, t]) => t);
    d.querySelector(".bcmp-table")!.innerHTML = `<table class="bcmp" role="table"><thead role="rowgroup"><tr role="row"><th scope="col" role="columnheader"><span class="sr-only">What</span></th><th scope="col" role="columnheader">${esc(A.label)}</th><th scope="col" role="columnheader">${esc(B.label)}</th></tr></thead>
      ${(["summary", "parts", "clearance"] as const).map((g) => `<tbody role="rowgroup">${HEAD[g] ? `<tr role="row" class="h"><th scope="rowgroup" role="rowheader" colspan="3">${HEAD[g]}</th></tr>` : ""}${rows.filter((r) => r.group === g).map((r) => `<tr role="row"${r.label === "Total" ? ' class="t"' : ""}><th scope="row" role="rowheader">${esc(r.label)}</th>${cell(r.a, r.aPrice, r.better === "a")}${cell(r.b, r.bPrice, r.better === "b")}</tr>`).join("")}</tbody>`).join("")}</table>
      ${basis.map(([n, t]) => `<p class="bcmp-basis"><b>${esc(n)}</b> <span>${esc(t)}</span></p>`).join("")}
      <p class="wiz-fine">Green is the cheaper total, the faster chip or fewer problems. The rest is different, not better or worse.</p>`;
  };
  a.addEventListener("change", draw);
  b.addEventListener("change", draw);
  d.querySelector(".use-b")!.addEventListener("click", () => { closeDialog(); ctx.apply(get(b.value).build, "Opened the second build"); });
  draw();
}
