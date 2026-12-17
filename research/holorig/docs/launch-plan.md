# HoloRig: launch plan

Research date: 2026-12-17. Reddit itself (reddit.com) blocked the fetch tool, so subreddit rules were read through public read-only mirrors or third-party rule trackers that showed up in search results. **Mirrors don't show the rule revision date. Re-read each live sidebar/rules page the day you post.**
The web-search and fetch budget ran out partway through. Everything marked **(unverified)** below I could not confirm from a source.

> **TL;DR.** The big PC subs (r/buildapc, r/pcmasterrace) **ban self-promotion or affiliate links**, so don't launch there with a post. Launch where showing a project is the point: **r/SideProject, r/webdev Showoff Saturday, Show HN, and r/InternetIsBeautiful** (HoloRig fits: free, no login). Get into PC subs through **useful comments, the Reddit export, and SFF-specific value**, not ads. Put **no affiliate tags in any link you post**.

---

## 1. Subreddit rules (what each allows)

| Subreddit | What the rules say | Source (read 2026-12-17) | What to do |
|---|---|---|---|
| **r/buildapc** | Rule 10: "No self-promotion, advertising or surveys", which "includes self-serving/affiliate links, advertisements of your own services/content/fundraising, or begging of any form." Company reps "may recommend their products… in the comments, but it must be done in a tasteful manner", and mods decide what's tasteful | https://axebps-redlib.hf.space/r/buildapc/wiki/rules (mirror, no revision date) | **Don't post HoloRig.** Help people in comments. Only mention HoloRig if it directly answers the question, say it's yours, and maybe ask the mods first. Real growth here comes from *users* pasting HoloRig exports |
| **r/pcmasterrace** | Rule 5: "No affiliate/referral links or codes." Amazon links are allowed only in the bare /dp/ form. Rule 6.1: direct links to other social platforms may be removed (they suggest a screenshot + link in a comment). Rule 8: no eBay/Craigslist-type links. Giveaway rules: "You can post about your channel or project, but don't make it a requirement to visit…" | https://cal1.lr.ggtyler.dev/r/pcmasterrace/wiki/rules (mirror, no date) | A screenshot/GIF post of a cool 3D build with the link in a comment *may* be tolerated (unverified; no explicit self-promo rule was shown). **Zero affiliate tags.** Best use: a giveaway later, *after* mod pre-approval |
| **r/buildapcsales** | Brands: "You MUST contact the moderators prior to posting"; "Do not offer compensation… (referral/affiliate programs especially)"; "We expect you to market sales, not your products." | https://axebps-redlib.hf.space/r/buildapcsales/wiki/forbrands (mirror, no date) | **Not a launch channel.** It's for deals only |
| **r/sffpc** | Rules not readable (mirror showed only the weekly thread). The weekly thread sends people to comment their requirements there and points to the "SFF PC Master List" spreadsheet | https://libreddit.0x0c.link/r/sffpc | **(unverified)** Read the rules live. Best angle: answer questions in the weekly thread with HoloRig's SFF mode; maybe offer the spreadsheet maintainers a "fits in X" tool |
| **r/buildapcforme** | Sidebar rules not readable. One user said a request template is required | https://libreddit.app.runonflux.io/r/buildapcforme | **(unverified)** It's for people *asking* for builds. Answering requests well (with a HoloRig share link, if rules allow) is the only fit |
| **r/PcBuild** | Not readable (search budget ran out) | none | **(unverified)** Check the live rules |
| **r/SideProject** | One tracker says "No subreddit-specific self-promotion rule is published; Reddit's site-wide guideline applies… keep self-promotion under ~10%". Another guide says the submit format is "[Project name] - [Short description]" and the rules file had zero custom rules (Internet Archive capture, Mar 6 2026). Redship: "Sharing what you built is the point of the sub." | https://oneup.today/tools/reddit-self-promotion-checker/sideproject ; https://bestlaunchplatforms.com/guides/launch-on-reddit (checked Oct 23 2026) ; https://redship.io/blog/reddit-self-promotion-rules-2026 (updated Jul 2 2026) | **Post here.** Use a build-story format (see section 2). Note: r/sideprojects (lowercase, a different sub) bans "excessive" self-promo and requires flair; reposts need "significant changes" (https://redlib.hackliberty.org/r/SideProjects) |
| **r/webdev** | Showoff Saturday: "Sharing your project, portfolio, or any other content that you want to either show off or request feedback on". "If you post such content on any other day, it will be removed." "no excessive self-promotion… Reddit 9:1 rule". "We do not allow any commercial promotion or solicitation." | https://r-weld.vercel.app/r/webdev (mirror, no date) | **Post on a Saturday.** Lead with the tech: Three.js/3D, Cloudflare Pages, the compatibility engine. One removed post (Aug 2026) seemed to read as promo, so focus on what you built and what you learned (https://yomotherboard.com/question/why-was-my-free-front-end-website-removed-from-showoff-saturday/) |
| **r/InternetIsBeautiful** | Rule 11: "follows the 90/10 rule… 90% of your recent participation on Reddit should have nothing to do with a site you own or operate." Rule 5 bans freemium where key functions are paid. Rule 6 bans sites requiring email or personal info (including waitlists and newsletter signups). Rule 10 bans sites whose "primary content is produced by AI". Rule 2: "not unique enough" | https://rankhog.com/subreddits/internetisbeautiful (says rules checked Nov 28 2026) | **Good fit if** HoloRig needs no login and has no paywall. Risk: mods may call "another part picker" not unique enough, so lead with the 3D view or SFF mode. Build up your 90% normal activity first |

