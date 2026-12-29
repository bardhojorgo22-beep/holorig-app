/**
 * The first card a new visitor sees, at the top of the parts list: the guided "Build for me", choosing every part
 * yourself, or just looking around. It sits in the page, not over it. Loading a build, or closing it, puts it away for
 * good; "Show me around" brings it back with how the page works.
 */
import { currentShop } from "../logic/shop";
import { el, esc } from "./dom";

const KEY = "holorig.tour";
const seen = (): boolean => { try { return localStorage.getItem(KEY) === "done"; } catch { return true; } };
const finish = (): void => { try { localStorage.setItem(KEY, "done"); } catch { /* private mode: it shows again next time */ } };

export interface TourActs { buildForMe(): void; empty(): void; watch(): void }

/** Put the card away and don't show it again by itself. */
export function endTour(): void {
  const box = document.querySelector<HTMLElement>("#tour");
  if (!box) return;
  finish();
  const had = box.contains(document.activeElement);
  box.remove();
  if (had) document.querySelector<HTMLElement>("#part-list .name")?.focus({ preventScroll: true });
}

export function startTour(acts: TourActs, force = false): void {
  if (!force && seen()) return;
  document.querySelector("#tour")?.remove();
  const box = el("section", "tour"), shop = currentShop();
  box.id = "tour";
  box.setAttribute("aria-labelledby", "tour-h");
  const how = shop
    ? `<ol><li>Tap a part to change it.</li><li>The green light means everything fits.</li><li>Press “Send to ${esc(shop.name)}”. The shop confirms the price and stock.</li></ol>`
    : "<ol><li>Tap a part to change it.</li><li>The line above the parts says if everything fits.</li><li>If something doesn't, we say why and offer to fix it. You can't break anything.</li></ol>";
  box.innerHTML = force || shop
    ? `<h2 id="tour-h">How it works</h2>${how}
      <div class="tour-b"><button class="btn primary" type="button" data-t="wiz">Build for me</button><button class="btn" type="button" data-t="watch">Watch it get built</button><button class="linkish" type="button" data-t="skip">Close</button></div>`
    : `<h2 id="tour-h">New to this? Start here.</h2><p>Tell us your budget and what you'll do with it. We pick eight parts that fit together and say why.</p>
      <div class="tour-b"><button class="btn primary" type="button" data-t="wiz">Build for me</button><button class="btn" type="button" data-t="empty">Choose every part myself</button><button class="linkish" type="button" data-t="skip">Just look around</button></div>`;
  document.querySelector(".side-scroll")!.prepend(box);
  box.addEventListener("click", (e) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>("[data-t]")?.dataset.t;
    if (!t) return;
    if (t !== "wiz") endTour(); // the guide can be closed without choosing: the card stays until a build is loaded
    if (t === "wiz") acts.buildForMe();
    if (t === "empty") acts.empty();
    if (t === "watch") acts.watch();
  });
  if (force) box.querySelector<HTMLElement>(".primary")!.focus({ preventScroll: true });
}
