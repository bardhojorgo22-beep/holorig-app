/**
 * "Build for me": a short guide for someone who has never picked parts. One question per screen (use, screen, budget,
 * wishes), then the PC with its total, what it's for in plain words, a reason per part and what isn't in the total.
 *
 * On a wide screen it sits over the parts list, so the 3D view stays in sight and the PC goes together as the answers
 * come in (ToolCtx.show). Changing any answer makes a new result: there is never an old one left to use by mistake.
 * What to pick is decided in logic/wizard.ts, what to say about it in logic/wizard-text.ts.
 */
import "../styles/wizard.css";
import { partName, resolve } from "../logic/catalog";
import { evaluate } from "../logic/compat";
import { hydrateEbay } from "../logic/ebay";
import { type GuideParams, type Have, parseGuide, type UseCase, type Wishes } from "../logic/guide-link";
import { ageDays, defaultPriceProvider, formatDate, formatMoney, listingUrl, priceBasis, priceBuild, shownPrice, storeName } from "../logic/prices";
import { currency, currentShop, moneyScale } from "../logic/shop";
import type { Build, Category, Part } from "../logic/types";
import { buildForMe, ladder, luckyBuild, oldPriceBuild, startsAt, suggestBudget, suggestOldBudget, USE_CASES, type OldPriceResult, type Step, type WizardResult } from "../logic/wizard";
import { changes, chipName, cpuName, gets, ownParts } from "../logic/wizard-text";
import { CATEGORY_INFO } from "./describe";
import { closeDialog, dialog, esc } from "./dom";
import { icon } from "./icons";
import type { ToolCtx } from "./tools";

const K = moneyScale(), SHOP = currentShop();
/** Where the builder reads what the visitor wanted to spend: {usd, use, wishes}. Gone when the tab closes. */
export const BUDGET_KEY = "holorig.budget";

type Kind = "games" | "streaming" | "editing" | "office";
type StepId = "use" | "screen" | "budget" | "wishes" | "result";
const art = (body: string) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
const KINDS: { id: Kind; label: string; eg: string; art: string }[] = [
  { id: "games", label: "Games", eg: "Fortnite, Minecraft, GTA and whatever comes next", art: art('<path d="M7 8h10a5 5 0 0 1 4.9 6.1l-.4 1.8a2.6 2.6 0 0 1-4.6 1L15 15H9l-1.9 1.9a2.6 2.6 0 0 1-4.6-1l-.4-1.8A5 5 0 0 1 7 8z"/><path d="M8 10.5v3M6.5 12h3M15.5 11v.01M17.5 13v.01"/>') },
  { id: "streaming", label: "Games and streaming", eg: "Play and stream on Twitch or YouTube at the same time", art: art('<circle cx="12" cy="12" r="2.2"/><path d="M8 16a5.6 5.6 0 0 1 0-8M16 8a5.6 5.6 0 0 1 0 8M5 19a9.9 9.9 0 0 1 0-14M19 5a9.9 9.9 0 0 1 0 14"/>') },
  { id: "editing", label: "Video and photo editing", eg: "Premiere, DaVinci Resolve, Photoshop, Lightroom", art: art('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 9h18M3 15h18M8 5v4M8 15v4M16 5v4M16 15v4"/>') },
  { id: "office", label: "School and office", eg: "Documents, browsing and video calls", art: art('<rect x="4" y="5" width="16" height="11" rx="1.6"/><path d="M2 19h20M9 9h6M9 12h4"/>') },
];
const SCREENS: { use: UseCase; label: string; eg: string; unsure?: boolean }[] = [
  { use: "gaming-1080", label: "I'm not sure", eg: "Then it's probably 1080p. Most screens are.", unsure: true },
  { use: "gaming-1080", label: "1080p, or Full HD", eg: "The most common, and the cheapest PC to go with it." },
  { use: "gaming-1440", label: "1440p, or QHD", eg: "A sharper picture. Often 27 inches." },
  { use: "gaming-4k", label: "4K, or UHD", eg: "A big monitor or a TV. Needs the most expensive PC." },
];
const LIKES: { id: "wifi" | "small" | "quiet"; label: string; eg: string }[] = [
  { id: "wifi", label: "Wi-Fi", eg: "Built in, no cable to the router" },
  { id: "small", label: "A small PC", eg: "A smaller case that still takes normal parts" },
  { id: "quiet", label: "A quiet PC", eg: "A bigger cooler and a quieter power supply" },
];
const OWNED: { id: Have; label: string }[] = [
  { id: "monitor", label: "Monitor" }, { id: "keyboard", label: "Keyboard and mouse" }, { id: "windows", label: "Windows" },
  { id: "gpu", label: "Graphics card" }, { id: "storage", label: "Storage" }, { id: "case", label: "Case" }, { id: "psu", label: "Power supply" },
];
/** Which parts are in place in the 3D view at each question: the PC goes together as you answer. */
const BUILT: Partial<Record<StepId, Category[]>> = { use: ["case"], screen: ["case"], budget: ["case", "psu", "motherboard", "cpu", "cooler"], wishes: ["case", "psu", "motherboard", "cpu", "cooler", "ram", "storage"] };

