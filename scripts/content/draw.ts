/**
 * To-scale drawings of parts, as inline SVG made from the makers' sizes. Nothing is drawn that isn't in the data: no fan
 * count, no fans. Everything is 380 wide so the words stay readable on a phone; colours come from the page's theme
 * (src/styles/pages.css, .dw-*). Each drawing says in words what it shows (aria-label), and never relies on colour alone.
 */
import type { Category, Part } from "../../src/logic/types";
import { SOLD, count, num } from "./common";
import { esc } from "./kit";

const W = 380, L = 16;
const f = (n: number) => +n.toFixed(1);
export const rect = (x: number, y: number, w: number, h: number, c: string, r = 0) => `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}"${r ? ` rx="${r}"` : ""} class="${c}"/>`;
export const line = (x1: number, y1: number, x2: number, y2: number, c: string) => `<path d="M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}" class="${c}"/>`;
export const circ = (x: number, y: number, r: number, c: string) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" class="${c}"/>`;
export const text = (x: number, y: number, s: string, c = "dw-t", a: "start" | "middle" | "end" = "start") => `<text x="${f(x)}" y="${f(y)}" class="${c}"${a === "start" ? "" : ` text-anchor="${a}"`}>${esc(s)}</text>`;
/** A dimension line with end ticks and its label in a gap in the middle. */
const dimH = (x: number, y: number, w: number, label: string) => line(x, y - 4, x, y + 4, "dw-dim") + line(x + w, y - 4, x + w, y + 4, "dw-dim") + line(x, y, x + w, y, "dw-dim") + text(x + w / 2, y - 6, label, "dw-n", "middle");
const dimV = (x: number, y: number, h: number, label: string) => line(x - 4, y, x + 4, y, "dw-dim") + line(x - 4, y + h, x + 4, y + h, "dw-dim") + line(x, y, x, y + h, "dw-dim") + `<text transform="translate(${f(x - 6)} ${f(y + h / 2)}) rotate(-90)" class="dw-n" text-anchor="middle">${esc(label)}</text>`;
export const fanAt = (x: number, y: number, r: number) => circ(x, y, r, "dw-part2") + circ(x, y, r * 0.3, "dw-part2") + [0, 1, 2, 3, 4, 5, 6].map((i) => { const a = (i / 7) * 2 * Math.PI; return `<path d="M${f(x + r * 0.3 * Math.cos(a))} ${f(y + r * 0.3 * Math.sin(a))}Q${f(x + r * 0.75 * Math.cos(a + 0.1))} ${f(y + r * 0.75 * Math.sin(a + 0.1))} ${f(x + r * 0.94 * Math.cos(a + 0.55))} ${f(y + r * 0.94 * Math.sin(a + 0.55))}" class="dw-part2"/>`; }).join("");
/** A bank card (ISO 7810: 85.6 x 54 mm) and a 12 oz drink can (66 x 122 mm): something you know, at the same scale. */
const bankCard = (x: number, y: number, s: number) => rect(x, y, 85.6 * s, 54 * s, "dw-ref", 5) + rect(x, y + 8 * s, 85.6 * s, 9 * s, "dw-ref-f") + text(x + 42.8 * s, y + 40 * s, "bank card", "dw-r", "middle");
const can = (x: number, floor: number, s: number) => rect(x, floor - 118 * s, 66 * s, 114 * s, "dw-ref", 5) + rect(x + 5 * s, floor - 122.7 * s, 56 * s, 4.7 * s, "dw-ref") + rect(x + 5 * s, floor - 4 * s, 56 * s, 4 * s, "dw-ref") + text(x + 33 * s, floor + 13, "drink can", "dw-r", "middle");
export const svg = (h: number, label: string, inner: string) => `<svg viewBox="0 0 ${W} ${Math.ceil(h)}" role="img" aria-label="${esc(label)}" class="dw">${inner}</svg>`;

export interface Drawing { svg: string; caption: string }

