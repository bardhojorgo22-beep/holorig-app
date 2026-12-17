/** Home: the PC on a turntable, then what HoloRig does. The 3D loads after the page is usable. */
import "../styles/base.css";
import "../styles/home.css";
import { catalog, resolve } from "../logic/catalog";
import { getPreset, PRESETS, STARTER_PRESET } from "../logic/presets";
import { defaultPriceProvider, formatMoney, priceBuild } from "../logic/prices";
import { installMenu, installRipple, esc, webglAvailable, startWhenIdle } from "../ui/dom";

const cat = catalog();
const LOW = new URLSearchParams(location.search).get("low") === "1";
if (LOW) document.body.classList.add("low");
installMenu();
installRipple();

// preset cards with live totals from our data
const grid = document.getElementById("presets-grid")!;
for (const p of PRESETS) {
  const sum = priceBuild(resolve(p.build, cat), defaultPriceProvider);
  const rb = resolve(p.build, cat);
  const a = document.createElement("a");
  a.className = "preset-card glass";
  a.href = `/builder/#preset=${p.id}`;
  a.innerHTML = `<span class="pn">${esc(p.label)}</span><span class="pb">${esc(p.blurb)}</span>
    <span class="pk">${esc([rb.cpu?.model, rb.gpu?.model].filter(Boolean).join(" · "))}</span>
    <span class="pp">${formatMoney(sum.total)}${sum.unpricedCount ? "<small style='font-size:13px'>*</small>" : ""}</span>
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
    const { View3D } = await import("../scene/view3d");
    const view = new View3D({ host, low: LOW, hero: true, base: import.meta.env.BASE_URL, pinQuality: new URLSearchParams(location.search).get("q") === "high" });
    await view.load(resolve(getPreset(STARTER_PRESET)!.build, cat));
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
