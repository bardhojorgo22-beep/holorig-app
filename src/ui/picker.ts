/**
 * The list you choose a part from. It never leaves a part out for not fitting (DECISIONS 43): good picks first, then
 * everything that fits, then what fits with a heads-up; parts that need other changes sit under one button that says how
 * many there are, and open by themselves when you search for one. Picking one is allowed: the build then shows the
 * problem and how to fix it. Unpriced parts are a separate matter (missing data) and stay behind their own switch.
 */
import { partName, resolve } from "../logic/catalog";
import { evaluate, withPart, type Issue } from "../logic/compat";
import { activeFilters, applyFilters, defaultFilters, facets, sortOptions, type ChipKey, type Filters } from "../logic/filter";
import { goodPicks } from "../logic/goodpicks";
import { hintFor } from "../logic/hints";
import { formatDate, formatMoney, inStock, isPriced, lastSeenText, shownPrice } from "../logic/prices";
import { search as searchParts } from "../logic/search";
import { currentShop } from "../logic/shop";
import { copyBuild, MAX_STORAGE, type Build, type Category, type Part } from "../logic/types";
import { chipsHtml, noPrice, OOS, speedChip } from "./bits";
import { CATEGORY_INFO } from "./describe";
import { announce, el, esc, holdPage, sfx, term, trapFocus } from "./dom";
import { icon } from "./icons";
import { closeLayer, openLayer } from "./layers";
import { compareParts } from "./partcompare";
import { act, inText, partsIn, S } from "./state";

export const SFF_MAX_LITRES = 20;
const SHOP = currentShop();
/** Choices that stay while you're on the page, whichever list you open. */
let compatibleOnly = false, showMisfits = false;
let back: { cat: Category; slot?: number; el: HTMLElement | null } | null = null;

export const pickerOpen = (): boolean => !!document.querySelector(".picker");
export function closePicker(): void {
  const pk = document.querySelector(".picker");
  if (!pk) return;
  pk.remove();
  document.querySelector(".scrim.for-picker")?.remove();
  closeLayer("picker");
  holdPage();
  // back to where you were; the parts list may have been drawn again in the meantime
  const rows = document.querySelectorAll<HTMLElement>(`#part-list .row[data-cat="${back?.cat}"] .name`);
  (back?.el?.isConnected ? back.el : rows[Math.min(back?.slot ?? 0, rows.length - 1)])?.focus({ preventScroll: true });
  back = null;
}

const withPick = (c: Category, p: Part, slot?: number): Build =>
  c === "storage" && (slot === undefined || slot >= S.build.storage.length) ? { ...copyBuild(S.build), storage: [...S.build.storage, p.id].slice(0, MAX_STORAGE) } : withPart(S.build, c, p.id, slot ?? 0);

export interface Fit { sev: "error" | "warning" | null; why: string; full: string }
/** Would it fit? With the reason in a few words, naming the mismatch itself ("AM4 board, your CPU is AM5"). */
function check(c: Category, p: Part, slot?: number): Fit {
  const mine = evaluate(withPick(c, p, slot), S.cat, S.opts).issues.filter((i) => i.parts.includes(c) && i.severity !== "info" && i.code !== "MISSING");
  const rb = resolve(S.build, S.cat), sp = p.specs as unknown as Record<string, unknown>;
  const crisp = (i: Issue): string | null => {
    if (i.code === "CPU-SOCKET") {
      if (c === "motherboard" && rb.cpu) return `${sp.socket} board, your CPU is ${rb.cpu.specs.socket}`;
      if (c === "cpu" && rb.motherboard) return `${sp.socket} CPU, your board is ${rb.motherboard.specs.socket}`;
    }
    if (i.code === "RAM-TYPE") {
      if (c === "ram" && rb.motherboard) return `${sp.type} memory, your board takes ${rb.motherboard.specs.memory_type}`;
      if (c === "motherboard" && rb.ram) return `${sp.memory_type} board, your memory is ${rb.ram.part.specs.type}`;
    }
    return null;
  };
  const say = (i: Issue): Fit => {
    const first = i.message.split(/(?<=\.)\s/)[0];
    return { sev: i.severity as "error" | "warning", why: crisp(i) ?? (first.length <= 90 ? first : i.title), full: `${i.title}. ${i.message}` };
  };
  const worst = mine.find((i) => i.severity === "error") ?? mine[0];
  return worst ? say(worst) : { sev: null, why: "", full: "" };
}

