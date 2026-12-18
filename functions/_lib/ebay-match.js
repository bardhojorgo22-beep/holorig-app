/**
 * Strict eBay listing matcher: decides whether a listing title is exactly our part, new and alone.
 * Plain JS (no deps) so the Pages Function, the unit tests and scripts/ebay-match-report.mjs share it.
 *
 * Rule of thumb: when in doubt, reject. A missing eBay price is fine; a wrong one is not (DECISIONS 65).
 * A title matches a part when:
 *   - it names the brand (or a known alias: WD for SanDisk, AORUS for Gigabyte…);
 *   - it has every "identity" word of the model (chip number, line name, Ti/XT/X3D, board suffix…), or the MPN;
 *   - it has no variant word the model lacks (Ti, Super, XT, X3D, Plus, WiFi, RGB, SE, Pro, Max…);
 *   - sizes agree: VRAM, memory capacity and kit layout, drive capacity, PSU watts, DDR generation, CPU codes;
 *   - it isn't used, broken, a bundle, a lot, a laptop, a PC, a tray CPU, a pack, or an accessory for the part.
 */

/** eBay US leaf categories per part category (Browse `category_ids`). */
export const EBAY_CATEGORY = {
  cpu: "164",
  gpu: "27386",
  motherboard: "1244",
  ram: "170083",
  storage: "175669",
  psu: "42017",
  case: "42014",
  cooler: "131486",
  fan: "131487",
};

const BRAND_ALIASES = {
  sandisk: ["sandisk", "wd", "western digital"],
  "western digital": ["wd", "western digital", "sandisk"],
  gigabyte: ["gigabyte", "aorus"],
  "be quiet!": ["be quiet"],
  teamgroup: ["teamgroup", "team group", "t-force", "tforce"],
  "lian li": ["lian li", "lianli"],
  "cooler master": ["cooler master", "coolermaster"],
  "g.skill": ["g.skill", "gskill", "g skill"],
  nvidia: ["nvidia", "founders edition"],
  asus: ["asus", "rog", "tuf"],
  "fractal design": ["fractal"],
  "deepcool": ["deepcool", "deep cool"],
  "nzxt": ["nzxt"],
};

/** Words that never identify a model (brand families, colours, marketing, units). */
const STOP = new Set(
  ("geforce rtx gtx radeon rx arc intel amd nvidia graphics card video gpu gddr6 gddr6x gddr7 edition oc ddr4 ddr5 " +
    "desktop processor cpu the with and or of for in black white grey gray silver pink jade graphite brown chromax " +
    "expo xmp amd intel now mhz mt s m 2 nvme ssd pcie gen4 gen5 4 0 5 0 internal solid state drive memory ram " +
    "kit channel pc supply psu modular fully atx 3 1 case itx cooler cpu rev 1 2 3 4 5 6 7 8 9 single fe").split(" "),
);

/** Variant words: in the title but not in our model = a different product. */
const VARIANTS = ["ti", "super", "xt", "xtx", "x3d", "plus", "max", "pro", "wifi", "wifi7", "rgb", "argb", "v2", "v3", "ii", "se", "lite", "shift", "elite", "ultra", "evo", "white", "rs", "neo", "h2o", "base", "wood", "walnut", "ippc", "io", "lcd", "vision", "silent", "xl", "flow", "d4", "inf"];
/** Extra variant words per category ("Gaming X Trio" is not "Gaming Trio"; Lian Li uses "-X" for plain black cases). */
const CAT_VARIANTS = { gpu: ["x"] };

