# progress.md: build log

> **Append-only.** Every session adds entries at the end of the right section; never edit or delete earlier entries.
> At merges, keep every entry from both sides.

## Stages
| Stage | Goal | Checkpoint | Status |
|---|---|---|---|
| 0 Foundation | Schema + RLS + checked functions, contracts + ports, shared UI, shell, owner email code, deploy | CHECKPOINT 0 | done 15 Dec 2026 (email codes at go-live) |
| 1 Screens on sample data | All owner and worker screens working in mock mode, phone-first | CHECKPOINT 1 = owner demo on his phone | — |
| 2 Real database | Switch to the test Supabase project, apply the owner's changes, security checks | CHECKPOINT 2 = two-phone test | — |
| 3 Go live | Real stock import, encrypted backups, PWA install, production project | CHECKPOINT 3 = go live | — |

## Session board
| Session | Stage | Status | Last commit | Waiting on |
|---|---|---|---|---|
| Main | 0 | done; handles contract change requests | c97cb4c | D's 2 requests; Stage 2 stage file |
| A: Counter | 1 | done, merged | 3b4a74e | owner feedback → Stage 2 |
| B: Owner insights | 1 | done, merged | d3d13eb | owner feedback → Stage 2 |
| C: Customers & orders | 2 | Stage 2 done (test project checked) | bc44501 | Integrator: CHECKPOINT 2 merge |
| D: Stock-in & operations | 1 | done, merged | 0f34f48 | owner feedback → Stage 2; Main on its requests |
| Integrator (merges) | 1 | CHECKPOINT 1 merged | e6fe33c | user: milestone push + owner demo |

## User setup checklist
- [ ] Private GitHub repo created; 2-Step Verification on GitHub
- [ ] Supabase **test** project created (2FA on the Supabase account); URL + anon key in `.env`
- [ ] Cloudflare account (2FA on); Pages project connected to the GitHub repo (build `npm run build`, output `dist`)
- [ ] Dedicated sending Gmail (e.g. `shelflekha.codes@gmail.com`): 2-Step Verification on → App Password → saved in Supabase secrets
- [ ] Owner's personal Gmail has Google 2-Step Verification on
- [ ] (Stage 3) Supabase **production** project; backup encryption key made and kept offline
- [ ] (Stage 3) Owner's stock list in the Excel template

## Log
<!-- One entry per session per stage:
### YYYY-MM-DD · <Session> · Stage <n>
- Done: …
- Commits: <hash> <message>
- Tests: <command> → <result>
- Notes for others: …
-->
### 2026-11-13 · Main · Planning
- Done: plan approved (`docs/PLAN.md`); control docs created (CLAUDE.md, claude-progressive, progress, prompts, context A–D); artifacts saved in `docs/artifacts/`.
- Commits: none yet (repo not initialised).

### 2026-11-23 · Main · Stage 0 (step 1–2)
- Done: git baseline (click-through kept out of git, read from `D:\client-project-2\clickthrough`); `docs/context/context-A…D.md` rewritten to the approved click-through (no Today tab, no types, Bill with stock/repair/on-spot, Repair tab, new pre-order flow, worker expenses); PLAN.md gained "Click-through → real build: security rules" + `price_codes.price`, and its old sections (data model, screens, types, Today, Sell, Ready step, verification) were rewritten to the click-through; prompts.md (MAIN-0, A1–D1, B2, GO-LIVE), CLAUDE.md mission and README updated. `docs/artifacts/` left as historical.
- Ownership of approved screens: A = worker Stock, Bill, My Day · B = Analytics, Workers, Ledger, Cost PIN, Activity, Devices · C = Orders, Customers (worker + owner), Templates, whatsapp.ts · D = owner Stock, Repair, Categories, Shop settings, ops. Shared sheets used by 2+ sessions (StockBrowser, ItemPicker, CustomerPicker, CostReveal, PriceEdit, Expense, SaleLineRow, ReorderList, AddReorder, NewPreorder) are Main's in `src/components`.
- Commits: 1af9988 chore: baseline - ShelfLekha docs and prototype v1

### 2026-11-23 · Main · Stage 0 (step 3: deps, contracts, mock ports)
- Done:
  - packages pinned exactly; Vite 7, Vitest 5, React Router 7 (v6 had an advisory), `@supabase/supabase-js`, Testing Library + jsdom; `npm audit` → 0 vulnerabilities;
  - prototype v1 deleted;
  - `src/contracts` (models + `Ports` interface): no cost fields outside the owner-only types;
  - `src/lib` (format, logic, csv, whatsapp starter for C);
  - `src/ports` (`api`, `useData`, mock server with sample data that enforces the server rules).
