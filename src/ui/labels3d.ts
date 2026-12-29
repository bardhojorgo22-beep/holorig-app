/** The names around the pulled-apart PC: where each one goes, its line to the part, and its two buttons (details, change). */
import { partName } from "../logic/catalog";
import type { Category } from "../logic/types";
import { CATEGORY_INFO } from "./describe";
import { el, esc } from "./dom";
import { icon } from "./icons";
import { act, inText, partsIn, S, severityFor } from "./state";

const labelEls = new Map<Category, HTMLElement>();
type Rect = { x: number; y: number; w: number; h: number };
const hits = (a: Rect, b: Rect, pad = 4) => a.x < b.x + b.w + pad && b.x < a.x + a.w + pad && a.y < b.y + b.h + pad && b.y < a.y + a.h + pad;
/** Last chosen offset per label: tried first next frame, so labels don't hop around while the PC turns. */
const labelOffset = new Map<Category, [number, number]>();
let leaderSvg: SVGSVGElement | null = null;
let labelsHidden = false;
type Spot = { cat: Category; x: number; y: number; visible: boolean };
/** Where the parts were in the last frame, and in a stage of what size. */
let last: { items: Spot[]; amount: number; W: number; H: number } | null = null;
addEventListener("resize", () => {
  for (const e of labelEls.values()) delete e.dataset.w;
  blockedAt = 0;
  // on a slow computer the next frame can take a second, and until then labels would sit outside a smaller stage
  const host = document.querySelector<HTMLElement>("#labels");
  if (labelsHidden || !last?.W || !last.H || !host) return;
  const fx = host.clientWidth / last.W, fy = host.clientHeight / last.H;
  updateLabels(last.items.map((i) => ({ ...i, x: i.x * fx, y: i.y * fy })), last.amount);
});
let blockedCache: Rect[] = [];
let blockedAt = 0;

/** Which side of the PC a label is on, kept while its part is near the middle so it doesn't flip back and forth. */
const labelSide = new Map<Category, -1 | 1>();

/**
 * Wide stages: a column of labels on each side of the pulled-apart PC, with a line to each part, so no label covers a
 * part. Null when there isn't room for that (zoomed in, a low window): then each label looks for a spot near its part.
 */
function besideThePc(items: { cat: Category; x: number; y: number; visible: boolean }[], W: number, H: number, M: number, blocked: Rect[]): Map<Category, Rect> | null {
  const vis = items.filter((i) => i.visible && i.x > 0 && i.x < W && i.y > 0 && i.y < H);
  if (vis.length < 2 || vis.length < items.length) return null;
  const top = Math.max(M, ...blocked.filter((b) => b.y + b.h < H / 2).map((b) => b.y + b.h + 8));
  const end = Math.min(H - M, ...blocked.filter((b) => b.y > H / 2).map((b) => b.y - 8));
  const xs = vis.map((i) => i.x), x0 = Math.min(...xs), x1 = Math.max(...xs), mid = (x0 + x1) / 2;
  const pad = Math.max(56, (x1 - x0) * 0.17), out = new Map<Category, Rect>();
  for (const i of vis) if (Math.abs(i.x - mid) > 24 || !labelSide.has(i.cat)) labelSide.set(i.cat, i.x < mid ? -1 : 1);
  for (const side of [-1, 1] as const) {
    const col = vis.filter((i) => labelSide.get(i.cat) === side).sort((a, b) => a.y - b.y);
    const size = (c: Category) => ({ w: +labelEls.get(c)!.dataset.w!, h: +labelEls.get(c)!.dataset.hh! });
    let y = top;
    const rows = col.map((i) => { const { w, h } = size(i.cat); const r = { x: side < 0 ? Math.max(M, x0 - pad - w) : Math.min(W - M - w, x1 + pad), y: Math.max(y, i.y - h / 2), w, h }; y = r.y + h + 8; return r; });
    let floor = end;
    for (const r of [...rows].reverse()) { r.y = Math.min(r.y, floor - r.h); floor = r.y - 8; }
    if (rows.length && rows[0].y < top) return null;
    col.forEach((i, k) => out.set(i.cat, rows[k]));
  }
  const all = [...out.values()];
  return all.some((a, k) => all.slice(k + 1).some((b) => hits(a, b)) || blocked.some((b) => hits(a, b, 2))) ? null : out;
}

