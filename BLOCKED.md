# Blocked — needs Joani

1. ~~**Cloudflare sign-in / first deploy.**~~ Done: the Cloudflare Git integration is set up and every push to `main` deploys the live site.
2. **Cloudflare Web Analytics.** The Privacy page says we use it (cookie-free). Turn it on in the Cloudflare
   dashboard: Pages project → Metrics → Web Analytics → Enable (Cloudflare injects the beacon itself). The CSP in
   `public/_headers` already allows `static.cloudflareinsights.com` and `cloudflareinsights.com`. Until it's on, the
   site simply has no analytics.
3. **"Report wrong spec" e-mail (optional).** Reports go to a pre-filled GitHub issue by default. To use e-mail instead,
   pick a public address (not a personal one) and build with `VITE_REPORT_EMAIL=you@example.com npm run build`, or
   set it as a build variable in the Pages project.
4. **eBay prices: done** (keys in `.env` and in Cloudflare Pages secrets; live since 2026-12-18). Optional, only if
   traffic grows: Cloudflare → Workers & Pages → KV → Create namespace `holorig-ebay-cache`; then Pages →
   holorig-app → Settings → Bindings → Add → KV namespace, variable name **`EBAY_CACHE`**, that namespace → Save →
   redeploy. The function then shares one 6-hour cache worldwide instead of one per data center (free tier: 1,000
   writes/day is enough for normal traffic). Also worth one skim: the current eBay API License Agreement
   (developer.ebay.com → API License Agreement), since our reading is of the 2018 PDF (DECISIONS 66).
5. **Amazon Associates / affiliate links.** Apply when ready. `/affiliate/` (disclosure) is built but not linked and
   not in the sitemap; link it from the footer and Privacy page on the day affiliate links go live.
