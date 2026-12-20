# Dipali Telecom — Mobile Repairing & Smartphone Accessories Platform

**Tagline:** *Your Phone. Our Expertise.* · *Repair. Upgrade. Connect.*

## Overview

Full-stack web application for **Dipali Telecom**, featuring a Graphite Black (`#18181B`), Burnt Orange (`#EA580C`), and Warm Ivory (`#FAF9F6`) informational business storefront and smartphone accessories showcase, paired with a server-backed Express API, local JSON persistence, Dipali Tech Assistant, and a protected Admin Dashboard (`/admin`).

### Public Customer Experience

- **Home (`/`)**: Split hero section, 6-card trust strip, repair services overview (`Enquire Now` / `Call Now`), supported smartphone brands (including manual `"Other"` model enquiry flow), accessory showcase categories, featured accessories grid, 4-step repair workflow, customer review submission & moderated reviews, FAQs, and configurable promo banner.
- **Repair Services (`/repair`)**: Informational catalog of 10 smartphone repair categories with estimated durations and direct enquiry/call actions (no online prices or online booking).
- **Accessories Catalogue (`/shop` & `/product/:id`)**: 15-category showcase with search, brand filter, compatible model filter, in-store availability toggle, Quick View modal, and specification sheets (no customer-facing prices, cart, checkout, or wishlist).
- **About Us (`/about`)**, **Contact Us (`/contact`)**, & **Policy Pages** (`/privacy-policy`, `/terms`, `/warranty-policy`, `/return-policy`): Store details (`66/104, Dipali Telecom, Sheopur Road, Near Delonix School`, `+91 7378158386`, `dipalivarjani@gmail.com`, Monday to Sunday `10:30 AM – 9:30 PM IST`), enquiry submission form with category/product/brand/model fields delivered via backend Gmail SMTP, and draft policy pages.
- **Dipali Tech Assistant**: Multi-turn customer assistant powered server-side by `@google/genai` (`gemini-3.5-flash-lite`) with grounded shop facts and automatic FAQ/unavailable fallback when `GEMINI_API_KEY` is absent or unreachable.

### Protected Admin Dashboard (`/admin`)

- Cookie-based (`HttpOnly`, HMAC-SHA256) authentication via `ADMIN_PASSCODE` or a one-time first-run salted `scrypt` passcode setup (`POST /api/admin/claim`).
- Four tabs: **Overview** (enquiry/stock counts, inventory chart, low-stock alerts), **Products & Inventory** (CRUD, archive, stock ledger), **Customers & Reviews** (contact enquiries with email status + Resend, review moderation, audit log), and **Website Settings** (shop contact details, promo banner, operating hours). There is no booking, order, GST or repair-pricing back-office — the shop takes enquiries only.

---

## Technology Stack

- **Frontend:** React 19 (`^19.0.1`), TypeScript (`^7.0.2`), Vite (`^8.3.0`), Tailwind CSS v4 (`^4.3.3` via `@tailwindcss/vite`), React Router DOM (`^7.18.7`), Framer Motion (`^15.0.3`), Recharts (`^3.11.3`), Lucide React (`^0.546.0`)
- **Validation & Shared Logic:** Zod (`^4.6.7`), `src/shared/domainLogic.ts`
- **Backend:** Node.js 22, Express (`^4.21.2`), Nodemailer (Gmail SMTP), `tsx` (`^4.21.0`), `esbuild` (`^0.25.0`), `dotenv` (`^17.2.3`)
- **AI SDK:** `@google/genai` (`^2.4.0`, installed `2.32.0`) via server-side `ai.interactions.create` (`gemini-3.5-flash-lite`)
- **Persistence:** Atomic JSON file store (`data/dipali-telecom-db.json` via `server/store.ts`)

---

## Folder Structure

