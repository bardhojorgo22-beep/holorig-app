/** Builds kept in this browser: save one, open it again, rename, delete (with Undo). */
import { partName, resolve } from "../logic/catalog";
import { deleteSaved, listSaved, MAX_SAVED, renameSaved, saveBuild, savedFull } from "../logic/saved";
import { decodeShort, encodeShort } from "../logic/share";
import { copyBuild } from "../logic/types";
import { formatMoney } from "../logic/prices";
import { closeDialog, dialog, esc, toast } from "./dom";
import { icon } from "./icons";
import { act, isEmpty, S } from "./state";
import { totalOf } from "./total";

/** "Ryzen 5 7600X + RTX 5060 Ti", or the name it came with. */
export function suggestName(): string {
  if (S.name) return S.name;
  const { cpu, gpu } = resolve(S.build, S.cat);
  const short = [cpu ? partName(cpu).replace(/^(AMD|Intel) /, "") : "", gpu ? partName(gpu).replace(/^(NVIDIA|AMD|ASUS|SAPPHIRE|XFX|ASRock|PowerColor)( AIB| FE)? /, "") : ""].filter(Boolean).join(" + ");
  return short || "My build";
}

export function saveDialog(): void {
  if (isEmpty()) { toast("There's nothing to save yet: pick a part first"); return; }
  if (savedFull()) {
    const f = dialog(`<h2>Your list is full</h2><p>You have ${MAX_SAVED} saved builds, the most we keep in one browser. Delete one you don't need, then save this one. Nothing was deleted.</p>
      <div class="row-btns"><button class="btn close" type="button">Close</button><button class="btn primary go" type="button">My saved builds</button></div>`);
    f.querySelector(".go")!.addEventListener("click", () => myBuildsDialog());
    return;
  }
  const d = dialog(`<h2>Save this build</h2><p>Saved in this browser only. Nothing is sent anywhere.</p>
    <label class="field"><span>Name</span><input type="text" maxlength="60" value="${esc(suggestName().slice(0, 60))}"></label>
    <div class="row-btns"><button class="btn close" type="button">Cancel</button><button class="btn primary save" type="button">${icon("save")} Save</button></div>`);
  const inp = d.querySelector<HTMLInputElement>("input")!;
  inp.select();
  const go = () => {
    const ok = saveBuild(inp.value, S.build);
    closeDialog();
    toast(ok ? "Saved. Find it under My saved builds" : "Couldn't save: this browser blocks storage");
  };
  d.querySelector(".save")!.addEventListener("click", go);
  inp.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); go(); } }); // or the same Enter presses the button behind it
}

export function myBuildsDialog(focus?: string): void {
  const saved = listSaved();
  const when = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
  const d = dialog(`<h2>My saved builds</h2><p>Kept in this browser only. Clearing your browser's data deletes them.</p>
    ${saved.length ? `<ul class="saved">${saved.map((s) => { const b = decodeShort(encodeShort(s.build), S.cat), total = b && totalOf(b); return `<li data-id="${esc(s.id)}"><div class="n"><b class="nm" data-asis>${esc(s.name)}</b><div class="d">${s.auto ? "Kept for you · " : ""}${when(s.savedAt)}${total ? ` · ${formatMoney(total)}` : ""}</div></div><button class="btn small open" type="button" aria-label="Open ${esc(s.name)}">Open</button><button class="btn small ghost ren" type="button" aria-label="Rename ${esc(s.name)}">Rename</button><button class="btn small ghost del" type="button" aria-label="Delete ${esc(s.name)}">${icon("close")}</button></li>`; }).join("")}</ul>` : `<p class="empty-state">Nothing saved yet. Press Save and your build is kept here.</p>`}
    <div class="row-btns">${saved.length ? `<button class="btn cmp" type="button">Compare builds</button>` : ""}<button class="btn close" type="button">Close</button></div>`);
  d.querySelector(".cmp")?.addEventListener("click", () => act.compare());
  d.querySelectorAll<HTMLElement>("li").forEach((li, k) => {
    const s = saved.find((x) => x.id === li.dataset.id)!;
    li.querySelector(".open")!.addEventListener("click", () => {
      closeDialog();
      act.load(copyBuild(decodeShort(encodeShort(s.build), S.cat) ?? s.build), `Opened “${s.name}”`);
    });
    li.querySelector(".ren")!.addEventListener("click", () => {
      const n = li.querySelector<HTMLElement>(".n")!;
      n.innerHTML = `<input type="text" maxlength="60" value="${esc(s.name)}" aria-label="New name for ${esc(s.name)}">`;
      const inp = n.querySelector("input")!;
      inp.focus();
      inp.select();
      let over = false;
      const done = (save: boolean) => { if (over) return; over = true; if (save) renameSaved(s.id, inp.value); myBuildsDialog(s.id); };
      inp.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); done(true); } if (e.key === "Escape") { e.stopPropagation(); done(false); } });
      inp.addEventListener("blur", () => done(true));
    });
    li.querySelector(".del")!.addEventListener("click", () => {
      const undo = deleteSaved(s.id);
      myBuildsDialog(saved[k + 1]?.id ?? saved[k - 1]?.id);
      toast(`Deleted “${s.name}”`, { label: "Undo", run: () => { undo(); if (document.querySelector(".dialog .saved, .dialog .empty-state")) myBuildsDialog(s.id); } });
    });
  });
  if (focus) setTimeout(() => d.querySelector<HTMLElement>(`li[data-id="${focus}"] .open`)?.focus(), 40);
}