- Tests: `npx vitest run` → 23 passed; `npx tsc -b` → clean. `npm run build` needs the app shell (step 5).
- Notes for others: owner calls need a verified session even in mock mode. Mock login: any password; email code `K7P-4QX-9MZ`; cost PIN `1234`.

### 2026-11-23 · Main · Stage 0 (step 5: shared UI + app shell)
- Done:
  - **Shared UI** (`src/components`), ported from the click-through with no demo controls:
    - `ui.tsx` (the kit, plus `Loading`); `state.tsx` (session, dark mode, Hide amounts, toasts with Undo; `useApp`, `useSession`, `errorText`);
    - `CostReveal` (PIN checked by `cost.reveal`; the cost is not in the page before it; hides after the set seconds, on tap, on unmount or when the app goes to the background);
    - `CustomerPicker` + `NewCustomerSheet`, `ExpenseSheet`, `PriceEditSheet` + `lastEdit`, `SaleLineRow` (profit only for owner lines);
    - `StockBrowser` + `ItemPickerSheet`; `ReorderList` + `AddReorderSheet` + `NewPreorderSheet`.
  - **App shell** (`src/app`): login; owner email-code step; role guard (worker only `/w/*`, owner only `/o/*`, owner needs a verified device); owner and worker tab bars + desktop sidebar; More menu with sub-pages at `/o/more/<slug>`.
  - **Placeholder pages** in each session's folder; Session A keeps the Log out button on My Day.
  - Inter is self-hosted (`@fontsource-variable/inter`), so the CSP needs no Google Fonts; the flat icon replaces the gradient one.
- Tests: `npx vitest run` → 26 passed; `npx tsc -b` clean; `npm run build` OK. Checked in the browser at 375px: owner login + code, More, a sub-page, dark mode.
- Notes for others:
  - pages get data with `useData(() => api.x.y())` from `src/ports` and show `<Loading error={…} />` until it arrives;
  - show port errors with `errorText(e)`;
  - `CustomerPicker` works with `Customer` objects, not ids;
  - `StockBrowser` has no "Recent" chips yet; Session A asks for them in Stage 3.

