# Phase 8 – Security hardening
| # | Finding | Severity | Status |
|---|---|---|---|
| 1 | /api/admin/claim open to anyone when ADMIN_PASSCODE unset (live site could be taken over) | High | Fixed: disabled in production; needs ADMIN_PASSCODE env |
| 2 | Placeholder passcode (REPLACE_WITH_...) from .env.example accepted as real password | High | Fixed: rejected (<8 chars or REPLACE_WITH*) |
| 3 | No security headers / CSP | Medium | Fixed: nosniff, X-Frame-Options DENY, Referrer-Policy, Permissions-Policy, COOP, CSP (prod), HSTS (https) |
| 4 | Login brute-force limit only 10/min | Medium | Fixed: 8/min + 40/hour per IP |
| 5 | Admin responses cacheable / indexable | Low | Fixed: no-store + X-Robots-Tag |
| 6 | X-Powered-By: Express leaked | Low | Fixed |
| 7 | Placeholder/short ADMIN_SESSION_SECRET used | Low | Fixed: ignored, falls back to derived/random |
Verified OK (no change): httpOnly/SameSite/Secure cookie, CSRF header+Origin check, scrypt hashing, timing-safe compare, Zod validation, URL sanitising, /server.js not downloadable (Phase 6), .env/data/package.json return SPA html only, bun audit 0 vulns, honeypot + enquiry rate limits.
Known limits (owner decision / later): in-memory rate limits reset on restart; no CAPTCHA (add Cloudflare Turnstile free if spam appears); session cookies are stateless (logout doesn't revoke token before 8 h expiry); single admin passcode, no 2FA; JSON file storage on ephemeral hosts.
Tests: 25/25 pass (2 new), lint 0 errors, build OK, browser (production+CSP): public pages + admin + charts, 0 console errors.