interface Answers {
  kind: Kind | null;
  /** Picked "I'm not sure" for the screen. */
  unsure: boolean;
  use: UseCase | null;
  budget: number | null;
  wishes: Wishes;
  /** The step of the ladder picked with "Spend less" or "Spend more": its total. Null = what the budget gets. */
  at: number | null;
  /** Looking at the PC that needs a price we can't count on. */
  lucky: boolean;
}
const FRESH: Answers = { kind: null, unsure: false, use: null, budget: null, wishes: {}, at: null, lucky: false };
/** Kept while the page is open, so closing the guide by accident doesn't start it over. */
let kept: Answers = { ...FRESH };

const kindOf = (u: UseCase): Kind => (u.startsWith("gaming") ? "games" : (u as Kind));
const steps = (a: Answers): StepId[] => (a.kind === "games" || !a.kind ? ["use", "screen", "budget", "wishes", "result"] : ["use", "budget", "wishes", "result"]);
const days = (iso: string) => { const n = ageDays(iso); return `${n} day${n === 1 ? "" : "s"}`; };
const upTo = (n: number, by: number) => Math.ceil(n / (by * K)) * by * K;
const later = (fn: () => void, ms = 20) => setTimeout(fn, ms);

export function openWizard(ctx: ToolCtx): void { startGuide(ctx); }

/**
 * Open the guide. `params` is a link's hash ("#guide=gaming-1080,1000") or its parsed answers (logic/guide-link.ts):
 * with a use and a budget it goes straight to the result, and what's missing is asked.
 */
