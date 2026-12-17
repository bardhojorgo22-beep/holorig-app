# HoloRig: legal ways to get live US prices

Researched 2026-12-17. Researcher: Vision (research thread). Read on: every claim has a source number, and the Sources list at the end gives the URL and the date read.

**Short answer:** You can't legally show live Amazon prices on day one. Amazon only lets an Associates site show prices that come from Amazon's own links or API, and the API (now the **Creators API**, which replaced PA-API 5) only opens after you make sales. The fastest legal source of live prices is **eBay (eBay Partner Network + Browse API)**: it has a free default quota and no sales requirement. Next is **Walmart's affiliate API** via an Impact.com account, though Walmart bans price tracking. Apply to **Amazon Associates** early, but show links with no prices until the API unlocks.

> Caveat up front: my web search budget ran out partway through this research. Skimlinks, Sovrn Commerce, Keepa, PriceAPI-type services, PCPartPicker's terms, the Payoneer and Wise rules for Albania, and PayPal in Albania are **not verified here**. Those parts are marked (unverified) and listed under "What to check next".

---

## 1. Program by program

### 1.1 Amazon Associates (US) + Creators API (formerly PA-API 5.0)

**What changed in 2025-2026**
- PA-API 5.0 is deprecated. Calls now return HTTP 403 `AccessDeniedException` with the message "Product Advertising API is deprecated. Please migrate to Creators API." [S1]
- Shutdown dates moved several times: Apr 30 / May 15, 2026 [S2], then June 30, 2026, and by Sep 5, 2026 the old key endpoint was "already retired" [S3]. Third-party reports, not Amazon's own page. For HoloRig it doesn't matter: **build against the Creators API only.**
- Creators API: REST, OAuth 2.0 client credentials (no AWS SigV4), lowerCamelCase params, single host `creatorsapi.amazon/catalog/v1/`, up to 10 items per GetItems/SearchItems call [S2][S3]. v2.x (Cognito) credentials stopped working after Sep 11, 2026; use v3.x (Login with Amazon) [S3].

**Signup / eligibility**
- **Associates account:** you need **at least 3 qualifying sales within 180 days** of signing up, then the team reviews you. Personal orders don't count. The site must be public, have "robust original content" (their rule of thumb is about 10 posts), recent content (within about 60 days), and be owned by you. **A rejected application can't be reassessed.** [S4]
- **Creators API access:** the account must generate "qualified referring sales" in every consecutive 30-day period. If it doesn't, you lose API access (links via SiteStripe still work), and access returns within 2 days after referred sales ship [S5]. Amazon's page doesn't give the number. Third parties report **10 qualified shipped sales in the trailing 30 days** [S2][S6] (unverified by Amazon).
- Only the primary account owner can register for API credentials [S2].

**API limits** [S5]
- First 30 days after credentials are created: **1 request/second, 8,640/day**.
- After that, limits scale with shipped revenue from API links over the previous 30 days: +1 TPS per $4,320, max 10 TPS. Over the limit, or once access is revoked, you get `429 TooManyRequests`.

**Commission (fixed Standard Commission Income table)** [S7]
- **PC & PC Components: 2.50%.** Physical video games/consoles 1%, digital video games 2%, headphones 3%, TVs 2%, all other categories 4%.

**Terms that matter for a part picker** [S8]
- **Prices may only be shown if** the link is served by Amazon, or the data comes through the Creators API / PA-API (Participation Requirements §2(b)). → **Manually typed Amazon prices with a "checked on" date are not allowed once you're an Associate.**
- You must show the lowest "new" price and, if provided, the lowest "used" price (§2(b)).
- Caching: non-image API content may be stored **max 24 hours**. Images can't be cached at all. ASINs can be stored indefinitely (IP License §2(h)).
- **Timestamp required** next to price/availability, plus the disclaimer: "Product prices and availability are accurate as of the date/time indicated and are subject to change." (§2(i))
- Each use of API content must link only to the relevant Amazon page (§2(c)(iii)).
- Required disclosure, clearly and prominently: **"As an Amazon Associate I earn from qualifying purchases."** (Operating Agreement §5) [S9]
- A third-party summary quotes the license as excluding "data mining, robots, or similar data gathering and extraction tools", so no scraping Amazon [S10].