/** One dot per case along a scale: which cases are too small is a shape, not only a colour. */
function dots(limits: number[], need: number, at: (v: number) => number, base: number, dir: "up" | "right", step: number): string {
  const stack = new Map<number, number>();
  return limits.slice().sort((a, b) => a - b).map((v) => {
    const b = Math.round(at(v) / step), n = stack.get(b) ?? 0;
    stack.set(b, n + 1);
    const ok = v >= need, p = b * step, q = n * step;
    const [x, y] = dir === "up" ? [p, base - q] : [base + q, p];
    return ok ? circ(x, y, step * 0.36, "dw-ok") : `<path d="M${f(x - 2)} ${f(y - 2)}l4 4m0-4l-4 4" class="dw-no"/>`;
  }).join("");
}

export const caseLimits = (k: "max_gpu_length_mm" | "max_cooler_height_mm") => SOLD("case").map((c) => c.specs[k]).filter((v): v is number => v !== null);

function gpu(p: Part<"gpu">): Drawing | null {
  const len = p.specs.length_mm;
  if (len === null) return null;
  const s = 0.62, h = (p.dimensions.width_mm ?? 120) * s, top = 34, x0 = L, slot = 20.32 * s;
  const n = p.specs.fan_count, w = len * s, limits = caseLimits("max_gpu_length_mm"), bad = limits.filter((v) => v < len).length;
  const r = n ? Math.min(h * 0.43, (w - 8) / n / 2 - 2) : 0;
  let g = dimH(x0, 20, w, `${num(len)} mm`) + rect(x0 - 3, top - 5, 3, h + 13, "dw-metal") + rect(x0, top, w, h, "dw-part", 7) + rect(x0 + 34 * s, top + h, 89 * s, 6, "dw-gold");
  if (n) for (let i = 0; i < n; i++) g += fanAt(x0 + (w / n) * (i + 0.5), top + h / 2, r);
  // end view: how many slots it covers
  const t = p.specs.slot_thickness ?? (p.dimensions.thickness_mm ? p.dimensions.thickness_mm / 20.32 : null);
  if (t) {
    const ex = W - L - 4 * slot;
    for (let i = 0; i <= 4; i++) g += line(ex + i * slot, top - 5, ex + i * slot, top + h + 8, "dw-grid");
    g += rect(ex, top, t * slot, h, "dw-part", 3) + text(ex + 2 * slot, 20, p.specs.slot_thickness ? `${num(p.specs.slot_thickness)} slots` : `${num(p.dimensions.thickness_mm!)} mm`, "dw-n", "middle");
  }
  const base = top + h + 82, at = (v: number) => x0 + v * s;
  g += line(at(len), top + h, at(len), base + 7, "dw-cut") + line(x0, base + 7, at(545), base + 7, "dw-dim");
  for (const v of [100, 200, 300, 400, 500]) g += line(at(v), base + 7, at(v), base + 11, "dw-dim") + text(at(v), base + 24, `${v}`, "dw-r", "middle");
  g += dots(limits, len, at, base, "up", 5.6);
  const label = bad ? `${bad} too short` : "";
  if (label) g += text(at(len) - 8, base - 50, label, "dw-bad", "end");
  g += text(at(len) + 8, base - 50, bad ? `${limits.length - bad} long enough` : `fits all ${limits.length} by length`, "dw-good");
  return {
    svg: svg(base + 30, `The card drawn to scale, ${len} mm long${p.specs.slot_thickness ? ` and ${num(p.specs.slot_thickness)} slots thick` : ""}, above a scale of how long a card each of ${limits.length} cases takes: ${limits.length - bad} are long enough${bad ? `, ${bad} are too short` : ""}.`, g),
    caption: `To scale, in mm. Each dot is a case in our list, placed at the longest card it takes.${bad ? " A cross means this card is too long for it." : ""}`,
  };
}