/** Never a plain new unit of the part. Matched against the normalised title. */
const REJECT = [
  /\bfor parts\b/, /\bparts only\b/, /\bbroken\b/, /\bnot working\b/, /\bnon working\b/, /\buntested\b/, /\bas is\b/,
  /\bfaulty\b/, /\bdamaged?\b/, /\bdefective\b/, /\bbox only\b/, /\bempty box\b/, /\bbundle\b/, /\bcombo\b/,
  /\blot of\b/, /\blot\b/, /\blaptop\b/, /\bnotebook\b/, /\bmining\b/, /\brig\b/, /\brefurb/, /\brenewed\b/,
  /\bused\b/, /\bopen ?box\b/, /\bpre ?owned\b/, /\bread desc/, /\bsee desc/, /\breplacement\b/, /\bcompatible with\b/,
  /\bscrews?\b/, /\bbracket\b/, /\bbackplate\b/, /\bwater ?block\b/, /\bcable\b/, /\badapter\b/, /\bantenna\b/,
  /\bshroud\b/, /\bheatsink only\b/, /\bcooler only\b/, /\bfan only\b/, /\btray\b/, /\boem\b/, /\bno box\b/,
  /\bno retail box\b/, /\bgaming pc\b/, /\bdesktop pc\b/, /\bcomputer\b(?! case)/, /\bprebuilt\b/, /\bpc build\b/,
  /\b\d+\s?(pack|pk|pcs|pc set)\b/, /\b(pack|set) of \d+\b/, /\bx\s?[2-9]\s?(pack|fans)\b/, /\b[2-9]\s?x\s?fans?\b/,
  /\bsticker\b/, /\bcover\b/, /\binlays?\b/, /\bmanual\b/, /\bpcb\b/, /\bsample\b/, /\bengineering\b/, /\bes\b/, /\bqs\b/, /\bwholesale\b/,
  /\bchina\b/, /\bimport\b/, /\bunused\b/, /\bopened\b/, /\bseal broken\b/, /\bno cooler\b/, /\bno fan\b/,
];

