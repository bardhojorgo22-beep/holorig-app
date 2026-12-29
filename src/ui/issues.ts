/**
 * What's wrong with the build, in the order to deal with it: problems first, then heads-ups, each with one thing to
 * press. The first card is open, the rest are one line until you tap them. Notes (nothing to fix) stay behind a button.
 */
import { partName } from "../logic/catalog";
import { suggestFixes, withPart, type FixSuggestion, type Issue } from "../logic/compat";
import { formatMoney, shownPrice } from "../logic/prices";
import { currentShop } from "../logic/shop";
import type { Category, Part } from "../logic/types";
import { CATEGORY_INFO, specChips } from "./describe";
import { el, esc, toast } from "./dom";
import { icon } from "./icons";
import { act, inText, S, verdict } from "./state";

/** The guide that explains it at length. Free site only: a shop's page has no guides. */
const GUIDES: [RegExp, string, string][] = [
  [/^CPU-SOCKET|^COOL-SOCKET/, "what-is-a-cpu-socket", "What a CPU socket is"],
  [/^RAM-TYPE/, "ddr4-vs-ddr5", "DDR4 or DDR5"],
  [/^RAM-(SPEED|PROFILE|A620)/, "turn-on-xmp-or-expo", "How to turn on EXPO or XMP"],
  [/^RAM-(STICKS|4DIMM|MIXED)/, "which-ram-slots", "Which memory slots to use"],
  [/^PWR-/, "graphics-card-power-cables", "Graphics card power cables"],
  [/^PSU-/, "how-much-psu-do-i-need", "How much power you need"],
  [/^CASE-(MB|PSU)/, "pc-case-sizes", "Case sizes"], [/^CASE-FANS/, "pc-case-fan-setup", "Case fans"],
  [/^STO-/, "nvme-vs-sata-ssd", "Kinds of drives"],
];
const guideFor = (i: Issue): string => {
  const g = currentShop() ? undefined : GUIDES.find(([re]) => re.test(i.code));
  return g ? `<p class="how"><a href="/guides/${g[1]}/" target="_blank" rel="noopener">${esc(g[2])}</a></p>` : "";
};

/** The key specs that tell similar parts apart (memory: type, kit, speed, CL). */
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

const slotOf = (s: FixSuggestion): number => (s as { slot?: number }).slot ?? (s.category === "storage" ? Math.max(0, S.build.storage.length - 1) : 0);
/** The part a swap replaces. */
function replaced(s: FixSuggestion): Part | null {
  const c = s.category, b = S.build, id = c === "ram" || c === "fan" ? b[c]?.id : c === "storage" ? b.storage[slotOf(s)] : b[c];
  return (id && S.cat.get(id)) || null;
}
/** "$20 more", so nobody has to work it out. */
export const moreOrLess = (d: number): string => (Math.abs(d) < 0.5 ? "same price" : d > 0 ? `${formatMoney(d)} more` : `${formatMoney(-d)} less`);

/** One swap: the full name (never cut to look like its neighbour), what sets it apart, the price and the difference. */
function fixButton(s: FixSuggestion, p: Part, extra: string): HTMLElement {
  const v = shownPrice(p), was = replaced(s), old = was ? shownPrice(was) : null;
  const line = [...fixSpecs(s.category, p), ...(extra ? [extra] : [])].join(" · ");
  const b = el("button", "fix-btn", `${icon(s.category)}<span class="fx"><span class="n">${esc(partName(p))}</span><span class="s">${esc(line)}</span></span>${v !== null ? `<span class="p"><b>${formatMoney(v)}</b>${old !== null ? `<small>${esc(moreOrLess(v - old))}</small>` : ""}</span>` : ""}`);
  b.type = "button";
  b.addEventListener("click", () => {
    act.setBuild(withPart(S.build, s.category, s.partId, slotOf(s)), [s.category]);
    toast(`Swapped in ${partName(p)}`);
  });
  return b;
}

function fixButtons(i: Issue): HTMLElement[] {
  const some = (pricedOnly: boolean) => suggestFixes(S.build, i, S.cat, { ...S.opts, limit: 3, avoid: S.lastChanged, pricedOnly });
  const priced = some(!S.showUnpriced), fixes = priced.length ? priced : some(false);
  const parts = fixes.map((s) => S.cat.get(s.partId)!);
  // fixes whose spec lines match also show what sets them apart (the names may be cut at two lines)
  const lines = fixes.map((s, k) => fixSpecs(s.category, parts[k]).join("|"));
  return fixes.map((s, k) => {
    const twins = lines.map((l, j) => (l === lines[k] ? j : -1)).filter((j) => j >= 0);
    return fixButton(s, parts[k], twins.length < 2 ? "" : nameDifferences(twins.map((j) => partName(parts[j])))[twins.indexOf(k)]);
  });
}