- `server.ts` — Express server entry point (`0.0.0.0:${PORT || 3000}`) mounting Vite in dev or serving `dist/` in production (`NODE_ENV=production`)
- `server/app.ts` — Express API routes, rate limiting, session/CSRF guards, enquiry email delivery handler, Dipali Tech Assistant endpoint, and JSON error handling
- `server/emailService.ts` — Server-side email helper (Resend over HTTPS, or legacy Gmail SMTP via `nodemailer`) with header sanitization and recipient acceptance verification
- `server/store.ts` — File-backed JSON store (`DipaliStore`), `scrypt` admin credential storage, transactional inventory/order helpers, enquiries, reviews, and audit logs
- `src/context/StoreContext.tsx` — Client catalog, public settings, search/quick-view/assistant modal state, and toast notifications
- `src/components/` — `BrandLogo`, `Layout`, `ProductCard`, `ResilientImage`, `ServiceGlyph`, `TechAssistantModal`
- `src/pages/` — `HomePage`, `RepairServicesPage`, `ShopPage`, `ProductDetailPage`, `AboutPage`, `ContactPage`, `PolicyPage`, `AdminPage`
- `src/shared/` — `types.ts`, `catalogData.ts`, `domainLogic.ts`, and `domainLogic.test.ts`
- `src/assets/images/` — Local `.jpg` hero, bench, and accessory images
- `public/` — `robots.txt`, `sitemap.xml`, and `assets/aistudio/` uploaded attachments
- `data/dipali-telecom-db.json` — Local runtime JSON database (auto-created on first boot if missing)
- `Dockerfile` — Multi-stage Node 22 Alpine production container build

---

## Local Installation & Running on Windows

### Prerequisites

- **Node.js 22 LTS** (verified on `v22.24.0` with `npm 10.9.9`)
- **npm** (bundled with Node.js)

### 1. Install Dependencies

Open **PowerShell** or **Command Prompt** inside the project folder:

```powershell
npm install
```

*(Note: The repository contains `bun.lock` rather than `package-lock.json`; use `npm install` instead of `npm ci` unless you generate a `package-lock.json` first.)*

### 2. Configure Environment Variables

Copy `.env.example` to `.env`:

**PowerShell:**
```powershell
Copy-Item .env.example .env
```

**Command Prompt (`cmd.exe`):**
```cmd
copy .env.example .env
```

Edit `.env` and replace the placeholder values (see `.env.example` for all variables). To use the first-run `/admin` passcode setup wizard locally, set `ADMIN_PASSCODE=""` in `.env`. To run without Gemini AI (FAQ fallback only), leave `GEMINI_API_KEY=""` or keep the placeholder.

### 3. Configure Enquiry Email Delivery (Resend recommended, Gmail SMTP legacy)

Enquiries are **always saved first**; the email alert is sent afterwards to `ENQUIRY_RECEIVER_EMAIL` (default `dipalivarjani@gmail.com`). Choose ONE provider with `EMAIL_PROVIDER`. There is no automatic fallback.

**Resend (use on Railway / any cloud host)** - sends over HTTPS port 443, so it is not blocked like SMTP:
```
EMAIL_PROVIDER="resend"
RESEND_API_KEY="<your key, set only in the host's variables / local .env>"
RESEND_FROM_EMAIL="notifications@mail.yourdomain.com"   # address on your VERIFIED Resend domain
```

**Gmail SMTP (local testing only; many hosts block SMTP ports):**
1. Turn on 2-Step Verification, create a 16-character Google App Password.
2. Set in `.env`:
   ```
   EMAIL_PROVIDER="smtp"
   SMTP_HOST="smtp.gmail.com"
   SMTP_PORT="465"
   SMTP_USER="dipalivarjani@gmail.com"
   SMTP_APP_PASSWORD="<your-16-character-app-password>"
   ```
3. Never commit `.env` or paste secrets into frontend code. Run `bun run test:email` to send one test mail with the selected provider.

*Free-tier note:* Standard personal Gmail accounts allow up to ~500 outbound emails per day over SMTP with no extra cost.