/** Lower-case, unify units and spellings, split into tokens. */
export function normalise(s) {
  return (" " + String(s).toLowerCase() + " ")
    .replace(/[®™©]/g, "")
    .replace(/wi-?fi\s?7/g, "wifi7")
    .replace(/wi-?fi\s?6e?/g, "wifi")
    .replace(/wi-?fi/g, "wifi")
    .replace(/(\d)\s*x\s*(\d+)\s*g(b)?\b/g, "$1x$2gb")
    .replace(/(\d+(?:\.\d+)?)\s*(gb|g)\b/g, "$1gb")
    .replace(/(\d+(?:\.\d+)?)\s*tb\b/g, "$1tb")
    .replace(/(\d+)\s*(watts?|w)\b/g, "$1w")
    .replace(/(\d+)\s*mm\b/g, "$1mm")
    .replace(/(\d{4})\s*(mhz|mt\/s|mts)\b/g, "$1")
    .replace(/\b(lga|socket)\s*(\d{3,4})/g, "lga$2")
    .replace(/(\d{4})\s+x3d\b/g, "$1x3d")
    .replace(/\bcl\s+(\d{2})\b/g, "cl$1")
    .replace(/[^a-z0-9.+&/]+/g, " ")
    .replace(/(?<=\s)[./]+|[./]+(?=\s)/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
export const tokens = (s) => normalise(s).split(" ").filter(Boolean).flatMap((t) => (t.includes("/") && !/^\d+x?\d*gb\/?/.test(t) ? t.split("/") : [t])).filter(Boolean);
const compact = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, "");

/** First manufacturer part number in our (sometimes multi-colour) part_number field, or null. */
export function mainMpn(part) {
  const raw = part?.specs?.part_number;
  if (!raw || typeof raw !== "string") return null;
  const first = raw.split(/\s\/\s|\s\(|,|;/)[0].trim();
  return compact(first).length >= 5 ? first : null;
}

const capGb = (s) => {
  const m = /^(\d+(?:\.\d+)?)(gb|tb)$/.exec(s);
  return m ? Number(m[1]) * (m[2] === "tb" ? 1000 : 1) : null;
};

/** The words of a part's model that a listing title must contain. */
export function identity(part) {
  const brandToks = new Set(tokens(part.brand));
  const model = String(part.model).replace(/\([^)]*\)/g, " ");
  return [...new Set(tokens(model))].filter(
    (t) => !STOP.has(t) && !brandToks.has(t) && !capGb(t) && !/^\d+x\d+gb$/.test(t) && !/^\d+w$/.test(t) && !/^\d+mm$/.test(t) && !/^\d$/.test(t) && !/^i[3579]$/.test(t) && t !== "core" && t !== "ryzen" && t !== "&",
  );
}

/** The key spec words to add to a keyword search ("10GB", "32GB", "2TB", "750W"). */
export function keySpec(part) {
  const s = part.specs || {};
  switch (part.category) {
    case "gpu": return s.vram_gb ? `${s.vram_gb}GB` : "";
    case "ram": return s.capacity_gb ? `${s.capacity_gb}GB` : "";
    case "storage": return s.capacity_gb ? (s.capacity_gb >= 1000 ? `${s.capacity_gb / 1000}TB` : `${s.capacity_gb}GB`) : "";
    case "psu": return s.wattage_w ? `${s.wattage_w}W` : "";
    default: return "";
  }
}

/** Keyword query for the fallback search: brand + identity words + key spec. */
export function keywordQuery(part) {
  const brand = part.brand === "SanDisk" && /wd|black/i.test(part.model) ? "WD" : part.brand;
  const id = identity(part);
  const words = [brand, ...id.slice(0, 6)];
  const spec = keySpec(part);
  if (spec && !words.some((w) => compact(w) === compact(spec))) words.push(spec);
  return words.join(" ").replace(/\s+/g, " ").trim();
}

const CPU_CODE = /^(\d{4,5}(x3d|x|xt|g|ge|f|k|kf|ks|t)?|\d{3}(k|kf|f|t))$/;
const GPU_CHIP = /^(\d{4}|[ab]\d{3})$/;

/**
 * Why a title is not this part, or null when it matches. `opts.byMpn`: the search was for our MPN, so a title
 * that contains the MPN may skip the identity-word check (every other rule still applies).
 */
export function rejectReason(part, title, opts = {}) {
  const norm = normalise(title);
  const tt = tokens(title);
  const has = new Set(tt);
  const s = part.specs || {};
  for (const re of REJECT) if (re.test(norm)) return `wrong listing type (${re.source.replace(/\\b|\\s\?|\\s/g, " ").trim()})`;

  const aliases = BRAND_ALIASES[part.brand.toLowerCase()] ?? [part.brand.toLowerCase()];
  if (!aliases.some((a) => (" " + norm + " ").includes(" " + normalise(a) + " "))) return "brand missing";

  const id = identity(part);
  const mpn = mainMpn(part);
  const mpnHit = !!mpn && compact(title).includes(compact(mpn));
  const watts = tt.filter((t) => /^\d+w$/.test(t)).map((t) => parseInt(t, 10));
  const seq = tokens(String(part.model).replace(/\([^)]*\)/g, " "));
  if (!(opts.byMpn && mpnHit)) {
    const joined = joinedHits(seq, tt);
    const missing = id.filter((w) => !has.has(w) && !joined.has(w));
    if (missing.length) return `missing "${missing.join(" ")}"`;
  }
  if (opts.byMpn && mpnHit && part.category === "psu" && !watts.length) return "wattage not stated";
  // "B860M" is not "B860", "5060Ti" is not "5060": one of our model codes with a letter or two added
  const glued = joinedTokens(seq, tt);
  for (const t of tt) {
    if (/^\d+(w|mm|gb|tb|g|x)$/.test(t)) continue;
    if (has.has(t) && (id.includes(t) || glued.has(t) || (mpn && compact(mpn).includes(t)))) continue;
    const w = id.find((w) => /\d/.test(w) && w.length >= 3 && t !== w && t.startsWith(w) && /^[a-z]{1,2}$/.test(t.slice(w.length)));
    if (w) return `"${t}" is not "${w}"`;
  }
  const idSet = new Set(id.concat(tokens(part.model)));
  for (const v of VARIANTS.concat(CAT_VARIANTS[part.category] || [])) if (has.has(v) && !idSet.has(v)) return `variant "${v}" not in our model`;
  // "Torrent 2", "Pop 2": a model word followed by a generation digit our model doesn't have
  for (let i = 0; i + 1 < tt.length; i++) {
    if (/^\d$/.test(tt[i + 1]) && id.includes(tt[i]) && /[a-z]{3}/.test(tt[i])) {
      const k = seq.indexOf(tt[i]);
      if (k < 0 || seq[k + 1] !== tt[i + 1]) return `"${tt[i]} ${tt[i + 1]}" is another generation`;
    }
  }
  const years = tt.filter((t) => /^20[12]\d$/.test(t));
  if (years.some((y) => !idSet.has(y))) return "different model year";
  if (part.category === "cooler" || part.category === "fan") {
    const mm = new Set(tokens(part.model).filter((t) => /^\d+mm$/.test(t)));
    const sizes = tt.filter((t) => /^(120|140|240|280|360|420)mm$/.test(t));
    const rad = sizes.filter((t) => parseInt(t, 10) >= 240);
    if (mm.size ? sizes.some((t) => !mm.has(t)) : rad.length) return "different size";
  }

  // sizes
  const caps = tt.map(capGb).filter((x) => x !== null);
  const kits = tt.filter((t) => /^\d+x\d+gb$/.test(t));
  if (part.category === "gpu" && s.vram_gb && caps.some((c) => c !== s.vram_gb)) return `VRAM ${caps.find((c) => c !== s.vram_gb)}GB, ours ${s.vram_gb}GB`;
  if (part.category === "ram") {
    const stick = s.capacity_per_stick_gb || (s.capacity_gb && s.sticks ? s.capacity_gb / s.sticks : null);
    if (caps.some((c) => c !== s.capacity_gb && c !== stick)) return "different memory capacity";
    if (s.capacity_gb && !caps.includes(s.capacity_gb) && !kits.length) return "memory capacity not stated";
    if (kits.some((k) => k !== `${s.sticks}x${stick}gb`)) return "different kit layout";
    const gen = String(s.type || "").toLowerCase();
    if (gen && ["ddr4", "ddr5"].some((g) => g !== gen && has.has(g))) return "different DDR generation";
    const cl = tt.filter((t) => /^cl\d{2}$/.test(t));
    if (s.cas_latency && cl.some((c) => c !== `cl${s.cas_latency}`)) return "different CAS latency";
    if (s.cas_latency && !cl.length && !(opts.byMpn && mpnHit)) return "CAS latency not stated";
  }
  if (part.category === "storage" && s.capacity_gb) {
    if (caps.some((c) => c !== s.capacity_gb)) return "different capacity";
    if (!caps.length) return "capacity not stated";
  }
  if (part.category === "psu" && s.wattage_w && watts.some((w) => w !== s.wattage_w)) return "different wattage";
  if (part.category === "cpu") {
    const ours = new Set(id.filter((t) => CPU_CODE.test(t)));
    const other = tt.find((t) => CPU_CODE.test(t) && !ours.has(t) && !/^\d0{2,}$/.test(t));
    if (other) return `other CPU "${other}"`;
    if (/\b(motherboard|mobo|rtx|radeon)\b/.test(norm)) return "bundled with another part";
  }
  if (part.category === "gpu") {
    const ours = new Set(id.filter((t) => GPU_CHIP.test(t)));
    const other = tt.find((t) => GPU_CHIP.test(t) && !ours.has(t) && !/^\d0{2,}$/.test(t) && !/^(1080|1440|2160|2560|3840)$/.test(t));
    if (other) return `other chip "${other}"`;
    if (/\b(motherboard|mobo|ryzen|core i\d)\b/.test(norm)) return "bundled with another part";
  }
  if (part.category === "motherboard" && /\b(ryzen|core i\d|cpu combo|with cpu|w cpu|\+ cpu)\b/.test(norm)) return "bundled with a CPU";
  return null;
}

