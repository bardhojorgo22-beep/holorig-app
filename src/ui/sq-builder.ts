/** Albanian for the builder's list, picker, sharing and saved builds (used by ui/sq.ts, which has the rest). */
interface Words { sq(text: string): string; cats(list: string): string; date(d: string): string }

export const BUILDER_EXACT: { [en: string]: string } = {
  // the frame and the first visit
  "Your build": "PC-ja jote", "Your parts": "Pjesët e tua", "Beginner mode": "Mënyra për fillestarë", "Menu": "Menyja", "Look": "Pamja", "Options": "Opsionet", "Parts of a PC": "Pjesët e një PC-je", "Part details": "Detajet e pjesës",
  "3D view of your PC": "Pamja 3D e PC-së tënde", "Lighting mood": "Ndriçimi i skenës", "Switch the 3D case between white and black": "Ndërro kasën 3D mes së bardhës dhe së zezës", "RGB lighting": "Dritat RGB",
  "Explains the dotted words: hover, tap or Tab to one": "Shpjegon fjalët me pika: kaloji mausin sipër ose preki", "Main": "Menyja kryesore", "Start a new build": "Fillo një PC të re",
  "PC builder: pick parts, check that they fit and see the PC in 3D": "Ndërto PC-në: zgjidh pjesët, shiko nëse përputhen dhe shikoje në 3D",
  "The line above the parts says if everything fits.": "Rreshti mbi pjesët tregon nëse përputhet gjithçka.",
  "If something doesn't, we say why and offer to fix it. You can't break anything.": "Nëse diçka nuk përputhet, të themi pse dhe të ofrojmë ta rregullojmë. Nuk prish dot asgjë.",
  "Tell us your budget and what you'll do with it. We pick eight parts that fit together and say why.": "Na thuaj buxhetin dhe për çfarë do ta përdorësh. Zgjedhim tetë pjesë që përputhen dhe të themi pse.",
  "Just look around": "Vetëm po shikoj", "Start empty": "Fillo bosh", "Ready builds": "PC gati", "All parts taken out": "U hoqën të gjitha pjesët", "Loading prices…": "Po ngarkohen çmimet…",
  "Does it fit together?": "A përputhen pjesët?", "Room and power": "Hapësira dhe fuqia", "Room inside the case": "Hapësira brenda kasës", "I want a small PC": "Dua një PC të vogël", "Text for Reddit": "Tekst për Reddit", "Shopping list": "Lista e blerjes",
  "The brain. Start here.": "Truri. Fillo këtu.", "Keeps the CPU from overheating.": "Nuk e lë CPU-në të nxehet.", "Connects every other part.": "Lidh të gjitha pjesët e tjera.", "Short-term memory. More of it keeps more open at once.": "Memoria e shkurtër. Sa më shumë, aq më shumë programe të hapura.",
  "Draws your games. Matters most for them.": "Krijon pamjen e lojërave. Për to është më e rëndësishmja.", "Holds Windows, games and files.": "Mban Windows-in, lojërat dhe skedarët.", "Turns wall power into what the parts need.": "U jep pjesëve rrymën që u duhet.", "Holds it all.": "I mban të gjitha.",
  "Sits in the motherboard socket, under the cooler.": "Rri në soketin e pllakës, poshtë ftohësit.", "Clicks into the slots right next to the CPU.": "Hyn në slotet pranë CPU-së.", "Long PCIe slot on the board, plus PSU power cables.": "Sloti i gjatë PCIe i pllakës, plus kabllot e ushqyesit.",
  "Cables run to the board, CPU, GPU and drives.": "Kabllot shkojnë te pllaka, CPU-ja, karta grafike dhe disqet.", "Plug into fan headers on the board (RGB needs its own header).": "Lidhen te pllaka (RGB ka lidhësin e vet).",
  // verdicts and warnings
  "Problem": "Problem", "Likely problem": "Problem i mundshëm", "Heads-up": "Vërejtje", "Probably won't fit": "Ndoshta nuk përputhet", "Won't fit": "Nuk përputhet", "Why it matters:": "Pse ka rëndësi:", "How to fix:": "Si rregullohet:",
  "Why, and other ways to fix it": "Pse, dhe mënyra të tjera", "Why, and what to do": "Pse, dhe çfarë të bësh", "What the maker says": "Çfarë thotë prodhuesi", "same price": "i njëjti çmim", "Show the fix": "Shfaq zgjidhjen", "Does it fit?": "A përputhet?",
  "The maker's page didn't confirm one of the specs behind this. Check it before you buy.": "Faqja e prodhuesit nuk e konfirmon një nga këto vlera. Verifikoje para se të blesh.",
  // the parts list
  "Details": "Detaje", "Quantity": "Sasia", "One fewer": "Një më pak", "One more": "Një më shumë", "Comes with the CPU": "Vjen me CPU-në", "Comes with the CPU. A bigger one is quieter.": "Vjen me CPU-në. Një më i madh është më i qetë.", "The CPU's own cooler": "Ftohësi i CPU-së",
  "You already have this": "E ke tashmë", "You already have this.": "E ke tashmë.", "Not in the total.": "Nuk është në total.", "Not in the total": "Nuk janë në total", "I need one after all": "Më duhet një", "I already have one": "E kam një", "All picked": "Të gjitha të zgjedhura",
  "Marketplace only": "Vetëm nga shitës privatë", "No longer sold": "Nuk shitet më", "No current price": "S'ka çmim aktual", "Wi-Fi": "Wi-Fi", "No Wi-Fi": "Pa Wi-Fi", "SATA port": "portë SATA",
  "Maximum Turbo Power": "Fuqia maksimale Turbo",
  "Windows": "Windows", "You install it yourself from a USB stick. It needs a licence.": "E instalon vetë nga një USB. Kërkon licencë.", "Match it to the graphics card: 1080p, 1440p or 4K.": "Zgjidhe sipas kartës grafike: 1080p, 1440p ose 4K.",
  "Keyboard, mouse and headset": "Tastiera, mausi dhe kufjet", "Goes between the CPU and its cooler. Many coolers come with some, so check the box.": "Vihet mes CPU-së dhe ftohësit. Shumë ftohës e kanë në kuti, ndaj kontrolloje.",
  "A Phillips screwdriver and a USB stick": "Një kaçavidë yll dhe një USB", "The only tool you need, and a stick of 8 GB or more for Windows.": "Mjeti i vetëm që të duhet, dhe një USB 8 GB ose më shumë për Windows-in.",
  // total and budget
  "No total": "Pa total", "Set a budget": "Vendos buxhetin", "Set budget": "Vendose", "No budget": "Pa buxhet", "Your budget": "Buxheti yt", "Change your budget": "Ndrysho buxhetin", "Change": "Ndrysho", "About our prices": "Për çmimet tona",
  "We show how much is left as you change parts. Windows, a monitor and a keyboard are not in the total.": "Tregojmë sa të mbetet ndërsa ndryshon pjesët. Windows-i, monitori dhe tastiera nuk janë në total.",
  "1.4 for older or no PSU picked": "1.4 për ushqyes më të vjetër ose të pazgjedhur", "Graphics card (stock)": "Karta grafike (standarde)",
  // choosing a part
  "Sort": "Rendit", "Clear": "Pastro", "Clear filters": "Pastro filtrat", "Compare": "Krahaso", "Pick": "Zgjidh", "Picked": "E zgjedhur", "In your build": "Në PC-në tënde", "Good picks for this build": "Zgjedhje të mira për këtë PC", "Everything else that fits": "Të tjerat që përputhen", "Fits your build": "Përputhen me PC-në tënde",
  "You can compare three at a time": "Mund të krahasosh tri njëherësh", "Tick one or two more to compare": "Shëno edhe një ose dy për t'i krahasuar", "No parts with a current price here. Turn on “Show unpriced parts” to see them all.": "Këtu s'ka pjesë me çmim. Aktivizo “Shfaq edhe pjesët pa çmim” për t'i parë të gjitha.",
  "Most room to spare": "Me më shumë vend", "Smallest first": "Më e vogla e para", "Smallest first (litres)": "Më e vogla e para (litra)", "Fastest first": "Më e shpejta e para", "Best fit first": "Më të përshtatshmet të parat", "Highest price": "Çmimi më i lartë", "Lowest price": "Çmimi më i ulët",
  "In stock only": "Vetëm në gjendje", "In stock": "Në gjendje", "Fits my case": "Hyn në kasën time", "Has Wi-Fi": "Me Wi-Fi", "Highest price to show": "Çmimi më i lartë për t'u shfaqur", "Any": "Çdo", "Any price": "Çdo çmim", "Colour": "Ngjyra", "Color": "Ngjyra", "Capacity": "Kapaciteti", "Cores": "Bërthamat", "VRAM": "Memoria video", "Wattage": "Fuqia", "Size": "Madhësia",
  "Black": "E zezë", "White": "E bardhë", "Silver": "Argjend", "Gray": "Gri", "Pink": "Rozë", "Blue": "Blu", "Wood": "Dru", "RGB": "RGB", "No RGB": "Pa RGB", "Fixed": "Me kabllo fikse", "Fully modular": "Plotësisht modular", "Semi-modular": "Gjysmë modular", "Liquid (AIO)": "Me ujë (AIO)", "Low profile": "I ulët", "Tower": "Me ajër",
  // side by side
  "Not tested": "Pa test", "The same on all of them": "Njësoj te të gjitha", "Back to the list": "Kthehu te lista", "In games": "Në lojëra", "Back to build": "Kthehu te PC-ja",
  // specs
  "Clamps onto the CPU; its fan plugs into the board.": "Vihet mbi CPU; ventilatori i tij lidhet te pllaka.", "Holds CPU, RAM, GPU and SSD; powered by the PSU.": "Mban CPU-në, RAM-in, kartën grafike dhe SSD-në; merr rrymë nga ushqyesi.", "M.2 drives screw onto the board; SATA drives use a cable.": "Disqet M.2 vidhosen te pllaka; disqet SATA lidhen me kabllo.", "Board screws in; front USB and power wire to it.": "Pllaka vidhoset brenda; USB-ja dhe butoni i përparmë lidhen te ajo.",
  "One of the fastest CPUs for games.": "Ndër CPU-të më të shpejta për lojëra.", "Very fast in games, a step behind the best gaming CPUs.": "Shumë e shpejtë në lojëra, një hap pas më të mirave.", "Fast in games.": "E shpejtë në lojëra.", "The best gaming CPUs are clearly quicker, mostly with a top graphics card.": "Më të mirat janë qartë më të shpejta, sidomos me një kartë të fortë.", "Good for everyday gaming, but well behind the best gaming CPUs.": "E mirë për lojëra të përditshme, por larg më të mirave.", "Not stated": "Nuk jepet", "unverified": "e pakonfirmuar", "Hide out of stock": "Fshih ato pa gjendje", "Wi-Fi built in": "Me Wi-Fi", "Lights": "Dritat", "Watts": "Fuqia", "Card length": "Gjatësia e kartës", "Takes a card of": "Pranon karta", "Any length": "Çdo gjatësi",
  "Add a CPU and graphics card to see the estimate.": "Shto një CPU dhe një kartë grafike për të parë vlerësimin.", "Your own graphics card isn't in this estimate.": "Karta jote grafike nuk është në këtë vlerësim.", "Check the power supply its maker recommends.": "Kontrollo ushqyesin që rekomandon prodhuesi i saj.",
  "Socket": "Soketi", "Cores / threads": "Bërthama / threads", "Clock (base / boost)": "Frekuenca (bazë / maksimale)", "Base power": "Konsumi bazë", "TDP": "TDP", "Max turbo power": "Konsumi maksimal", "Max power (PPT)": "Konsumi maksimal (PPT)", "Official RAM speed": "Shpejtësia zyrtare e RAM-it",
  "Built-in graphics": "Grafikë e integruar", "Cooler in the box": "Ftohës në kuti", "PCIe": "PCIe", "Series": "Seria", "Air, low profile": "Me ajër, i ulët", "Radiator": "Radiatori", "Fans": "Ventilatorët", "Chipset": "Chipset", "Max RAM": "RAM maksimumi", "M.2 slots": "Slotet M.2", "None": "Asnjë",
  "SATA ports": "Portat SATA", "Graphics slot": "Sloti i kartës grafike", "BIOS Flashback": "BIOS Flashback", "Wi-Fi / LAN": "Wi-Fi / LAN", "Front USB-C header": "Lidhës USB-C përpara", "CPU support": "CPU-të që mbështet", "BIOS note": "Shënim për BIOS-in", "Lane sharing": "Linja të përbashkëta",
  "Speed": "Shpejtësia", "Latency": "Vonesa", "Voltage": "Voltazhi", "Profiles": "Profilet", "Chip": "Çipi", "Video memory": "Memoria video", "Board power": "Konsumi i kartës", "Recommended PSU": "Ushqyesi i rekomanduar", "Power plugs": "Lidhësit e rrymës", "Length": "Gjatësia", "Thickness": "Trashësia", "Height": "Lartësia",
  "Height off the slot": "Lartësia nga sloti", "Outputs": "Daljet", "Form factor": "Formati", "Read / write": "Lexim / shkrim", "Spindle speed": "Rrotullimet", "Cache": "Cache", "Endurance": "Jetëgjatësia", "Heatsink": "Ftohës i vet", "Efficiency": "Efiçienca", "Standard": "Standardi", "Cables": "Kabllot", "Fixed (not modular)": "Fikse (jo modular)",
  "16-pin GPU cables": "Kabllo 16-pin për kartën", "8-pin PCIe plugs": "Lidhës PCIe 8-pin", "Warranty": "Garancia", "Boards": "Pllakat", "Max GPU length": "Gjatësia maksimale e kartës", "Max cooler height": "Lartësia maksimale e ftohësit", "Radiators (mm)": "Radiatorët (mm)", "None listed": "Nuk jepen", "Expansion slots": "Slotet mbrapa", "Drive bays": "Vendet për disqe",
  "Front USB-C": "USB-C përpara", "Side panel": "Paneli anësor", "Outside size": "Përmasat e jashtme", "Airflow": "Ajrosja", "Static pressure": "Presioni i ajrit", "Noise": "Zhurma", "Connector": "Lidhësi", "Yes": "Po", "No": "Jo", "Volume": "Vëllimi", "Included fans": "Ventilatorë në kuti", "Memory type": "Lloji i RAM-it",
  // hints in the empty rows
  "Start here.": "Fillo këtu.", "6 to 8 cores are plenty for games; more help with video editing.": "6 deri 8 bërthama mjaftojnë për lojëra; më shumë ndihmojnë te montazhi.",
  "Its socket decides which CPUs fit, so pick the CPU first if you can.": "Soketi i saj vendos cilat CPU hyjnë, ndaj zgjidh më parë CPU-në, nëse mundesh.", "DDR4 or DDR5 depends on the motherboard.": "DDR4 ose DDR5 varet nga pllaka.", "32 GB is a good size for games.": "32 GB është madhësi e mirë për lojëra.",
  "This matters most for games.": "Kjo është më e rëndësishmja për lojëra.", "Match it to your screen: 1080p, 1440p or 4K.": "Zgjidhe sipas ekranit: 1080p, 1440p ose 4K.", "It has to list your CPU's socket.": "Duhet të mbështesë soketin e CPU-së.", "A bigger one is quieter.": "Një më i madh është më i qetë.",
  "An extra drive for more games and files.": "Një disk tjetër për më shumë lojëra dhe skedarë.", "M.2 drives need no cables.": "Disqet M.2 nuk duan kabllo.", "It holds Windows and your games.": "Mban Windows-in dhe lojërat.", "1 TB is a good start.": "1 TB është fillim i mirë.", "Pick it last, when we know how much power you need.": "Zgjidhe të fundit, kur dihet sa fuqi duhet.",
  "Mostly a matter of taste.": "Kryesisht çështje shijeje.", "Bigger ones are easier to build in.": "Në më të mëdhatë montohet më lehtë.", "Optional.": "Jo e detyrueshme.", "Your case already comes with fans.": "Kasa jote vjen me ventilatorë.", "Many cases come with one or more.": "Shumë kasa vijnë me një ose më shumë.",
  // why a part is a good pick
  "Lowest price with Wi-Fi": "Çmimi më i ulët me Wi-Fi", "Lowest price that fits": "Çmimi më i ulët që përputhet", "Lowest price with enough power": "Çmimi më i ulët me fuqi të mjaftueshme", "Lowest price, enough power, fully modular": "Çmimi më i ulët, fuqi e mjaftueshme, plotësisht modular", "Lowest price with fans included": "Çmimi më i ulët me ventilatorë në kuti",
  "Lowest price that's good for everyday gaming": "Çmimi më i ulët për lojëra të përditshme", "Lowest price that's fast in games": "Çmimi më i ulët nga të shpejtat në lojëra", "Lowest price that's among the fastest for games": "Çmimi më i ulët ndër më të shpejtat për lojëra",
  // sharing
  "Share this build": "Shpërnda këtë PC", "Whoever opens the link sees this exact PC in 3D, with the check and the prices. The build is inside the link itself, so nothing is uploaded.": "Kush e hap linkun sheh pikërisht këtë PC në 3D, me kontrollin dhe çmimet. PC-ja është brenda linkut, ndaj nuk ngarkohet asgjë.",
  "Name": "Emri", "(optional, shown to them)": "(jo i detyrueshëm, e shohin edhe ata)", "Anna's first PC": "PC-ja e parë e Anës", "Link": "Linku", "Send it…": "Dërgoje…", "Link copied. Paste it anywhere.": "Linku u kopjua. Ngjite ku të duash.", "Couldn't copy: select the text and copy it yourself": "Nuk u kopjua: zgjidhe tekstin dhe kopjoje vetë",
  "There's nothing to share yet: pick a part first": "Ende s'ka çfarë të shpërndash: zgjidh një pjesë", "There's nothing to copy yet: pick a part first": "Ende s'ka çfarë të kopjosh: zgjidh një pjesë", "There's nothing to save yet: pick a part first": "Ende s'ka çfarë të ruash: zgjidh një pjesë",
  "A shared build": "Një PC e shpërndarë", "About your link": "Për linkun", "You're looking at a shared build": "Po shikon një PC që ta kanë dërguar", "Make it mine": "Bëje timen", "See it in 3D": "Shikoje në 3D", "Back to my own build": "Kthehu te PC-ja ime", "Build my own": "Ndërto timen", "OK": "Në rregull",
  "You changed it. Press “Make it mine” to keep your version.": "E ndryshove. Shtyp “Bëje timen” për ta mbajtur.", "Your own build is safe. Nothing here replaces it unless you press “Make it mine”.": "PC-ja jote është e sigurt. Asgjë këtu nuk e zëvendëson, veç nëse shtyp “Bëje timen”.", "Change anything you like: the person who sent it won't see that.": "Ndrysho çfarë të duash: ai që ta dërgoi nuk e sheh.",
  "This is your own last build instead.": "Kjo është PC-ja jote e fundit.", "This is one of our ready builds instead.": "Kjo është një nga PC-të tona gati.", "That part isn't in our list any more.": "Ajo pjesë nuk është më në listën tonë.", "This link is damaged, so we can't open the build in it.": "Ky link është i dëmtuar, ndaj nuk e hapim dot PC-në.",
  "Ask for it again, or copy the whole link.": "Kërkoje përsëri, ose kopjoje linkun të plotë.", "Part of this link got lost on the way, so this may not be the whole build.": "Një pjesë e linkut humbi rrugës, ndaj kjo mund të mos jetë PC-ja e plotë.", "Ask for the link again.": "Kërkoje linkun përsëri.",
  "This link has only some of the parts of a PC.": "Ky link ka vetëm disa nga pjesët e një PC-je.", "If you expected more, it was cut short on the way: ask for it again.": "Nëse prisje më shumë, u pre rrugës: kërkoje përsëri.", "We don't have that ready build any more.": "Atë PC gati nuk e kemi më.",
  // saved builds
  "My build": "PC-ja ime", "Your list is full": "Lista jote është plot", "Saved. Find it under My saved builds": "U ruajt. E gjen te PC-të e mia të ruajtura", "Kept in this browser only. Clearing your browser's data deletes them.": "Ruhen vetëm në këtë shfletues. Fshihen kur pastron të dhënat e tij.", "Kept for you": "E ruajtur për ty", "Compare builds": "Krahaso PC-të", "Delete": "Fshi",
  "Nothing saved yet. Press Save and your build is kept here.": "Ende asgjë. Shtyp Ruaj dhe PC-ja jote mbetet këtu.", "Your earlier build is in My saved builds": "PC-ja jote e mëparshme është te PC-të e mia të ruajtura", "It's yours now. Your earlier build is in My saved builds": "Tani është jotja. PC-ja e mëparshme është te PC-të e mia të ruajtura", "It's yours now. This browser remembers it": "Tani është jotja. Ky shfletues e mban mend",
  // the 3D view, sound and photo
  "Turn sound on": "Ndiz zërin", "Turn sound off": "Fik zërin", "Sound on": "Zëri ndezur", "Sound off": "Zëri fikur", "Take a studio photo of this build": "Bëj një foto studioje të kësaj PC-je", "Photo of your build": "Foto e PC-së tënde", "Photo progress": "Ecuria e fotos", "Setting up the studio…": "Po përgatitet studioja…", "Save picture": "Ruaj foton",
  "Real light, worked out on your own graphics chip.": "Dritë e vërtetë, e llogaritur në pajisjen tënde.", "Nothing is uploaded.": "Nuk ngarkohet asgjë.", "Taking the photo…": "Po bëhet fotoja…", "Nearly there…": "Edhe pak…", "Your photo is ready": "Fotoja është gati", "The photo didn't work on this device.": "Fotoja nuk punoi në këtë pajisje.", "The 3D view still does.": "Pamja 3D punon.", "The picture couldn't be saved": "Fotoja nuk u ruajt",
  "Real light, worked out on your own graphics chip. Nothing is uploaded.": "Dritë e vërtetë, e llogaritur në pajisjen tënde. Nuk ngarkohet asgjë.",
  "This needs the 3D view, which doesn't work in this browser": "Kërkon pamjen 3D, që nuk punon në këtë shfletues", "The 3D view is still loading": "Pamja 3D po ngarkohet ende", "This browser has 3D (WebGL) turned off.": "Ky shfletues e ka 3D-në (WebGL) të fikur.", "The 3D view couldn't load.": "Pamja 3D nuk u ngarkua.", "This is a picture of the starter build.": "Kjo është një foto e PC-së fillestare.",
  "This is an example picture, not your exact build.": "Kjo është një foto shembull, jo pikërisht PC-ja jote.", "Everything else works.": "Çdo gjë tjetër punon.", "Beginner mode off": "Mënyra për fillestarë u fik", "Beginner mode on: tap a dotted word and we explain it": "Mënyra për fillestarë: prek një fjalë me pika dhe ta shpjegojmë", "Beginner mode on: hover a dotted word and we explain it": "Mënyra për fillestarë: kalo mausin mbi një fjalë me pika dhe ta shpjegojmë",
  "How big?": "Sa e madhe?", "The maker of this case doesn't give its size": "Prodhuesi i kësaj kase nuk e jep madhësinë",
  "Blue air goes in, orange air comes out.": "Ajri blu hyn, ajri portokalli del.", "This shows which way fans usually push air in a case; it isn't a simulation.": "Tregon si lëviz zakonisht ajri në një kasë; nuk është simulim.",
  "All cases again": "Përsëri të gjitha kasat", "ask for the price": "pyet për çmimin", "Undo": "Zhbëj", "Redo": "Ribëj",
  // words explained (logic/glossary.ts)
  "The CPU's plug shape. A CPU only fits a motherboard with the same socket (for example AM5 or LGA1851).": "Forma e lidhjes së CPU-së. Një CPU hyn vetëm në një pllakë me të njëjtin soket (p.sh. AM5 ose LGA1851).",
  "The motherboard's helper chip. It decides which CPUs, USB ports and extra drives the board supports.": "Çipi ndihmës i pllakës. Vendos cilat CPU, porta USB dhe disqe shtesë mbështet pllaka.",
  "Separate workers inside the CPU. More cores help with video editing and many apps at once; games use about 6–8.": "Punëtorë të veçantë brenda CPU-së. Më shumë bërthama ndihmojnë te montazhi dhe shumë programe njëherësh; lojërat përdorin rreth 6–8.",
  "Tasks the CPU can juggle at once. Usually 1 or 2 per core.": "Sa punë bën CPU-ja njëherësh. Zakonisht 1 ose 2 për bërthamë.",
  "The CPU's top speed (GHz) when it's working hard. Higher is faster, within the same family.": "Shpejtësia maksimale e CPU-së (GHz) kur punon fort. Më e lartë është më e shpejtë, brenda së njëjtës familje.",
  "How much power (watts) the part is rated to use and turn into heat. Used to size the PSU and cooler.": "Sa energji (vat) harxhon pjesa dhe e kthen në nxehtësi. Sipas saj zgjidhen ushqyesi dhe ftohësi.",
  "Graphics built into the CPU. Enough for the desktop and video, too slow for most new games.": "Grafikë brenda CPU-së. Mjafton për punë dhe video, por është e ngadaltë për shumicën e lojërave të reja.",
  "The graphics card's own memory. More VRAM lets games use sharper textures at high resolutions.": "Memoria e vetë kartës grafike. Me më shumë VRAM lojërat duken më të qarta në rezolucione të larta.",
  "The most power the graphics card is designed to draw. It's the biggest number in most builds.": "Sa energji harxhon më së shumti karta grafike. Në shumicën e PC-ve është numri më i madh.",
  "The smallest power supply the GPU maker recommends for a typical PC with this card.": "Ushqyesi më i vogël që rekomandon prodhuesi për një PC të zakonshme me këtë kartë.",
  "Graphics card length. It must be shorter than the case's maximum, or it won't fit.": "Gjatësia e kartës grafike. Duhet të jetë më e shkurtër se maksimumi i kasës, ndryshe nuk hyn.",
  "The power plugs the graphics card needs from the power supply: 8-pin plugs or one newer 16-pin plug.": "Lidhësit që i duhen kartës grafike nga ushqyesi: 8-pin ose një lidhës i ri 16-pin.",
  "The slot generation and width the card uses. Newer cards work in older slots, a little slower.": "Gjenerata dhe gjerësia e slotit të kartës. Kartat e reja punojnë edhe në slote më të vjetra, pak më ngadalë.",
  "DDR4 or DDR5. The RAM, motherboard and CPU must all use the same type: the slots are shaped differently.": "DDR4 ose DDR5. RAM-i, pllaka dhe CPU-ja duhet të përdorin të njëjtin lloj: slotet kanë formë tjetër.",
  "How much the RAM or drive holds. 32 GB of RAM suits gaming; 1–2 TB of storage holds a good game library.": "Sa mban RAM-i ose disku. 32 GB RAM janë mirë për lojëra; 1–2 TB disk mbajnë shumë lojëra.",
  "RAM speed in MT/s. Faster RAM helps a little in games, mostly on AMD Ryzen.": "Shpejtësia e RAM-it në MT/s. RAM-i më i shpejtë ndihmon pak në lojëra, sidomos me AMD Ryzen.",
  "RAM latency (CL). Lower is quicker to respond, at the same speed.": "Vonesa e RAM-it (CL). Me të njëjtën shpejtësi, më e ulët përgjigjet më shpejt.",
  "How many memory modules. Must not be more than the board's memory slots.": "Sa module RAM. Nuk duhet të jenë më shumë se slotet e pllakës.",
  "The size standard: ATX (full size), Micro-ATX (shorter) or Mini-ITX (small). A case lists which boards fit.": "Madhësia: ATX (e plotë), Micro-ATX (më e shkurtër) ose Mini-ITX (e vogël). Kasa tregon cilat pllaka hyjnë.",
  "How many RAM sticks the board can hold.": "Sa module RAM mban pllaka.",
  "Slots for M.2 SSDs, the small fast drives that screw onto the board.": "Slote për SSD M.2, disqet e vogla e të shpejta që vidhosen te pllaka.",
  "How the drive connects. NVMe (M.2) is several times faster than SATA.": "Si lidhet disku. NVMe (M.2) është disa herë më i shpejtë se SATA.",
  "How fast the drive reads big files. Faster drives load games and copy files quicker.": "Sa shpejt lexon disku skedarë të mëdhenj. Disqet e shpejta i hapin lojërat më shpejt.",
  "The most power the PSU can deliver. Pick 25–40 % more than the build's estimated load.": "Sa energji jep më së shumti ushqyesi. Zgjidh 25–40 % më shumë se konsumi i vlerësuar i PC-së.",
  "80 PLUS rating. Gold or better wastes less power as heat, so it runs cooler and quieter.": "Vlerësimi 80 PLUS. Gold ose më mirë humb më pak energji si nxehtësi, ndaj është më i ftohtë dhe më i qetë.",
  "Fully modular PSUs let you plug in only the cables you use: tidier and better airflow.": "Te ushqyesit plotësisht modularë lidh vetëm kabllot që të duhen: më rregullt dhe më shumë ajër.",
  "The newer 12V-2x6 (12VHPWR) plug used by many recent graphics cards.": "Lidhësi i ri 12V-2x6 (12VHPWR) që përdorin shumë karta të reja.",
  "The longest graphics card the case can hold.": "Karta grafike më e gjatë që hyn në kasë.",
  "The tallest CPU air cooler that fits under the case's side panel.": "Ftohësi me ajër më i lartë që hyn nën panelin anësor të kasës.",
  "Liquid coolers have a radiator (120, 240, 280 or 360 mm long). The case needs a mount that size.": "Ftohësit me ujë kanë radiator (120, 240, 280 ose 360 mm). Kasa duhet të ketë vend për atë madhësi.",
  "Air cooler height. It must be lower than the case's CPU cooler limit.": "Lartësia e ftohësit me ajër. Duhet të jetë më e ulët se kufiri i kasës.",
  "How much air the fan moves (CFM). Higher cools better but is often louder.": "Sa ajër lëviz ventilatori (CFM). Më shumë ftoh më mirë, por shpesh bën më shumë zhurmë.",
  "How loud the fan is at full speed (dBA). Under 25 dBA is very quiet.": "Sa zhurmë bën ventilatori me shpejtësi të plotë (dBA). Nën 25 dBA është shumë i qetë.",
  "Built-in colour lighting. Purely for looks; RGB fans need a matching header or controller.": "Drita me ngjyra. Vetëm për pamje; ventilatorët RGB duan lidhësin ose kontrolluesin e duhur.",
  "Our estimate: CPU max power + graphics card power + 50–100 W for everything else.": "Vlerësimi ynë: konsumi maksimal i CPU-së + karta grafike + 50–100 W për të tjerat.",
  "How many expansion-slot widths the graphics card covers. Small cases only fit thinner (2–3 slot) cards.": "Sa slote zë karta grafike në trashësi. Në kasat e vogla hyjnë vetëm karta më të holla (2–3 slote).",
  "Ports for 2.5-inch SATA drives (one cable each). M.2 drives don't use them.": "Porta për disqe SATA 2.5 inç (një kabllo secili). Disqet M.2 nuk i përdorin.",
  "Some slots share the same connection: using one can switch another off. Plan which slots your drives go in.": "Disa slote ndajnë të njëjtën lidhje: kur përdor njërin, tjetri mund të fiket. Mendo ku i vendos disqet.",
  "A one-click setting in the BIOS (XMP for Intel, EXPO for AMD) that runs the RAM at its advertised speed.": "Një cilësim në BIOS (XMP për Intel, EXPO për AMD) që e punon RAM-in me shpejtësinë e shkruar në kuti.",
  "Power supply size. ATX is standard; SFX is a small size for compact cases.": "Madhësia e ushqyesit. ATX është standardi; SFX është e vogël, për kasa kompakte.",
  "The classic 8-pin (6+2) PCIe power plugs. Older and AMD cards often need two or three.": "Lidhësit klasikë 8-pin (6+2) PCIe. Kartat më të vjetra dhe ato AMD shpesh duan dy ose tre.",
  "How much heat (W) the maker says the cooler can handle. Should be above the CPU's power.": "Sa nxehtësi (W) përballon ftohësi sipas prodhuesit. Duhet të jetë mbi konsumin e CPU-së.",
  "How many 120 mm fans the case can hold in total, including any on a radiator.": "Sa ventilatorë 120 mm mban kasa gjithsej, bashkë me ata të radiatorit.",
  "A rough performance class (entry, mid, high, flagship) used for the CPU/GPU pairing hint. Not a benchmark.": "Një klasë e përafërt e shpejtësisë, për të parë nëse CPU-ja dhe karta janë afër. Nuk është matje.",
  "The most power the CPU draws at full boost (Intel: Maximum Turbo Power; AMD: PPT). Used to size the PSU and cooler.": "Sa energji harxhon më së shumti CPU-ja (Intel: Maximum Turbo Power; AMD: PPT). Sipas saj zgjidhen ushqyesi dhe ftohësi.",
  "How tall your RAM can be before it hits the cooler's fan or fins.": "Sa i lartë mund të jetë RAM-i para se të prekë ftohësin.",
  "A button that updates the BIOS from a USB stick, even without a CPU fitted. Handy when a new CPU needs a newer BIOS.": "Një buton që përditëson BIOS-in nga një USB, edhe pa CPU. I dobishëm kur një CPU e re kërkon BIOS më të ri.",
  "ATX 3.x power supplies are built for the short power spikes of modern graphics cards and include the 16-pin cable.": "Ushqyesit ATX 3.x janë bërë për kulmet e shkurtra të kartave të reja dhe e kanë kabllon 16-pin.",
  "Spare room in mm between a part and the case's limit. Under ~10 mm for a graphics card is tight; a negative number means it won't fit.": "Hapësira në mm mes pjesës dhe kufirit të kasës. Nën rreth 10 mm për një kartë grafike është ngushtë; numri negativ do të thotë që nuk hyn.",
  "The maker's page didn't confirm this value. Treat it as likely, and check before you buy.": "Faqja e prodhuesit nuk e konfirmon këtë vlerë. Merre si të mundshme dhe verifikoje para se të blesh.",
  // the step-by-step build
  "Step-by-step build": "Montimi hap pas hapi", "Leave the step-by-step build": "Dil nga montimi hap pas hapi", "Play": "Vazhdo", "Pause": "Ndal", "Watch again": "Shiko përsëri", "Done": "Mbaro", "Connect the cables": "Lidh kabllot", "Nothing to build yet": "Ende s'ka çfarë të montohet",
  "Fit the cooler from the CPU's box": "Vendos ftohësin e kutisë së CPU-së", "This CPU comes with its own cooler. Lower it straight on and fasten it evenly.": "Kjo CPU vjen me ftohësin e vet. Vendose drejt dhe shtrëngoje njëlloj në të gjitha anët.", "Its paste is usually already on, so don't add more.": "Pasta zakonisht është vënë, ndaj mos shto tjetër.",
  "The two plugs only fit one way round.": "Të dy lidhësit hyjnë vetëm nga një anë.", "It takes a firm push. Half-seated memory is the most common reason a new PC won't start.": "Duhet shtypur fort. RAM-i i futur përgjysmë është arsyeja më e shpeshtë pse një PC e re nuk ndizet.", "This card needs no power cable of its own.": "Kjo kartë nuk ka nevojë për kabllo rryme.",
  "Only use the cables that came with this power supply. Others can be wired differently.": "Përdor vetëm kabllot që erdhën me këtë ushqyes. Të tjerat mund të jenë të lidhura ndryshe.", "The screen plugs into the motherboard, since this build has no graphics card.": "Ekrani lidhet te pllaka, sepse kjo PC nuk ka kartë grafike.",
  "From the power supply: the wide 24-pin plug to the side of the board, the CPU plug to its top corner.": "Nga ushqyesi: lidhësi i gjerë 24-pin anash pllakës, lidhësi i CPU-së në cepin e sipërm.", "From the power supply: the wide 24-pin plug to the side of the board, the CPU plug to its top corner, and the graphics card's own cable.": "Nga ushqyesi: lidhësi i gjerë 24-pin anash pllakës, lidhësi i CPU-së në cepin e sipërm dhe kablloja e kartës grafike.",
  "From the case: the front USB, the fans and the thin power-button wires.": "Nga kasa: USB-ja e përparme, ventilatorët dhe telat e hollë të butonit të ndezjes.",
};

