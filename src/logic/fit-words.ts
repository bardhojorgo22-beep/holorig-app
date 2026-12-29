/**
 * "Does it fit?" in words and as a drawing, for the two fit pages. The page is written with these at build time and its
 * script uses the same ones for every other pair, so both always say the same. The verdict comes from the builder's own
 * checker (scripts/content/fit-pages.ts), never from here. Pure, and no imports, so the page downloads no parts data.
 */
export type FitKind = "card" | "cooler";
/** y fits, t fits but tight, l too long (or too tall for a cooler), n doesn't fit for another reason, u can't tell. */
export type FitCode = "y" | "t" | "l" | "n" | "u";
export interface FitPair {
  kind: FitKind; code: FitCode;
  part: string; case: string;
  /** Length of the card or height of the cooler; null for a liquid cooler or when the maker doesn't say. */
  mm: number | null;
  /** What the case takes. */
  max: number | null;
  /** The checker's own words, where numbers alone don't explain it. */
  note?: string;
}

const n = (v: number) => String(+v.toFixed(1));
export const HEAD: Record<FitCode, string> = { y: "Yes, it fits.", t: "It fits, but it's tight.", l: "No, it doesn't fit.", n: "No, it doesn't fit.", u: "We can't tell." };

export function fitWords(p: FitPair): [string, string] {
  const what = p.kind === "card" ? ["card", "long"] : ["cooler", "tall"], out: string[] = [];
  if (p.mm !== null && p.max !== null) {
    const spare = +(p.max - p.mm).toFixed(1);
    out.push(`The ${what[0]} is ${n(p.mm)} mm ${what[1]} and the case takes ${what[0]}s up to ${n(p.max)} mm. ${spare < 0 ? `That's ${n(-spare)} mm too much.` : spare === 0 ? "That's exactly the limit." : p.code === "n" ? "" : `That leaves ${n(spare)} mm.`}`.trim());
  }
  if (p.note) out.push(p.note);
  if (p.code === "t" && p.kind === "card") out.push("The power cable also needs room, so a shorter card or a roomier case is easier to build in.");
  if (p.code === "u" && !p.note) out.push("The maker doesn't publish the size. Measure it, or ask the shop.");
  return [HEAD[p.code], out.join(" ")];
}

const W = 380, L = 16;
const f = (v: number) => +v.toFixed(1);
/** Inner SVG, 380 x 176, to scale: the room in the case as an outline, the part inside it. "" without both numbers. */
export function fitDrawing(p: FitPair): string {
  if (p.mm === null || p.max === null) return "";
  const card = p.kind === "card", k = (W - 2 * L - 6) / (card ? 545 : 200), room = p.max * k, len = p.mm * k, over = Math.max(0, len - room), top = 42, h = card ? 64 : 92, y = top + (card ? 14 : 6);
  const inside = len - over, spare = +(p.max - p.mm).toFixed(1), end = L + room;
  const t = (x: number, yy: number, s: string, c: string, a = "start") => `<text x="${f(x)}" y="${f(yy)}" class="${c}" text-anchor="${a}">${s}</text>`;
  const fins = card
    ? [0.17, 0.5, 0.83].slice(0, len > 170 ? 3 : 2).map((v) => { const r = h * 0.36, x = L + 8 + (len - 16) * (len > 170 ? v : v * 1.5); return `<circle cx="${f(x)}" cy="${f(y + h / 2)}" r="${f(r)}" class="dw-part2"/>`; }).join("")
    : Array.from({ length: Math.max(2, Math.floor((len - 26) / 7)) }, (_, i) => `<path d="M${f(L + 24 + i * 7)} ${f(y + 6)}v${h - 12}" class="dw-part2"/>`).join("");
  return `${t(L, 16, `Room in the case: ${n(p.max)} mm`, "dw-n")}
    <rect x="${L}" y="${top - 14}" width="${f(room)}" height="${card ? 100 : 118}" class="dw-ghost"/>
    <rect x="${L - 4}" y="${top - 14}" width="4" height="${card ? 100 : 118}" class="dw-metal"/>
    <rect x="${f(end)}" y="${top - 14}" width="4" height="${card ? 100 : 118}" class="dw-metal"/>
    <rect x="${L}" y="${y}" width="${f(inside)}" height="${h}" rx="3" class="dw-part"/>${over ? `<rect x="${f(end)}" y="${y}" width="${f(over)}" height="${h}" class="dw-over"/>` : ""}${fins}
    <path d="M${L} ${top + 100 + (card ? 0 : 18)}h${f(len)}m0 -4v8M${L} ${top + 96 + (card ? 0 : 18)}v8" class="dw-dim"/>
    ${t(L, top + 118 + (card ? 0 : 18), `${card ? "Card" : "Cooler"}: ${n(p.mm)} mm`, "dw-n")}
    ${t(W - L, top + 118 + (card ? 0 : 18), spare < 0 ? `${n(-spare)} mm too ${card ? "long" : "tall"}` : `${n(spare)} mm spare`, spare < 0 ? "dw-bad" : "dw-good", "end")}`;
}
export const fitHeight = (kind: FitKind): number => (kind === "card" ? 168 : 186);

/** What the page's script needs for every pair: one letter per case for each part, and the notes by number. */
export interface FitData { kind: FitKind; codes: string[]; notes: string[]; at: Record<string, number> }
