# Phase 7 – Cleanup (approved by owner)
Removed: Repair Bookings tab, Orders & Invoices tab, revenue/GST/COD/delivery, Repair Pricing Rules (incl. invented seeded prices), Customer Directory, public/assets/aistudio/* junk.
Unused deps removed: framer-motion, autoprefixer. @types/nodemailer moved to devDependencies.
Old data: if data/dipali-telecom-db.json holds bookings/orders, a copy data/dipali-telecom-db.json.legacy-backup.json is written automatically on first start.
Delete manually (folder): public/assets/aistudio/
Checks: lint 0 errors, 23/23 tests, build OK, bun audit 0 vulnerabilities (291 pkgs), admin browser check: 4 tabs, no leftovers, 0 console errors.
Rollback: git checkout -- server src package.json bun.lock .gitignore README.md walkthrough.md
