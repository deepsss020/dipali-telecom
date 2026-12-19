# Phase 11 – GitHub update + backup (step by step, PowerShell)
Project folder: C:\Users\Dipali varjani\Downloads\dipali-telecom (1)
Cost: Rs 0. Nothing here deletes history or force-pushes.

## A. Pehle safety (backup)
1. Folder ki ek copy banao (Explorer: folder right-click > Copy > Paste) — naam "dipali-telecom-BACKUP-before-audit".
2. data\dipali-telecom-db.json (agar hai) ko alag private jagah copy karo (isme customer enquiries hain; GitHub par kabhi nahi jaati).

## B. Git ready hai ya nahi
cd "C:\Users\Dipali varjani\Downloads\dipali-telecom (1)"
git status
- "not a git repository" aaye => git init -b main  (naya repo) aur GitHub par naya PRIVATE repo banao (github.com > New > Private).
- Pehle se repo hai => aage badho.

## C. Checkpoint (purana kaam safe)
git add -A
git commit -m "Checkpoint: original AI Studio export before audit changes"
git tag baseline-before-audit
(Agar phase 2-10 ki files already paste ki hain to pehle unhe /home/user/dipali-phase2 wali clean zip se compare karke hi commit karo; ya neeche D section dekho.)

## D. Audit changes ko naye branch par daalo (main safe rehta hai)
git switch -c audit-and-hardening
Ab dipali-telecom-clean.zip ko ek ALAG folder me extract karo, aur uski files apne project folder me copy karo (replace). Purani files jo delete honi hain: public\sitemap.xml, public\robots.txt, public\assets\aistudio\ (poora folder).
bun install
bun run lint ; bun run test ; bun run build      (teeno pass hone chahiye: 0 errors, 26 tests pass)

## E. Secrets leak check (commit se PEHLE, zaroori)
git add -A
git status                      # .env, data\, node_modules, dist dikhne nahi chahiye
git ls-files | findstr /i ".env"   # sirf .env.example aana chahiye
git diff --cached | findstr /i "AIza SMTP_APP_PASSWORD ghp_ BEGIN"   # sirf variable NAMES (example/README) dikh sakte hain, koi asli value nahi
Agar koi asli key/password dikhe: RUKO, commit mat karo, mujhe batao (key rotate karni padegi).

## F. Commit + push (force nahi)
git commit -m "Audit: homepage cleanup, Gemini 400 fix, enquiry email, security, performance, SEO"
git push -u origin audit-and-hardening
GitHub par "Compare & pull request" dikhega: changes review karke Merge karo (ya mujhse kaho, main me merge ka tareeka bata dunga). git push --force KABHI nahi.

## G. Purani history me secret to nahi? (ek baar)
git log --all -p -S "AIza" --oneline | more
git log --all --oneline -- .env
Kuch milega to: us key ko Google AI Studio/Gmail me turant revoke/rotate karo; history rewrite sirf meri approval-guide ke baad.

## H. Release tag (rollback point)
git tag v1.0-audited
git push origin v1.0-audited

## Rollback
Branch hatao: git switch main ; git branch -D audit-and-hardening   (main untouched)
Ya tag par jao: git switch --detach baseline-before-audit
