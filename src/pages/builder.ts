/**
 * Builder page: the part list, compatibility panel, prices and sharing (plain DOM), plus the 3D view
 * (lazy-loaded). All build logic lives in src/logic; this file wires it to the page.
 */
import "../styles/base.css";
import "../styles/builder.css";
import { catalog, resolve, partName } from "../logic/catalog";
import { evaluate, suggestFixes, withPart, Evaluation, Issue } from "../logic/compat";
import { CATEGORIES, Category, Build, Part, copyBuild, emptyBuild, MAX_STORAGE, MAX_RAM_KITS, MAX_FAN_PACKS } from "../logic/types";
import { getPreset, PRESETS, STARTER_PRESET } from "../logic/presets";
import { buildFromHash, buildHash, encodeBuild, exportMarkdown, shareUrl } from "../logic/share";
import { defaultPriceProvider as prices, formatDate, formatMoney, priceBuild } from "../logic/prices";
import { listSaved, saveBuild, deleteSaved, renameSaved, rememberLast, lastBuild } from "../logic/saved";
import { applyFilters, defaultFilters, facets, Filters, sortOptions } from "../logic/filter";
import { CATEGORY_INFO, specChips, specLines } from "../ui/describe";
import { icon } from "../ui/icons";
import { el, esc, term, sfx, toast, installRipple, installTips, installMenu, isMuted, setMuted, dialog, closeDialog } from "../ui/dom";
import { openWizard, openCompare, ToolCtx } from "../ui/tools";
import type { View3D } from "../scene/view3d";

const cat = catalog();
const params = new URLSearchParams(location.search);
const LOW = params.get("low") === "1";
if (LOW) document.body.classList.add("low");

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;

// ------------------------------------------------------------------ state
let build: Build = initialBuild();
let ev: Evaluation = evaluate(build, cat);
let lastChanged: Category | null = null;
let selected: Category | null = null;
let view: View3D | null = null;
let showAllNotes = false;

