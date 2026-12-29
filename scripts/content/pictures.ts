/** Our own pictures (public/), with a version taken from the file itself, so browsers may keep them for a year. */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { esc } from "./kit";

const versions = new Map<string, string>();
export function versioned(path: string): string {
  let v = versions.get(path);
  if (!v) versions.set(path, (v = createHash("sha1").update(readFileSync(`public${path}`)).digest("hex").slice(0, 8)));
  return `${path}?v=${v}`;
}
export const pic = (path: string, w: number, h: number, alt: string, o: { eager?: boolean; cls?: string } = {}): string =>
  `<img src="${versioned(path)}" width="${w}" height="${h}" alt="${esc(alt)}"${o.cls ? ` class="${o.cls}"` : ""}${o.eager ? ' fetchpriority="high"' : ' loading="lazy" decoding="async"'}>`;
