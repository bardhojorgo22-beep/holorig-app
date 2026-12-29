/** Sending a build to somebody (the link, a name for it, the phone's share sheet, text for Reddit), and what they see. */
import { defaultPriceProvider as prices, formatMoney } from "../logic/prices";
import { buildHash, cleanName, exportMarkdown, NAME_MAX, shareUrl } from "../logic/share";
import { currentShop } from "../logic/shop";
import { announce, dialog, el, esc, toast } from "./dom";
import { icon } from "./icons";
import { setAddress } from "./layers";
import { act, isEmpty, S, verdict } from "./state";
import { totalOf } from "./total";

const SHOP = currentShop();

/** The link to the build on screen. A shop's builds open in that shop's page. */
export const link = (): string => (SHOP && SHOP.id !== "try" ? shareUrl(S.build, location.origin, location.pathname, S.name) : shareUrl(S.build, location.origin, undefined, S.name));
/** The address of the page itself, with the build in it. */
export const showAddress = (): void => setAddress(`${location.pathname}${location.search}${buildHash(S.build, S.name)}`);

/** Copies, and says so on the button that was pressed. */
export async function copy(text: string, said: string, button?: HTMLElement | null): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); } catch { toast("Couldn't copy: select the text and copy it yourself"); return false; }
  if (!button) { toast(said); return true; }
  announce(said);
  if (button.dataset.said) return true;
  const was = button.innerHTML;
  button.dataset.said = "1";
  button.innerHTML = `${icon("check")} Copied`;
  setTimeout(() => { button.innerHTML = was; delete button.dataset.said; }, 2200);
  return true;
}

export function shareDialog(): void {
  if (isEmpty()) { toast("There's nothing to share yet: pick a part first"); return; }
  const sheet = typeof navigator.share === "function" && matchMedia("(pointer: coarse)").matches;
  const d = dialog(`<h2>Share this build</h2><p>Whoever opens the link sees this exact PC in 3D, with the check and the prices. The build is inside the link itself, so nothing is uploaded.</p>
    <label class="field"><span>Name <small>(optional, shown to them)</small></span><input type="text" class="nm" maxlength="${NAME_MAX}" value="${esc(S.name)}" placeholder="Anna's first PC" autocomplete="off"></label>
    <label class="field"><span>Link</span><input type="text" class="url" readonly value="${esc(link())}"></label>
    <div class="row-btns"><button class="btn close" type="button">Close</button>${sheet ? `<button class="btn copy" type="button">${icon("link")} Copy link</button><button class="btn primary send-sheet" type="button">Send it…</button>` : `<button class="btn primary copy" type="button">${icon("link")} Copy link</button>`}</div>
    ${SHOP ? "" : `<p class="fine">${S.view ? `For a group chat: <button class="linkish pic" type="button">make a picture of it</button><br>` : ""}Asking on Reddit or in a forum? <button class="linkish md" type="button">Copy the parts as a table</button></p>`}`);
  const name = d.querySelector<HTMLInputElement>(".nm")!, url = d.querySelector<HTMLInputElement>(".url")!;
  name.addEventListener("input", () => { S.name = cleanName(name.value); url.value = link(); showAddress(); });
  url.addEventListener("focus", () => url.select());
  const cp = d.querySelector<HTMLElement>(".copy")!;
  cp.addEventListener("click", () => void copy(link(), "Link copied. Paste it anywhere.", cp));
  name.addEventListener("keydown", (e) => { if (e.key === "Enter") cp.click(); });
  d.querySelector(".pic")?.addEventListener("click", async () => {
    const picture = S.view!.snapshot();
    try { await (await import("./sharecard")).shareCard(picture); } catch { toast("The picture couldn't be saved"); }
  });
  d.querySelector(".md")?.addEventListener("click", (e) => void copy(asText(), "Parts copied. Paste them into your post.", e.currentTarget as HTMLElement));
  d.querySelector(".send-sheet")?.addEventListener("click", async () => {
    const title = S.name || (SHOP ? `My PC from ${SHOP.name}` : "My PC build on HoloRig");
    try { await navigator.share({ title, url: link() }); } catch (e) { if ((e as Error).name !== "AbortError") cp.click(); }
  });
}