/** "#add=<part id>" (from a part page): put that part into the last build (or the starter build). */
let addedOnLoad: Part | null = null;
function initialBuild(): Build {
  const add = /[#&]add=([a-z0-9-]+)/.exec(location.hash);
  if (add) {
    const p = cat.get(add[1]);
    const base = baseBuild();
    if (p) {
      addedOnLoad = p;
      if (p.category === "storage") {
        return base.storage.includes(p.id) ? base : { ...copyBuild(base), storage: base.storage.length < MAX_STORAGE ? [...base.storage, p.id] : [p.id, ...base.storage.slice(1)] };
      }
      return withPart(base, p.category, p.id);
    }
    return base;
  }
  return baseBuild();
}

function baseBuild(): Build {
  const fromHash = buildFromHash(location.hash, cat);
  if (fromHash) return fromHash;
  const pm = /preset=([\w-]+)/.exec(location.hash);
  const preset = pm ? getPreset(pm[1]) : null;
  if (preset) return copyBuild(preset.build);
  if (/empty/.test(location.hash)) return emptyBuild();
  const last = lastBuild();
  if (last) return buildFromHash("#b=" + encodeBuild(last), cat) ?? copyBuild(getPreset(STARTER_PRESET)!.build);
  return copyBuild(getPreset(STARTER_PRESET)!.build);
}

function setBuild(next: Build, changed: Category[] = [], opts: { sound?: boolean } = {}): void {
  const before = ev;
  build = next;
  ev = evaluate(build, cat);
  lastChanged = changed[0] ?? lastChanged;
  history.replaceState(null, "", `${location.pathname}${location.search}${buildHash(build)}`);
  rememberLast(build);
  renderAll(changed);
  view?.sync(resolve(build, cat), changed);
  view?.setIssues(ev.issues);
  if (opts.sound !== false) {
    if (ev.errorCount > before.errorCount) setTimeout(() => sfx("WarningTone"), 120);
    sfx(changed.length > 1 ? "SwapWhoosh" : "SnapClick");
  }
}

// ------------------------------------------------------------------ part list
function partsIn(c: Category): { part: Part; qty?: number; slot?: number }[] {
  const rb = resolve(build, cat);
  switch (c) {
    case "ram": return rb.ram ? [{ part: rb.ram.part, qty: rb.ram.qty }] : [];
    case "fans": return rb.fans ? [{ part: rb.fans.part, qty: rb.fans.qty }] : [];
    case "storage": return rb.storage.map((part, slot) => ({ part, slot }));
    default: {
      const p = (rb as unknown as Record<string, Part | null>)[c];
      return p ? [{ part: p }] : [];
    }
  }
}

function severityFor(c: Category): "error" | "warning" | null {
  let s: "error" | "warning" | null = null;
  for (const i of ev.issues) {
    if (!i.parts.includes(c) || i.severity === "info") continue;
    if (i.severity === "error") return "error";
    s = "warning";
  }
  return s;
}

function priceHtml(p: Part, qty = 1): string {
  const q = prices.quote(p, "USD");
  if (!q) return `<span class="price none">Check price</span>`;
  return `<span class="price">${formatMoney(q.amount * qty)}</span><span class="date">checked ${formatDate(q.checked)}</span>`;
}

function chipsHtml(p: Part): string {
  return specChips(p).map((c) => `<span class="chip">${term(c.text, c.term)}</span>`).join("");
}

function renderList(flash: Category[] = []): void {
  const list = $("#part-list");
  list.innerHTML = "";
  for (const c of CATEGORIES) {
    const info = CATEGORY_INFO[c];
    const items = partsIn(c);
    const sev = severityFor(c);
    const rows = items.length ? items : [null];
    rows.forEach((it, idx) => {
      const row = el("div", `row${it ? "" : " empty"}${sev ? " " + sev : ""}${selected === c ? " sel" : ""}${flash.includes(c) ? " flash" : ""}`);
      row.tabIndex = 0;
      row.setAttribute("role", "button");
      row.dataset.cat = c;
      const catLabel = c === "storage" && items.length > 1 ? `${info.label} ${idx + 1}` : info.label;
      const sevIcon = sev ? icon(sev === "error" ? "error" : "warning") : "";
      if (it) {
        const qtyMax = c === "ram" ? MAX_RAM_KITS : c === "fans" ? MAX_FAN_PACKS : 0;
        row.setAttribute("aria-label", `${info.label}: ${partName(it.part)}. Change`);
        row.innerHTML = `
          <div class="ico">${icon(c)}</div>
          <div class="mid"><div class="cat">${esc(catLabel)}${sev ? `<span class="chip ${sev === "error" ? "err" : "warn"}">${sev === "error" ? "Problem" : "Heads-up"}</span>` : ""}</div>
            <div class="name">${esc(partName(it.part))}</div><div class="specs">${chipsHtml(it.part)}</div></div>
          <div class="right">${priceHtml(it.part, it.qty ?? 1)}
            ${qtyMax ? `<span class="qty" aria-label="Quantity"><button data-q="-1" aria-label="One fewer">−</button><span>${it.qty}</span><button data-q="1" aria-label="One more">+</button></span>` : ""}</div>
          <button class="x" aria-label="Remove ${esc(info.label)}">${icon("close")}</button>`;
        row.querySelector(".x")!.addEventListener("click", (e) => {
          e.stopPropagation();
          removePart(c, it.slot);
        });
        row.querySelectorAll<HTMLButtonElement>("[data-q]").forEach((b) =>
          b.addEventListener("click", (e) => {
            e.stopPropagation();
            const n = Math.min(qtyMax, Math.max(1, (it.qty ?? 1) + +b.dataset.q!));
            if (n === it.qty) return;
            const nb = copyBuild(build);
            if (c === "ram" && nb.ram) nb.ram.qty = n;
            if (c === "fans" && nb.fans) nb.fans.qty = n;
            setBuild(nb, [c]);
          })
        );
      } else {
        row.setAttribute("aria-label", `Choose ${info.label}`);
        row.innerHTML = `<div class="ico">${icon(c)}</div><div class="mid"><div class="cat">${esc(info.label)}${sevIcon}</div><div class="name">${esc(info.whatItDoes)}</div></div><div class="right"><span class="add">+ Choose</span></div>`;
      }
      const open = () => openPicker(c, it?.slot);
      row.addEventListener("click", open);
      row.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); }
      });
      row.addEventListener("mouseenter", () => view?.select(c));
      row.addEventListener("mouseleave", () => view?.select(selected));
      list.appendChild(row);
    });
    if (c === "storage" && items.length > 0 && items.length < MAX_STORAGE) {
      const add = el("button", "btn small ghost add-drive", `${icon("plus")} Add another drive`);
      add.addEventListener("click", () => openPicker("storage", build.storage.length));
      list.appendChild(add);
    }
  }
}

function removePart(c: Category, slot?: number): void {
  const nb = copyBuild(build);
  if (c === "storage") nb.storage.splice(slot ?? 0, 1);
  else if (c === "ram") nb.ram = null;
  else if (c === "fans") nb.fans = null;
  else (nb as unknown as Record<string, string | null>)[c] = null;
  if (selected === c) closeCard();
  setBuild(nb, [c], { sound: false });
  sfx("UITap");
}

// ------------------------------------------------------------------ issues
function fixLabel(c: Category, p: Part): string {
  const price = p.price_usd !== null ? formatMoney(p.price_usd) : "no price";
  return `<span class="n">${esc(partName(p))}</span><span class="p">${price}</span>`;
}

