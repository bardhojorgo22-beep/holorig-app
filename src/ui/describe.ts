/**
 * How each category and part is described in the UI: labels, beginner blurbs (from the Lens' PART_INFO),
 * compact spec chips for lists, and the full spec table for the spec card. Each spec carries a glossary key.
 */
import { cpuPower } from "../logic/power";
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
  fan: { label: "Case fans", title: "Case Fans", whatItDoes: "Push cool air in and warm air out of the case.", connectsTo: "Plug into fan headers on the board (RGB needs its own header)." },
};

export interface SpecLine {
  label: string;
  value: string;
  term?: string;
  /** The maker's page didn't confirm this value. */
  unverified?: boolean;
}

const gb = (n: number) => (n >= 1000 ? `${+(n / 1000).toFixed(2)} TB` : `${n} GB`);
const yes = (v: boolean | null | undefined) => (v === null || v === undefined ? "Not stated" : v ? "Yes" : "No");
const mm = (v: number | null | undefined) => (v === null || v === undefined ? "Not stated" : `${v} mm`);
const or = (v: unknown, suffix = "") => (v === null || v === undefined || v === "" ? "Not stated" : `${v}${suffix}`);
const RAD_POS = ["top", "front", "side", "bottom", "rear"] as const;

/** Full spec table rows. Each row knows which data field it shows, so unconfirmed values get flagged. */
export function specLines(p: Part): SpecLine[] {
  const rows: (SpecLine & { path?: string | string[] })[] = (() => {
    switch (p.category) {
      case "cpu": {
        const s = (p as Part<"cpu">).specs;
        return [
          { label: "Socket", value: s.socket, term: "socket", path: "specs.socket" },
          { label: "Cores / threads", value: `${s.cores} / ${s.threads}`, term: "cores", path: "specs.cores" },
          { label: "Clock (base / boost)", value: `${or(s.base_clock_ghz, " GHz")} / ${or(s.boost_clock_ghz, " GHz")}`, term: "boost", path: "specs.boost_clock_ghz" },
          { label: p.brand === "Intel" ? "Base power" : "TDP", value: `${s.tdp_w} W`, term: "tdp", path: "specs.tdp_w" },
          { label: p.brand === "Intel" ? "Max turbo power" : "Max power (PPT)", value: or(s.max_power_w, " W"), term: "max_power", path: "specs.max_power_w" },
          { label: "Memory", value: s.memory_types.join(" or "), term: "memory_type", path: "specs.memory_types" },
          { label: "Official RAM speed", value: [s.max_memory_speed_ddr5 ? `DDR5-${s.max_memory_speed_ddr5}` : "", s.max_memory_speed_ddr4 ? `DDR4-${s.max_memory_speed_ddr4}` : ""].filter(Boolean).join(", ") || "Not stated", term: "speed", path: ["specs.max_memory_speed_ddr5", "specs.max_memory_speed_ddr4"] },
          { label: "Built-in graphics", value: s.integrated_graphics ? s.igpu_name ?? "Yes" : "No", term: "igpu", path: "specs.integrated_graphics" },
          { label: "Cooler in the box", value: s.cooler_included ? s.cooler_name ?? "Yes" : yes(s.cooler_included), path: "specs.cooler_included" },
          { label: "PCIe", value: or(s.pcie_version), term: "pcie", path: "specs.pcie_version" },
          { label: "Series", value: s.series, path: "specs.series" },
        ];
      }
      case "cooler": {
        const s = (p as Part<"cooler">).specs;
        return [
          { label: "Type", value: s.type === "aio" ? "Liquid (AIO)" : s.low_profile ? "Air, low profile" : "Air tower" },
          s.type === "aio"
            ? { label: "Radiator", value: `${or(s.radiator_mm, " mm")}${s.radiator_thickness_mm ? `, ${s.radiator_thickness_mm} mm thick` : ""}`, term: "radiator", path: "specs.radiator_mm" }
            : { label: "Height", value: mm(s.height_mm), term: "height", path: "specs.height_mm" },
          { label: "Sockets", value: s.supported_sockets.join(", "), term: "socket", path: "specs.supported_sockets" },
          { label: "Fans", value: s.fan_size_mm ? `${s.fan_count ?? "?"} x ${s.fan_size_mm} mm` : "Not stated", path: ["specs.fan_count", "specs.fan_size_mm"] },
          ...(s.type === "air" ? [{ label: "RAM clearance", value: mm(s.ram_clearance_mm), term: "ram_clearance", path: "specs.ram_clearance_mm" }] : []),
          { label: "Rated for", value: s.tdp_rating_w ? `${s.tdp_rating_w} W` : "Not published", term: "cooler_tdp", path: "specs.tdp_rating_w" },
          { label: "RGB", value: yes(s.rgb), term: "rgb", path: "specs.rgb" },
        ];
      }
      case "motherboard": {
        const s = (p as Part<"motherboard">).specs;
        return [
          { label: "Socket", value: s.socket, term: "socket", path: "specs.socket" },
          { label: "Chipset", value: s.chipset, term: "chipset", path: "specs.chipset" },
          { label: "Size", value: s.form_factor, term: "form_factor", path: "specs.form_factor" },
          { label: "Memory", value: `${s.memory_type}, ${s.dimm_slots} slots`, term: "memory_type", path: ["specs.memory_type", "specs.dimm_slots"] },
          { label: "Max RAM", value: `${or(s.max_memory_gb, " GB")}${s.max_memory_speed_mts ? ` · up to ${s.max_memory_speed_mts} MT/s` : ""}`, term: "speed", path: ["specs.max_memory_gb", "specs.max_memory_speed_mts"] },
          { label: "M.2 slots", value: s.m2_slots.map((m) => `${m.name} (Gen${m.pcie_gen}${m.sata ? ", SATA too" : ""})`).join(", ") || "None", term: "m2_slots", path: "specs.m2_slots" },
          { label: "SATA ports", value: or(s.sata_ports), term: "sata", path: "specs.sata_ports" },
          { label: "Graphics slot", value: s.pcie_x16_slots[0] ? `PCIe ${s.pcie_x16_slots[0].pcie_gen}.0 x${s.pcie_x16_slots[0].electrical_lanes}` : "Not stated", term: "pcie", path: "specs.pcie_x16_slots" },
          { label: "BIOS Flashback", value: yes(s.bios_flashback), term: "flashback", path: "specs.bios_flashback" },
          { label: "Wi-Fi / LAN", value: `${s.wifi ?? "No Wi-Fi"} · ${or(s.lan)}`, path: "specs.wifi" },
          { label: "Front USB-C header", value: yes(s.usb_c_front_header), path: "specs.usb_c_front_header" },
          { label: "CPU support", value: s.cpu_support.join(", ") || "Not stated", path: "specs.cpu_support" },
          ...(s.bios_update_notes ? [{ label: "BIOS note", value: s.bios_update_notes, path: "specs.bios_update_notes" }] : []),
          ...(s.lane_sharing_notes.length ? [{ label: "Lane sharing", value: s.lane_sharing_notes.join(" "), term: "lanes", path: "specs.lane_sharing_notes" }] : []),
        ];
      }
      case "ram": {
        const s = (p as Part<"ram">).specs;
        return [
          { label: "Type", value: s.type, term: "memory_type", path: "specs.type" },
          { label: "Capacity", value: `${s.capacity_gb} GB (${s.sticks} x ${s.capacity_per_stick_gb} GB)`, term: "sticks", path: "specs.capacity_gb" },
          { label: "Speed", value: `${s.speed_mts} MT/s`, term: "speed", path: "specs.speed_mts" },
          { label: "Latency", value: s.cas_latency ? `CL${s.cas_latency}${s.timings ? ` (${s.timings})` : ""}` : "Not stated", term: "cas", path: "specs.cas_latency" },
          { label: "Voltage", value: or(s.voltage_v, " V"), path: "specs.voltage_v" },
          { label: "Profiles", value: s.profiles.join(", ") || "Not stated", term: "profile", path: "specs.profiles" },
          { label: "Height", value: mm(s.height_mm), term: "height", path: "specs.height_mm" },
          { label: "RGB", value: yes(s.rgb), term: "rgb", path: "specs.rgb" },
        ];
      }
      case "gpu": {
        const s = (p as Part<"gpu">).specs;
        return [
          { label: "Chip", value: s.chip, path: "specs.chip" },
          { label: "Video memory", value: `${s.vram_gb} GB ${s.vram_type ?? ""}`.trim(), term: "vram", path: "specs.vram_gb" },
          { label: "Board power", value: `${s.board_power_w} W`, term: "board_power", path: "specs.board_power_w" },
          { label: "Recommended PSU", value: or(s.recommended_psu_w, " W"), term: "psu_min", path: "specs.recommended_psu_w" },
          { label: "Power plugs", value: s.power_connectors.join(", ") || "Not stated", term: "connectors", path: "specs.power_connectors" },
          { label: "Length", value: mm(s.length_mm), term: "length", path: "specs.length_mm" },
          { label: "Thickness", value: `${s.slot_thickness ? `${s.slot_thickness} slots` : "Slots not stated"}${p.dimensions.thickness_mm ? ` (${p.dimensions.thickness_mm} mm)` : ""}`, term: "slots", path: "specs.slot_thickness" },
          { label: "Height off the slot", value: mm(p.dimensions.width_mm), path: "dimensions.width_mm" },
          { label: "Fans", value: or(s.fan_count), path: "specs.fan_count" },
          { label: "Interface", value: or(s.pcie_interface), term: "pcie", path: "specs.pcie_interface" },
          { label: "Outputs", value: or(s.outputs), path: "specs.outputs" },
        ];
      }
      case "storage": {
        const s = (p as Part<"storage">).specs;
        return [
          { label: "Type", value: s.type, term: "interface", path: "specs.type" },
          { label: "Capacity", value: gb(s.capacity_gb), term: "capacity", path: "specs.capacity_gb" },
          { label: "Interface", value: s.interface, path: "specs.interface" },
          { label: "Form factor", value: s.form_factor, path: "specs.form_factor" },
          { label: "Read / write", value: `${s.read_mbps ? `${s.read_mbps.toLocaleString("en-US")} MB/s` : "?"} / ${s.write_mbps ? `${s.write_mbps.toLocaleString("en-US")} MB/s` : "?"}`, term: "read", path: ["specs.read_mbps", "specs.write_mbps"] },
          ...(s.rpm ? [{ label: "Spindle speed", value: `${s.rpm} RPM`, path: "specs.rpm" }] : []),
          ...(s.type !== "HDD" ? [{ label: "Cache", value: or(s.cache), path: "specs.cache" }, { label: "Endurance", value: s.tbw ? `${s.tbw} TBW` : "Not stated", path: "specs.tbw" }] : []),
          ...(s.type === "NVMe SSD" ? [{ label: "Heatsink", value: yes(s.heatsink), path: "specs.heatsink" }] : []),
        ];
      }
      case "psu": {
        const s = (p as Part<"psu">).specs;
        return [
          { label: "Wattage", value: `${s.wattage_w} W`, term: "wattage", path: "specs.wattage_w" },
          { label: "Efficiency", value: `${s.efficiency ?? "Not stated"}${s.cybenetics ? ` · Cybenetics ${s.cybenetics}` : ""}`, term: "efficiency", path: "specs.efficiency" },
          { label: "Standard", value: `${s.atx_version ?? "Not stated"}${s.pcie_version ? ` · ${s.pcie_version}` : ""}`, term: "atx3", path: "specs.atx_version" },
          { label: "Size", value: `${s.form_factor}${p.dimensions.depth_mm ? `, ${p.dimensions.depth_mm} mm long` : ""}`, term: "psu_form", path: "specs.form_factor" },
          { label: "Cables", value: s.modular ? { full: "Fully modular", semi: "Semi-modular", none: "Fixed (not modular)" }[s.modular] : "Not stated", term: "modular", path: "specs.modular" },
          { label: "16-pin GPU cables", value: s.connector_12v2x6_count == null ? "Not stated" : `${s.connector_12v2x6_count}${s.connector_16pin_type ? ` (${s.connector_16pin_type})` : ""}`, term: "pin16", path: "specs.connector_12v2x6_count" },
          { label: "8-pin PCIe plugs", value: or(s.pcie_8pin_count), term: "pin8", path: "specs.pcie_8pin_count" },
          { label: "Warranty", value: or(s.warranty_years, " years"), path: "specs.warranty_years" },
        ];
      }
      case "case": {
        const s = (p as Part<"case">).specs;
        const rads = RAD_POS.filter((k) => (s.radiator_support?.[k] ?? []).length).map((k) => `${k} ${(s.radiator_support[k] ?? []).join("/")}`).join(" · ");
        return [
          { label: "Type", value: `${s.type}${s.volume_l ? `, ${s.volume_l} litres` : ""}`, term: "form_factor", path: "specs.type" },
          { label: "Boards", value: s.motherboard_support.join(", "), term: "form_factor", path: "specs.motherboard_support" },
          { label: "Max GPU length", value: mm(s.max_gpu_length_mm), term: "max_gpu", path: "specs.max_gpu_length_mm" },
          { label: "Max cooler height", value: `${mm(s.max_cooler_height_mm)}${s.max_cooler_height_no_bracket_mm ? ` (${s.max_cooler_height_no_bracket_mm} mm without the side fan bracket)` : ""}`, term: "max_cooler", path: ["specs.max_cooler_height_mm", "specs.max_cooler_height_no_bracket_mm"] },
          { label: "Radiators (mm)", value: rads || "None listed", term: "radiator", path: "specs.radiator_support" },
          { label: "Power supply", value: `${s.psu_form_factor?.join(" / ") || "Not stated"}${s.max_psu_length_mm ? `, up to ${s.max_psu_length_mm} mm` : ""}`, term: "psu_form", path: ["specs.psu_form_factor", "specs.max_psu_length_mm"] },
          { label: "Expansion slots", value: or(s.expansion_slots), term: "slots", path: "specs.expansion_slots" },
          { label: "Fans", value: `${s.fan_mounts ? `${s.fan_mounts} positions` : "Positions not stated"}${s.included_fans ? `; included: ${s.included_fans}` : ""}`, term: "fan_mounts", path: ["specs.fan_mounts", "specs.included_fans"] },
          { label: "Drive bays", value: s.drive_bays ? `${s.drive_bays["3.5"] ?? "?"} x 3.5", ${s.drive_bays["2.5"] ?? "?"} x 2.5"` : "Not stated", path: "specs.drive_bays" },
          { label: "Front USB-C", value: yes(s.front_usb_c), path: "specs.front_usb_c" },
          { label: "Side panel", value: or(s.side_panel), path: "specs.side_panel" },
          { label: "Outside size", value: p.dimensions.length_mm ? `${p.dimensions.length_mm} x ${p.dimensions.width_mm} x ${p.dimensions.height_mm} mm` : "Not stated", path: "dimensions.length_mm" },
        ];
      }
      case "fan": {
        const s = (p as Part<"fan">).specs;
        return [
          { label: "Size", value: `${s.size_mm} mm`, path: "specs.size_mm" },
          { label: "In the box", value: `${s.pack_count} fan${s.pack_count > 1 ? "s" : ""}`, path: "specs.pack_count" },
          { label: "Speed", value: s.rpm_max ? `${s.rpm_min ? `${s.rpm_min}-` : "up to "}${s.rpm_max} RPM` : "Not stated", path: "specs.rpm_max" },
          { label: "Airflow", value: or(s.airflow_cfm, " CFM"), term: "airflow", path: "specs.airflow_cfm" },
          { label: "Static pressure", value: or(s.static_pressure_mmh2o, " mmH2O"), path: "specs.static_pressure_mmh2o" },
          { label: "Noise", value: or(s.noise_dba, " dBA"), term: "noise", path: "specs.noise_dba" },
          { label: "Connector", value: or(s.connector), path: "specs.connector" },
          { label: "RGB", value: yes(s.rgb), term: "rgb", path: "specs.rgb" },
        ];
      }
    }
  })();
  return rows.map(({ path, ...r }) => {
    const paths = path ? (Array.isArray(path) ? path : [path]) : [];
    return paths.some((x) => p.unverified.includes(x)) ? { ...r, unverified: true } : r;
  });
}