### 2026-11-23 · Main · Stage 0 (step 6: SQL + Supabase ports)
- Done:
  - `supabase/schema.sql`: every table from PLAN "Data model"; costs, PIN, codes, devices and the audit log in `private`; one `codes` registry so stock and repair codes can't clash; configuration rows only (categories, phone models, templates, settings). No shop data.
  - `supabase/functions.sql`: ~60 checked `security definer` functions. Each one checks the caller (active profile, live session; owner = verified device), takes user and time from the login and validates every number. Audit triggers on cost and account changes; the audit log is append-only even for the database owner.
  - `supabase/policies.sql`: default deny. No direct table access for `anon`/`authenticated` (Supabase's default grants are revoked). `private` is closed. Functions are executable by signed-in users only; `issue_login_code` and `add_worker_profile` only by the service role. Realtime only on `shop_events`, a timestamp row with no data.
  - `supabase/tests/security.sql`: one rolled-back transaction covering a logged-out visitor, a worker, an owner without the code, a verified owner, a lost phone and a disabled worker, plus a run of every owner flow.
  - `src/ports/supabase`: the same `Ports`, implemented with RPC and Edge Function calls; `VITE_DATA_MODE=supabase` selects it. A supabase build contains no mock data.
- Design changes:
  - wrong PINs and codes return `{error}` instead of raising, so the try counter is committed and the lockout works;
  - the `verify-code` Edge Function is replaced by SQL `verify_login_code`, because the code check needs no secrets;
  - contract `auth.verifyCode(code, purpose)` → `auth.verifyLogin(code)`; PIN and worker codes are checked by the call that uses them.
- Tests:
  - `npx vitest run` → 26 passed; `npx tsc -b` clean;
  - SQL ran on PGlite 0.3.15 (real Postgres in WASM) with a stub of Supabase's auth schema and default grants: schema → functions → policies → security.sql all pass, and injected failures are caught. Still to do: run it on the real test project.

### 2026-11-23 · Main · Stage 0 (step 7: Edge Functions, headers, env)
- Done:
  - `supabase/functions/_shared/http.ts`: CORS answers only `APP_ORIGINS`, and any other Origin gets 403. Checks the caller's login (`getUser`) and returns plain error messages; never logs tokens, codes or personal data.
  - `send-code`: the database makes and hashes the code (`issue_login_code`, service role only); this function only emails it through Gmail SMTP 465 (nodemailer 6.10.1) with the device and time, and returns the masked address.
  - `manage-worker`: create = owner + email code checked in SQL (`prepare_worker`) → Auth user → profile, deleting the user again if the profile fails; reset = `worker_password_reset` (owner check, ends sessions, logs it) → new password.
  - `public/_headers`: strict CSP (self only plus the Supabase host, `frame-ancestors 'none'`, no inline), HSTS, nosniff, DENY framing, referrer and permissions policies, immutable assets. `SUPABASE_HOST` is filled in once the test project exists.
  - `.env.example`: names only.
- Tests: the production build was served locally with these headers; the app logs in and runs with no console errors, and an injected inline script and an outside script were both blocked by the CSP.
- Notes for others (B, D): `style-src 'self'` means no `<style>` tags and no libraries that inject them; React `style={…}` props are fine.

### 2026-11-23 · Main · Stage 0 (step 8a: test project)
- Done:
  - the user created the Supabase **test** project (`ammtcatcdsboyqvidsmx`, Mumbai); `.env` filled (values never shown; checked by shape: anon JWT role = anon, same project);
  - the empty project was checked first (Postgres 17, 0 public tables), then schema → functions → policies applied;
  - CSP `connect-src` set to the test project's host;
  - `supabase/setup-owner.sql` added (the one-time owner link, reused at go-live).
- Tests:
  - `supabase/tests/security.sql` on the real test project → **ALL SECURITY CHECKS PASSED**; afterwards 0 users, profiles, items, sales and log rows (rolled back);
  - live REST API with only the anon key: every table → 401 permission denied; functions → permission denied; `private` schema → 406 not exposed.

### 2026-12-15 · Main · Stage 0 (decision: email setup at go-live)
- User's decisions:
  - the current Supabase project stays the **test** project;
  - the real project is created later, after the app is built;
  - the Gmail SMTP setup and the live test of the email codes happen at go-live.
- Done: `docs/email-setup.md` (sending Gmail + App Password, Supabase secrets, owner account, deploy commands, the test list, troubleshooting). `claude-progressive.md` updated: CHECKPOINT 0 = deploy in mock mode with headers checked.
- Notes for others: owner-only and worker-account flows can't be used on a real project until the email setup is done; build and demo in mock mode (code `K7P-4QX-9MZ`).

### 2026-12-15 · Main · Stage 0 (deploy method)
- User's decision: Cloudflare Pages **connected to GitHub**, with production branch **`release`** and preview builds off. Pushing `main` never deploys; a milestone deploy = `git push origin main:release`. Steps in `docs/deploy.md`. (Wrangler's broad login, which includes Billing Write, is not used.)

### 2026-12-15 · Main · Stage 0 (first deploy)
- Live: **https://shelflekha.pages.dev** (Cloudflare Pages from GitHub, production branch `release` = `d94226d`, mock mode).
- Checked live:
  - all security headers present (CSP, HSTS, nosniff, DENY, referrer, permissions, COOP);
  - no inline scripts; the CSP blocked an injected inline and an outside script on the real site;
  - no service/secret key in the bundle; assets immutable; SPA routes work;
  - phone width: login → email-code step → owner tabs → More, with no console errors;
  - only `shelflekha-dark` in localStorage.
- Fix: Cloudflare adds `Access-Control-Allow-Origin: *` by default; `public/_headers` now detaches it (`! Access-Control-Allow-Origin`). Live after the next `release` push.

