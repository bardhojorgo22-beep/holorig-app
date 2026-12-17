/**
 * How each category and part is described in the UI: labels, beginner blurbs (from the Lens' PART_INFO),
 * compact spec chips for lists, and the full spec table for the spec card. Each spec carries a glossary key.
 */
import type { Category, Part } from "../logic/types";

export interface CategoryInfo {
  label: string;
  title: string;
  whatItDoes: string;
  connectsTo: string;
}

export const CATEGORY_INFO: Record<Category, CategoryInfo> = {
  cpu: { label: "CPU", title: "Processor (CPU)", whatItDoes: "The brain: runs your programs and game logic.", connectsTo: "Sits in the motherboard socket, under the cooler." },
  cooler: { label: "CPU cooler", title: "CPU Cooler", whatItDoes: "Pulls heat off the CPU so it stays fast and safe.", connectsTo: "Clamps onto the CPU; its fan plugs into the board." },
  motherboard: { label: "Motherboard", title: "Motherboard", whatItDoes: "The main board every other part plugs into.", connectsTo: "Holds CPU, RAM, GPU and SSD; powered by the PSU." },
  ram: { label: "Memory", title: "Memory (RAM)", whatItDoes: "Fast short-term memory for what's running right now.", connectsTo: "Clicks into the slots right next to the CPU." },
  gpu: { label: "Graphics card", title: "Graphics Card (GPU)", whatItDoes: "Draws every frame you see; matters most for games.", connectsTo: "Long PCIe slot on the board, plus PSU power cables." },
  storage: { label: "Storage", title: "Storage (SSD)", whatItDoes: "Keeps your system, games and files when powered off.", connectsTo: "M.2 drives screw onto the board; SATA drives use a cable." },
  psu: { label: "Power supply", title: "Power Supply (PSU)", whatItDoes: "Turns wall power into safe power for every part.", connectsTo: "Cables run to the board, CPU, GPU and drives." },
  case: { label: "Case", title: "PC Case", whatItDoes: "Holds and protects the parts and moves cool air.", connectsTo: "Board screws in; front USB and power wire to it." },
  fans: { label: "Case fans", title: "Case Fans", whatItDoes: "Push cool air in and warm air out of the case.", connectsTo: "Plug into fan headers on the board (RGB needs its own header)." },
};

export interface SpecLine {
  label: string;
  value: string;
  term?: string;
}

const TIER = ["", "Entry", "Mid", "High", "Flagship"];
const gb = (n: number) => (n >= 1000 ? `${n / 1000} TB` : `${n} GB`);
const yes = (v: boolean | null | undefined) => (v === null || v === undefined ? "Not on file" : v ? "Yes" : "No");
const mm = (v: number | null | undefined) => (v === null || v === undefined ? "Not on file" : `${v} mm`);

