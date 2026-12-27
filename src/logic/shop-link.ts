/**
 * A demo as a link: the shop's name and prices packed into the part of the address after "#", which browsers don't send
 * to any server. Always a demo: contact details and web addresses are left out and ignored, so nobody can take orders
 * in a shop's name with it.
 */
import { parseShop, type Shop } from "./shop";

const MAX_TEXT = 200_000, MAX_LINK = 20_000;

const demoOf = (s: Shop): Shop => ({
  id: "try", name: s.name, currency: s.currency, updated: s.updated, lang: s.lang, demo: true,
  ...(s.extras ? { extras: s.extras } : {}),
  parts: Object.fromEntries(Object.entries(s.parts).map(([id, p]) => [id, { price: p.price, ...(p.stock === false ? { stock: false } : {}) }])),
});

async function through(data: Uint8Array, by: GenericTransformStream, max: number): Promise<Uint8Array | null> {
  const r = (new Blob([data as BlobPart]).stream().pipeThrough(by) as ReadableStream<Uint8Array>).getReader(), out: Uint8Array[] = [];
  for (let n = 0; ;) {
    const { done, value } = await r.read();
    if (done) break;
    if ((n += value.length) > max) { await r.cancel(); return null; } // a tiny link can unpack to gigabytes
    out.push(value);
  }
  return new Uint8Array(await new Blob(out as BlobPart[]).arrayBuffer());
}

export async function packShop(s: Shop): Promise<string | null> {
  try {
    const b = (await through(new TextEncoder().encode(JSON.stringify(demoOf(s))), new CompressionStream("deflate-raw"), MAX_TEXT))!;
    const t = btoa(Array.from(b, (x) => String.fromCharCode(x)).join("")).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    return t.length > MAX_LINK ? null : t;
  } catch { return null; } // an old browser without CompressionStream
}

export async function unpackShop(t: string): Promise<Shop | null> {
  if (!/^[\w-]+$/.test(t) || t.length > MAX_LINK) return null;
  try {
    const b = await through(Uint8Array.from(atob(t.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)), new DecompressionStream("deflate-raw"), MAX_TEXT);
    const s = b && parseShop(JSON.parse(new TextDecoder().decode(b)));
    return s ? demoOf(s) : null;
  } catch { return null; }
}
