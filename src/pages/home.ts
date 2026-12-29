/**
 * Home: ask what the PC is for and what it may cost, and go straight to the answer in the builder. The page itself is
 * complete without this script. Nothing big is downloaded for the questions: what a budget gets is in the page
 * (scripts/content/home.ts). The 3D PC comes after everything else, over a picture of the same PC (home-3d.ts).
 */
import "../styles/base.css";
import "../styles/home.css";
import { guideHash, type UseCase } from "../logic/guide-link";
import { slowNet } from "../scene/lite";
import { installMenu, installRipple, startWhenIdle, webglAvailable } from "../ui/dom";

const q = new URLSearchParams(location.search);
if (q.get("low") === "1") document.body.classList.add("low");
installMenu();
installRipple();

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
/** Per use: [total, last day its prices count, what it does, what's in it], cheapest first. */
type Row = [number, string, string, string];
const budgets = JSON.parse($("budgets").textContent!) as Record<UseCase, Row[]>;
const today = (() => { const d = new Date().toISOString().slice(0, 10), t = q.get("today") ?? ""; return /^\d{4}-\d\d-\d\d$/.test(t) && t > d ? t : d; })();
const usd = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;

const form = $<HTMLFormElement>("ask"), range = $<HTMLInputElement>("ask-usd"), got = $("ask-got"), go = $<HTMLAnchorElement>("ask-go");
function answer(): void {
  const f = new FormData(form), kind = f.get("use") as string, use = (kind === "games" ? f.get("screen") : kind) as UseCase, budget = +range.value;
  $("ask-screen").hidden = kind !== "games";
  $("ask-amt").textContent = usd(budget);
  range.setAttribute("aria-valuetext", usd(budget));
  go.href = `/builder/${guideHash({ use, budget })}`;
  const live = (budgets[use] ?? []).filter((r) => r[1] >= today), best = live.filter((r) => r[0] <= budget).at(-1);
  got.hidden = !live.length; // every price has run out: say nothing about money
  got.innerHTML = best ? `<b>${best[2]}.</b> For example: ${best[3]}, for ${usd(best[0])}.` : live.length ? `<b>That's a bit too little.</b> A PC for this starts at ${usd(live[0][0])}.` : "";
}
form.addEventListener("input", answer);
form.addEventListener("submit", (e) => { e.preventDefault(); location.href = go.href; });
answer(); // the browser may have kept earlier answers

// ------------------------------------------------------------------ the 3D PC
const skeleton = $("hero-skeleton"), spin = $("hero-spin");
const load3d = async () => {
  spin.hidden = true;
  try {
    const { hero } = await import("./home-3d");
    await hero($("hero-canvas"));
    skeleton.classList.add("done");
  } catch (e) {
    console.error(e); // the picture stays
  }
  document.body.dataset.ready = "1";
};
startWhenIdle(() => {
  if (!webglAvailable()) { document.body.dataset.ready = "1"; return; } // the picture is all this browser can show
  if (!slowNet()) return void load3d();
  spin.hidden = false; // data saver or a slow connection: only if you want it
  spin.addEventListener("click", () => void load3d());
  document.body.dataset.ready = "1";
});