**Albania: can he join and get paid?**
- Non-US applicants: the application page sets no country rule [S4]. That doesn't confirm Albania (unverified).
- Payment: monthly, about 60 days after month end. Bank transfer or gift certificate (min $10), cheque (min $100) [S11]. Non-US: if there's no bank account in your country of operations, give IBAN + BIC for cross-border transfer [S11].
- **Fx4Cash (international direct deposit) doesn't list Albania or ALL.** It supports USD (US), GBP/EUR (UK), and EUR (Eurozone and some other European countries) [S12]. So he'd need a **USD account (e.g. a Payoneer or Wise USD receiving account) or a EUR account**. Whether Amazon accepts those for an Albanian resident is unverified.
- US tax form: non-US individuals normally file a W-8BEN. Amazon's agreement says it may withhold taxes and hold commissions until tax info is given [S9]. The exact form flow wasn't read (unverified).

**Verdict:** Apply, because Amazon is where most PC parts are bought. Show **links with no prices** until Creators API access unlocks. Don't apply until the site has real content and some traffic, because the 180-day clock starts at signup and a rejection is final.

---

### 1.2 eBay Partner Network (EPN) + eBay Browse API

**Signup:** You need an eBay account (a personal one is fine). You fill in a form with your channels (website), accept the agreements, and choose an earnings currency, which **can't be changed later** [S13].

**Payment / tax** [S14][S15]
- Methods: direct deposit / EFT, or PayPal (2% fee, capped at $20/month). Minimum **$10**. Paid on the 10th, two months after the earnings month.
- **Non-US individuals submit a W-8BEN.** [S14]
- A publisher must live where PayPal or direct deposit is permitted [S15]. **Whether direct deposit to an Albanian bank, or PayPal receiving in Albania, works: unverified.** Check the currency dropdown during signup before submitting.

**Commission:** A percentage of the sale by region and sub-category. 24-hour cookie (for auctions: bid within 24h, win within 10 days), last click, cross-device [S14][S15]. **Exact rate for Computers/Tablets & Networking wasn't read (unverified)**: it's on the EPN Rate Card.

**Browse API limits** [S16][S17]
- **Default: 5,000 calls/day** (getItems has its own 5,000/day). Higher limits through the free **Application Growth Check**, which reviews a working app.
- eBay's limits page marks Buy APIs with "Buy APIs require an additional license" [S16]. Whether Browse API production access for a new app needs extra approval: **unverified**. Expect to request it.
- Growth Check rules: no iFrames of eBay pages, follow the API License Agreement (it restricts deriving average selling prices or GMV for a category), only request what you need [S17].

**Notes:** eBay prices are marketplace listings (new and used, many sellers). Label them as "eBay listing price" and filter to new / Buy It Now. Cache and timestamp rules: read the eBay API License Agreement (not read here, unverified).

**Verdict:** **Best day-one source of legal live US prices**: no sales requirement, a free quota, and a W-8BEN path for non-US people.

---

### 1.3 Newegg

- Network: **Rakuten Advertising** (the page says "partnership with Rakuten Marketing"). Free, the application is reviewed with your website, no exclusivity, deep links allowed. The only stated restriction is US-state "nexus" laws. Newegg.ca is a separate program. [S18]
- Commission for components and cookie length: **not stated on Newegg's page (unverified).**
- Price data: Newegg's page doesn't mention an API or feed. Rakuten usually offers advertiser product feeds (unverified for Newegg).
- Albania: see Rakuten below (unverified).

### 1.4 Best Buy

