# Security audit – Dipali Telecom website

Scope: the code in this ZIP. Done by reading every server route + live attack-style tests against a production build. Not a replacement for an independent penetration test.

| # | Your request | Status | What was done / found |
|---|---|---|---|
| 1 | Hide API keys & env variables | OK | Keys are read only on the server from environment variables. Test: a fake Gemini key, Gmail password, admin passcode and session secret were set, then every public page/API response, the whole `dist/` bundle and the server log were searched: **0 leaks**. `.env` is git-ignored; `bun run scan:secrets` added. |
| 2 | Hide admin routes | Partly (by design) | Admin footer link removed, `/admin` is `noindex` and not listed in robots.txt, all admin responses `no-store`. Hiding a URL is NOT security — real protection is login (item 3). The URL is still `/admin`. |
| 3 | Proper authentication | Improved | Passcode hashed with scrypt (N=65536, salted, constant-time compare; old hashes still work). Signed HttpOnly session cookie (Secure+SameSite on HTTPS), 8 h expiry, **server-side session list: logout now truly ends the session**, restart signs everyone out. 5 wrong passcodes lock that IP for 15 min; 8/min + 40/hour limits; 0.4 s delay on failures. Production: no first-run "claim", placeholder/short passcodes rejected. Not added: 2FA, multiple admin users (would be new features). |
| 4 | Users access only what they should | OK | All 12 `/api/admin/*` routes need a session; all changes also need CSRF header/Origin check. Tested: no cookie, forged cookie, logged-out cookie, wrong HTTP methods -> 401/403. Public API returns only public data (no prices, no customer data). |
| 5 | Sanitize forms | OK | Every form/API body validated with Zod (types, lengths, phone format, URL schemes); email header injection stripped; email HTML escaped; JSON body limit cut 1 MB -> 100 KB (413 on larger). |
| 6 | XSS | OK | No `dangerouslySetInnerHTML`/`innerHTML`/`eval` in the app; React escapes output; strict CSP (`script-src 'self'`, no inline scripts, `object-src 'none'`, `frame-ancestors 'none'`); JSON-LD escapes `<`; unsafe URLs (`javascript:`, `data:`) rejected. |
| 7 | Rate limiting | OK | Global 300 req/min per IP on `/api`; enquiries 5/min+20/h; reviews 10/min; assistant 25/min + daily Gemini cap; login limits above; email cap 30/h. `trust proxy` is now only enabled on a live host (so IP can't be faked locally). Limits are in memory (reset on restart). |
| 8 | Secure API endpoints | OK | See 3,4,5,7; unknown API paths -> JSON 404; errors never show stack traces. |
| 9 | CORS | OK | No CORS enabled at all = browsers block other websites from calling your API. Tested with `Origin: evil` and preflight: no `Access-Control-*` headers. Cross-origin admin POST -> 403. |
| 10 | Security headers | OK | CSP, X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy, COOP, CORP, HSTS (HTTPS), no `X-Powered-By`. |
| 11 | Turn off debug | OK | Production build has no source maps, no dev server, no stack traces to clients; logs never contain keys/passwords (checked). Run with `NODE_ENV=production`. |
| 12 | Update dependencies | Done in-range | `bun update` (patch/minor); `bun audit`: **0 known vulnerabilities (292 packages)**. Major upgrades available but NOT applied (risk of breaking): express 5, @google/genai 3, lucide-react 1, dotenv 18, esbuild 0.28. |
| 13 | Remove what you don't need | Done | Removed: booking/orders/GST/pricing code (Phase 7), unused packages, AI-Studio junk files, stale `walkthrough.md`, admin footer link, stale sitemap/robots files. `metadata.json` (AI Studio leftover) is harmless; delete it if you won't re-import to AI Studio. |
| 14 | Exposed files | OK | Tested 14 paths (`.env`, `.git/config`, `package.json`, `server.ts`, `dist-server/server.js`, `data/*.json`, `node_modules`, `.map`, path traversal, null byte): all 404. Dotfiles never served. |
| 15 | Secure the database | Improved | JSON file now written owner-only (0600/0700), atomic writes, damaged file is copied to `*.corrupt-*.json` instead of being overwritten, kept out of Git. Passcode only stored as hash. NOT encrypted at rest (host disk encryption / backups are the host's job). Back it up. |
| 16 | Hash passwords properly | OK | scrypt, random 16-byte salt, N=65536 r=8 p=1, constant-time compare, parameters stored with the hash. (ADMIN_PASSCODE from env is compared by SHA-256 digests in constant time.) |
| 17 | Check Git for secrets | Working tree OK | No `.git` in my environment, so history could not be scanned. Working tree scan: clean. `bun run scan:secrets` (new) scans your files and warns if `.env` isn't ignored. For history run `git log --all -p -S "AIza"` (see PHASE11 guide) or the free tool gitleaks. |
| 18 | Full security audit | This document | 30 automated tests (6 new security tests), live production attack tests, dependency audit, secret scan. |
| 19 | "Give it to an open source model" | Not done | I cannot send your code to another model/service from here, and I would not send your project outside without you choosing to. Free independent checks you can run yourself: `gitleaks` (Git secrets), OWASP ZAP (website scan), `bun audit`. |

## Known remaining risks (honest list)
- Single admin passcode, no 2FA. Use a long unique passcode (16+ chars) and never reuse it.
- Rate limits, lockouts and sessions are in memory: reset when the server restarts; per-IP only (a botnet can still spam the contact form; if spam appears, add Cloudflare Turnstile free CAPTCHA).
- CSP allows inline *styles* (React/Recharts need it); scripts are strict.
- Zod library probes `Function('')` (CSP "eval" console note) — harmless, intentionally not weakened.
- Draft policy pages are legally unreviewed (not a hacking risk, but a business risk).
- Gmail App Password and Gemini key must be rotated immediately if ever pasted into chat, Git or screenshots.
- Hosting: HTTPS must be on (all good hosts do this automatically); set `ADMIN_PASSCODE`, `ADMIN_SESSION_SECRET`, `APP_URL`, `DATA_DIR` as host variables.
