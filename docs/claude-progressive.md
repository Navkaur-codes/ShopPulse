# claude-progressive.md: current stage

> Rewritten by Main **before every stage**; imported by CLAUDE.md. Only *what is true right now*. Keep under 80 lines.

## Now
- **Stage:** 0 (Foundation): **in progress.** Only Main works now; sessions A–D start after CHECKPOINT 0.
- **Repo:** git on `main` (baseline `1af9988`). `clickthrough/` is gitignored and stays local.
- **UI spec = `D:\client-project-2\clickthrough` (finalised by the client, 23 Nov 2026; not in git).** Rebuild its screens, flows and wording in the real app; reuse its components (`clickthrough/src/ui.tsx`, `components/`) as the starting shared UI. Read PLAN.md "⭐ Approved by the client" first: then "Click-through → real build: security rules" (binding).
- **Old prototype v1** (`src/pages/**`, `src/data/seed.ts`): delete once replaced. Nothing from it ships.
- **Empty database at go-live.** The shop adds its products itself (Excel import or Add item). No sample data outside mock mode.
- **Done:** PLAN.md, prompts.md and `docs/context/context-A…D.md` match the approved click-through.
- **Databases:** the Supabase **test** project (`ammtcatcdsboyqvidsmx`) has the schema, and `supabase/tests/security.sql` passes there. It is for testing only. The **real (production) project is made later**, after the app is built.
- **Email codes: moved to go-live (user's decision, 15 Dec 2026).** The code is built (`send-code`, `manage-worker`, SQL checks); the Gmail, secrets, deploy and live test follow `docs/email-setup.md`. Until then the owner can't pass the code step on a real project, so screens are built and demoed in mock mode.
- **Live:** nothing yet. Target by the end of Stage 0: the app deployed on Cloudflare Pages (mock mode) with the security headers checked.
- **Next checkpoint:** CHECKPOINT 0 needs:
  - the schema, RLS and checked functions in `supabase/`;
  - contracts + ports with mock and Supabase modes;
  - the shared UI kit and app shell with the role guard;
  - the deploy live (mock mode; owner email-code login is tested at go-live, `docs/email-setup.md`);
  - contracts frozen.

## Stage 0 goals (Main only)
1. Git + `.gitignore` (`.env`, `node_modules`, `dist`, `.claude/worktrees/`) + first commit of the docs.
2. Add Vitest and `@supabase/supabase-js` (+ `vite-plugin-pwa` later). Folder skeleton: `src/app`, `src/contracts`, `src/ports`, `src/components`, `src/lib`, `src/features/{worker,owner,customers,orders,items,admin}`.
3. `supabase/schema.sql` + `supabase/policies.sql` + `supabase/functions.sql`:
   - all tables from PLAN.md "Data model" + "Data model changes" (categories only, optional price codes, repair codes, sale line kinds, pre-order cost/soft delete, expenses by anyone);
   - a `private` schema;
   - RLS default deny;
   - checked functions: `record_bill` (stock / repair / spot / preorder lines), `void_bill`, `restock`, `reorder_done`, `edit_price` (udhar + pre-order bargain), `pay_udhar`, `preorder_bought`, `preorder_deliver`, `delete_preorder`, `add_expense`, `search_customers`, `reveal_cost`, `set_cost_pin`, owner analytics (incl. by kind and repairs by code);
   - audit log triggers; `supabase/tests/*.sql` security tests.
4. `supabase/functions/send-code` (Gmail SMTP, port 465) + `manage-worker`; CORS = `APP_ORIGINS` only. Codes are checked in SQL (`verify_login_code`), so no `verify-code` function.
5. `src/contracts/*.ts` (types) and `src/ports/*.ts` (every data call; mock mode with deterministic sample data, Supabase mode for real).
6. Shared UI in "Counter Calm", ported from `clickthrough/src/ui.tsx` + `components/`: tab bar, sheet (portal, no slide animation), list row, stat tile, segmented control, pill, toast with undo, empty state, CostReveal (masked + ⓘ + server PIN), category chips, CustomerPicker, PriceEditSheet, ExpenseSheet, SaleLineRow, StockBrowser + ItemPickerSheet, ReorderList + AddReorderSheet, NewPreorderSheet.
7. App shell: login, owner code screen, role guard, owner and worker tab bars with placeholder pages per session.
8. `public/_headers` (CSP, HSTS, nosniff, referrer, permissions) and `.env.example`.
9. Deploy and verify live, then give the user the branch + worktree commands and rewrite this file for Stage 1.

## Temporary rules for this stage
- Mock mode is the default (`VITE_DATA_MODE=mock`) until CHECKPOINT 2.
- Test Supabase project only. The user creates it and pastes keys into `.env`, never into chat.
- 📌 checkpoint after every finished step; the user does every git write.
- **Push only at milestones (user's choice):** checkpoints give `git add` + `git commit`; `git push` and deploys only at a big milestone (end of a stage, a demo, go-live). Worktrees share the local repo, so merges need no push.

## Decisions pending (ask the owner; build with the default)
- Sold below minimum price → default: allow, flag red in the worker profile.
- Worker undoes a bill after saving → default: same worker within 10 minutes, then owner only.
- Udhar limit per customer → default: none.

## Worktree folders (created after CHECKPOINT 0)
| Session | Folder | Branch |
|---|---|---|
| Main | `D:\client-project-2` | `main` |
| A: Counter | `D:\client-project-2-A` | `feat/counter` |
| B: Owner insights | `D:\client-project-2-B` | `feat/owner` |
| C: Customers & orders | `D:\client-project-2-C` | `feat/customers` |
| D: Stock-in & operations | `D:\client-project-2-D` | `feat/stockin` |
