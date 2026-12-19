# Phase 9 – Full test report (Chromium only; production build, CSP on)
| # | Case | Result |
|---|---|---|
| 1-7 | No horizontal overflow, 10 routes × 320/360/390/768/1024/1440/1920px | PASS |
| 8 | No console/page errors across all widths | PASS |
| 9 | One h1, alt text, accessible names, form labels, html lang (9 routes) | PASS |
| 10 | Touch targets ≥32px on mobile | FAIL → FIXED ("View Details", "Reset", "View All Services" were 16px tall; now 36px hit area, layout unchanged) |
| 11 | 52 internal links resolve | PASS |
| 12 | tel/mailto = verified phone/email only | PASS |
| 13 | target=_blank links have rel noopener/noreferrer | PASS |
| 14 | Unknown URL → friendly 404 page (HTTP 200; see Phase 10 soft-404) | PASS |
| 15 | Keyboard focus visible; NEW skip-to-content link added (was missing) and verified | FIXED |
| 16-19 | Shop list, empty search, product detail (no cart/checkout/price wording), unknown product | PASS |
| 20 | Empty contact form blocked | PASS |
| 21-22 | Contact form saves + shows reference ID (desktop & mobile); invalid phone rejected | PASS |
| 23 | Duplicate enquiry within 10 min rejected | PASS |
| 24-27 | Tech Assistant: answers hours; never quotes price (desktop & mobile, no Gemini key → FAQ mode) | PASS |
| 28 | Admin UI: add product → appears on public shop | PASS |
| 29 | Admin lists contact-form enquiries with email status | PASS |
Automated: lint 0 errors, 25/25 unit/API tests, build OK, bun audit 0 vulns.
Two script-side false alarms (brand field required; duplicate guard) re-run and confirmed correct.
NOT tested: Firefox, Safari/WebKit, Edge, real phones/dialer/WhatsApp, real Gemini, real Gmail, screen reader, Lighthouse (Phase 10), live hosting.
