/** Builder tools in dialogs: Compare, and the way in to "Build for me" (ui/wizard.ts). */
import type { Catalog } from "../logic/catalog";
import { compareBuilds } from "../logic/compare";
import { availablePresets } from "../logic/presets";
import { listSaved } from "../logic/saved";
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
    { key: "current", label: "Current build", build: ctx.current() },
    ...availablePresets(ctx.cat).map(({ preset: p, build }) => ({ key: `p:${p.id}`, label: `Preset: ${p.label}`, build })),
    ...saved.map((s) => ({ key: `s:${s.id}`, label: `Saved: ${s.name}`, build: s.build })),
  ];
  const opts = (sel: string) => sources.map((s) => `<option value="${esc(s.key)}"${s.key === sel ? " selected" : ""}>${esc(s.label)}</option>`).join("");
  const d = dialog(`<h2>Compare builds</h2>
    <div class="cmp-pick"><label>A <select class="a" aria-label="Build A">${opts("current")}</select></label><label>B <select class="b" aria-label="Build B">${opts(saved[0] ? `s:${saved[0].id}` : "p:1440p")}</select></label></div>
    <div class="cmp-table"></div>
    <div class="row-btns"><button class="btn close">Close</button><button class="btn use-b">Open B in the builder</button></div>`, "wide");
  const a = d.querySelector<HTMLSelectElement>(".a")!, b = d.querySelector<HTMLSelectElement>(".b")!;
  const get = (k: string) => sources.find((s) => s.key === k)!.build;
  const draw = () => {
    const rows = compareBuilds(get(a.value), get(b.value), ctx.cat);
    d.querySelector(".cmp-table")!.innerHTML = `<table class="cmp"><thead><tr><th></th><th>A</th><th>B</th></tr></thead><tbody>${rows.map((r) => `<tr><th>${esc(r.label)}</th><td class="${r.better === "a" ? "win" : ""}">${esc(r.a)}</td><td class="${r.better === "b" ? "win" : ""}">${esc(r.b)}</td></tr>`).join("")}</tbody></table>
      <p class="wiz-fine">Green marks the better side where it's clear-cut (cheaper, stronger class, more memory). Performance classes are a rough guide, not benchmarks.</p>`;
  };
  a.addEventListener("change", draw);
  b.addEventListener("change", draw);
  d.querySelector(".use-b")!.addEventListener("click", () => { closeDialog(); ctx.apply(get(b.value), "Opened build B"); });
  draw();
}