function issueEl(i: Issue, withFixes = true): HTMLElement {
  const d = el("div", `issue ${i.severity}`);
  d.innerHTML = `<div class="t">${icon(i.severity === "error" ? "error" : i.severity === "warning" ? "warning" : "info")}${esc(i.title)}</div><div class="m">${esc(i.message)}</div>`;
  if (withFixes && i.fix.length && i.code !== "missing") {
    const fixes = suggestFixes(build, i, cat, { limit: 3, avoid: lastChanged });
    if (fixes.length) {
      const f = el("div", "fixes", `<div class="lbl">Fix it: one click</div>`);
      for (const s of fixes) {
        const p = cat.get(s.partId)!;
        const b = el("button", "fix-btn", `${icon(s.category)}${fixLabel(s.category, p)}`);
        b.title = `Swap in ${partName(p)}`;
        b.addEventListener("click", () => {
          const slot = s.category === "storage" ? Math.max(0, build.storage.length - 1) : 0;
          setBuild(withPart(build, s.category, s.partId, slot), [s.category]);
          toast(`Swapped in ${partName(p)}`);
        });
        f.appendChild(b);
      }
      d.appendChild(f);
    }
  }
  if (i.code === "missing" || (i.code === "no-cooler" && i.severity !== "info") || (i.code === "no-gpu" && i.severity === "error")) {
    const c = i.fix[0];
    const b = el("button", "btn small", `${icon(c)} Choose ${esc(CATEGORY_INFO[c].label.toLowerCase())}`);
    b.style.marginTop = "8px";
    b.addEventListener("click", () => openPicker(c));
    d.appendChild(b);
  }
  return d;
}

function renderIssues(): void {
  const box = $("#issues");
  box.innerHTML = "";
  const serious = ev.issues.filter((i) => i.severity !== "info");
  const notes = ev.issues.filter((i) => i.severity === "info");
  if (!serious.length) {
    const ok = ev.status === "incomplete" ? `${icon("info")} No problems so far. Keep picking parts.` : `${icon("check")} Everything fits together.`;
    box.appendChild(el("div", "all-good", ok));
  }
  for (const i of serious.sort((a, b) => (a.severity === "error" ? -1 : 0) - (b.severity === "error" ? -1 : 0))) box.appendChild(issueEl(i));
  const shown = showAllNotes ? notes : notes.slice(0, 2);
  for (const i of shown) box.appendChild(issueEl(i));
  if (notes.length > 2) {
    const more = el("button", "more-notes", showAllNotes ? "Show fewer notes" : `Show ${notes.length - 2} more note${notes.length - 2 > 1 ? "s" : ""}`);
    more.addEventListener("click", () => {
      showAllNotes = !showAllNotes;
      renderIssues();
    });
    box.appendChild(more);
  }
}

function renderStatus(): void {
  const pill = $("#status-pill");
  pill.className = `status-pill glass ${ev.status}`;
  const missing = ev.issues.filter((i) => i.code === "missing").length;
  const text =
    ev.status === "error" ? `${ev.errorCount} problem${ev.errorCount > 1 ? "s" : ""} to fix`
    : ev.status === "incomplete" ? `${missing} part${missing > 1 ? "s" : ""} to go`
    : ev.status === "warning" ? `Compatible · ${ev.warningCount} heads-up${ev.warningCount > 1 ? "s" : ""}`
    : "Compatible";
  pill.innerHTML = `<span class="dot"></span>${text}`;
}

// ------------------------------------------------------------------ totals
let lastTotal = -1;
function renderTotal(): void {
  const rb = resolve(build, cat);
  const sum = priceBuild(rb, prices);
  const sumEl = $("#total-sum");
  sumEl.textContent = formatMoney(sum.total);
  if (lastTotal >= 0 && lastTotal !== sum.total) {
    sumEl.classList.remove("bump");
    void sumEl.offsetWidth;
    sumEl.classList.add("bump");
    setTimeout(() => sumEl.classList.remove("bump"), 220);
  }
  lastTotal = sum.total;
  const parts: string[] = [];
  if (sum.unpricedCount) parts.push(`${sum.unpricedCount} part${sum.unpricedCount > 1 ? "s" : ""} without a price`);
  if (sum.oldestChecked) parts.push(`prices checked ${formatDate(sum.oldestChecked)} or later`);
  $("#total-sub").innerHTML = `${esc(parts.join(" · "))}. <a href="/about/#prices">Not live prices</a>.`;
  const psuW = rb.psu?.specs.wattage_w ?? 0;
  const draw = ev.power.drawW;
  const bar = $("#power-bar");
  const frac = psuW ? Math.min(1, draw / psuW) : 0;
  bar.style.width = `${Math.round(frac * 100)}%`;
  const hasErr = ev.issues.some((i) => i.code === "psu-wattage");
  const hasWarn = ev.issues.some((i) => i.code === "psu-headroom");
  bar.className = hasErr ? "err" : hasWarn ? "warn" : "";
  $("#power-txt").innerHTML = `<span>${term("Estimated draw", "draw")} ~${draw} W</span><span>${psuW ? `PSU ${psuW} W · ` : ""}aim for ${ev.power.recommendedW} W+</span>`;
}

