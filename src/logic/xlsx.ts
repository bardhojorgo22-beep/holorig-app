/**
 * Reads the cells of an Excel workbook (.xlsx) as tab-separated text, one string per visible sheet. An .xlsx is a zip of
 * XML files; this reads just enough of both for a price list, in the browser and in Node. Formulas give their last
 * saved value. Throws when the file isn't a workbook we can read (damaged, password-protected, or absurdly big).
 */
const MAX_PART = 40_000_000, MAX_ROWS = 20_000, MAX_COLS = 60;

async function inflate(b: Uint8Array): Promise<Uint8Array> {
  const r = (new Blob([b as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate-raw")) as ReadableStream<Uint8Array>).getReader(), out: Uint8Array[] = [];
  for (let n = 0; ;) {
    const { done, value } = await r.read();
    if (done) return new Uint8Array(await new Blob(out as BlobPart[]).arrayBuffer());
    if ((n += value.length) > MAX_PART) { await r.cancel(); throw new Error("too big"); }
    out.push(value);
  }
}

/** The files in a zip, unpacked when asked for. */
function unzip(b: Uint8Array): (name: string) => Promise<string | null> {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), names = new Map<string, number>();
  let end = b.length - 22;
  while (end >= 0 && v.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error("not a zip");
  let at = v.getUint32(end + 16, true);
  for (let i = v.getUint16(end + 10, true); i > 0; i--) {
    if (v.getUint32(at, true) !== 0x02014b50) throw new Error("bad zip");
    const n = v.getUint16(at + 28, true);
    names.set(new TextDecoder().decode(b.subarray(at + 46, at + 46 + n)), at);
    at += 46 + n + v.getUint16(at + 30, true) + v.getUint16(at + 32, true);
  }
  return async (name) => {
    const e = names.get(name);
    if (e === undefined) return null;
    const how = v.getUint16(e + 10, true), size = v.getUint32(e + 20, true), head = v.getUint32(e + 42, true);
    const from = head + 30 + v.getUint16(head + 26, true) + v.getUint16(head + 28, true), raw = b.subarray(from, from + size);
    return new TextDecoder().decode(how === 0 ? raw : await inflate(raw));
  };
}

const ENTITY: { [k: string]: string } = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const plain = (s: string) => s.replace(/&(#x?[\da-f]+|\w+);/gi, (m, e: string) => (e[0] !== "#" ? ENTITY[e] ?? m : String.fromCodePoint(Math.min(0x10ffff, /^#x/i.test(e) ? parseInt(e.slice(2), 16) : +e.slice(1)) || 32)));
/** The text of a cell or shared string: its <t> pieces, without the reading aids of East Asian text. */
const texts = (xml: string) => plain([...xml.replace(/<(?:\w+:)?rPh\b[\s\S]*?<\/(?:\w+:)?rPh>/g, "").matchAll(/<(?:\w+:)?t(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?t>/g)].map((m) => m[1]).join("")).replace(/\s+/g, " ").trim();
const attr = (tag: string, name: string) => plain(new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1] ?? "");
const column = (ref: string) => [...(/^[A-Z]+/.exec(ref)?.[0] ?? "")].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;

function cells(xml: string, shared: string[]): string {
  const rows: string[] = [];
  for (const [, row] of xml.matchAll(/<(?:\w+:)?row\b[^>]*?(?<!\/)>([\s\S]*?)<\/(?:\w+:)?row>/g)) {
    if (rows.length >= MAX_ROWS) break;
    const out: string[] = [];
    let next = 0;
    for (const m of row.matchAll(/<(?:\w+:)?c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g)) {
      const at = attr(m[1], "r") ? column(attr(m[1], "r")) : next, body = m[2] ?? "", type = attr(m[1], "t");
      next = at + 1;
      if (at < 0 || at >= MAX_COLS) continue;
      const val = plain(/<(?:\w+:)?v(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?v>/.exec(body)?.[1] ?? "").trim();
      // a stored number has no thousands separators: two decimals, so 12.345 can't be read as twelve thousand
      out[at] = type === "s" ? shared[+val] ?? "" : type === "inlineStr" ? texts(body) : type === "e" || val === "" ? "" : type === "str" || type === "b" || !Number.isFinite(+val) ? val.replace(/\s+/g, " ") : String(Math.round(+val * 100) / 100);
    }
    const line = Array.from(out, (x) => x ?? "").join("\t");
    if (line.trim()) rows.push(line);
  }
  return rows.join("\n");
}

export const isXlsx = (b: Uint8Array): boolean => b[0] === 0x50 && b[1] === 0x4b;

export async function readXlsx(b: Uint8Array): Promise<string[]> {
  const file = unzip(b), book = await file("xl/workbook.xml"), rels = await file("xl/_rels/workbook.xml.rels");
  if (!book || !rels) throw new Error("not a workbook");
  const target = new Map([...rels.matchAll(/<(?:\w+:)?Relationship\b[^>]*>/g)].map(([t]) => [attr(t, "Id"), attr(t, "Target")]));
  const shared = [...((await file("xl/sharedStrings.xml")) ?? "").matchAll(/<(?:\w+:)?si\b[^>]*?(?:\/>|>([\s\S]*?)<\/(?:\w+:)?si>)/g)].map((m) => texts(m[1] ?? ""));
  const sheets: string[] = [];
  for (const [t] of book.matchAll(/<(?:\w+:)?sheet\b[^>]*>/g)) {
    const to = target.get(attr(t, "r:id"));
    if (!to || /hidden/i.test(attr(t, "state"))) continue; // a hidden sheet may hold what the shop doesn't want shown
    const xml = await file(to.startsWith("/") ? to.slice(1) : `xl/${to}`);
    if (xml) sheets.push(cells(xml, shared));
  }
  return sheets.filter(Boolean);
}

/** The sheet with the most lines `score` likes. */
export function bestSheet(sheets: string[], score: (text: string) => number): string {
  return sheets.map((t) => [score(t), t] as const).reduce((a, x) => (x[0] > a[0] ? x : a), [-1, ""] as readonly [number, string])[1];
}
