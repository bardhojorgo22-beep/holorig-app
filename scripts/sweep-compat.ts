/**
 * Replays the compatibility rules over the whole catalogue and prints anything that can't be right:
 *   npx vite-node scripts/sweep-compat.ts            (exit code 1 when something is wrong)
 * Every CPU x board, memory x board x CPU, card x case, cooler x case x CPU, PSU x card x CPU, PSU x case and all sets of
 * up to 3 drives on every board. The expected answers come from the tables below (AMD's and Intel's own socket and chipset
 * lists), not from the rules, so a wrong rule or a wrong spec both show up.
 */
import { catalog } from "../src/logic/catalog";
import { evaluate, type Evaluation } from "../src/logic/compat";
import { emptyBuild, type Build, type Category, type Part } from "../src/logic/types";
import { sq } from "../src/ui/sq";
import { setPriceToday } from "../src/logic/prices";

setPriceToday("2026-12-28");
const cat = catalog();
const all = <C extends Category>(c: C) => cat.list(c) as Part<C>[];
const bad = new Map<string, string[]>();
const flag = (what: string, where: string) => { const l = bad.get(what) ?? []; l.push(where); bad.set(what, l); };
const build = (b: Partial<Build>): Build => ({ ...emptyBuild(), ...b });
const texts = new Map<string, string>();
const has = (e: Evaluation, code: string, sev?: string) => e.issues.some((i) => i.code === code && (!sev || i.severity === sev));

