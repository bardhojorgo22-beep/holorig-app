/** The parts list: one row per part, what it needs when it's empty, how far along the build is, and what isn't in the list. */
import { partName, resolve } from "../logic/catalog";
import { hintFor, NEEDED } from "../logic/hints";
import { formatMoney } from "../logic/prices";
import { CATEGORIES, copyBuild, MAX_FAN_PACKS, MAX_RAM_KITS, MAX_STORAGE, type Category } from "../logic/types";
import { currentShop } from "../logic/shop";
import { chipsHtml, priceHtml, speedChip } from "./bits";
import { CATEGORY_INFO } from "./describe";
import { el, esc } from "./dom";
import { icon } from "./icons";
import { writeHave } from "../logic/budget";
import { HAVE_PARTS } from "../logic/guide-link";
import { act, missing, ONE, ownerOf, owned, partsIn, S, severityFor } from "./state";

/**
 * Where each drive in the list goes. The check lists the M.2 drives first, so a drive is found by its id, and the
 * second of two identical drives by being the second one.
 */
export function driveSlots(): (string | null)[] {
  const used = new Map<string, number>();
  return partsIn("storage").map(({ part }) => {
    const n = used.get(part.id) ?? 0;
    used.set(part.id, n + 1);
    return S.ev.drives.filter((d) => d.driveId === part.id)[n]?.slot ?? null;
  });
}

export function renderList(flash: Category[] = []): void {
  const list = document.querySelector<HTMLElement>("#part-list")!;
  const had = (document.activeElement as HTMLElement | null)?.closest<HTMLElement>("#part-list .row");
  const back = had ? { cat: had.dataset.cat, i: [...list.querySelectorAll(`.row[data-cat="${had.dataset.cat}"]`)].indexOf(had), q: (document.activeElement as HTMLElement).dataset.q } : null;
  list.innerHTML = "";
  const slots = driveSlots(), boxed = resolve(S.build, S.cat).cpu?.specs;
  for (const c of CATEGORIES) {
    const info = CATEGORY_INFO[c];
    const items = partsIn(c);
    const sev = severityFor(c);
    // each problem is counted on one row only, so the chips add up to the summary line
    const own = S.ev.issues.filter((i) => i.severity === sev && i.code !== "MISSING" && ownerOf(i) === c), mine = own.length;
    const rows = items.length ? items : [null];
    rows.forEach((it, idx) => {
      const row = el("div", `row${it ? "" : " empty"}${sev ? " " + sev : ""}${S.selected === c ? " sel" : ""}${flash.includes(c) ? " flash" : ""}`);
      row.setAttribute("role", "listitem");
      row.dataset.cat = c;
      const catLabel = c === "storage" && items.length > 1 ? `${info.label} ${idx + 1}` : info.label;
      const open = () => act.openPicker(c, it?.slot);
      if (it) {
        const qtyMax = c === "ram" ? MAX_RAM_KITS : c === "fan" ? MAX_FAN_PACKS : 0, slot = c === "storage" ? slots[idx] : null;
        // the button is named by its visible text, so voice control and screen readers agree; "change" is its description
        row.innerHTML = `
          <div class="ico" aria-hidden="true">${icon(c)}</div>
          <div class="mid"><div class="cat" id="row-${c}-${idx}">${esc(catLabel)}${mine && idx === 0 ? `<span class="chip ${sev === "error" ? "err" : "warn"}">${mine > 1 ? `${mine} ` : ""}${sev === "error" ? "Problem" : own.some((i) => i.likelyError) ? "Likely problem" : "Heads-up"}${mine > 1 ? "s" : ""}</span>` : ""}</div>
            <button type="button" class="name" aria-describedby="row-${c}-${idx} row-change">${esc(partName(it.part))}</button><div class="specs">${speedChip(it.part)}${chipsHtml(it.part)}${slot ? `<span class="chip slot">${slot === "SATA" ? "SATA port" : `in ${esc(slot)}`}</span>` : ""}</div></div>
          <div class="right">${priceHtml(it.part, it.qty ?? 1)}
            ${qtyMax ? `<span class="qty" role="group" aria-label="Quantity"><button type="button" data-q="-1" aria-label="One fewer"${(it.qty ?? 1) <= 1 ? " disabled" : ""}>−</button><span>${it.qty}</span><button type="button" data-q="1" aria-label="One more"${(it.qty ?? 1) >= qtyMax ? " disabled" : ""}>+</button></span>` : ""}
            <button type="button" class="linkish det" aria-describedby="row-${c}-${idx}">Details</button></div>
          <button type="button" class="x" aria-label="Remove ${esc(catLabel)}">${icon("close")}</button>`;
        row.querySelector(".det")!.addEventListener("click", (e) => { e.stopPropagation(); act.showCard(c); });
        row.querySelector(".x")!.addEventListener("click", (e) => { e.stopPropagation(); act.removePart(c, it.slot); });
        row.querySelectorAll<HTMLButtonElement>("[data-q]").forEach((b) => b.addEventListener("click", (e) => {
          e.stopPropagation();
          const n = Math.min(qtyMax, Math.max(1, (it.qty ?? 1) + +b.dataset.q!));
          if (n === it.qty) return;
          const nb = copyBuild(S.build);
          if (c === "ram" && nb.ram) nb.ram.qty = n;
          if (c === "fan" && nb.fan) nb.fan.qty = n;
          act.setBuild(nb, [c]);
        }));
      } else if (c === "cooler" && boxed?.cooler_included) {
        // nothing is missing here: it's in the CPU's box
        row.className += " boxed";
        row.innerHTML = `<div class="ico" aria-hidden="true">${icon(c)}</div><div class="mid"><div class="cat" id="row-${c}-0">${esc(info.label)}</div><button type="button" class="name" aria-describedby="row-${c}-0 row-change">${esc(boxed.cooler_name ?? "The CPU's own cooler")}</button><div class="hint">Comes with the CPU. A bigger one is quieter.</div></div><div class="right"><span class="price">${formatMoney(0)}</span></div>`;
      } else if (owned(c)) {
        row.className += " boxed";
        row.innerHTML = `<div class="ico" aria-hidden="true">${icon("check")}</div><div class="mid"><div class="cat" id="row-${c}-0">${esc(info.label)}</div><button type="button" class="name" aria-describedby="row-${c}-0 row-change">You already have this</button><div class="hint">Not in the total. <button type="button" class="linkish have">I need one after all</button></div></div>`;
      } else {
        const need = NEEDED.includes(c) && missing().includes(c);
        row.innerHTML = `<div class="ico" aria-hidden="true">${icon(c)}</div><div class="mid"><div class="cat" id="row-${c}-0">${esc(info.label)}${need ? "" : `<span class="chip">Optional</span>`}</div><button type="button" class="name" aria-describedby="row-${c}-0">Choose ${ONE[c]}</button><div class="hint">${esc(hintFor(c, S.build, S.cat, S.ev))}${need && !S.guest && (HAVE_PARTS as readonly string[]).includes(c) ? ` <button type="button" class="linkish have">I already have one</button>` : ""}</div></div><div class="right"><span class="add" aria-hidden="true">${icon("plus")}</span></div>`;
      }
      row.querySelector(".have")?.addEventListener("click", (e) => {
        e.stopPropagation();
        if (!S.have.delete(c)) S.have.add(c);
        writeHave(S.have);
        act.refresh();
      });
      row.addEventListener("click", open);
      row.addEventListener("mouseenter", () => S.view?.select(c));
      row.addEventListener("mouseleave", () => S.view?.select(S.selected));
      list.appendChild(row);
    });
    if (c === "storage" && items.length > 0 && items.length < MAX_STORAGE) {
      const add = el("button", "btn small ghost add-drive", `${icon("plus")} Add another drive`);
      add.type = "button";
      add.addEventListener("click", () => act.openPicker("storage", S.build.storage.length));
      const li = el("div", "add-row"); // a list may only hold list items
      li.setAttribute("role", "listitem");
      li.append(add);
      list.appendChild(li);
    }
  }
  renderProgress();
  // the row you were on was drawn again: stay on it
  if (back) {
    const rows = list.querySelectorAll<HTMLElement>(`.row[data-cat="${back.cat}"]`), r = rows[Math.min(back.i, rows.length - 1)];
    const q = back.q ? r?.querySelector<HTMLButtonElement>(`[data-q="${back.q}"]:not(:disabled)`) : null;
    (q ?? r?.querySelector<HTMLElement>(".name"))?.focus({ preventScroll: true });
  }
}