function renderPresets(): void {
  const box = $("#presets");
  box.innerHTML = "";
  const wiz = el("button", "btn small primary", `${icon("check")} Build for me`);
  wiz.addEventListener("click", () => openWizard(toolCtx));
  box.appendChild(wiz);
  for (const p of PRESETS) {
    const b = el("button", "btn small", esc(p.label));
    b.title = p.blurb;
    b.addEventListener("click", () => {
      setBuild(copyBuild(p.build), CATEGORIES.slice());
      toast(`${p.label} build loaded`);
    });
    box.appendChild(b);
  }
}

function renderAll(flash: Category[] = []): void {
  renderList(flash);
  renderIssues();
  renderStatus();
  renderTotal();
  if (selected) renderCard(selected);
}

// ------------------------------------------------------------------ spec card
function closeCard(): void {
  selected = null;
  $("#spec-card").classList.add("hidden");
  view?.select(null);
  document.querySelectorAll(".row.sel").forEach((r) => r.classList.remove("sel"));
}

function renderCard(c: Category): void {
  const card = $("#spec-card");
  const items = partsIn(c);
  const info = CATEGORY_INFO[c];
  if (!items.length) {
    closeCard();
    return;
  }
  const { part: p, qty = 1 } = items[0];
  const q = prices.quote(p, "USD");
  const issues = ev.issues.filter((i) => i.parts.includes(c) && i.code !== "missing");
  card.innerHTML = `
    <button class="btn small ghost close" aria-label="Close">${icon("close")}</button>
    <span class="kicker">${icon(c)}${esc(info.title)}</span>
    <h3>${esc(partName(p))}</h3>
    ${p.unverified ? `<div class="note">${icon("info")} Some specs for this part couldn't be confirmed on the maker's page${p.unverified_fields?.length ? ` (${esc(p.unverified_fields.join(", "))})` : ""}. Double-check before buying.</div>` : ""}
    <p class="what">${esc(info.whatItDoes)} ${esc(info.connectsTo)}</p>
    <table class="spec-table"><tbody>${specLines(p).map((s) => `<tr><th>${term(s.label, s.term)}</th><td>${esc(s.value)}</td></tr>`).join("")}</tbody></table>
    ${p.notes ? `<div class="note">${esc(p.notes)}</div>` : ""}
    <div class="price-row"><span class="price">${q ? formatMoney(q.amount * qty) : "Check price"}</span>
      <span class="checked">${q ? `Reference price, checked ${formatDate(q.checked)}<br>${p.price_url ? `<a href="${esc(p.price_url)}" target="_blank" rel="noopener nofollow">${esc(q.source)}</a>` : esc(q.source)}` : "No dated price on file. Use the store links below."}</span></div>
    <div class="src">Check current price:</div>
    <div class="stores">${prices.links(p).map((l) => `<a class="btn small" href="${esc(l.url)}" target="_blank" rel="noopener nofollow">${esc(l.store)} ${icon("external")}</a>`).join("")}</div>
    <div class="src">Specs from <a href="${esc(p.source_url)}" target="_blank" rel="noopener nofollow">the maker's page</a>${p.data_source === "techfuelhq" ? ' via the <a href="/credits/#data">TechFuelHQ dataset</a>' : ""}.</div>
    <div class="issues-in-card"></div>
    <div class="actions"><button class="btn primary change">${icon("swap")} Change</button><button class="btn danger remove">Remove</button></div>`;
  const box = card.querySelector(".issues-in-card")!;
  for (const i of issues) box.appendChild(issueEl(i, false)).classList.add("issue");
  card.querySelector(".close")!.addEventListener("click", closeCard);
  card.querySelector(".change")!.addEventListener("click", () => openPicker(c, items[0].slot));
  card.querySelector(".remove")!.addEventListener("click", () => removePart(c, items[0].slot));
  card.classList.remove("hidden");
}

