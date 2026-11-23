# progress.md: build log

> **Append-only.** Every session adds entries at the end of the right section; never edit or delete earlier entries.
> At merges, keep every entry from both sides.

## Stages
| Stage | Goal | Checkpoint | Status |
|---|---|---|---|
| 0 Foundation | Schema + RLS + checked functions, contracts + ports, shared UI, shell, owner email code, deploy | CHECKPOINT 0 | not started |
| 1 Screens on sample data | All owner and worker screens working in mock mode, phone-first | CHECKPOINT 1 = owner demo on his phone | — |
| 2 Real database | Switch to the test Supabase project, apply the owner's changes, security checks | CHECKPOINT 2 = two-phone test | — |
| 3 Go live | Real stock import, encrypted backups, PWA install, production project | CHECKPOINT 3 = go live | — |

## Session board
| Session | Stage | Status | Last commit | Waiting on |
|---|---|---|---|---|
| Main | 0 | ready to start | — | user: git init, Supabase test project |
| A: Counter | — | not started | — | CHECKPOINT 0 |
| B: Owner insights | — | not started | — | CHECKPOINT 0 |
| C: Customers & orders | — | not started | — | CHECKPOINT 0 |
| D: Stock-in & operations | — | not started | — | CHECKPOINT 0 |
| Integrator (merges) | — | starts at CHECKPOINT 1 | — | A–D Stage 1 done |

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

## Contract change requests
<!-- Append: date · session · what is needed (table / function / port / shared component / package) · why · Main's decision -->

## Notes between sessions
<!-- Append: date · from → to · note. Binding once Main confirms. -->

## Trap overrides
<!-- Append: date · session · trap id · what was allowed and why · approved by -->
