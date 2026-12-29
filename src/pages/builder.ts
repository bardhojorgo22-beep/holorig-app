/**
 * Builder page: opens with the right build, keeps the pieces of the page in step with it, and starts the 3D view
 * (lazy-loaded). The pieces live in src/ui (they share src/ui/state.ts), the build logic in src/logic.
 */
import "../styles/base.css";
import "../styles/builder.css";
import { buildPicture } from "../logic/pictures";
import { catalog, fullCatalog, partName, resolve } from "../logic/catalog";
import { arrive, type Arrival } from "../logic/arrive";
import { haveOf, readBudget, readHave, writeHave } from "../logic/budget";
import { parseGuide, type GuideParams } from "../logic/guide-link";
import { CATEGORIES, copyBuild, emptyBuild, type Build, type Category } from "../logic/types";
import { availablePresets, getPreset, presetBuild, presetNote, PRESETS, starterBuild } from "../logic/presets";
import { decodeShort, encodeShort } from "../logic/share";
import { defaultPriceProvider as prices, formatDate, formatMoney, NO_PRICE, pretendToday, priceBuild } from "../logic/prices";
import { lastBuild, putAside, rememberLast, sameBuild } from "../logic/saved";
import { currentShop, moneyScale, onShopPage } from "../logic/shop";
import { buildForMe } from "../logic/wizard";
import { assembling, startAssembly, stopAssembly } from "../ui/assembly";
import { CATEGORY_INFO } from "../ui/describe";
import { announce, calm, el, esc, installMenu, installRipple, installTips, sfx, smooth, softwareGl, STACKED, stacked, startWhenIdle, toast, webglAvailable } from "../ui/dom";
import { foldFixBarOnScroll, hideFixBar, showFixBar, showPsuBar, type FixBarCtx } from "../ui/fixbar";
import { icon } from "../ui/icons";
import { renderIssues } from "../ui/issues";
import { updateLabels } from "../ui/labels3d";
import { closeLayer, closeTop, isOpen, openLayer, setAddress } from "../ui/layers";
import { explainExtras, installLook, look } from "../ui/look";
import { myBuildsDialog, saveDialog } from "../ui/mybuilds";
import { closeCard, renderCard, showCard } from "../ui/partcard";
import { forgetHtml, renderList } from "../ui/partlist";
import { canTakePhotos, photoOpen, takePhoto } from "../ui/photo";
import { closePicker, openPicker, SFF_MAX_LITRES } from "../ui/picker";
import { arrivedWith, copy, exportDialog, link, renderShared, shareDialog, sharedChanged, showAddress } from "../ui/sharing";
import { extraLines, extraTotal, shopChrome, shopMissing, showExtras } from "../ui/shop";
import { shoppingDialog } from "../ui/shopping";
import { act, check, inText, isEmpty, labelOf, missing, S, store, stored, verdict } from "../ui/state";
import * as tools from "../ui/tools";
import { budgetDialog, renderTotal, totalOf } from "../ui/total";
import { endTour, startTour } from "../ui/tour";
import { start3d } from "../scene/lite";

pretendToday(location.search);
const SHOP = currentShop();
if (onShopPage() && !SHOP) { shopMissing(); throw new Error("no shop data"); }
// before the catalog is made, so the whole page uses the same prices
if (SHOP?.live) await (await import("../logic/shop-sheet")).refreshShop(SHOP, fullCatalog, new Date().toISOString().slice(0, 10));
const params = new URLSearchParams(location.search);
let LOW = params.get("low") === "1"; // also switched on when there is no graphics chip (boot3d)
if (LOW) document.body.classList.add("low");

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!;
const session = { get: (k: string) => { try { return sessionStorage.getItem(k); } catch { return null; } }, set: (k: string, v: string) => { try { sessionStorage.setItem(k, v); } catch { /* not kept */ } } };