/** The limits the picked case puts on this category, in one line. */
function limits(c: Category): string {
  const cs = resolve(S.build, S.cat).case?.specs, bits: string[] = [];
  if (!cs) return "";
  if (c === "gpu") {
    if (cs.max_gpu_length_mm) bits.push(`up to ${cs.max_gpu_length_mm} mm long`);
    if (cs.expansion_slots) bits.push(`${cs.expansion_slots} slots thick at most`);
  }
  if (c === "cooler") {
    if (cs.max_cooler_height_mm) bits.push(`air coolers up to ${cs.max_cooler_height_mm} mm tall`);
    const rads = (["top", "front", "side", "bottom", "rear"] as const).flatMap((k) => cs.radiator_support?.[k] ?? []);
    bits.push(rads.length ? `radiators up to ${Math.max(...rads)} mm` : "no radiator mounts");
  }
  if (c === "psu") {
    if (cs.psu_form_factor?.length) bits.push(cs.psu_form_factor.join(" / "));
    if (cs.max_psu_length_mm) bits.push(`up to ${cs.max_psu_length_mm} mm long`);
  }
  if (c === "motherboard") bits.push(`${cs.motherboard_support.join(", ")} boards`);
  return bits.length ? `<div class="limits">${icon("case")} <span>Your case: ${esc(bits.join(" · "))}</span></div>` : "";
}

const NUMERIC = new Set<ChipKey>(["vram", "speeds", "sizes"]);
const small = (name: Parameters<typeof icon>[0]) => icon(name).replace("<svg", '<svg width="13" height="13"');