/** Full spec table rows. */
export function specLines(p: Part): SpecLine[] {
  const s = p.specs as unknown as Record<string, any>;
  switch (p.category) {
    case "cpu":
      return [
        { label: "Socket", value: s.socket, term: "socket" },
        { label: "Cores / threads", value: `${s.cores ?? "?"} / ${s.threads ?? "?"}`, term: "cores" },
        { label: "Boost clock", value: s.boost_ghz ? `${s.boost_ghz} GHz` : "Not on file", term: "boost" },
        { label: "Power (TDP)", value: `${s.tdp_w} W`, term: "tdp" },
        { label: "Memory", value: s.memory_types.join(" or "), term: "memory_type" },
        ...(s.mem_max_mts ? [{ label: "Official RAM speed", value: Object.entries(s.mem_max_mts).map(([t, v]) => `${t}-${v}`).join(", "), term: "speed" }] : []),
        { label: "Built-in graphics", value: yes(s.igpu), term: "igpu" },
        { label: "Cooler in the box", value: yes(s.box_cooler) },
        { label: "Chipsets", value: s.supported_chipsets.join(", "), term: "chipset" },
        { label: "Performance class", value: TIER[s.perf_tier] || "Not on file", term: "tier" },
      ];
    case "cooler":
      return [
        { label: "Type", value: s.type === "aio" ? "Liquid (AIO)" : s.style === "low-profile" ? "Air, low profile" : "Air tower" },
        s.type === "aio"
          ? { label: "Radiator", value: p.dimensions.radiator_mm ? `${p.dimensions.radiator_mm} mm` : "Not on file", term: "radiator" }
          : { label: "Height", value: mm(p.dimensions.height_mm), term: "height" },
        { label: "Sockets", value: s.sockets ? s.sockets.join(", ") : "Not on file", term: "socket" },
        { label: "Fans", value: s.fan_size_mm ? `${s.fan_count ?? s.fans ?? 1} x ${s.fan_size_mm} mm` : "Not on file" },
        { label: "Rated for", value: s.tdp_rating_w ? `${s.tdp_rating_w} W` : "Not published", term: "cooler_tdp" },
        { label: "RGB", value: yes(s.rgb), term: "rgb" },
      ];
    case "motherboard":
      return [
        { label: "Socket", value: s.socket, term: "socket" },
        { label: "Chipset", value: s.chipset, term: "chipset" },
        { label: "Size", value: s.form_factor, term: "form_factor" },
        { label: "Memory", value: s.memory_type, term: "memory_type" },
        { label: "RAM slots", value: String(s.ram_slots), term: "ram_slots" },
        { label: "Max RAM", value: s.ram_max_gb ? `${s.ram_max_gb} GB` : "Not on file" },
        { label: "Max RAM speed", value: s.ram_max_mts ? `${s.ram_max_mts} MT/s` : "Not on file", term: "speed" },
        { label: "M.2 slots", value: String(s.m2_slots), term: "m2_slots" },
        { label: "SATA ports", value: s.sata_ports ?? "Not on file", term: "sata" },
        { label: "PCIe", value: s.pcie_gen ?? "Not on file", term: "pcie" },
        { label: "Wi-Fi", value: yes(s.wifi) },
        ...(s.lane_sharing ? [{ label: "Lane sharing", value: s.lane_sharing, term: "lanes" }] : []),
      ];
    case "ram":
      return [
        { label: "Type", value: s.memory_type, term: "memory_type" },
        { label: "Capacity", value: `${s.capacity_gb} GB`, term: "capacity" },
        { label: "Sticks", value: `${s.modules} x ${s.module_gb} GB`, term: "sticks" },
        { label: "Speed", value: s.speed_mts ? `${s.speed_mts} MT/s` : "Not on file", term: "speed" },
        { label: "Latency", value: s.cas ? `CL${s.cas}` : "Not on file", term: "cas" },
        { label: "Profile", value: s.profile ?? "Not on file", term: "profile" },
        { label: "Height", value: mm(p.dimensions.height_mm) },
        { label: "RGB", value: yes(s.rgb), term: "rgb" },
      ];
    case "gpu": {
      const pc = s.power_connectors;
      return [
        { label: "VRAM", value: `${s.vram_gb} GB`, term: "vram" },
        { label: "Board power", value: `${s.board_power_w} W`, term: "board_power" },
        { label: "Min. PSU", value: s.psu_min_w ? `${s.psu_min_w} W (${s.psu_min_vendor ?? "GPU maker"})` : "Not on file", term: "psu_min" },
        ...(s.board_psu_w ? [{ label: "Card maker's PSU", value: `${s.board_psu_w} W` }] : []),
        { label: "Length", value: mm(p.dimensions.length_mm), term: "length" },
        { label: "Thickness", value: s.slots ? `${s.slots} slots` : "Not on file", term: "slots" },
        { label: "Fans", value: s.fans ? String(s.fans) : "Not on file" },
        { label: "Power plugs", value: pc ? [pc.pin16 ? `${pc.pin16} x 16-pin` : "", pc.pin8 ? `${pc.pin8} x 8-pin` : ""].filter(Boolean).join(" + ") : "Not on file", term: "connectors" },
        { label: "PCIe", value: s.pcie ?? "Not on file", term: "pcie" },
        { label: "Performance class", value: TIER[s.perf_tier] || "Not on file", term: "tier" },
      ];
    }
    case "storage":
      return [
        { label: "Capacity", value: gb(s.capacity_gb), term: "capacity" },
        { label: "Interface", value: s.interface === "nvme" ? `NVMe Gen${s.gen ?? "?"}` : "SATA", term: "interface" },
        { label: "Form factor", value: s.form_factor === "m2" ? "M.2 2280" : '2.5"' },
        { label: "Read speed", value: s.read_mbps ? `${s.read_mbps.toLocaleString("en-US")} MB/s` : "Not on file", term: "read" },
        { label: "Write speed", value: s.write_mbps ? `${s.write_mbps.toLocaleString("en-US")} MB/s` : "Not on file" },
      ];
    case "psu":
      return [
        { label: "Wattage", value: `${s.wattage_w} W`, term: "wattage" },
        { label: "Efficiency", value: s.efficiency ?? "Not on file", term: "efficiency" },
        { label: "Size", value: s.form_factor === "ATX" ? "ATX" : `${s.form_factor} (small)`, term: "psu_form" },
        { label: "Cables", value: s.modular ?? "Not on file", term: "modular" },
        { label: "16-pin GPU cables", value: s.pcie5_16pin === null ? "Not on file" : String(s.pcie5_16pin), term: "pin16" },
        { label: "8-pin PCIe plugs", value: s.pcie8_count ?? "Not on file", term: "pin8" },
      ];
    case "case":
      return [
        { label: "Size", value: s.form_factor, term: "form_factor" },
        { label: "Boards", value: s.supports_form_factors.join(", "), term: "form_factor" },
        { label: "Max GPU length", value: mm(s.max_gpu_length_mm) + (s.gpu_length_restricted_mm ? ` (${s.gpu_length_restricted_mm} mm ${s.gpu_restricted_layout ?? ""})` : ""), term: "max_gpu" },
        { label: "Max cooler height", value: mm(s.max_cooler_mm), term: "max_cooler" },
        s.radiator_top_mm != null || s.radiator_front_mm != null
          ? { label: "Radiators", value: [`top ${s.radiator_top_mm ? `${s.radiator_top_mm} mm` : s.radiator_top_mm === 0 ? "none" : "?"}`, `front ${s.radiator_front_mm ? `${s.radiator_front_mm} mm` : s.radiator_front_mm === 0 ? "none" : "?"}`].join(", "), term: "radiator" }
          : { label: "Largest radiator", value: s.max_radiator_mm ? `${s.max_radiator_mm} mm${s.radiator_note ? ` (${s.radiator_note.replace(/\.$/, "")})` : ""}` : "Not on file", term: "radiator" },
        { label: "Power supply", value: s.psu_form_factors?.length ? s.psu_form_factors.join(" / ") : "Not on file", term: "psu_form" },
        { label: "GPU thickness", value: s.max_gpu_slots ? `up to ${s.max_gpu_slots} slots` : s.expansion_slots ? `${s.expansion_slots} expansion slots` : "Not on file", term: "slots" },
        { label: "Fan positions", value: s.fan_mounts ? `${s.fan_mounts}${s.fans_included ? ` (${s.fans_included} fans included)` : ""}` : "Not on file", term: "fan_mounts" },
      ];
    case "fans":
      return [
        { label: "Size", value: `${s.size_mm} mm` },
        { label: "In the box", value: `${s.pack_count} fan${s.pack_count > 1 ? "s" : ""}` },
        { label: "Max speed", value: s.max_rpm ? `${s.max_rpm} RPM` : "Not on file" },
        { label: "Airflow", value: s.airflow_cfm ? `${s.airflow_cfm} CFM` : "Not on file", term: "airflow" },
        { label: "Noise", value: s.noise_dba ? `${s.noise_dba} dBA` : "Not on file", term: "noise" },
        { label: "RGB", value: yes(s.rgb), term: "rgb" },
      ];
  }
}

