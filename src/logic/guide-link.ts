/**
 * Links into "Build for me", usable from any page (this file has no imports, so a page can use it without the parts data):
 *
 *   /builder/#guide                      the first question
 *   /builder/#guide=gaming-1080          the use is known: asks for the budget
 *   /builder/#guide=gaming-1080,1000     both known: straight to the result
 *   /builder/#guide=gaming-1080,1000,wifi,quiet,small,have-gpu,have-monitor    the same, with wishes (have-: HAVE)
 *
 * The use is an id from USE_CASES (logic/wizard.ts), the budget a whole number in the page's currency. A value that is
 * missing or that we don't know is left out, and the guide asks that question instead. "#wizard" is the old name of "#guide".
 */
export const GUIDE_USES = ["gaming-1080", "gaming-1440", "gaming-4k", "streaming", "editing", "office"] as const;
export type UseCase = (typeof GUIDE_USES)[number];
/** What someone may already own: parts the build then leaves out, and things around the PC that are never in the total. */
export const HAVE_PARTS = ["gpu", "storage", "case", "psu"] as const;
export const HAVE_EXTRAS = ["monitor", "keyboard", "windows"] as const;
export const HAVE = [...HAVE_PARTS, ...HAVE_EXTRAS] as const;
export type Have = (typeof HAVE)[number];

export interface Wishes { wifi?: boolean; small?: boolean; quiet?: boolean; have?: Have[] }
export interface GuideParams { use?: UseCase; budget?: number; wishes?: Wishes }

const MAX_BUDGET = 10_000_000;

/** The parameters in "#guide=…" (a whole hash, or only the part after "="), or null when the hash isn't a guide link. An empty address isn't one. */
export function parseGuide(hash: string): GuideParams | null {
  const m = /^#?(?:.*[&#])?(?:guide|wizard)(?:=([^&]*))?(?:&|$)/.exec(hash);
  const raw = m ? m[1] ?? "" : !hash || /[#&=]/.test(hash) ? null : hash;
  if (raw === null) return null;
  let text = raw;
  try { text = decodeURIComponent(raw); } catch { /* a cut-off escape: read it as it is */ }
  const out: GuideParams = {}, wishes: Wishes = {}, have: Have[] = [];
  for (const v of text.toLowerCase().split(",").map((s) => s.trim())) {
    if ((GUIDE_USES as readonly string[]).includes(v)) out.use ??= v as UseCase;
    else if (/^\$?\d+$/.test(v)) { const n = +v.replace("$", ""); if (n > 0 && n <= MAX_BUDGET) out.budget ??= n; }
    else if (v === "wifi" || v === "small" || v === "quiet") wishes[v] = true;
    else if (v.startsWith("have-") && (HAVE as readonly string[]).includes(v.slice(5)) && !have.includes(v.slice(5) as Have)) have.push(v.slice(5) as Have);
  }
  if (have.length) wishes.have = have;
  if (Object.keys(wishes).length) out.wishes = wishes;
  return out;
}

export function guideHash(p: GuideParams = {}): string {
  const w = p.wishes ?? {};
  const v = [p.use, p.use && p.budget ? String(Math.round(p.budget)) : undefined, ...(["wifi", "small", "quiet"] as const).filter((k) => w[k]), ...(w.have ?? []).map((h) => `have-${h}`)].filter(Boolean);
  return p.use && v.length ? `#guide=${v.join(",")}` : "#guide";
}