function renderProgress(): void {
  const left = missing().filter((c) => NEEDED.includes(c)).length, done = NEEDED.length - left, p = document.querySelector<HTMLElement>("#progress")!;
  p.innerHTML = `<span>${done} of ${NEEDED.length} picked</span><i aria-hidden="true">${NEEDED.map((_, i) => `<b class="${i < done ? "on" : ""}"></b>`).join("")}</i>`;
}

/** What a parts list leaves out. No prices: we don't track these. */
export const NOT_INCLUDED: { id: string; name: string; text: string; guide?: [string, string] }[] = [
  { id: "windows", name: "Windows", text: "You install it yourself from a USB stick. It needs a licence.", guide: ["install-windows-on-a-new-pc", "How to install Windows"] },
  { id: "monitor", name: "Monitor", text: "Match it to the graphics card: 1080p, 1440p or 4K.", guide: ["monitor-refresh-rate", "What refresh rate means"] },
  { id: "keyboard", name: "Keyboard, mouse and headset", text: "Any USB ones work." },
  { id: "paste", name: "Thermal paste", text: "Goes between the CPU and its cooler. Many coolers come with some, so check the box.", guide: ["how-to-apply-thermal-paste", "How to put it on"] },
  { id: "tools", name: "A Phillips screwdriver and a USB stick", text: "The only tool you need, and a stick of 8 GB or more for Windows." },
];
export const guideLink = (g?: [string, string]): string => (g && !currentShop() ? ` <a href="/guides/${g[0]}/" target="_blank" rel="noopener">${esc(g[1])}</a>` : "");

export function forgetHtml(): string {
  return `<h2>Not in the total</h2><ul>${NOT_INCLUDED.map((n) => `<li><b>${esc(n.name)}</b> <span>${esc(n.text)}</span>${guideLink(n.guide)}</li>`).join("")}</ul>`;
}
