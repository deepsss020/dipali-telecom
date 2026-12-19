# Changelog – Dipali Telecom website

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
