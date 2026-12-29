/**
 * Builder page: the part list, compatibility panel, prices and sharing (plain DOM), plus the 3D view
 * (lazy-loaded). All build logic lives in src/logic; this file wires it to the page.
 */
import { buildPicture } from "../logic/pictures";
import "../styles/base.css";
import "../styles/builder.css";
import { catalog, fullCatalog, resolve, partName } from "../logic/catalog";
import { evaluate, suggestFixes, withPart, Evaluation, EvalOptions, Issue } from "../logic/compat";
import { speedOf } from "../logic/speed";
import { CATEGORIES, Category, Build, Part, copyBuild, unconfirmedCompatFields, emptyBuild, MAX_STORAGE, MAX_RAM_KITS, MAX_FAN_PACKS } from "../logic/types";
import { availablePresets, getPreset, presetBuild, presetNote, PRESETS, starterBuild } from "../logic/presets";
import { buildFromHash, buildHash, encodeBuild, exportMarkdown, shareUrl } from "../logic/share";
import { hydrateEbay } from "../logic/ebay";
import { pretendToday, defaultPriceProvider as prices, formatDate, formatMoney, inStock, isPriced, priceBuild, shownPrice } from "../logic/prices";
import { reportSpecUrl } from "../ui/report";
import { listSaved, saveBuild, deleteSaved, renameSaved, rememberLast, lastBuild } from "../logic/saved";
import { applyFilters, defaultFilters, facets, Filters, sortOptions, activeFilters, type ChipKey } from "../logic/filter";
import { summaryLine, CATEGORY_INFO, specChips, specLines } from "../ui/describe";
import { icon } from "../ui/icons";
import { el, esc, term, sfx, toast, installRipple, installTips, installMenu, isMuted, setMuted, dialog, closeDialog, softwareGl, webglAvailable, startWhenIdle } from "../ui/dom";
import { openWizard, openCompare, startGuide, ToolCtx } from "../ui/tools";
import { parseGuide } from "../logic/guide-link";
import { showPsuBar, showFixBar, hideFixBar, type FixBarCtx } from "../ui/fixbar";
import { assembling, startAssembly, stopAssembly } from "../ui/assembly";
import { canTakePhotos, photoOpen, takePhoto } from "../ui/photo";
import { startTour } from "../ui/tour";
import type { View3D } from "../scene/view3d";
import { litePack, wantsLite } from "../scene/lite";
import { MOODS, moodOf, type MoodId } from "../scene/moods";
import { currentShop, moneyScale, onShopPage } from "../logic/shop";
import { buildForMe } from "../logic/wizard";
import { extraLines, extraTotal, shopChrome, shopMissing, shopPriceLine, showExtras } from "../ui/shop";

pretendToday(location.search);
const SHOP = currentShop();
if (onShopPage() && !SHOP) { shopMissing(); throw new Error("no shop data"); }
// before the catalog is made, so the whole page uses the same prices
if (SHOP?.live) await (await import("../logic/shop-sheet")).refreshShop(SHOP, fullCatalog, new Date().toISOString().slice(0, 10));
const cat = catalog();
/** eBay prices never show on a shop's page. */
const ebayPrices = (root: ParentNode) => { if (!SHOP) hydrateEbay(root); };
const params = new URLSearchParams(location.search);
let LOW = params.get("low") === "1"; // also switched on when there is no graphics chip (boot3d)
if (LOW) document.body.classList.add("low");

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;

// ------------------------------------------------------------------ state
/** Some browsers refuse storage (blocked cookies, some embedded pages): the builder still has to work. */
const stored = (k: string): string | null => { try { return localStorage.getItem(k); } catch { return null; } };
const store = (k: string, v: string): void => { try { localStorage.setItem(k, v); } catch { /* not kept */ } };
let evalOpts: EvalOptions = { wantWifi: stored("holorig.wifi") === "1" };
/** SFF mode: the case picker shows small cases first (by litres) and pickers show the case's limits up front. */
let sffMode = stored("holorig.sff") === "1";
type Rgb = "off" | "subtle" | "full";
let caseColor: "white" | "black" = (() => { try { return localStorage.getItem("holorig.case") === "black" ? "black" : "white"; } catch { return "white"; } })();
let mood: MoodId = (() => { try { return moodOf(localStorage.getItem("holorig.mood")).id; } catch { return moodOf(null).id; } })();
let rgbMode: Rgb = (() => {
  try { const v = localStorage.getItem("holorig.rgb"); return v === "off" || v === "full" ? v : "subtle"; } catch { return "subtle"; }
})();
export const SFF_MAX_LITRES = 20;
let build: Build = initialBuild();
let ev: Evaluation = evaluate(build, cat, evalOpts);
let lastChanged: Category | null = null;
let selected: Category | null = null;
let view: View3D | null = null;
let showAllNotes = false;
/** "Show unpriced parts" (picker and fix-it suggestions): off by default, remembered for this visit only. */
let showUnpriced = false;
/** "Show compatible only" and each list's filters: kept while you're on the page, so reopening a list doesn't start over. */
let compatibleOnly = false;
const keptFilters = new Map<Category, Filters>();
/** Earlier and undone builds, newest last. */
const past: Build[] = [], future: Build[] = [];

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

/** Nothing saved from an earlier visit to the builder. */
const FIRST_VISIT = (() => { try { return localStorage.getItem("holorig.beginner") === null && localStorage.getItem("holorig.tour") === null && !lastBuild(); } catch { return true; } })();

function baseBuild(): Build {
  const fromHash = buildFromHash(location.hash, cat);
  if (fromHash) return fromHash;
  const pm = /preset=([\w-]+)/.exec(location.hash);
  const preset = pm ? getPreset(pm[1]) : null;
  if (preset) return presetBuild(preset, cat) ?? copyBuild(preset.build);
  if (/empty/.test(location.hash)) return emptyBuild();
  const last = lastBuild();
  if (last) return buildFromHash("#b=" + encodeBuild(last), cat) ?? firstBuild();
  return firstBuild();
}

/** What the page opens with. A shop may not sell every part of our starter builds: then the first one it can make. */
function firstBuild(): Build {
  if (!SHOP) return starterBuild(cat);
  const ready = availablePresets(cat);
  if (ready.length) return (ready.find((r) => r.preset.id === "1440p") ?? ready[0]).build;
  for (const usd of [1000, 1500, 2200, 3200, 5000]) {
    const r = buildForMe(usd * moneyScale(), "gaming-1080", cat) ?? buildForMe(usd * moneyScale(), "office", cat);
    if (r) return r.build;
  }
  return emptyBuild();
}

function setBuild(next: Build, changed: Category[] = [], opts: { sound?: boolean; history?: boolean } = {}): void {
  stopAssembly();
  document.querySelector(".side")?.classList.add("live");
  if (noView) queueMicrotask(() => showPicture($("#skeleton"), noView));
  const before = ev;
  const swapped = CATEGORIES.some((c) => JSON.stringify(partIds(build, c)) !== JSON.stringify(partIds(next, c)));
  if (swapped || JSON.stringify(build) !== JSON.stringify(next)) {
    if (opts.history !== false) { past.push(copyBuild(build)); past.splice(0, past.length - 50); future.length = 0; }
  }
  // another CPU or board can need another socket or memory: filters picked for the old one would hide what fits
  if (partIds(build, "cpu") !== partIds(next, "cpu") || partIds(build, "motherboard") !== partIds(next, "motherboard")) for (const c of ["cpu", "motherboard", "ram", "cooler"] as const) if (c !== changed[0]) keptFilters.delete(c);
  build = next;
  ev = evaluate(build, cat, evalOpts);
  lastChanged = changed[0] ?? lastChanged;
  history.replaceState(null, "", `${location.pathname}${location.search}${buildHash(build)}`);
  rememberLast(build);
  renderAll(changed);
  view?.setRadiatorMount(ev.radiator?.mount ?? null);
  view?.sync(resolve(build, cat), changed);
  view?.setIssues(ev.issues);
  // phones: the 3D view is at the top of the page, so go there to see the part go in
  if (swapped && opts.sound !== false && matchMedia("(max-width: 860px)").matches) window.scrollTo({ top: 0, behavior: "smooth" });
  if (opts.sound !== false) {
    if (ev.errorCount > before.errorCount) setTimeout(() => sfx("WarningTone"), 120);
    sfx(changed.length > 1 ? "SwapWhoosh" : "SnapClick");
  }
  // a pick that doesn't fit: say so where you're looking, with a fix that keeps the pick
  if (ev.errorCount && changed.length) showFixBar(fixCtx, changed.length === 1 ? changed[0] : null);
  else if (changed.length) showPsuBar(fixCtx);
  else hideFixBar();
}
/** One step back (or forward again) through the builds of this visit. */
function stepHistory(from: Build[], to: Build[]): void {
  const b = from.pop();
  if (!b) return;
  to.push(copyBuild(build));
  const changed = CATEGORIES.filter((c) => JSON.stringify(partIds(build, c)) !== JSON.stringify(partIds(b, c)));
  if (selected && !resolvesTo(b, selected)) closeCard();
  setBuild(b, changed, { history: false });
}
const resolvesTo = (b: Build, c: Category): boolean => { const v = partIds(b, c); return Array.isArray(v) ? v.length > 0 : !!v; };
const undo = () => stepHistory(past, future), redo = () => stepHistory(future, past);
const partIds = (b: Build, c: Category) => (c === "ram" || c === "fan" ? b[c]?.id ?? null : b[c]);
const fixCtx: FixBarCtx = { cat, get: () => ({ build, ev }), apply: (b, changed) => setBuild(b, changed), before: () => past.at(-1) ?? null };

