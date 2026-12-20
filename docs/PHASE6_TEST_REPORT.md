# Phase 6 test report (Linux container, headless Chromium, production build)
Not executed: Firefox/Safari/Edge, real phone dialer, real Gmail/Gemini.

| # | Test case | Expected | Actual | Result |
|---|---|---|---|---|
| 1 | 11 routes load (5 pages, 4 policies, bad product, 404) | 200, own title/H1, no console errors | As expected, 0 errors | PASS |
| 2 | Phone/email/address/hours on every page | Same everywhere | `+91 7378158386`, `dipalivarjani@gmail.com`, `66/104, Dipali Telecom, Sheopur Road, Near Delonix School`, `10:30 AM – 9:30 PM` on all | PASS |
| 3 | All Call Now links | `tel:+917378158386` | Only that href exists | PASS |
| 4 | Removed-feature text on public pages (price, cart, checkout, wishlist, tracking, booking) | None | None | PASS |
| 5 | Broken images / missing alt (all pages) | 0 / 0 | 0 / 0 | PASS |
| 6 | Header nav, hero buttons, footer policy links | Correct routes | Correct | PASS |
| 7 | Service "Enquire Now" prefills contact form | Category/item/subject filled | Filled | PASS |
| 8 | Brand tile + "Other" -> contact form | Brand preselected / custom brand field | Works | PASS |
| 9 | Get Directions | Opens Maps search link in new tab | `google.com/maps/search/...`, `target=_blank`, `rel=noreferrer` | PASS (address-search link, not a verified business link) |
| 10 | Form validation (empty, bad mobile) | Blocked with message | Blocked | PASS |
| 11 | Shop catalogue, category filter, deep link, product detail | Works, no prices/cart | 21 products, Chargers 21->3, no price/cart | PASS |
| 12 | Search overlay: results, Esc, **Enter** | Results; Esc closes; Enter opens /shop?q= | Enter did nothing | FAIL -> fixed (Layout.tsx) -> retest PASS |
| 13 | Repair page | 10 service cards, enquiry links, no price/booking | 10 / 10 / none | PASS |
| 14 | Public APIs expose no customer data | None | None (2 automated "leaks" were FAQ words "passcode"/"Customers") | PASS |
| 15 | 12 unauthenticated admin GET/POST/PUT/PATCH/DELETE | 401 | 401 | PASS |
| 16 | Admin login wrong/empty/correct | 401/400/200 | 401/400/200 | PASS |
| 17 | Cookie flags | HttpOnly, SameSite | HttpOnly; SameSite=Lax; Path=/; 8h | PASS |
| 18 | CSRF (cross-origin; missing header) | 403 | 403 / 403 | PASS |
| 19 | Tampered session cookie | 401 | 401 | PASS |
| 20 | `javascript:` URL in settings | 400 | 400 | PASS |
| 21 | Product create / invalid / edit / delete via API | 201/400/200/200 | as expected; price hidden publicly | PASS |
| 22 | Review moderation (hidden until approved) | 0 -> 1 | 0 -> 1 | PASS |
| 23 | Persistence after server restart | Review + settings remain | Remain | PASS |
| 24 | Admin UI: gate, invalid msg, login, 6 tabs, logout, reload gated | Works | Works | PASS |
| 25 | `/data/*.json`, `/.env`, `/server/app.ts`, traversal | Not downloadable | SPA HTML returned (file not exposed) | PASS |
| 26 | `/server.js` (backend bundle) downloadable | Not downloadable | **Was downloadable** | FAIL -> bundle moved to `dist-server/` -> retest PASS |
| 27 | `/assets/aistudio/*.html` (saved chat page) public | Not public | Still public | OPEN (needs owner approval to delete) |