export function startGuide(ctx: ToolCtx, params?: string | GuideParams | null): void {
  const given = typeof params === "string" ? parseGuide(params) : params;
  const a: Answers = given?.use || given?.budget ? { ...FRESH, wishes: {} } : { ...kept, at: null, lucky: false };
  if (given?.use) { a.use = given.use; a.kind = kindOf(given.use); }
  if (given?.budget) a.budget = given.budget;
  if (given?.wishes) a.wishes = given.wishes;
  let step: StepId = given?.use && given.budget ? "result" : given?.use ? "budget" : "use";

  const cat = ctx.cat;
  const d = dialog(`<header class="g-top"><button type="button" class="g-back" aria-label="Back">${icon("back")}</button><p class="g-count"></p><button type="button" class="g-x close" aria-label="Close">${icon("close")}</button><div class="g-bar" aria-hidden="true"><i></i></div></header>
    <div class="g-body wiz"><h2 tabindex="-1">Build for me</h2></div><footer class="g-foot"></footer>`, `guide${ctx.show ? " beside" : ""}`);
  const $ = <T extends HTMLElement = HTMLElement>(sel: string) => d.querySelector<T>(sel)!;
  const body = $(".g-body"), foot = $(".g-foot"), titleId = d.getAttribute("aria-labelledby") ?? "guide-title";
  let used = false, turn = 0;

  const result = (): WizardResult | null => (a.use && a.budget ? buildForMe(a.at ?? a.budget, a.use, cat, a.wishes, a.lucky) : null);
  const wide = matchMedia("(min-width: 900px)");
  let seen: (() => void) | null = null; // what the 3D view should show now: said again when it has finished loading
  const show = (b: Build | null, at: StepId) => { seen = wide.matches || at === "result" ? () => ctx.show?.(b ?? ctx.current(), b || at === "use" || at === "screen" ? BUILT[at] : ["case"]) : null; seen?.(); };
  const slim = (w: Wishes): Wishes => { const have = w.have?.filter((h) => h !== "gpu" || a.use !== "office"); return { ...w, have: have?.length ? have : undefined }; };
  /** A sensible place for the budget slider to start: $1,000, or where this use really begins. */
  const firstBudget = (): number => {
    const s = startsAt(a.use!, cat);
    return s ? Math.max(1000 * K, upTo(s.total, 50)) : 1000 * K;
  };

  function go(to: StepId, focus = true): void {
    const list = steps(a), i = list.indexOf(to), from = list.indexOf(step);
    if (i > from) for (let k = from + 1; k <= i; k++) ctx.layer?.open(`guide-${list[k]}`, () => go(list[k - 1]));
    else for (let k = from; k > i; k--) ctx.layer?.close(`guide-${list[k]}`);
    step = to;
    const n = ++turn, total = list.length - 1;
    d.dataset.step = to;
    $(".g-back").toggleAttribute("hidden", i === 0);
    $(".g-count").textContent = to === "result" ? "Your PC" : `Question ${i + 1} of ${total}`;
    $<HTMLElement>(".g-bar i").style.width = `${(Math.min(i + 1, total + 1) / (total + 1)) * 100}%`;
    foot.innerHTML = "";
    ({ use: askUse, screen: askScreen, budget: askBudget, wishes: askWishes, result: showResult })[to](() => n === turn && d.isConnected);
    body.scrollTop = d.scrollTop = 0;
    if (focus) later(() => title()?.focus({ preventScroll: true }), 40);
    kept = { ...a, wishes: { ...a.wishes } };
  }
  const title = () => body.querySelector<HTMLElement>("h2");
  const back = () => { const list = steps(a), i = list.indexOf(step); if (i > 0) go(list[i - 1]); };
  const next = () => { const list = steps(a); go(list[list.indexOf(step) + 1]); };
  const ask = (h: string, sub: string, html: string) => { body.innerHTML = `<h2 id="${titleId}" tabindex="-1">${h}</h2>${sub ? `<p class="g-sub">${sub}</p>` : ""}${html}`; };
  const choice = (c: { label: string; eg: string; art?: string }, on: boolean, data: string) => `<button type="button" class="g-choice" ${data}${on ? ' aria-current="true"' : ""}>${c.art ? `<span class="g-art">${c.art}</span>` : ""}<span class="g-t"><b>${esc(c.label)}</b><span>${esc(c.eg)}</span><small></small></span>${icon("check")}</button>`;

  // ---------------------------------------------------------------- the questions
  function askUse(): void {
    ask("What will you use it for?", "Pick the one that matters most.", `<div class="g-choices">${KINDS.map((k) => choice(k, k.id === a.kind, `data-kind="${k.id}"`)).join("")}</div>`);
    body.querySelectorAll<HTMLButtonElement>("[data-kind]").forEach((b) => b.addEventListener("click", () => {
      const k = b.dataset.kind as Kind;
      if (k !== a.kind) { a.budget = null; a.use = k === "games" ? null : k; }
      a.kind = k;
      again();
      next();
    }));
    show(null, "use");
  }

  function askScreen(alive: () => boolean): void {
    ask("What screen do you have?", "Or the one you want to buy. A sharper screen needs a stronger graphics card.", `<div class="g-choices">${SCREENS.map((s) => choice(s, a.use === s.use && a.unsure === !!s.unsure, `data-screen="${s.use}"${s.unsure ? " data-unsure" : ""}`)).join("")}</div>`);
    body.querySelectorAll<HTMLButtonElement>("[data-screen]").forEach((b) => b.addEventListener("click", () => {
      const u = b.dataset.screen as UseCase;
      if (u !== a.use) a.budget = null;
      a.use = u;
      a.unsure = "unsure" in b.dataset;
      again();
      next();
    }));
    show(null, "screen");
    // where each one starts today: worked out one at a time, so the page never stands still
    const rows = [...body.querySelectorAll<HTMLElement>("[data-screen]:not([data-unsure])")];
    const fill = () => {
      const r = rows.shift();
      if (!r || !alive()) return;
      const s = startsAt(r.dataset.screen as UseCase, cat);
      if (s) r.querySelector("small")!.textContent = `PCs from about ${formatMoney(upTo(s.total, 10))} today`;
      later(fill, 30);
    };
    later(fill, 150);
  }

  function askBudget(alive: () => boolean): void {
    const use = a.use!;
    ask("How much can you spend?", "On the PC itself. A monitor, keyboard, mouse and Windows are extra.", `<div class="g-live"><p class="wiz-busy">Checking today's prices…</p></div>`);
    later(() => {
      if (!alive()) return;
      const l = ladder(use, cat);
      a.budget ??= l.length ? firstBudget() : 1000 * K;
      const min = Math.min(l.length ? Math.floor(l[0].total / (100 * K)) * 100 * K : 600 * K, 800 * K), max = Math.max(l.length ? upTo(l.at(-1)!.total, 100) + 200 * K : 4000 * K, 1500 * K);
      const quick = [900, 1000, 1200, 1500, 2000, 2500, 3500].map((n) => n * K).filter((n) => n >= (l[0]?.total ?? 0) && n <= max).slice(0, 5);
      ask("How much can you spend?", "On the PC itself. A monitor, keyboard, mouse and Windows are extra.", `
        <div class="g-money"><button type="button" class="g-pm" data-by="-50" aria-label="${formatMoney(50 * K)} less">−</button><output class="wiz-amt"></output><button type="button" class="g-pm" data-by="50" aria-label="${formatMoney(50 * K)} more">+</button></div>
        <input class="g-range" type="range" min="${min}" max="${max}" step="${50 * K}" aria-label="Budget in ${SHOP ? currency() : "US dollars"}">
        <div class="g-quick" role="group" aria-label="Common budgets">${quick.map((n) => `<button type="button" class="btn small" data-usd="${n}">${formatMoney(n)}</button>`).join("")}</div>
        <div class="g-live" aria-live="polite"></div>`);
      const range = $<HTMLInputElement>(".g-range"), amt = $(".wiz-amt"), live = $(".g-live");
      let t = 0;
      const say = () => {
        const r = buildForMe(a.budget!, use, cat);
        live.innerHTML = r ? `<h3>What ${formatMoney(a.budget!)} gets you today</h3>${ticks(gets(r.build, cat, use))}${main(r.build)}${r.notes.filter((x) => /yet:|starts at/.test(x)).length ? `<p class="g-small">${r.notes.filter((x) => /yet:|starts at/.test(x)).map((x) => `<span>${esc(x)}</span>`).join(" ")}</p>` : ""}`
          : l.length ? `<h3>That's not quite enough</h3><p class="g-small">The cheapest PC for this costs ${formatMoney(l[0].total)} today.</p><button type="button" class="btn small try">Use ${formatMoney(suggestBudget(0, use, cat)!)}</button>`
          : `<h3>Our prices are out of date</h3><p class="g-small">So we can't say what this gets you today. We can still pick parts that fit together, going by the last prices we saw.</p>`;
        live.querySelector(".try")?.addEventListener("click", () => set(suggestBudget(0, use, cat)!));
        show(r?.build ?? null, "budget");
      };
      const set = (n: number, now = true) => {
        if (n !== a.budget) again();
        a.budget = Math.max(min, n);
        range.value = String(a.budget);
        range.setAttribute("aria-valuetext", formatMoney(a.budget));
        amt.textContent = formatMoney(a.budget);
        body.querySelectorAll<HTMLElement>("[data-usd]").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.usd! === a.budget)));
        clearTimeout(t);
        t = window.setTimeout(() => alive() && say(), now ? 0 : 120);
        kept.budget = a.budget;
      };
      range.addEventListener("input", () => set(+range.value, false));
      body.querySelectorAll<HTMLElement>("[data-by]").forEach((b) => b.addEventListener("click", () => set(Math.round(a.budget! / (50 * K)) * 50 * K + +b.dataset.by! * K)));
      body.querySelectorAll<HTMLElement>("[data-usd]").forEach((b) => b.addEventListener("click", () => set(+b.dataset.usd!)));
      set(a.budget);
      primary("Next", next);
      if (document.activeElement === document.body || document.activeElement === d) title()?.focus({ preventScroll: true });
    });
  }

  function askWishes(): void {
    const box = (id: string, label: string, eg: string, on: boolean, name: string) => `<label class="g-tick"><input type="checkbox" name="${name}" value="${id}"${on ? " checked" : ""}><span class="g-box">${icon("check")}</span><span class="g-t"><b>${esc(label)}</b>${eg ? `<span>${esc(eg)}</span>` : ""}</span></label>`;
    ask("Anything else?", "Tick what fits you, or skip this.", `
      <fieldset class="g-set"><legend>I'd like</legend>${LIKES.map((l) => box(l.id, l.label, l.eg, !!a.wishes[l.id], "like")).join("")}</fieldset>
      <fieldset class="g-set pills"><legend>I already have</legend>${OWNED.filter((o) => o.id !== "gpu" || a.use !== "office").map((o) => box(o.id, o.label, "", !!a.wishes.have?.includes(o.id), "have")).join("")}<p class="g-small">We leave these out, and tell you what a part you have must be able to do.</p></fieldset>`);
    body.querySelectorAll<HTMLInputElement>("input").forEach((x) => x.addEventListener("change", () => {
      const on = (n: string) => [...body.querySelectorAll<HTMLInputElement>(`input[name="${n}"]:checked`)].map((i) => i.value);
      const have = on("have") as Have[], w: Wishes = have.length ? { have } : {};
      for (const l of on("like") as ("wifi" | "small" | "quiet")[]) w[l] = true;
      a.wishes = w;
      again();
      kept.wishes = w;
    }));
    primary("Show my PC", next);
    later(() => { if (step === "wishes") show(result()?.build ?? null, "wishes"); }, 60);
  }
  /** An answer changed: whatever was picked from the old result no longer counts. */
  function again(): void { a.at = null; a.lucky = false; }
  function primary(label: string, act: () => void): HTMLButtonElement {
    foot.innerHTML = `<button type="button" class="btn primary go">${esc(label)}</button>`;
    const b = foot.querySelector<HTMLButtonElement>(".go")!;
    b.addEventListener("click", act);
    return b;
  }
  const ticks = (l: string[]) => `<ul class="g-ticks">${l.map((x) => `<li class="${/^No |^This isn/.test(x) ? "no" : ""}">${icon(/^No /.test(x) ? "info" : "check")}<span>${esc(x)}</span></li>`).join("")}</ul>`;
  const main = (b: Build) => { const rb = resolve(b, cat); return `<p class="g-small">${[rb.gpu && `<span>${esc(chipName(rb.gpu))}</span> <span>graphics card</span>`, rb.cpu && `<span>${esc(cpuName(rb.cpu))}</span> <span>CPU</span>`].filter(Boolean).join(", ")}</p>`; };

  // ---------------------------------------------------------------- the result
  function showResult(alive: () => boolean): void {
    a.wishes = slim(a.wishes);
    const useLabel = USE_CASES.find((u) => u.id === a.use)!.label;
    ask("Picking your parts", "", `<div class="wiz-out"><p class="wiz-busy">Checking what fits and what it costs…</p></div>`);
    later(() => {
      if (!alive()) return;
      const r = result();
      if (r) picked(r, useLabel, alive);
      else nothing(useLabel);
      if (document.activeElement === document.body || document.activeElement === d) title()?.focus({ preventScroll: true });
    });
  }

  function picked(r: WizardResult, useLabel: string, alive: () => boolean): void {
    const rb = resolve(r.build, cat), use = a.use!, sum = priceBuild(rb, defaultPriceProvider), over = Math.round((r.totalUsd - a.budget!) * 100) / 100, own = a.wishes.have ?? [];
    const issues = evaluate(r.build, cat, { wantWifi: a.wishes.wifi }).issues.filter((i) => i.severity === "warning");
    const mine = new Map(ownParts(r.build, cat, a.wishes).map((o) => [o.category, o.why]));
    const row = (c: Category, name: string, price: string, why: string, from: string[] = [], cls = "") => `<li class="${cls}"><span class="ico">${icon(c)}</span><div><div class="c">${esc(CATEGORY_INFO[c].label)}</div><div class="n">${esc(name)}</div><div class="w">${esc(why)}</div></div><div class="g-price">${price ? `<b class="p">${price}</b>` : ""}${from.map((f) => `<span>${esc(f)}</span>`).join("")}</div></li>`;
    const parts = r.picks.map((p) => {
      const part = p.partId ? cat.get(p.partId) : null;
      return part ? row(p.category, partName(part), formatMoney(shownPrice(part)!), p.why, SHOP ? [] : [storeName(part), formatDate(part.price_checked!)]) : row(p.category, "In the box", "", p.why, [], "boxed");
    }).concat([...mine].map(([c, why]) => row(c, "Yours", "", why, [], "yours")));
    const extras = ([["windows", "Windows", "Not included with parts. You can install it from a USB stick; it needs a licence.", "/guides/install-windows-on-a-new-pc/"], ["monitor", "Monitor", use === "gaming-1080" ? "Get a 1080p one: this PC is made for it." : use === "gaming-1440" ? "Get a 1440p one: this PC is made for it." : use === "gaming-4k" ? "Get a 4K one: this PC is made for it." : "Any monitor with HDMI or DisplayPort works.", ""], ["keyboard", "Keyboard and mouse", "Any USB ones work.", ""]] as [Have, string, string, string][]).filter(([id]) => !own.includes(id));
    const swap = (s: Step | null, less: boolean) => {
      if (!s) return "";
      const by = Math.abs(Math.round((s.total - r.totalUsd) * 100) / 100), what = changes(r.build, s.build, cat);
      return `<button type="button" class="g-swap" data-at="${s.total}"><b>${less ? `Save ${formatMoney(by)}` : `Add ${formatMoney(by)}`}</b><span>${what.map((w) => `<span>${esc(w)}</span>`).join("<br>")}</span></button>`;
    };
    const left = -over, money = formatMoney;
    const leftText = a.at !== null || a.lucky ? "" : !r.stronger ? "This is the best PC we'd pick for this. Spending more wouldn't make it clearly better."
      : left >= 100 * K ? extras.length ? `You keep ${money(left)}. Put it towards what's still missing below: the next real step up costs ${money(Math.round((r.stronger.total - r.totalUsd) * 100) / 100)} more.` : `You keep ${money(left)}: the next real step up costs ${money(Math.round((r.stronger.total - r.totalUsd) * 100) / 100)} more.` : "";
    ask("Here's your PC", "", `<div class="wiz-result">
      <p class="wiz-total"><b>${money(r.totalUsd)}</b><span>${over > 0 ? `${money(over)} over your ${money(a.budget!)}` : left ? `${money(left)} under your ${money(a.budget!)}` : "Exactly your budget"}</span></p>
      <p class="g-basis"><span>${esc(useLabel)}</span>${SHOP ? "" : `<span>${esc(priceBasis(sum, 3))}</span>`}</p>
      ${ticks(gets(r.build, cat, use))}
      ${r.notes.length ? `<p class="wiz-note${r.notes.some((n) => /yet:/.test(n)) ? "" : " calm"}">${r.notes.map((n) => `<span>${esc(n)}</span>`).join(" ")}</p>` : ""}
      ${r.risks.map((k) => riskHtml(k)).join("")}
      <div class="g-tip" hidden></div>
      ${r.cheaper || r.stronger ? `<h3>Spend a little less, or more?</h3><div class="g-swaps">${swap(r.cheaper, true)}${swap(r.stronger, false)}</div>` : ""}
      ${leftText ? `<p class="g-small g-left">${esc(leftText)}</p>` : ""}
      <h3>The parts, and why</h3>
      <ul class="wiz-picks">${parts.join("")}</ul>
      ${issues.length ? `<h3>Good to know</h3><ul class="g-know">${issues.map((i) => `<li>${icon("info")}<div><b>${esc(i.title)}</b><span>${esc(i.howTo)}</span></div></li>`).join("")}</ul>` : ""}
      ${extras.length ? `<h3>Not in this total</h3><ul class="g-extras">${extras.map(([, n, t, url]) => `<li><b>${esc(n)}</b><span>${esc(t)}</span>${url && !SHOP ? ` <a href="${url}" target="_blank" rel="noopener">How to install it</a>` : ""}</li>`).join("")}</ul>` : ""}
      <p class="wiz-fine">${SHOP ? `Picked from what ${esc(SHOP.name)} sells, at its own prices. A rough guide, not a benchmark.` : "Every part is checked to fit the others. Shops change prices and stock all the time, so look before you buy."}</p>
    </div>`);
    show(r.build, "result");
    body.querySelectorAll<HTMLElement>("[data-at]").forEach((b) => b.addEventListener("click", () => { a.at = +b.dataset.at!; go("result"); }));
    body.querySelector(".g-safe")?.addEventListener("click", () => { again(); go("result"); });
    finish(r.build, a.at ?? a.budget!, "Open it in 3D");
    if (!a.lucky) later(() => alive() && tip(r), 250);
  }
  function riskHtml(k: WizardResult["risks"][number]): string {
    const p = cat.get(k.id)!, name = p.category === "gpu" ? chipName(p as Part<"gpu">) : cpuName(p as Part<"cpu">);
    return `<div class="wiz-old g-risk"><b>${icon("warning")}Check this one first</b><p>${esc(partName(p))}: ${formatMoney(k.price)} at ${esc(storeName(p))} on ${formatDate(p.price_checked!)}. We couldn't see if it's in stock. The next ${esc(name)} costs ${formatMoney(k.nextPrice)}${k.nextTotal ? `, and then this PC costs ${formatMoney(k.nextTotal)}` : ""}.</p><button type="button" class="btn small g-safe">Go back to the PC without it</button></div>`;
  }
  /** NVIDIA's own card at list price, say: worth a look, but never what a total rests on. */
  function tip(safe: WizardResult): void {
    const l = luckyBuild(a.at ?? a.budget!, a.use!, cat, a.wishes), box = body.querySelector<HTMLElement>(".g-tip");
    if (!l || !box) return;
    const k = l.risks[0], p = cat.get(k.id)!, what = changes(safe.build, l.build, cat), less = Math.round((safe.totalUsd - l.totalUsd) * 100) / 100;
    const then = what.length ? `${formatMoney(l.totalUsd)} buys a ${l.quality[3] < safe.quality[3] ? "faster PC with a smaller drive" : "better PC"}: ${what.join(", ")}` : `an equally good PC costs ${formatMoney(l.totalUsd)}, ${formatMoney(less)} less`;
    box.innerHTML = `<b>Worth a look before you buy</b><p>${esc(partName(p))} was ${formatMoney(k.price)} at ${esc(storeName(p))} on ${formatDate(p.price_checked!)}, but we couldn't see if it's in stock. If you can get it, ${esc(then)}.</p><button type="button" class="btn small">Show me that PC</button>`;
    box.hidden = false;
    box.querySelector("button")!.addEventListener("click", () => { a.lucky = true; go("result"); });
  }

  /** No build with prices we can show: too small a budget, wishes nobody sells, or prices that have expired. */
  function nothing(useLabel: string): void {
    const use = a.use!, old = oldPriceBuild(a.budget!, use, cat, a.wishes), now = suggestBudget(a.budget!, use, cat, a.wishes);
    if (!now && old) {
      ask("Here's a PC that fits together", "", oldPriceHtml(old, a.budget!, ctx));
      hydrateEbay(body);
      show(old.build, "result");
      finish(old.build, a.budget!, "Use this build");
      return;
    }
    const was = now ? null : suggestOldBudget(a.budget!, use, cat, a.wishes), s = now ?? was, wishes = a.wishes.wifi || a.wishes.small || a.wishes.quiet;
    const cheapest = now ? ladder(use, cat, a.wishes)[0].total : 0;
    ask(s ? "That's not quite enough" : "Nothing fits all of that", "", `<div class="wiz-out"><div class="issue warning"><div class="t">${icon("warning")}<span><span>${esc(useLabel)}</span>, ${formatMoney(a.budget!)}</span></div>
      <div class="m">${now ? `The cheapest PC for this costs ${formatMoney(cheapest)} today.` : was ? `Going by our last known prices, which are out of date, this needs a budget of about ${formatMoney(was)}.` : wishes ? "We have no parts for that combination. Try it with fewer wishes." : "We don't have enough current prices to pick a PC for you today. The starter builds still work: close this and pick one, then change anything you like."}</div></div>
      ${s ? `<button type="button" class="btn try">Use ${formatMoney(s)}</button>` : ""}</div>`);
    body.querySelector(".try")?.addEventListener("click", () => { a.budget = s!; again(); go("result"); });
    foot.innerHTML = `<button type="button" class="btn g-edit">Change answers</button>`;
    foot.querySelector(".g-edit")!.addEventListener("click", () => go(s ? "budget" : "wishes"));
    show(null, "budget");
  }

  function finish(b: Build, usd: number, label: string): void {
    primary(label, () => {
      used = true;
      try { sessionStorage.setItem(BUDGET_KEY, JSON.stringify({ usd, use: a.use, wishes: a.wishes })); } catch { /* blocked storage: the builder just doesn't show the budget */ }
      closeDialog();
      ctx.apply(b, "Your build is ready");
    });
    foot.insertAdjacentHTML("afterbegin", `<button type="button" class="btn g-edit">Change answers</button>`);
    foot.querySelector(".g-edit")!.addEventListener("click", () => go(steps(a)[0]));
  }

  // ---------------------------------------------------------------- around it
  $(".g-back").addEventListener("click", back);
  // on a phone the result leaves the 3D view in sight, until you read on
  body.addEventListener("scroll", () => d.classList.toggle("tall", step === "result" && (body.scrollTop > 8 || (d.classList.contains("tall") && body.scrollTop > 0))), { passive: true });
  body.addEventListener("keydown", (e) => { // arrow keys walk through the choices, as in any list
    const on = (e.target as Element).closest<HTMLElement>(".g-choice"), by = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (!on || !by) return;
    const l = [...body.querySelectorAll<HTMLElement>(".g-choice")];
    e.preventDefault();
    l[(l.indexOf(on) + by + l.length) % l.length].focus();
  });
  // closed by its button, Escape, Back or a click outside: the 3D view goes back to the visitor's own PC
  const gone = new MutationObserver((what) => {
    if (d.isConnected) { if (what.some((m) => m.type === "attributes")) seen?.(); return; }
    gone.disconnect();
    for (const s of ["use", "screen", "budget", "wishes", "result"]) ctx.layer?.close(`guide-${s}`);
    if (!used) ctx.show?.(null);
  });
  gone.observe(document.body, { childList: true, attributes: true, attributeFilter: ["data-ready"] });
  go(step, false);
  later(() => title()?.focus({ preventScroll: true }), 60); // after dialog() has placed the focus
}