function pcCase(p: Part<"case">): Drawing | null {
  const { length_mm: l, width_mm: w, height_mm: h } = p.dimensions;
  if (!l || !w || !h) return null;
  const s = Math.min((W - 2 * L - 34 - 26) / (l + w + 66), 236 / h), top = 30, floor = top + h * s;
  const x1 = L + 14, x2 = x1 + l * s + 26, x3 = x2 + w * s + 20;
  let g = dimV(L + 4, top, h * s, `${num(h)} mm`) + dimH(x1, 20, l * s, `${num(l)} mm`) + dimH(x2, 20, w * s, `${num(w)}`) + rect(x1, top, l * s, h * s, "dw-shell", 7) + rect(x2, top, w * s, h * s, "dw-shell", 7);
  const gl = p.specs.max_gpu_length_mm, ch = p.specs.max_cooler_height_mm;
  // two gauges, not a layout: small cases put these parts in very different places
  if (gl) { const y = top + h * s * 0.62; g += rect(x1 + 5, y - 13, Math.min(gl * s, l * s - 8), 26, "dw-part", 4) + text(x1 + 13, y + 5, `card ${num(gl)} mm`, "dw-in"); }
  if (ch) { const y = top + h * s * 0.3, cw = Math.min(ch * s, w * s - 6); g += rect(x2 + 4, y - 13, cw, 26, "dw-part", 4) + (cw > 46 ? text(x2 + 9, y + 5, `${num(ch)}`, "dw-in") : text(x2 + w * s / 2, y - 18, `${num(ch)}`, "dw-in", "middle")); }
  g += line(L, floor + 0.5, W - L, floor + 0.5, "dw-dim") + can(x3, floor, s) + text(x1 + (l * s) / 2, floor + 15, "side", "dw-r", "middle") + text(x2 + (w * s) / 2, floor + 15, "front", "dw-r", "middle");
  return {
    svg: svg(floor + 22, `The case drawn to scale next to a drink can: ${l} mm long, ${w} mm wide and ${h} mm high${gl ? `, with room for a ${gl} mm graphics card` : ""}${ch ? ` and a ${ch} mm tall CPU cooler` : ""}.`, g),
    caption: `To scale, in mm, next to a 12 oz drink can. The green bars show the longest graphics card${ch ? " and the tallest CPU cooler" : ""} it takes, not where they sit.`,
  };
}

