/**
 * Albanian for "Build for me" (used by ui/sq.ts). A reason is often two or three sentences in one text, so each sentence
 * has its own entry here and a text is translated when every sentence in it is known.
 */
const n1 = (n: string, one: string, many: string) => `${n} ${n === "1" ? one : many}`;
type Say = (text: string) => string;
type Rule = [RegExp, (sq: Say, ...m: string[]) => string];

export const GUIDE_EXACT: { [en: string]: string } = {
  "Your build now": "PC-ja jote tani", "First": "E para", "Second": "E dyta", "First build": "PC-ja e parë", "Second build": "PC-ja e dytë", "Open the second build": "Hap PC-në e dytë", "Opened the second build": "U hap PC-ja e dytë",
  "The parts": "Pjesët", "Power and space": "Energjia dhe hapësira", "Everything fits": "Gjithçka përshtatet", "Parts missing": "Mungojnë pjesë", "In the CPU's box": "Në kutinë e CPU-së", "Built-in graphics": "Grafikë e integruar", "What": "Çfarë", "(better)": "(më mirë)",
  "Green is the cheaper total, the faster chip or fewer problems. The rest is different, not better or worse.": "Jeshile është totali më i lirë, çipi më i shpejtë ose më pak probleme. Të tjerat janë thjesht ndryshe.",
  "Your PC": "PC-ja jote",
  "What will you use it for?": "Për çfarë do ta përdorësh?",
  "Pick the one that matters most.": "Zgjidh atë që ka më shumë rëndësi.",
  "Games": "Lojëra",
  "Fortnite, Minecraft, GTA and whatever comes next": "Fortnite, Minecraft, GTA dhe çfarëdo që del më pas",
  "Games and streaming": "Lojëra dhe transmetim",
  "Play and stream on Twitch or YouTube at the same time": "Luaj dhe transmeto njëkohësisht në Twitch ose YouTube",
  "Video and photo editing": "Montazh videosh dhe fotosh",
  "School and office": "Shkollë dhe zyrë",
  "Documents, browsing and video calls": "Dokumente, internet dhe thirrje me video",
  "What screen do you have?": "Çfarë ekrani ke?",
  "Or the one you want to buy. A sharper screen needs a stronger graphics card.": "Ose atë që do të blesh. Një ekran më i qartë kërkon kartë grafike më të fortë.",
  "I'm not sure": "Nuk e di",
  "Then it's probably 1080p. Most screens are.": "Atëherë ka shumë mundësi të jetë 1080p, si shumica e ekraneve.",
  "1080p, or Full HD": "1080p, ose Full HD",
  "The most common, and the cheapest PC to go with it.": "Më i zakonshmi, dhe PC-ja për të kushton më pak.",
  "1440p, or QHD": "1440p, ose QHD",
  "A sharper picture. Often 27 inches.": "Pamje më e qartë. Shpesh 27 inç.",
  "4K, or UHD": "4K, ose UHD",
  "A big monitor or a TV. Needs the most expensive PC.": "Monitor i madh ose televizor. Kërkon PC-në më të shtrenjtë.",
  "How much can you spend?": "Sa mund të shpenzosh?",
  "On the PC itself. A monitor, keyboard, mouse and Windows are extra.": "Vetëm për PC-në. Monitori, tastiera, mausi dhe Windows-i janë veç.",
  "Checking today's prices…": "Po shohim çmimet e sotme…",
  "Common budgets": "Buxhete të zakonshme",
  "That's not quite enough": "Nuk mjaftojnë",
  "Our prices are out of date": "Çmimet tona janë të vjetra",
  "graphics card": "kartë grafike",
  "Anything else?": "Diçka tjetër?",
  "Tick what fits you, or skip this.": "Shëno çfarë të duhet, ose vazhdo pa shënuar gjë.",
  "I'd like": "Do të doja",
  "Built in, no cable to the router": "I integruar, pa kabllo te ruteri",
  "A small PC": "PC të vogël",
  "A smaller case that still takes normal parts": "Kasë më e vogël, por me pjesë normale",
  "A quiet PC": "PC të qetë",
  "A bigger cooler and a quieter power supply": "Ftohës më i madh dhe ushqyes më i qetë",
  "I already have": "I kam tashmë",
  "Keyboard and mouse": "Tastierë dhe maus",
  "We leave these out, and tell you what a part you have must be able to do.": "Këto nuk i llogarisim dhe të themi çfarë duhet të bëjë pjesa që ke.",
  "Show my PC": "Ma trego PC-në",
  "Picking your parts": "Po zgjedhim pjesët",
  "Checking what fits and what it costs…": "Po shohim çfarë përshtatet dhe sa kushton…",
  "Here's your PC": "Ja PC-ja jote",
  "Exactly your budget": "Saktësisht sa buxheti yt",
  "Spend a little less, or more?": "Pak më lirë, apo pak më shumë?",
  "The parts, and why": "Pjesët, dhe pse",
  "Good to know": "Mirë ta dish",
  "Not in this total": "Nuk janë në këtë total",
  "Yours": "E jotja",
  "Not included with parts. You can install it from a USB stick; it needs a licence.": "Nuk vjen me pjesët. Instalohet nga një USB dhe kërkon licencë.",
  "Get a 1080p one: this PC is made for it.": "Merr një 1080p: PC-ja është bërë për të.",
  "Get a 1440p one: this PC is made for it.": "Merr një 1440p: PC-ja është bërë për të.",
  "Get a 4K one: this PC is made for it.": "Merr një 4K: PC-ja është bërë për të.",
  "Any monitor with HDMI or DisplayPort works.": "Çdo monitor me HDMI ose DisplayPort bën punë.",
  "Any USB ones work.": "Çdo tastierë dhe maus me USB bën punë.",
  "This is the best PC we'd pick for this. Spending more wouldn't make it clearly better.": "Kjo është PC-ja më e mirë që do të zgjidhnim për këtë. Me më shumë para nuk do të bëhej dukshëm më e mirë.",
  "Open it in 3D": "Hape në 3D",
  "Change answers": "Ndrysho përgjigjet",
  "Nothing fits all of that": "Asgjë nuk i plotëson të gjitha",
  "We have no parts for that combination. Try it with fewer wishes.": "Nuk ka pjesë për këtë kombinim. Provo me më pak kërkesa.",
  "We don't have enough current prices to pick a PC for you today. The starter builds still work: close this and pick one, then change anything you like.": "Sot nuk ka mjaft çmime për të zgjedhur një PC. PC-të gati punojnë: mbylle këtë, zgjidh njërën dhe ndrysho çfarë të duash.",
};