/**
 * Explode labels, laid out so they never overlap each other, the stage buttons or the edges, at any angle or size.
 * Each label tries spots around its part (closest first, the last frame's spot before the others); a label that
 * sits away from its part gets a leader line to a dot on the part. Narrow stages use short labels (category only).
 * A label that finds no free spot is hidden rather than drawn on top of another.
 */
export function updateLabels(items: Spot[], amount: number): void {
  const host = document.querySelector<HTMLElement>("#labels")!;
  const on = amount > 0.6;
  // assembled: hide once, then do nothing per frame (no layout reads while the PC just spins)
  if (!on && labelsHidden) return;
  labelsHidden = !on;
  const W = host.clientWidth, H = host.clientHeight;
  last = on ? { items, amount, W, H } : null;
  const compact = W < 1100, columns = W >= 640; // names only where there is room beside the PC
  host.classList.toggle("compact", compact);
  if (!leaderSvg) {
    leaderSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    leaderSvg.classList.add("leaders");
    leaderSvg.setAttribute("aria-hidden", "true");
    host.prepend(leaderSvg);
  }
  // keep clear of the controls drawn over the stage. Measured at most every 250 ms: reading layout every frame
  // forced a style + layout pass per frame while the exploded PC turned (~6 fps on an Iris Xe)
  const now = performance.now();
  if (on && now - blockedAt > 250) {
    blockedAt = now;
    const hr = host.getBoundingClientRect();
    blockedCache = [];
    for (const sel of ["#status-pill", ".stage-tools", ".stage-foot", "#spec-card:not(.hidden)", "#stage-hint", "#next-part", "#moods", "#case-color", "#look"]) {
      const o = document.querySelector<HTMLElement>(sel);
      if (!o || o.offsetParent === null || getComputedStyle(o).opacity === "0") continue;
      const r = o.getBoundingClientRect();
      if (r.width && r.height) blockedCache.push({ x: r.left - hr.left, y: r.top - hr.top, w: r.width, h: r.height });
    }
  }
  const blocked = on ? blockedCache : [];
  const seen = new Set<Category>();
  const placed: Rect[] = [];
  const lines: string[] = [];
  const M = 6; // margin from the stage edges
  // parts inside the case first (they're the ones people look for), the case last; then top to bottom
  const order = [...items].sort((a, b) => (a.cat === "case" ? 1 : 0) - (b.cat === "case" ? 1 : 0) || a.y - b.y);
  // measure first (sizes are cached), then find each label its place
  const inPc = order.filter((it) => partsIn(it.cat).length);
  let sides: Map<Category, Rect> | null = null;
  const arrows = columns || matchMedia("(pointer: fine)").matches;
  for (const it of inPc) {
    seen.add(it.cat);
    let e = labelEls.get(it.cat);
    if (!e) {
      e = el("div", "label3d");
      // the arrows go straight to the other choices, the rest of the label opens the part's details
      e.addEventListener("click", (x) => ((x.target as HTMLElement).closest(".sw") ? act.openPicker(it.cat) : act.showCard(it.cat)));
      host.appendChild(e);
      labelEls.set(it.cat, e);
    }
    const p = partsIn(it.cat)[0]?.part;
    const sev = severityFor(it.cat);
    const label = CATEGORY_INFO[it.cat].label;
    const html = `<button type="button" class="l-main"><b>${esc(label)}</b>${compact ? "" : `<span>${p ? esc(partName(p)) : ""}</span>`}</button>${!arrows ? "" : `<button type="button" class="sw" title="Change ${esc(inText(label))}" aria-label="Change ${esc(inText(label))}">${icon("swap")}</button>`}`;
    if (e.dataset.h !== html) { e.innerHTML = html; e.dataset.h = html; delete e.dataset.w; }
    const cls = `label3d${it.cat === S.selected ? " sel" : ""}${sev === "error" ? " err" : sev === "warning" ? " warn" : ""}`;
    if (e.className !== cls) e.className = cls;
    // a shop page translates the label just after it's written: measure again when its text has changed
    const txt = e.textContent ?? "";
    if (!e.dataset.w || e.dataset.t !== txt) { e.dataset.t = txt; e.dataset.w = String(e.offsetWidth || 160); e.dataset.hh = String(e.offsetHeight || 40); }
  }
  if (on && columns) sides = besideThePc(inPc, W, H, M, blocked);
  for (const it of inPc) {
    const e = labelEls.get(it.cat)!, sev = severityFor(it.cat);
    const w = +e.dataset.w!, h = +e.dataset.hh!;
    let best: Rect | null = sides?.get(it.cat) ?? null;
    if (!sides && on && it.visible && it.x > -w && it.x < W + w && it.y > -h && it.y < H + h) {
      // candidate offsets of the label's top-left from the anchor: above (default), below, the sides, then further out
      const gap = 14, cands: [number, number][] = [];
      const prev = labelOffset.get(it.cat);
      if (prev) cands.push(prev);
      for (let ring = 0; ring < 7; ring++) {
        const d = ring * (h + 6);
        cands.push([-w / 2, -h - gap - d], [-w / 2, gap + d]);
        for (const side of [1, -1]) {
          const x = side > 0 ? gap + 4 : -w - gap - 4;
          cands.push([x, -h / 2 - d], [x, -h / 2 + d]);
          cands.push([x + side * (w / 2), -h - gap - d], [x + side * (w / 2), gap + d]);
        }
      }
      for (const [dx, dy] of cands) {
        const r: Rect = { x: it.x + dx, y: it.y + dy, w, h };
        if (r.x < M || r.y < M || r.x + w > W - M || r.y + h > H - M) continue;
        if (placed.some((q) => hits(q, r)) || blocked.some((q) => hits(q, r, 2))) continue;
        best = r;
        labelOffset.set(it.cat, [dx, dy]);
        break;
      }
    }
    if (best) {
      placed.push(best);
      e.style.transform = `translate(${Math.round(best.x)}px, ${Math.round(best.y)}px)`;
      e.style.opacity = "1";
      e.style.visibility = "visible";
      e.style.pointerEvents = "auto";
      e.dataset.shown = "1";
      // leader: from the nearest point of the label's box to the part
      const lx = Math.max(best.x, Math.min(it.x, best.x + w)), ly = Math.max(best.y, Math.min(it.y, best.y + h));
      const cls2 = sev === "error" ? "err" : sev === "warning" ? "warn" : "";
      lines.push(`<line class="${cls2}" x1="${lx.toFixed(1)}" y1="${ly.toFixed(1)}" x2="${it.x.toFixed(1)}" y2="${it.y.toFixed(1)}"/><circle class="${cls2}" cx="${it.x.toFixed(1)}" cy="${it.y.toFixed(1)}" r="3"/>`);
    } else {
      e.style.opacity = "0";
      e.style.visibility = "hidden";
      e.style.pointerEvents = "none";
      delete e.dataset.shown;
      if (!on) labelOffset.delete(it.cat);
    }
  }
  for (const [c, e] of labelEls) if (!seen.has(c)) { e.style.opacity = "0"; e.style.visibility = "hidden"; e.style.pointerEvents = "none"; delete e.dataset.shown; }
  leaderSvg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  leaderSvg.style.opacity = on ? "1" : "0";
  const svgHtml = lines.join("");
  if (leaderSvg.dataset.h !== svgHtml) { leaderSvg.innerHTML = svgHtml; leaderSvg.dataset.h = svgHtml; }
}