function cooler(p: Part<"cooler">): Drawing | null {
  const d = p.dimensions, sp = p.specs;
  if (sp.type === "aio") {
    if (!d.radiator_length_mm || !d.radiator_width_mm) return null;
    const s = 0.86, w = d.radiator_length_mm * s, h = d.radiator_width_mm * s, top = 34, n = sp.fan_count ?? 0;
    let g = dimH(L, 20, w, `${num(d.radiator_length_mm)} mm`) + rect(L, top, w, h, "dw-part", 6);
    const fw = (sp.fan_size_mm ?? 120) * s, off = n ? (w - n * fw) / 2 : 0;
    for (let i = 0; i < n; i++) g += fanAt(L + off + fw * (i + 0.5), top + h / 2, fw * 0.45);
    const y = top + h + 34, th = (sp.radiator_thickness_mm ?? 0) * s;
    if (th) g += rect(L, y, w, th, "dw-part", 3) + rect(L + off, y + th, n * fw, 25 * s, "dw-shell", 3) + text(L + 8, y + th / 2 + 5, `radiator ${num(sp.radiator_thickness_mm!)} mm thick`, "dw-in") + text(L + 8, y + th + 25 * s / 2 + 5, "fans 25 mm", "dw-r");
    return { svg: svg(th ? y + th + 25 * s + 10 : top + h + 10, `The radiator drawn to scale: ${d.radiator_length_mm} by ${d.radiator_width_mm} mm${sp.radiator_thickness_mm ? `, ${sp.radiator_thickness_mm} mm thick without fans` : ""}.`, g), caption: `The radiator, to scale: seen from the front${th ? ", and from the side with its fans" : ""}.` };
  }
  const h = sp.height_mm ?? d.height_mm;
  if (!h) return null;
  const s = 1.12, floor = 236, w = (d.width_mm ?? 120) * s, limits = caseLimits("max_cooler_height_mm"), bad = limits.filter((v) => v < h).length;
  const x0 = L + 24, y0 = floor - h * s, at = (v: number) => floor - v * s, dx = Math.max(x0 + w + 50, 218);
  const fins = Math.max(4, Math.floor((h * s - 34) / 7));
  let g = rect(x0, y0, w, h * s, "dw-part", 5);
  if (sp.low_profile || h < 100) { for (let i = 1; i < Math.floor(w / 7); i++) g += line(x0 + i * 7, y0 + 5, x0 + i * 7, floor - 10, "dw-part2"); } else { for (let i = 1; i <= fins; i++) g += line(x0 + 5, y0 + i * 7, x0 + w - 5, y0 + i * 7, "dw-part2"); }
  g += rect(x0 + w / 2 - 20 * s, floor, 40 * s, 6, "dw-gold") + dimV(L + 12, y0, h * s, `${num(h)} mm`) + line(L, floor + 6, W - L, floor + 6, "dw-dim");
  g += line(x0 + w, y0, W - L, y0, "dw-cut") + line(dx - 8, at(195), dx - 8, floor + 6, "dw-dim");
  for (const v of [50, 100, 150]) g += line(dx - 12, at(v), dx - 8, at(v), "dw-dim") + text(dx - 15, at(v) + 4, `${v}`, "dw-r", "end");
  g += dots(limits, h, at, dx, "right", 5.6) + text(W - L, 13, `${limits.length - bad} tall enough`, "dw-good", "end") + (bad ? text(W - L, Math.min(floor - 8, y0 + 34), `${bad} too low`, "dw-bad", "end") : "");
  return {
    svg: svg(floor + 14, `The cooler drawn to scale, ${h} mm tall, next to the tallest cooler each of ${limits.length} cases takes: ${limits.length - bad} are tall enough${bad ? `, ${bad} are too low` : ""}.`, g),
    caption: `To scale, in mm. Each dot is a case in our list, at the tallest cooler it takes.${bad ? " A cross means this cooler is too tall for it." : ""}`,
  };
}

/** AM4 and AM5 chips are 40 x 40 mm; LGA1700 and LGA1851 chips are 45 x 37.5 mm (AMD, Intel ARK "package size"). */
function cpu(p: Part<"cpu">): Drawing {
  const amd = p.specs.socket.startsWith("AM"), s = 2.42, w = (amd ? 40 : 37.5) * s, h = (amd ? 40 : 45) * s, top = 30, n = p.specs.cores;
  const x0 = L, hs = 9, cols = Math.ceil(Math.sqrt(n * 0.8)), rows = Math.ceil(n / cols), cw = (w - 2 * hs - 10) / cols, ch = Math.min(cw, (h - 2 * hs - 10) / rows);
  let g = rect(x0, top, w, h, "dw-gold", 3) + rect(x0 + hs - 4, top + hs - 4, w - 2 * hs + 8, h - 2 * hs + 8, "dw-ihs", 5);
  const gx = x0 + (w - cols * cw) / 2, gy = top + (h - rows * ch) / 2;
  for (let i = 0; i < n; i++) g += rect(gx + (i % cols) * cw + 1.5, gy + Math.floor(i / cols) * ch + 1.5, cw - 3, ch - 3, "dw-core", 2);
  g += text(x0 + w / 2, 20, `${n} cores`, "dw-n", "middle") + bankCard(W - L - 85.6 * s, top + (h - 54 * s) / 2 + 4, s);
  return { svg: svg(top + Math.max(h, 54 * s) + 14, `The processor drawn to scale next to a bank card, with its ${n} cores.`, g), caption: `To scale next to a bank card. Each green square stands for one of its ${n} cores.` };
}