/** Model words found inside a title word that glues several of them together ("rtx5070", "b860md3hp", "pro750g"). */
function joinedHits(seq, tt) {
  const out = new Set();
  for (const t of tt) {
    for (let i = 0; i < seq.length; i++) {
      let acc = "";
      for (let j = i; j < seq.length && acc.length < t.length; j++) {
        acc += seq[j];
        if (acc === t && j > i) for (let k = i; k <= j; k++) out.add(seq[k]);
      }
    }
  }
  return out;
}

/** Title words that are several model words glued together. */
function joinedTokens(seq, tt) {
  const out = new Set();
  for (const t of tt) for (let i = 0; i < seq.length; i++) {
    let acc = "";
    for (let j = i; j < seq.length && acc.length < t.length; j++) if ((acc += seq[j]) === t && j > i) out.add(t);
  }
  return out;
}

export const matches = (part, title, opts) => rejectReason(part, title, opts) === null;

/** Item price + cheapest shipping in USD, or null when the total can't be known (no or calculated shipping). */
export function totalPrice(item) {
  const price = Number(item?.price?.value);
  if (!(price > 0) || item.price.currency !== "USD") return null;
  const ship = (item.shippingOptions || [])
    .map((o) => (o.shippingCostType === "FIXED" || o.shippingCost ? Number(o.shippingCost?.value) : NaN))
    .filter((x) => Number.isFinite(x) && x >= 0);
  if (!ship.length) return null;
  return Math.round((price + Math.min(...ship)) * 100) / 100;
}