- **Affiliate network: Impact** (third-party review, June 2024). Then: **0% commission on computer cards and components, and on desktops/laptops, for new customers**; 0.5% on other categories; **1-day cookie** [S19]. Best Buy's own developer page is outdated: it still describes the old LinkShare/Rakuten program with 1% general and 0% on computers [S20]. A Marketing Brew piece (Apr 29, 2025) reports "broader economic factors" squeezing Best Buy's program [S21]. The article body didn't load, so details are unverified.
- **Best Buy Developer API:** still listed (Products, Categories, Stores, Recommendations, Buying Options; Commerce API is invite-only) [S22]. **Since 2016, Best Buy doesn't issue keys to free email addresses (Gmail/Yahoo). Keys are company-based** [S23]. He'd need an email on HoloRig's own domain, and even that may not count as a "company" (unverified). Rate limits and display terms: not read (unverified).
- **Verdict:** Low value for HoloRig. Components pay about 0%. The API is worth trying only for price data once there's a domain email.

### 1.5 B&H Photo Video

- Runs its own reporting portal (affportal.bhphoto.com / bhphotovideo.com/affiliates) [S24]. One 2026 review says signup goes through **Impact** [S25], and another 2023/2026 review calls the network "not new and shiny" without naming it [S26]. **Which platform is current: unverified.** Signup link seen: `https://www.bhphotovideo.com/find/shared/affiliates.jsp` [S27].
- Commission: **up to 8%** (2% to 8% by performance, about 3.5% average per Geniuslink). Cookie **60 hours** [S25][S26][S27].
- Payment: direct deposit or check, **$80 minimum**, monthly. "Affiliates from various countries can apply" [S25] (third-party, unverified for Albania).
- Price API/feed for affiliates: not found (unverified).
- **Verdict:** Good commission and a real component catalogue. Apply once the site is live.

### 1.6 Micro Center

- **No public affiliate program found.** In a 2022 Micro Center community thread, a reply said there's no affiliate program, only one-off creator collaborations [S28]. Cuelinks (an Indian network) lists a CPC "Microcenter" campaign, with unclear dates [S29], unverified and not recommended.
- **Verdict:** Skip. Link to Micro Center without affiliate tracking if you want, with no prices.

### 1.7 Walmart (Impact + Walmart affiliate API)

- Network: **Impact**. Free, approval required. Commission "up to 4%". Category rates are only in the Impact portal [S30].
- Terms (agreement "last updated June 2026") [S31]:
  - No explicit US-only rule, but **sites that "primarily serve a non-US based audience" are prohibited.** HoloRig is aimed at US prices/buyers, so it should qualify, but say so in the application.
  - Price info may only be shown if Walmart provides it, must be updated **within 24 hours**, and you must disclose that Walmart's price governs.
  - **Price tracking and price-alert features are prohibited.** No Walmart price history in HoloRig.
  - **Scraping or spidering Walmart is prohibited.** No redistribution of the datafeed.
- **Walmart affiliate API (walmart.io):** log in with a Walmart.com account, register an app, upload a public key to get a consumer ID, and send signed headers; JSON only [S32]. Whether it needs an approved Impact publisher ID, and its rate limits: **not on that page (unverified).**
- **Verdict:** A good second source of legal live prices once approved. Design the UI so Walmart prices show only "current price + checked time", with no chart.

### 1.8 Networks: Impact, CJ, Rakuten, Awin

| Network | Albania payout? | Methods / minimum | Notes |
|---|---|---|---|
| **Impact.com** | **Yes, by wire**: ALL is on the wire list with Albania as the bank location. USD wire: "All locations" [S33] | Bank (ACH US only; international wire, fee varies by currency), PayPal (2% fee, max $20). **Min $10.** Maintenance fee (£25 or $10/month) after 6 months unpaid [S34][S35] | A tax document is required once US-brand earnings reach $2,000 in a tax year [S34]. Hosts Walmart, Best Buy, maybe B&H |
| **CJ Affiliate** | Pays **USD only**. Payoneer is the practical route for non-US publishers [S36][S37] | Payoneer USD receiving account or international wire. **Min $100** [S37] | Strict approval; often wants established traffic [S37] (third-party). Which PC retailers are on CJ US: unverified |
| **Rakuten Advertising** | Direct deposit in **74 countries** (2020 announcement); **Albania not confirmed** [S38] | Direct deposit (others not mentioned) | Hosts Newegg [S18] |
| **Awin** | International payments go through **Payoneer** (local currency or USD/EUR/GBP SWIFT) [S39][S40] | Third-party says Payoneer, Wise, Awin Wallet, **min $50** [S37] | Called more beginner-friendly [S37]. Albania on Payoneer's map: unverified. Awin US PC retailers: unverified. Signup deposit: unverified |