/** 2-4 compact chips for list rows. */
export function specChips(p: Part): { text: string; term?: string }[] {
  switch (p.category) {
    case "cpu": {
      const s = (p as Part<"cpu">).specs, { w, source } = cpuPower(p as Part<"cpu">);
      // full-load power for both brands: Intel lists it, AMD's is worked out from the TDP, so the two can be compared
      return [{ text: s.socket, term: "socket" }, { text: `${s.cores}C/${s.threads}T`, term: "cores" }, { text: `up to ${source === "listed" ? "" : "about "}${Math.round(w)} W`, term: "max_power" }];
    }
    case "cooler": { const s = (p as Part<"cooler">).specs; return [
      { text: s.type === "aio" ? `${s.radiator_mm ?? "?"} mm AIO` : s.low_profile ? "Low profile" : "Air tower", term: s.type === "aio" ? "radiator" : undefined },
      ...(s.type === "air" ? [{ text: s.height_mm ? `${s.height_mm} mm tall` : "height ?", term: "height" }] : []),
      ...(s.rgb ? [{ text: "RGB", term: "rgb" }] : []),
    ]; }
    case "motherboard": { const s = (p as Part<"motherboard">).specs; return [{ text: s.socket, term: "socket" }, { text: s.form_factor, term: "form_factor" }, { text: s.memory_type, term: "memory_type" }, { text: `${s.m2_slots.length}x M.2`, term: "m2_slots" }]; }
    case "ram": { const s = (p as Part<"ram">).specs; return [{ text: s.type, term: "memory_type" }, { text: `${s.sticks}x${s.capacity_per_stick_gb} GB`, term: "sticks" }, { text: `${s.speed_mts} MT/s`, term: "speed" }]; }
    case "gpu": { const s = (p as Part<"gpu">).specs; return [{ text: `${s.vram_gb} GB`, term: "vram" }, { text: `${s.board_power_w} W`, term: "board_power" }, { text: s.length_mm ? `${s.length_mm} mm` : "length ?", term: "length" }, ...(s.slot_thickness ? [{ text: `${s.slot_thickness}-slot`, term: "slots" }] : [])]; }
    case "storage": { const s = (p as Part<"storage">).specs; return [{ text: gb(s.capacity_gb), term: "capacity" }, { text: s.type === "NVMe SSD" ? `NVMe Gen${s.pcie_gen ?? "?"}` : s.type === "HDD" ? 'HDD 3.5"' : 'SATA 2.5"', term: "interface" }]; }
    case "psu": { const s = (p as Part<"psu">).specs; return [{ text: `${s.wattage_w} W`, term: "wattage" }, ...(s.efficiency ? [{ text: s.efficiency.replace("80 PLUS ", ""), term: "efficiency" }] : []), ...(s.form_factor !== "ATX" ? [{ text: s.form_factor, term: "psu_form" }] : []), ...(s.atx_version === "ATX 3.1" ? [{ text: "ATX 3.1", term: "atx3" }] : [])]; }
    case "case": { const s = (p as Part<"case">).specs; return [{ text: s.type, term: "form_factor" }, ...(s.volume_l ? [{ text: `${s.volume_l} L` }] : []), { text: `GPU ≤ ${s.max_gpu_length_mm ?? "?"} mm`, term: "max_gpu" }, { text: `Cooler ≤ ${s.max_cooler_height_mm ?? "?"} mm`, term: "max_cooler" }]; }
    case "fan": { const s = (p as Part<"fan">).specs; return [{ text: `${s.pack_count}x ${s.size_mm} mm` }, ...(s.airflow_cfm ? [{ text: `${s.airflow_cfm} CFM`, term: "airflow" }] : []), ...(s.rgb ? [{ text: "RGB", term: "rgb" }] : [])]; }
  }
}

