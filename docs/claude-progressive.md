# claude-progressive.md: current stage

> Rewritten by Main **before every stage**; imported by CLAUDE.md. Only *what is true right now*. Keep under 80 lines.

## Now
- **Stage:** 2 (Real database). Sessions **A, B, C, D** switch their screens to the Supabase **test** project, in their worktrees, started and checked by the **Integrator**. Main changes shared code only on request.
- **Stage 1 is merged** (CHECKPOINT 1, `0a7c863`). Live demo: https://shelflekha.pages.dev (still mock until CHECKPOINT 2).
- **UI spec:** the click-through at `D:\client-project-2\clickthrough`; data rules: PLAN.md "Click-through → real build: security rules".
- **Databases:** Supabase **test** project `ammtcatcdsboyqvidsmx` (schema + Stage 2 migration applied; `supabase/tests/security.sql` passes there). The real project is made at go-live. Never test anywhere else (T7).
- **Email codes are at go-live** (`docs/email-setup.md`). On the test project, Main runs `supabase/dev/test-accounts.sql` instead: it links the test logins (`owner`, `aman`, `ravi`), sets cost PIN `1234`, and verifies the owner's test browsers. Not testable before go-live: Add worker, Set/Change/Forgot PIN, the owner's code screen on a real project.

## Running a worktree in Supabase mode
- `.env` in the worktree (the user makes it; never in chat or git): `VITE_DATA_MODE=supabase`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (the test project's public values). No database URL or other secret in worktrees.
- Unit tests always run on the mock (`vite.config.ts` pins `VITE_DATA_MODE=mock` for Vitest), so they stay deterministic.
- The test project starts empty: add items, codes and repair codes through the owner's Stock and Repair screens (or a CSV/.xlsx import). Test data stays on the test project.

## Contract changes for Stage 2 (Main, done; frozen again)
- `preorders.undoBought(id)`, `preorders.undoDeliver(id)`, `udhar.undoPayment(paymentId)` (`udhar.pay` → `{ paymentId }`, `UdharPayment.id`), `stock.undoRestock(purchaseId)` (`stock.restock` → `{ purchaseId }`). Rule on the server: the same user within 10 minutes, or the owner; restock undo is owner-only and refused once that stock is sold. All logged.
- `repairs.save({ cost: null })` keeps the old cost when editing.
- `src/lib/xlsx.ts`: `readXlsx(bytes)` reads an .xlsx's first sheet into the same rows as CSV (no web workers, so the CSP holds). Package `fflate` 0.8.3.

## Stage 2 goals (details and "Done when" in docs/context/context-<A|B|C|D>.md)
- **All:** run on the test project; show server refusals in plain words (`errorText`); screens refresh on their own (`live.subscribe`) when another phone changes data; no request returns cost fields to a worker (check the network tab).
- **A Counter:** bills through `bills.record`, Undo through `bills.void`.
- **B Owner insights:** Analytics, worker profiles and Ledger update live from a worker's bill (two-phone test).
- **C Customers & orders:** Undo after Mark bought, Delivered and Take payment.
- **D Stock-in & operations:** Undo after Restock; repair edit without cost; `.xlsx` import.

## CHECKPOINT 2 (run by the Integrator)
- Every "Done when"; tests + `npx tsc -b` green; owned paths only. Merge A → B → C → D.
- Deploy against the test project: Cloudflare env `VITE_DATA_MODE=supabase`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`; milestone push of `main` and `release`.
- **Two-phone test** on the live site (worker bills `OA` ₹650 → owner's Analytics and the worker profile add ₹650 / ₹150 profit without a refresh) and the security checks in PLAN.md "Verification" that don't need email; Supabase Security Advisor clean; `npm audit` clean.

## Temporary rules for this stage
- Test project only; no session reads or writes the database except through the app's ports. SQL changes go through Main.
- 📌 checkpoint after every finished task, to the Integrator; the user does every git write.
- **Push only at milestones (user's choice):** checkpoints give `git add` + `git commit`; `git push` and `git push origin main:release` only at CHECKPOINT 2.

## Decided by the owner (Stage 2)
- Sold below minimum price: allowed, flagged red. Bill undo: same worker within 10 minutes, then owner only. No udhar limit. Undo buttons added (above). `.xlsx` import: yes.

## Worktree folders
| Session | Folder | Branch |
|---|---|---|
| Main / Integrator | `D:\client-project-2` | `main` |
| A: Counter | `D:\client-project-2-A` | `feat/counter` |
| B: Owner insights | `D:\client-project-2-B` | `feat/owner` |
| C: Customers & orders | `D:\client-project-2-C` | `feat/customers` |
| D: Stock-in & operations | `D:\client-project-2-D` | `feat/stockin` |
