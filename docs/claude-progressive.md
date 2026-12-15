# claude-progressive.md: current stage

> Rewritten by Main **before every stage**; imported by CLAUDE.md. Only *what is true right now*. Keep under 80 lines.

## Now
- **Stage:** 1 (Screens on sample data). Sessions **A, B, C, D** work in parallel in their worktrees, started and checked by the **Integrator**. Main changes shared code only on request.
- **UI spec:** the approved click-through at `D:\client-project-2\clickthrough` (read-only, not in git). Copy its screens, flows and wording; follow PLAN.md "Click-through → real build: security rules" for the data.
- **Mode:** mock only (`VITE_DATA_MODE=mock`, the default; no `.env` needed). Mock login: names `owner`, `aman`, `ravi`, any password; email code `K7P-4QX-9MZ`; cost PIN `1234`. The mock enforces the server's rules (owner calls need the verified owner; no cost/min in worker data).
- **Live:** https://shelflekha.pages.dev (Cloudflare Pages, mock mode). Deploys only when the user pushes `release` at a milestone (`docs/deploy.md`).
- **Databases:** the Supabase **test** project has the schema, and `supabase/tests/security.sql` passes there. It is used from Stage 2. The real project is made at go-live.
- **Email codes:** built; the Gmail setup and live test are at go-live (`docs/email-setup.md`).

## Frozen contracts (change only through Main: append a request to docs/progress.md → "Contract change requests")
- `src/contracts/*` (types + `Ports`), `src/ports/*` (`api`, `useData`, mock, supabase), `src/lib/*` (except C's `whatsapp.ts`), `supabase/**`.
- Shared UI in `src/components/`: `ui.tsx` (kit + `Loading`), `state.tsx` (`useApp`, `useSession`, `errorText`, toasts), `CostReveal`, `customers.tsx` (`CustomerPicker`, `NewCustomerSheet`), `sheets.tsx` (`ExpenseSheet`, `PriceEditSheet`, `lastEdit`), `SaleLineRow`, `stock.tsx` (`StockBrowser`, `ItemPickerSheet`), `orders.tsx` (`ReorderList`, `AddReorderSheet`, `NewPreorderSheet`).
- App shell `src/app/*`: routes are fixed; each session replaces only its placeholder pages (see its context file).

## How pages are written
- Data: `const { data, error } = useData(() => api.x.y(), [deps])`; show `<Loading error={error} />` until `data` arrives. Writes: `await api.x.y(...)` in try/catch, showing `errorText(e)`; success → `toast(text, undo?)`.
- `CustomerPicker` works with `Customer` objects. Costs appear only through `CostReveal`; never load a cost yourself.
- CSP: `style-src 'self'`, so no `<style>` tags or libraries that inject them (React `style={…}` is fine). No new packages without a request.
- Look: CLAUDE.md §7 + §8a, same components everywhere, phone first (375px), light and dark.

## Stage 1 goals (details and "Done when" in docs/context/context-<A|B|C|D>.md)
- **A Counter** (`src/features/worker`): Stock, Bill (stock + repair + on-spot), My Day (+ expense, Log out).
- **B Owner insights** (`src/features/owner`): Analytics, Workers, Ledger & expenses, Cost PIN, Activity, Devices.
- **C Customers & orders** (`src/features/customers`, `src/features/orders`, `src/lib/whatsapp.ts`): Orders (pre-orders + reorder), worker Customers + Udhar, owner Customers + offers, Message templates.
- **D Stock-in & operations** (`src/features/items`, `src/features/admin`): owner Stock (add, import, restock, reorder Done), Repair codes, Categories, Shop settings.

## CHECKPOINT 1 (run by the Integrator, not Main)
- Every session's "Done when" met; tests + `npx tsc -b` green; each branch touches only its owned paths (+ `docs/progress.md`).
- Merges A → B → C → D into `main`; full tests + build green.
- Milestone: the user pushes `main` and `release`; the owner tries the whole app on his phone at shelflekha.pages.dev; his feedback goes here for Stage 2.

## Temporary rules for this stage
- Mock mode only; no session touches Supabase or `.env`.
- 📌 checkpoint after every finished task, to the Integrator; the user does every git write.
- **Push only at milestones (user's choice):** checkpoints give `git add` + `git commit`; `git push` and `git push origin main:release` only at a milestone. Worktrees share the local repo, so merges need no push.

## Decisions pending (ask the owner at CHECKPOINT 1; build with the default)
- Sold below minimum price → default: allow, flag red in the worker profile.
- Worker undoes a bill after saving → default: same worker within 10 minutes, then owner only.
- Udhar limit per customer → default: none.

## Worktree folders
| Session | Folder | Branch |
|---|---|---|
| Main / Integrator | `D:\client-project-2` | `main` |
| A: Counter | `D:\client-project-2-A` | `feat/counter` |
| B: Owner insights | `D:\client-project-2-B` | `feat/owner` |
| C: Customers & orders | `D:\client-project-2-C` | `feat/customers` |
| D: Stock-in & operations | `D:\client-project-2-D` | `feat/stockin` |
