# Phase 12 – Hosting selection (decision needed from owner; nothing purchased)

## Sabse badi baat: storage
Site customer enquiries, admin ke products/reviews/settings ek JSON file (`data/dipali-telecom-db.json`) me rakhti hai.
Free hosts ka disk "ephemeral" hota hai: restart/redeploy par file MIT jaati hai. Isliye "bilkul free" host admin ke liye risky hai.
(Enquiry email Gmail me bhi aati hai, to enquiry ka ek copy safe rehta hai; par admin ke edit kiye products/reviews/settings nahi.)
Code change kiya (chhota, architecture same): env `DATA_DIR` — host ka persistent disk/volume (jaise /data) yahan point karo.

## Options (sirf wahi facts jo maine web se dekhe; prices badalte hain — buy karne se pehle official pricing page dekho)
| Option | Persistent storage | Cost (verified?) | Beginner-friendly | Verdict |
|---|---|---|---|---|
| Render FREE web service | NAHI (ephemeral); 15 min idle par sleep, wapas ~1 min me jaagta hai | Rs 0 | Haan | Sirf demo/testing. Live shop ke liye nahi |
| Render paid instance + Disk | Haan (paid instance par disk, ~$0.25/GB/month third-party sources; instance price maine verify nahi kiya) | Official page dekho | Haan | Achha option |
| Railway Hobby + Volume | Haan; Hobby $5/month me $5 usage included, volume $0.15/GB/month, Hobby volume cap 5 GB (staff forum reply) | $5/month se (usage-based, thoda upar ja sakta hai) | Haan (GitHub se deploy) | RECOMMENDED (simple, bounded cost) |
| Fly.io | Haan (volume provisioned capacity par bill); shared-cpu-1x 256MB ~ $2.19/month (do pages me $1.94 bhi dikha, confirm karo) | ~$3-5/month | Command-line (flyctl) zaroori — beginner ke liye mushkil | Technical person ho to |
| Normal VPS (Hetzner/DigitalOcean etc.) | Haan, poora control | Maine price verify nahi kiya | Mushkil (server khud sambhalna, HTTPS, updates) | Abhi nahi |
Sources: render.com/docs/free, docs.railway.com/pricing/plans + volumes/reference, fly.io/pricing-update.

## Meri recommendation
Railway Hobby (~$5/month, card chahiye) + 1 volume. Chhota shop traffic ke liye kaafi. Ya Render paid + disk agar aap Render ka dashboard prefer karo.
APPROVAL CHAHIYE: paid plan/card = aapka decision. Main khud kuch buy/activate nahi karunga.

## Deploy steps (Railway) — dashboard ke labels thode alag ho sakte hain
1. GitHub repo ready ho (Phase 11) aur `audit-and-hardening` main me merge ho chuka ho.
2. railway.com par GitHub se sign up -> New Project -> Deploy from GitHub repo -> apna PRIVATE repo choose karo.
3. Service settings:
   - Build command: `bun install --frozen-lockfile && bun run build`
   - Start command: `bun run start`   (ye `node dist-server/server.js` chalata hai; Node 20+ chahiye, package.json me engines set hai)
   - Health check path: `/health`
4. Volume add karo, mount path `/data`.
5. Variables (Settings > Variables) — values yahin dalo, chat me kabhi mat bhejo:
   NODE_ENV=production
   DATA_DIR=/data
   ADMIN_PASSCODE=<12+ character strong passcode>      <- zaroori, bina iske admin login nahi chalega
   ADMIN_SESSION_SECRET=<32+ random characters>
   APP_URL=https://<aapka-domain-ya-railway-url>
   SMTP_HOST=smtp.gmail.com  SMTP_PORT=465  SMTP_USER=dipalivarjani@gmail.com
   SMTP_APP_PASSWORD=<Gmail App Password>
   ENQUIRY_RECEIVER_EMAIL=dipalivarjani@gmail.com
   GEMINI_API_KEY=<optional; khali chhodo to FAQ assistant chalega>   GEMINI_DAILY_LIMIT=400
   (PORT host khud set karta hai.)
6. Deploy dabao. Build logs me error aaye to screenshot/log mujhe bhejo (secrets chhupa kar).
7. Generated URL kholo: site, /sitemap.xml, /admin (login ADMIN_PASSCODE se). Ek test enquiry bhejo -> Gmail check karo.
8. Redeploy karke dekho ki admin me jo product add kiya wo bacha rehta hai (volume sahi laga hai).

## Backup (zaroori)
Volume ki file ka regular backup chahiye. Abhi manual: host ka shell/volume export se `dipali-telecom-db.json` download. Admin-panel "Download backup" button banana main propose karta hoon (chhota feature) — aapki approval par.

## Rollback
Railway me previous deployment par "Redeploy"/rollback; ya service pause. Volume data alag rehta hai.
Tests: lint 0 errors, 27/27 tests (1 naya: DATA_DIR), build OK.