### 1.9 Aggregators: Skimlinks, Sovrn Commerce (unverified)

Not verified in this pass, because the search budget ran out. What to check: whether they accept small or new sites, whether Albania is a supported publisher country, the revenue share (aggregators keep a cut of the merchant commission), payout methods (PayPal/Payoneer), and **whether they supply any price data**. Usually they only rewrite links, which wouldn't solve live prices (unverified). They're useful for monetising links to many shops through one approval, not as a price source.

### 1.10 Price-data alternatives (Keepa, PriceAPI-type services)

- **Keepa (Amazon price history):** pricing and terms not verified here. **Legal problem, from Amazon's own policy [S8]:** an Associates site "may only show prices and availability if" the data comes from Amazon's link or the Creators/PA API. So **showing Keepa-sourced Amazon prices on HoloRig while in Associates would likely breach §2(b).** That's my reading of the policy text, not a lawyer's.
- **PriceAPI / scraping-as-a-service:** not verified. These generally collect data from retailer sites. Paying a vendor doesn't make the data licensed for HoloRig, and Walmart's terms limit price display to data Walmart provides and ban scraping [S31].
- **Verdict:** Avoid for live retailer prices. Revisit only for non-displayed internal analytics after legal review.

### 1.11 Scraping risk, and PCPartPicker

- Retailer terms ban it explicitly: Walmart prohibits scraping/spidering [S31], and Amazon's license excludes data mining and robots [S10]. Scraping also creates no affiliate attribution [S10].
- Legality isn't one global yes/no. It depends on site terms, how access is obtained, copyright and database rights (EU-style database rights matter for a European-based developer), computer-misuse law, and contract [S10]. **Practical risk: account termination and lost commissions, IP blocks, cease-and-desist letters, and contract claims.** For a solo student with no company, it isn't worth it.
- **HoloRig must not scrape PCPartPicker** (prices, compatibility data, or part lists). PCPartPicker's own terms weren't read here (unverified), but copying a competitor's compiled database is the clearest scraping risk there is, legally and reputationally. Build HoloRig's part catalogue from manufacturer spec pages and the official APIs above.

---

## 2. Ranked recommendation

1. **eBay Partner Network + eBay Developer Browse API (apply first, now).** The only source here with legal live US prices and **no sales requirement**: 5,000 calls/day free [S16]. W-8BEN for non-US people [S14]. Before submitting, check that the payout currency/method works for an Albanian account.
2. **Impact.com account → Walmart (+ walmart.io API), then B&H, Best Buy.** Impact **pays by wire to Albania** [S33]. Walmart gives a second legal price source, with no price history/alerts allowed [S31]. B&H pays up to 8% [S27]. Best Buy pays about 0% on components [S19], so it's last.
3. **Amazon Associates US (apply once the site has about 10 real content pages and some traffic).** Most buyers shop there, at 2.5% on PC components [S7]. **Links only, no prices,** until you're approved (3 sales / 180 days) [S4] and Creators API access unlocks (sales every 30 days, reportedly 10) [S5][S6]. Set up a USD or EUR receiving account first, since Fx4Cash doesn't cover Albania [S12].
4. Rakuten → Newegg (Albania payout unverified).
5. Optional later: Awin/CJ/Skimlinks/Sovrn for extra shops' links (no price data expected).

**Skip:** Micro Center (no program), Keepa/PriceAPI for displayed prices, any scraping.

## 3. Realistic timeline