export function openPicker(c: Category, slot?: number): void {
  const from = document.activeElement as HTMLElement | null;
  closePicker();
  back = { cat: c, slot, el: from && from !== document.body && !from.closest("#part-list, .picker, .dialog") ? from : null };
  const info = CATEGORY_INFO[c], all = S.cat.list(c) as Part[], fc = facets(all, c);
  // with only a handful of current prices, hiding the rest would leave next to nothing to choose from
  const showAll = S.showUnpriced || all.filter((p) => shownPrice(p) !== null).length < 5;
  let f: Filters = { ...(S.filters.get(c) ?? defaultFilters()), q: "", maxLitres: null, hideUnpriced: !showAll };
  if (S.sff && c === "case") f = { ...f, maxLitres: SFF_MAX_LITRES, sort: "litres" };
  const scrim = el("div", "scrim for-picker"), pk = el("div", "picker");
  scrim.addEventListener("click", closePicker);
  pk.setAttribute("role", "dialog");
  pk.setAttribute("aria-modal", "true");
  pk.setAttribute("aria-labelledby", "pk-title");
  pk.tabIndex = -1;
  const group = (label: string, key: ChipKey, values: (string | number)[], show = (v: string | number) => String(v)) =>
    values.length > 1 ? `<div class="grp" role="group" aria-label="${label.replace(/<[^>]+>/g, "")}" data-key="${key}"><span>${label}</span>${values.map((v) => `<button class="fchip" type="button" aria-pressed="false" data-v="${esc(String(v))}">${esc(show(v))}</button>`).join("")}</div>` : "";
  const pick = (label: string, cls: string, values: { v: number; text: string }[]) =>
    values.length ? `<label class="grp"><span>${label}</span><select class="${cls}"><option value="">Any</option>${values.map((x) => `<option value="${x.v}">${esc(x.text)}</option>`).join("")}</select></label>` : "";
  const tick = (cls: string, text: string, on = false) => `<label class="toggle small"><input type="checkbox" class="${cls}"${on ? " checked" : ""}> ${text}</label>`;
  pk.innerHTML = `
    <div class="pk-head">
      <div class="top"><h2 id="pk-title">${icon(c)}Choose ${esc(inText(info.label))}</h2><button class="btn small ghost close" type="button" aria-label="Close">${icon("close")}</button></div>
      <p class="pk-hint">${esc(hintFor(c, S.build, S.cat, S.ev))}</p>
      <div class="search-row"><div class="search">${icon("search")}<input type="search" placeholder="Search ${esc(inText(info.label))}…" aria-label="Search ${esc(inText(info.label))}" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search"></div>
        <select class="sort" aria-label="Sort">${sortOptions(c).map((o) => `<option value="${o.key}">${o.label}</option>`).join("")}</select>
        <button class="btn f-toggle" type="button" aria-expanded="false" aria-controls="pk-filters">Filters</button></div>
      <div class="filters" id="pk-filters" hidden>
        ${group("Brand", "brands", fc.brands)}
        ${group(term("Socket", "socket", true), "sockets", fc.sockets)}
        ${group("Memory", "memory", fc.memory)}
        ${group(c === "cooler" ? "Type" : c === "storage" ? "Interface" : "Size", "forms", fc.forms)}
        ${group(term("Speed (MT/s)", "speed", true), "speeds", fc.speeds)}
        ${group("Capacity", "sizes", fc.sizes, (v) => (+v >= 1000 ? `${+(+v / 1000).toFixed(1)} TB` : `${v} GB`))}
        ${group(term("VRAM", "vram", true), "vram", fc.vram, (v) => `${v} GB`)}
        ${group(term("Cables", "modular", true), "cables", fc.cables)}
        ${group("Colour", "colors", fc.colors)}
        ${group("Lights", "rgb", fc.rgb)}
        ${pick("Watts", "minw", fc.watts.map((w) => ({ v: w, text: `${w} W+` })))}
        ${pick(c === "case" ? "Takes a card of" : "Card length", "cardmm", fc.cardMm.map((v) => ({ v, text: c === "case" ? `${v} mm or more` : `up to ${v} mm` })))}
        ${fc.maxPrice ? `<label class="range">Max price <input type="range" class="maxp" min="0" max="${fc.maxPrice}" step="10" value="${fc.maxPrice}"><b class="maxp-v">Any</b></label>` : ""}
        <div class="ticks">${tick("compat", "Show compatible only")}${fc.wifi ? tick("fwifi", "Wi-Fi built in") : ""}${tick("fstock", "Hide out of stock")}${tick("unpriced", "Show unpriced parts", showAll)}</div>
      </div>
      ${limits(c)}
      ${S.sff && c === "case" ? `<div class="sff-note">${icon("info")} <span>Small build mode: cases of ${SFF_MAX_LITRES} litres or less, smallest first.</span> <button class="linkish" type="button" data-sff-off>Show all</button></div>` : ""}
      <div class="count-row"><span class="count"></span><button class="linkish clear-f" type="button" hidden>Clear filters</button></div>
    </div>
    <div class="list"></div>
    <div class="cmp-tray" hidden><span></span><button class="btn small ghost clear" type="button">Clear</button><button class="btn small primary go" type="button">Compare</button></div>`;
  document.body.append(scrim, pk);
  const $p = <T extends HTMLElement = HTMLElement>(s: string) => pk.querySelector<T>(s)!;
  const input = $p<HTMLInputElement>('input[type="search"]'), listEl = $p(".list"), fToggle = $p(".f-toggle"), box = $p(".filters");
  fToggle.addEventListener("click", () => { box.hidden = !box.hidden; fToggle.setAttribute("aria-expanded", String(!box.hidden)); });
  const current = new Set(partsIn(c).map((x) => x.part.id));
  // one check per part, for as long as the list is open: filters and typing only rearrange the rows
  const fits = new Map<string, Fit>(), fit = (p: Part) => { let v = fits.get(p.id); if (!v) fits.set(p.id, v = check(c, p, slot)); return v; };
  const good = goodPicks(c, all.filter((p) => fit(p).sev === null), S.build, S.cat, S.ev, S.opts.wantWifi);
  const compare = new Set<string>();

  const choose = (p: Part) => {
    const nb = withPick(c, p, slot);
    closePicker();
    act.setBuild(nb, [c]);
  };
  const rowFor = (p: Part): HTMLElement => {
    const chk = fit(p), row = el("div", `prow${current.has(p.id) ? " current" : ""}${chk.sev === "error" ? " bad" : ""}`), on = current.has(p.id), id = `pk-${p.id}`;
    row.setAttribute("role", "listitem");
    row.dataset.fit = chk.sev ?? "ok";
    row.dataset.id = p.id;
    const badge = chk.sev === "error" ? `<span class="chip err">${small("error")} Won't fit</span>` : chk.sev === "warning" ? `<span class="chip warn">${small("warning")} Fits, with a heads-up</span>` : `<span class="chip ok">${small("check")} Fits</span>`;
    const seen = SHOP ? null : lastSeenText(p);
    row.innerHTML = `
      <div class="info"><button type="button" class="n" aria-describedby="${id}">${esc(partName(p))}</button>${good.has(p.id) ? `<div class="good">${esc(good.get(p.id)!)}</div>` : ""}
        <div class="specs" id="${id}">${badge}${speedChip(p)}${chipsHtml(p)}</div>${chk.why ? `<div class="why ${chk.sev === "error" ? "err" : "warn"}" title="${esc(chk.full)}">${chk.sev === "error" ? "Won't fit: " : "Heads-up: "}${esc(chk.why)}</div>` : ""}${seen ? `<div class="seen">${esc(seen)}</div>` : ""}</div>
      <div class="r">${isPriced(p) ? `<div class="price">${formatMoney(shownPrice(p)!)}</div><div class="date">${inStock(p) ? "" : OOS}${SHOP ? "" : esc(formatDate(p.price_checked!))}</div>` : noPrice(p, "div")}
        <span class="btn small ${on ? "on" : "primary"} pick" aria-hidden="true">${on ? "Current" : "Pick"}</span></div>
      <label class="cmp-box"><input type="checkbox"${compare.has(p.id) ? " checked" : ""} aria-label="Compare ${esc(partName(p))}"><span aria-hidden="true">Compare</span></label>`;
    row.addEventListener("click", (e) => { if (!(e.target as Element).closest(".cmp-box")) choose(p); });
    row.querySelector<HTMLInputElement>(".cmp-box input")!.addEventListener("change", (e) => {
      const t = e.target as HTMLInputElement;
      if (t.checked && compare.size >= 3) { t.checked = false; announce("You can compare three at a time"); return; }
      if (t.checked) compare.add(p.id); else compare.delete(p.id);
      tray();
    });
    return row;
  };
  const tray = () => {
    const t = $p(".cmp-tray"), n = compare.size;
    t.hidden = !n;
    pk.classList.toggle("comparing", n >= 3);
    t.querySelector("span")!.textContent = n === 1 ? "Tick one or two more to compare" : `${n} parts to compare`;
    t.querySelector<HTMLButtonElement>(".go")!.disabled = n < 2;
  };
  const section = (cls: string, title: string, rows: Part[], fold?: { open: boolean; toggle: () => void }) => {
    if (!rows.length) return;
    const s = el("section", `pk-group ${cls}`), h = el("h3", "", fold ? `<button type="button" aria-expanded="${fold.open}">${esc(title)}${icon("chevron")}</button>` : esc(title));
    s.append(h);
    h.querySelector("button")?.addEventListener("click", () => fold!.toggle());
    if (!fold || fold.open) { const l = el("div", "rows"); l.setAttribute("role", "list"); l.append(...rows.map(rowFor)); s.append(l); }
    listEl.append(s);
  };
  let said = "";
  const draw = () => {
    S.filters.set(c, f);
    const n = activeFilters(f) + (compatibleOnly ? 1 : 0);
    fToggle.textContent = n ? `Filters (${n})` : "Filters";
    $p(".clear-f").hidden = !n;
    // a filter button that would leave nothing with the others as they are is dimmed (you can still press it)
    pk.querySelectorAll<HTMLElement>(".grp[data-key]").forEach((g) => {
      const key = g.dataset.key as ChipKey;
      g.querySelectorAll<HTMLButtonElement>(".fchip").forEach((b) => {
        const v = NUMERIC.has(key) ? Number(b.dataset.v) : b.dataset.v!;
        b.setAttribute("aria-pressed", String((f[key] as (string | number)[]).includes(v)));
        b.classList.toggle("none", !applyFilters(all, { ...f, [key]: [v] }).length);
      });
    });
    const rows = applyFilters(all, f), of = (sev: Fit["sev"]) => rows.filter((p) => fit(p).sev === sev);
    const ok = of(null), warn = of("warning"), bad = of("error"), shown = ok.length + warn.length;
    const typed = !!f.q.trim(), top = typed || n || f.sort !== "price-asc" ? [] : [...good.keys()].map((id) => ok.find((p) => p.id === id)).filter((p): p is Part => !!p);
    listEl.innerHTML = "";
    const { unknown, maxPrice } = searchParts(all, f.q);
    if (unknown.length && rows.length) listEl.append(el("p", "pk-note", esc(`We don't have “${unknown.join(" ")}” for ${inText(info.label)}, so it isn't used here.`)));
    section("top", "Good picks for this build", top);
    section("ok", top.length ? "Everything else that fits" : "Fits your build", ok.filter((p) => !top.includes(p)));
    section("warn", "Fits, with a heads-up", warn);
    const open = typed || showMisfits || !shown;
    if (!compatibleOnly) section("bad", open ? `Needs other changes too (${bad.length})` : `Show ${bad.length} that need other changes`, bad, shown && !typed ? { open, toggle: () => { showMisfits = !showMisfits; draw(); listEl.querySelector<HTMLElement>(".pk-group.bad h3 button")?.focus({ preventScroll: true }); } } : undefined);
    const hidden = compatibleOnly ? bad.length : 0, unpriced = f.hideUnpriced ? applyFilters(all, { ...f, hideUnpriced: false }).length - rows.length : 0;
    if (!shown && (hidden || !bad.length)) listEl.append(el("div", "empty-state", esc(hidden ? "Nothing here fits the parts you already picked. Turn off “Show compatible only” to see everything." : unpriced ? "No parts with a current price here. Turn on “Show unpriced parts” to see them all." : typed ? `Nothing matches “${f.q.trim()}”. Check the spelling, or try the brand or a number.` : "No parts match these filters.")));
    const text = `${shown} fit${shown === 1 ? "s" : ""}${bad.length ? ` · ${bad.length} ${hidden ? "that don't fit hidden" : `need${bad.length === 1 ? "s" : ""} other changes`}` : ""}${maxPrice !== null ? ` · up to ${formatMoney(maxPrice)}` : ""}`;
    $p(".count").textContent = text;
    if (said && said !== text) announce(text);
    said = text;
  };
  const set = (x: Partial<Filters>) => { f = { ...f, ...x }; draw(); };
  pk.querySelectorAll<HTMLElement>(".grp[data-key]").forEach((g) => g.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>(".fchip");
    if (!b) return;
    const key = g.dataset.key as ChipKey, v = NUMERIC.has(key) ? Number(b.dataset.v) : b.dataset.v!, arr = f[key] as (string | number)[];
    set({ [key]: arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v] });
  }));
  $p("[data-sff-off]")?.addEventListener("click", (e) => { (e.target as HTMLElement).closest(".sff-note")?.remove(); set({ maxLitres: null }); input.focus(); });
  let wait = 0;
  input.addEventListener("input", () => { clearTimeout(wait); wait = window.setTimeout(() => { set({ q: input.value }); listEl.scrollTop = 0; }, 60); });
  // Enter goes to the first match: what a keyboard user expects from a search box
  input.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); clearTimeout(wait); set({ q: input.value }); listEl.querySelector<HTMLElement>(".prow .n")?.focus(); } });
  const on = (sel: string, ev: string, fn: (t: HTMLInputElement) => void) => pk.querySelector(sel)?.addEventListener(ev, (e) => fn(e.target as HTMLInputElement));
  on(".sort", "change", (t) => set({ sort: t.value as Filters["sort"] }));
  on(".compat", "change", (t) => { compatibleOnly = t.checked; draw(); });
  on(".fwifi", "change", (t) => set({ wifi: t.checked }));
  on(".fstock", "change", (t) => set({ stock: t.checked }));
  on(".unpriced", "change", (t) => { S.showUnpriced = t.checked; set({ hideUnpriced: !t.checked }); });
  on(".minw", "change", (t) => set({ minWatts: t.value ? +t.value : null }));
  on(".cardmm", "change", (t) => set({ cardMm: t.value ? +t.value : null }));
  on(".maxp", "input", (t) => { set({ maxPrice: +t.value >= fc.maxPrice ? null : +t.value }); $p(".maxp-v").textContent = f.maxPrice === null ? "Any" : formatMoney(f.maxPrice); });
  // the controls that aren't buttons follow the kept filters
  const sync = () => {
    const val = (s: string, v: string) => { const x = pk.querySelector<HTMLInputElement | HTMLSelectElement>(s); if (x) x.value = v; }, tickOn = (s: string, v: boolean) => { const x = pk.querySelector<HTMLInputElement>(s); if (x) x.checked = v; };
    val(".sort", f.sort); val(".minw", String(f.minWatts ?? "")); val(".cardmm", String(f.cardMm ?? "")); val(".maxp", String(f.maxPrice ?? fc.maxPrice));
    tickOn(".compat", compatibleOnly); tickOn(".fwifi", f.wifi); tickOn(".fstock", f.stock);
    const v = pk.querySelector(".maxp-v"); if (v) v.textContent = f.maxPrice === null ? "Any" : formatMoney(f.maxPrice);
  };
  $p(".clear-f").addEventListener("click", () => { compatibleOnly = false; f = { ...defaultFilters(), q: f.q, sort: f.sort, hideUnpriced: f.hideUnpriced, maxLitres: f.maxLitres }; sync(); draw(); input.focus(); });
  $p(".cmp-tray .clear").addEventListener("click", () => { compare.clear(); tray(); draw(); });
  $p(".cmp-tray .go").addEventListener("click", () => compareParts(c, [...compare].map((id) => S.cat.get(id)!), fit, choose));
  $p(".close").addEventListener("click", closePicker);
  trapFocus(pk);
  sync();
  draw();
  openLayer("picker", closePicker);
  holdPage();
  // a mouse and keyboard: type straight away. A phone: no keyboard popping up over the list
  (matchMedia("(pointer: fine)").matches ? input : pk).focus({ preventScroll: true });
  sfx("UITap");
}