// ------------------------------------------------------------------ which build the page opens with
S.cat = catalog();
S.opts = { wantWifi: stored("holorig.wifi") === "1" };
S.sff = stored("holorig.sff") === "1";
S.have = readHave();
S.budget = SHOP ? null : readBudget();

/** The code this tab wrote into the address last: a reload of it isn't somebody's link. */
const MINE = "holorig.mine";
const clean = (b: Build | null): Build | null => b && decodeShort(encodeShort(b), S.cat); // parts we no longer list drop out
const myLast = (): Build | null => clean(lastBuild());

/** A first visit starts with the cheaper of the gaming PCs. A shop may not sell every part of it: then the first PC it can make. */
function firstBuild(): Build {
  const ready = availablePresets(S.cat), one = ready.find((r) => r.preset.id === "1080p") ?? ready[0];
  if (one) return copyBuild(one.build);
  if (!SHOP) return starterBuild(S.cat);
  for (const usd of [1000, 1500, 2200, 3200, 5000]) {
    const r = buildForMe(usd * moneyScale(), "gaming-1080", S.cat) ?? buildForMe(usd * moneyScale(), "office", S.cat);
    if (r) return r.build;
  }
  return emptyBuild();
}
const starter = (id: string): Build | null => { const p = getPreset(id); return p ? presetBuild(p, S.cat) ?? copyBuild(p.build) : null; };
/** One of our own builds, unchanged: nothing is lost when something else takes its place. */
const isOurs = (b: Build): boolean => !CATEGORIES.some((c) => (Array.isArray(b[c]) ? (b[c] as string[]).length : b[c])) || sameBuild(b, firstBuild()) || PRESETS.some((p) => { const x = starter(p.id); return !!x && sameBuild(x, b); });

const cameFromHere = (() => { try { return !!document.referrer && new URL(document.referrer).origin === location.origin; } catch { return false; } })();
const land = (hash: string, inside: boolean): Arrival => arrive(hash, S.cat, { last: myLast(), mine: session.get(MINE), inside, starter, first: firstBuild, label: (c) => inText(labelOf(c)) });

/** Keep what's on screen as the visitor's own build. A shared one is only looked at until they say so. */
function remember(): void {
  if (S.guest) return;
  rememberLast(S.build);
  session.set(MINE, encodeShort(S.build));
}
/** Before another build takes its place: their own goes into My saved builds. True when it was put there now. */
function keepMine(next: Build): boolean {
  const last = myLast();
  return !!last && !sameBuild(last, next) && !isOurs(last) && putAside(last, `My build, ${new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" })}`);
}

/** Put an arrival on screen. Returns what to say about it. */
function settle(a: Arrival): string | null {
  const last = myLast();
  S.guest = a.kind === "shared";
  S.name = a.name;
  S.build = a.build;
  arrivedWith(a.problem, !!last && !isOurs(last));
  if (S.guest) return null;
  // a ready build from another page of the site is theirs from now on, and theirs from before isn't lost
  const kept = (a.kind === "starter" || a.kind === "empty") && keepMine(a.build);
  if (a.kind !== "first") remember();
  return a.added ? `Added ${partName(a.added)} to your build` : kept ? "Your earlier build is in My saved builds" : null;
}

const arrival = land(location.hash, cameFromHere);
const greeting = settle(arrival);
S.ev = check(S.build);

// ------------------------------------------------------------------ changing the build
/** Earlier and undone builds of this visit, newest last. */
const past: Build[] = [], future: Build[] = [];
const partIds = (b: Build, c: Category) => (c === "ram" || c === "fan" ? b[c]?.id ?? null : b[c]);
const same = (a: Build, b: Build, c: Category): boolean => JSON.stringify(partIds(a, c)) === JSON.stringify(partIds(b, c));
const fixCtx: FixBarCtx = { cat: S.cat, get: () => ({ build: S.build, ev: S.ev }), apply: (b, changed) => setBuild(b, changed), before: () => past.at(-1) ?? null, opts: () => S.opts };

