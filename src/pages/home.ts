/** Home: the PC on a turntable, then what HoloRig does. The 3D loads after the page is usable. */
import "../styles/base.css";
import "../styles/home.css";
import { catalog, resolve } from "../logic/catalog";
import { availablePresets, presetNote, starterBuild } from "../logic/presets";
import { defaultPriceProvider, priceBuild, totalText } from "../logic/prices";
import { litePack, wantsLite } from "../scene/lite";
import { installMenu, installRipple, esc, softwareGl, webglAvailable, startWhenIdle } from "../ui/dom";

const cat = catalog();
const LOW = new URLSearchParams(location.search).get("low") === "1";
if (LOW) document.body.classList.add("low");
installMenu();
installRipple();

// preset cards with live totals from our data
const grid = document.getElementById("presets-grid")!;
// only presets that are complete and fully priced today (src/logic/presets.ts)
for (const { preset: p, build } of availablePresets(cat)) {
  const rb = resolve(build, cat);
  const sum = priceBuild(rb, defaultPriceProvider);
  const a = document.createElement("a");
  a.className = "preset-card glass";
  a.href = `/builder/#preset=${p.id}`;
  const note = presetNote(build, cat);
  a.innerHTML = `<span class="pn">${esc(p.label)}</span><span class="pb">${esc(p.blurb)}</span>${note ? `<span class="pnote">${esc(note)}</span>` : ""}
    <span class="pk">${esc([rb.cpu?.model, rb.gpu?.model].filter(Boolean).join(" · "))}</span>
    <span class="pp">${esc(totalText(sum.total, sum.unpricedCount))}</span>
    <span class="go">Open in builder →</span>`;
  grid.appendChild(a);
}

async function hero(): Promise<void> {
  const host = document.getElementById("hero-canvas")!;
  const sk = document.getElementById("hero-skeleton")!;
  if (!webglAvailable()) {
    sk.remove();
    document.body.dataset.ready = "1";
    return;
  }
  try {
    if (wantsLite()) void litePack(import.meta.env.BASE_URL); // starts with the 3D code, not after it
    const { View3D } = await import("../scene/view3d");
    const soft = softwareGl && !new URLSearchParams(location.search).has("low"); // no graphics chip: a still picture that costs little
    if (soft) document.body.classList.add("low");
    const view = new View3D({ host, low: LOW || soft, soft, hero: true, base: import.meta.env.BASE_URL, pinQuality: new URLSearchParams(location.search).get("q") === "high" });
    await view.load(resolve(starterBuild(cat), cat));
    sk.classList.add("done");
    (window as unknown as Record<string, unknown>).holorig = { view };
    document.body.dataset.ready = "1";
  } catch (e) {
    console.error(e);
    sk.remove();
    document.body.dataset.ready = "1";
  }
}
// the page (list, prices, checks) paints first; three.js and the models load once the browser is idle
startWhenIdle(hero);