function showCard(c: Category | null): void {
  if (!c || !partsIn(c).length) {
    if (c) openPicker(c);
    else closeCard();
    return;
  }
  selected = c;
  view?.select(c);
  renderCard(c);
  document.querySelectorAll<HTMLElement>(".row").forEach((r) => r.classList.toggle("sel", r.dataset.cat === c));
  document.querySelector<HTMLElement>(`.row[data-cat="${c}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  sfx("UITap");
}

// ------------------------------------------------------------------ picker
let pickerState: { c: Category; slot?: number; f: Filters; compatibleOnly: boolean } | null = null;

function closePicker(): void {
  document.querySelector(".picker")?.remove();
  document.querySelector(".scrim")?.remove();
  pickerState = null;
}

function candidateCheck(c: Category, p: Part, slot?: number): { sev: "error" | "warning" | null; why: string } {
  const nb = withPart(build, c, p.id, slot ?? 0);
  if (c === "storage" && slot !== undefined && slot >= build.storage.length) nb.storage = [...build.storage, p.id];
  const e = evaluate(nb, cat);
  const mine = e.issues.filter((i) => i.parts.includes(c) && i.severity !== "info");
  const err = mine.find((i) => i.severity === "error");
  if (err) return { sev: "error", why: err.title };
  const warn = mine.find((i) => i.severity === "warning");
  return warn ? { sev: "warning", why: warn.title } : { sev: null, why: "" };
}

function openPicker(c: Category, slot?: number): void {
  closePicker();
  const info = CATEGORY_INFO[c];
  pickerState = { c, slot, f: defaultFilters(), compatibleOnly: true };
  const all = cat.list(c) as Part[];
  const fc = facets(all, c);
  const scrim = el("div", "scrim");
  scrim.addEventListener("click", closePicker);
  const pk = el("aside", "picker");
  pk.setAttribute("role", "dialog");
  pk.setAttribute("aria-modal", "true");
  pk.setAttribute("aria-label", `Choose ${info.label}`);
  const chipGroup = (label: string, key: "brands" | "sockets" | "memory" | "forms", values: string[]) =>
    values.length > 1 ? `<div class="grp" data-key="${key}"><span>${label}</span>${values.map((v) => `<button class="fchip" aria-pressed="false" data-v="${esc(v)}">${esc(v)}</button>`).join("")}</div>` : "";
  pk.innerHTML = `
    <header>
      <div class="top"><h2>${icon(c)}Choose ${esc(info.label.toLowerCase())}</h2><button class="btn small ghost close" aria-label="Close">${icon("close")}</button></div>
      <div class="search">${icon("search")}<input type="search" placeholder="Search ${esc(info.label.toLowerCase())}…" aria-label="Search"></div>
      <div class="filters">
        ${chipGroup("Brand", "brands", fc.brands)}
        ${chipGroup("Socket", "sockets", fc.sockets)}
        ${chipGroup("Memory", "memory", fc.memory)}
        ${chipGroup(c === "cooler" ? "Type" : c === "storage" ? "Interface" : "Size", "forms", fc.forms)}
        ${fc.vram.length ? `<div class="grp" data-key="vram"><span>${term("VRAM", "vram")}</span>${fc.vram.map((v) => `<button class="fchip" aria-pressed="false" data-v="${v}">${v} GB</button>`).join("")}</div>` : ""}
        ${fc.watts.length ? `<div class="grp"><span>${term("Watts", "wattage")}</span><select class="minw" aria-label="Minimum wattage"><option value="">Any</option>${fc.watts.map((w) => `<option value="${w}">${w} W+</option>`).join("")}</select></div>` : ""}
        ${fc.maxPrice ? `<label class="range">Max price <input type="range" class="maxp" min="0" max="${fc.maxPrice}" step="10" value="${fc.maxPrice}"><b class="maxp-v">Any</b></label>` : ""}
        <select class="sort" aria-label="Sort">${sortOptions(c).map((o) => `<option value="${o.key}">${o.label}</option>`).join("")}</select>
        <label class="toggle"><input type="checkbox" class="compat" checked> Only parts that fit</label>
      </div>
      <div class="count"></div>
    </header>
    <div class="list" role="list"></div>`;
  document.body.append(scrim, pk);
  const st = pickerState;
  const listEl = pk.querySelector<HTMLElement>(".list")!;
  const currentIds = new Set(partsIn(c).map((x) => x.part.id));
  const draw = () => {
    const rows = applyFilters(all, st.f).map((p) => ({ p, chk: candidateCheck(c, p, slot) }));
    const shown = st.compatibleOnly ? rows.filter((r) => r.chk.sev !== "error") : rows;
    const hidden = rows.length - shown.length;
    pk.querySelector(".count")!.textContent = `${shown.length} part${shown.length === 1 ? "" : "s"}${hidden ? ` · ${hidden} hidden because they don't fit this build` : ""}`;
    listEl.innerHTML = "";
    if (!shown.length) listEl.appendChild(el("div", "empty-state", hidden ? "Nothing here fits the parts you already picked. Turn off “Only parts that fit” to see everything." : "No parts match these filters."));
    for (const { p, chk } of shown) {
      const row = el("button", `prow${currentIds.has(p.id) ? " current" : ""}${chk.sev === "error" ? " bad" : ""}`);
      row.setAttribute("role", "listitem");
      const badge = chk.sev === "error" ? `<span class="chip err">Doesn't fit</span>` : chk.sev === "warning" ? `<span class="chip warn">Fits, with a heads-up</span>` : `<span class="chip ok">${icon("check").replace("<svg", '<svg width="13" height="13"')} Fits</span>`;
      row.innerHTML = `
        <div><div class="n">${esc(partName(p))}</div><div class="specs">${badge}${chipsHtml(p)}</div>${chk.why ? `<div class="why ${chk.sev === "error" ? "err" : "warn"}">${esc(chk.why)}</div>` : ""}</div>
        <div class="r">${p.price_usd !== null ? `<div class="price">${formatMoney(p.price_usd)}</div><div class="date">checked ${formatDate(p.price_checked!)}</div>` : `<div class="price none">Check price</div>`}
          <span class="btn small ${currentIds.has(p.id) ? "on" : "primary"} pick">${currentIds.has(p.id) ? "Current" : "Pick"}</span></div>`;
      row.addEventListener("click", () => {
        const nb = c === "storage" && (slot === undefined || slot >= build.storage.length) ? { ...copyBuild(build), storage: [...build.storage, p.id].slice(0, MAX_STORAGE) } : withPart(build, c, p.id, slot ?? 0);
        closePicker();
        setBuild(nb, [c]);
        if (selected === c) renderCard(c);
      });
      listEl.appendChild(row);
    }
  };
  pk.querySelectorAll<HTMLElement>(".grp[data-key]").forEach((g) =>
    g.addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>(".fchip");
      if (!b) return;
      const key = g.dataset.key as "brands" | "sockets" | "memory" | "forms" | "vram";
      const on = b.getAttribute("aria-pressed") !== "true";
      b.setAttribute("aria-pressed", String(on));
      const v = key === "vram" ? Number(b.dataset.v) : b.dataset.v!;
      const arr = st.f[key] as (string | number)[];
      st.f = { ...st.f, [key]: on ? [...arr, v] : arr.filter((x) => x !== v) };
      draw();
    })
  );
  const search = pk.querySelector<HTMLInputElement>('input[type="search"]')!;
  search.addEventListener("input", () => { st.f.q = search.value; draw(); });
  pk.querySelector<HTMLSelectElement>(".sort")!.addEventListener("change", (e) => { st.f.sort = (e.target as HTMLSelectElement).value as Filters["sort"]; draw(); });
  pk.querySelector<HTMLInputElement>(".compat")!.addEventListener("change", (e) => { st.compatibleOnly = (e.target as HTMLInputElement).checked; draw(); });
  pk.querySelector<HTMLSelectElement>(".minw")?.addEventListener("change", (e) => { const v = (e.target as HTMLSelectElement).value; st.f.minWatts = v ? +v : null; draw(); });
  const mp = pk.querySelector<HTMLInputElement>(".maxp");
  mp?.addEventListener("input", () => {
    const v = +mp.value;
    st.f.maxPrice = v >= fc.maxPrice ? null : v;
    pk.querySelector(".maxp-v")!.textContent = st.f.maxPrice === null ? "Any" : formatMoney(v);
    draw();
  });
  pk.querySelector(".close")!.addEventListener("click", closePicker);
  draw();
  setTimeout(() => (matchMedia("(pointer: fine)").matches ? search.focus() : null), 50);
  sfx("UITap");
}

