/**
 * "Watch it get built": plays your exact PC going together, one part at a time, with one plain sentence per step.
 * It takes the place of the 3D view's own buttons while it runs, so nothing sits on top of the PC.
 */
import type { ResolvedBuild } from "../logic/catalog";
import type { Category } from "../logic/types";
import { buildSteps, type Step } from "../logic/steps";
import type { View3D } from "../scene/view3d";
import { currentShop } from "../logic/shop";
import { icon } from "./icons";
import { announce, el, esc, sfx, stacked } from "./dom";
import { closeLayer, openLayer } from "./layers";

let stop: (() => void) | null = null;
export const assembling = (): boolean => stop !== null;
export function stopAssembly(): void {
  stop?.();
}

export function startAssembly(view: View3D, rb: ResolvedBuild, onStop: () => void): void {
  stopAssembly();
  const steps: Step[] = buildSteps(rb);
  const stage = document.querySelector<HTMLElement>(".stage")!;
  const opener = document.activeElement as HTMLElement | null;
  const box = el("div", "assembly");
  box.setAttribute("role", "region");
  box.setAttribute("aria-label", "Step-by-step build");
  stage.classList.add("assembling");
  stage.appendChild(box);
  const all = steps.flatMap((x) => (x.category ? [x.category] : []));
  let at = -1, playing = true, timer = 0, tallest = 0;

  const go = (n: number, animate = true): void => {
    clearTimeout(timer);
    at = Math.max(0, Math.min(steps.length - 1, n));
    const s = steps[at];
    const last = at === steps.length - 1;
    view.setStaged(last ? null : s.category ? all.slice(0, all.indexOf(s.category) + 1) : all, animate);
    view.closeUp(s.category === "storage");
    view.setPower(last);
    if (last) { sfx("SwapWhoosh"); playing = false; }
    // long enough to read the step at an easy pace, and never shorter than the animation
    const words = `${s.title} ${s.text} ${s.watch}`.split(/\s+/).length;
    if (playing) timer = window.setTimeout(() => go(at + 1), Math.max(3500, words * 270));
    paint();
    announce(`Step ${at + 1} of ${steps.length}.`, s.title, s.text, s.watch ?? "");
  };
  const paint = (): void => {
    const s = steps[at], last = at === steps.length - 1;
    const focused = (document.activeElement as HTMLElement | null)?.dataset?.a;
    box.innerHTML = `<div class="as-bar" aria-hidden="true">${steps.map((_, i) => `<i class="${i <= at ? "on" : ""}"></i>`).join("")}</div>
      <div class="as-text"><h3><span>Step ${at + 1} of ${steps.length}.</span> ${esc(s.title)}</h3><p>${esc(s.text)}</p>${s.watch ? `<p class="as-watch">${esc(s.watch)}</p>` : ""}${s.more && !currentShop() ? `<p class="as-more">${s.more.map(([page, says]) => `<a href="/guides/${page}/" target="_blank" rel="noopener">${esc(says)}</a>`).join("")}</p>` : ""}</div>
      <div class="as-btns"><button class="btn" type="button" data-a="back" ${at === 0 ? "disabled" : ""}>Back</button>
        ${last ? `<button class="btn" type="button" data-a="again">Watch again</button><button class="btn primary" type="button" data-a="close">Done</button>`
          : `<button class="btn" type="button" data-a="play">${playing ? "Pause" : "Play"}</button><button class="btn primary" type="button" data-a="next">Next</button><button class="btn ghost as-x" type="button" data-a="close" aria-label="Leave the step-by-step build">${icon("close")}</button>`}</div>`;
    // phones: the PC gets the room above the card. Only ever smaller, so it doesn't jump from step to step
    const h = Math.ceil(box.getBoundingClientRect().height); // offsetHeight rounds down too
    if (h > tallest) stage.style.setProperty("--as-h", `${(tallest = h)}px`);
    if (focused) (box.querySelector<HTMLElement>(`[data-a="${focused}"]:not([disabled])`) ?? box.querySelector<HTMLElement>(".primary"))!.focus({ preventScroll: true });
  };
  box.addEventListener("click", (e) => {
    const a = (e.target as HTMLElement).closest<HTMLElement>("[data-a]")?.dataset.a;
    if (a === "close") return stop?.();
    if (a === "play") { playing = !playing; if (playing) return go(at + 1); clearTimeout(timer); return paint(); }
    if (a === "again") { playing = true; return begin(); }
    if (a === "next" || a === "back") { playing = false; go(at + (a === "next" ? 1 : -1)); }
  });
  const onKey = (e: KeyboardEvent): void => {
    if ((e.target as HTMLElement).closest("input, textarea, select, .dialog, .picker")) return;
    if (e.key === "ArrowRight") { playing = false; go(at + 1); }
    if (e.key === "ArrowLeft") { playing = false; go(at - 1); }
  };
  document.addEventListener("keydown", onKey);
  const begin = (): void => {
    view.setPower(false);
    view.setStaged([], false);
    go(0);
  };
  stop = () => {
    stop = null;
    closeLayer("assembly");
    clearTimeout(timer);
    document.removeEventListener("keydown", onKey);
    box.remove();
    stage.classList.remove("assembling");
    view.setStaged(null, false);
    view.closeUp(false);
    view.setPower(true);
    onStop();
    opener?.focus({ preventScroll: true });
  };
  view.explodeTo(0);
  view.resetView();
  // phones: the 3D view is at the top of the page
  if (stacked()) window.scrollTo({ top: 0 });
  openLayer("assembly", () => stop?.());
  begin();
  box.querySelector<HTMLElement>(".primary")?.focus({ preventScroll: true });
}

export type { Category };
