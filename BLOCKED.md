# Blocked — needs Joani

1. ~~**Cloudflare sign-in / first deploy.**~~ Done: the Cloudflare Git integration is set up and every push to `main` deploys the live site.
2. **Cloudflare Web Analytics.** The Privacy page says we use it (cookie-free). Turn it on in the Cloudflare
   dashboard: Pages project → Metrics → Web Analytics → Enable (Cloudflare injects the beacon itself). The CSP in
   `public/_headers` already allows `static.cloudflareinsights.com` and `cloudflareinsights.com`. Until it's on, the
   site simply has no analytics.
3. **"Report wrong spec" e-mail (optional).** Reports go to a pre-filled GitHub issue by default. To use e-mail instead,
   pick a public address (not a personal one) and build with `VITE_REPORT_EMAIL=you@example.com npm run build`, or
   set it as a build variable in the Pages project.
4. **Live eBay prices: paste the keys, then run one command** (updated 2026-12-18). The production keyset (app
   "HoloRig") exists, but its keys aren't on this machine yet, so the live test hasn't run and `/api/prices` is still
   the mock. Keys go in two places, never in code or git:
   - **Locally:** create a file named `.env` in the project folder (`~/Projects/holorig-app/.env`; git already ignores
     it, the `.env*` rule in `.gitignore`) with exactly these two lines, using the **Production** keyset from
     developer.ebay.com → Application Keys (App ID = Client ID, Cert ID = Client Secret):
     ```
     EBAY_CLIENT_ID=your-production-app-id
     EBAY_CLIENT_SECRET=your-production-cert-id
     ```
     Then run `npm run ebay-live-test`. It prints "✓ Browse API works" plus the 3 cheapest new Buy It Now listings
     for one of our graphics cards, or eBay's exact error (e.g. an access or licence message). Tell Ultron the
     result: if it works, Ultron builds the Pages Function, the title matcher, the 12 h cache and the UI.
   - **On Cloudflare:** dash.cloudflare.com → Workers & Pages → **holorig-app** → Settings → **Variables and Secrets**
     → Add → Type **Secret** → name `EBAY_CLIENT_ID`, value = the App ID → Save; again for `EBAY_CLIENT_SECRET`
     (= the Cert ID). Add them for **Production** (and Preview if you want it on preview deploys). Secrets apply to
     the next deploy: Deployments → latest → Retry deployment (or push anything).
   - **Don't** paste the keys into a chat, an issue or a commit. If they ever leak, reset the Cert ID on
     developer.ebay.com.
   - Affiliate links stay off until the eBay Partner Network approves the account (no `campid` / EPN tags).
5. **Amazon Associates / affiliate links.** Apply when ready. `/affiliate/` (disclosure) is built but not linked and
   not in the sitemap; link it from the footer and Privacy page on the day affiliate links go live.
