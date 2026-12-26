# Rules for every HoloRig data worker (read fully before starting)

You are building part of a PC parts database for HoloRig, a free public PC part picker website. Today is 2026-12-17.
The schema is in /mnt/project-files/holorig/data/SCHEMA.md — follow it exactly (field names, units, null for unknown).

## Hard rules
1. **Specs only from the manufacturer's official site** (product page, spec tab, official datasheet or manual PDF on the maker's own domain, or the chip maker's own site e.g. amd.com/intel.com/nvidia.com for CPU/GPU chip facts). Record the exact URL in `source_url` (and other official URLs in `extra_sources`).
2. **Never guess.** A field you could not confirm on an official page gets `null` (or your best-known value is NOT allowed) and its dotted path goes in `unverified`. Reviews, retailer pages and Wikipedia are NOT spec sources (a retailer page may only be used for price).
3. **Never use PCPartPicker** or any site/dataset copied from it. Do not download or copy product photos or logos.
4. **Prices**: only from a US retailer listing you actually opened (Newegg, Amazon, Best Buy, B&H, Micro Center, or the maker's own US store when it sells the part itself, e.g. Corsair). Prefer "sold by" the retailer itself, new condition. If only marketplace/third-party sellers, refurbished, or you can't read the page → `price_usd: null`, `price_checked: null`, `price_source: null`, `price_url: null`. Record the date the page copy was retrieved (WebFetch sometimes notes `retrieved_at` for a stored copy — use that date; otherwise 2026-12-17). Newegg product pages have worked well with WebFetch; Amazon/Best Buy may not — don't waste many calls retrying a site that fails.
5. Pick **current, popular, in-stock parts real builders buy in late 2026**. If a suggested part is discontinued or can't be found on the maker's site, swap it for a similar current one and say so in your notes.
6. Tools: use WebSearch to find official URLs (WebFetch only accepts URLs that came from a search result or an earlier fetch), then WebFetch to read the page. Plain curl from Bash is blocked by the network, so don't use it. Ask WebFetch prompts that request exact values ("quote the exact listed value for X; say 'not listed' if absent").
7. **Do NOT call any `mcp__hearthbot__*` tool.** You do not message the user. Your final message is your report to the session that started you.
8. Write output with Python (json.dump, indent=2, ensure_ascii=False) so it's valid JSON. Write partial progress to your output file every ~8 items so nothing is lost.
9. Ids: kebab-case brand-model, unique (e.g. `asus-rog-strix-b850-f-gaming-wifi`).

## When done
- Your output file(s) as named in your task, in /mnt/project-files/holorig/data/parts/.
- A notes file `/mnt/project-files/holorig/data/parts/<yourname>-notes.md`: parts swapped and why, sites that failed, anything odd.
- Final message (short): item count, how many have a price, how many items have any `unverified` fields, and the most common unverified fields.
