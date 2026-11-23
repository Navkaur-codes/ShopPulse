# claude-progressive.md: current stage

> Rewritten by Main **before every stage**; imported by CLAUDE.md. Only *what is true right now*. Keep under 80 lines.

## Now
- **Stage:** 0 (Foundation): **prepared, not started.** Only Main works now; sessions A–D start after CHECKPOINT 0.
- **Repo:** `D:\client-project-2` is **not a git repo yet**. MAIN-0 begins by giving the user the git init / first-commit commands.
- **UI spec = `clickthrough/` (finalised by the client, 23 Nov 2026).** Rebuild its screens, flows and wording in the real app; reuse its components (`clickthrough/src/ui.tsx`, `components/`) as the starting shared UI. Read PLAN.md "⭐ Approved by the client" first: it overrides older parts of the plan (no Today tab, categories only, Repair codes, On-spot, worker expenses, new pre-order flow).
- **Old prototype v1** (`src/pages/**`, `src/data/seed.ts`): delete once replaced. Nothing from it ships.
- **Empty database at go-live.** The shop adds its products itself (Excel import or Add item). No sample data outside mock mode.
- **Before splitting:** Main updates `docs/context/context-A…D.md` to match the approved list (remove types and the Today tab; add Bill, Repair, On-spot, worker expenses).
- **Live:** nothing yet. Target by the end of Stage 0: "hello + login" deployed on Cloudflare Pages against the **test** Supabase project.
- **Next checkpoint:** CHECKPOINT 0 needs:
  - the schema, RLS and checked functions in `supabase/`;
  - contracts + ports with mock and Supabase modes;
  - the shared UI kit and app shell with the role guard;
  - the owner email-code login working;
  - the deploy live;
  - contracts frozen.

## Stage 0 goals (Main only)
1. Git + `.gitignore` (`.env`, `node_modules`, `dist`, `.claude/worktrees/`) + first commit of the docs.
2. Add Vitest and `@supabase/supabase-js` (+ `vite-plugin-pwa` later). Folder skeleton: `src/app`, `src/contracts`, `src/ports`, `src/components`, `src/lib`, `src/features/{worker,owner,customers,orders,items,admin}`.
3. `supabase/schema.sql` + `supabase/policies.sql` + `supabase/functions.sql`:
   - all tables from PLAN.md "Data model" + "Data model changes" (categories only, optional price codes, repair codes, sale line kinds, pre-order cost/soft delete, expenses by anyone);
   - a `private` schema;
   - RLS default deny;
   - checked functions: `record_bill` (stock / repair / spot / preorder lines), `restock`, `reorder_done`, `edit_price` (udhar + pre-order bargain), `pay_udhar`, `preorder_bought`, `preorder_deliver`, `add_expense`, `reveal_cost`, `set_cost_pin`, owner analytics (incl. by kind and repairs by code);
   - audit log triggers.
4. `supabase/functions/send-code` + `verify-code` (Gmail SMTP, port 465, CORS = `APP_ORIGINS`).
5. `src/contracts/*.ts` (types) and `src/ports/*.ts` (every data call; mock mode with deterministic sample data, Supabase mode for real).
6. Shared UI in "Counter Calm", ported from `clickthrough/src/ui.tsx` + `components/`: tab bar, sheet (portal, no slide animation), list row, stat tile, segmented control, pill, toast with undo, empty state, money (masked + ⓘ), category chips, CustomerPicker, PriceEditSheet, ExpenseSheet.
7. App shell: login, owner code screen, role guard, owner and worker tab bars with placeholder pages per session.
8. `public/_headers` (CSP, HSTS, nosniff, referrer, permissions) and `.env.example`.
9. Deploy and verify live, then give the user the branch + worktree commands and rewrite this file for Stage 1.

## Temporary rules for this stage
- Mock mode is the default (`VITE_DATA_MODE=mock`) until CHECKPOINT 2.
- Test Supabase project only. The user creates it and pastes keys into `.env`, never into chat.
- 📌 checkpoint after every finished step; the user does every git write.

## Decisions pending (ask the owner; build with the default)
- Sold below minimum price → default: allow, flag red in the worker profile.
- Worker edits a sale after saving → default: within 10 minutes, then owner only.
- Udhar limit per customer → default: none.

## Worktree folders (created after CHECKPOINT 0)
| Session | Folder | Branch |
|---|---|---|
| Main | `D:\client-project-2` | `main` |
| A: Counter | `D:\client-project-2-A` | `feat/counter` |
| B: Owner insights | `D:\client-project-2-B` | `feat/owner` |
| C: Customers & orders | `D:\client-project-2-C` | `feat/customers` |
| D: Stock-in & operations | `D:\client-project-2-D` | `feat/stockin` |