const BOARD: Record<string, [number, number]> = { ATX: [244, 305], "Micro-ATX": [244, 244], "Mini-ITX": [170, 170], "E-ATX": [277, 305] };
function motherboard(p: Part<"motherboard">): Drawing | null {
  // makers don't agree on which side is the width: in a PC the long side stands up
  const sp = p.specs, sides = [p.dimensions.width_mm ?? BOARD[sp.form_factor][1], p.dimensions.depth_mm ?? BOARD[sp.form_factor][0]].sort((a, b) => a - b), [w0, h0] = sides;
  const s = 0.76, x0 = L + 14, top = 32, w = w0 * s, h = h0 * s, H = 305 * s;
  let g = "";
  if (h0 < 290) g += rect(x0, top, 244 * s, H, "dw-ghost", 6) + text(x0 + 244 * s - 6, top + H - 8, "ATX size", "dw-r", "end");
  g += rect(x0, top, w, h, "dw-part", 6) + dimH(x0, 21, w, `${num(w0)} mm`) + dimV(L + 4, top, h, `${num(h0)} mm`);
  // socket, memory slots, graphics slots and drive slots: the right number at real size, simplified positions
  const sk = 45 * s, sx = x0 + w * 0.3, sy = top + (h0 < 200 ? 26 : 38) * s;
  g += rect(sx, sy, sk, sk, "dw-gold", 3) + rect(sx + 5, sy + 5, sk - 10, sk - 10, "dw-ihs", 2);
  const dimmX = Math.min(sx + sk + 14 * s, x0 + w - 8 - sp.dimm_slots * 10 * s);
  for (let i = 0; i < sp.dimm_slots; i++) g += rect(dimmX + i * 9.5 * s, top + 8 * s, 6 * s, 133 * s, "dw-slot", 1);
  const itx = h0 < 200, lower = top + 150 * s, room = h - 150 * s - 6, x16 = sp.pcie_x16_slots.length, m2 = sp.m2_slots.filter((m) => m.location !== "back").length;
  const rowsN = Math.max(1, x16), gap = Math.min(40 * s, room / rowsN);
  for (let i = 0; i < x16; i++) g += rect(x0 + 12 * s, lower + (i + 0.5) * gap - 3, 89 * s, 6, "dw-slot", 1);
  const pitch = Math.min(24 * s, room / Math.max(1, m2));
  for (let i = 0; i < m2; i++) g += itx ? rect(x0 + 10 * s, top + (118 - i * 21) * s, 80 * s, 17 * s, "dw-core", 2) : rect(x0 + w - 86 * s, lower + i * pitch, 80 * s, Math.min(17 * s, pitch - 2), "dw-core", 2);
  const tx = Math.max(x0 + 244 * s + 14, 0), rows: [string, string][] = [[`${sp.dimm_slots}`, "memory slots"], [`${sp.m2_slots.length}`, sp.m2_slots.length === 1 ? "M.2 slot" : "M.2 slots"], [`${x16}`, x16 === 1 ? "long slot" : "long slots"], ...(sp.sata_ports !== null ? [[`${sp.sata_ports}`, "SATA ports"] as [string, string]] : [])];
  rows.forEach(([n, l], i) => { g += text(tx, top + 26 + i * 52, n, "dw-big") + text(tx, top + 44 + i * 52, l, "dw-r"); });
  return { svg: svg(top + (h0 < 290 ? H : Math.max(h, 230)) + 10, `The board drawn to scale, ${w0} by ${h0} mm, with ${sp.dimm_slots} memory slots, ${count(sp.m2_slots.length, "M.2 slot")} and ${count(x16, "long PCIe slot")}.`, g), caption: `The board's size is to scale. The slots are the right number and size, but their places are simplified${sp.m2_slots.length > m2 ? `, and ${count(sp.m2_slots.length - m2, "M.2 slot is", "M.2 slots are")} on the back` : ""}.` };
}