function setBuild(next: Build, changed: Category[] = [], opts: { sound?: boolean; history?: boolean; still?: boolean } = {}): void {
  stopAssembly();
  $(".side").classList.add("live");
  const before = S.ev, swapped = CATEGORIES.some((c) => !same(S.build, next, c)), moved = swapped || JSON.stringify(S.build) !== JSON.stringify(next);
  if (moved && opts.history !== false) { past.push(copyBuild(S.build)); past.splice(0, past.length - 50); future.length = 0; }
  // another CPU or board can need another socket or memory: filters picked for the old one would hide what fits
  if (!same(S.build, next, "cpu") || !same(S.build, next, "motherboard")) for (const c of ["cpu", "motherboard", "ram", "cooler"] as const) if (c !== changed[0]) S.filters.delete(c);
  if (moved && S.guest) {
    // nothing of their own to protect: the first change makes it theirs
    if (myLast()) sharedChanged(); else S.guest = false;
  }
  S.build = next;
  S.ev = check(next);
  S.lastChanged = changed[0] ?? S.lastChanged;
  if (S.selected && !has(next, S.selected)) closeCard();
  showAddress();
  remember();
  renderAll(changed);
  if (noView) showPicture(noView);
  S.view?.setRadiatorMount(S.ev.radiator?.mount ?? null);
  S.view?.sync(resolve(next, S.cat), opts.still ? [] : changed);
  S.view?.setIssues(S.ev.issues);
  explainExtras();
  if (moved) { const t = totalOf(next); announce(verdict(), ...(t === null ? [] : [`Build total ${formatMoney(t)}`])); }
  // phones: the 3D view is at the top of the page, so go there to see the part go in
  if (swapped && opts.sound !== false && stacked()) window.scrollTo({ top: 0, behavior: smooth() });
  if (opts.sound !== false) {
    if (S.ev.errorCount > before.errorCount) setTimeout(() => sfx("WarningTone"), 120);
    sfx(changed.length > 1 ? "SwapWhoosh" : "SnapClick");
  }
  // a pick that doesn't fit: say so where you're looking, with a fix that keeps the pick
  if (S.ev.errorCount && changed.length) showFixBar(fixCtx, changed.length === 1 ? changed[0] : null);
  else if (changed.length) showPsuBar(fixCtx);
  else hideFixBar();
}
const has = (b: Build, c: Category): boolean => { const v = partIds(b, c); return Array.isArray(v) ? v.length > 0 : !!v; };

/** One step back (or forward again) through the builds of this visit. */
function stepHistory(from: Build[], to: Build[]): void {
  const b = from.pop();
  if (!b) return;
  to.push(copyBuild(S.build));
  setBuild(b, CATEGORIES.filter((c) => !same(S.build, b, c)), { history: false });
}
const undo = () => stepHistory(past, future), redo = () => stepHistory(future, past);

/** A whole other build of their own choosing: a starter, a saved one, the guide's. */
function load(next: Build, said?: string, still = false): void {
  const kept = S.guest && keepMine(next);
  S.guest = false;
  S.name = "";
  arrivedWith(null, false);
  S.filters.clear();
  endTour();
  closeCard();
  setBuild(copyBuild(next), CATEGORIES.slice(), { still });
  if (said) toast(kept ? `${said}. Your own is in My saved builds` : said, past.length ? { label: "Undo", run: undo } : undefined);
}

act.setBuild = setBuild;
act.load = load;
act.openPicker = openPicker;
act.showCard = showCard;
act.closeCard = closeCard;
act.removePart = (c, slot) => {
  const nb = copyBuild(S.build);
  if (c === "storage") nb.storage.splice(slot ?? 0, 1);
  else if (c === "ram" || c === "fan") nb[c] = null;
  else nb[c] = null;
  if (S.selected === c) closeCard();
  setBuild(nb, [c], { sound: false });
  sfx("UITap");
};
act.keep = () => {
  const kept = keepMine(S.build);
  S.guest = false;
  arrivedWith(null, false);
  S.ev = check(S.build);
  remember();
  renderAll();
  toast(kept ? "It's yours now. Your earlier build is in My saved builds" : "It's yours now. This browser remembers it");
};
act.leave = () => {
  const own = myLast();
  S.guest = false;
  S.name = "";
  arrivedWith(null, false);
  past.length = future.length = 0;
  setBuild(own ?? firstBuild(), CATEGORIES.slice(), { history: false });
  if (!own) startTour(tourActs);
  window.scrollTo({ top: 0, behavior: smooth() });
};
act.refresh = () => { S.ev = check(S.build); renderAll(); S.view?.setIssues(S.ev.issues); };
act.compare = () => tools.openCompare(toolCtx);

