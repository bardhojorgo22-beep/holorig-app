# Blocked — needs Joani

1. ~~**Cloudflare sign-in / first deploy.**~~ Done: the Cloudflare Git integration is set up and every push to `main` deploys the live site.
2. **Cloudflare Web Analytics.** The Privacy page says we use it (cookie-free). Turn it on in the Cloudflare
   dashboard: Pages project → Metrics → Web Analytics → Enable (Cloudflare injects the beacon itself). The CSP in
   `public/_headers` already allows `static.cloudflareinsights.com` and `cloudflareinsights.com`. Until it's on, the
   site simply has no analytics.
3. **"Report wrong spec" e-mail (optional).** Reports go to a pre-filled GitHub issue by default. To use e-mail instead,
   pick a public address (not a personal one) and build with `VITE_REPORT_EMAIL=you@example.com npm run build`, or
   set it as a build variable in the Pages project.
4. ~~eBay secrets~~ **Done 2026-12-18**: Production secrets added, deployment `ecdd3523`, live prices verified.
   Optional later: a KV namespace bound as `EBAY_CACHE` if traffic grows; one skim of the current eBay API License
   Agreement (our reading is of the 2018 PDF, DECISIONS 66).
5. **Affiliate links: none, on hold.** The eBay Partner Network declined (Albania not supported). The `/affiliate/`
   draft was retired and redirects to About → "Links and money", which says HoloRig earns nothing from links
   (DECISIONS 68). If a program (e.g. Amazon Associates) ever approves, restore the page from git history, label the
   links, and update About and Privacy first.
