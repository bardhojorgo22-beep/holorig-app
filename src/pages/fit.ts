/** /fit/: pick a case and a graphics card (or cooler) and see if they fit. */
import "../styles/base.css";
import "../styles/fit.css";
import { esc, installMenu } from "../ui/dom";
import { catalog, partName } from "../logic/catalog";
import { fitInCase, type Fit } from "../logic/fit";
import type { Part } from "../logic/types";

installMenu();
const cat = catalog();
const pcSel = document.querySelector<HTMLSelectElement>("#fit-case")!, partSel = document.querySelector<HTMLSelectElement>("#fit-part")!, out = document.querySelector<HTMLElement>("#fit-out")!;
const SAY: { [k in Fit["state"]]: string } = { yes: "Yes, it fits", tight: "It fits, but check this first", no: "No, it doesn't fit", unknown: "We can't tell" };

function show(): void {
  const pc = cat.get(pcSel.value, "case") as Part<"case"> | null, part = cat.get(partSel.value) as Part<"gpu"> | Part<"cooler"> | null;
  if (!pc || !part) { out.innerHTML = ""; return; }
  const f = fitInCase(part, pc, cat), what = part.category === "gpu" ? "long" : "tall";
  const unsure = part.unverified.some((u) => /length_mm|height_mm/.test(u)) || pc.unverified.some((u) => (part.category === "gpu" ? /max_gpu_length_mm/ : /max_cooler_height_mm/).test(u));
  const room = f.size !== null && f.limit !== null ? `<p>It's ${f.size} mm ${what}. The case takes up to ${f.limit} mm, ${f.spare! >= 0 ? `which leaves ${Math.round(f.spare!)} mm` : `so it's ${Math.round(-f.spare!)} mm too ${what}`}.</p>` : "";
  out.innerHTML = `<div class="fit-answer ${f.state}"><h2>${SAY[f.state]}</h2><p class="who">${esc(partName(part))} in the ${esc(partName(pc))}</p>${room}
    ${f.state === "unknown" ? "<p>The maker doesn't give a measurement we need for this.</p>" : ""}${f.notes.length && !(f.state === "no" && room && f.notes.length === 1) ? `<ul>${f.notes.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>` : ""}
    ${unsure ? "<p>One of these measurements isn't confirmed on the maker's own page, so check it before you buy.</p>" : ""}
    <p><a class="btn" href="/parts/${esc(pc.id)}/">Everything that fits this case</a> <a class="btn primary" href="/builder/#add=${esc(part.id)}">See the part in 3D</a></p></div>`;
  history.replaceState(null, "", `?case=${pc.id}&part=${part.id}`);
}
const q = new URLSearchParams(location.search);
for (const [s, k] of [[pcSel, "case"], [partSel, "part"]] as const) {
  const v = q.get(k);
  if (v && [...s.options].some((o) => o.value === v)) s.value = v;
  s.addEventListener("change", show);
}
show();
