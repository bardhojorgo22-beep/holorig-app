/** Two or three parts next to each other: price, whether each fits this build, and every spec, with the differences first. */
import { partName } from "../logic/catalog";
import { formatDate, formatMoney, inStock, NO_PRICE, shownPrice } from "../logic/prices";
import { speedOf } from "../logic/speed";
import type { Category, Part } from "../logic/types";
import { specLines } from "./describe";
import { closeDialog, dialog, esc, term } from "./dom";
import { icon } from "./icons";
import type { Fit } from "./picker";
import { MANY } from "./state";

/** Rows of the table: every spec any of them has, in the order of the first. `same` = nothing to choose between here. */
export function compareRows(parts: Part[]): { label: string; term?: string; values: string[]; same: boolean }[] {
  const lines = parts.map(specLines), labels: { label: string; term?: string }[] = [];
  // whole paragraphs from the makers' pages: they are on the part's own page, a table is no place for them
  const long = ["BIOS note", "Lane sharing"];
  for (const l of lines) for (const r of l) if (!long.includes(r.label) && !labels.some((x) => x.label === r.label)) labels.push({ label: r.label, term: r.term });
  return labels.map((r) => { const values = lines.map((l) => l.find((x) => x.label === r.label)?.value ?? "Not stated"); return { ...r, values, same: new Set(values).size === 1 }; });
}

export function compareParts(c: Category, parts: Part[], fit: (p: Part) => Fit, choose: (p: Part) => void): void {
  const rows = compareRows(parts), cell = (html: string) => `<td>${html}</td>`, speeds = parts.map((p) => speedOf(p)?.short ?? "");
  const badge = (f: Fit) => (f.sev === "error" ? `<span class="chip err">${f.likely ? "Probably won't fit" : "Won't fit"}</span> <small>${esc(f.why)}</small>` : f.sev === "warning" ? `<span class="chip warn">Heads-up</span> <small>${esc(f.why)}</small>` : `<span class="chip ok">Fits</span>`);
  const tr = (r: ReturnType<typeof compareRows>[number]) => `<tr><th scope="row">${term(r.label, r.term, true)}</th>${r.values.map((v) => cell(esc(v))).join("")}</tr>`;
  const d = dialog(`<h2 tabindex="-1" autofocus>Compare ${MANY[c]}</h2>
    <table class="cmp parts"><thead><tr><td></td>${parts.map((p) => `<th scope="col">${esc(partName(p))}</th>`).join("")}</tr></thead><tbody>
      <tr><th scope="row">Price</th>${parts.map((p) => { const v = shownPrice(p); return cell(v === null ? NO_PRICE : `<b class="price">${formatMoney(v)}</b> <small>${esc(formatDate(p.price_checked!))}${inStock(p) ? "" : ", out of stock"}</small>`); }).join("")}</tr>
      <tr><th scope="row">In this build</th>${parts.map((p) => cell(badge(fit(p)))).join("")}</tr>
      ${speeds.some(Boolean) ? `<tr><th scope="row">In games</th>${speeds.map((s) => cell(s ? esc(s) : "Not tested")).join("")}</tr>` : ""}
      ${rows.filter((r) => !r.same).map(tr).join("")}
      ${rows.some((r) => r.same) ? `<tr class="split"><th colspan="${parts.length + 1}" scope="colgroup">The same on all of them</th></tr>${rows.filter((r) => r.same).map(tr).join("")}` : ""}
      <tr class="acts"><td></td>${parts.map((p, i) => cell(`<button class="btn small primary" type="button" data-pick="${i}" aria-label="Pick ${esc(partName(p))}">Pick</button>`)).join("")}</tr>
    </tbody></table>
    <div class="row-btns"><button class="btn close" type="button">${icon("back")} Back to the list</button></div>`, "wide");
  d.querySelectorAll<HTMLButtonElement>("[data-pick]").forEach((b) => b.addEventListener("click", () => { closeDialog(); choose(parts[+b.dataset.pick!]); }));
}
