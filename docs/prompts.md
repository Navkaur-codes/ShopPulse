# prompts.md: copy-paste prompts

> **Sessions:** Main (foundation + shared code) · A, B, C, D (features) · **Integrator** (checks each session, resolves merge conflicts, gives final commits; you push).
> **Order:** MAIN-0 → CHECKPOINT 0 → (A1, B1, C1, D1 in parallel) → CHECKPOINT 1 by the Integrator (owner demo) → (A2…D2) → CHECKPOINT 2 (two-phone test) → (A3…D3) → CHECKPOINT 3 (go live).
> Never start a session's next stage before its checkpoint, and only when **you** say so.
> **Git rule:** you make every commit, push and merge. Sessions stop with a 📌 COMMIT CHECKPOINT naming the folder; run the commands there, then reply `committed`.

## Any session
### RESUME
```
Resume work. Read CLAUDE.md, docs/claude-progressive.md, my context file (docs/context/context-<A|B|C|D>.md)
and the last 3 Log entries in docs/progress.md. Tell me in 5 lines: stage, done, left, blockers, next.
Then continue the next unfinished task.
```
### TRAP CHECK
```
Trap check: I want to <idea>. Run it against the traps in CLAUDE.md §6 and give me the ⚠️ verdict before any code.
```
### END OF SESSION
```
Wrap up: run my tests and type-check, append my entry to docs/progress.md (Log + Session board note),
then give me the final 📌 COMMIT CHECKPOINT for everything uncommitted. Don't run git write commands yourself.
```

## Main (folder D:\client-project-2, branch main)
### MAIN-0: Foundation
```
You are MAIN for ShelfLekha. Read CLAUDE.md, docs/claude-progressive.md and docs/PLAN.md fully
("⭐ Approved by the client" + "Click-through → real build: security rules" first).
The UI spec is the approved click-through at D:\client-project-2\clickthrough (read-only, not in git).
Do Stage 0 exactly as listed in claude-progressive.md "Stage 0 goals":
1) .gitignore + give me git init / first commit / remote commands (I run them). Update docs/context A–D to the click-through.
2) Add Vitest + @supabase/supabase-js; folder skeleton.
3) supabase/: schema (categories only, items with optional price codes, repair codes, sale line kinds
   stock/repair/spot/preorder, pre-orders advance → bought → delivered with soft delete, udhar, expenses by anyone),
   private schema for every cost/PIN/code/audit table, RLS default deny, checked functions (record_bill, void_bill,
   restock, reorder_done, edit_price, pay_udhar, preorder_bought, preorder_deliver, add_expense, reveal_cost,
   set_cost_pin, owner analytics incl. by kind and repairs by code), audit log triggers, SQL security tests.
4) Edge Functions send-code / manage-worker (Gmail SMTP port 465, CORS = APP_ORIGINS only); codes checked in SQL.
5) src/contracts + src/ports with mock mode (deterministic sample data, ~90 days of bills) and supabase mode.
6) Shared UI ported from clickthrough/src/ui.tsx + components/ (no demo controls): Sheet via portal, CategoryFilter,
   CustomerPicker, CostReveal (ⓘ + server PIN), PriceEditSheet, ExpenseSheet, SaleLineRow, StockBrowser, ReorderList.
7) App shell: login, owner email-code screen, role guard, owner tabs (Analytics · Stock · Repair · Customers · More)
   and worker tabs (Stock · Bill · Orders · Customers · My Day) with placeholder pages per session.
8) public/_headers (CSP, HSTS, nosniff, referrer, permissions) + .env.example (names only).
Remove prototype v1 (src/pages, src/data/seed.ts) once replaced. Never ask me for secrets in chat; tell me where
to paste them, when they're needed. 📌 checkpoint after each step.
Finish with: deploy steps, live verification, branch + worktree commands for A–D, and rewrite
docs/claude-progressive.md for Stage 1 (CHECKPOINT 1 is run by the Integrator). Then stop and wait.
```
## Integrator (merge session: folder D:\client-project-2, branch main)
### INTEGRATOR-START (start it when sessions A–D report Stage 1 done)
```
You are the INTEGRATOR for ShelfLekha. Read CLAUDE.md (§4 "Integrator"), docs/claude-progressive.md,
docs/progress.md and docs/context/context-A…D.md. You own no feature code. You never run git write commands:
I run every merge, commit and push. Then run CHECKPOINT <N> below.
```
### CHECKPOINT-N (Integrator, after a stage's sessions report done)
```
Run CHECKPOINT <N>. For each of A, B, C, D: check its "Done when" in docs/context, that every commit is pushed,
and that `git diff --name-only main...<branch>` touches only its owned paths (+ docs/progress.md).
Report each session as ✅ ready or ❌ not ready (with what's missing, and send that back to the session).
Simulate the merges, then give me merge commands ONE branch at a time (A → B → C → D). When a merge conflicts,
resolve the conflicted files yourself (keep every docs/progress.md entry; keep both sides' intent in code),
then run the full tests + type-check + build before giving me the 📌 commit command for that merge.
Small integration fixes only where a conflict or failing test needs them; bigger fixes go back to the owning session.
At the end, give me the final push command; I push. Then deploy and verify live, and run the stage checks from
docs/PLAN.md "Verification" (security checks at CHECKPOINT 2). Update docs/progress.md, rewrite
docs/claude-progressive.md for the next stage, 📌 docs checkpoint, and give me the commands to bring every
worktree up to date with main. Don't start the next stage.
```
### GO-LIVE (after CHECKPOINT 3)
```
Go-live check: production Supabase project (no test data), RLS + Security Advisor clean, secrets only in
Supabase/GitHub, headers grade A, owner email code works from the owner's phone, worker login works,
backup ran and restored once, both phones have the app installed. Give me the final checklist and what to hand
over to the owner (his login steps, lost-phone steps, how to add a worker, how to add repair codes and import stock).
```

