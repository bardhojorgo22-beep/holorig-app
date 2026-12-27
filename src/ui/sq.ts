/**
 * Albanian for a shop's builder (data/shops/<id>.json: "lang": "sq"). Loaded only there.
 * The page is written in English; this swaps each text as it appears, before it is painted. A text that isn't listed
 * stays English, so nothing breaks when a sentence changes (tests/sq.test.ts checks the ones customers meet first).
 * Still English on purpose: product names, and the long technical explanations of the checker.
 */
const EXACT: { [en: string]: string } = {
  // frame
  "Skip to the part list": "Kalo te lista e pjesëve", ", not a real shop": ", jo dyqan i vërtetë", "Beginner": "Fillestar", "mode": "",
  "Loading the 3D parts…": "Po ngarkohen pjesët 3D…", "Compatible": "Përputhen", "White case": "Kasë e bardhë", "Black case": "Kasë e zezë",
  "Drag to spin · scroll to zoom · click a part for its specs": "Tërhiqe për ta rrotulluar · kliko një pjesë për detaje",
  "Watch it get built": "Shiko si montohet", "Explode": "Ndaj pjesët", "Assemble": "Bashko pjesët", "Photo": "Foto", "Reset view": "Rikthe pamjen",
  "Off": "Fikur", "Subtle": "Lehtë", "Full": "Plot", "3D builder by": "Ndërtuesi 3D nga", "3D model credits": "Autorët e modeleve 3D", "Low graphics": "Grafikë e ulët", "Full graphics": "Grafikë e plotë",
  // first visit
  "New to this? Start here.": "Hera e parë? Fillo këtu.", "Next": "Tjetra", "Skip": "Kapërce", "Close": "Mbyll",
  "A PC is eight parts that plug together. This one is already complete, so you can change it without starting from nothing.": "Një PC ka tetë pjesë që lidhen bashkë. Ky është i plotë, kështu që mund ta ndryshosh pa filluar nga zeroja.",
  "Swap anything you like": "Ndrysho çfarë të duash", "Tap a part to see others. A green tick means it fits what you have.": "Prek një pjesë për të parë të tjerat. Shenja e gjelbër do të thotë që përshtatet.",
  "You can't break it": "Nuk e prish dot", "Pick something that doesn't fit and we say why, in plain words, and offer to fix it.": "Nëse zgjedh diçka që nuk përshtatet, të themi pse, thjesht, dhe të ofrojmë ta rregullojmë.",
  "See how it goes together": "Shiko si montohet", "Watch your exact PC being built, step by step. Or tell us your budget and we pick the parts.": "Shiko PC-në tënde të montohet hap pas hapi. Ose na thuaj buxhetin dhe i zgjedhim ne pjesët.",
  "Show me around": "Më trego si funksionon",
  // sections
  "Start from a build": "Fillo nga një PC gati", "Build for me": "Zgjidhe ti për mua", "Budget": "Buxheti", "1080p gaming": "Lojëra 1080p", "1440p gaming": "Lojëra 1440p", "4K gaming": "Lojëra 4K",
  "Creator": "Video dhe dizajn", "Small form factor": "PC i vogël", "Small & affordable": "I vogël dhe i lirë",
  "Compatibility": "Përputhshmëria", "Hide notes": "Fshih shënimet", "Parts": "Pjesët", ", change": ", ndrysho", "Add another drive": "Shto një disk tjetër", "+ Choose": "+ Zgjidh",
  "CPU cooler": "Ftohësi i CPU-së", "CPU Cooler": "Ftohësi i CPU-së", "Motherboard": "Motherboard", "Memory": "RAM", "Graphics card": "Karta grafike", "Storage": "Disku", "Power supply": "Ushqyesi", "Case": "Kasa", "Case fans": "Ventilatorët e kasës",
  "Processor (CPU)": "Procesori (CPU)", "Memory (RAM)": "Memoria (RAM)", "Graphics Card (GPU)": "Karta grafike (GPU)", "Storage (SSD)": "Disku (SSD)", "Power Supply (PSU)": "Ushqyesi (PSU)", "PC Case": "Kasa", "Case Fans": "Ventilatorët e kasës",
  "The brain: runs your programs and game logic.": "Truri: punon programet dhe lojërat.", "Pulls heat off the CPU so it stays fast and safe.": "E ftoh CPU-në që të punojë shpejt dhe pa rrezik.",
  "The main board every other part plugs into.": "Pllaka ku lidhen të gjitha pjesët e tjera.", "Fast short-term memory for what's running right now.": "Memorie e shpejtë për programet që janë hapur tani.",
  "Draws every frame you see; matters most for games.": "Krijon çdo pamje në ekran; më e rëndësishmja për lojërat.", "Keeps your system, games and files when powered off.": "Ruan Windows-in, lojërat dhe skedarët.",
  "Turns wall power into safe power for every part.": "E kthen rrymën e prizës në rrymë të sigurt për çdo pjesë.", "Holds and protects the parts and moves cool air.": "Mban dhe mbron pjesët dhe qarkullon ajrin.", "Push cool air in and warm air out of the case.": "Fusin ajër të freskët dhe nxjerrin të ngrohtin.",
  "Air tower": "Ftohje me ajër", "Out of stock": "S'ka gjendje",
  "One of the fastest CPUs for games": "Ndër CPU-të më të shpejta për lojëra", "Among the fastest for games": "Ndër më të shpejtat për lojëra", "Very fast in games": "Shumë e shpejtë në lojëra", "Fast in games": "E shpejtë në lojëra", "Good for everyday gaming": "E mirë për lojëra të përditshme",
  "Smooth at 1080p": "E rrjedhshme në 1080p", "Smooth at 1440p": "E rrjedhshme në 1440p", "Smooth at 4K": "E rrjedhshme në 4K",
  "Liquid cooler": "Ftohje me lëng", "Show unpriced parts": "Shfaq edhe pjesët pa çmim", "RAM clearance": "Hapësira për RAM-in", "Rated for": "Deri në", "board power": "konsumi i kartës",
  "ATX 3.x power supply": "Ushqyes ATX 3.x", "Card maker's recommended PSU": "Ushqyesi që rekomandon prodhuesi i kartës", "Recommended (rounded up to 50 W)": "Rekomandohen (rrumbullakosur në 50 W)", "× 1.25 headroom": "× 1.25 rezervë",
  // don't forget
  "Don't forget": "Mos harro", "Windows, monitor, keyboard, mouse, thermal paste": "Windows, monitori, tastiera, mausi, pasta termike", "Monitor": "Monitori", "Keyboard and mouse": "Tastiera dhe mausi", "Thermal paste": "Pasta termike",
  "Not included with parts. You can install it from a USB stick; it needs a licence.": "Nuk vjen me pjesët. Instalohet nga një USB dhe kërkon licencë.", "Match it to the graphics card: 1080p, 1440p or 4K.": "Zgjidhe sipas kartës grafike: 1080p, 1440p ose 4K.",
  "Any USB ones work.": "Çdo model me USB punon.", "Goes between the CPU and its cooler. Many coolers come with some: check the box.": "Vihet mes CPU-së dhe ftohësit. Shumë ftohës e kanë në kuti: kontrolloje.",
  // fit and power
  "Fit & power": "Përmasat dhe fuqia", "Fit": "Përmasat", "Cooler height": "Lartësia e ftohësit", "Graphics card length": "Gjatësia e kartës grafike", "Graphics card slots": "Slotet e kartës grafike", "Graphics card thickness": "Trashësia e kartës grafike", "Graphics card height": "Lartësia e kartës grafike", "Power supply length": "Gjatësia e ushqyesit", "RAM under the cooler": "RAM-i nën ftohës",
  "How we estimate power": "Si e llogarisim fuqinë", "Everything else": "Të tjerat", "Estimated load": "Konsumi i vlerësuar", "I need Wi-Fi": "Më duhet Wi-Fi", "Small build (SFF) mode": "PC i vogël (SFF)", "My saved builds": "PC-të e ruajtura", "Compare builds": "Krahaso PC-të",
  "Build total": "Totali", "Total": "Totali", "Copy link": "Kopjo linkun", "Share": "Shpërnda", "Save": "Ruaj", "Cancel": "Anulo",
  // build for me
  "Tell us your budget and what the PC is for. We'll pick a complete, compatible build from our parts list and say why each part is there.": "Na thuaj buxhetin dhe për çfarë të duhet PC-ja. Zgjedhim një PC të plotë, me pjesë që përputhen, dhe të themi pse.",
  "Gaming at 1080p": "Lojëra në 1080p", "Most monitors; the most for your money.": "Për shumicën e monitorëve: më shumë për paratë e tua.", "Gaming at 1440p": "Lojëra në 1440p", "Sharper, high-refresh monitors.": "Për monitorë më të qartë dhe më të shpejtë.",
  "Gaming at 4K": "Lojëra në 4K", "Big screens and the highest settings.": "Ekrane të mëdha dhe cilësia më e lartë.", "Gaming + streaming": "Lojëra + streaming", "Play and stream at the same time: more CPU cores.": "Luaj dhe transmeto njëkohësisht: më shumë bërthama.",
  "Video & photo editing": "Montazh video dhe foto", "Lots of cores, RAM and fast storage.": "Shumë bërthama, RAM dhe disk i shpejtë.", "Office & study": "Zyrë dhe shkollë", "Quiet, cheap, no graphics card needed.": "I qetë, i lirë, pa kartë grafike.",
  "Find my build": "Gjej PC-në time", "Use this build": "Përdor këtë PC", "Checking combinations…": "Po kontrollojmë kombinimet…", "In the box": "Në kuti",
  "This budget is tight for that use, so the graphics card is a class lower than we'd like. Raise the budget for a stronger card.": "Buxheti është i ngushtë për këtë përdorim, prandaj karta grafike është një klasë më poshtë. Rrite buxhetin për një kartë më të fortë.",
  "No extra cooler: the one in the CPU's box is enough for office work.": "Pa ftohës shtesë: ai në kutinë e CPU-së mjafton për zyrë.", "No extra cooler: the one in the CPU's box works, and saves money. A bigger one would be quieter.": "Pa ftohës shtesë: ai në kutinë e CPU-së punon dhe kursen para. Një më i madh do të ishte më i qetë.",
  // send, save
  "They get this list and can confirm the price and stock. You can change the text before you send it.": "Dyqani merr këtë listë dhe konfirmon çmimin dhe gjendjen. Mund ta ndryshosh tekstin para se ta dërgosh.",
  "This is a demo, so nothing is sent. In a real shop, this opens WhatsApp or e-mail with the list below.": "Kjo është demo, ndaj nuk dërgohet asgjë. Në një dyqan të vërtetë hapet WhatsApp ose e-mail me listën më poshtë.",
  "Copy this list and send it to the shop.": "Kopjoje këtë listë dhe dërgoja dyqanit.", "Copy text": "Kopjo tekstin", "Copied": "U kopjua", "Copying…": "Po kopjohet…",
  "Save this build": "Ruaj këtë PC", "Saved in this browser only. Nothing is sent anywhere.": "Ruhet vetëm në këtë shfletues. Nuk dërgohet asgjëkund.", "My builds": "PC-të e mia", "Builds you saved in this browser. Nothing is sent anywhere.": "PC-të që ke ruajtur në këtë shfletues. Nuk dërgohet asgjë.",
  "No saved builds yet. Use Save to keep one.": "Ende asnjë PC i ruajtur. Përdor Ruaj.", "Open": "Hap", "Rename": "Riemërto", "Compare…": "Krahaso…",
  "Link copied: anyone with it sees this build": "Linku u kopjua: kushdo që e ka e sheh këtë PC", "Saved. Find it under My builds": "U ruajt. E gjen te PC-të e mia", "Couldn't save: this browser blocks storage": "Nuk u ruajt: shfletuesi e bllokon ruajtjen", "Couldn't copy: select the text and copy it yourself": "Nuk u kopjua: zgjidhe tekstin dhe kopjoje vetë",
  // part panel and picker
  "Back to build": "Kthehu te PC-ja", "In this build": "Në këtë PC", "Fits the rest of this build: no problems found.": "Përputhet me pjesët e tjera: asnjë problem.", "Show all specs": "Shfaq të gjitha specifikimet", "Change": "Ndrysho", "Remove": "Hiq",
  "Specs from the maker:": "Specifikimet nga prodhuesi:", "unverified": "e pakonfirmuar", "Type": "Lloji", "Height": "Lartësia", "Sockets": "Soketet", "Fans": "Ventilatorët", "Not stated": "Nuk jepet", "Not published": "Nuk publikohet", "Yes": "Po", "No": "Jo",
  "Filters": "Filtrat", "Brand": "Marka", "Max price": "Çmimi maksimal", "Any": "Çdo", "Price: low to high": "Çmimi: nga më i ulëti", "Price: high to low": "Çmimi: nga më i larti", "Name": "Emri", "Performance class": "Klasa e performancës",
  "Show compatible only": "Shfaq vetëm ato që përputhen", "Fits": "Përputhet", "Won't fit": "Nuk përputhet", "Fits, with a heads-up": "Përputhet, me një vërejtje", "Pick": "Zgjidh", "Current": "E zgjedhur",
  "No parts match these filters.": "Asnjë pjesë nuk i plotëson këta filtra.",
  // fixes
  "Fix it for me": "Rregulloje ti", "Keep going": "Vazhdo", "Undo": "Kthe mbrapsht", "Same price.": "I njëjti çmim.", "Swapped the power supply.": "Ushqyesi u ndryshua.",
  // the nine steps
  "Back": "Mbrapa", "Pause": "Ndalo", "Play": "Luaj", "Watch again": "Shiko sërish", "Done": "Mbaro",
  "Open up the case": "Hap kasën", "Put the glass somewhere soft. A tiled floor can shatter it.": "Vendose xhamin mbi diçka të butë. Në pllaka mund të thyhet.",
  "Slide in the power supply": "Fut ushqyesin", "Point its fan at a vent, and leave it unplugged from the wall until the end.": "Ktheje ventilatorin nga vrimat e ajrit dhe mos e lidh në prizë deri në fund.",
  "Screw in the motherboard": "Vidhos motherboard-in", "Many builders fit the next few parts on a table first. It's the same steps with more room.": "Shumë vetë i montojnë pjesët e tjera në tavolinë më parë. Hapat janë të njëjtë, me më shumë vend.",
  "Drop in the CPU": "Vendos CPU-në", "Never push. If it doesn't sit flat by its own weight, it's turned the wrong way.": "Mos e shty kurrë. Nëse nuk ulet vetë rrafsh, është kthyer gabim.",
  "Fit the cooler": "Monto ftohësin", "Peel off the plastic film, and use a pea-sized dot of thermal paste if none is pre-applied.": "Hiqi plastikën dhe vendos pak pastë termike, sa një kokërr bizele, nëse nuk e ka vetë.",
  "Click in the memory": "Fut RAM-in", "Open the clips, line up the notch and press both sticks down until the clips snap shut.": "Hap kapëset, përputh të çarën dhe shtypi të dy modulet derisa të kërcasin kapëset.", "With four slots, use the second and fourth from the CPU. The board's manual shows which.": "Me katër slote, përdor të dytin dhe të katërtin nga CPU-ja. Manuali i pllakës e tregon.",
  "Add the drive": "Shto diskun", "If the board has a metal cover, peel the film off its pad before putting it back.": "Nëse pllaka ka mbulesë metalike, hiqi shtresën mbrojtëse para se ta kthesh në vend.",
  "Seat the graphics card": "Vendos kartën grafike", "Plug in its power cable all the way, with no gap showing.": "Fute kabllon e rrymës deri në fund, pa asnjë hapësirë.",
  "Plug in and press the button": "Lidhe dhe ndize", "Connect the power cables, close the side panel, plug the screen into the graphics card and switch it on.": "Lidh kabllot e rrymës, mbyll panelin anësor, lidh ekranin te karta grafike dhe ndize.", "Screen stays black? Check that the cable is in the graphics card, not the motherboard.": "Ekrani mbetet i zi? Kontrollo që kablloja është te karta grafike, jo te motherboard-i.",
  // warning titles
  "CPU doesn't fit this motherboard": "CPU-ja nuk përputhet me këtë motherboard", "CPU doesn't support this memory type": "CPU-ja nuk e mbështet këtë lloj RAM-i", "Wrong memory type for this board": "Lloj i gabuar RAM-i për këtë pllakë", "Too many memory sticks": "Shumë module RAM",
  "More memory than the board supports": "Më shumë RAM sesa mban pllaka", "More memory than the CPU supports": "Më shumë RAM sesa mban CPU-ja", "Two kits instead of one": "Dy komplete RAM në vend të një", "Four sticks run slower": "Katër module punojnë më ngadalë", "Turn on EXPO/XMP for the full speed": "Aktivizo EXPO/XMP për shpejtësinë e plotë",
  "Cooler doesn't fit this CPU socket": "Ftohësi nuk përputhet me soketin e CPU-së", "Cooler is too tall for the case": "Ftohësi është shumë i lartë për kasën", "Cooler fits, but only just": "Ftohësi hyn, por mezi", "Cooler may struggle at full boost": "Ftohësi mund të mos mjaftojë në ngarkesë të plotë", "This CPU doesn't come with a cooler": "Kjo CPU nuk vjen me ftohës", "Uses the boxed cooler": "Përdor ftohësin e kutisë", "RAM is taller than the cooler's clearance": "RAM-i është më i lartë se hapësira nën ftohës", "No room for this radiator": "Nuk ka vend për këtë radiator",
  "Graphics card is too long for the case": "Karta grafike është shumë e gjatë për kasën", "Graphics card is too thick for the case": "Karta grafike është shumë e trashë për kasën", "Graphics card is too tall for the case": "Karta grafike është shumë e lartë për kasën", "Graphics card fits, but it's tight": "Karta grafike hyn, por ngushtë", "Motherboard doesn't fit this case": "Motherboard-i nuk hyn në këtë kasë",
  "Power supply is too weak": "Ushqyesi është shumë i dobët", "Not much power headroom": "Pak rezervë fuqie", "Below the card maker's PSU size": "Nën fuqinë që rekomandon prodhuesi i kartës", "Not enough PCIe power cables": "S'ka mjaft kabllo rryme PCIe", "Power supply doesn't fit this case": "Ushqyesi nuk hyn në këtë kasë", "Power supply is too long for the case": "Ushqyesi është shumë i gjatë për kasën", "Much bigger power supply than needed": "Ushqyes shumë më i madh sesa duhet", "An ATX 3.x PSU is recommended": "Rekomandohet ushqyes ATX 3.x", "Use the 16-pin adapter from the box": "Përdor adaptorin 16-pin të kutisë", "Seat the 16-pin plug fully": "Fute kabllon 16-pin deri në fund", "Little room for PSU cables": "Pak vend për kabllot e ushqyesit",
  "More M.2 drives than slots": "Më shumë disqe M.2 sesa slote", "Not enough SATA ports": "S'ka mjaft porta SATA", "Board has no Wi-Fi": "Pllaka nuk ka Wi-Fi", "No display output": "S'ka dalje për ekranin", "More fans than fan positions": "Më shumë ventilatorë sesa vende",
  "This board may need a BIOS update": "Kjo pllakë mund të kërkojë përditësim BIOS-i", "May need a BIOS update": "Mund të kërkojë përditësim BIOS-i", "Update the BIOS first": "Përditëso BIOS-in më parë", "Check the BIOS version for this CPU": "Kontrollo versionin e BIOS-it për këtë CPU", "Windows 11: turn on TPM if needed": "Windows 11: aktivizo TPM nëse duhet",
  "Rough guide: the CPU may hold this card back": "Orientim: CPU-ja mund ta kufizojë këtë kartë", "Rough guide: the card is the weaker part": "Orientim: karta grafike është pjesa më e dobët",
};