const ONE: { [en: string]: string } = { "a CPU": "një CPU", "a CPU cooler": "një ftohës", "a motherboard": "një motherboard", memory: "RAM-in", "a graphics card": "një kartë grafike", "a drive": "një disk", "a power supply": "një ushqyes", "a case": "një kasë", "case fans": "ventilatorët" };
const MANY: { [en: string]: string } = { CPUs: "CPU", "CPU coolers": "ftohës", motherboards: "motherboard", memory: "RAM", "graphics cards": "karta grafike", drives: "disqe", "power supplies": "ushqyes", cases: "kasa", "case fans": "ventilatorë" };
const n1 = (n: string, one: string, many: string) => `${n} ${n === "1" ? one : many}`;
const or = (s: string) => s.replace(/ or /g, " ose ");
/** "3 problems to fix · 1 likely problem · 2 heads-ups", in any combination. */
const verdict = (t: string): string | null => {
  const out = t.replace(/ to check$/, "").split(" · ").map((x) => {
    const m = /^(\d+) (problems? to fix|parts? to go|likely problems?|heads-ups?)$/.exec(x);
    return !m ? null : /fix/.test(m[2]) ? n1(m[1], "problem për të rregulluar", "probleme për të rregulluar") : /go/.test(m[2]) ? `Edhe ${n1(m[1], "pjesë", "pjesë")}` : /likely/.test(m[2]) ? n1(m[1], "problem i mundshëm", "probleme të mundshme") : n1(m[1], "vërejtje", "vërejtje");
  });
  return out.every(Boolean) ? out.join(" · ") : null;
};
const board = (s: string) => s.replace(/^an? (\S+) motherboard$/, "një motherboard $1").replace(/^a ([\d.]+) mm graphics card$/, "një kartë grafike $1 mm").replace(/^a (\d+) mm radiator$/, "një radiator $1 mm");