// ------------------------------------------------------------------ part list
function partsIn(c: Category): { part: Part; qty?: number; slot?: number }[] {
  const rb = resolve(build, cat);
  switch (c) {
    case "ram": return rb.ram ? [{ part: rb.ram.part, qty: rb.ram.qty }] : [];
    case "fan": return rb.fan ? [{ part: rb.fan.part, qty: rb.fan.qty }] : [];
    case "storage": return rb.storage.map((part, slot) => ({ part, slot }));
    default: {
      const p = (rb as unknown as Record<string, Part | null>)[c];
      return p ? [{ part: p }] : [];
    }
  }
}

/** The part an issue is about: the one to change, else the first one named. Always a part that's in the build. */
const ownerOf = (i: Issue): Category => [...i.fix, ...i.parts].find((c) => partsIn(c).length) ?? i.parts[0];

/** "Compatible · 1 heads-up": the same words and counts on the 3D view and above the list. */
function verdict(): string {
  const many = (n: number, w: string) => `${n} ${w}${n > 1 ? "s" : ""}`;
  const missing = ev.issues.find((i) => i.code === "MISSING")?.parts.length ?? 0;
  const first = ev.errorCount ? `${many(ev.errorCount, "problem")} to fix` : missing ? `${many(missing, "part")} to go` : "Compatible";
  return [first, ...(ev.warningCount ? [many(ev.warningCount, "heads-up")] : [])].join(" · ");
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

/** Only reached for an unpriced part that is in the build anyway (old share link, or "Show unpriced parts"). */
const SOON = `<span class="price soon">Price coming soon</span>`;
const OOS = `<span class="chip oos">Out of stock</span>`;
/** Discontinued / marketplace-only parts (no price on purpose): "No longer sold" instead of "Price coming soon". */
const goneText = (p: Part) => (p.discontinued_reason === "marketplace-only" ? "Marketplace only" : "No longer sold");
const soonOrGone = (p: Part, tag = "span") => (p.discontinued ? `<${tag} class="price soon gone">${goneText(p)}</${tag}>` : tag === "span" ? SOON : `<${tag} class="price soon">Price coming soon</${tag}>`);

function priceHtml(p: Part, qty = 1): string {
  const q = prices.quote(p, "USD");
  if (!q) return soonOrGone(p);
  return `<span class="price">${formatMoney(q.amount * qty)}</span><span class="date">${inStock(p) ? "" : OOS}${SHOP ? "" : `${esc(formatDate(q.checked))} · ${esc(q.source)}`}</span>`;
}

const UNVERIFIED_TIP = "The maker's own page didn't confirm some of the specs our compatibility check uses (for example a size or a power figure). The check uses the best value we found; double-check those before you buy.";

/** How fast it is, in a few words, when a published test covers it. */
const speedChip = (p: Part): string => { const s = speedOf(p); return s ? `<span class="chip speed">${esc(s.short)}</span>` : ""; };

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
    // each problem is counted on one row only, so the chips add up to the summary line
    const mine = ev.issues.filter((i) => i.severity === sev && i.code !== "MISSING" && ownerOf(i) === c).length;
    const rows = items.length ? items : [null];
    rows.forEach((it, idx) => {
      const row = el("div", `row${it ? "" : " empty"}${sev ? " " + sev : ""}${selected === c ? " sel" : ""}${flash.includes(c) ? " flash" : ""}`);
      // a filled row holds buttons of its own, so there its name is the button; an empty row is one big button
      if (!it) { row.tabIndex = 0; row.setAttribute("role", "button"); }
      row.dataset.cat = c;
      const catLabel = c === "storage" && items.length > 1 ? `${info.label} ${idx + 1}` : info.label;
      const sevIcon = sev ? icon(sev === "error" ? "error" : "warning") : "";
      if (it) {
        const qtyMax = c === "ram" ? MAX_RAM_KITS : c === "fan" ? MAX_FAN_PACKS : 0;
        const slotInfo = c === "storage" ? ev.drives.find((d) => d.driveId === it.part.id) : null;
        // the button is named by its visible text, so voice control and screen readers agree; "change" is its description
        row.innerHTML = `
          <div class="ico">${icon(c)}</div>
          <div class="mid"><div class="cat" id="row-${c}-${idx}">${esc(catLabel)}${mine && idx === 0 ? `<span class="chip ${sev === "error" ? "err" : "warn"}">${mine > 1 ? `${mine} ` : ""}${sev === "error" ? "Problem" : "Heads-up"}${mine > 1 ? "s" : ""}</span>` : ""}</div>
            <button type="button" class="name" aria-describedby="row-${c}-${idx} row-change">${esc(partName(it.part))}</button><div class="specs">${speedChip(it.part)}${chipsHtml(it.part)}${slotInfo?.slot ? `<span class="chip slot">${slotInfo.slot === "SATA" ? "SATA port" : `in ${esc(slotInfo.slot)}`}</span>` : ""}</div></div>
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
            if (c === "fan" && nb.fan) nb.fan.qty = n;
            setBuild(nb, [c]);
          })
        );
      } else {

        row.innerHTML = `<div class="ico">${icon(c)}</div><div class="mid"><div class="cat">${esc(info.label)}${sevIcon}</div><div class="name">${esc(info.whatItDoes)}</div></div><div class="right"><span class="add">+ Choose</span></div>`;
      }
      const open = () => openPicker(c, it?.slot);
      row.addEventListener("click", open);
      if (!it) row.addEventListener("keydown", (e) => {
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
  list.insertAdjacentHTML("beforeend", forgetHtml());
}

/** What a parts list leaves out. No prices: we don't track these. */
function forgetHtml(): string {
  const items: [string, string][] = [
    ["Windows", "Not included with parts. You can install it from a USB stick; it needs a licence."],
    ["Monitor", "Match it to the graphics card: 1080p, 1440p or 4K."],
    ["Keyboard and mouse", "Any USB ones work."],
    ["Thermal paste", "Goes between the CPU and its cooler. Many coolers come with some: check the box."],
  ];
  return `<details class="forget"><summary>${icon("info")}<span><b>Don't forget</b> Windows, monitor, keyboard, mouse, thermal paste</span></summary><ul>${items.map(([n, d]) => `<li><b>${n}</b> ${d}</li>`).join("")}</ul></details>`;
}

/** No 3D on this device: a picture of the starter build (or the closest thing we have), clearly labelled. */
let noView = "";
function showPicture(sk: HTMLElement, why: string): void {
  noView = why;
  sk.classList.add("error", "picture");
  const p = PRESETS.find((x) => JSON.stringify(x.build) === JSON.stringify(build));
  const box = sk.querySelector<HTMLElement>(".box")!;
  box.innerHTML = `<img src="${buildPicture(p?.id ?? "1440p")}" alt="${esc(p ? `The ${p.label} starter build` : "An example PC")}">`;
  sk.querySelector(".txt")!.textContent = `${why} ${p ? "This is a picture of the starter build." : "This is an example picture, not your exact build."} Everything else works.`;
}

function removePart(c: Category, slot?: number): void {
  const nb = copyBuild(build);
  if (c === "storage") nb.storage.splice(slot ?? 0, 1);
  else if (c === "ram") nb.ram = null;
  else if (c === "fan") nb.fan = null;
  else (nb as unknown as Record<string, string | null>)[c] = null;
  if (selected === c) closeCard();
  setBuild(nb, [c], { sound: false });
  sfx("UITap");
}

// ------------------------------------------------------------------ issues
/**
 * One-click fix button: the full name (wraps to two lines, never cut to look like its neighbour), the key specs
 * that tell similar parts apart (memory: type, kit, speed, CL), and the price.
 */
function fixSpecs(c: Category, p: Part): string[] {
  const chips = specChips(p).slice(0, 3).map((x) => x.text);
  if (c === "ram") {
    const cl = (p as Part<"ram">).specs.cas_latency;
    if (cl) chips.push(`CL${cl}`);
  }
  return chips;
}

/** Words in each name that its look-alikes (same spec line) don't have, e.g. "White" vs "Black". */
function nameDifferences(names: string[]): string[] {
  const words = names.map((n) => n.replace(/[(),]/g, " ").split(/\s+/).filter(Boolean));
  return words.map((w, i) => w.filter((t) => words.every((o, j) => j === i || !o.includes(t))).slice(0, 3).join(" "));
}

function fixLabel(c: Category, p: Part, extra = ""): string {
  const v = shownPrice(p);
  const line = [...fixSpecs(c, p), ...(extra ? [extra] : [])].join(" · ");
  return `<span class="fx"><span class="n">${esc(partName(p))}</span><span class="s">${esc(line)}</span></span>${v !== null ? `<span class="p">${formatMoney(v)}</span>` : ""}`;
}

function issueEl(i: Issue, withFixes = true): HTMLElement {
  const d = el("div", `issue ${i.severity}`);
  d.dataset.rule = i.code;
  const showWhy = i.code !== "MISSING" && i.code !== "OS-TPM";
  const why = `<div class="why"><b>Why it matters:</b> ${esc(i.why)}</div><div class="how"><b>How to fix:</b> ${esc(i.howTo)}</div>${i.unconfirmed ? `<div class="how">The maker's page didn't confirm one of the specs behind this. Check it before you buy.</div>` : ""}`;
  d.innerHTML = `<div class="t">${icon(i.severity === "error" ? "error" : i.severity === "warning" ? "warning" : "info")}<span>${esc(i.title.replace(/ \(unconfirmed spec\)$/, ""))}</span></div>
    <div class="m">${esc(i.message)}</div>
    ${showWhy ? (i.severity === "error" ? why : `<details class="more-why"><summary>Why, and what to do</summary>${why}</details>`) : ""}`;
  if (withFixes && i.fix.length && i.code !== "MISSING") {
    const some = (pricedOnly: boolean) => suggestFixes(build, i, cat, { limit: 3, avoid: lastChanged, pricedOnly });
    const priced = some(!showUnpriced);
    const fixes = priced.length ? priced : some(false);
    if (fixes.length) {
      const f = el("div", "fixes", `<div class="lbl">Fix it: one click</div>`);
      // fixes whose spec lines match also show what sets them apart (the names may be cut at two lines)
      const parts = fixes.map((s) => cat.get(s.partId)!);
      const lines = fixes.map((s, k) => fixSpecs(s.category, parts[k]).join("|"));
      const extras = fixes.map((_, k) => {
        const twins = lines.map((l, j) => (l === lines[k] ? j : -1)).filter((j) => j >= 0);
        if (twins.length < 2) return "";
        return nameDifferences(twins.map((j) => partName(parts[j])))[twins.indexOf(k)];
      });
      for (const [k, s] of fixes.entries()) {
        const p = parts[k];
        const b = el("button", "fix-btn", `${icon(s.category)}${fixLabel(s.category, p, extras[k])}`);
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
  const chooseCat: Category | undefined = i.code === "MISSING" ? i.parts[0] : (i.code === "COOL-STOCK" && i.severity !== "info") ? "cooler" : i.code === "IGPU-NEEDED" ? "gpu" : undefined;
  if (chooseCat) {
    const c = chooseCat;
    const b = el("button", "btn small", `${icon(c)} Choose ${esc(inText(CATEGORY_INFO[c].label))}`);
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
  box.appendChild(el("div", `verdict ${ev.status}`, `${icon(ev.errorCount ? "error" : ev.warningCount ? "warning" : ev.status === "incomplete" ? "info" : "check")} ${esc(verdict())}`));
  for (const i of serious.sort((a, b) => (a.severity === "error" ? -1 : 0) - (b.severity === "error" ? -1 : 0))) box.appendChild(issueEl(i));
  const shown = showAllNotes ? notes : [];
  for (const i of shown) box.appendChild(issueEl(i));
  if (notes.length) {
    const more = el("button", "more-notes", showAllNotes ? "Hide notes" : `Show ${notes.length} note${notes.length > 1 ? "s" : ""} (nothing to fix)`);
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
  pill.innerHTML = `<span class="dot"></span>${esc(verdict())}`;
  // something still to choose: one button takes you straight to it
  const next = ev.issues.find((i) => i.code === "MISSING")?.parts[0]
    ?? (ev.issues.some((i) => i.code === "IGPU-NEEDED" && i.severity === "error") ? "gpu" : ev.issues.some((i) => i.code === "COOL-STOCK" && i.severity === "error") && !build.cooler ? "cooler" : undefined), b = $<HTMLButtonElement>("#next-part");
  b.hidden = !next;
  if (next) { b.dataset.cat = next; b.textContent = `Next: ${inText(CATEGORY_INFO[next].label)}`; }
  // nothing in the PC: nothing to pull apart, watch or photograph
  const none = !CATEGORIES.some((c) => partsIn(c).length), ex = $<HTMLButtonElement>("#explode");
  if (none && ex.getAttribute("aria-pressed") === "true") ex.click();
  for (const id of ["#explode", "#watch-build", "#photo"]) $<HTMLButtonElement>(id).disabled = none;
  $("#power-txt").hidden = none;
  $<HTMLButtonElement>("#undo").disabled = !past.length;
  $<HTMLButtonElement>("#redo").disabled = !future.length;
}

// ------------------------------------------------------------------ totals
let lastTotal = -1;
function renderTotal(): void {
  const rb = resolve(build, cat);
  const sum = priceBuild(rb, prices);
  sum.total += extraTotal();
  const sumEl = $("#total-sum");
  const none = !sum.total && sum.unpricedCount > 0; // every price has expired: "$0" would be wrong
  sumEl.textContent = none ? "No total" : formatMoney(sum.total);
  const un = $("#total-unpriced");
  un.textContent = sum.unpricedCount ? `${none ? "" : "+ "}${sum.unpricedCount} unpriced` : "";
  un.hidden = !sum.unpricedCount;
  un.title = sum.unpricedCount ? `${sum.unpricedCount} part${sum.unpricedCount > 1 ? "s" : ""} in this build ${sum.unpricedCount > 1 ? "have" : "has"} no current price yet, so ${sum.unpricedCount > 1 ? "they aren't" : "it isn't"} in the total.` : "";
  if (lastTotal >= 0 && lastTotal !== sum.total) {
    sumEl.classList.remove("bump");
    void sumEl.offsetWidth;
    sumEl.classList.add("bump");
    setTimeout(() => sumEl.classList.remove("bump"), 220);
  }
  lastTotal = sum.total;
  const since = sum.oldestChecked ? `, checked ${formatDate(sum.oldestChecked).replace(/, \d{4}$/, "")}+` : "";
  $("#total-sub").innerHTML = SHOP ? shopPriceLine() : `<a href="/about/#prices">Prices from retailers</a>${esc(since)}. <a href="/about/#ebay">eBay shown separately</a>.`;
  const psuW = rb.psu?.specs.wattage_w ?? 0;
  const draw = ev.power.loadW;
  const bar = $("#power-bar");
  const frac = psuW ? Math.min(1, draw / psuW) : 0;
  bar.style.width = `${Math.round(frac * 100)}%`;
  const hasErr = ev.issues.some((i) => i.code === "PSU-WATT-ERROR");
  const hasWarn = ev.issues.some((i) => i.code === "PSU-WATT-LOW" || i.code === "PSU-WATT-GPU-REC");
  bar.className = hasErr ? "err" : hasWarn ? "warn" : "";
  $("#power-txt").innerHTML = `<span>${term("Estimated load", "draw")} ~${draw} W</span><span>${psuW ? `PSU ${psuW} W · ` : ""}recommended ${ev.power.recommendedW} W+</span>`;
  $("#power-breakdown").innerHTML = ev.power.breakdown.length
    ? `<ul>${ev.power.breakdown.map((l) => `<li><span>${esc(l.label)}${l.note ? `<small>${esc(l.note)}</small>` : ""}</span><b>${l.watts} W</b></li>`).join("")}
        <li class="sum"><span>Estimated load</span><b>${draw} W</b></li>
        <li><span>× ${ev.power.factor} headroom<small>${ev.power.factor === 1.25 ? "ATX 3.x power supply" : "1.4 for older or no PSU picked"}</small></span><b>${Math.round(draw * ev.power.factor)} W</b></li>
        ${ev.power.gpuRecW ? `<li><span>Card maker's recommended PSU</span><b>${ev.power.gpuRecW} W</b></li>` : ""}
        <li class="sum"><span>Recommended (rounded up to 50 W)</span><b>${ev.power.recommendedW} W</b></li></ul>`
    : "<p>Add a CPU and graphics card to see the estimate.</p>";
  renderClearances();
}

function renderClearances(): void {
  const box = $("#clearances");
  if (!ev.clearances.length) { box.innerHTML = ""; box.hidden = true; return; }
  box.hidden = false;
  box.innerHTML = `<h3>${term("Fit", "clearance")} <small>(mm)</small></h3><ul>${ev.clearances.map(clearanceLi).join("")}</ul>`;
}

/** One fit bar ("Graphics card length · 135 mm spare", 199 / 335 mm): the sidebar and the part panel share it. */
function clearanceLi(c: Evaluation["clearances"][number]): string {
  const cls = c.spare < 0 ? "bad" : (c.unit === "mm" && c.spare < 10) ? "tight" : "ok";
  const txt = c.spare < 0 ? `too big by ${Math.round(-c.spare * 10) / 10} ${c.unit}` : `${Math.round(c.spare * 10) / 10} ${c.unit} spare`;
  const pct = Math.max(4, Math.min(100, (c.value / c.limit) * 100));
  return `<li class="${cls}"><div class="l"><span>${esc(c.label)}</span><b>${txt}</b></div><div class="bar"><i style="width:${pct}%"></i></div><div class="d">${c.value} / ${c.limit} ${c.unit} max${c.note ? ` · ${esc(c.note)}` : ""}</div></li>`;
}

/** The power supply's load bar in the part panel. */
function powerLi(psuW: number): string {
  const draw = ev.power.loadW;
  const cls = draw > psuW ? "bad" : ev.power.recommendedW > psuW ? "tight" : "ok";
  return `<ul class="fit-list"><li class="${cls}"><div class="l"><span>${term("Estimated load", "draw")}</span><b>${psuW - draw >= 0 ? `${psuW - draw} W spare` : `over by ${draw - psuW} W`}</b></div><div class="bar"><i style="width:${Math.max(4, Math.min(100, (draw / psuW) * 100))}%"></i></div><div class="d">~${draw} / ${psuW} W · recommended ${ev.power.recommendedW} W+</div></li></ul>`;
}

function renderPresets(): void {
  const box = $("#presets");
  box.innerHTML = "";
  const offered = availablePresets(cat);
  const newest = PRESETS.map((p) => p.checked).sort().at(-1);
  const note = document.querySelector("#presets-checked") ?? box.insertAdjacentElement("afterend", el("p", "presets-checked"));
  note!.id = "presets-checked";
  note!.textContent = newest && !SHOP ? `Starter builds last checked ${formatDate(newest)}.` : "";
  const wiz = el("button", "btn small primary", "Build for me");
  wiz.addEventListener("click", () => openWizard(toolCtx));
  box.appendChild(wiz);
  for (const { preset: p, build: pb } of offered) {
    const b = el("button", "btn small", esc(p.label));
    b.dataset.preset = p.id;
    const pnote = presetNote(pb, cat);
    b.title = `${p.blurb}${pnote ? ` ${pnote}.` : ""} Parts and prices last checked ${formatDate(p.checked)}.`;
    b.addEventListener("click", () => {
      keptFilters.clear();
      setBuild(copyBuild(pb), CATEGORIES.slice());
      toast(`${p.label} build loaded${pnote ? ` · ${pnote}` : ""}`);
    });
    box.appendChild(b);
  }
  const none = el("button", "btn small ghost", "Start empty");
  none.id = "start-empty";
  none.title = "Take every part out and choose them yourself";
  none.addEventListener("click", () => { closeCard(); keptFilters.clear(); setBuild(emptyBuild(), CATEGORIES.slice(), { sound: false }); });
  wiz.after(none); // near the start of the row, so phones show it without scrolling sideways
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
  const had = selected !== null;
  selected = null;
  $("#spec-card").classList.add("hidden");
  $("#spec-card").setAttribute("aria-hidden", "true");
  view?.select(null);
  if (had) view?.focus(null);
  document.querySelectorAll(".row.sel").forEach((r) => r.classList.remove("sel"));
}

/** Which fit bars belong to which part ("In this build" in the part panel). */
const FIT_FOR: Partial<Record<Category, string[]>> = {
  gpu: ["gpu-length", "gpu-slots", "gpu-thickness", "gpu-width"],
  cooler: ["cooler-height", "ram-cooler"],
  ram: ["ram-cooler"],
  psu: ["psu-length"],
  case: ["gpu-length", "cooler-height", "psu-length", "gpu-slots", "gpu-thickness", "gpu-width"],
};

function speedHtml(p: Part): string {
  const s = speedOf(p);
  return s ? `<p class="pd-speed">${esc(s.long)} <a href="${esc(s.source.url)}" target="_blank" rel="noopener nofollow">${esc(s.source.name)}, ${esc(formatDate(s.source.updated))}</a></p>` : "";
}

/** The part panel: a drawer over the right sidebar (a bottom sheet on phones), never over the 3D view. */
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
  const issues = ev.issues.filter((i) => i.parts.includes(c) && i.code !== "MISSING" && i.code !== "OS-TPM");
  const sources = [p.source_url, ...p.extra_sources].filter((u, k, a) => u && a.indexOf(u) === k);
  const host = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; } };
  const links = prices.links(p);
  const exact = links.find((l) => l.exact);
  const others = links.filter((l) => !l.exact);
  const fits = ev.clearances.filter((x) => (FIT_FOR[c] ?? []).includes(x.id));
  const psuW = c === "psu" ? (p as Part<"psu">).specs.wattage_w : 0;
  const unv = p.unverified.some((x) => x.startsWith("specs.") || x.startsWith("dimensions."));
  const priceBlock = q
    ? `<div class="pd-amount"><span class="price">${formatMoney(q.amount * qty)}</span>${qty > 1 ? `<span class="qty">${qty} × ${formatMoney(q.amount)}</span>` : ""}${inStock(p) ? "" : OOS}</div>
       <div class="checked">${SHOP ? shopPriceLine() : `Checked ${esc(formatDate(q.checked))} at ${esc(q.source)}${inStock(p) ? "" : " (out of stock then)"}`}</div>
       ${exact ? `<a class="btn primary pd-buy" href="${esc(exact.url)}" target="_blank" rel="noopener nofollow">View at ${esc(exact.store)} ${icon("external")}</a>` : ""}
       ${SHOP ? "" : `<div data-ebay="${esc(p.id)}" data-ebay-style="line"></div>`}`
    : p.discontinued
      ? `<div class="pd-amount">${soonOrGone(p)}</div><div class="checked">${p.discontinued_reason === "marketplace-only" ? "None of the shops we use sells it itself right now." : "The shops we use no longer sell it new."}</div>`
      : `<div class="pd-amount">${SOON}</div><div class="checked">We're checking current prices for this part.</div>${p.price_usd !== null ? `<div data-ebay="${esc(p.id)}" data-ebay-style="line"></div>` : ""}`;
  card.innerHTML = `
    <div class="pd-head">
      <button class="btn small ghost back" type="button">${icon("back")} Back to build</button>
      <button class="btn small ghost close" type="button" aria-label="Close">${icon("close")}</button>
    </div>
    <div class="pd-body">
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
        <table class="spec-table"><tbody>${specLines(p).map((s) => `<tr${s.unverified ? ' class="unv"' : ""}><th>${term(s.label, s.term)}</th><td>${esc(s.value)}${s.unverified ? ` <span class="chip unconf" title="${esc(UNVERIFIED_TIP)}">unverified</span>` : ""}</td></tr>`).join("")}</tbody></table>
        ${p.notes ? `<div class="note">${esc(p.notes)}</div>` : ""}
        <div class="src">Specs from the maker: ${sources.map((u) => `<a href="${esc(u)}" target="_blank" rel="noopener nofollow">${esc(host(u))}</a>`).join(" · ")}. ${SHOP ? "" : `<a href="/parts/${esc(p.id)}/">Part page</a> · <a class="report" href="${esc(reportSpecUrl(p))}" target="_blank" rel="noopener">Report wrong spec</a>`}</div>
      </details>
    </div>
    <div class="pd-foot actions"><button class="btn primary change" type="button">${icon("swap")} Change</button><button class="btn danger remove" type="button">Remove</button></div>`;
  ebayPrices(card);
  const box = card.querySelector(".issues-in-card")!;
  for (const i of issues) box.appendChild(issueEl(i, false)).classList.add("issue");
  card.querySelector(".close")!.addEventListener("click", closeCard);
  card.querySelector(".back")!.addEventListener("click", closeCard);
  card.querySelector(".change")!.addEventListener("click", () => openPicker(c, items[0].slot));
  card.querySelector(".remove")!.addEventListener("click", () => removePart(c, items[0].slot));
  const wasHidden = card.classList.contains("hidden");
  card.classList.remove("hidden");
  card.setAttribute("aria-hidden", "false");
  if (wasHidden) (card.querySelector(".pd-body") as HTMLElement).scrollTop = 0;
}

function showCard(c: Category | null): void {
  if (!c || !partsIn(c).length) {
    if (c) openPicker(c);
    else closeCard();
    return;
  }
  selected = c;
  view?.select(c);
  view?.focus(c);
  renderCard(c);
  document.querySelectorAll<HTMLElement>(".row").forEach((r) => r.classList.toggle("sel", r.dataset.cat === c));
  // on phones the panel is a bottom sheet: scrolling the list would push the 3D view out of sight
  if (!matchMedia("(max-width: 860px)").matches) document.querySelector<HTMLElement>(`.row[data-cat="${c}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  sfx("UITap");
}

// ------------------------------------------------------------------ picker
/**
 * The picker never hides a part for not fitting: every part shows, compatible ones first, and a part that won't fit
 * says why on its row. Picking it is allowed; the build then shows the problem and how to fix it. "Show compatible
 * only" (off by default) is there for people who want a shorter list. Unpriced parts are a separate matter (missing
 * data, not compatibility) and stay behind "Show unpriced parts".
 */
let pickerState: { c: Category; slot?: number; f: Filters } | null = null;

function closePicker(): void {
  document.querySelector(".picker")?.remove();
  document.querySelector(".scrim")?.remove();
  pickerState = null;
}

function candidateCheck(c: Category, p: Part, slot?: number): { sev: "error" | "warning" | null; why: string; full: string } {
  const nb = withPart(build, c, p.id, slot ?? 0);
  if (c === "storage" && slot !== undefined && slot >= build.storage.length) nb.storage = [...build.storage, p.id];
  const e = evaluate(nb, cat, evalOpts);
  const mine = e.issues.filter((i) => i.parts.includes(c) && i.severity !== "info");
  // the reason on the row: the issue's first sentence (it names the parts, e.g. "...uses AM5, but the board is AM4")
  const rb = resolve(build, cat);
  const sp = p.specs as unknown as Record<string, unknown>;
  // the commonest misfits get a reason that names the mismatch itself ("AM4 board, your CPU is AM5")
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
  const reason = (i: Issue) => {
    const first = i.message.split(/(?<=\.)\s/)[0];
    return { why: crisp(i) ?? (first.length <= 90 ? first : i.title), full: `${i.title}. ${i.message}` };
  };
  const err = mine.find((i) => i.severity === "error");
  if (err) return { sev: "error", ...reason(err) };
  const warn = mine.find((i) => i.severity === "warning");
  return warn ? { sev: "warning", ...reason(warn) } : { sev: null, why: "", full: "" };
}

/** The limits the picked case (or board) puts on this category, shown above the list. */
function limitsBanner(c: Category): string {
  const rb = resolve(build, cat);
  const cs = rb.case?.specs;
  const bits: string[] = [];
  if (cs && c === "gpu") {
    if (cs.max_gpu_length_mm) bits.push(`up to ${cs.max_gpu_length_mm} mm long`);
    if (cs.expansion_slots) bits.push(`${cs.expansion_slots} slots thick at most`);
  }
  if (cs && c === "cooler") {
    if (cs.max_cooler_height_mm) bits.push(`air coolers up to ${cs.max_cooler_height_mm} mm tall`);
    const rads = (["top", "front", "side", "bottom", "rear"] as const).flatMap((k) => cs.radiator_support?.[k] ?? []);
    bits.push(rads.length ? `radiators up to ${Math.max(...rads)} mm` : "no radiator mounts");
  }
  if (cs && c === "psu") {
    if (cs.psu_form_factor?.length) bits.push(cs.psu_form_factor.join(" / "));
    if (cs.max_psu_length_mm) bits.push(`up to ${cs.max_psu_length_mm} mm long`);
  }
  if (cs && c === "motherboard") bits.push(`${cs.motherboard_support.join(", ")} boards`);
  if (!bits.length) return "";
  return `<div class="limits">${icon("case")} Your case: ${esc(bits.join(" · "))}</div>`;
}

const NUMERIC = new Set<ChipKey>(["vram", "speeds", "sizes"]);
/** A label inside a sentence: "memory", but still "CPU". */
const inText = (label: string) => (/^[A-Z]{2}/.test(label) ? label : label.toLowerCase());

function openPicker(c: Category, slot?: number): void {
  closePicker();
  const info = CATEGORY_INFO[c];
  // with only a handful of current prices, hiding the rest would leave next to nothing to choose from
  const showAll = showUnpriced || (cat.list(c) as Part[]).filter((p) => shownPrice(p) !== null).length < 5;
  const kept = keptFilters.get(c);
  pickerState = { c, slot, f: { ...(kept ?? defaultFilters()), q: "", maxLitres: null, hideUnpriced: !showAll } };
  if (sffMode && c === "case") pickerState.f = { ...pickerState.f, maxLitres: SFF_MAX_LITRES, sort: "litres" };
  const all = cat.list(c) as Part[];
  const fc = facets(all, c);
  const scrim = el("div", "scrim");
  scrim.addEventListener("click", closePicker);
  const pk = el("aside", "picker");
  pk.setAttribute("role", "dialog");
  pk.setAttribute("aria-modal", "true");
  pk.setAttribute("aria-label", `Choose ${info.label}`);
  const chipGroup = (label: string, key: ChipKey, values: (string | number)[], show = (v: string | number) => String(v)) =>
    values.length > 1 ? `<div class="grp" data-key="${key}"><span>${label}</span>${values.map((v) => `<button class="fchip" type="button" aria-pressed="false" data-v="${esc(String(v))}">${esc(show(v))}</button>`).join("")}</div>` : "";
  pk.innerHTML = `
    <header>
      <div class="top"><h2>${icon(c)}Choose ${esc(inText(info.label))}</h2><button class="btn small ghost close" aria-label="Close">${icon("close")}</button></div>
      <div class="search-row"><div class="search">${icon("search")}<input type="search" placeholder="Search ${esc(/^[A-Z]{2}/.test(info.label) ? info.label : info.label.toLowerCase())}…" aria-label="Search"></div><button class="btn f-toggle" type="button" aria-expanded="false">Filters</button></div>
      <div class="filters shut">
        <label class="toggle small"><input type="checkbox" class="compat"> Show compatible only</label>
        ${chipGroup("Brand", "brands", fc.brands)}
        ${chipGroup("Socket", "sockets", fc.sockets)}
        ${chipGroup("Memory", "memory", fc.memory)}
        ${chipGroup(c === "cooler" ? "Type" : c === "storage" ? "Interface" : "Size", "forms", fc.forms)}
        ${chipGroup(term("Speed (MT/s)", "speed"), "speeds", fc.speeds)}
        ${chipGroup("Capacity", "sizes", fc.sizes, (v) => (+v >= 1000 ? `${+(+v / 1000).toFixed(1)} TB` : `${v} GB`))}
        ${chipGroup(term("VRAM", "vram"), "vram", fc.vram, (v) => `${v} GB`)}
        ${fc.watts.length ? `<div class="grp"><span>${term("Watts", "wattage")}</span><select class="minw" aria-label="Minimum wattage"><option value="">Any</option>${fc.watts.map((w) => `<option value="${w}">${w} W+</option>`).join("")}</select></div>` : ""}
        ${fc.maxPrice ? `<label class="range">Max price <input type="range" class="maxp" min="0" max="${fc.maxPrice}" step="10" value="${fc.maxPrice}"><b class="maxp-v">Any</b></label>` : ""}
        <select class="sort" aria-label="Sort">${sortOptions(c).map((o) => `<option value="${o.key}">${o.label}</option>`).join("")}</select>
        <label class="toggle small"><input type="checkbox" class="unpriced"${showAll ? " checked" : ""}> Show unpriced parts</label>
        <button class="linkish clear-f" type="button" hidden>Clear filters</button>
      </div>
      ${limitsBanner(c)}
      ${sffMode && c === "case" ? `<div class="sff-note">${icon("info")} SFF mode: cases of ${SFF_MAX_LITRES} litres or less, smallest first. <button class="linkish" type="button" data-sff-off>Show all</button></div>` : ""}
      <div class="count"></div>
    </header>
    <div class="list" role="list"></div>`;
  document.body.append(scrim, pk);
  const fToggle = pk.querySelector<HTMLElement>(".f-toggle")!;
  fToggle.addEventListener("click", () => fToggle.setAttribute("aria-expanded", String(!pk.querySelector(".filters")!.classList.toggle("shut"))));
  const st = pickerState;
  const listEl = pk.querySelector<HTMLElement>(".list")!;
  const currentIds = new Set(partsIn(c).map((x) => x.part.id));
  const draw = () => {
    keptFilters.set(c, st.f);
    const n = activeFilters(st.f);
    fToggle.textContent = n ? `Filters (${n})` : "Filters";
    pk.querySelector<HTMLElement>(".clear-f")!.hidden = !n;
    // a filter button that would leave nothing with the others as they are is dimmed (you can still press it)
    pk.querySelectorAll<HTMLElement>(".grp[data-key]").forEach((g) => {
      const key = g.dataset.key as ChipKey;
      g.querySelectorAll<HTMLButtonElement>(".fchip").forEach((b) => {
        const v = NUMERIC.has(key) ? Number(b.dataset.v) : b.dataset.v!;
        b.setAttribute("aria-pressed", String((st.f[key] as (string | number)[]).includes(v)));
        b.classList.toggle("none", !applyFilters(all, { ...st.f, [key]: [v] }).length);
      });
    });
    // compatible first, then heads-ups, then parts that won't fit; the chosen sort applies within each group
    const rank = { ok: 0, warning: 1, error: 2 } as const;
    const rows = applyFilters(all, st.f).map((p) => ({ p, chk: candidateCheck(c, p, slot) })).sort((a, b) => rank[a.chk.sev ?? "ok"] - rank[b.chk.sev ?? "ok"]);
    const shown = compatibleOnly ? rows.filter((r) => r.chk.sev !== "error") : rows;
    const hidden = rows.length - shown.length;
    const misfits = rows.filter((r) => r.chk.sev === "error").length;
    const unpricedHidden = st.f.hideUnpriced ? applyFilters(all, { ...st.f, hideUnpriced: false }).length - applyFilters(all, st.f).length : 0;
    pk.querySelector(".count")!.textContent = `${shown.length} part${shown.length === 1 ? "" : "s"}${hidden ? ` · ${hidden} that don't fit hidden` : misfits ? ` · ${misfits} won't fit this build (you can still pick them)` : ""}`;
    listEl.innerHTML = "";
    if (!shown.length) listEl.appendChild(el("div", "empty-state", hidden ? "Nothing here fits the parts you already picked. Turn off “Show compatible only” to see everything." : unpricedHidden ? "No parts with a current price yet. Turn on “Show unpriced parts” to see them all." : "No parts match these filters."));
    for (const { p, chk } of shown) {
      const row = el("button", `prow${currentIds.has(p.id) ? " current" : ""}${chk.sev === "error" ? " bad" : ""}`);
      row.setAttribute("role", "listitem");
      row.dataset.fit = chk.sev ?? "ok";
      const badge = chk.sev === "error" ? `<span class="chip err">${icon("error").replace("<svg", '<svg width="13" height="13"')} Won't fit</span>` : chk.sev === "warning" ? `<span class="chip warn">${icon("warning").replace("<svg", '<svg width="13" height="13"')} Fits, with a heads-up</span>` : `<span class="chip ok">${icon("check").replace("<svg", '<svg width="13" height="13"')} Fits</span>`;
      row.innerHTML = `
        <div><div class="n">${esc(partName(p))}</div><div class="specs">${badge}${speedChip(p)}${chipsHtml(p)}</div>${chk.why ? `<div class="why ${chk.sev === "error" ? "err" : "warn"}" title="${esc(chk.full)}">${chk.sev === "error" ? "Won't fit: " : "Heads-up: "}${esc(chk.why)}</div>` : ""}</div>
        <div class="r">${isPriced(p) ? `<div class="price">${formatMoney(shownPrice(p)!)}</div><div class="date">${inStock(p) ? (SHOP ? "" : esc(formatDate(p.price_checked!))) : OOS}</div>` : soonOrGone(p, "div")}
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
      const key = g.dataset.key as ChipKey;
      const on = b.getAttribute("aria-pressed") !== "true";
      const v = NUMERIC.has(key) ? Number(b.dataset.v) : b.dataset.v!;
      const arr = st.f[key] as (string | number)[];
      st.f = { ...st.f, [key]: on ? [...arr, v] : arr.filter((x) => x !== v) };
      draw();
    })
  );
  pk.querySelector("[data-sff-off]")?.addEventListener("click", (e) => {
    st.f = { ...st.f, maxLitres: null };
    (e.target as HTMLElement).closest(".sff-note")?.remove();
    draw();
  });
  const search = pk.querySelector<HTMLInputElement>('input[type="search"]')!;
  search.addEventListener("input", () => { st.f.q = search.value; draw(); });
  pk.querySelector<HTMLSelectElement>(".sort")!.addEventListener("change", (e) => { st.f.sort = (e.target as HTMLSelectElement).value as Filters["sort"]; draw(); });
  pk.querySelector<HTMLInputElement>(".compat")!.addEventListener("change", (e) => { compatibleOnly = (e.target as HTMLInputElement).checked; draw(); });
  pk.querySelector<HTMLInputElement>(".unpriced")!.addEventListener("change", (e) => {
    showUnpriced = (e.target as HTMLInputElement).checked;
    st.f = { ...st.f, hideUnpriced: !showUnpriced };
    draw();
    renderIssues(); // fix-it suggestions follow the same switch
  });
  pk.querySelector<HTMLSelectElement>(".minw")?.addEventListener("change", (e) => { const v = (e.target as HTMLSelectElement).value; st.f.minWatts = v ? +v : null; draw(); });
  const mp = pk.querySelector<HTMLInputElement>(".maxp");
  mp?.addEventListener("input", () => {
    const v = +mp.value;
    st.f.maxPrice = v >= fc.maxPrice ? null : v;
    pk.querySelector(".maxp-v")!.textContent = st.f.maxPrice === null ? "Any" : formatMoney(v);
    draw();
  });
  pk.querySelector(".close")!.addEventListener("click", closePicker);
  // the controls that aren't buttons follow the kept filters
  const sync = () => {
    pk.querySelector<HTMLSelectElement>(".sort")!.value = st.f.sort;
    pk.querySelector<HTMLInputElement>(".compat")!.checked = compatibleOnly;
    const w = pk.querySelector<HTMLSelectElement>(".minw");
    if (w) w.value = st.f.minWatts === null ? "" : String(st.f.minWatts);
    if (mp) { mp.value = String(st.f.maxPrice ?? fc.maxPrice); pk.querySelector(".maxp-v")!.textContent = st.f.maxPrice === null ? "Any" : formatMoney(st.f.maxPrice); }
  };
  pk.querySelector(".clear-f")!.addEventListener("click", () => {
    st.f = { ...defaultFilters(), q: st.f.q, sort: st.f.sort, hideUnpriced: st.f.hideUnpriced, maxLitres: st.f.maxLitres };
    sync();
    draw();
  });
  sync();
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
  return SHOP && SHOP.id !== "try" ? shareUrl(build, location.origin, location.pathname) : shareUrl(build, location.origin);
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
  apply: (b, label) => { keptFilters.clear(); setBuild(b, CATEGORIES.slice()); toast(label); },
  show: (b, parts) => { view?.sync(resolve(b ?? build, cat)); view?.setStaged(b && parts ? parts : null); },
};

// ------------------------------------------------------------------ explode labels
const labelEls = new Map<Category, HTMLElement>();
type Rect = { x: number; y: number; w: number; h: number };
const hits = (a: Rect, b: Rect, pad = 4) => a.x < b.x + b.w + pad && b.x < a.x + a.w + pad && a.y < b.y + b.h + pad && b.y < a.y + a.h + pad;
/** Last chosen offset per label: tried first next frame, so labels don't hop around while the PC turns. */
const labelOffset = new Map<Category, [number, number]>();
let leaderSvg: SVGSVGElement | null = null;
let labelsHidden = false;
addEventListener("resize", () => { for (const e of labelEls.values()) delete e.dataset.w; blockedAt = 0; });
let blockedCache: Rect[] = [];
let blockedAt = 0;

/** Which side of the PC a label is on, kept while its part is near the middle so it doesn't flip back and forth. */
const labelSide = new Map<Category, -1 | 1>();

/**
 * Wide stages: a column of labels on each side of the pulled-apart PC, with a line to each part, so no label covers a
 * part. Null when there isn't room for that (zoomed in, a low window): then each label looks for a spot near its part.
 */
function besideThePc(items: { cat: Category; x: number; y: number; visible: boolean }[], W: number, H: number, M: number, blocked: Rect[]): Map<Category, Rect> | null {
  const vis = items.filter((i) => i.visible && i.x > 0 && i.x < W && i.y > 0 && i.y < H);
  if (vis.length < 2 || vis.length < items.length) return null;
  const top = Math.max(M, ...blocked.filter((b) => b.y + b.h < H / 2).map((b) => b.y + b.h + 8));
  const end = Math.min(H - M, ...blocked.filter((b) => b.y > H / 2).map((b) => b.y - 8));
  const xs = vis.map((i) => i.x), x0 = Math.min(...xs), x1 = Math.max(...xs), mid = (x0 + x1) / 2;
  const pad = Math.max(56, (x1 - x0) * 0.17), out = new Map<Category, Rect>();
  for (const i of vis) if (Math.abs(i.x - mid) > 24 || !labelSide.has(i.cat)) labelSide.set(i.cat, i.x < mid ? -1 : 1);
  for (const side of [-1, 1] as const) {
    const col = vis.filter((i) => labelSide.get(i.cat) === side).sort((a, b) => a.y - b.y);
    const size = (c: Category) => ({ w: +labelEls.get(c)!.dataset.w!, h: +labelEls.get(c)!.dataset.hh! });
    let y = top;
    const rows = col.map((i) => { const { w, h } = size(i.cat); const r = { x: side < 0 ? Math.max(M, x0 - pad - w) : Math.min(W - M - w, x1 + pad), y: Math.max(y, i.y - h / 2), w, h }; y = r.y + h + 8; return r; });
    let floor = end;
    for (const r of [...rows].reverse()) { r.y = Math.min(r.y, floor - r.h); floor = r.y - 8; }
    if (rows.length && rows[0].y < top) return null;
    col.forEach((i, k) => out.set(i.cat, rows[k]));
  }
  const all = [...out.values()];
  return all.some((a, k) => all.slice(k + 1).some((b) => hits(a, b)) || blocked.some((b) => hits(a, b, 2))) ? null : out;
}

/**
 * Explode labels, laid out so they never overlap each other, the stage buttons or the edges, at any angle or size.
 * Each label tries spots around its part (closest first, the last frame's spot before the others); a label that
 * sits away from its part gets a leader line to a dot on the part. Narrow stages use short labels (category only).
 * A label that finds no free spot is hidden rather than drawn on top of another.
 */
function updateLabels(items: { cat: Category; x: number; y: number; visible: boolean }[], amount: number): void {
  const host = $("#labels");
  const on = amount > 0.6;
  // assembled: hide once, then do nothing per frame (no layout reads while the PC just spins)
  if (!on && labelsHidden) return;
  labelsHidden = !on;
  const W = host.clientWidth, H = host.clientHeight;
  const compact = W < 1100, columns = W >= 640; // names only where there is room beside the PC
  host.classList.toggle("compact", compact);
  if (!leaderSvg) {
    leaderSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    leaderSvg.classList.add("leaders");
    leaderSvg.setAttribute("aria-hidden", "true");
    host.prepend(leaderSvg);
  }
  // keep clear of the controls drawn over the stage. Measured at most every 250 ms: reading layout every frame
  // forced a style + layout pass per frame while the exploded PC turned (~6 fps on an Iris Xe)
  const now = performance.now();
  if (on && now - blockedAt > 250) {
    blockedAt = now;
    const hr = host.getBoundingClientRect();
    blockedCache = [];
    for (const sel of ["#status-pill", ".stage-tools", ".stage-foot", "#spec-card:not(.hidden)", "#stage-hint", "#next-part", "#moods", "#case-color"]) {
      const o = document.querySelector<HTMLElement>(sel);
      if (!o || o.offsetParent === null || getComputedStyle(o).opacity === "0") continue;
      const r = o.getBoundingClientRect();
      if (r.width && r.height) blockedCache.push({ x: r.left - hr.left, y: r.top - hr.top, w: r.width, h: r.height });
    }
  }
  const blocked = on ? blockedCache : [];
  const seen = new Set<Category>();
  const placed: Rect[] = [];
  const lines: string[] = [];
  const M = 6; // margin from the stage edges
  // parts inside the case first (they're the ones people look for), the case last; then top to bottom
  const order = [...items].sort((a, b) => (a.cat === "case" ? 1 : 0) - (b.cat === "case" ? 1 : 0) || a.y - b.y);
  // measure first (sizes are cached), then find each label its place
  const inPc = order.filter((it) => partsIn(it.cat).length);
  let sides: Map<Category, Rect> | null = null;
  const arrows = columns || matchMedia("(pointer: fine)").matches;
  for (const it of inPc) {
    seen.add(it.cat);
    let e = labelEls.get(it.cat);
    if (!e) {
      e = el("div", "label3d");
      // the arrows go straight to the other choices, the rest of the label opens the part's details
      e.addEventListener("click", (x) => ((x.target as HTMLElement).closest(".sw") ? openPicker(it.cat) : showCard(it.cat)));
      host.appendChild(e);
      labelEls.set(it.cat, e);
    }
    const p = partsIn(it.cat)[0]?.part;
    const sev = severityFor(it.cat);
    const label = CATEGORY_INFO[it.cat].label;
    const html = `<div><b>${esc(label)}</b>${compact ? "" : `<span>${p ? esc(partName(p)) : ""}</span>`}</div>${!arrows ? "" : `<button type="button" class="sw" title="Change ${esc(inText(label))}" aria-label="Change ${esc(inText(label))}">${icon("swap")}</button>`}`;
    if (e.dataset.h !== html) { e.innerHTML = html; e.dataset.h = html; delete e.dataset.w; }
    const cls = `label3d${it.cat === selected ? " sel" : ""}${sev === "error" ? " err" : sev === "warning" ? " warn" : ""}`;
    if (e.className !== cls) e.className = cls;
    // a shop page translates the label just after it's written: measure again when its text has changed
    const txt = e.textContent ?? "";
    if (!e.dataset.w || e.dataset.t !== txt) { e.dataset.t = txt; e.dataset.w = String(e.offsetWidth || 160); e.dataset.hh = String(e.offsetHeight || 40); }
  }
  if (on && columns) sides = besideThePc(inPc, W, H, M, blocked);
  for (const it of inPc) {
    const e = labelEls.get(it.cat)!, sev = severityFor(it.cat);
    const w = +e.dataset.w!, h = +e.dataset.hh!;
    let best: Rect | null = sides?.get(it.cat) ?? null;
    if (!sides && on && it.visible && it.x > -w && it.x < W + w && it.y > -h && it.y < H + h) {
      // candidate offsets of the label's top-left from the anchor: above (default), below, the sides, then further out
      const gap = 14, cands: [number, number][] = [];
      const prev = labelOffset.get(it.cat);
      if (prev) cands.push(prev);
      for (let ring = 0; ring < 7; ring++) {
        const d = ring * (h + 6);
        cands.push([-w / 2, -h - gap - d], [-w / 2, gap + d]);
        for (const side of [1, -1]) {
          const x = side > 0 ? gap + 4 : -w - gap - 4;
          cands.push([x, -h / 2 - d], [x, -h / 2 + d]);
          cands.push([x + side * (w / 2), -h - gap - d], [x + side * (w / 2), gap + d]);
        }
      }
      for (const [dx, dy] of cands) {
        const r: Rect = { x: it.x + dx, y: it.y + dy, w, h };
        if (r.x < M || r.y < M || r.x + w > W - M || r.y + h > H - M) continue;
        if (placed.some((q) => hits(q, r)) || blocked.some((q) => hits(q, r, 2))) continue;
        best = r;
        labelOffset.set(it.cat, [dx, dy]);
        break;
      }
    }
    if (best) {
      placed.push(best);
      e.style.transform = `translate(${Math.round(best.x)}px, ${Math.round(best.y)}px)`;
      e.style.opacity = "1";
      e.style.pointerEvents = "auto";
      e.dataset.shown = "1";
      // leader: from the nearest point of the label's box to the part
      const lx = Math.max(best.x, Math.min(it.x, best.x + w)), ly = Math.max(best.y, Math.min(it.y, best.y + h));
      const cls2 = sev === "error" ? "err" : sev === "warning" ? "warn" : "";
      lines.push(`<line class="${cls2}" x1="${lx.toFixed(1)}" y1="${ly.toFixed(1)}" x2="${it.x.toFixed(1)}" y2="${it.y.toFixed(1)}"/><circle class="${cls2}" cx="${it.x.toFixed(1)}" cy="${it.y.toFixed(1)}" r="3"/>`);
    } else {
      e.style.opacity = "0";
      e.style.pointerEvents = "none";
      delete e.dataset.shown;
      if (!on) labelOffset.delete(it.cat);
    }
  }
  for (const [c, e] of labelEls) if (!seen.has(c)) { e.style.opacity = "0"; e.style.pointerEvents = "none"; delete e.dataset.shown; }
  leaderSvg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  leaderSvg.style.opacity = on ? "1" : "0";
  const svgHtml = lines.join("");
  if (leaderSvg.dataset.h !== svgHtml) { leaderSvg.innerHTML = svgHtml; leaderSvg.dataset.h = svgHtml; }
}

// ------------------------------------------------------------------ step-by-step build, first visit
function watchBuild(): void {
  if (!view || assembling()) return;
  closeCard();
  hideFixBar();
  const ex = $("#explode");
  if (ex.getAttribute("aria-pressed") === "true") ex.click();
  if (matchMedia("(max-width: 860px)").matches) window.scrollTo({ top: 0, behavior: "smooth" });
  startAssembly(view, resolve(build, cat), () => view?.setIssues(ev.issues));
}
const tourActs = { buildForMe: () => openWizard(toolCtx), watch: watchBuild };

// ------------------------------------------------------------------ boot
function bindChrome(): void {
  installRipple();
  installTips();
  installMenu();
  renderPresets();
  const beginner = $<HTMLInputElement>("#beginner");
  // on for a first visit (and remembered), otherwise as the visitor left it
  try {
    if (FIRST_VISIT) localStorage.setItem("holorig.beginner", "1");
    beginner.checked = localStorage.getItem("holorig.beginner") === "1";
  } catch { beginner.checked = true; }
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
  // phones: the system's own share sheet (messages, WhatsApp, ...); everywhere else the link is copied
  const sheet = matchMedia("(pointer: coarse)").matches && !!navigator.share;
  if (sheet) $("#copy-link").textContent = "Share";
  $("#copy-link").addEventListener("click", async () => {
    if (sheet) {
      try { return await navigator.share({ title: SHOP ? `My PC from ${SHOP.name}` : "My PC build on HoloRig", url: link() }); }
      catch (e) { if ((e as Error).name === "AbortError") return; }
    }
    copy(link(), "Link copied: anyone with it sees this build");
  });
  showExtras(renderTotal);
  shopChrome(() => {
    const sum = priceBuild(resolve(build, cat), prices);
    return {
      lines: [...sum.lines.map((l) => ({ label: CATEGORY_INFO[l.part.category].label, name: partName(l.part), qty: l.qty, price: l.total !== null ? formatMoney(l.total) : "ask for the price" })), ...extraLines()],
      total: formatMoney(sum.total + extraTotal()), link: link(), problems: ev.issues.filter((i) => i.severity === "error" && i.code !== "MISSING").map((i) => i.title),
    };
  }, copy, () => { try { return view?.snapshot() ?? null; } catch { return null; } });
  document.querySelector("#export")?.addEventListener("click", exportDialog);
  $("#save").addEventListener("click", saveDialog);
  $("#my-builds").addEventListener("click", myBuildsDialog);
  $("#compare").addEventListener("click", () => openCompare(toolCtx));
  const wifi = $<HTMLInputElement>("#want-wifi");
  wifi.checked = !!evalOpts.wantWifi;
  wifi.addEventListener("change", () => {
    evalOpts = { ...evalOpts, wantWifi: wifi.checked };
    store("holorig.wifi", wifi.checked ? "1" : "0");
    setBuild(build, [], { sound: false });
  });
  const sff = $<HTMLInputElement>("#sff-mode");
  sff.checked = sffMode;
  sff.addEventListener("change", () => {
    sffMode = sff.checked;
    store("holorig.sff", sffMode ? "1" : "0");
    toast(sffMode ? `SFF mode on: the case list starts with cases of ${SFF_MAX_LITRES} L or less` : "SFF mode off");
    if (sffMode) openPicker("case");
  });
  const guide = parseGuide(location.hash);
  if (guide) setTimeout(() => startGuide(toolCtx, guide), 50);
  $("#undo").addEventListener("click", undo);
  $("#redo").addEventListener("click", redo);
  $("#next-part").addEventListener("click", (e) => openPicker((e.currentTarget as HTMLElement).dataset.cat as Category));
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
  $("#watch-build").addEventListener("click", watchBuild);
  const shot = $<HTMLButtonElement>("#photo");
  shot.innerHTML = `${icon("camera")} Photo`;
  shot.title = "Take a studio photo of this build";
  shot.addEventListener("click", () => { if (view) { closeCard(); void takePhoto(view, shot); } });
  $("#show-tour").addEventListener("click", () => { startTour(tourActs, true); $("#tour").scrollIntoView({ behavior: "smooth", block: "start" }); });
  // RGB lighting in the viewer: off / subtle (default, one soft colour) / full (rainbow); remembered
  const moods = $("#moods");
  moods.innerHTML = MOODS.map((m) => `<button type="button" role="radio" data-mood="${m.id}" aria-label="${m.name}" title="${m.name} light"><i style="--a:#${m.lamp[0].toString(16).padStart(6, "0")};--b:#${m.wall[0].toString(16).padStart(6, "0")}"></i></button>`).join("");
  const showMood = () => moods.querySelectorAll<HTMLButtonElement>("[data-mood]").forEach((b) => { const on = b.dataset.mood === mood; b.setAttribute("aria-checked", String(on)); b.tabIndex = on ? 0 : -1; });
  const pickMood = (id: MoodId) => {
    mood = id;
    try { localStorage.setItem("holorig.mood", id); } catch { /* ignore */ }
    showMood();
    view?.setMood(id);
  };
  showMood();
  moods.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>("[data-mood]");
    if (b) pickMood(b.dataset.mood as MoodId);
  });
  moods.addEventListener("keydown", (e) => {
    const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const i = (MOODS.findIndex((m) => m.id === mood) + step + MOODS.length) % MOODS.length;
    pickMood(MOODS[i].id);
    moods.querySelector<HTMLButtonElement>(`[data-mood="${mood}"]`)!.focus();
  });
  const caseBtn = $("#case-color");
  const showCase = () => {
    caseBtn.dataset.color = caseColor;
    caseBtn.querySelector("span")!.textContent = caseColor === "white" ? "White case" : "Black case";
  };
  showCase();
  caseBtn.addEventListener("click", () => {
    caseColor = caseColor === "white" ? "black" : "white";
    try { localStorage.setItem("holorig.case", caseColor); } catch { /* ignore */ }
    showCase();
    view?.setCaseColor(caseColor);
  });
  const rgbSeg = $("#rgb-mode");
  const showRgb = () => rgbSeg.querySelectorAll<HTMLButtonElement>("[data-rgb]").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.rgb === rgbMode)));
  showRgb();
  rgbSeg.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>("[data-rgb]");
    if (!b) return;
    rgbMode = b.dataset.rgb as Rgb;
    try { localStorage.setItem("holorig.rgb", rgbMode); } catch { /* ignore */ }
    showRgb();
    view?.setRgb(rgbMode);
  });
  rgbSeg.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const modes: Rgb[] = ["off", "subtle", "full"];
    const i = (modes.indexOf(rgbMode) + (e.key === "ArrowRight" ? 1 : 2)) % 3;
    rgbSeg.querySelector<HTMLButtonElement>(`[data-rgb="${modes[i]}"]`)!.click();
    rgbSeg.querySelector<HTMLButtonElement>(`[data-rgb="${modes[i]}"]`)!.focus();
  });
  const low = $<HTMLAnchorElement>("#low-toggle");
  const other = () => `${location.pathname}${LOW ? (softwareGl ? "?low=0" : "") : "?low=1"}${location.hash}`;
  low.textContent = LOW ? "Full graphics" : "Low graphics";
  low.href = other();
  low.addEventListener("click", (e) => { e.preventDefault(); location.href = other(); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (document.querySelector(".dialog")) closeDialog();
      else if (assembling()) stopAssembly();
      else if (photoOpen()) view?.closePhoto();
      else if (pickerState) closePicker();
      else if (selected) closeCard();
      else if (ex.getAttribute("aria-pressed") === "true") ex.click();
    }
    const typing = (e.target as HTMLElement).closest("input, textarea, select");
    if (!typing && (e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === "z" && !pickerState && !document.querySelector(".dialog") && !assembling()) {
      e.preventDefault();
      (e.shiftKey ? redo : undo)();
    }
    if (!typing && (e.key === "e" || e.key === "E") && !e.metaKey && !e.ctrlKey) ex.click();
  });
  window.addEventListener("hashchange", () => {
    const g = parseGuide(location.hash);
    if (g) { startGuide(toolCtx, g); return; }
    const b = buildFromHash(location.hash, cat);
    if (b && encodeBuild(b) !== encodeBuild(build)) setBuild(b, CATEGORIES.slice(), { sound: false });
  });
  setTimeout(() => $("#stage-hint").classList.add("hide"), 6000);
}

async function boot3d(): Promise<void> {
  const sk = $("#skeleton");
  const bar = sk.querySelector<HTMLElement>(".bar i")!;
  if (!webglAvailable()) {
    showPicture(sk, "This browser has 3D (WebGL) turned off.");
    document.body.dataset.ready = "1";
    return;
  }
  try {
    const soft = softwareGl && !params.has("low");
    if (soft) {
      LOW = true;
      document.body.classList.add("low");
      $("#low-toggle").textContent = "Full graphics";
    }
    if (wantsLite()) void litePack(import.meta.env.BASE_URL); // starts with the 3D code, not after it
    const { View3D } = await import("../scene/view3d");
    view = new View3D({
      host: $("#canvas-host"),
      low: LOW,
      soft,
      base: import.meta.env.BASE_URL,
      showFps: params.get("fps") === "1",
      pinQuality: params.get("q") === "high",
      onProgress: (f) => (bar.style.width = `${Math.round(f * 100)}%`),
      onPick: (c) => (c ? showCard(c) : closeCard()),
      onLabels: updateLabels,
    });
    view.setRadiatorMount(ev.radiator?.mount ?? null);
    view.setMood(mood, true);
    view.setCaseColor(caseColor);
    view.setRgb(rgbMode);
    await view.load(resolve(build, cat));
    view.setIssues(ev.issues);
    sk.classList.add("done");
    void canTakePhotos().then((yes) => { $("#photo").hidden = !yes; });
    (window as unknown as Record<string, unknown>).holorig = { view, get build() { return build; }, setBuild: (b: Build) => setBuild(b, CATEGORIES.slice(), { sound: false }) };
    document.body.dataset.ready = "1";
  } catch (err) {
    console.error(err);
    showPicture(sk, "The 3D view couldn't load.");
    document.body.dataset.ready = "1";
  }
}

bindChrome();
renderAll();
document.querySelector(".side")!.classList.add("rendered"); // sidebar was hidden until its first render (no layout shift)
if (/[#&](add|preset)=/.test(location.hash)) history.replaceState(null, "", `${location.pathname}${location.search}${buildHash(build)}`);
if (addedOnLoad) setTimeout(() => toast(`Added ${partName(addedOnLoad!)} to your build`), 300);
// let the list paint first, then fetch three.js + models
// the page (list, prices, checks) paints first; three.js and the models load once the browser is idle
if (!parseGuide(location.hash) && (!/[#&](s|b|add)=/.test(location.hash) || !document.referrer)) startTour(tourActs);
startWhenIdle(boot3d);