| When | What HoloRig can show | Notes |
|---|---|---|
| **Day 1 (no approvals)** | Parts with **MSRP from the manufacturer's page, labelled "MSRP, checked on YYYY-MM-DD"**, plus plain "Find at Amazon / Newegg / B&H / Walmart" links (non-affiliate). Disclosure page ready. | **Don't hand-type Amazon or Walmart prices.** Both programs restrict price display to their own data [S8][S31], and typed prices would breach the terms the moment you join. Safest is MSRP from the manufacturer. Typing other shops' prices by hand before joining anything isn't covered by these terms, but goes stale fast. |
| **Week 1** | **Live eBay prices** via Browse API, with a "price as of HH:MM" timestamp and EPN tracked links | Needs an EPN account, an eBay dev keyset, and a W-8BEN. Cache short. Label them as eBay listings. |
| **Weeks 1-3** | Affiliate links for B&H, Walmart, Best Buy, Newegg once approved | Each program reviews the live site [S18][S30]. |
| **After Walmart approval** | **Live Walmart prices** via walmart.io (refreshed ≤24h, no history chart, "Walmart's price governs" note) [S31] | API access requirements unverified. |
| **Month 1-6** | Amazon links (SiteStripe/tagged), **no prices** | 3 qualifying sales within 180 days for approval [S4]. |
| **After Amazon sales ramp** | **Live Amazon prices** via Creators API, cached ≤24h, timestamp + disclaimer [S8] | Starts at 1 TPS / 8,640/day [S5]. Lost if sales dry up for 30 days. |

## 4. Comparison table

| Program | Cost | Live price data? | Signup bar | Albania payout | PC component commission | Key terms |
|---|---|---|---|---|---|---|
| Amazon Associates + Creators API | Free | Yes, but only after sales | Live site with content; 3 sales/180d; API needs ongoing 30-day sales (reportedly 10) | Fx4Cash excludes Albania; needs USD/EUR account (unverified) | **2.5%** | Prices only from Amazon/API; cache ≤24h; timestamp + disclaimer; mandatory disclosure |
| eBay EPN + Browse API | Free | **Yes, day one** (5,000/day) | eBay account + form; Growth Check for more calls | W-8BEN; direct deposit/PayPal to Albania unverified | Unverified (rate card) | 24h cookie; API license limits on derived price stats |
| Walmart (Impact) + walmart.io | Free | Yes, after approval | Approval; no non-US-primary sites | Via Impact wire (ALL/USD) | Up to 4% (category unverified) | Prices ≤24h fresh; **no price tracking/alerts**; no scraping |
| Best Buy (Impact) + Dev API | Free | API yes, but no Gmail keys | Approval; company email for API | Via Impact wire | **0%** (2024, unverified now) | 1-day cookie |
| B&H | Free | No feed found | Approval | Direct deposit/check (unverified for Albania) | Up to 8% | 60h cookie; $80 min |
| Newegg (Rakuten) | Free | Unverified | Approval with website | Rakuten direct deposit (Albania unverified) | Unverified | US state nexus limits |
| Micro Center | n/a | No | No program | n/a | n/a | Skip |
| Impact (network) | Free | n/a | Per-brand approval | **Wire to Albania supported** | n/a | $10 min; fee after 6 months unpaid |
| CJ | Free | n/a | Strict | USD via Payoneer | n/a | $100 min |
| Awin | Free (deposit unverified) | n/a | Beginner-friendly | Payoneer | n/a | ~$50 min |
| Skimlinks / Sovrn | Free (rev share) | Unlikely (unverified) | Unverified | Unverified | Merchant rate minus cut | Unverified |
| Keepa / PriceAPI | Paid (unverified) | Yes, but not licensed for display | n/a | n/a | n/a | Likely breaches Amazon §2(b) / Walmart terms |

## 5. What to check next (unverified items)

