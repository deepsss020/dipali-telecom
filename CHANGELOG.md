# Changelog – Dipali Telecom website

## Reliable enquiry email on Railway (Resend over HTTPS)
- New `EMAIL_PROVIDER` setting: `resend` (HTTPS port 443, production) or `smtp` (Gmail, legacy/local). No automatic fallback between them.
- Resend uses native `fetch` (no new dependency), 10-second timeout, per-enquiry `Idempotency-Key`, sender from `RESEND_FROM_EMAIL`, recipient only from server config.
- Enquiries are still saved first; status tracking, retry sweep, hourly cap and admin "Resend email" are unchanged. "Sent" means *accepted by the provider*; confirm inbox delivery in the Resend dashboard.
- Errors (bad key, unverified domain, rate limit, 5xx, timeout, network) are stored as short, secret-free reasons.
- `bun run test:email` works for both providers; secret scanner knows Resend keys; 12 new tests in `server/email.test.ts` (50 total).

## Performance, accessibility & production optimization
- **Code splitting:** only the home page is in the first download; Repair, Shop, Product, About, Contact, Policy and Admin load on demand (and are prefetched when the visitor hovers/touches a link). Initial JavaScript ≈138 kB → ≈104 kB gzip.
- **Zod removed from the first load:** form schemas moved to `src/shared/schemas.ts` (loaded only on Contact / review submit); pure helpers in `src/shared/domainHelpers.ts`. `domainLogic.ts` still re-exports both, so server + tests are unchanged. Zod runs in `jitless` mode in the browser, which removes the Chrome "Content Security Policy" DevTools issue **without loosening the CSP**.
- **Tech Assistant loads on demand:** launcher button is still visible; the chat code loads when the visitor hovers/touches/focuses/clicks it.
- **Images:** responsive WebP (320/640/960/original) via `<picture>`; JPG fallback kept; real hero image preloaded by the server with `fetchpriority=high`; first shop cards eager, others lazy; `sizes` everywhere. Generator: `scripts/optimize-images.py`.
- **Animations:** hero entrance uses `transform` + `opacity` (compositor only); reveal-on-scroll batches layout reads (no forced reflow).
- **React:** store context value memoised.
- **Server:** gzip/brotli-compatible `compression` for static files/HTML (API responses intentionally not compressed); hashed `/assets` cached 1 year `immutable`; fonts/images 7 days; HTML `no-cache`; admin/API stay `no-store`.
- **Accessibility:** colour contrast fixed (small orange text `#C2410C`, white-on-orange buttons `#C2410C`, amber `#B45309`). **Logo note:** the word "TELECOM" on light backgrounds uses `#C2410C` instead of `#EA580C` (to pass the automated contrast check). To revert, in `src/components/BrandLogo.tsx` change `'text-[#C2410C]'` back to `'text-[#EA580C]'`.
- **Tests:** 38 automated tests (6 new in `server/performance.test.ts`).
- Security headers, CSP, cookies, rate limits, API contracts, JSON database format and `scripts/backup-database.ps1` are unchanged.


## Security hardening round 2
- Server-side admin sessions (real logout), 15-minute lockout after 5 wrong passcodes, stronger scrypt (params stored), constant-time env passcode check.
- Global API rate limit, 100 KB body limit, proxy trust only on live host, CORP header, robots no longer lists /admin, admin footer link removed.
- Database file owner-only permissions; damaged file backed up instead of overwritten.
- `bun run scan:secrets` local secret scanner; `SECURITY_AUDIT.md` full report; 30 tests.

## Take-over audit & hardening (phases 1–11)
- **Homepage:** removed the "Accessories Store / Upgrade Your Everyday Tech" section; fixed the invisible-section (blank gap) animation bug; mobile tap targets; skip-to-content link.
- **Gemini assistant:** fixed HTTP 400 handling (placeholder key rejected, real reason logged safely), circuit breaker, daily cap, price filter, `bun run diagnose:gemini`.
- **Enquiry email:** enquiry is saved first, then emailed (Gmail SMTP); admin "Resend email" + automatic retry; `bun run test:email`.
- **Cleanup:** removed unused booking/order/GST/delivery/repair-pricing admin code and unused packages.
- **Security:** admin first-run claim disabled in production, placeholder secrets rejected, security headers + CSP, login rate limits, `/server.js` no longer downloadable.
- **Performance/SEO:** images 9.8 MB → 1.2 MB, charts load only in admin, self-hosted fonts, server-rendered meta tags, real 404s, absolute sitemap, JSON-LD from settings.
- **Tests:** 26 automated tests (`bun run test`).