// ------------------------------------------------------------------ build for me
/** The PC the guide has in the 3D view now, when it isn't the page's own. */
let shown: Build | null = null;
/** Things around the PC the page shows while the guide is open: the answer so far in 3D, and Back one question at a time. */
const toolCtx: tools.ToolCtx & { layer: { open(id: string, close: () => void): void; close(id: string): void }; show(b: Build | null, parts?: Category[]): void } = {
  cat: S.cat,
  current: () => S.build,
  apply: (b, label) => {
    // the guide has just written down the budget and what they already have
    const now = readBudget();
    if (now?.wishes && JSON.stringify(now.wishes) !== JSON.stringify(S.budget?.wishes)) { S.have = haveOf(now.wishes); writeHave(S.have); }
    S.budget = now;
    // the guide already shows this PC, put together: it stays as it is and switches on, instead of being taken apart again
    const there = !!shown && sameBuild(shown, b);
    shown = null;
    load(b, label, there);
    S.view?.setStaged(null, !there);
    if (there) S.view?.powerOn();
  },
  layer: { open: openLayer, close: closeLayer },
  show: (b, parts) => { shown = b; S.view?.sync(resolve(b ?? S.build, S.cat)); S.view?.setStaged(b && parts ? parts : null); },
};
act.guide = (p) => tools.startGuide(toolCtx, p);

// ------------------------------------------------------------------ what's on screen
function renderAll(flash: Category[] = []): void {
  document.body.classList.toggle("guest", S.guest);
  renderShared();
  renderList(flash);
  renderIssues();
  renderStatus();
  renderTotal();
  if (S.selected) renderCard(S.selected);
  if (!SHOP) document.title = S.name ? `${S.name} | HoloRig` : TITLE;
}
const TITLE = document.title;

function renderStatus(): void {
  const pill = $("#status-pill");
  pill.className = `status-pill glass ${S.ev.status}`;
  pill.innerHTML = `<span class="dot"></span>${esc(verdict())}`;
  // something still to choose: one button takes you straight to it
  const next = missing()[0], b = $<HTMLButtonElement>("#next-part");
  b.hidden = !next;
  if (next) { b.dataset.cat = next; b.textContent = `Next: ${inText(labelOf(next))}`; }
  // nothing in the PC: nothing to pull apart, watch or photograph
  const none = isEmpty(), ex = $<HTMLButtonElement>("#explode");
  if (none && ex.getAttribute("aria-pressed") === "true") ex.click();
  for (const id of ["#explode", "#watch-build", "#photo"]) $<HTMLButtonElement>(id).disabled = none;
  $("#power-txt").hidden = none;
  $<HTMLButtonElement>("#undo").disabled = !past.length;
  $<HTMLButtonElement>("#redo").disabled = !future.length;
}

function openReady(on: boolean): void {
  $("#ready-toggle").setAttribute("aria-expanded", String(on));
  $("#ready-list").hidden = !on;
}

