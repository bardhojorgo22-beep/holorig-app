/**
 * Power estimate, exactly as docs/compatibility-rules.md section 6:
 *   cpu_w  = cpu.max_power_w (Intel Maximum Turbo Power / AMD PPT)
 *            fallback AMD: tdp_w x 1.35, Intel: tdp_w x 2 (marked "estimated")
 *   gpu_w  = gpu.board_power_w
 *   rest_w = 50 + 5 per drive + 3 per fan beyond 3 + 10 per AIO pump + 10 per RGB-heavy item, capped at 100
 *   load_w = cpu_w + gpu_w + rest_w
 *   factor = 1.25 for an ATX 3.0/3.1 PSU, else 1.4 (also 1.4 while no PSU is picked)
 *   recommended_w = roundUpTo50(max(load_w x factor, gpu.recommended_psu_w))
 */
import type { ResolvedBuild } from "./catalog";
import type { Part } from "./types";

export const AMD_PPT_RATIO = 1.35;
export const INTEL_MTP_FALLBACK = 2;
export const REST_BASE_W = 50;
export const REST_CAP_W = 100;
export const FACTOR_ATX3 = 1.25;
export const FACTOR_OTHER = 1.4;

export interface PowerLine {
  label: string;
  watts: number;
  note?: string;
}

export interface PowerEstimate {
  cpuW: number;
  /** "listed" when max_power_w is on file; otherwise how it was estimated. */
  cpuSource: "listed" | "amd-ppt-estimate" | "intel-estimate" | "none";
  gpuW: number;
  restW: number;
  loadW: number;
  factor: number;
  recommendedW: number;
  /** The GPU maker's recommended PSU, or 0. */
  gpuRecW: number;
  breakdown: PowerLine[];
}

export const roundUpTo50 = (w: number) => Math.ceil(w / 50) * 50;
export const isAtx3 = (p: Part<"psu"> | null | undefined) => !!p && /ATX 3\.[01]/.test(p.specs.atx_version ?? "");

export function cpuPower(cpu: Part<"cpu"> | null): { w: number; source: PowerEstimate["cpuSource"] } {
  if (!cpu) return { w: 0, source: "none" };
  const s = cpu.specs;
  if (s.max_power_w) return { w: s.max_power_w, source: "listed" };
  if (cpu.brand === "AMD") return { w: Math.round(s.tdp_w * AMD_PPT_RATIO), source: "amd-ppt-estimate" };
  return { w: s.tdp_w * INTEL_MTP_FALLBACK, source: "intel-estimate" };
}

export function restPower(b: ResolvedBuild): { w: number; lines: PowerLine[] } {
  if (!b.cpu && !b.gpu && !b.motherboard) return { w: 0, lines: [] };
  const lines: PowerLine[] = [{ label: "Board, memory and basics", watts: REST_BASE_W }];
  if (b.storage.length) lines.push({ label: `${b.storage.length} drive${b.storage.length > 1 ? "s" : ""}`, watts: 5 * b.storage.length });
  const fans = b.fan ? b.fan.part.specs.pack_count * b.fan.qty : 0;
  if (fans > 3) lines.push({ label: `${fans - 3} extra fan${fans - 3 > 1 ? "s" : ""}`, watts: 3 * (fans - 3) });
  if (b.cooler?.specs.type === "aio") lines.push({ label: "AIO pump", watts: 10 });
  const rgb = [b.ram?.part.specs.rgb, b.cooler?.specs.rgb, b.fan?.part.specs.rgb].filter((x) => x === true).length;
  if (rgb) lines.push({ label: `RGB lighting (${rgb} item${rgb > 1 ? "s" : ""})`, watts: 10 * rgb });
  const sum = lines.reduce((a, l) => a + l.watts, 0);
  return { w: Math.min(REST_CAP_W, sum), lines };
}

export function estimatePower(b: ResolvedBuild): PowerEstimate {
  const cpu = cpuPower(b.cpu);
  const gpuW = b.gpu?.specs.board_power_w ?? 0;
  const rest = restPower(b);
  const loadW = cpu.w + gpuW + rest.w;
  const factor = isAtx3(b.psu) ? FACTOR_ATX3 : FACTOR_OTHER;
  const gpuRecW = b.gpu?.specs.recommended_psu_w ?? 0;
  const recommendedW = loadW > 0 ? roundUpTo50(Math.max(loadW * factor, gpuRecW)) : 0;
  const breakdown: PowerLine[] = [];
  if (b.cpu) breakdown.push({ label: "CPU", watts: cpu.w, note: cpu.source === "listed" ? (b.cpu.brand === "Intel" ? "Maximum Turbo Power" : "PPT") : cpu.source === "amd-ppt-estimate" ? "estimated: TDP × 1.35 (AMD doesn't list PPT)" : "estimated: base power × 2" });
  if (b.gpu) breakdown.push({ label: "Graphics card", watts: gpuW, note: "board power" });
  if (rest.w) breakdown.push({ label: "Everything else", watts: rest.w, note: rest.lines.map((l) => `${l.label} ${l.watts} W`).join(", ") + (rest.w === REST_CAP_W ? " (capped at 100 W)" : "") });
  return { cpuW: cpu.w, cpuSource: cpu.source, gpuW, restW: rest.w, loadW, factor, recommendedW, gpuRecW, breakdown };
}