const CLASS: { [en: string]: string } = { entry: "bazë", "mid-range": "mesatare", "high-end": "e lartë", flagship: "më e larta", solid: "e mirë", budget: "ekonomike" };
/** Months as formatDate writes them. */
const MONTH: { [en: string]: string } = { Jan: "janar", Feb: "shkurt", Mar: "mars", Apr: "prill", May: "maj", Jun: "qershor", Jul: "korrik", Aug: "gusht", Sep: "shtator", Oct: "tetor", Nov: "nëntor", Dec: "dhjetor" };
const date = (s: string) => s.replace(/^(\w{3}) (\d+), (\d{4})$/, (_, m: string, d: string, y: string) => `${d} ${MONTH[m] ?? m} ${y}`);

const PATTERNS: [RegExp, (...m: string[]) => string][] = [
  [/^(\d+) of (\d+)$/, (a, b) => `${a} nga ${b}`], [/^Step (\d+) of (\d+)\.$/, (a, b) => `Hapi ${a} nga ${b}.`],
  [/^Show (\d+) notes? \(nothing to fix\)$/, (n) => `Shfaq ${n} shënim${n === "1" ? "" : "e"} (asgjë për të rregulluar)`],
  [/^Prices from (.+), updated (\w{3} \d+, \d{4})\.(.*)$/, (s, d, rest) => `Çmimet nga ${s}, përditësuar më ${date(d)}.${rest}`],
  [/^Send to (.+)$/, (s) => `Dërgo te ${s}`], [/^Send this PC to (.+)$/, (s) => `Dërgo këtë PC te ${s}`],
  [/^(\d+) problems? to fix(?: · (\d+) heads-ups?)?$/, (n, w) => `${n} problem${n === "1" ? "" : "e"} për të rregulluar${w ? ` · ${w} vërejtje` : ""}`],
  [/^(\d+) parts? to go(?: · (\d+) heads-ups?)?$/, (n, w) => `Edhe ${n} pjesë${w ? ` · ${w} vërejtje` : ""}`], [/^Compatible · (\d+) heads-ups?$/, (n) => `Përputhen · ${n} vërejtje`],
  [/^Add (?!to\b)(.+)$/, (x) => `Shto: ${sq(x)}`], [/^Choose (.+)$/, (x) => `Zgjidh: ${sq(x.charAt(0).toUpperCase() + x.slice(1)).toLowerCase().replace("cpu", "CPU").replace("ram", "RAM")}`],
  [/^(\d+) parts?$/, (n) => `${n} pjesë`], [/^(\d+) parts? · (\d+) that don't fit hidden$/, (n, h) => `${n} pjesë · ${h} që nuk përputhen janë fshehur`],
  [/^([\d.]+) mm spare$/, (n) => `${n} mm të lira`], [/^(\d+) slots? spare$/, (n) => `${n} slote të lira`], [/^([\d.]+) mm tall$/, (n) => `${n} mm i lartë`],
  [/^PSU (\d+) W · recommended (\d+) W\+$/, (a, b) => `Ushqyesi ${a} W · rekomandohen ${b} W+`],
  [/^Heads-up: (.+)$/, (x) => `Vërejtje: ${sq(x)}`], [/^Won't fit: (.+)$/, (x) => `Nuk përputhet: ${sq(x)}`], [/^(.+) \(unconfirmed spec\)$/, (x) => `${sq(x)} (e pakonfirmuar)`],
  [/^Your case: up to (\d+) mm long(.*)$/, (n) => `Kasa jote: deri ${n} mm e gjatë`],
  [/^([\d.]+) \/ ([\d.]+) mm max$/, (a, b) => `${a} / ${b} mm maksimumi`], [/^(\d+) \/ (\d+) slots max$/, (a, b) => `${a} / ${b} slote maksimumi`], [/^Cooler ≤ (\d+) mm$/, (n) => `Ftohësi ≤ ${n} mm`],
  [/^Tower air cooler, ([\d.]+) mm tall$/, (n) => `Ftohës me ajër, ${n} mm i lartë`], [/^Board, memory and basics (\d+) W, (\d+) drives? (\d+) W$/, (a, n, w) => `Pllaka, RAM-i e të tjera ${a} W, ${n} disk${n === "1" ? "" : "qe"} ${w} W`],
  [/^Values marked “unverified” weren't confirmed on the maker's page.*$/, () => "Vlerat “e pakonfirmuar” nuk u gjetën në faqen e prodhuesit. Kontrolloji para se të blesh."],
  [/^Swapped in (.+)$/, (x) => `U zgjodh ${x}`], [/^(.+) build loaded.*$/, (x) => `U hap: ${sq(x)}`], [/^Opened “(.+)”$/, (x) => `U hap “${x}”`],
  [/^Adds (.+)\.$/, (x) => `Shton ${x}.`], [/^Saves (.+)\.$/, (x) => `Kursen ${x}.`],
  // reasons in "Build for me"
  [/^An? (entry|mid-range|high-end|flagship|solid|budget) CPU that keeps up with the graphics card in games(; the extra 3D V-Cache helps a lot in games)?\.$/, (c, x) => `CPU e klasës ${CLASS[c]} që i përgjigjet kartës grafike në lojëra${x ? "; 3D V-Cache ndihmon shumë në lojëra" : ""}.`],
  [/^The strongest card in our list that fits your budget for (.+): (.+) class with (\d+) GB of video memory\.$/, (u, c, g) => `Karta më e fortë që hyn në buxhetin tënd${u === "gaming" ? "" : ` për ${u}`}: klasë ${CLASS[c] ?? c}, me ${g} GB memorie video.`],
  [/^(\d+) GB of video memory speeds up previews, effects and GPU encoding\.$/, (g) => `${g} GB memorie video i përshpejton efektet dhe eksportimin.`],
  [/^The best-priced (\S+) board that fits this CPU \((\S+)\), with (\d+) M\.2 slots? for fast drives( and Wi-Fi)?\.$/, (s, c, n, w) => `Pllaka ${s} më e lirë që përputhet me këtë CPU (${c}), me ${n} slot${n === "1" ? "" : "e"} M.2 për disqe të shpejta${w ? " dhe Wi-Fi" : ""}.`],
  [/^(\d+) GB \((\d+) sticks, so both memory channels are used\): (.+)\.$/, (g, n, x) => `${g} GB (${n} module): ${/games/.test(x) ? "sasia e duhur për lojërat sot" : /editing/.test(x) ? "skedarët e mëdhenj duan shumë RAM" : "mjafton për shumë skeda të hapura"}.`],
  [/^([\d.]+ [GT]B) NVMe SSD: fast loading(, with room for a good game library)?\.$/, (s, x) => `SSD NVMe ${s}: hapet shpejt${x ? ", me vend për shumë lojëra" : ""}.`],
  [/^A (\d+) mm liquid cooler: this CPU can draw ~(\d+) W at full boost\.$/, (r, w) => `Ftohje me lëng ${r} mm: kjo CPU harxhon deri ~${w} W.`],
  [/^Quieter and cooler than a stock fan(?:, rated for (\d+) W)?, and it fits the case\.$/, (w) => `Më i qetë dhe më i mirë se ftohësi i kutisë${w ? `, deri ${w} W` : ""}, dhe hyn në kasë.`],
  [/^(\d+) W covers the ~(\d+) W this build can draw with healthy headroom(, with a native 16-pin cable for the card)?\.$/, (a, b, c) => `${a} W mjaftojnë për ~${b} W që harxhon ky PC, me rezervë${c ? ", dhe ka kabllo 16-pin për kartën" : ""}.`],
  [/^Fits everything: .* for the lowest price that does\.$/, () => "I nxë të gjitha pjesët, me çmimin më të ulët."],
  [/^Plenty for office work, with built-in graphics so you don't need a graphics card(, and a cooler in the box)?\.$/, (x) => `Mjafton për zyrë, me grafikë të integruar, pa pasur nevojë për kartë grafike${x ? ", dhe me ftohës në kuti" : ""}.`],
  [/^(\d+) cores(?: \/ (\d+) threads)?: (.+)\.$/, (c, t, x) => `${c} bërthama${t ? ` / ${t} threads` : ""}: ${/exports/.test(x) ? "eksportimi shpejtohet me më shumë bërthama" : "mjaft për lojë dhe transmetim njëkohësisht"}.`],
  [/^Picked from what (.+) sells, at its own prices\. A rough guide, not a benchmark\.$/, (s) => `Zgjedhur nga pjesët që shet ${s}, me çmimet e tij. Orientim, jo matje.`],
  [/^Nothing compatible fits (.+) with the parts we have prices for\.$/, (x) => `Asnjë PC i plotë nuk hyn në ${x}.`], [/^The cheapest working build for this is about ([^.]+?)\.( .*)?$/, (x) => `PC-ja më e lirë për këtë kushton rreth ${x}.`], [/^Try (.+)$/, (x) => `Provo ${x}`],
  // steps
  [/^Take the side panel off the (.+) and lay it flat\. Every other part goes inside\.$/, (x) => `Hiqe panelin anësor të ${x} dhe shtrije. Pjesët e tjera hyjnë brenda.`],
  [/^The (.+) turns wall power into what the parts need\. Slide it into its bay and screw it to the back of the case\.$/, (x) => `${x} u jep rrymë pjesëve. Fute në vendin e vet dhe vidhose mbrapa kasës.`],
  [/^Everything plugs into the (.+)\. Line its ports up with the opening at the back, then add the screws\.$/, (x) => `Gjithçka lidhet te ${x}. Përputhi portat me hapësirën mbrapa, pastaj vidhose.`],
  [/^The (.+) is the brain\. Lift the socket lever, match the small gold triangle, set it down and close the lever\.$/, (x) => `${x} është truri. Ngri levën e soketit, përputh trekëndëshin e artë, vendose dhe mbyll levën.`],
  [/^The (.+) keeps the CPU from overheating\. Lower it straight onto the CPU and tighten the screws a little at a time, corner to corner\.$/, (x) => `${x} nuk e lë CPU-në të nxehet. Vendose drejt mbi CPU dhe shtrëngoji vidat pak nga pak, në kryq.`],
  [/^The (.+) holds Windows and your games\. Slide it into the M\.2 slot at an angle, press it flat and hold it with its screw\.$/, (x) => `${x} mban Windows-in dhe lojërat. Fute pjerrtas në slotin M.2, shtype poshtë dhe vidhose.`],
  [/^The (.+) draws your games\. Push it into the top long slot until the latch clicks, then screw it to the case\.$/, (x) => `${x} krijon pamjen e lojërave. Fute në slotin e gjatë sipër derisa të kërcasë, pastaj vidhose te kasa.`],
];

/** One text in Albanian, or the text itself when it isn't listed. */
export function sq(text: string): string {
  const t = text.replace(/\s+/g, " ").trim();
  if (!t) return text;
  if (Object.hasOwn(EXACT, t)) return text.replace(/^(\s*)[\s\S]*?(\s*)$/, (_, a: string, z: string) => a + EXACT[t] + z);
  for (const [re, to] of PATTERNS) {
    const m = re.exec(t);
    if (m) return to(...m.slice(1));
  }
  return text;
}

const ATTRS = ["aria-label", "title", "placeholder"];
function text(n: Text): void {
  if (n.parentElement?.closest("script, style, textarea, [data-asis]")) return;
  const now = n.data, to = sq(now);
  if (to !== now) n.data = to;
}
function tree(root: Node): void {
  if (root instanceof Text) return text(root);
  if (!(root instanceof Element)) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) text(w.currentNode as Text);
  for (const e of [root, ...root.querySelectorAll("[aria-label], [title], [placeholder]")]) for (const a of ATTRS) {
    const v = e.getAttribute(a);
    if (v && sq(v) !== v) e.setAttribute(a, sq(v));
  }
}
/** Translate the page now and whatever is added to it later. */
export function translatePage(): void {
  document.documentElement.lang = "sq";
  tree(document.body);
  new MutationObserver((list) => {
    for (const m of list) m.type === "characterData" ? text(m.target as Text) : m.addedNodes.forEach(tree);
  }).observe(document.body, { childList: true, characterData: true, subtree: true });
}