/** 2-4 compact chips for list rows. */
export function specChips(p: Part): { text: string; term?: string }[] {
  const s = p.specs as unknown as Record<string, any>;
  switch (p.category) {
    case "cpu": return [{ text: s.socket, term: "socket" }, { text: `${s.cores}C/${s.threads}T`, term: "cores" }, { text: `${s.tdp_w} W`, term: "tdp" }];
    case "cooler": return [
      { text: s.type === "aio" ? `${p.dimensions.radiator_mm ?? "?"} mm AIO` : s.style === "low-profile" ? "Low profile" : "Air tower", term: s.type === "aio" ? "radiator" : undefined },
      ...(s.type === "air" ? [{ text: p.dimensions.height_mm ? `${p.dimensions.height_mm} mm tall` : "height ?", term: "height" }] : []),
      ...(s.rgb ? [{ text: "RGB", term: "rgb" }] : []),
    ];
    case "motherboard": return [{ text: s.socket, term: "socket" }, { text: s.form_factor, term: "form_factor" }, { text: s.memory_type, term: "memory_type" }, { text: `${s.m2_slots}x M.2`, term: "m2_slots" }];
    case "ram": return [{ text: s.memory_type, term: "memory_type" }, { text: `${s.modules}x${s.module_gb} GB`, term: "sticks" }, ...(s.speed_mts ? [{ text: `${s.speed_mts} MT/s`, term: "speed" }] : [])];
    case "gpu": return [{ text: `${s.vram_gb} GB`, term: "vram" }, { text: `${s.board_power_w} W`, term: "board_power" }, { text: p.dimensions.length_mm ? `${p.dimensions.length_mm} mm` : "length ?", term: "length" }, ...(s.slots ? [{ text: `${s.slots}-slot`, term: "slots" }] : [])];
    case "storage": return [{ text: gb(s.capacity_gb), term: "capacity" }, { text: s.interface === "nvme" ? `NVMe Gen${s.gen ?? "?"}` : 'SATA 2.5"', term: "interface" }];
    case "psu": return [{ text: `${s.wattage_w} W`, term: "wattage" }, { text: (s.efficiency ?? "").replace("80+ ", ""), term: "efficiency" }, ...(s.form_factor !== "ATX" ? [{ text: s.form_factor, term: "psu_form" }] : [])];
    case "case": return [{ text: s.form_factor, term: "form_factor" }, { text: `GPU ≤ ${s.max_gpu_length_mm ?? "?"} mm`, term: "max_gpu" }, { text: `Cooler ≤ ${s.max_cooler_mm ?? "?"} mm`, term: "max_cooler" }];
    case "fans": return [{ text: `${s.pack_count}x ${s.size_mm} mm` }, ...(s.airflow_cfm ? [{ text: `${s.airflow_cfm} CFM`, term: "airflow" }] : []), ...(s.rgb ? [{ text: "RGB", term: "rgb" }] : [])];
  }
}