/** The part to choose when the way out isn't a swap. */
const chooseFor = (i: Issue): Category | undefined => (i.code === "MISSING" ? i.parts[0] : i.code === "COOL-STOCK" && i.severity !== "info" ? "cooler" : i.code === "IGPU-NEEDED" ? "gpu" : undefined);

const titleOf = (i: Issue): string => i.title.replace(/ \(unconfirmed spec\)$/, "");

/** `mode`: a card in the list (with fixes), the same folded to its title, or without fixes (a note, the part panel). */
export function issueEl(i: Issue, mode: "open" | "folded" | "plain" = "plain"): HTMLElement {
  const details = (i as { details?: string }).details, card = mode !== "plain";
  const d = card ? el("details", `issue ${i.severity}`) : el("div", `issue ${i.severity}`);
  if (d instanceof HTMLDetailsElement) d.open = mode === "open";
  d.dataset.rule = i.code;
  const head = `${icon(i.severity === "error" ? "error" : i.severity === "warning" ? "warning" : "info")}<span>${esc(titleOf(i))}</span>`;
  const why = i.code === "MISSING" || i.code === "OS-TPM" ? "" : `<div class="why"><b>Why it matters:</b> ${esc(i.why)}</div><div class="how"><b>How to fix:</b> ${esc(i.howTo)}</div>${i.unconfirmed ? `<div class="how">The maker's page didn't confirm one of the specs behind this. Check it before you buy.</div>` : ""}${details ? `<details class="full"><summary>What the maker says</summary><p>${esc(details)}</p></details>` : ""}${guideFor(i)}`;
  d.innerHTML = `${card ? `<summary class="t">${head}</summary>` : `<div class="t">${head}</div>`}<div class="m">${esc(i.message)}</div>`;
  const fixes = card && i.fix.length ? fixButtons(i) : [], more = el("details", "more-why", `<summary>${fixes.length > 1 ? "Why, and other ways to fix it" : "Why, and what to do"}</summary>`);
  if (fixes.length) { const f = el("div", "fixes"); f.append(fixes[0]); d.append(f); }
  const c = card || mode === "plain" ? chooseFor(i) : undefined;
  if (c) {
    const b = el("button", "btn small choose", `${icon(c)} Choose ${esc(inText(CATEGORY_INFO[c].label))}`);
    b.type = "button";
    b.addEventListener("click", () => act.openPicker(c));
    d.append(b);
  } else if (card && !fixes.length) {
    // nothing we sell clears it alone: the list for that part is the next step
    const to = i.fix[0] ?? i.parts[0], b = el("button", "btn small choose", `Change ${esc(inText(CATEGORY_INFO[to].label))}`);
    b.type = "button";
    b.addEventListener("click", () => act.openPicker(to));
    d.append(b);
  }
  if (why) {
    more.insertAdjacentHTML("beforeend", why);
    if (fixes.length > 1) { const f = el("div", "fixes"); f.append(...fixes.slice(1)); more.querySelector("summary")!.after(f); }
    d.append(more);
  }
  return d;
}

let showNotes = false;

export function renderIssues(): void {
  const box = document.querySelector<HTMLElement>("#issues")!, { ev } = S;
  // which cards someone opened or closed stays that way while the problem is there
  const seen = new Map([...box.querySelectorAll<HTMLDetailsElement>("details.issue")].map((x) => [x.dataset.rule!, x.open]));
  box.innerHTML = "";
  const rank = { error: 0, warning: 1, info: 2 }, serious = ev.issues.filter((i) => i.severity !== "info").sort((a, b) => rank[a.severity] - rank[b.severity]);
  const notes = ev.issues.filter((i) => i.severity === "info" && i.code !== "MISSING");
  box.append(el("div", `verdict ${ev.status}`, `${icon(ev.errorCount ? "error" : ev.warningCount ? "warning" : ev.status === "incomplete" ? "info" : "check")} ${esc(verdict())}`));
  serious.forEach((i, k) => box.append(issueEl(i, seen.get(i.code) ?? k === 0 ? "open" : "folded")));
  if (!notes.length) return;
  const more = el("button", "more-notes", showNotes ? "Hide notes" : `Show ${notes.length} note${notes.length > 1 ? "s" : ""} (nothing to fix)`);
  more.type = "button";
  more.setAttribute("aria-expanded", String(showNotes));
  more.addEventListener("click", () => { showNotes = !showNotes; renderIssues(); document.querySelector<HTMLElement>("#issues .more-notes")?.focus({ preventScroll: true }); });
  box.append(more);
  if (showNotes) for (const i of notes) box.append(issueEl(i));
}
