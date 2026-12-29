/**
 * Sharing: the build lives in the URL hash (#s=..., older links #b=...), so links work with no server and the build
 * never reaches any server log. Links are kept working for ever (e2e/share-v1.json, tests/links.test.ts).
 * Format (v1): fields joined by "~", base64url-encoded:
 *   1 ~ cpu ~ cooler ~ motherboard ~ ram*qty ~ gpu ~ storage1,storage2 ~ psu ~ case ~ fan*qty
 * Unknown ids are dropped on decode, so old links degrade gracefully when the catalog changes.
 */
import type { Build, Category } from "./types";
import { emptyBuild, MAX_FAN_PACKS, MAX_RAM_KITS, MAX_STORAGE } from "./types";
import type { Catalog } from "./catalog";
import { resolve, partName } from "./catalog";
import type { Evaluation } from "./compat";
import type { PriceProvider } from "./prices";
import { formatDate, formatMoney, lastSeenText, NO_PRICE, priceBasis, priceBuild, wholeTotal } from "./prices";

const VERSION = "1";

function b64urlEncode(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function b64urlDecode(s: string): string | null {
  try {
    const pad = s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4);
    const bin = atob(pad);
    return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
  } catch {
    return null;
  }
}

const clampQty = (n: number, max: number) => Math.min(max, Math.max(1, Number.isFinite(n) ? Math.floor(n) : 1));

export function encodeBuild(b: Build): string {
  const qty = (x: { id: string; qty: number } | null) => (x ? `${x.id}*${x.qty}` : "");
  const f = [VERSION, b.cpu ?? "", b.cooler ?? "", b.motherboard ?? "", qty(b.ram), b.gpu ?? "", b.storage.join(","), b.psu ?? "", b.case ?? "", qty(b.fan)];
  return b64urlEncode(f.join("~"));
}

export function decodeBuild(code: string, cat?: Catalog): Build | null {
  const raw = b64urlDecode(code.trim());
  if (!raw) return null;
  const f = raw.split("~");
  if (f[0] !== VERSION || f.length !== 10) return null;
  const ok = (id: string, c: Parameters<Catalog["get"]>[1]) => (id && (!cat || cat.get(id, c)) ? id : null);
  const qty = (s: string, c: "ram" | "fan", max: number) => {
    if (!s) return null;
    const [id, n] = s.split("*");
    return ok(id, c) ? { id, qty: clampQty(+n, max) } : null;
  };
  const b = emptyBuild();
  b.cpu = ok(f[1], "cpu");
  b.cooler = ok(f[2], "cooler");
  b.motherboard = ok(f[3], "motherboard");
  b.ram = qty(f[4], "ram", MAX_RAM_KITS);
  b.gpu = ok(f[5], "gpu");
  b.storage = f[6] ? f[6].split(",").filter((id) => ok(id, "storage")).slice(0, MAX_STORAGE) : [];
  b.psu = ok(f[7], "psu");
  b.case = ok(f[8], "case");
  b.fan = qty(f[9], "fan", MAX_FAN_PACKS);
  return b;
}

/**
 * Short codes (v2, the default): every part id gets a stable 5-character code (FNV-1a hash, base36), so a
 * link is about 60 characters instead of 300. Segments: cpu.cooler.board.ram_qty.gpu.drive-drive.psu.case.fan_qty
 * The code depends only on the id, so adding parts never changes an old link (tests guard against collisions).
 */
export function shortCode(id: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36).padStart(5, "0").slice(-5);
}

export function encodeShort(b: Build): string {
  const c = (id: string | null) => (id ? shortCode(id) : "");
  const q = (x: { id: string; qty: number } | null) => (x ? shortCode(x.id) + (x.qty > 1 ? `_${x.qty}` : "") : "");
  return ["2", c(b.cpu), c(b.cooler), c(b.motherboard), q(b.ram), c(b.gpu), b.storage.map(shortCode).join("-"), c(b.psu), c(b.case), q(b.fan)].join(".").replace(/\.+$/, "");
}

const codeMaps = new WeakMap<Catalog, Map<string, string>>();
function codeMap(cat: Catalog): Map<string, string> {
  let m = codeMaps.get(cat);
  if (!m) {
    m = new Map(cat.all().map((p) => [shortCode(p.id), p.id]));
    codeMaps.set(cat, m);
  }
  return m;
}

