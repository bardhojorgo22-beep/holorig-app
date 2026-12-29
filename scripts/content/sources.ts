/**
 * Where a spec was read: the maker's own site, or somewhere else. "The maker's own pages" may only ever stand above the
 * first kind. A new site has to be put on one of the two lists by hand (tests/sources.test.ts fails until it is).
 */
import type { Part } from "../../src/logic/types";

/** "download.semiconductor.samsung.com" and "samsung.com" are one maker; "sparkle.com.tw" stays whole. */
export const site = (u: string): string => {
  const h = new URL(u).hostname.split(".");
  return h.slice(h.at(-2) === "com" ? -3 : -2).join(".");
};
export const MAKER_SITES = new Set([
  "amd.com", "arctic.de", "asrock.com", "asus.com", "bequiet.com", "coolermaster.com", "corsair.com", "deepcool.com", "fractal-design.com", "gigabyte.com", "hyte.com", "idcooling.com", "intel.com", "intel.de", "jonsbo.com",
  "kingston.com", "lexar.com", "lian-li.com", "montechpc.com", "msi.com", "noctua.at", "nvidia.com", "nzxt.com", "phanteks.com", "pny.com", "powercolor.com", "samsung.com", "sandisk.com", "sapphiretech.com", "seagate.com", "seasonic.com",
  "skhynix.com", "sparkle.com.tw", "teamgroupinc.com", "thermalright.com", "thermaltake.com", "thermaltakeusa.com", "westerndigital.com", "xfxforce.com",
]);
/** Everybody else: their values are only used where the part says "unverified". */
export const OTHER_SITES: Record<string, string> = { "kitguru.net": "KitGuru" };

export const sourcesOf = (p: Part): string[] => [p.source_url, ...p.extra_sources].filter((u, i, a): u is string => !!u && a.indexOf(u) === i);
export function splitSources(p: Part): { maker: string[]; other: string[] } {
  const all = sourcesOf(p);
  return { maker: all.filter((u) => MAKER_SITES.has(site(u))), other: all.filter((u) => !MAKER_SITES.has(site(u))) };
}