## Session A: Counter (`docs/context/context-A.md`)
### A1: Worker screens on sample data
```
You are SESSION A (Counter) on branch feat/counter, folder D:\client-project-2-A (a git worktree, so work only here).
Read CLAUDE.md, docs/claude-progressive.md, docs/context/context-A.md and docs/PLAN.md ("⭐ Approved by the client"
+ "Click-through → real build: security rules") first. The UI spec is the click-through at D:\client-project-2\clickthrough
(read-only, not in git): copy its screens, flows and wording, not its data handling.
Do Stage 1 from your context file: Stock, Bill (stock + repair + on-spot lines), My Day (+ add expense). Mock mode only.
Done when: see "Done when" in context-A. Owned paths only. Tests: npx vitest run src/features/worker && npx tsc -b.
Never run git write commands: after each finished task give a 📌 COMMIT CHECKPOINT (Folder D:\client-project-2-A, Branch feat/counter)
and wait for "committed". End with the END OF SESSION routine.
```
### A2: Real database
```
SESSION A, Stage 2. Pull in main first (I'll run the commands you give me). Switch to VITE_DATA_MODE=supabase on the
test project, handle server errors in plain words, apply the owner's feedback listed in docs/claude-progressive.md.
Done when: see context-A Stage 2. Same rules: owned paths, 📌 checkpoints, END OF SESSION.
```
### A3: Polish
```
SESSION A, Stage 3: speed (search < 200 ms on 1,000 items), recent models, empty/error states, final copy.
Same rules.
```