const asText = (): string => exportMarkdown(S.build, S.cat, S.ev, prices, link());
/** The parts as a table for Reddit and forums, to read before you copy it. */
export function exportDialog(): void {
  if (isEmpty()) { toast("There's nothing to copy yet: pick a part first"); return; }
  const md = asText();
  const d = dialog(`<h2>Text for Reddit</h2><p>Your parts with shops, prices and the dates we read them, and the compatibility notes. Paste it into a post on r/buildapc or any forum that takes Markdown.</p>
    <textarea readonly aria-label="Build as Markdown">${esc(md)}</textarea>
    <div class="row-btns"><button class="btn close" type="button">Close</button><button class="btn primary copy" type="button">${icon("text")} Copy text</button></div>`);
  d.querySelector(".copy")!.addEventListener("click", (e) => void copy(md, "Copied. Paste it into your post.", e.currentTarget as HTMLElement));
  d.querySelector("textarea")!.addEventListener("focus", (e) => (e.target as HTMLTextAreaElement).select());
}

// ------------------------------------------------------------------ what the person who gets the link sees
/** What went wrong with the link that was opened, shown until it's closed. Works for shared and for own builds. */
let problem: string | null = null, hasOwn = false, touched = false;
export function arrivedWith(p: string | null, own: boolean): void { problem = p; hasOwn = own; touched = false; }
/** Someone changed the shared build: say how to keep it. */
export function sharedChanged(): void { touched = true; }

export function renderShared(): void {
  const old = document.querySelector<HTMLElement>("#shared"), had = old?.contains(document.activeElement);
  if (!S.guest && !problem) { old?.remove(); return; }
  const box = old ?? el("section", "shared");
  box.id = "shared";
  box.setAttribute("aria-label", S.guest ? "A shared build" : "About your link");
  if (S.guest) {
    const total = totalOf(S.build);
    const html = `<p class="k">You're looking at a shared build</p><h2 data-asis>${S.name ? esc(`“${S.name}”`) : ""}</h2>
      <p class="s"><b class="price">${total === null ? "No total" : formatMoney(total)}</b> <span class="v ${S.ev.status}">${icon(S.ev.errorCount ? "error" : S.ev.warningCount ? "warning" : S.ev.status === "incomplete" ? "info" : "check")} ${esc(verdict())}</span></p>
      ${problem ? `<p class="bad">${icon("warning")}<span>${esc(problem)}</span></p>` : ""}
      <div class="sh-b"><button class="btn primary" type="button" data-s="mine">Make it mine</button><button class="btn" type="button" data-s="look">See it in 3D</button><button class="btn" type="button" data-s="own">${hasOwn ? "Back to my own build" : "Build my own"}</button></div>
      <p class="fine">${touched ? "You changed it. Press “Make it mine” to keep your version." : hasOwn ? "Your own build is safe. Nothing here replaces it unless you press “Make it mine”." : "Change anything you like: the person who sent it won't see that."}</p>`;
    if (box.dataset.h !== html) { box.innerHTML = html; box.dataset.h = html; if (!S.name) box.querySelector("h2")!.remove(); }
  } else {
    box.innerHTML = `<p class="bad">${icon("warning")}<span>${esc(problem!)}</span></p><div class="sh-b"><button class="btn small" type="button" data-s="ok">OK</button></div>`;
    delete box.dataset.h;
  }
  if (!old) {
    document.querySelector(".side-scroll")!.prepend(box);
    box.addEventListener("click", (e) => {
      const s = (e.target as HTMLElement).closest<HTMLElement>("[data-s]")?.dataset.s;
      if (s === "mine") act.keep();
      if (s === "own") act.leave();
      if (s === "look") act.look();
      if (s === "ok") { problem = null; renderShared(); }
    });
  }
  if (had && !box.contains(document.activeElement)) box.querySelector<HTMLElement>(".btn")?.focus({ preventScroll: true });
}