// ------------------------------------------------------------------ dialogs: export, save, my builds
async function copy(text: string, msg: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    toast(msg);
  } catch {
    toast("Couldn't copy: select the text and copy it yourself");
  }
}

function link(): string {
  return shareUrl(build, location.origin);
}

function exportDialog(): void {
  const md = exportMarkdown(build, cat, ev, prices, link());
  const d = dialog(`<h2>Export for Reddit</h2><p>A parts table with dated prices and the compatibility notes. Paste it into a post on r/buildapc or anywhere that takes Markdown.</p>
    <textarea readonly aria-label="Build as Markdown">${esc(md)}</textarea>
    <div class="row-btns"><button class="btn close">Close</button><button class="btn primary copy">${icon("text")} Copy text</button></div>`);
  d.querySelector(".copy")!.addEventListener("click", () => copy(md, "Copied: paste it into your post"));
  d.querySelector("textarea")!.addEventListener("focus", (e) => (e.target as HTMLTextAreaElement).select());
}

function saveDialog(): void {
  const rb = resolve(build, cat);
  const suggestion = rb.gpu ? `${rb.cpu ? partName(rb.cpu).replace(/^(AMD|Intel) /, "") + " + " : ""}${partName(rb.gpu).replace(/^(NVIDIA|AMD|ASUS|SAPPHIRE|XFX|ASRock|PowerColor)( AIB| FE)? /, "")}` : "My build";
  const d = dialog(`<h2>Save this build</h2><p>Saved in this browser only. Nothing is sent anywhere.</p>
    <input type="text" maxlength="60" value="${esc(suggestion.slice(0, 60))}" aria-label="Build name">
    <div class="row-btns"><button class="btn close">Cancel</button><button class="btn primary save">${icon("save")} Save</button></div>`);
  const inp = d.querySelector<HTMLInputElement>("input")!;
  inp.select();
  const go = () => {
    if (saveBuild(inp.value, build)) toast("Saved. Find it under My builds");
    else toast("Couldn't save: this browser blocks storage");
    closeDialog();
  };
  d.querySelector(".save")!.addEventListener("click", go);
  inp.addEventListener("keydown", (e) => e.key === "Enter" && go());
}

