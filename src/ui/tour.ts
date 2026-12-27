/**
 * First visit: four short cards at the top of the part list. They sit in the page, not over it, so nothing is blocked
 * and you can ignore them. Skip, finish or load a shared link and they don't come back ("Show me around" brings them back).
 */
import { currentShop } from "../logic/shop";
import { el, esc } from "./dom";

const KEY = "holorig.tour";
interface Card { title: string; text: string; target: string; action?: { label: string; run: () => void } }

const seen = (): boolean => { try { return localStorage.getItem(KEY) === "done"; } catch { return true; } };
const finish = (): void => { try { localStorage.setItem(KEY, "done"); } catch { /* private mode: it shows again next time */ } };

export function startTour(acts: { buildForMe: () => void; watch: () => void }, force = false): void {
  if (!force && seen()) return;
  document.querySelector("#tour")?.remove();
  const cards: Card[] = [
    { title: "New to this? Start here.", text: "A PC is eight parts that plug together. This one is already complete, so you can change it without starting from nothing.", target: ".stage" },
    { title: "Swap anything you like", text: "Tap a part to see others. A green tick means it fits what you have.", target: "#part-list .row" },
    { title: "You can't break it", text: "Pick something that doesn't fit and we say why, in plain words, and offer to fix it.", target: "#status-pill" },
    { title: "See how it goes together", text: "Watch your exact PC being built, step by step. Or tell us your budget and we pick the parts.", target: "#watch-build", action: { label: "Watch it get built", run: acts.watch } },
  ];
  const box = el("section", "tour");
  box.id = "tour";
  box.setAttribute("aria-label", "Quick introduction");
  document.querySelector(".side-scroll")!.prepend(box);
  const shop = currentShop();
  if (shop) { // a customer came to buy: the whole idea in three lines
    box.innerHTML = `<h3>How it works</h3><ol><li>Tap a part to change it.</li><li>The green light means everything fits.</li><li>Press “Send to ${esc(shop.name)}”. The shop confirms the price and stock.</li></ol>
      <div class="tour-b"><button class="btn primary" type="button" data-t="wiz">Build for me</button><button class="linkish" type="button" data-t="skip">Close</button></div>`;
  }
  let at = 0;
  const clear = () => document.querySelectorAll(".tour-target").forEach((x) => x.classList.remove("tour-target"));
  const close = () => { clear(); finish(); box.remove(); };
  const paint = (): void => {
    clear();
    const c = cards[at], last = at === cards.length - 1;
    document.querySelector(c.target)?.classList.add("tour-target");
    box.innerHTML = `<div aria-live="polite"><h3>${esc(c.title)}</h3><p>${esc(c.text)}</p></div>
      <div class="tour-b">${last ? `<button class="btn primary" type="button" data-t="act">${esc(c.action!.label)}</button><button class="btn" type="button" data-t="wiz">Build for me</button>` : `<button class="btn primary" type="button" data-t="next">Next</button>`}
      <button class="linkish" type="button" data-t="skip">${last ? "Close" : "Skip"}</button><span>${at + 1} of ${cards.length}</span></div>`;
  };
  box.addEventListener("click", (e) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>("[data-t]")?.dataset.t;
    if (t === "next") { at++; paint(); box.querySelector<HTMLElement>(".primary")?.focus({ preventScroll: true }); }
    if (t === "skip") close();
    if (t === "act") { close(); cards[at].action!.run(); }
    if (t === "wiz") { close(); acts.buildForMe(); }
  });
  if (!shop) paint();
}