function renderPresets(): void {
  const box = $("#presets"), offered = availablePresets(S.cat), newest = PRESETS.map((p) => p.checked).sort().at(-1);
  box.innerHTML = "";
  const toggle = $("#ready-toggle");
  toggle.innerHTML = `Ready builds ${icon("chevron")}`;
  toggle.addEventListener("click", () => openReady(toggle.getAttribute("aria-expanded") !== "true"));
  $(".wiz-open").addEventListener("click", () => act.guide());
  $("#start-empty").addEventListener("click", () => load(emptyBuild(), "All parts taken out"));
  for (const { preset: p, build } of offered) {
    const total = totalOf(build), note = presetNote(build, S.cat), b = el("button", "btn small", `<span>${esc(p.label)}</span>${total === null ? "" : `<small>${formatMoney(Math.round(total)).replace(/\.\d\d$/, "")}</small>`}`);
    b.type = "button";
    b.dataset.preset = p.id;
    if (!SHOP) b.title = `${p.blurb}${note ? ` ${note}.` : ""} Parts and prices last checked ${formatDate(p.checked)}.`;
    b.addEventListener("click", () => load(build, `${p.label} build loaded${note ? ` · ${note}` : ""}`));
    box.append(b);
  }
  if (newest && !SHOP) box.insertAdjacentHTML("afterend", `<p class="presets-checked" id="presets-checked">Ready builds last checked ${esc(formatDate(newest))}.</p>`);
}

// ------------------------------------------------------------------ the 3D view's buttons
function watchBuild(): void {
  if (assembling()) return;
  if (!S.view) { toast(noView ? "This needs the 3D view, which doesn't work in this browser" : "The 3D view is still loading"); return; }
  closeCard();
  hideFixBar();
  setExploded(false);
  if (stacked()) window.scrollTo({ top: 0, behavior: smooth() });
  startAssembly(S.view, resolve(S.build, S.cat), () => S.view?.setIssues(S.ev.issues));
}
act.watch = watchBuild;

function setExploded(on: boolean): void {
  const ex = $("#explode");
  if ((ex.getAttribute("aria-pressed") === "true") !== on) ex.click();
}
act.look = () => {
  closeCard();
  window.scrollTo({ top: 0, behavior: smooth() });
  if (!S.view || calm()) return;
  setExploded(true);
  setTimeout(() => setExploded(false), 2600);
};
const tourActs = { buildForMe: () => act.guide(), empty: () => { load(emptyBuild()); openPicker("cpu"); }, watch: watchBuild };

/** No 3D on this device: a picture of the starter build (or the closest thing we have), clearly labelled. */
let noView = "";
function showPicture(why: string): void {
  noView = why;
  const sk = $("#skeleton"), p = PRESETS.find((x) => sameBuild(x.build, S.build));
  sk.classList.add("error", "picture");
  sk.querySelector(".box")!.innerHTML = `<img src="${buildPicture(p?.id ?? "1080p")}" alt="${esc(p ? `The ${p.label} starter build` : "An example PC")}">`;
  sk.querySelector(".txt")!.textContent = `${why} ${p ? "This is a picture of the starter build." : "This is an example picture, not your exact build."} Everything else works.`;
}

function bindStage(): void {
  installLook();
  const ex = $<HTMLButtonElement>("#explode");
  ex.addEventListener("click", () => {
    if (!S.view) return;
    const on = S.view.toggleExplode();
    ex.innerHTML = `${icon(on ? "assemble" : "explode")} ${on ? "Assemble" : "Explode"}`;
    ex.setAttribute("aria-pressed", String(on));
    sfx(on ? "ExplodeWhoosh" : "SnapClick");
  });
  $("#reset-view").addEventListener("click", () => S.view?.resetView());
  $("#watch-build").addEventListener("click", watchBuild);
  $("#next-part").addEventListener("click", (e) => openPicker((e.currentTarget as HTMLElement).dataset.cat as Category));
  $("#status-pill").addEventListener("click", () => $("#issues").scrollIntoView({ behavior: smooth(), block: "start" }));
  const shot = $<HTMLButtonElement>("#photo");
  shot.innerHTML = `${icon("camera")} Photo`;
  shot.title = "Take a studio photo of this build";
  shot.addEventListener("click", () => { if (S.view) { closeCard(); void takePhoto(S.view, shot); } });
  const low = $<HTMLAnchorElement>("#low-toggle"), other = () => `${location.pathname}${LOW ? (softwareGl ? "?low=0" : "") : "?low=1"}${location.hash}`;
  low.textContent = LOW ? "Full graphics" : "Low graphics";
  low.href = other();
  low.addEventListener("click", (e) => { e.preventDefault(); location.href = other(); });
  setTimeout(() => $("#stage-hint").classList.add("hide"), 6000);
}

