/**
 * Sharing: the build lives in the URL hash (#b=...), so links work with no server and the build never
 * reaches any server log. Format (v1): fields joined by "~", base64url-encoded:
 *   1 ~ cpu ~ cooler ~ motherboard ~ ram*qty ~ gpu ~ storage1,storage2 ~ psu ~ case ~ fans*qty
 * Unknown ids are dropped on decode, so old links degrade gracefully when the catalog changes.
 */
import type { Build } from "./types";
import { emptyBuild, MAX_FAN_PACKS, MAX_RAM_KITS, MAX_STORAGE } from "./types";
import type { Catalog } from "./catalog";
import { resolve, partName } from "./catalog";
import type { Evaluation } from "./compat";
import type { PriceProvider } from "./prices";
import { formatDate, formatMoney, priceBuild } from "./prices";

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
  const f = [VERSION, b.cpu ?? "", b.cooler ?? "", b.motherboard ?? "", qty(b.ram), b.gpu ?? "", b.storage.join(","), b.psu ?? "", b.case ?? "", qty(b.fans)];
  return b64urlEncode(f.join("~"));
}

export function decodeBuild(code: string, cat?: Catalog): Build | null {
  const raw = b64urlDecode(code.trim());
  if (!raw) return null;
  const f = raw.split("~");
  if (f[0] !== VERSION || f.length !== 10) return null;
  const ok = (id: string, c: Parameters<Catalog["get"]>[1]) => (id && (!cat || cat.get(id, c)) ? id : null);
  const qty = (s: string, c: "ram" | "fans", max: number) => {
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
  b.fans = qty(f[9], "fans", MAX_FAN_PACKS);
  return b;
}

/**
 * Short codes (v2, the default): every part id gets a stable 5-character code (FNV-1a hash, base36), so a
 * link is about 60 characters instead of 300. Segments: cpu.cooler.board.ram_qty.gpu.drive-drive.psu.case.fans_qty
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
  return ["2", c(b.cpu), c(b.cooler), c(b.motherboard), q(b.ram), c(b.gpu), b.storage.map(shortCode).join("-"), c(b.psu), c(b.case), q(b.fans)].join(".").replace(/\.+$/, "");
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
  const qty = (s: string | undefined, c: "ram" | "fans", max: number) => {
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
  b.fans = qty(f[9], "fans", MAX_FAN_PACKS);
  return b;
}

/** The hash fragment for a build: "#s=2.xxxxx…". */
export function buildHash(b: Build): string {
  return `#s=${encodeShort(b)}`;
}

export function shareUrl(b: Build, origin: string, path = "/builder/"): string {
  return `${origin}${path}${buildHash(b)}`;
}

/** Reads #s=… (short, v2) or the older #b=… (v1) from a location hash, or null. */
export function buildFromHash(hash: string, cat?: Catalog): Build | null {
  const s = /[#&]s=([0-9a-z._-]+)/.exec(hash);
  if (s && cat) return decodeShort(s[1], cat);
  const m = /[#&]b=([A-Za-z0-9_-]+)/.exec(hash);
  return m ? decodeBuild(m[1], cat) : null;
}

const LABEL: Record<string, string> = {
  cpu: "CPU", cooler: "CPU Cooler", motherboard: "Motherboard", ram: "Memory", gpu: "Video Card",
  storage: "Storage", psu: "Power Supply", case: "Case", fans: "Case Fans",
};

/** Markdown for Reddit (r/buildapc etc.): a parts table, total, and the compatibility notes. */
export function exportMarkdown(b: Build, cat: Catalog, ev: Evaluation, provider: PriceProvider, url: string): string {
  const rb = resolve(b, cat);
  const sum = priceBuild(rb, provider);
  const rows = sum.lines.map((l) => {
    const name = `${partName(l.part)}${l.qty > 1 ? ` (x${l.qty})` : ""}`;
    const price = l.total !== null ? `${formatMoney(l.total)} (checked ${formatDate(l.quote!.checked)})` : "no price on file";
    return `| ${LABEL[l.part.category]} | ${name.replace(/\|/g, "/")} | ${price} |`;
  });
  const issues = ev.issues.filter((i) => i.severity !== "info" || i.code === "bottleneck" || i.code === "unknown");
  const notes = issues.length
    ? issues.map((i) => `- **${i.severity === "error" ? "Problem" : i.severity === "warning" ? "Heads-up" : "Note"}:** ${i.title}. ${i.message}`).join("\n")
    : "- No compatibility problems found.";
  return [
    "| Type | Item | Price |",
    "|:--|:--|--:|",
    ...rows,
    `| | **Total${sum.unpricedCount ? ` (${sum.unpricedCount} part${sum.unpricedCount > 1 ? "s" : ""} without a price)` : ""}** | **${formatMoney(sum.total)}** |`,
    "",
    `Estimated power draw: ~${ev.power.drawW} W (recommended PSU: ${ev.power.recommendedW} W+)`,
    "",
    "**Compatibility (HoloRig):**",
    notes,
    "",
    `Reference prices with the date checked; not live. [3D build on HoloRig](${url})`,
  ].join("\n");
}
