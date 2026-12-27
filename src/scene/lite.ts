/**
 * The light 3D set (scripts/lite-models.mjs): one compressed download for phones and slow connections.
 * No three.js in here, so a page can start the download while the 3D code is still on its way.
 */
type Net = { saveData?: boolean; effectiveType?: string };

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

let pack: Promise<Map<string, ArrayBuffer> | null> | null = null;

/** Name -> GLB bytes. Null when it couldn't be read: the caller then loads the full models. */
export function litePack(base: string): Promise<Map<string, ArrayBuffer> | null> {
  return (pack ??= (async () => {
    try {
      const res = await fetch(`${base}models/lite.bin`);
      if (!res.ok || !res.body) return null;
      return unpack(await new Response(res.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
    } catch {
      return null;
    }
  })());
}

export function unpack(buf: ArrayBuffer): Map<string, ArrayBuffer> {
  const n = new DataView(buf).getUint32(0, true);
  const index = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))) as Record<string, [number, number]>;
  return new Map(Object.entries(index).map(([k, [at, len]]) => [k, buf.slice(4 + n + at, 4 + n + at + len)]));
}
