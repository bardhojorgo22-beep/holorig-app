/**
 * The 3D files, each set in one compressed download: the light one for phones and slow connections
 * (scripts/lite-models.mjs) and the full one, with the light of the room (scripts/full-pack.mjs).
 * No three.js in here, so a page can start the download while the 3D code is still on its way.
 */
type Net = { saveData?: boolean; effectiveType?: string };
type Files = Map<string, ArrayBuffer>;
type Set3d = "lite" | "full";

/** Data saver on, or a slow connection: stay with the light set. */
export function slowNet(): boolean {
  const net = (navigator as unknown as { connection?: Net }).connection;
  return !!net?.saveData || /2g|3g/.test(net?.effectiveType ?? "");
}

/** Phones, data saver and slow connections get the light set; ?q=high always gets the full one. */
export function wantsLite(): boolean {
  if (typeof DecompressionStream === "undefined" || new URLSearchParams(location.search).get("q") === "high") return false;
  return matchMedia("(max-width: 860px)").matches || slowNet();
}

/** Start downloading the set this device gets. Call it together with the import of the 3D code. */
export function start3d(base: string): void {
  void files(base, wantsLite() ? "lite" : "full");
}

const packs = new Map<Set3d, Promise<Files | null>>();
const seen: Record<Set3d, number> = { lite: 0, full: 0 };
let watch: ((f: number) => void) | null = null;

/** Name -> bytes. Null when the pack couldn't be read: the caller then loads the separate files. `onBytes`: share downloaded, 0 to 1. */
export function files(base: string, set: Set3d, onBytes?: (f: number) => void): Promise<Files | null> {
  if (onBytes) { watch = onBytes; onBytes(seen[set]); }
  let p = packs.get(set);
  if (!p) packs.set(set, (p = download(`${base}models/${set}.bin`, (f) => { seen[set] = f; watch?.(f); })));
  return p;
}

/** The parts are made: the bytes can go. */
export function forget(set: Set3d): void {
  packs.delete(set);
  watch = null;
}

async function download(url: string, onBytes: (f: number) => void): Promise<Files | null> {
  if (typeof DecompressionStream === "undefined") return null;
  try {
    const res = await fetch(url);
    if (!res.ok || !res.body) return null;
    const total = Number(res.headers.get("content-length")) || 0;
    let got = 0;
    const count = new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>({
      transform(chunk, out) { got += chunk.byteLength; if (total) onBytes(Math.min(1, got / total)); out.enqueue(chunk); },
    });
    return unpack(await new Response(res.body.pipeThrough(count).pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
  } catch {
    return null;
  }
}

export function unpack(buf: ArrayBuffer): Files {
  const n = new DataView(buf).getUint32(0, true);
  const index = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))) as Record<string, [number, number]>;
  return new Map(Object.entries(index).map(([k, [at, len]]) => [k, buf.slice(4 + n + at, 4 + n + at + len)]));
}

/** Address of the picture of the room the PC is lit by. */
export async function roomLight(base: string): Promise<string> {
  if (wantsLite()) return `${base}env/studio_small_09_128.hdr`;
  const b = (await files(base, "full"))?.get("env.hdr");
  return b ? URL.createObjectURL(new Blob([b])) : `${base}env/studio_small_09_512.hdr`;
}