export function decodeShort(code: string, cat: Catalog): Build | null {
  const f = code.trim().split(".");
  if (f[0] !== "2") return null;
  const m = codeMap(cat);
  const id = (s: string | undefined, c: Parameters<Catalog["get"]>[1]) => {
    const v = s ? m.get(s) : undefined;
    return v && cat.get(v, c) ? v : null;
  };
  const qty = (s: string | undefined, c: "ram" | "fan", max: number) => {
    if (!s) return null;
    const [k, n] = s.split("_");
    const v = id(k, c);
    return v ? { id: v, qty: clampQty(n ? +n : 1, max) } : null;
  };
  const b = emptyBuild();
  b.cpu = id(f[1], "cpu");
  b.cooler = id(f[2], "cooler");
  b.motherboard = id(f[3], "motherboard");
  b.ram = qty(f[4], "ram", MAX_RAM_KITS);
  b.gpu = id(f[5], "gpu");
  b.storage = (f[6] ? f[6].split("-") : []).map((k) => id(k, "storage")).filter((x): x is string => !!x).slice(0, MAX_STORAGE);
  b.psu = id(f[7], "psu");
  b.case = id(f[8], "case");
  b.fan = qty(f[9], "fan", MAX_FAN_PACKS);
  return b;
}

/** Longest name a link carries. */
export const NAME_MAX = 40;
/** A name someone typed, made safe to show and to put in a link: one line, no control or text-direction characters. */
export function cleanName(s: string): string {
  const one = s.normalize("NFC").replace(/[\p{Cc}\p{Cf}\p{Co}\p{Cs}\u2028\u2029]/gu, " ").replace(/\s+/g, " ").trim();
  return [...one].slice(0, NAME_MAX).join("").trim();
}
/** Three characters that show whether a link arrived whole: chat apps cut long links, people retype them. */
const checksum = (code: string): string => shortCode(code.toLowerCase()).slice(-3);
const encodeName = (s: string): string => encodeURIComponent(cleanName(s)).replace(/%20/g, "+").replace(/[!'()*~]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

/** The hash fragment for a build: "#s=2.xxxxx…&k=abc", plus "&n=<name>" when it has one. */
export function buildHash(b: Build, name = ""): string {
  const code = encodeShort(b), n = encodeName(name);
  return `#s=${code}&k=${checksum(code)}${n ? `&n=${n}` : ""}`;
}

export function shareUrl(b: Build, origin: string, path = "/builder/", name = ""): string {
  return `${origin}${path}${buildHash(b, name)}`;
}

export interface LinkRead {
  /** What could be read, or null when nothing could. */
  build: Build | null;
  /** The name the sender gave it, cleaned ("" when none). Still text from a stranger: escape it. */
  name: string;
  /** Parts the link names that aren't in our list (any more). */
  gone: Category[];
  /** Part of the link is missing or changed, so the build may not be the one that was sent. */
  damaged: boolean;
  /** An older link without a check: if parts are missing, we can't tell whether they were ever there. */
  unchecked: boolean;
}

const ORDER: Category[] = ["cpu", "cooler", "motherboard", "ram", "gpu", "storage", "psu", "case", "fan"];
const count = (b: Build): number => [b.cpu, b.cooler, b.motherboard, b.ram, b.gpu, b.psu, b.case, b.fan, ...b.storage].filter(Boolean).length;

/** Reads the build in a location hash and says how well that went. Null when the hash holds no build at all. */
export function readLink(hash: string, cat: Catalog): LinkRead | null {
  const s = /[#&]s(?:=|%3d)([^&]*)/i.exec(hash);
  if (s) {
    const rest = hash.slice(s.index + s[0].length);
    // a link in a sentence often drags its full stop or bracket along
    const code = s[1].toLowerCase().replace(/[^0-9a-z_-]+$/, ""), n = /&n=([^&]*)/i.exec(rest), k = /&k=([0-9a-z]{3})(?![0-9a-z])/i.exec(rest);
    let name = "";
    try { name = n ? cleanName(decodeURIComponent(n[1].replace(/\+/g, " "))) : ""; } catch { /* a cut-off name: do without */ }
    const f = code.split("."), m = codeMap(cat), gone: Category[] = [];
    let bad = f[0] !== "2" || /^2\.[^0-9a-z]*$/i.test(s[1]) || f.length > ORDER.length + 1 || (!!k && checksum(code) !== k[1].toLowerCase());
    f.slice(1, ORDER.length + 1).forEach((seg, i) => {
      for (const one of seg ? (ORDER[i] === "storage" ? seg.split("-") : [seg]) : []) {
        const c = /^([0-9a-z]{5})(?:_\d+)?$/.exec(one), id = c && m.get(c[1]);
        if (!c || (id && !cat.get(id, ORDER[i]))) bad = true;
        else if (!id) gone.push(ORDER[i]);
      }
    });
    const b = decodeShort(code, cat), whole = b && (count(b) || !bad) ? b : null;
    // a part changed on the way looks like a part we don't know: the check tells the two apart
    return { build: whole, name, gone: bad ? [] : gone, damaged: bad, unchecked: !k };
  }
  const v1 = /[#&]b(?:=|%3d)([^&]*)/i.exec(hash);
  if (!v1) return null;
  const code = v1[1].replace(/[^A-Za-z0-9_-]+$/, ""), all = decodeBuild(code), b = decodeBuild(code, cat);
  if (!all || !b) return { build: null, name: "", gone: [], damaged: true, unchecked: true };
  const has = (x: Build, c: Category) => (c === "storage" ? x.storage.length : x[c] ? 1 : 0);
  return { build: b, name: "", gone: ORDER.flatMap((c) => Array<Category>(has(all, c) - has(b, c)).fill(c)), damaged: false, unchecked: true };
}

/** Just the build in a hash, or null. Use readLink where someone needs to know what went wrong. */
export function buildFromHash(hash: string, cat: Catalog): Build | null {
  return readLink(hash, cat)?.build ?? null;
}

const LABEL: Record<string, string> = {
  cpu: "CPU", cooler: "CPU Cooler", motherboard: "Motherboard", ram: "Memory", gpu: "Video Card",
  storage: "Storage", psu: "Power Supply", case: "Case", fan: "Case Fans",
};

/** Markdown for Reddit (r/buildapc etc.): a parts table with links to our part pages and the shops, total, and the compatibility notes. */
export function exportMarkdown(b: Build, cat: Catalog, ev: Evaluation, provider: PriceProvider, url: string): string {
  const rb = resolve(b, cat);
  const sum = priceBuild(rb, provider);
  const text = (s: string) => s.replace(/\|/g, "/").replace(/[[\]]/g, "");
  const origin = new URL(url).origin;
  const rows = sum.lines.map((l) => {
    const name = `[${text(partName(l.part))}](${origin}/parts/${l.part.id}/)${l.qty > 1 ? ` (x${l.qty})` : ""}`;
    const shop = provider.links(l.part).find((x) => x.exact);
    const at = l.quote ? (shop ? `[${text(l.quote.source)}](${shop.url.replace(/[()]/g, (c) => (c === "(" ? "%28" : "%29"))})` : text(l.quote.source)) : "";
    const price = l.total !== null ? `${formatMoney(l.total)} at ${at} (checked ${formatDate(l.quote!.checked)})` : `${NO_PRICE}${lastSeenText(l.part) ? `. ${lastSeenText(l.part)}` : ""}`;
    return `| ${LABEL[l.part.category]} | ${name} | ${price} |`;
  });
  const issues = ev.issues.filter((i) => i.severity !== "info" || i.code === "PAIRING");
  const notes = issues.length
    ? issues.map((i) => `- **${i.severity === "error" ? "Problem" : i.severity === "warning" ? "Heads-up" : "Note"}:** ${i.title}. ${i.message}`).join("\n")
    : "- No compatibility problems found.";
  return [
    "| Type | Item | Price |",
    "|:--|:--|--:|",
    ...rows,
    `| | **Total** | **${wholeTotal(sum) ?? (sum.pricedCount ? `Not complete: ${sum.unpricedCount} of ${sum.lines.length} parts have no current price, the others come to ${formatMoney(sum.total)}` : NO_PRICE)}** |`,
    "",
    `Estimated load: ~${ev.power.loadW} W (recommended PSU: ${ev.power.recommendedW} W+)`,
    "",
    "**Compatibility (HoloRig):**",
    notes,
    "",
    `${priceBasis(sum) ? `Prices from ${priceBasis(sum)}; not live. ` : ""}[See this build in 3D](${url}) on HoloRig`,
  ].join("\n");
}