**Reddit-wide:** Redship calls the 90/10 guideline (about 10% of your activity being your own stuff) the official line, and suggests 2–4 weeks of real participation in a sub before posting your project. https://redship.io/blog/reddit-self-promotion-rules-2026. Joani's account (u/DunhillGri) should be visibly active in PC subs well before launch.

**Affiliate links and Reddit:** r/buildapc counts affiliate links as self-serving, r/pcmasterrace bans them, and r/buildapcsales forbids referral compensation. So: **every link you post must be the plain homepage or share URL, with no tags.** Affiliate links can live *on the site* behind an "Affiliate disclosure" link like PCPartPicker's (https://no.pcpartpicker.com/disclosure).

---

## 2. Best post format

- **Title:** say what it is, what's different, and that it's yours. Example for r/SideProject: `HoloRig - I'm 18 and built a free PC part picker with a 3D build view and mm-level clearance checks (no account)`. For r/webdev: `Showoff Saturday: a PC part picker that renders your build in 3D (Three.js + Cloudflare Pages) – feedback on the compatibility UX?`
- **Media first:** a 10–20 s GIF or video of picking a GPU → 3D view updating → a "fits with 22 mm spare" warning. Plus one static screenshot of the compatibility panel. On r/pcmasterrace, post the image and put the link in a comment (their Rule 6.1 suggests exactly that for social links).
- **Body:** 3 short parts. (1) Why: "I kept checking clearances by hand…" (2) What's different: 3 bullets (free 3D, spec sources, lane/BIOS warnings). (3) **Feedback wanted**: ask 2 specific questions, e.g. "Which warning confused you?" and "What part is missing?"
- **Be upfront:** "Free, no account. Some store links are affiliate links; that's how hosting gets paid. Prices aren't affected." (Only if true at launch.) Say how many parts are in the database and that you're adding more. Reddit rewards honesty about limits.
- **Stay and reply:** Bestlaunchplatforms found no evidence for a "best hour" and says only "Post when you can stay" (https://bestlaunchplatforms.com/guides/launch-on-reddit). Reply to every comment for the first few hours.
- **Show HN:** title starts with `Show HN:`. It must be something people "can play with", ideally with no signup. Landing pages, signup pages and minor updates don't qualify. "Please don't ask friends to upvote or comment." https://news.ycombinator.com/showhn.html (stored copy 2026-12-16). Write a first comment explaining the build: stack, data sourcing (official spec pages only), and what's hard.

---

## 3. Product Hunt
**(unverified: I couldn't read Product Hunt's own launch docs before the budget ran out.)** From general knowledge, check these on producthunt.com before relying on them:
- Launches are listed on a daily leaderboard that resets at midnight Pacific time. Scheduling ahead and adding a "maker comment" is normal.
- Weekdays are more competitive. Many makers pick a weekend for an easier top-5 spot, at the cost of fewer visitors.
- 18+ age requirement and hunter/maker rules: check the current terms.
- Prep a gallery (GIF first), a tagline under ~60 chars, and the first comment, and line up people who will genuinely try it, without asking for upvotes (Product Hunt penalises vote rings; unverified).

Treat Product Hunt as a **bonus backlink and badge**, not the main traffic source. Its audience is makers, not PC builders.

---

## 4. Discord
**(unverified: I didn't reach any server's rules.)** BuildCores runs its own Discord (https://discord.com/servers/buildcores-612698004486619137, seen in search, not read). What to do:
- Join the r/buildapc Discord, the PCMR Discord, the SFF Discord(s) and big hardware-YouTuber servers. **Read #rules before saying anything.** Most have a #self-promo channel or ban promo outright (unverified).
- Make a small HoloRig Discord only once you have users. Link it from the site for bug reports ("report wrong spec" can post there via webhook).

---

## 5. YouTube / TikTok creators
- Small and mid PC-build creators (roughly 5k–100k subs) show parts lists on screen. Offer them **a free embed/share link of their build in 3D** and early access to SFF mode. Don't pay, and don't ask for "reviews".
- Make your own short clips: "Will an RTX 50-series card fit in a [popular small case]? Let's check in 3D" (15–30 s, vertical). Each clip answers one fit question, and that doubles as SEO (section 6).
- Case and cooler makers promote 3D tools that show their products well: HYTE blogged about BuildCores modeling its X50 case (https://hyte.com/blog/buildcores-3d-building, Dec 29 2025). Later, pitch a maker: "your case modelled with exact clearances".
- No creator outreach data was gathered here (unverified which creators would respond).

---

## 6. SEO keywords
**No search-volume numbers were obtained.** Search and fetch budgets ran out before I could read Google Trends, Ahrefs or Semrush pages. None of the numbers you'd want are in this file, so don't quote any.

How to get them for free (Joani can do this in 15 min):
1. **Google Trends** (trends.google.com): compare "pc part picker", "pc builder", "build a pc", "bottleneck calculator", "will it fit". It gives relative interest, not volume.
2. **Ahrefs free keyword generator** or **Semrush's free tier**: both show estimated monthly volume, which is an estimate either way.
3. **Google Search Console** once the site is live: real impressions for your own pages, the only non-estimate.

Candidate keywords (volumes unknown):

| Keyword | Intent | Who ranks now (proxy) | HoloRig page |
|---|---|---|---|
| pc part picker / pc builder / build a pc | Tool | PCPartPicker (Similarweb global #5,614, Nov 2026) | Home/builder. Very hard to rank; brand terms |
| 3d pc builder | Tool | BuildCores (#45,099) | Home (3D angle) |
| pc bottleneck calculator | Tool | pc-builds.com + clones | "Pairing check" page (honest version) |
| will [GPU] fit in [case] / [case] gpu clearance | Answer | Forums, Reddit, maker pages | **Programmatic fit pages** from HoloRig data: one per popular GPU × case, with mm margin + 3D preview + source links. Biggest long-tail opportunity, but keep pages useful, not thin |
| sff pc builder / small form factor case list | Niche tool | SFF spreadsheet, forums | SFF mode page |
| psu calculator / how many watts do I need | Tool | pc-builds.com, PSU makers | Power-check page |
| [board] m.2 sata sharing | Answer | Manual PDFs, forums | Motherboard pages with lane-sharing notes (link the official manual) |

Similarweb source for the ranks: https://similarweb.com/website/pcpartpicker.com/competitors (Nov 2026 data, read 2026-12-17).

---

## 7. 4-week launch checklist

**Week 0 (now, before launch): account warm-up**
- [ ] u/DunhillGri: comment helpfully in r/buildapc, r/sffpc, r/buildapcforme every few days. **No HoloRig links.** (Goal: the 90% side of 90/10.)
- [ ] Re-read the live rules for every sub in section 1 and note what changed.
- [ ] Look up affiliate-program eligibility for someone in Albania. Decide: affiliate links at launch, or none.

**Week 1: make it launchable**
- [ ] Ship ideas #1 (spec source + report), #2 (Reddit export + share link), #5 (no-account promise) from competitors.md.
- [ ] Add an affiliate disclosure page (if using affiliate links) and an About page: "built by an 18-year-old student, specs from official maker pages only".
- [ ] Make sure there's no login, no email gate and no paid tier (needed for r/InternetIsBeautiful and Show HN).
- [ ] Record the 15 s GIF and 2 screenshots. Write the r/SideProject, r/webdev and Show HN post texts.
- [ ] Set up Google Search Console + privacy-friendly analytics (Cloudflare Web Analytics is built in).

**Week 2: soft launch to builders of things**
- [ ] **Saturday:** r/webdev Showoff Saturday (tech angle).
- [ ] r/SideProject post (story + feedback questions). Reply to everything for 3+ hours.
- [ ] Fix the top 5 issues people report within 48 h. Post a thank-you update in-thread.
- [ ] Ask 3–5 friends or classmates to plan a real build on it and watch where they get stuck.

**Week 3: broader launch**
- [ ] **Show HN** (weekday, when you can stay online for 4–6 h). Don't ask anyone to upvote.
- [ ] Product Hunt launch (check the 2026 rules first; consider a weekend).
- [ ] r/InternetIsBeautiful, only if your Reddit history satisfies 90/10 and the 3D/SFF angle is front and centre.
- [ ] Ship #4 (BIOS warning) + #3 (mm clearance margins) and mention them in replies.

**Week 4: PC community + SEO**
- [ ] Ship #9 (SFF mode) and share it in the r/sffpc weekly thread in a rules-compliant way (check the rules first).
- [ ] Make the first 20 "will X fit in Y" pages and 3 short vertical clips answering fit questions.
- [ ] r/pcmasterrace: a screenshot of a striking 3D build, link in a comment, no affiliate tags (only if the live rules allow it).
- [ ] DM 10 small PC-build creators offering a free 3D share of their build.
- [ ] Review Search Console queries and analytics. Pick next month's features from what people searched and reported.

---

## 8. Unverified / not covered
- r/sffpc, r/buildapcforme and r/PcBuild sidebar rules (not readable through mirrors; search budget ran out).
- r/pcmasterrace: no explicit self-promotion rule was shown on the mirror. Only the affiliate, social-link and giveaway rules were.
- Product Hunt 2026 launch mechanics and best day (from general knowledge only).
- Discord server self-promo rules (none read).
- All keyword search volumes (none obtained).
- Revision dates of all Reddit rules read through mirrors.