/** One plain-English line for the part panel header ("Small Mini-ITX case, 16 L"). */
export function summaryLine(p: Part): string {
  const s = p.specs as Record<string, any>;
  const gbtxt = (n: number) => (n >= 1000 ? `${n / 1000} TB` : `${n} GB`);
  switch (p.category) {
    case "cpu": return `${s.cores}-core, ${s.threads}-thread ${s.socket} processor${s.cooler_included ? ", cooler in the box" : ", no cooler in the box"}${s.integrated_graphics ? ", with graphics" : ""}`;
    case "cooler": return s.type === "aio" ? `${s.radiator_mm ?? "?"} mm liquid cooler (AIO)` : `${s.low_profile ? "Low-profile" : "Tower"} air cooler, ${s.height_mm ?? "?"} mm tall`;
    case "motherboard": return `${s.form_factor} ${s.chipset} board for ${s.socket}, ${s.memory_type}${s.wifi ? ", Wi-Fi" : ""}`;
    case "ram": return `${s.capacity_gb} GB ${s.type} kit (${s.sticks} × ${s.capacity_per_stick_gb} GB), ${s.speed_mts} MT/s${s.cas_latency ? ` CL${s.cas_latency}` : ""}`;
    case "gpu": return `${s.chip} with ${s.vram_gb} GB, ${s.length_mm ? `${s.length_mm} mm long` : "length not stated"}, ${s.board_power_w} W`;
    case "storage": return `${gbtxt(s.capacity_gb)} ${s.type === "NVMe SSD" ? `NVMe SSD${s.pcie_gen ? ` (PCIe ${s.pcie_gen}.0)` : ""}` : s.type === "HDD" ? "hard drive" : "SATA SSD"}`;
    case "psu": return `${s.wattage_w} W ${s.form_factor} power supply${s.efficiency ? `, ${s.efficiency}` : ""}`;
    case "case": return `${s.volume_l && s.volume_l < 25 ? "Small " : ""}${s.type} case${s.volume_l ? `, ${s.volume_l} L` : ""}`;
    case "fan": return `${s.pack_count > 1 ? `${s.pack_count} × ` : ""}${s.size_mm} mm case fan${s.pwm ? ", PWM" : ""}`;
  }
  return "";
}