## Session B: Owner insights (`docs/context/context-B.md`)
### B1: Owner screens on sample data
```
You are SESSION B (Owner insights) on branch feat/owner, folder D:\client-project-2-B (a git worktree, so work only here).
Read CLAUDE.md, docs/claude-progressive.md, docs/context/context-B.md and docs/PLAN.md ("⭐ Approved by the client"
+ "Click-through → real build: security rules") first. The UI spec is the click-through at D:\client-project-2\clickthrough
(read-only, not in git): copy its screens, flows and wording, not its data handling.
Do Stage 1 from your context file: Analytics (Day/Month/Year, split by kind, repairs by code), Workers, Ledger & expenses, Cost PIN, Activity, Devices. Mock mode only.
Done when: see "Done when" in context-B. Owned paths only. Tests: npx vitest run src/features/owner && npx tsc -b.
Never run git write commands: after each finished task give a 📌 COMMIT CHECKPOINT (Folder D:\client-project-2-B, Branch feat/owner)
and wait for "committed". End with the END OF SESSION routine.
```
### B2: Real database
```
SESSION B, Stage 2. Pull in main first. Switch to Supabase; Analytics refreshes live via Realtime; apply the owner's
feedback. Done when: see context-B Stage 2 (two-phone test, owner ports denied without a verified session). Same rules.
```
### B3: Polish
```
SESSION B, Stage 3: formatting, empty states for a brand-new shop, Day view < 1 s on a year of data. Same rules.
```

## Session C: Customers & orders (`docs/context/context-C.md`)
### C1: Customer and order screens on sample data
```
You are SESSION C (Customers & orders) on branch feat/customers, folder D:\client-project-2-C (a git worktree, so work only here).
Read CLAUDE.md, docs/claude-progressive.md, docs/context/context-C.md and docs/PLAN.md ("⭐ Approved by the client"
+ "Click-through → real build: security rules") first. The UI spec is the click-through at D:\client-project-2\clickthrough
(read-only, not in git): copy its screens, flows and wording, not its data handling.
Do Stage 1 from your context file: Orders (pre-orders Advance → Bought → Delivered, bargain, delete + Undo; reorder via shared ReorderList), worker Customers + Udhar, owner Customers + offers, Message templates, src/lib/whatsapp.ts. Mock mode only.
Done when: see "Done when" in context-C. Owned paths only. Tests: npx vitest run src/features/customers src/features/orders && npx tsc -b.
Never run git write commands: after each finished task give a 📌 COMMIT CHECKPOINT (Folder D:\client-project-2-C, Branch feat/customers)
and wait for "committed". End with the END OF SESSION routine.
```
### C2: Real database
```
SESSION C, Stage 2. Pull in main first. Switch to Supabase; apply the owner's feedback. Done when: see context-C Stage 2.
Same rules.
```
### C3: Polish
```
SESSION C, Stage 3: template preview, number validation, speed with 2,000 customers. Same rules.
```

## Session D: Stock-in & operations (`docs/context/context-D.md`)
### D1: Item and admin screens on sample data
```
You are SESSION D (Stock-in & operations) on branch feat/stockin, folder D:\client-project-2-D (a git worktree, so work only here).
Read CLAUDE.md, docs/claude-progressive.md, docs/context/context-D.md and docs/PLAN.md ("⭐ Approved by the client"
+ "Click-through → real build: security rules") first. The UI spec is the click-through at D:\client-project-2\clickthrough
(read-only, not in git): copy its screens, flows and wording, not its data handling.
Do Stage 1 from your context file: owner Stock (add item, import, restock, reorder Done/Delete), Repair codes, Categories, Shop settings. Mock mode only.
Done when: see "Done when" in context-D. Owned paths only. Tests: npx vitest run src/features/items src/features/admin && npx tsc -b.
Never run git write commands: after each finished task give a 📌 COMMIT CHECKPOINT (Folder D:\client-project-2-D, Branch feat/stockin)
and wait for "committed". End with the END OF SESSION routine.
```
### D2: Real database
```
SESSION D, Stage 2. Pull in main first. Switch to Supabase; apply the owner's feedback. Done when: see context-D Stage 2.
Same rules.
```
### D3: Go-live tasks
```
SESSION D, Stage 3: backup.yml (pg_dump → age-encrypted, 30 days), keepalive.yml, scripts/restore.md + one tested restore,
PWA icons (ask Main for vite-plugin-pwa, app files only), then import the owner's real Excel into production when I say so.
Done when: see context-D Stage 3. Same rules.
```