function myBuildsDialog(): void {
  const saved = listSaved();
  const d = dialog(`<h2>My builds</h2><p>Builds you saved in this browser. Nothing is sent anywhere.</p>
    ${saved.length ? `<ul class="saved">${saved.map((s) => `<li data-id="${esc(s.id)}"><div class="n"><b class="nm">${esc(s.name)}</b><div class="d">${new Date(s.savedAt).toLocaleString()}</div></div><button class="btn small open">Open</button><button class="btn small ghost ren">Rename</button><button class="btn small ghost del" aria-label="Delete ${esc(s.name)}">${icon("close")}</button></li>`).join("")}</ul>` : `<p class="empty-state">No saved builds yet. Use Save to keep one.</p>`}
    <div class="row-btns"><button class="btn close">Close</button>${saved.length ? `<button class="btn cmp">Compare…</button>` : ""}</div>`);
  d.querySelector(".cmp")?.addEventListener("click", () => openCompare(toolCtx));
  d.querySelectorAll<HTMLElement>("li").forEach((li) => {
    const s = saved.find((x) => x.id === li.dataset.id)!;
    li.querySelector(".open")!.addEventListener("click", () => {
      closeDialog();
      setBuild(buildFromHash("#b=" + encodeBuild(s.build), cat) ?? emptyBuild(), CATEGORIES.slice());
      toast(`Opened “${s.name}”`);
    });
    li.querySelector(".ren")!.addEventListener("click", () => {
      const n = li.querySelector<HTMLElement>(".n")!;
      n.innerHTML = `<input type="text" maxlength="60" value="${esc(s.name)}" aria-label="New name for ${esc(s.name)}">`;
      const inp = n.querySelector("input")!;
      inp.focus();
      inp.select();
      const done = (save: boolean) => { if (save) renameSaved(s.id, inp.value); myBuildsDialog(); };
      inp.addEventListener("keydown", (e) => { if (e.key === "Enter") done(true); if (e.key === "Escape") { e.stopPropagation(); done(false); } });
      inp.addEventListener("blur", () => done(true));
    });
    li.querySelector(".del")!.addEventListener("click", () => {
      deleteSaved(s.id);
      myBuildsDialog();
    });
  });
}

const toolCtx: ToolCtx = {
  cat,
  current: () => build,
  apply: (b, label) => { setBuild(b, CATEGORIES.slice()); toast(label); },
};

// ------------------------------------------------------------------ explode labels
const labelEls = new Map<Category, HTMLElement>();
function updateLabels(items: { cat: Category; x: number; y: number; visible: boolean }[], amount: number): void {
  const host = $("#labels");
  const on = amount > 0.6;
  const seen = new Set<Category>();
  const placed: { x: number; y: number; w: number; h: number }[] = [];
  // the case label last, so the parts inside get the best spots; then top to bottom
  const order = [...items].sort((a, b) => (a.cat === "case" ? 1 : 0) - (b.cat === "case" ? 1 : 0) || a.y - b.y);
  for (const it of order) {
    seen.add(it.cat);
    let e = labelEls.get(it.cat);
    if (!e) {
      e = el("div", "label3d");
      e.addEventListener("click", () => showCard(it.cat));
      host.appendChild(e);
      labelEls.set(it.cat, e);
    }
    const p = partsIn(it.cat)[0]?.part;
    const sev = severityFor(it.cat);
    const html = `<b>${esc(CATEGORY_INFO[it.cat].label)}</b><span>${p ? esc(partName(p)) : ""}</span>`;
    if (e.dataset.h !== html) { e.innerHTML = html; e.dataset.h = html; }
    const cls = `label3d${sev === "error" ? " err" : sev === "warning" ? " warn" : ""}`;
    if (e.className !== cls) e.className = cls;
    // nudge up until it doesn't overlap a label already placed
    const w = e.offsetWidth || 160, h = (e.offsetHeight || 40) + 4;
    let y = it.y - 14;
    for (let guard = 0; guard < 12; guard++) {
      const hit = placed.find((q) => Math.abs(q.x - it.x) < (q.w + w) / 2 && Math.abs(q.y - y) < h);
      if (!hit) break;
      y = hit.y - h;
    }
    placed.push({ x: it.x, y, w, h });
    e.style.transform = `translate(${Math.round(it.x)}px, ${Math.round(y)}px) translate(-50%, -100%)`;
    e.style.opacity = on && it.visible ? "1" : "0";
    e.style.pointerEvents = on ? "auto" : "none";
  }
  for (const [c, e] of labelEls) if (!seen.has(c)) e.style.opacity = "0";
}