### 4. Run in Development Mode (Windows PowerShell & Command Prompt)

```powershell
npm run dev
```

Open `http://localhost:3000` in your browser.

### 5. Run Tests & Type Checking

```powershell
npm run lint
npm test
```

### 6. Build & Run in Production Mode on Windows

`server.ts` only serves the compiled `dist/` bundle when `NODE_ENV` is explicitly set to `production`.

**PowerShell:**
```powershell
npm run build
$env:NODE_ENV="production"; npm start
```

**Command Prompt (`cmd.exe`):**
```cmd
npm run build
set NODE_ENV=production&& npm start
```

*(Note: `npm run clean` uses `rm -rf` and requires Git Bash or WSL on Windows; in PowerShell use `Remove-Item -Recurse -Force dist -ErrorAction SilentlyContinue`.)*

---

## Environment Variables (`.env.example`)

| Variable | Required | Purpose |
| --- | --- | --- |
| `PORT` | No (default `3000`) | HTTP port Express binds to on `0.0.0.0`. |
| `NODE_ENV` | Yes in prod | Set to `production` to serve `dist/`; otherwise dev Vite middleware runs. |
| `APP_URL` | No | Public base URL of the app (e.g. `http://localhost:3000`). |
| `GEMINI_API_KEY` | Optional | Server-side Google Gemini API key for Dipali Tech Assistant (`gemini-3.5-flash-lite`). Falls back to built-in FAQ replies if unset. |
| `ADMIN_PASSCODE` | Optional | Protects `/admin`. If omitted on first launch, `/admin` prompts for a one-time passcode stored as a salted `scrypt` hash in `data/dipali-telecom-db.json`. |
| `ADMIN_SESSION_SECRET` | Optional | HMAC-SHA256 signing secret for admin cookies. If unset, derived from `ADMIN_PASSCODE` or generated randomly per process restart. |
| `EMAIL_PROVIDER` | Yes for email | `resend` (production) or `smtp` (local/legacy). Default `smtp`. |
| `RESEND_API_KEY` | When `resend` | Resend sending key (server-side secret only). |
| `RESEND_FROM_EMAIL` | When `resend` | Sender address on your verified Resend domain. |
| `SMTP_HOST` | Yes for email | SMTP server hostname (default `smtp.gmail.com`). |
| `SMTP_PORT` | Yes for email | SMTP port (`465` for SSL/TLS, `587` for STARTTLS). |
| `SMTP_USER` | Yes for email | Authorized Gmail account used to send enquiry emails (sets `From`). |
| `SMTP_APP_PASSWORD` | Yes for email | 16-character Google App Password (server-side secret only). |
| `ENQUIRY_RECEIVER_EMAIL` | No (default `dipalivarjani@gmail.com`) | Destination mailbox that receives website customer enquiries. |



## Secrets, backups and Git safety
- Never commit `.env`. Copy `.env.example` to `.env` and fill it locally; on the hosting dashboard enter the same names as environment variables.
- Secrets that must stay private: `GEMINI_API_KEY`, `RESEND_API_KEY`, `SMTP_APP_PASSWORD`, `ADMIN_PASSCODE`, `ADMIN_SESSION_SECRET`.
- Customer enquiries live in `data/dipali-telecom-db.json` (git-ignored on purpose, it contains customer phone numbers). Back it up separately: copy the file somewhere private regularly (admin changes and enquiries are only stored there).
- Useful commands: `bun install`, `bun run dev`, `bun run lint`, `bun run test`, `bun run build`, `bun run start`, `bun run diagnose:gemini`, `bun run test:email`.
- The admin page is at `/your-site/admin` (there is no public link to it). Sign-in locks for 15 minutes after 5 wrong passcodes. Run `bun run scan:secrets` before every commit.
- See `SECURITY_AUDIT.md` for the security report and `CHANGELOG.md` for what changed.