- Payoneer and Wise: can an Albanian resident open an account and get **USD receiving details**? Will Amazon, EPN and CJ accept them?
- PayPal: can an Albanian account **receive** payments (matters for EPN and Impact PayPal)?
- EPN Rate Card: % for Computers/Tablets & Networking. Is Albania in the EPN signup country and currency list?
- eBay Browse API: does production use need the extra "Buy API license" approval?
- Best Buy: current Impact rates for components; is the program US-resident only?
- B&H: current platform (in-house vs Impact) and international eligibility.
- Walmart.io: does it require an approved Impact publisher ID? Rate limits?
- Skimlinks, Sovrn Commerce, Keepa, PriceAPI: terms, prices, country support.
- PCPartPicker terms of use (for the record. Rule stands: don't scrape it).
- FTC affiliate disclosure guidance for US audiences (not researched; Amazon's own disclosure line is verified [S9]).

---

## Sources (URL, date read)

- [S1] Amazon, "paapiv5 deprecation": https://affiliate-program.amazon.com/creatorsapi/docs/en-us/paapiv5-deprecation (read 2026-12-17)
- [S2] DEV Community, "Amazon PA-API v5 is shutting down April 30, 2026" (plugin author, discloses bias): https://dev.to/th3nate/amazon-pa-api-v5-is-shutting-down-april-30-2026-here-is-what-changes-at-the-auth-layer-22ek (read 2026-12-17)
- [S3] Keywordrush blog, "Amazon Creator API: What Changed and How to Switch" (updated Sep 5, 2026): https://www.keywordrush.com/blog/?p=245 (read 2026-12-17)
- [S4] Amazon Associates, "Application Review Process": https://affiliate-program.amazon.com/help/node/topic/G8TW5AE9XL2VX9VM (read 2026-12-17)
- [S5] Amazon Creators API, "API rates": https://affiliate-program.amazon.com/creatorsapi/docs/en-us/concepts/api-rates (read 2026-12-17)
- [S6] AffiliateX docs, "How to fix Amazon API AssociateNotEligible error": https://affiliatexblocks.com/docs/how-to-fix-amazon-api-associatenoteligible-error/ (read 2026-12-17)
- [S7] Amazon, "Associates Program Standard Commission Income Statement": https://affiliate-program.amazon.com/help/node/topic/GRXPHT8U84RAYDXZ/ (read 2026-12-17)
- [S8] Amazon, "Associates Program Policies": https://affiliate-program.amazon.com/help/operating/policies (read 2026-12-17)
- [S9] Amazon, "Associates Program Operating Agreement": https://affiliate-program.amazon.com/help/operating/agreement?ac-ms-src=ac-nav (read 2026-12-17)
- [S10] Techbloat, "Amazon product API: Creators API migration and scraping boundaries" (dated Oct 2026): https://www.techbloat.com/amazon-product-api-creators-api-migration-and-scraping-boundaries.html (read 2026-12-17)
- [S11] Amazon, "What payment methods are available?": https://affiliate-program.amazon.com/help/node/topic/GKDG94FQSRXSJCGK (read 2026-12-17)
- [S12] Amazon, "FAQ - Fx4Cash - International Transfers Solution": https://affiliate-program.amazon.com/help/node/topic/G8VUMS6GTBCR9RGV (read 2026-12-17)
- [S13] eBay Partner Network, "Joining the eBay Partner Network": https://partnernetwork.ebay.com/solutions/joining-the-ebay-partner-network (read 2026-12-17)
- [S14] eBay Partner Network, "Our partnership": https://epnpartnernetwork.ebay.com/resources/our-partnership (read 2026-12-17; older announcement)
- [S15] Smart Blogger, "eBay Partner Network: Is eBay's Affiliate Program Right for You?" (undated): https://smartblogger.com/ebay-partner-network/ (read 2026-12-17)
- [S16] eBay Developers, "API call limits" (Buy APIs): https://developer.ebay.com/develop/api/buy/api_call_limits (read 2026-12-17)
- [S17] eBay Developers, "Request an Application Growth Check": https://developer.ebay.com/api-docs/static/gs_request-an-application-growth.html (read 2026-12-17)
- [S18] Newegg, "Newegg Affiliate Program": https://www.newegg.com/affiliates (read 2026-12-17)
- [S19] Strackr, "We've Reviewed the Best Buy Affiliate Program" (Jun 6, 2024): https://strackr.com/blog/bestbuy-affiliate-program (read 2026-12-17)
- [S20] Best Buy Developer, "Affiliate Program" (outdated LinkShare page): https://developer.bestbuy.com/affiliate-program (read 2026-12-17)
- [S21] Marketing Brew, "'Broader economic factors' are putting pressure on Best Buy's affiliate program" (Apr 29, 2025; body didn't load): https://marketingbrew.com/stories/2025/04/29/broader-economic-factors-are-putting-pressure-on-best-buy-s-affiliate-program (read 2026-12-17)
- [S22] Best Buy Developer, "Meet the APIs": https://developer.bestbuy.com/apis (read 2026-12-17)
- [S23] Best Buy Developers (Medium), "Announcing a change to Best Buy's API access" (Mar 29, 2016): https://medium.com/best-buy-developers/announcing-a-change-to-best-buy-s-api-access-b09afc4bc27a (read 2026-12-17)
- [S24] B&H, affiliate "Did you know: reporting features": https://bhphotovideo.com/affiliates/Did_You_Know_Reporting_Features.html (read 2026-12-17)
- [S25] Creator Hero, "B&H Photo Video Affiliate Program: In-Depth Review" (May 6, 2026): https://www.creator-hero.com/blog/b-h-photo-video-affiliate-program-in-depth-review-pros-and-cons (read 2026-12-17)
- [S26] Geniuslink, "B&H Photo Video + Geniuslink" (Jul 2023, modified May 2026): https://geniuslink.com/blog/bh-photo-video-geniuslink/ (read 2026-12-17)
- [S27] Lasso, "B&H Photo Video affiliate": https://getlasso.co/affiliate/bh-photo-video/ (read 2026-12-17)
- [S28] Micro Center Community, "Get paid to sell Microcenter products" (2022): https://community.microcenter.com/discussion/11793/get-paid-to-sell-microcenter-products (read 2026-12-17)
- [S29] Cuelinks, "Microcenter affiliate program": https://www.cuelinks.com/campaigns/microcenter-affiliate-program (read 2026-12-17)
- [S30] Walmart Affiliates, FAQs: https://affiliates.walmart.com/faqs (read 2026-12-17)
- [S31] Walmart Affiliates, Terms (last updated June 2026): https://affiliates.walmart.com/terms (read 2026-12-17)
- [S32] Walmart.io, Affiliates API quickstart: https://walmart.io/apidocs/affiliates/quickstart (read 2026-12-17)
- [S33] impact.com, "Supported currencies and timezones": https://help.impact.com/other/reference-documentation/supported-currencies-and-timezones.md (read 2026-12-17)
- [S34] impact.com, "How do partners get paid": https://help.impact.com/partner/what-would-you-like-to-learn-about/platform-features/finance/payments-withdrawals-and-balance/how-do-partners-get-paid (read 2026-12-17)
- [S35] impact.com, "Withdraw funds to your bank account": https://help.impact.com/partner/what-would-you-like-to-learn-about/platform-features/finance/payments-withdrawals-and-balance/withdraw-funds-to-your-bank-account (read 2026-12-17)
- [S36] Payoneer, "CJ Affiliate partner page": https://pages.payoneer.com/partner/cj-affiliate/ (read 2026-12-17)
- [S37] EarnifyHub, "CJ Affiliate vs Awin for international publishers" (Mar 2026, modified May 2026): https://www.earnifyhub.com/blog/affiliate/cj-affiliate-vs-awin-international (read 2026-12-17)
- [S38] Rakuten Advertising, "Publisher payment update" (May 2020): https://blog.rakutenadvertising.com/news/rakuten-advertising-publisher-payment-update/ (read 2026-12-17)
- [S39] Awin, "International Payment Method FAQs": https://success.awin.com/articles/en_US/Knowledge/International-Payment-Method-FAQs (read 2026-12-17)
- [S40] Awin, "Payoneer for Awin Publishers FAQs": https://success.awin.com/articles/en_US/Knowledge/Payoneer-for-Awin-Publishers-FAQs (read 2026-12-17)
- Also read, no usable answer: Wise, "Payment methods in Albania": https://wise.com/gb/hub/payment-methods/albania (read 2026-12-17; doesn't say whether Albanian residents get USD account details)