// ------------------------------------------------------------------ boot
function bindChrome(): void {
  installRipple();
  installTips();
  installMenu();
  renderPresets();
  const beginner = $<HTMLInputElement>("#beginner");
  try { beginner.checked = localStorage.getItem("holorig.beginner") === "1"; } catch { /* ignore */ }
  document.body.classList.toggle("beginner", beginner.checked);
  beginner.addEventListener("change", () => {
    document.body.classList.toggle("beginner", beginner.checked);
    try { localStorage.setItem("holorig.beginner", beginner.checked ? "1" : "0"); } catch { /* ignore */ }
    toast(beginner.checked ? "Beginner mode on: hover a dotted spec for a plain explanation" : "Beginner mode off");
  });
  const snd = $<HTMLButtonElement>("#sound");
  const paintSound = () => { snd.innerHTML = icon(isMuted() ? "mute" : "sound"); snd.setAttribute("aria-label", isMuted() ? "Turn sound on" : "Turn sound off"); };
  paintSound();
  snd.addEventListener("click", () => { setMuted(!isMuted()); paintSound(); sfx("UITap"); });
  $("#copy-link").addEventListener("click", () => copy(link(), "Link copied: anyone with it sees this build"));
  $("#export").addEventListener("click", exportDialog);
  $("#save").addEventListener("click", saveDialog);
  $("#my-builds").addEventListener("click", myBuildsDialog);
  $("#compare").addEventListener("click", () => openCompare(toolCtx));
  if (/wizard/.test(location.hash)) setTimeout(() => openWizard(toolCtx), 50);
  $("#status-pill").addEventListener("click", () => $("#issues").scrollIntoView({ behavior: "smooth", block: "start" }));
  const ex = $<HTMLButtonElement>("#explode");
  ex.addEventListener("click", () => {
    if (!view) return;
    const on = view.toggleExplode();
    ex.innerHTML = `${icon(on ? "assemble" : "explode")} ${on ? "Assemble" : "Explode"}`;
    ex.setAttribute("aria-pressed", String(on));
    sfx(on ? "ExplodeWhoosh" : "SnapClick");
  });
  $("#reset-view").addEventListener("click", () => view?.resetView());
  const low = $<HTMLAnchorElement>("#low-toggle");
  low.textContent = LOW ? "Full graphics" : "Low graphics";
  low.href = LOW ? location.pathname + location.hash : `${location.pathname}?low=1${location.hash}`;
  low.addEventListener("click", (e) => { e.preventDefault(); location.href = LOW ? location.pathname + location.hash : `${location.pathname}?low=1${location.hash}`; });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (document.querySelector(".dialog")) closeDialog();
      else if (pickerState) closePicker();
      else closeCard();
    }
    const typing = (e.target as HTMLElement).closest("input, textarea, select");
    if (!typing && (e.key === "e" || e.key === "E") && !e.metaKey && !e.ctrlKey) ex.click();
  });
  window.addEventListener("hashchange", () => {
    const b = buildFromHash(location.hash, cat);
    if (b && encodeBuild(b) !== encodeBuild(build)) setBuild(b, CATEGORIES.slice(), { sound: false });
  });
  setTimeout(() => $("#stage-hint").classList.add("hide"), 6000);
}

async function boot3d(): Promise<void> {
  const sk = $("#skeleton");
  const bar = sk.querySelector<HTMLElement>(".bar i")!;
  try {
    const { View3D } = await import("../scene/view3d");
    view = new View3D({
      host: $("#canvas-host"),
      low: LOW,
      base: import.meta.env.BASE_URL,
      showFps: params.get("fps") === "1",
      onProgress: (f) => (bar.style.width = `${Math.round(f * 100)}%`),
      onPick: (c) => (c ? showCard(c) : closeCard()),
      onLabels: updateLabels,
    });
    await view.load(resolve(build, cat));
    view.setIssues(ev.issues);
    sk.classList.add("done");
    (window as unknown as Record<string, unknown>).holorig = { view, get build() { return build; }, setBuild: (b: Build) => setBuild(b, CATEGORIES.slice(), { sound: false }) };
    document.body.dataset.ready = "1";
  } catch (err) {
    console.error(err);
    sk.classList.add("error");
    sk.querySelector(".txt")!.textContent = "3D view couldn't start on this device (WebGL off?). The builder still works.";
    document.body.dataset.ready = "1";
  }
}

bindChrome();
renderAll();
if (/[#&](add|preset)=/.test(location.hash)) history.replaceState(null, "", `${location.pathname}${location.search}${buildHash(build)}`);
if (addedOnLoad) setTimeout(() => toast(`Added ${partName(addedOnLoad!)} to your build`), 300);
// let the list paint first, then fetch three.js + models
requestAnimationFrame(() => setTimeout(boot3d, 30));