function ram(p: Part<"ram">): Drawing | null {
  const sp = p.specs, h0 = sp.height_mm;
  if (!h0) return null;
  // every full-size DIMM is 133.35 mm long (JEDEC); only the height differs
  const s = 2.34, w = 133.35 * s, h = h0 * s, top = 32, off = 13;
  let g = dimH(L, 18, w, "133 mm");
  for (let i = Math.min(sp.sticks, 4) - 1; i >= 0; i--) {
    const x = L + i * 5, y = top + (Math.min(sp.sticks, 4) - 1 - i) * off;
    g += rect(x, y, w, h, i ? "dw-shell" : "dw-part", 6);
    if (!i) { g += rect(x + 8, y + h, (w - 20) * 0.5, 7, "dw-gold") + rect(x + 14 + (w - 20) * 0.5, y + h, (w - 20) * 0.46, 7, "dw-gold") + text(x + 16, y + h / 2 + 6, `${sp.capacity_per_stick_gb} GB`, "dw-big") + (sp.sticks > 1 ? text(x + w - 16, y + h / 2 + 6, `× ${sp.sticks}`, "dw-big", "end") : ""); if (sp.rgb) g += rect(x + 6, y + 4, w - 12, 5, "dw-core", 2); }
  }
  const y0 = top + (Math.min(sp.sticks, 4) - 1) * off;
  g += dimV(W - 10, y0, h, `${num(h0)} mm`);
  return { svg: svg(y0 + h + 14, `${count(sp.sticks, "memory stick")} drawn to scale, ${h0} mm tall.`, g), caption: `To scale. The height matters under big air coolers: this one is ${num(h0)} mm tall${sp.rgb ? ", with a light strip on top" : ""}.` };
}

const DRIVE: [RegExp, number, number, string][] = [[/2280/, 80, 22, "M.2 2280"], [/2230/, 30, 22, "M.2 2230"], [/2\.5/, 100, 70, "2.5-inch"], [/3\.5/, 147, 101.6, "3.5-inch"]];
function storage(p: Part<"storage">): Drawing | null {
  const d = DRIVE.find(([re]) => re.test(p.specs.form_factor));
  if (!d) return null;
  const [, w0, h0, name] = d, big = w0 > 120, s = big ? 1.44 : 1.86, top = 30, w = w0 * s, h = h0 * s, m2 = h0 === 22;
  const fast = Math.max(...SOLD("storage").map((x) => x.specs.read_mbps ?? 0)), v = p.specs.read_mbps;
  const boxH = Math.max(h, 54 * s);
  let g = dimH(L, 18, w, `${num(w0)} mm`) + rect(L, top + (boxH - h) / 2, w, h, "dw-part", m2 ? 3 : 7);
  if (m2) { const y = top + (boxH - h) / 2; g += rect(L - 4, y + 4, 5, h - 8, "dw-gold") + [0.13, 0.42, 0.7].map((q) => rect(L + w * q, y + 7, w * 0.22, h - 14, "dw-shell", 2)).join(""); }
  g += bankCard(big ? W - L - 85.6 * s : Math.max(L + w + 16, W - L - 85.6 * s), top + (boxH - 54 * s) / 2, s);
  let y = top + boxH + 14;
  if (v) { y += 18; g += text(L, y, `Reads up to ${v.toLocaleString("en-US")} MB/s`, "dw-t") + rect(L, y + 9, W - 2 * L, 8, "dw-ghost", 4) + rect(L, y + 9, Math.max(6, ((W - 2 * L) * v) / fast), 8, "dw-core", 4); y += 22; }
  return { svg: svg(y + 8, `The ${name} drive drawn to scale next to a bank card${v ? `. It reads up to ${v} MB/s; the fastest drive in our list reads ${fast} MB/s` : ""}.`, g), caption: `To scale next to a bank card.${v ? ` The bar compares its reading speed with the fastest drive in our list (${fast.toLocaleString("en-US")} MB/s).` : ""}` };
}