const PATTERNS: [RegExp, (w: Words, ...m: string[]) => string | null][] = [
  [/^\d+ (?:problem|part|likely|heads-up).*$/, (_, ...m) => verdict(m[0])],
  [/^Choose (.+)$/, (_, x) => (ONE[x] ? `Zgjidh ${ONE[x]}` : null)], [/^Search (.+?)(…?)$/, (_, x, d) => (MANY[x] ? `Kërko ${MANY[x]}${d}` : null)], [/^Compare (.+)$/, (_, x) => `Krahaso ${MANY[x] ?? x}`],
  [/^(\d+) of (\d+) picked$/, (_, a, b) => `${a} nga ${b} të zgjedhura`], [/^(\d+) of (\d+) without a price$/, (_, a, b) => `${a} nga ${b} pa çmim`], [/^(\d+) parts to compare$/, (_, n) => `${n} pjesë për krahasim`],
  [/^(\d+) (?:Problems?|problems?)$/, (_, n) => n1(n, "problem", "probleme")], [/^(\d+) (?:Heads-ups?|heads-ups?)$/, (_, n) => `${n} vërejtje`], [/^(\d+) (?:Likely|likely) problems?$/, (_, n) => n1(n, "problem i mundshëm", "probleme të mundshme")],
  [/^(\d+) cores$/, (_, n) => `${n} bërthama`], [/^(\d+) fans?$/, (_, n) => n1(n, "ventilator", "ventilatorë")], [/^([\d.]+ (?:mm|slots?)) spare$/, (_, x) => `${x.replace("slots", "slote").replace("slot", "slot")} të lira`], [/^too big by (.+)$/, (_, x) => `${x.replace("slots", "slote")} më shumë`],
  [/^~(\d+) \/ (\d+) W · recommended (\d+) W\+$/, (_, a, b, c) => `~${a} / ${b} W · rekomandohen ${c} W+`],
  [/^(.+): too big by (\d+) mm$/, (w, x, n) => `${w.sq(x)}: ${n} mm më shumë`], [/^Tightest: (.+), (\d+) mm spare$/, (w, x, n) => `Më ngushtë: ${w.sq(x[0].toUpperCase() + x.slice(1)).toLowerCase()}, ${n} mm të lira`],
  [/^Total (.+) → (.+)$/, (_, a, b) => `Totali ${a} → ${b}`], [/^Build total (.+)$/, (_, x) => `Totali i PC-së ${x}`], [/^(.+) left of your (.+)$/, (_, a, b) => `Të mbeten ${a} nga ${b}`], [/^(.+) over your (.+)$/, (_, a, b) => `${a} mbi buxhetin ${b}`],
  [/^adds (.+)$/, (_, x) => `shton ${x}`], [/^saves (.+)$/, (_, x) => `kursen ${x}`], [/^(\S+(?: L| €)?) more$/, (_, x) => `${x} më shumë`], [/^(\S+(?: L| €)?) less$/, (_, x) => `${x} më pak`],
  [/^Your old (.+)$/, (w, x) => `Pjesa e mëparshme: ${w.cats(x)}`], [/^((?!Use |Lowest ).+) that fits$/, (w, x) => `${w.sq(x)} që përputhet`], [/^Needs other changes too \((\d+)\)$/, (_, n) => `Kërkojnë edhe ndryshime të tjera (${n})`], [/^Show (\d+) that needs? other changes$/, (_, n) => `Shfaq ${n} që kërkojnë ndryshime të tjera`], [/^Hide (\d+) that needs? other changes$/, (_, n) => `Fshih ${n} që kërkojnë ndryshime të tjera`],
  [/^(\d+) parts?(?: · (\d+) that don't fit hidden| · (\d+) needs? other changes)?$/, (_, n, h, m) => `${n} pjesë${h ? ` · ${h} që nuk përputhen janë fshehur` : m ? ` · ${m} kërkojnë ndryshime të tjera` : ""}`],
  [/^(\d+) fits?(?: · (\d+) that don't fit hidden| · (\d+) needs? other changes)?(?: · up to (.+))?$/, (_, n, h, m, p) => `${n} përputhen${h ? ` · ${h} që nuk përputhen janë fshehur` : m ? ` · ${m} kërkojnë ndryshime të tjera` : ""}${p ? ` · deri ${p}` : ""}`],
  [/^up to (\d+) (mm|RPM)$/, (_, n, u) => `deri ${n} ${u}`], [/^(\d+) mm or more$/, (_, n) => `${n} mm ose më shumë`], [/^([\d.]+)-slot$/, (_, n) => `${n} slote`], [/^(?:up to|about) (?:about )?(\d+) W$/, (_, n) => `deri ${n} W`],
  // the panel's one-line summary
  [/^(\d+)-core, (\d+)-thread (\S+) processor, (no )?cooler in the box(, with graphics)?$/, (_, c, t, s, no, g) => `Procesor ${s} me ${c} bërthama dhe ${t} threads, ${no ? "pa" : "me"} ftohës në kuti${g ? ", me grafikë" : ""}`],
  [/^(\S+) mm liquid cooler \(AIO\)$/, (_, n) => `Ftohës me ujë ${n} mm (AIO)`], [/^(Low-profile|Tower) air cooler, (\S+) mm tall$/, (_, k, n) => `Ftohës me ajër${k === "Tower" ? "" : " i ulët"}, ${n} mm i lartë`],
  [/^(\S+) (\S+) board for (\S+), (DDR\d)(, Wi-Fi)?$/, (_, f, c, s, m, wf) => `Pllakë ${c} ${f} për ${s}, ${m}${wf ?? ""}`], [/^(\d+) GB (DDR\d) kit \((.+)\), (.+)$/, (_, n, t, k, s) => `${n} GB RAM ${t} (${k}), ${s}`],
  [/^(.+) with (\d+) GB, (?:([\d.]+) mm long|length not stated), (\d+) W$/, (_, c, n, l, p) => `${c} me ${n} GB, ${l ? `${l} mm e gjatë` : "gjatësia nuk jepet"}, ${p} W`], [/^([\d.]+ [GT]B) (NVMe SSD.*|hard drive|SATA SSD)$/, (_, n, k) => `${k === "hard drive" ? "Hard disk" : k} ${n}`],
  [/^(\d+) W (\S+) power supply(, .+)?$/, (_, n, f, e) => `Ushqyes ${f} ${n} W${e ?? ""}`], [/^(.+) case(?:, ([\d.]+) L)?$/, (_, t, l) => `Kasë ${t}${l ? `, ${l} L` : ""}`],
  [/^Smooth at (\S+): this chip averaged over 60 frames a second there at the highest settings, without ray tracing\.$/, (_, r) => `E rrjedhshme në ${r}: ky çip kaloi mesatarisht 60 pamje në sekondë me cilësinë më të lartë, pa ray tracing.`],
  [/^Tested as the (.+), the same chip with built-in graphics\.$/, (_, x) => `E testuar si ${x}, i njëjti çip me grafikë të integruar.`],
  [/^(\d+) W spare$/, (_, n) => `${n} W rezervë`], [/^over by (\d+) W$/, (_, n) => `${n} W më shumë se duhet`], [/^(.+) · up to (\d+) MT\/s$/, (_, a, n) => `${a} · deri ${n} MT/s`],
  [/^Slots not stated( \(.+\))?$/, (_, x) => `Slotet nuk jepen${x ?? ""}`], [/^Not stated, up to (.+)$/, (_, x) => `Nuk jepet, deri ${x}`],
  [/^Nothing matches “(.*)”\. Check the spelling, or try the brand or a number\.$/, (_, q) => `Asgjë nuk përputhet me “${q}”. Kontrollo shkrimin, ose provo markën a një numër.`], [/^We don't have “(.+)” for (.+), so it isn't used here\.$/, (_, q, x) => `“${q}” nuk ekziston te ${MANY[x] ?? x}, ndaj nuk përdoret këtu.`],
  [/^Remove (.+)$/, (w, x) => `Hiq: ${w.sq(x)}`], [/^Pick ([A-Z].+|be quiet! .+)$/, (_, x) => `Zgjidh ${x}`], [/^Open ([A-Z“].+)$/, (_, x) => `Hap ${x}`], [/^Rename (.+)$/, (_, x) => `Riemërto ${x}`], [/^Delete (.+)$/, (_, x) => `Fshi ${x}`], [/^New name for (.+)$/, (_, x) => `Emri i ri për ${x}`], [/^Deleted “(.+)”$/, (_, x) => `U fshi “${x}”`], [/^Removed (.+)$/, (w, x) => `U hoq: ${w.sq(x)}`],
  [/^You have (\d+) saved builds, the most we keep in one browser\. Delete one you don't need, then save this one\. Nothing was deleted\.$/, (_, n) => `Ke ${n} PC të ruajtura, aq sa mban një shfletues. Fshi një që nuk të duhet, pastaj ruaje këtë. Nuk u fshi asgjë.`],
  [/^My build, (\w{3} \d+)$/, (w, d) => `PC-ja ime, ${w.date(`${d}, 2000`).replace(/ 2000$/, "")}`], [/^My PC from (.+)$/, (_, s) => `PC-ja ime nga ${s}`], [/^Added (.+) to your build$/, (_, x) => `${x} u shtua në PC-në tënde`], [/^(.+)\. Your own is in My saved builds$/, (w, x) => `${w.sq(x)}. PC-ja jote është te PC-të e mia të ruajtura`],
  [/^(One part|\d+ parts) in this link (?:isn't|aren't) in our list any more: (.+)\.$/, (w, n, x) => `${n === "One part" ? "Një pjesë e këtij linku nuk është" : `${n.replace("parts", "pjesë")} të këtij linku nuk janë`} më në listën tonë: ${w.cats(x)}.`],
  [/^The case list now starts with cases of (\d+) litres or less$/, (_, n) => `Lista fillon tani me kasat deri ${n} litra`], [/^([A-Z]\S+) light$/, (w, x) => `Ndriçimi: ${w.sq(x)}`],
  [/^(\d+) cm tall, (\d+) cm wide, (\d+) cm deep, next to a 33 cl drinks can\.$/, (_, h, w2, d) => `${h} cm e lartë, ${w2} cm e gjerë, ${d} cm e thellë, pranë një kanaçeje 33 cl.`],
  [/^Lowest price that's smooth at (\S+)$/, (_, x) => `Çmimi më i ulët, e rrjedhshme në ${x}`], [/^Lowest price for (.+)$/, (_, x) => `Çmimi më i ulët për ${x}`], [/^Lowest price rated for your CPU's (\d+) W$/, (_, n) => `Çmimi më i ulët për ${n} W të CPU-së`],
  // hints, a sentence at a time
  [/^Pick one that says (\S+)\.$/, (_, x) => `Zgjidh një me ${x}.`], [/^That's the socket on your motherboard\.$/, () => "Ky është soketi i pllakës sate."], [/^Pick one that says (\S+), like your CPU\.$/, (_, x) => `Zgjidh një me ${x}, si CPU-ja jote.`], [/^(.+) fits your case\.$/, (_, x) => `Në kasën tënde hyn ${or(x)}.`],
  [/^Pick one that says (DDR\d): your (motherboard|CPU) takes nothing else\.$/, (_, x, y) => `Zgjidh një me ${x}: ${y === "CPU" ? "CPU-ja" : "pllaka"} jote nuk pranon tjetër.`], [/^Your case takes cards up to ([\d.]+) mm long\.$/, (_, n) => `Kasa jote pranon karta deri ${n} mm të gjata.`], [/^Your case takes air coolers up to ([\d.]+) mm tall\.$/, (_, n) => `Kasa jote pranon ftohës me ajër deri ${n} mm.`],
  [/^You don't need one: the CPU comes with (.+)\.$/, (_, x) => `Nuk të duhet: CPU-ja vjen me ${x === "its own" ? "ftohësin e vet" : x.replace(/^the /, "")}.`], [/^Pick one that lists (\S+)\.$/, (_, x) => `Zgjidh një që mbështet ${x}.`], [/^Pick (\d+) W or more for these parts\.$/, (_, n) => `Për këto pjesë zgjidh ${n} W ose më shumë.`], [/^Your case takes (.+)\.$/, (_, x) => `Kasa jote pranon ${or(x)}.`],
  [/^It needs room for (.+)\.$/, (_, x) => `Duhet të ketë vend për ${x.split(/, | and /).map(board).join(", ").replace(/, (?=[^,]*$)/, " dhe ")}.`],
  // the panel's one-line summary and the steps
  [/^Press “Send to (.+)” when you're ready\.$/, (_, s) => `Shtyp “Dërgo te ${s}” kur të jesh gati.`],
  [/^The (.+) keeps the CPU from overheating\. Screw the radiator to the case, then press the pump onto the CPU and tighten the screws a little at a time, corner to corner\.$/, (_, x) => `${x} nuk e lë CPU-në të nxehet. Vidhos radiatorin te kasa, pastaj vendos pompën mbi CPU dhe shtrëngoji vidat pak nga pak, në kryq.`],
  [/^The (.+) is the brain\. Lift the socket lever, match the notches, set it down and close the lever\.$/, (_, x) => `${x} është truri. Ngri levën e soketit, përputh prerjet anash, vendose dhe mbyll levën.`],
  [/^The (.+) holds Windows and your games\. Screw it into a drive bay and connect its data and power cables\.$/, (_, x) => `${x} mban Windows-in dhe lojërat. Vidhose në një vend për disqe dhe lidh kabllot e të dhënave dhe të rrymës.`],
  [/^Close the side panel, plug the screen into the (graphics card|motherboard), switch on the power supply at the back and press the button\.$/, (_, x) => `Mbyll panelin anësor, lidh ekranin te ${x === "motherboard" ? "pllaka" : "karta grafike"}, ndiz ushqyesin mbrapa dhe shtyp butonin.`],
];

/** The Albanian text, or null when it isn't one of these. A hint of several sentences is translated when each is known. */
export function builderText(text: string, w: Words): string | null {
  const one = (t: string): string | null => {
    if (Object.hasOwn(BUILDER_EXACT, t)) return BUILDER_EXACT[t];
    for (const [re, to] of PATTERNS) { const m = re.exec(t); if (m) { const r = to(w, ...(m.length > 1 ? m.slice(1) : m)); if (r !== null) return r; } }
    return null;
  };
  if (Object.hasOwn(BUILDER_EXACT, text)) return BUILDER_EXACT[text];
  // sentence by sentence before a pattern for the whole: "(.+)" would swallow the second sentence and leave it in English
  const parts = text.split(/(?<=(?<!\brev)[.?!]) (?=[A-Z0-9])/);
  // Some warnings are two sentences that belong together, so the longest known run is taken first
  if (parts.length > 1 && parts.length <= 8) {
    const known = (p: string): string | null => {
      const r = one(p) ?? w.sq(p);
      if (r !== p) return r;
      const bare = p.replace(/\.$/, ""), s = w.sq(bare); // a title with a full stop after it
      return s === bare ? null : `${s}.`;
    };
    const out: string[] = [];
    for (let at = 0; at < parts.length;) {
      let n = Math.min(3, parts.length - at), r: string | null = null;
      for (; n > 0; n--) if (n < parts.length && (r = known(parts.slice(at, at + n).join(" ")))) break;
      if (!r) break;
      out.push(r);
      at += n;
      if (at === parts.length) return out.join(" ");
    }
  }
  return one(text);
}
