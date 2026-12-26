/** Builder tools in dialogs: "Build for me" (wizard) and Compare. */
import type { Catalog } from "../logic/catalog";
import { resolve, partName } from "../logic/catalog";
import { buildForMe, suggestBudget, USE_CASES, UseCase } from "../logic/wizard";
import { compareBuilds } from "../logic/compare";
import { formatMoney, shownPrice, totalText } from "../logic/prices";
import { availablePresets } from "../logic/presets";
import { listSaved } from "../logic/saved";
import type { Build, Category, Part } from "../logic/types";
import { CATEGORY_INFO } from "./describe";
import { icon } from "./icons";
import { closeDialog, dialog, esc } from "./dom";

export interface ToolCtx {
  cat: Catalog;
  current: () => Build;
  apply: (b: Build, label: string) => void;
}

let lastUse: UseCase = "gaming-1440";
let lastBudget = 2000;

export function openWizard(ctx: ToolCtx): void {
  const d = dialog(`<h2>Build for me</h2>
    <p>Tell us your budget and what the PC is for. We'll pick a complete, compatible build from our parts list and say why each part is there.</p>
    <div class="wiz">
      <label class="wiz-budget"><span>Budget</span>
        <input type="range" min="600" max="6000" step="50" value="${lastBudget}" aria-label="Budget in US dollars">
        <b class="wiz-amt">${formatMoney(lastBudget)}</b></label>
      <div class="wiz-uses" role="radiogroup" aria-label="What is it for?">
        ${USE_CASES.map((u) => `<button type="button" class="wiz-use" role="radio" aria-checked="${u.id === lastUse}" data-use="${u.id}"><b>${esc(u.label)}</b><span>${esc(u.blurb)}</span></button>`).join("")}
      </div>
    </div>
    <div class="wiz-out" aria-live="polite"></div>
    <div class="row-btns"><button class="btn close">Cancel</button><button class="btn primary go">${icon("check")} Find my build</button></div>`, "wide");
  const range = d.querySelector<HTMLInputElement>('input[type="range"]')!;
  const amt = d.querySelector<HTMLElement>(".wiz-amt")!;
  const out = d.querySelector<HTMLElement>(".wiz-out")!;
  const go = d.querySelector<HTMLButtonElement>(".go")!;
  range.addEventListener("input", () => { lastBudget = +range.value; amt.textContent = formatMoney(lastBudget); });
  d.querySelectorAll<HTMLButtonElement>(".wiz-use").forEach((b) => b.addEventListener("click", () => {
    lastUse = b.dataset.use as UseCase;
    d.querySelectorAll(".wiz-use").forEach((x) => x.setAttribute("aria-checked", String(x === b)));
  }));
  const run = () => {
    out.innerHTML = `<p class="wiz-busy">Checking combinations…</p>`;
    go.disabled = true;
    setTimeout(() => {
      const r = buildForMe(lastBudget, lastUse, ctx.cat);
      go.disabled = false;
      if (!r) {
        // a budget needs prices: say so when they have run out, instead of blaming the budget
        const few = (["cpu", "motherboard", "ram", "psu"] as Category[]).some((c) => (ctx.cat.list(c) as Part[]).filter((p) => shownPrice(p) !== null).length < 3);
        const s = suggestBudget(lastBudget, lastUse, ctx.cat);
        out.innerHTML = `<div class="issue warning"><div class="t">${icon("warning")}${few ? "We can't total a build for you today." : `Nothing compatible fits ${formatMoney(lastBudget)} with the parts we have prices for.`}</div>
          <div class="m">${s ? `The cheapest working build for this is about ${formatMoney(s)}. Memory prices are very high right now, which pushes totals up.` : few ? "Our prices are over two weeks old and being rechecked, and we don't guess. The starter builds still work: close this and pick one, then change anything you like." : "Try a higher budget or a different use."}</div>
          ${s ? `<button class="btn small try" style="margin-top:8px">Try ${formatMoney(s)}</button>` : ""}</div>`;
        out.querySelector(".try")?.addEventListener("click", () => { lastBudget = s!; range.value = String(s); amt.textContent = formatMoney(s!); run(); });
        return;
      }
      const rb = resolve(r.build, ctx.cat);
      const partOf = (c: Category, id: string) => (id ? ctx.cat.get(id, c) : null);
      out.innerHTML = `<div class="wiz-result">
        <div class="wiz-total"><span>Total</span><b>${esc(totalText(r.totalUsd, r.unpriced))}</b></div>
        ${r.note ? `<p class="wiz-note">${esc(r.note)}</p>` : ""}
        <ul class="wiz-picks">${r.picks.map((p) => { const part = partOf(p.category, p.partId); return `<li><span class="ico">${icon(p.category)}</span><div><div class="c">${esc(CATEGORY_INFO[p.category].label)}</div><div class="n">${part ? esc(partName(part)) : "In the box"}${part && shownPrice(part) !== null ? ` <span class="p">${formatMoney(shownPrice(part)!)}</span>` : ""}</div><div class="w">${esc(p.why)}</div></div></li>`; }).join("")}</ul>
        <p class="wiz-fine">Picked from our parts list using reference prices with check dates. A rough guide, not a benchmark.</p>
      </div>`;
      go.innerHTML = `${icon("swap")} Use this build`;
      go.onclick = () => { closeDialog(); ctx.apply(r.build, "Your build is ready"); };
      void rb;
    }, 20);
  };
  go.onclick = run;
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