const SENTENCES: Rule[] = [
  // the CPU
  [/^(\d+) cores are plenty for office work and study\.$/, (_, n) => `${n} bërthama mjaftojnë plotësisht për zyrë dhe shkollë.`],
  [/^(\d+) cores: enough to play and stream at the same time\.$/, (_, n) => `${n} bërthama: mjaft për të luajtur dhe transmetuar njëkohësisht.`],
  [/^(\d+) cores: exports and renders finish sooner with more of them\.$/, (_, n) => `${n} bërthama: sa më shumë të ketë, aq më shpejt mbaron eksportimi.`],
  [/^(\d+) cores, enough for games\.$/, (_, n) => `${n} bërthama, mjaft për lojëra.`],
  [/^(\d+) cores, enough for games with this graphics card\.$/, (_, n) => `${n} bërthama, mjaft për lojëra me këtë kartë grafike.`],
  [/^(.+), with (\d+) cores\.$/, (sq, s, n) => `${sq(s)}, me ${n} bërthama.`],
  [/^The graphics card could do a bit more with a faster CPU\.$/, () => "Me një CPU më të shpejtë, karta grafike do të jepte pak më shumë."],
  [/^It has graphics built in, so you don't need a graphics card\.$/, () => "Ka grafikë të integruar, ndaj nuk të duhet kartë grafike."],
  [/^It can also show a picture without your graphics card, which helps if you ever have to find a fault\.$/, () => "Jep pamje edhe pa kartën tënde grafike, gjë që ndihmon nëse duhet gjetur një defekt."],
  // the graphics card
  [/^(Smooth at \S+), with (\d+) GB of video memory\.$/, (sq, s, n) => `${sq(s)}, me ${n} GB memorie video.`],
  [/^It has (\d+) GB of video memory\.$/, (_, n) => `Ka ${n} GB memorie video.`],
  [/^(\d+) GB of video memory helps with previews, effects and exports\.$/, (_, n) => `${n} GB memorie video ndihmojnë te efektet dhe eksportimi.`],
  [/^The cheapest (.+) in our list\.$/, (_, x) => `${x} më e lirë në listën tonë.`],
  // the board
  [/^The right socket for this CPU \((\S+)\), with room for (\d+) fast drives?\.$/, (_, s, n) => `Ka soketin e duhur për këtë CPU (${s}) dhe vend për ${n1(n, "disk të shpejtë", "disqe të shpejta")}.`],
  [/^Wi-Fi is built in\.$/, () => "Wi-Fi është i integruar."],
  [/^No Wi-Fi: use a network cable or add an adapter\.$/, () => "Pa Wi-Fi: përdor kabllo rrjeti ose shto një adaptor."],
  // memory
  [/^(\d+) GB is plenty, even with lots of browser tabs open\.$/, (_, n) => `${n} GB mjaftojnë, edhe me shumë skeda të hapura.`],
  [/^(\d+) GB, because big photo and video projects fill memory fast\.$/, (_, n) => `${n} GB, sepse projektet e mëdha me foto dhe video e mbushin shpejt RAM-in.`],
  [/^(\d+) GB is a comfortable amount for new games\.$/, (_, n) => `${n} GB mjaftojnë mirë për lojërat e reja.`],
  [/^(\d+) GB is enough to start with\.$/, (_, n) => `${n} GB mjaftojnë për fillim.`],
  [/^If you upgrade one thing later, make it this\.$/, () => "Nëse më vonë përmirëson vetëm një gjë, le të jetë kjo."],
  [/^DDR4 saves about (.+) over DDR5 today\.$/, (_, x) => `Sot DDR4 kushton rreth ${x} më pak se DDR5.`],
  [/^The catch: there are no newer CPUs for this board\.$/, () => "E meta: për këtë pllakë nuk dalin më CPU të reja."],
  // the drive
  [/^([\d.]+ [GT]B): Windows, your programs and documents\.$/, (_, s) => `${s}: Windows, programet dhe dokumentet.`],
  [/^([\d.]+ [GT]B): room for footage and projects, on a fast drive\.$/, (_, s) => `${s}: vend për video dhe projekte, në një disk të shpejtë.`],
  [/^([\d.]+ [GT]B): room for a big game library\.$/, (_, s) => `${s}: vend për shumë lojëra.`],
  [/^([\d.]+ [GT]B): Windows and a good number of games\.$/, (_, s) => `${s}: Windows dhe mjaft lojëra.`],
  [/^([\d.]+ [GT]B): Windows and a few big games\.$/, (_, s) => `${s}: Windows dhe disa lojëra të mëdha.`],
  [/^You can add a second drive later\.$/, () => "Më vonë mund të shtosh një disk të dytë."],
  // the cooler
  [/^This CPU can use up to (\d+) W, so it gets a (\d+) mm liquid cooler\.$/, (_, w, r) => `Kjo CPU harxhon deri ${w} W, prandaj ka ftohje me ujë ${r} mm.`],
  [/^Bigger and quieter than the cooler that comes with the CPU\.$/, () => "Më i madh dhe më i qetë se ftohësi që vjen me CPU-në."],
  [/^This CPU comes without a cooler, so you need one\.$/, () => "Kjo CPU vjen pa ftohës, ndaj duhet një."],
  [/^It's bigger than it has to be, so it can stay quiet\.$/, () => "Është më i madh sesa duhet, ndaj punon qetë."],
  [/^It comes with the CPU, does the job and costs nothing extra\.$/, () => "Vjen me CPU-në, e bën punën dhe nuk kushton asgjë më shumë."],
  [/^A bigger one would be quieter\.$/, () => "Një më i madh do të ishte më i qetë."],
  // the power supply
  [/^The parts use about (\d+) W at most and this gives (\d+) W, so there's room to spare\.$/, (_, a, b) => `Pjesët harxhojnë rreth ${a} W në maksimum dhe ky jep ${b} W, pra ka rezervë.`],
  [/^That counts (\d+) W for your graphics card\.$/, (_, n) => `Këtu janë llogaritur ${n} W për kartën tënde grafike.`],
  [/^The graphics card's maker asks for (\d+) W\.$/, (_, n) => `Prodhuesi i kartës grafike kërkon ${n} W.`],
  [/^The test lab Cybenetics gives it an A for noise\.$/, () => "Laboratori Cybenetics i jep notën A për zhurmën."],
  // the case
  [/^Room for the ([\d.]+) mm graphics card and everything else here\.$/, (_, n) => `Ka vend për kartën grafike ${n} mm dhe për gjithçka tjetër.`],
  [/^There's room for a graphics card if you ever want one\.$/, () => "Ka vend për kartë grafike, nëse e do më vonë."],
  [/^Takes graphics cards up to ([\d.]+) mm long\.$/, (_, n) => `Pranon karta grafike deri ${n} mm të gjata.`],
  [/^(\d+) litres: smaller than a normal tower, and it still takes normal parts\.$/, (_, n) => `${n} litra: më e vogël se një kasë e zakonshme, por pranon pjesë normale.`],
  [/^(\d+) fans? comes? with it\.$/, (_, n) => `Vjen me ${n1(n, "ventilator", "ventilatorë")}.`],
  // where the budget shows
  [/^This isn't a (\S+) PC yet: its graphics card is smooth at (\S+)\.$/, (_, a, b) => `Kjo nuk është ende PC për ${a}: karta grafike është e rrjedhshme në ${b}.`],
  [/^A PC for (\S+) starts at about (.+) today\.$/, (_, a, x) => `Sot një PC për ${a} nis nga rreth ${x}.`],
  [/^To stay on budget it uses the cooler that comes with the CPU, (\d+) GB of memory and a (\d+) GB drive\.$/, (_, a, b) => `Për të mos kaluar buxhetin, përdor ftohësin që vjen me CPU-në, ${a} GB RAM dhe një disk ${b} GB.`],
  [/^All three are easy to upgrade later\.$/, () => "Të treja ndërrohen lehtë më vonë."],
  [/^(\d+) GB of memory keeps it on budget\.$/, (_, n) => `Me ${n} GB RAM mbetet brenda buxhetit.`],
  [/^More memory is the first thing to add later\.$/, () => "Më vonë, shto së pari RAM."],
  [/^For long 4K videos, 64 GB of memory would be better\.$/, () => "Për video të gjata 4K, 64 GB RAM do të ishin më mirë."],
  // what you get
  [/^New games at (\S+), smooth at high settings$/, (_, r) => `Lojërat e reja në ${r}, të rrjedhshme me cilësi të lartë`],
  [/^(\d+) cores for playing and streaming together$/, (_, n) => `${n} bërthama për të luajtur dhe transmetuar njëkohësisht`],
  [/^(\d+) cores for exports and renders$/, (_, n) => `${n} bërthama për eksportim`],
  [/^Quick with documents, browsing, calls and video$/, () => "E shpejtë për dokumente, internet, thirrje dhe video"],
  [/^Ready for your own graphics card$/, () => "Gati për kartën tënde grafike"],
  [/^(\d+) GB of memory and ([\d.]+ [GT]B) of storage$/, (_, a, b) => `${a} GB RAM dhe ${b} disk`],
  [/^(\d+) GB of memory$/, (_, a) => `${a} GB RAM`],
  [/^Wi-Fi built in$/, () => "Wi-Fi i integruar"],
  [/^No Wi-Fi: it needs a network cable or an adapter$/, () => "Pa Wi-Fi: duhet kabllo rrjeti ose adaptor"],
  // one build next to another
  [/^([\d.]+ [GT]B) of memory instead of ([\d.]+ [GT]B)$/, (_, a, b) => `${a} RAM në vend të ${b}`],
  [/^([\d.]+ [GT]B) of storage instead of ([\d.]+ [GT]B)$/, (_, a, b) => `Disk ${a} në vend të ${b}`],
  [/^(.+) instead of (.+)$/, (_, a, b) => `${a} në vend të ${b}`],
  // a part you already have
  [/^It can be up to ([\d.]+) mm long and use up to (\d+) W\.$/, (_, l, w) => `Mund të jetë deri ${l} mm e gjatë dhe të harxhojë deri ${w} W.`],
  [/^It can be up to ([\d.]+) mm long\.$/, (_, l) => `Mund të jetë deri ${l} mm e gjatë.`],
  [/^It can use up to (\d+) W\.$/, (_, w) => `Mund të harxhojë deri ${w} W.`],
  [/^Pick it in the builder and we check that it fits\.$/, () => "Zgjidhe te lista e pjesëve dhe shohim nëse përshtatet."],
  [/^The board takes M\.2 drives, and SATA drives with a cable\.$/, () => "Pllaka pranon disqe M.2, dhe disqe SATA me kabllo."],
  [/^The board takes M\.2 drives\.$/, () => "Pllaka pranon disqe M.2."],
  [/^It has to give at least (\d+) W\.$/, (_, w) => `Duhet të japë të paktën ${w} W.`],
  [/^The graphics card needs a 16-pin cable, or the adapter in its box\.$/, () => "Karta grafike kërkon kabllo 16-pin, ose adaptorin në kutinë e saj."],
  [/^The graphics card needs (\d+) PCIe 8-pin plugs?\.$/, (_, n) => `Karta grafike kërkon ${n1(n, "fole", "fole")} PCIe 8-pin.`],
  [/^It has to take an? (\S+) board(?:(?:,| and) a graphics card of ([\d.]+) mm)?(?: and a cooler ([\d.]+) mm tall)?\.$/, (_, f, g, h) => `Duhet të pranojë pllakë ${f}${g ? `${h ? "," : " dhe"} kartë grafike ${g} mm` : ""}${h ? ` dhe ftohës ${h} mm të lartë` : ""}.`],
  // Compare
  [/^(\d+) problems? to fix$/, (_, n) => `${n1(n, "problem", "probleme")} për t'u rregulluar`],
  [/^Fits, (\d+) things? to know$/, (_, n) => `Përshtatet, ${n1(n, "gjë", "gjëra")} për t'u ditur`],
  [/^(.+) \((\d+) cores\)\.$/, (_, x, n) => `${x} (${n} bërthama).`],
  [/^(.+) \((\d+) cores\)$/, (_, x, n) => `${x} (${n} bërthama)`],
  [/^(.+) \((with|no) Wi-Fi\)$/, (_, x, w) => `${x} (${w === "no" ? "pa" : "me"} Wi-Fi)`],
  [/^(.+) \((\d+) litres\)$/, (_, x, n) => `${x} (${n} litra)`],
  [/^(Smooth at \S+|Among the fastest for games|Very fast in games|Fast in games|Good for everyday gaming)\.$/, (sq, s) => `${sq(s)}.`],
  // the questions
  [/^Question (\d+) of (\d+)$/, (_, a, b) => `Pyetja ${a} nga ${b}`],
  [/^PCs from about (.+) today$/, (_, x) => `Sot nga rreth ${x}`],
  [/^What (.+) gets you today$/, (_, x) => `Çfarë merr sot me ${x}`],
  [/^The cheapest PC for this costs (.+) today\.$/, (_, x) => `Sot PC-ja më e lirë për këtë kushton ${x}.`],
  [/^Budget in (.+)$/, (_, c) => `Buxheti në ${c}`],
  [/^Use (\d.*)$/, (_, x) => `Merr ${x}`],
  [/^(\d.*) (less|more)$/, (_, x, w) => `${x} më ${w === "less" ? "pak" : "shumë"}`],
  [/^(.+) (over|under) your (.+)$/, (_, x, w, y) => `${x} ${w === "over" ? "mbi" : "nën"} buxhetin tënd prej ${y}`],
  [/^Save (\d.*)$/, (_, x) => `Kurse ${x}`],
  [/^Add (\d.*)$/, (_, x) => `Shto ${x}`],
  [/^You keep (.+): the next real step up costs (.+) more\.$/, (_, a, b) => `Të mbeten ${a}: hapi tjetër i vërtetë kushton ${b} më shumë.`],
  [/^You keep (.+)\.$/, (_, a) => `Të mbeten ${a}.`],
  [/^Put it towards what's still missing below: the next real step up costs (.+) more\.$/, (_, b) => `Përdori për ato që mungojnë më poshtë: hapi tjetër i vërtetë kushton ${b} më shumë.`],
];

/** The Albanian text, or null when any sentence in it is unknown. */
export function guideText(text: string, sq: Say): string | null {
  const out: string[] = [];
  for (const s of text.split(/(?<=[.?!]) (?=[A-Z0-9])/)) {
    const hit = SENTENCES.find(([re]) => re.test(s));
    if (!hit) return null;
    out.push(hit[1](sq, ...hit[0].exec(s)!.slice(1)));
  }
  return out.join(" ");
}