// ------------------------------------------------------------------ options and buttons
function bindOptions(): void {
  const beginner = $<HTMLInputElement>("#beginner"), was = stored("holorig.beginner");
  // on until someone turns it off
  beginner.checked = was !== "0";
  if (was === null) store("holorig.beginner", "1");
  document.body.classList.toggle("beginner", beginner.checked);
  beginner.addEventListener("change", () => {
    document.body.classList.toggle("beginner", beginner.checked);
    store("holorig.beginner", beginner.checked ? "1" : "0");
    toast(beginner.checked ? `Beginner mode on: ${matchMedia("(pointer: coarse)").matches ? "tap" : "hover"} a dotted word and we explain it` : "Beginner mode off");
  });
  // phones: in the options, so the header has room for its buttons
  const box = $("#beginner-toggle"), home = document.createComment("beginner"), narrow = matchMedia(STACKED), place = () => { if (narrow.matches) $("#opts").prepend(box); else home.after(box); };
  box.before(home);
  narrow.addEventListener("change", place);
  place();
  const wifi = $<HTMLInputElement>("#want-wifi");
  wifi.checked = !!S.opts.wantWifi;
  wifi.addEventListener("change", () => {
    S.opts = { ...S.opts, wantWifi: wifi.checked };
    store("holorig.wifi", wifi.checked ? "1" : "0");
    setBuild(S.build, [], { sound: false });
  });
  const sff = $<HTMLInputElement>("#sff-mode");
  sff.checked = S.sff;
  sff.addEventListener("change", () => {
    S.sff = sff.checked;
    store("holorig.sff", S.sff ? "1" : "0");
    toast(S.sff ? `The case list now starts with cases of ${SFF_MAX_LITRES} litres or less` : "All cases again");
    if (S.sff) openPicker("case");
  });
}

function bindButtons(): void {
  $("#undo").addEventListener("click", undo);
  $("#redo").addEventListener("click", redo);
  $("#copy-link").addEventListener("click", shareDialog);
  $("#save").addEventListener("click", saveDialog);
  $("#my-builds").addEventListener("click", () => myBuildsDialog());
  $("#compare").addEventListener("click", () => act.compare());
  $("#set-budget").addEventListener("click", budgetDialog);
  $("#show-tour").addEventListener("click", () => { startTour(tourActs, true); $("#tour").scrollIntoView({ behavior: smooth(), block: "nearest" }); });
  showExtras(renderTotal);
  shopChrome(() => {
    const sum = priceBuild(resolve(S.build, S.cat), prices);
    return {
      lines: [...sum.lines.map((l) => ({ label: CATEGORY_INFO[l.part.category].label, name: partName(l.part), qty: l.qty, price: l.total !== null ? formatMoney(l.total) : "ask for the price" })), ...extraLines()],
      total: sum.unpricedCount ? `${formatMoney(sum.total + extraTotal())} (${NO_PRICE}: ${sum.unpricedCount})` : formatMoney(sum.total + extraTotal()), link: link(), problems: S.ev.issues.filter((i) => i.severity === "error" && i.code !== "MISSING").map((i) => i.title),
    };
  }, copy, () => { try { return S.view?.snapshot() ?? null; } catch { return null; } });
  if (SHOP) $("#shopping").remove();
  else $("#shopping").addEventListener("click", shoppingDialog);
  document.querySelector("#export")?.addEventListener("click", exportDialog);
  // jumping to the list must not touch the address: the build lives in it
  $(".skip").addEventListener("click", (e) => { e.preventDefault(); $("#part-list .name").focus(); });
}