function psu(p: Part<"psu">): Drawing | null {
  const { depth_mm: d, width_mm: w0, height_mm: h0 } = p.dimensions;
  if (!d) return null;
  const s = 0.95, top = 32, w = (w0 ?? (p.specs.form_factor === "ATX" ? 150 : 125)) * s, dp = d * s;
  let g = "";
  if (p.specs.form_factor !== "ATX") g += rect(L, top, 150 * s, 140 * s, "dw-ghost", 5) + text(L + 6, top + 140 * s - 7, "ATX size", "dw-r");
  g += rect(L, top, w, dp, "dw-part", 5) + fanAt(L + w / 2, top + dp / 2, Math.min(w, dp) * 0.43) + dimH(L, 18, w, `${num(w / s)} mm`);
  const hx = Math.max(w, p.specs.form_factor === "ATX" ? 0 : 150 * s) + L + 34;
  g += dimV(hx - 12, top, dp, `${num(d)} mm`);
  // its graphics card plugs, drawn as plugs
  const p16 = p.specs.connector_12v2x6_count, p8 = p.specs.pcie_8pin_count, plug = (x: number, y: number, cols: number, extra = false) => { let q = rect(x, y, cols * 7 + 4, 18, "dw-shell", 2); for (let i = 0; i < cols * 2; i++) q += rect(x + 3 + (i % cols) * 7, y + 3 + Math.floor(i / cols) * 7, 5, 5, "dw-slot", 1); if (extra) q += rect(x + 6, y + 18, cols * 7 - 8, 5, "dw-shell", 1); return q; };
  let y = top + 4;
  const tx = hx + 4;
  g += text(tx, y + 16, `${p.specs.wattage_w} W`, "dw-big"); y += 34;
  if (p16 !== null) { g += text(tx, y + 10, `${p16} × 16-pin`, "dw-t"); y += 17; for (let i = 0; i < Math.min(p16, 2); i++) g += plug(tx + i * 56, y, 6, true); y += p16 ? 36 : 10; }
  if (p8 !== null) { g += text(tx, y + 10, `${p8} × 8-pin PCIe`, "dw-t"); y += 17; for (let i = 0; i < Math.min(p8, 8); i++) g += plug(tx + (i % 4) * 37, y + Math.floor(i / 4) * 23, 4); y += p8 ? 18 + (p8 > 4 ? 23 : 0) : 4; }
  const bottom = Math.max(top + Math.max(dp, p.specs.form_factor === "ATX" ? 0 : 140 * s), y);
  return { svg: svg(bottom + 12, `The power supply drawn to scale from above, ${d} mm long, with ${p16 ?? "an unknown number of"} 16-pin and ${p8 ?? "an unknown number of"} 8-pin graphics card plugs.`, g), caption: `The box is to scale, seen from above${h0 ? ` (${num(h0)} mm high)` : ""}. The plugs are the ones for graphics cards.` };
}

function fan(p: Part<"fan">): Drawing {
  const z = p.specs.size_mm, t = p.dimensions.thickness_mm, s = 1.36, top = 32, w = z * s, n = p.specs.pack_count;
  const y = top, floor = top + w;
  let g = dimH(L, 18, w, `${z} mm`) + rect(L, y, w, w, "dw-part", 10) + fanAt(L + w / 2, y + w / 2, w * 0.45);
  if (t) g += rect(L + w + 24, y, t * s, w, "dw-part", 3) + text(L + w + 24 + (t * s) / 2, 18, `${num(t)}`, "dw-n", "middle");
  g += can(W - L - 66 * s, floor, s) + (n > 1 ? text(L + w + 24 + (t ? (t * s) / 2 : 14), floor + 13, `× ${n}`, "dw-t", "middle") : "");
  return { svg: svg(floor + 20, `The fan drawn to scale next to a drink can: ${z} mm wide${t ? ` and ${t} mm thick` : ""}.`, g), caption: `To scale, in mm, next to a 12 oz drink can.${n > 1 ? ` There are ${n} in the box.` : ""}` };
}

const DRAW: { [C in Category]: (p: Part<C>) => Drawing | null } = { gpu, case: pcCase, cooler, cpu, motherboard, ram, storage, psu, fan };
export const draw = (p: Part): Drawing | null => (DRAW[p.category] as (p: Part) => Drawing | null)(p);
/** The drawing in its frame. */
export const figure = (d: Drawing | null, cls = ""): string => (d ? `<figure class="draw${cls ? ` ${cls}` : ""}">${d.svg}<figcaption>${d.caption}</figcaption></figure>` : "");