/** The result when prices have expired: how old they are, no amounts for them, no total. */
function oldPriceHtml(r: OldPriceResult, budget: number, { cat }: ToolCtx): string {
  const n = r.expired.length, all = r.picks.filter((p) => p.partId).length;
  const when = r.oldest === r.newest ? `on ${formatDate(r.oldest)}, ${days(r.oldest)} ago` : `between ${formatDate(r.oldest)} and ${formatDate(r.newest)}, ${ageDays(r.newest)} to ${days(r.oldest)} ago`;
  const row = (p: OldPriceResult["picks"][number]) => {
    const part = p.partId ? cat.get(p.partId) : null;
    const old = part && r.expired.includes(part.id);
    const url = part && listingUrl(part);
    const price = !part ? "" : old
      ? `<div class="old">Price ${days(part.price_checked!)} old, last checked ${formatDate(part.price_checked!)}${url ? ` <a href="${esc(url)}" target="_blank" rel="noopener nofollow">See today's price at ${esc(storeName(part))}</a>` : ""}</div>`
      : `<div class="old">${formatMoney(shownPrice(part)!)}, checked ${formatDate(part.price_checked!)}</div>`;
    return `<li><span class="ico">${icon(p.category)}</span><div><div class="c">${esc(CATEGORY_INFO[p.category].label)}</div><div class="n">${part ? esc(partName(part)) : "In the box"}</div><div class="w">${esc(p.why)}</div>${price}${old ? `<div data-ebay="${esc(part.id)}" data-ebay-style="line"></div>` : ""}</div></li>`;
  };
  return `<div class="wiz-result old-prices">
    <div class="wiz-old"><b>${icon("warning")}Picked with old prices</b>
      <p>${n === all ? "All of these" : `${n} of these ${all}`} prices are out of date. The shops were last checked ${when}.</p>
      <p>We used those prices to aim for ${formatMoney(budget)}, but today it could cost more, and some parts may be sold out. That's why there's no total. The parts do fit together.</p></div>
    ${r.note ? `<p class="wiz-note${/yet:/.test(r.note) ? "" : " calm"}">${esc(r.note)}</p>` : ""}
    <h3>The parts, and why</h3>
    <ul class="wiz-picks">${r.picks.map(row).join("")}</ul>
    <p class="wiz-fine">eBay offers are live and shown separately. We didn't use them to pick parts.</p>
  </div>`;
}