### 2026-12-15 · Main · Stage 0 done (CHECKPOINT 0)
- The CORS fix is live: no `Access-Control-Allow-Origin` on the page, assets or routes; CSP still present. `release` = `main` = `c97cb4c`.
- CHECKPOINT 0:
  - ✅ schema, RLS (default deny), checked functions, audit, security tests (pass on PGlite and the test project);
  - ✅ contracts + ports (mock + supabase);
  - ✅ shared UI + shell + role guard;
  - ✅ deploy live with headers checked;
  - ⏸ owner email-code login → go-live (user's decision; `docs/email-setup.md`).
  - **Contracts frozen.**
- Handover: `claude-progressive.md` rewritten for Stage 1 (sessions A–D, mock mode, CHECKPOINT 1 run by the Integrator).
- Tests: `npx vitest run` → 26 passed; `npx tsc -b` clean; `npm run build` OK.

### 2026-12-16 · A (Counter) · Stage 1 screens
- `src/features/worker`: Stock (StockBrowser; Out rows get Add to reorder + Pre-order), Bill (one code box for `OA`/`F1`, Stock / Repair / On-spot, qty capped at stock, Cash / UPI / Udhar, Save → `bills.record`, toast with Undo → `bills.void`), My Day (totals, cash/UPI/udhar split, my bills, my expenses + Add expense, Log out).
- No cost/min/profit on any worker screen; the only cost is the on-spot CP the worker types, on that unsaved line. Default price = `PriceCode.price` / `Item.price`.
- New in the folder: `BillSheets.tsx` (repair picker, on-spot sheet), `day.ts` (`dayTotals`, pure), `worker.test.tsx`.
- Checked at 375px, light and dark, in mock mode: mixed bill saved, Undo restores, Out filter actions.
- Tests: `npx vitest run src/features/worker` → 6 passed; full `npx vitest run` → 32 passed; `npx tsc -b` clean. No contract change requests.

### 2026-12-16 · Session B · Stage 1 (Owner insights)
- Done (`src/features/owner/**`): Analytics (Day/Month/Year, ‹ › + date/month picker, category chips, Sales/Profit/Expenses/Net with ▲▼ vs the same span, bills + cash/UPI/udhar, Stock/Repair/On-spot/Pre-order split, bars by hour/day/month with tap-to-drill, Day: everything sold with below-min rows red + expenses + udhar given/collected, Repairs by code, Top items, By category, Export CSV via `toCsv`); Workers (list with this month's sales, Add worker with name + password ≥ 10 + email code, profile Today/7/30 days with "N below minimum" and sales by day, Reset password, Disable/Enable); Ledger & expenses (last 7 days, Sale/Repair/On-spot/Pre-order/Bill labels, Expense with who, Udhar paid, Advance, in/out per day, delivered pre-order shows only the balance); Cost PIN (status, Set/Change/Forgot each with email code, show for 5/10/30 s); Activity log with filters; Devices (log out one / all others).
- Data only through ports (`owner.period`, `workers.*`, `cost.*`, `audit.list`, `devices.*`, `shop.saveSettings` for pinSeconds); no cost is loaded outside `CostReveal`'s flow (owner period data carries line cost/min by contract, used for profit only).
- Checked in the browser at 375px, light and dark: day totals = sum of listed lines, Month bar → that day, Year = 12 bars, Hide amounts blurs every ₹, Change PIN logs to Activity, device log-out works; no console errors.
- Tests: `npx vitest run src/features/owner` → 11 passed; full `npx vitest run` → 37 passed; `npx tsc -b` clean.
- Notes for Main: the mock `cost.setPin/changePin/resetPin` don't call `changed()`, so the PIN page reloads itself after saving. Sample bills for today are stamped just before "now", so before 9 am they sit outside the 9a–8p hour chart.

### 2026-12-16 · Session B · End of Stage 1 session
- Committed `fefec1c` on `feat/owner` (not pushed; push at the milestone).
- Session board (for the Integrator to update; table left as is to avoid merge conflicts): **B: Owner insights · Stage 1 · done · fefec1c · waiting on CHECKPOINT 1 merge**.
- Stage 2 starting point: Analytics/Workers/Ledger use `owner.period` and already refresh via `useData` (`live.subscribe`).

### 2026-12-16 · C · Stage 1 (Customers & orders)
- Orders (`/w/orders`): Pre-orders | Reorder (shared `ReorderList`). Pre-order cards Advance → Bought (cost price) → Delivered (final price ≥ advance, Cash / UPI / Udhar); Tell customer (editable WhatsApp), Call, Bargain (`PriceEditSheet`), × delete with 5 s Undo (`restore`); Delivered (n) folded.
- Worker Customers (`/w/customers`): All (server search, max 30) + add | Udhar (n): total card, Take payment (Full chip, Cash / UPI), Remind, Edit amount, history sheet; entries leave at ₹0.
- Owner Customers (`/o/customers`): search, filters All / Today / This week / Bought item (category) / Udhar / Offers OK; Select all → Send offer (one per screen, skips no "offers OK", never auto-sends), Add to list, Export .vcf, Copy numbers; customer sheet with Call, WhatsApp, udhar cards, pre-orders, Bought by day.
- Templates (`/o/more/templates`). `src/lib/whatsapp.ts`: `waLink`/`telLink` accept spaces, dashes and a typed +91; `toVcf` added.
- Not built (no port): Undo after Mark bought, Delivered and udhar payments (the click-through had them). Not requested; raise for Stage 2 if the owner wants them.
- Tests: `npx vitest run src/features/customers src/features/orders` → 11 passed; full `npx vitest run` → 37 passed; `npx tsc -b` clean. Checked at 375px, light and dark, no console errors.

### 2026-12-16 · D · Stage 1 screens (mock)
- Owner Stock (`/o/stock`): Add item (Simple / With codes, category remembered, codes checked against stock + repair codes), Import (CSV preview with row errors → `stock.importItems`, template download), item sheet (fits, prices, codes, `CostReveal`, low alert Save / Apply to category, Restock, Add to reorder), Restock, Reorder Done / Delete / "Add as a new item".
- Repair (`/o/repair`): search, `CostReveal` per code, "Done N times this month", add / edit / delete with Undo.
- Categories (add, hide / show) and Shop settings (name, supplier WhatsApp, default low-stock).
- Checked at 375px light + dark in mock mode: a 20-row CSV flagged its bad row and imported 19.
- Tests: `npx vitest run src/features/items src/features/admin` → 6 passed; `npx tsc -b` clean.

### 2026-12-16 · Integrator · CHECKPOINT 1 (Stage 1 merged)
- Sessions: A ✅ B ✅ C ✅ D ✅. Each branch was clean, committed, touched only its owned paths (+ `docs/progress.md`), and passed its full tests + `npx tsc -b` in its worktree (A 32, B 37, C 37, D 32).
- Merged into `main` in order: A `9b9cd7c`, B `8e2bd3e`, C `42fea42`, D `e6fe33c`. Only `docs/progress.md` conflicted (appended entries); every entry from both sides kept. No code conflicts, no integration fixes.
- After all merges: `npx vitest run` → 60 passed; `npx tsc -b` clean; `npm run build` OK.
- Clicked through at 375px in mock mode: worker Stock, Bill, Orders, Customers, My Day, Log out; worker sent away from `/o/*`; owner login + email code → Analytics, Stock, Repair, Customers, More and all 8 More pages. No console errors.
- Open for Main: D's two contract change requests (below). Noted, not requested: Undo after Mark bought / Delivered / udhar payment (C) and after Restock (D) needs new functions; the Repair page's "Done N times" counts come from `owner.period` (carries line costs, never shown), and a counts-only call would be cleaner.
- For the owner demo (decide at Stage 2): the three pending decisions in `claude-progressive.md`, plus whether he wants the missing Undo buttons and `.xlsx` import.
- Milestone: the user pushed `main` and `release` (`0a7c863`); the live site serves the merged build, CSP present, no `Access-Control-Allow-Origin`.

### 2026-12-16 · Integrator · User's decisions for Stage 2
- Sold below minimum price → allowed; red in Analytics and "N below minimum" in the worker profile (as built).
- Worker undoes a saved bill → the same worker within 10 minutes, then owner only (as built).
- Udhar limit per customer → none.
- Undo after pre-order "Mark bought", pre-order "Delivered", udhar "Take payment" and owner "Restock" → **add them** (the click-through has them): each through a new checked function, same worker or owner, within 10 minutes, written to the audit log.
- `.xlsx` import → **yes** (D's request below).
- For Main: these need contract changes (4 undo functions + ports + mock; `repairs.save` optional cost; an `.xlsx` package) before the Stage 2 file is written.

### 2026-12-16 · Main · Stage 2 contract changes
- Done:
  - **Undo** (user's decision): `undo_preorder_bought`, `undo_preorder_deliver`, `undo_udhar_payment`, `undo_restock`.
    - Rule: the same user within 10 minutes, or the verified owner (`private.may_undo`); restock undo is owner-only and refused once that stock is sold.
    - All four write to the audit log. Delivery undo voids the sale, removes its udhar and puts back a price bargained at delivery.
    - New columns: `preorders.bought_by/bought_at`, `private.purchases.old_cost/undone_at`. `pay_udhar` and `restock` now return the new id.
  - `save_repair_code` / `repairs.save`: cost optional when editing (null = keep).
  - `.xlsx`: `src/lib/xlsx.ts` `readXlsx` with `fflate` 0.8.3, pinned, sync unzip only. `read-excel-file` and `xlsx` were rejected: the first starts blob: web workers the CSP blocks, the second has known vulnerabilities.
  - Contracts, mock and supabase ports updated; feature code is unchanged (it only awaits these calls).
  - SQL is re-runnable (`drop function if exists` for the two changed return types, `create or replace trigger`, guarded policy and publication); `supabase/migrations/2026-12-16-stage2-undo.sql` for databases made from the Stage 0 schema.
  - `supabase/dev/test-accounts.sql` (TEST PROJECT ONLY): links test logins, sets PIN 1234, verifies the owner's test browsers, standing in for email codes until go-live.
  - `vite.config.ts`: Vitest pinned to mock mode, so a worktree's supabase `.env` can't send unit tests to the database.
  - `claude-progressive.md` rewritten for Stage 2; C and D context files list their Stage 2 additions.
- Tests:
  - `npx vitest run` → 66 passed, also with `VITE_DATA_MODE=supabase` set;
  - `npx tsc -b` clean; `npm run build` OK; `npm audit` → 0;
  - SQL on PGlite: schema → functions → policies → functions + policies again → security.sql pass, with injected failures caught;
  - **test project**: migration → functions → policies → security.sql → ALL SECURITY CHECKS PASSED, then 0 rows left.
- Notes for others: `src/features/orders/preorders.test.tsx` (C) failed once in ~25 full parallel runs and passed 10/10 alone. It's timing under load (`findBy…` waits 1 s; a toast it reads disappears after a few seconds); for C to make robust.
- Contract change requests from D: `repairs.save` optional cost → done; `.xlsx` → done with `readXlsx` (no new package for D).

### 2026-12-16 · Main · test-accounts guard (Integrator's review)
- `supabase/dev/test-accounts.sql` now **fails closed**: one transaction whose first statement refuses unless `private.test_project_marker` exists (created only by `supabase/dev/mark-test-project.sql`, run once on the test project) **and** no owner email is set. An owner-email check alone would fail open on a new real project before `setup-owner.sql`.
- Tested on PGlite: no marker → refused, nothing written; marker + owner email → refused, nothing written; marker only → runs. The test project is now marked (still 0 rows).

### 2026-12-16 · Main · owner test logins verified + code-send fallback
- `supabase/dev/test-accounts.sql` re-run on the test project → 5 owner browsers verified (D on :5175, plus B and C sessions).
- Fix (`src/app/Login.tsx`, `src/ports/supabase/index.ts`): if sending the code fails (send-code isn't deployed until go-live), the owner no longer stays on the name/password form with "Something went wrong". He goes on to the code screen, which says "Couldn't send the code. Try again in a minute." Refusals from the function itself (e.g. "Wait a minute…") still show as they are. Test added in `src/app/App.test.tsx`.
- Reload after verification: `auth.current()` → the saved Supabase session → `me().verified` → owner tabs. Refreshes keep the same session id.

### 2026-12-16 · Main · fix: writes failed through the API ("UPDATE requires a WHERE clause")
- Cause: Supabase's API connections run pg-safeupdate, which rejects UPDATE/DELETE without WHERE. Four one-row updates had none: `private.touch()` (`shop_events`, so nearly every write failed), the two `cost_pin` updates in `reveal_cost`, and `save_settings`. `security.sql` runs over a direct connection, which never loads safeupdate.
- Fix: `where id` on all four (each table's one-row key); re-applied `functions.sql` to the test project.
- So it can't hide again: `supabase/tests/safeupdate.test.ts` (Vitest) fails on any UPDATE/DELETE without WHERE in `functions.sql` / `policies.sql`. It flags all four in the old committed file. Supabase doesn't allow `load 'safeupdate'` on a direct connection, so it can't run inside `security.sql`.
- `security.sql` is now self-contained (its own ids, names, phones, codes `X…`; the existing owner is set aside inside the transaction; before/after counts), so it runs on a test project that has data. Test project: ALL SECURITY CHECKS PASSED, row counts identical before and after.
- Plain errors: the supabase port's `plainDbError` shows our refusals (P0001) as written; any other database error becomes "Something went wrong. Try again." (or "Please log in again." for 42501/PGRST3xx), and only the code goes to the console. Test: `src/ports/supabase/errors.test.ts`.
- Owner browsers verified on the test project: 5.
- Tests: `npx vitest run` → 71 passed; `npx tsc -b` clean; build OK.

### 2026-12-16 · A (Counter) · Stage 2 on the test project
- Logged in as `aman` (supabase mode). Found the WHERE-less UPDATE blocker (see Contract change requests); Main fixed it on the server.
- After the fix:
  - `OA` ₹650 + `F1` ₹900 saved through `record_bill` (₹1,550, `OA` 10 → 9);
  - an on-spot bill saved, and an Undo bill through `void_bill` (204), removed from My Day;
  - screens reloaded on their own after each write (`live.subscribe`).
- Server refusals arrive in plain words: "Only 9 of OA left", "Pick a customer for udhar", "Only the owner can do this" (worker calling `owner.period`). The Bill screen shows them through `errorText`.
- Responses checked (`list_items`, `list_repairs`, `record_bill`, `void_bill`, `my_day`, `get_settings`): none carries `cost`, `min` or `profit`, not even the on-spot CP.
- Code: only "1 item" vs "items" on My Day. No other worker change was needed for Stage 2.
- Not checked here: the owner's Analytics showing the bill within seconds (needs an owner browser; CHECKPOINT 2 two-phone test).
- Test data left on the test project: Aman's on-spot ₹300 bill and the `OA` + `F1` ₹1,550 bill.
- Tests: `npx vitest run src/features/worker` → 6 passed; `npx tsc -b` clean.

### 2026-12-16 · Session B · Stage 2 (read-only check on the test project)
- Owner browser (localhost:5174) verified and all owner screens load on the empty test project with no code changes: Analytics Day/Month/Year (₹0 tiles, Year = 12 bars, "Nothing sold on this day", "No repairs in this period"), Workers (Aman, Ravi, 0 bills; profile "No sales in this period"), Ledger ("Nothing in the last 7 days"), Cost PIN ("on", 4-digit), Activity (logins listed), Devices.
- On hold until Main's `touch()` fix is live: the two-phone test and the wrong-PIN / lock test (writes fail with "UPDATE requires a WHERE clause").
- Notes for Main: device names show the raw user-agent (`private.device()`), so Devices/Activity rows read "Mozilla/5.0 (Windows NT…"; a short "Chrome on Windows" would read better. `StatTile` shows a green "▲ 0%" when both values are 0.

### 2026-12-16 · Session B · Stage 2 (worker refused owner calls)
- Signed in as aman on the test project (127.0.0.1:5174): `owner.period`, `workers.list`, `audit.list`, `devices.list`, `cost.pinLength`, `customers.list`, `cost.reveal` all refused with "Only the owner can do this".

### 2026-12-16 · Session B · Stage 2 done (owner insights on the test project)
- Test data added through the owner screens: item "Test armor cover" with code **OA** (price ₹650, cost ₹500, min ₹550, qty 10) and repair code **F1** "Folder change (test)" (cost ₹300).
- **Two-phone test passed** (owner at localhost:5174, worker aman at 127.0.0.1:5174, separate logins): aman billed OA ₹650 cash → the open owner Analytics (Day) went ₹6,650 → ₹7,300 sales, ₹2,200 → ₹2,350 profit, 3 → 4 bills, and Aman's open profile (Today) moved the same, both without a reload (Realtime via `live.subscribe`). Bills from other sessions also appeared live.
- Ledger live: a worker expense (₹10, "Tea (Stage 2 test)") appeared with "· Aman" without a reload; a delivered pre-order shows "balance after advance" and its advance on its own line.
- Worker refused every owner call in plain words ("Only the owner can do this"); the worker's items / repairs / my day responses contain no cost, min or profit fields.
- Cost PIN: wrong PIN refused ("Wrong PIN · N tries left"), the 5th locks it ("Locked for 5 minutes"), the right PIN is refused while locked, and all 5 tries are logged red in Activity → PIN.
- Not testable before go-live (no email codes): Add worker, Set/Change/Forgot PIN.
- No code changes were needed in `src/features/owner`. Tests: `npx vitest run src/features/owner` → 11 passed; `npx tsc -b` clean.
- Note for Main (minor): server text "1 tries left" → "1 try left".
### 2026-12-16 · C · Stage 2 (C2: real database)
- Undo toasts after Mark bought (`undoBought`), Delivered (`undoDeliver`) and Take payment (`undoPayment(paymentId)`); server refusals shown with `errorText`. Commit `bc44501`.
- Flaky `preorders.test.tsx` fixed: after an Undo the card is replaced (open ↔ delivered list), and the test waited on the old one. It now re-finds the card each try and asserts on lasting screen/data state, not toasts (async timeout 4 s). 68/68 in 4 parallel full runs.
- Test project (`localhost:5176`, worker aman → owner):
  - ✅ worker sent away from `/o/customers`; `owner_customers` checks `private.owner_()`; worker RPCs (`list_preorders`, `udhar_json`, `search_customers`) carry no cost/min;
  - ✅ customer → pre-order ₹5,000 / ₹1,000 → bought (₹3,500) → Undo → bought → delivered ₹4,800 on udhar → Undo → delivered again; payment ₹800 → Undo; udhar ₹3,800 → ₹3,700;
  - ✅ owner Activity shows the udhar edit and each Undo; Ledger shows the ₹1,000 advance and ₹3,800 "Pre-order · udhar"; Analytics Pre-order ₹4,800, profit ₹1,300; owner Customers shows Udhar ₹3,700.
- Found on the way: `private.touch()` UPDATE without WHERE broke every write (fixed by Main on the server).
- Tests: `npx vitest run src/features/customers src/features/orders` → 13 passed; `npx tsc -b` clean.
### 2026-12-16 · D · Stage 2 code (tests on mock)
- Restock toast has Undo (`stock.undoRestock(purchaseId)`); repair edit sends `cost: null` when the cost is left blank; Import takes `.xlsx` (`readXlsx`) and `.csv`.
- Tests: `npx vitest run src/features/items src/features/admin` → 8 passed; `npx tsc -b` clean.
- Live checks on the test project not run yet: the worktree `.env` still has `VITE_DATA_MODE=mock`.

### 2026-12-16 · D · Stage 2 live checks on the test project
- Owner at `localhost:5175`, aman at `127.0.0.1:5175` (separate logins), both on the test project.
- ✅ Worker can't open `/o/stock`: the guard sends him to `/w/stock`; `owner.period`, `cost.reveal`, `audit.list`, `workers.list` and `customers.list` refused by the database ("Only the owner can do this"); his catalog has no `cost`/`min`.
- ✅ Reorder Done qty 10 → "In stock 10" on the owner's and aman's screens without a reload.
- ✅ New category "Smart watches" showed in aman's filters without a reload.
- ✅ Disabled aman → his next calls refused ("Please log in again"); re-enabled afterwards (he must log in again).
- ✅ Restock +10 → toast Undo → back to 10 on both screens. ✅ `.xlsx` import: 3 rows in (coded item DXA/DXB), bad qty row flagged and skipped. ✅ Repair D9 renamed with the cost blank: cost stays ₹300. ✅ Server refuses a clashing code in plain words ("F1 is already used").
- Test data added (test project only): category Smart watches; items D test cable 1m, D xlsx glass, D xlsx folder (DXA, DXB); repair code D9.

## Contract change requests
<!-- Append: date · session · what is needed (table / function / port / shared component / package) · why · Main's decision -->
- 2026-12-16 · Session B · **Blocking, all writes on the test project:** `private.touch()` (`supabase/functions.sql:46`) runs `update public.shop_events set at = now()` with no WHERE, and Supabase's safe-update guard refuses it ("UPDATE requires a WHERE clause"). Seen on owner Add item; every checked function that calls `touch()` (record_bill, restock, …) fails the same way. Suggested fix (Main): add `where true` (or the row's key) and re-apply to the test project. · Main's decision: —
- 2026-12-16 · D · `repairs.save`: make `cost` optional (`number | null` = keep the old cost) · editing a repair's name now makes the owner type the cost again, because the screen never loads the old cost (T1) · Main: pending
- 2026-12-16 · D · package for reading `.xlsx` (e.g. SheetJS) · import takes CSV only today ("Excel: Save as CSV"); the owner's sheet is Excel · optional; Main: pending

- 2026-12-16 · Main · decisions on D's two requests above: optional repair cost → done; `.xlsx` → `src/lib/xlsx.ts` `readXlsx` (Main adds `fflate`; D needs no package).
- 2026-12-16 · A · **Blocker, SQL (`supabase/functions.sql`)**: on the test project every `record_bill` fails with `21000 UPDATE requires a WHERE clause` (Supabase's `safeupdate` refuses UPDATEs without WHERE for API requests; psql runs of `security.sql` don't load it, so the tests passed). Cause: `private.touch()` line 47 `update public.shop_events set at = now()`. That function runs after every write, so every checked write is probably refused, not just bills. The same pattern is in `reveal_cost` (lines 729 and 734, `update private.cost_pin …`) and `save_settings` (line 984, `update public.settings …`). Fix: add `where id` / `where true` (or the key column) to each, then re-run on the test project. Nothing was written (the 400 rolled back the bill). · Main's decision: _pending_
- 2026-12-16 · C · **blocker, SQL:** on the test project every app write fails with "UPDATE requires a WHERE clause" (seen on New customer → `add_customer`). Cause: `private.touch()` (`supabase/functions.sql:47`) runs `update public.shop_events set at = now()` with no WHERE, which Supabase's safe-update guard refuses for API calls (the SQL tests don't hit it because they don't run through the API). Same pattern: `update private.cost_pin set fails = …` (lines 729, 734). Fix: add a WHERE (e.g. `where true`, or the row's key) and a test through the API. Also: `errorText` showed the raw Postgres text to the worker · Main: pending

## Notes between sessions
<!-- Append: date · from → to · note. Binding once Main confirms. -->
- 2026-12-16 · C → all · `waLink`/`telLink` now accept "98765 43210", "98765-43210" and "+91 …"; still `null` for anything that isn't a 6–9 mobile.
- 2026-12-16 · D → Main · a disabled worker's open screen keeps showing the last data: his calls fail with "Please log in again" and `auth.current()` is null, but the shell doesn't send him to the login screen until he reloads (`src/app`).

## Trap overrides
<!-- Append: date · session · trap id · what was allowed and why · approved by -->
