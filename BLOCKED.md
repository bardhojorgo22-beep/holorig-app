# Blocked — needs Joani

1. ~~**Cloudflare sign-in / first deploy.**~~ Done: the Cloudflare Git integration is set up and every push to `main` deploys the live site.
2. **Cloudflare Web Analytics.** The Privacy page says we use it (cookie-free). Turn it on in the Cloudflare
   dashboard: Pages project → Metrics → Web Analytics → Enable (Cloudflare injects the beacon itself). The CSP in
   `public/_headers` already allows `static.cloudflareinsights.com` and `cloudflareinsights.com`. Until it's on, the
   site simply has no analytics.
3. **"Report wrong spec" e-mail (optional).** Reports go to a pre-filled GitHub issue by default. To use e-mail instead,
   pick a public address (not a personal one) and build with `VITE_REPORT_EMAIL=you@example.com npm run build`, or
   set it as a build variable in the Pages project.
4. **Live prices (eBay).** Needs an eBay developer keyset + eBay Partner Network account + W-8BEN (Vision's
   `research/holorig/docs/live-prices-options.md`). Then add `EBAY_CLIENT_ID` / `EBAY_CLIENT_SECRET` as encrypted
   Pages environment variables and finish `functions/_lib/ebay-browse.js`. Until then, the endpoint stays a mock.
5. **Amazon Associates / affiliate links.** Apply when ready. `/affiliate/` (disclosure) is built but not linked and
   not in the sitemap; link it from the footer and Privacy page on the day affiliate links go live.