/** Wording no visitor should ever see. */
const UGLY: [string, RegExp][] = [
  ["undefined/null/NaN", /\b(undefined|null|NaN|Infinity)\b|\[object/],
  ["double space or space before punctuation", /  | [.,;:!?](?:\s|$)/],
  ["1 with a plural", /(?<![\d.])1 (drives|slots|ports|plugs|cables|fans|sticks|bays|kits|cores|positions)\b/],
  ["plural number with a singular", /(?<!M\.)\b([2-9]|\d{2,}) (drive|slot|port|plug|cable|fan|stick|bay|kit|position)\b(?! ?(speed|bays|positions|slots))/],
  ["a/an", /\ba (8\d*|11|18|ATX|E-ATX|SFX|AM[45]|LGA|M\.2|NVMe|SSD|X[678]\d0|RTX|RX|i[3579])\b|\ban (Micro|Mini|DDR|B\d|Z\d|H\d|PCIe|PSU|Gen)/],
  ["empty value", /\(\)|: \.|, \.|\b(is|are|has|takes|to|of) \./],
  ["em dash", /—/],
  ["long decimal", /\d\.\d{3,}(?! ?W)/],
];
function check(b: Build, where: string): Evaluation {
  const e = evaluate(b, cat);
  for (const i of e.issues) for (const t of [i.title, i.message, i.why, i.howTo]) if (!texts.has(t)) {
    texts.set(t, `${i.code} ${where}`);
    for (const [what, re] of UGLY) if (re.test(t.replace(/BIOS list: .*/, ""))) flag(`wording: ${what}`, `${i.code}: ${t}`);
    if (sq(t) === t) flag("not in Albanian", `${i.code}: ${t}`);
  }
  const has2 = (a: string, b: string) => e.issues.some((i) => i.code === a) && e.issues.some((i) => i.code === b);
  if (has2("PWR-GPU-PIGTAIL", "PWR-GPU-8PIN")) flag("asks for cables the power supply doesn't have", where);
  const seen = new Set<string>();
  for (const i of e.issues) {
    const k = `${i.code}|${i.message}`;
    if (seen.has(k)) flag("same issue twice", `${where}: ${k}`);
    seen.add(k);
    if (i.severity === "error" && !i.fix.length) flag("error without a fix category", `${where}: ${i.code}`);
  }
  return e;
}

// ------------------------------------------------------------------------------ CPU x board
/** AMD's and Intel's socket/chipset lists: [CPU family, chipsets it runs on with a new enough BIOS]. */
const RUNS_ON: [RegExp, RegExp][] = [
  [/^Ryzen (7000|8000|9000)/, /^(A620|B650E?|X670E?|B840|B850|X870E?)$/],
  [/^Ryzen 5000G?$/, /^(A520|B550|X570S?|B450|X470)$/],
  [/^Core 1[234]th Gen$/, /^(H610|B660|H670|Z690|B760|H770|Z790)$/],
  [/^Core Ultra 200S( Plus)?$/, /^(H810|B860|Z890|Q870|W880)$/],
];
for (const cpu of all("cpu")) for (const mb of all("motherboard")) {
  const e = check(build({ cpu: cpu.id, motherboard: mb.id }), `${cpu.id} + ${mb.id}`);
  const row = RUNS_ON.find(([f]) => f.test(cpu.specs.family ?? ""));
  if (!row) { flag("CPU family without a chipset list", cpu.id); continue; }
  const ok = row[1].test(mb.specs.chipset), says = !e.issues.some((i) => i.severity === "error" && i.parts.includes("cpu") && i.parts.includes("motherboard"));
  if (ok !== says) flag(ok ? "supported pair says it won't fit" : "unsupported pair passes", `${cpu.id} + ${mb.id}`);
  const memOk = cpu.specs.memory_types.includes(mb.specs.memory_type);
  if (ok && !memOk) flag("board's memory type isn't on the CPU's list", `${cpu.id} + ${mb.id}`);
}
// ------------------------------------------------------------------------------ memory
for (const mb of all("motherboard")) {
  const cpu = all("cpu").find((c) => c.specs.socket === mb.specs.socket)!;
  for (const ram of all("ram")) for (const qty of [1, 2]) {
    const e = check(build({ cpu: cpu.id, motherboard: mb.id, ram: { id: ram.id, qty } }), `${ram.id} x${qty} + ${mb.id}`);
    const fits = ram.specs.type === mb.specs.memory_type && ram.specs.sticks * qty <= mb.specs.dimm_slots;
    if (fits === e.issues.some((i) => i.severity === "error" && i.code.startsWith("RAM-") && i.code !== "RAM-CAPACITY")) flag("memory fit is wrong", `${ram.id} x${qty} + ${mb.id}`);
  }
}
for (const cpu of all("cpu")) for (const ram of all("ram")) check(build({ cpu: cpu.id, ram: { id: ram.id, qty: 1 } }), `${cpu.id} + ${ram.id}`);
// ------------------------------------------------------------------------------ drives
const NV = ["samsung-990-pro-2tb", "samsung-9100-pro-2tb", "kingston-nv3-1tb"].filter((id) => cat.get(id));
const sets: string[][] = [[]];
for (const d of all("storage")) sets.push([d.id], [d.id, d.id], [d.id, NV[0]]);
for (const s of all("storage").filter((d) => d.specs.type !== "NVMe SSD")) sets.push([NV[0], NV[1], s.id], [NV[0], NV[1], NV[2], s.id], [s.id, s.id, s.id, s.id]);
sets.push([...NV, NV[0]]);
for (const mb of all("motherboard")) {
  const cpus = [...new Map(all("cpu").filter((c) => c.specs.socket === mb.specs.socket).map((c) => [c.specs.family, c])).values()];
  for (const cpu of cpus) for (const set of sets) {
    const e = check(build({ cpu: cpu.id, motherboard: mb.id, storage: set }), `${mb.id} ${cpu.id} [${set.join(", ")}]`);
    if (e.drives.length !== set.length) flag("drive missing from the slot list", `${mb.id} [${set}]`);
    const used = e.drives.filter((d) => d.slot && d.slot !== "SATA").map((d) => d.slot);
    if (new Set(used).size !== used.length) flag("two drives in one slot", `${mb.id} [${set}]`);
    const left = e.drives.some((d) => !d.slot), err = e.issues.some((i) => i.severity === "error" && i.code.startsWith("STO-"));
    if (left !== err) flag("a drive without a slot but no error (or the other way round)", `${mb.id} ${cpu.id} [${set}]`);
  }
}
// ------------------------------------------------------------------------------ case, cooler, card, PSU
const near = (a: number, b: number) => a > b;
for (const pc of all("case")) {
  for (const gpu of all("gpu")) {
    const e = check(build({ case: pc.id, gpu: gpu.id }), `${gpu.id} in ${pc.id}`), s = pc.specs;
    const long = s.max_gpu_length_mm != null && gpu.specs.length_mm != null && near(gpu.specs.length_mm, s.max_gpu_length_mm);
    if (long !== e.issues.some((i) => i.code === "CASE-GPU-LEN" && (i.severity === "error" || i.likelyError))) flag("card length verdict is wrong", `${gpu.id} in ${pc.id}`);
  }
  for (const mb of all("motherboard")) {
    const e = check(build({ case: pc.id, motherboard: mb.id }), `${mb.id} in ${pc.id}`);
    // a case that takes a bigger board also takes the smaller ones (its standoffs include theirs)
    const sizes = ["Mini-ITX", "Micro-ATX", "ATX", "E-ATX"], biggest = Math.max(...pc.specs.motherboard_support.map((x) => sizes.indexOf(x)));
    const fits = sizes.indexOf(mb.specs.form_factor) <= biggest;
    if (fits === has(e, "CASE-MB")) flag("board size verdict looks wrong", `${mb.id} (${mb.specs.form_factor}) in ${pc.id} (${pc.specs.motherboard_support.join("/")})`);
  }
  for (const cooler of all("cooler")) for (const cpu of [all("cpu").find((c) => c.specs.socket === "AM5")!, all("cpu").find((c) => c.specs.socket === "LGA1851")!]) check(build({ case: pc.id, cooler: cooler.id, cpu: cpu.id }), `${cooler.id} in ${pc.id}`);
  for (const cooler of all("cooler").filter((c) => c.specs.type === "aio")) for (const gpu of [all("gpu")[0], all("gpu").at(-1)!]) check(build({ case: pc.id, cooler: cooler.id, gpu: gpu.id }), `${cooler.id} + ${gpu.id} in ${pc.id}`);
  for (const psu of all("psu")) check(build({ case: pc.id, psu: psu.id }), `${psu.id} in ${pc.id}`);
  for (const cpu of all("cpu").filter((c) => c.specs.cooler_included)) check(build({ case: pc.id, cpu: cpu.id }), `${cpu.id} boxed cooler in ${pc.id}`);
  for (const d of all("storage")) check(build({ case: pc.id, storage: [d.id, d.id] }), `2x ${d.id} in ${pc.id}`);
  for (const fan of all("fan")) for (const qty of [1, 4]) check(build({ case: pc.id, fan: { id: fan.id, qty } }), `${qty}x ${fan.id} in ${pc.id}`);
}
for (const psu of all("psu")) for (const gpu of all("gpu")) for (const cpu of all("cpu")) {
  const e = check(build({ psu: psu.id, gpu: gpu.id, cpu: cpu.id }), `${cpu.id} + ${gpu.id} on ${psu.id}`);
  const weak = has(e, "PSU-WATT-ERROR"), rec = gpu.specs.recommended_psu_w ?? 0;
  if (weak && psu.specs.wattage_w >= Math.max(rec, 1) && psu.specs.wattage_w >= 850) flag("PSU at the card maker's size called too weak", `${cpu.id} + ${gpu.id} (${rec} W) on ${psu.specs.wattage_w} W`);
  if (!e.issues.some((i) => i.severity !== "info" && /^(PSU|PWR)-/.test(i.code)) && psu.specs.wattage_w < rec) flag("PSU below the card maker's size passes", `${gpu.id} on ${psu.id}`);
}
for (const cooler of all("cooler")) for (const cpu of all("cpu")) {
  const e = check(build({ cooler: cooler.id, cpu: cpu.id }), `${cooler.id} on ${cpu.id}`);
  if (cooler.specs.supported_sockets.includes(cpu.specs.socket) === has(e, "COOL-SOCKET")) flag("cooler socket verdict is wrong", `${cooler.id} on ${cpu.id}`);
}
for (const ram of all("ram")) for (const cooler of all("cooler")) check(build({ ram: { id: ram.id, qty: 1 }, cooler: cooler.id }), `${ram.id} under ${cooler.id}`);
for (const cpu of all("cpu")) for (const mb of all("motherboard").filter((m) => m.specs.socket === cpu.specs.socket)) for (const gpu of [null, "asus-prime-geforce-rtx-5070-12gb-oc", "asrock-intel-arc-b580-challenger-12gb-oc"]) check(build({ cpu: cpu.id, motherboard: mb.id, gpu }), `${cpu.id} + ${mb.id} + ${gpu}`);

if (process.argv.includes("--texts")) for (const [t, w] of [...texts].sort((a, b) => a[1].localeCompare(b[1]))) console.log(`${w.split(" ")[0]}\t${t}`);
for (const [what, l] of bad) { console.log(`\n${what}: ${l.length}`); for (const x of l.slice(0, 25)) console.log(`   ${x}`); }
console.log(`\n${texts.size} different sentences checked, ${bad.size} kinds of problem`);
process.exitCode = bad.size ? 1 : 0;
