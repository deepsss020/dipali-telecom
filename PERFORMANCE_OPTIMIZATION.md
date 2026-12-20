# Performance, Accessibility & Production Notes – Dipali Telecom

Sab numbers neeche **sandbox (Linux container, Lighthouse 12, mobile, simulated slow-4G + 4x CPU)** me naape gaye hain. Aapki machine ke numbers alag honge (aapke pehle run me Performance 54 tha jab mere sandbox me wahi purana code 72 de raha tha) – isliye *before/after ka fark* dekhiye, absolute score nahi.

## 1. Measured results

| Metric (home, mobile) | Before (your code) | After |
|---|---|---|
| Performance | 72 | 93–95 |
| Accessibility | 96 | **100** |
| Best Practices | 96 | **100** |
| SEO | 100 | **100** |
| FCP | 3.8–3.9 s | 1.8 s |
| LCP | 4.9–5.0 s | 2.7–3.0 s |
| TBT | 90–130 ms | 50–100 ms |
| CLS | 0 | 0 |

All pages checked (Repair, Shop, Shop filter, Contact, About, Policy, Product): Accessibility 100, Best Practices 100, SEO 100. `/admin`: A11y 100, BP 100, SEO 66 – this is **intentional** (admin is `noindex`).

Bundles (gzip): first-load JS ≈138 kB → ≈104 kB. Raw: `index` 207.3 kB → 77.1 kB. Zod (92 kB raw) only loads on Contact/review. Admin (389 kB raw, charts) only loads at `/admin`. Tech Assistant 5.3 kB raw loads on demand. Hero image: 68 kB JPG → 16 kB WebP (640w).

**Targets NOT fully reached:** LCP is ~2.7–3.0 s in the sandbox (target 2.5 s) and Performance is 93–95 here. Remaining items Lighthouse still lists: render-blocking CSS (~9 kB gzip, ~300 ms simulated), ~38 KiB unused JS (React runtime on home), ~37 KiB image-size suggestions, "network dependency tree". Real-world LCP depends on hosting (CDN/region); test again on your real HTTPS host.

## 2. What was changed and why
1. **Route-based code splitting** (`src/App.tsx`) – only HomePage is in the first bundle; other routes are `lazy()`; hover/touch/focus on a link prefetches that route (skipped when Save-Data is on).
2. **Zod out of first load** – `domainHelpers.ts` (no zod) vs `schemas.ts` (zod). Test in `server/performance.test.ts` fails if browser code statically imports zod again.
3. **Zod `jitless`** in browser – zod's eval probe was blocked by our CSP and produced the DevTools "Content security policy" issue and Best Practices 96. CSP was **not** changed.
4. **Tech Assistant lazy** (`Layout.tsx`) – visible launcher stays; chunk loads on interaction.
5. **Images** – `<picture>` WebP + JPG fallback, `sizes`, hero preloaded by `server/seo.ts` (real discovered resource, never lazy), below-fold lazy.
6. **Animation** – hero entrance was `clip-path` (non-composited); now `transform`/`opacity`.
7. **Forced reflow** – `Reveal.tsx` now reads layout once per frame for all elements.
8. **StoreContext** memoised value → fewer re-renders.
9. **Compression + caching** (`server.ts`, `server/staticCache.ts`) – see table below.
10. **Contrast** – see CHANGELOG (logo wordmark note).

### Caching rules
| Path | Cache-Control |
|---|---|
| `/assets/*` (hashed) | `public, max-age=31536000, immutable` |
| `/fonts/*`, images | `public, max-age=604800` |
| HTML pages | `no-cache` (always revalidated) |
| `/sitemap.xml`, `/robots.txt` | `public, max-age=3600` |
| `/api/*`, `/admin*` | `no-store` / not compressed (unchanged) |

## 3. Security – unchanged
CSP (`script-src 'self'`), X-Frame-Options, nosniff, COOP/CORP, cookies, CSRF/rate limiting, validation, JSON DB format, `scripts/backup-database.ps1`. No new network calls. One new runtime dependency: `compression` (free, standard Express middleware).

## 4. Back/forward cache (bfcache)
Lighthouse `bf-cache` audit **passes** in the sandbox and Playwright back-navigation works. No `unload`/`beforeunload` handlers or open WebSockets exist in the code. If *your* Chrome still reports a failure, open DevTools → Application → Back/forward cache → "Test back/forward cache" and send me the reason text. Common local causes: browser extensions, or DevTools open. I could not reproduce it, so I did not change security headers for it.

## 5. HSTS (needed on the real HTTPS host)
The server sends `Strict-Transport-Security` **only** when the request arrives over HTTPS (it trusts the proxy's `X-Forwarded-Proto`). Locally on `http://localhost` it is correctly absent. After deploying:
```powershell
curl.exe -sI https://YOUR-DOMAIN | findstr /i strict-transport
```
You should see `max-age=...`. If not: make sure the host terminates TLS, set `APP_URL=https://YOUR-DOMAIN` and `TRUST_PROXY_HOPS=1` (number of proxies in front). Do not add `preload` until HTTPS works for every subdomain.

## 6. Re-generating images
Only if you add a new JPG: `pip install pillow` then `python scripts/optimize-images.py`. (Script was written from the exact settings used to make the current WebP files; it was syntax-checked but not re-run over the repo to avoid rewriting your images.)

## 7. Tests that were NOT possible here
Firefox/Safari, real phones, your Windows machine, real Gmail SMTP and real Gemini API calls, and a live HTTPS host/HSTS check.