/** https://www.ebay.com/itm/<number>: the plain item page, no search or tracking parameters. */
export function plainItemUrl(item) {
  const m = /\/itm\/(?:[^/?#]*\/)?(\d{9,15})/.exec(item?.itemWebUrl || "") || /^v1\|(\d{9,15})\|/.exec(item?.itemId || "");
  return m ? `https://www.ebay.com/itm/${m[1]}` : null;
}

/** Sellers with too little history are skipped (fresh accounts listing new GPUs cheap are a known scam). */
export function sellerOk(item) {
  const s = item?.seller;
  if (!s) return false;
  return Number(s.feedbackScore) >= 20 && Number(s.feedbackPercentage) >= 97;
}

/** eBay total within these bounds of our retailer price, else it's probably not the same thing: hidden. */
export const PRICE_BAND = [0.5, 2];

/**
 * The cheapest listing among `items` that is exactly this part, new, Buy It Now, located in the US, with a known
 * total and a seller with history. Returns { best, rejected } where rejected lists [title, reason] for reports.
 */
export function pickBest(part, items, opts = {}) {
  const rejected = [];
  let best = null;
  for (const it of items || []) {
    const title = it.title || "";
    const why =
      it.conditionId && it.conditionId !== "1000" ? `condition ${it.condition || it.conditionId}`
      : !(it.buyingOptions || ["FIXED_PRICE"]).includes("FIXED_PRICE") ? "not Buy It Now"
      : it.itemLocation?.country && it.itemLocation.country !== "US" ? "not in the US"
      : !sellerOk(it) ? "seller has little feedback"
      : rejectReason(part, title, opts) || (totalPrice(it) === null ? "shipping cost unknown" : null) || (plainItemUrl(it) ? null : "no item URL");
    if (why) {
      rejected.push([title, why]);
      continue;
    }
    const total = totalPrice(it);
    if (!best || total < best.total) best = { total, price: Number(it.price.value), shipping: Math.round((total - Number(it.price.value)) * 100) / 100, url: plainItemUrl(it), title };
  }
  return { best, rejected };
}

/** True when an eBay total is believable next to our retailer price (PRICE_BAND). No retailer price: false. */
export function plausible(total, retailer) {
  return retailer > 0 && total >= retailer * PRICE_BAND[0] && total <= retailer * PRICE_BAND[1];
}