function bindKeys(): void {
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !e.defaultPrevented) {
      if (closeTop()) return;
      if (photoOpen()) S.view?.closePhoto();
      else setExploded(false);
      return;
    }
    if ((e.target as HTMLElement).closest("input, textarea, select") || isOpen("dialog") || isOpen("picker")) return;
    if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === "z" && !assembling()) { e.preventDefault(); (e.shiftKey ? redo : undo)(); }
    if (e.key.toLowerCase() === "e" && !e.metaKey && !e.ctrlKey && !e.altKey && !assembling()) $("#explode").click();
  });
}

/** Someone pasted another link into this tab, or followed one on the page. */
function onHash(): void {
  const g = guideIn(location.hash);
  if (g) { while (closeTop()); showAddress(); act.guide(g); return; }
  const a = land(location.hash, false);
  if (!a.problem && encodeShort(a.build) === encodeShort(S.build)) return;
  while (closeTop());
  past.length = future.length = 0;
  const said = settle(a);
  if (a.kind !== "first") endTour();
  setBuild(a.build, CATEGORIES.slice(), { sound: false, history: false });
  if (said) toast(said);
}

async function boot3d(): Promise<void> {
  const sk = $("#skeleton"), bar = sk.querySelector<HTMLElement>(".bar i")!;
  if (!webglAvailable()) {
    showPicture("This browser has 3D (WebGL) turned off.");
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
    start3d(import.meta.env.BASE_URL); // starts with the 3D code, not after it
    const { View3D } = await import("../scene/view3d");
    const view = (S.view = new View3D({
      host: $("#canvas-host"),
      low: LOW,
      soft,
      base: import.meta.env.BASE_URL,
      showFps: params.get("fps") === "1",
      pinQuality: params.get("q") === "high",
      onProgress: (f) => (bar.style.width = `${Math.round(f * 100)}%`),
      onPick: (c) => (c ? showCard(c) : closeCard()),
      onLabels: updateLabels,
    }));
    view.setRadiatorMount(S.ev.radiator?.mount ?? null);
    view.setMood(look.mood, true);
    view.setCaseColor(look.caseColor);
    view.setRgb(look.rgb);
    await view.load(resolve(S.build, S.cat));
    view.setIssues(S.ev.issues);
    sk.classList.add("done");
    void canTakePhotos().then((yes) => { $("#photo").hidden = !yes; });
  } catch (err) {
    console.error(err);
    S.view = null;
    showPicture("The 3D view couldn't load.");
  }
  document.body.dataset.ready = "1";
}

// the browser tests' way in
(window as unknown as Record<string, unknown>).holorig = { get view() { return S.view; }, get build() { return S.build; }, setBuild: (b: Build) => setBuild(b, CATEGORIES.slice(), { sound: false }) };
installRipple();
installTips();
installMenu();
renderPresets();
$("#forget").innerHTML = forgetHtml();
bindOptions();
bindButtons();
bindStage();
bindKeys();
foldFixBarOnScroll(stacked);
/** parseGuide also reads the bare part after "=", so an empty address would count as a guide link. */
const guideIn = (hash: string) => (hash.length > 1 ? parseGuide(hash) : null);
const guide = guideIn(location.hash);
if (arrival.kind === "first" && !guide) startTour(tourActs);
// you have a build already: the ready ones fold away, so your own parts come first
if (arrival.kind === "own" || arrival.kind === "empty") openReady(false);
renderAll();
$(".side").classList.add("rendered"); // the static list in the page gives way to the real one
if (arrival.kind === "first") { if (location.hash) setAddress(location.pathname + location.search); }
else if (!S.guest) showAddress();
if (greeting) setTimeout(() => toast(greeting), 300);
if (guide) setTimeout(() => act.guide(guide), 50);
window.addEventListener("hashchange", onHash);
// the page (list, prices, checks) paints first; three.js and the models load once the browser is idle
startWhenIdle(boot3d);
