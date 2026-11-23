# context-B.md: Session B, Owner insights

**Branch:** `feat/owner` · **Folder:** `D:\client-project-2-B`
**Read first:** `CLAUDE.md`, `docs/claude-progressive.md`, this file, `docs/PLAN.md` ("⭐ Approved by the client" + "Click-through → real build: security rules", "i" button, Security).
**UI spec (read-only, not in git):** `D:\client-project-2\clickthrough\src\screens\owner\Analytics.tsx` and `screens\owner\more\{Workers,Ledger,Security}.tsx` + `PinSettings` in `more\Settings.tsx`. Copy the layout and wording, not the data handling.

## Mission
The owner's picture of the shop:
- analytics for any day, month or year, split by Stock / Repair / On-spot / Pre-order, with repairs by code;
- worker profiles and accounts;
- the ledger and expenses;
- cost PIN settings, the activity log and devices.

## Owned paths (only edit these)
`src/features/owner/**`

## Never touch
Other `src/features/*`, `src/ports/**`, `src/contracts/**`, `src/components/**`, `src/app/**`, `src/lib/**`, `supabase/**`, configs.
Need a change? Contract change request in `docs/progress.md`.

## Produces (pages the shell already routes to)
- `AnalyticsPage` → `/o/analytics` (the owner's first tab; **no Today tab**)
- `WorkersPage` → `/o/more/workers`
- `LedgerPage` → `/o/more/ledger`
- `PinPage` → `/o/more/pin`
- `ActivityPage` → `/o/more/activity`
- `DevicesPage` → `/o/more/devices`

## Consumes (from Main)
- **Ports** (all owner-only, verified session):
  - `analytics.lines(from, to)`, `analytics.expenses(from, to)`, `analytics.udharFlow(from, to)`;
  - `ledger.list(from, to)`;
  - `workers.list/profile/create/resetPassword/setActive`;
  - `cost.pinStatus/changePin/resetPin/setSeconds`;
  - `audit.list`, `devices.list/logout/logoutOthers`, `expenses.add`, `auth.sendCode`.
- **Lib:** `summarize`, `byKind`, `repairsByCode`, `periodOf`, `billKind` (`src/lib/logic.ts`); `toCsv` (`src/lib/csv.ts`, formula-safe).
- **Shared UI:** the ui kit, `StatTile`, `Money` (honours Hide amounts), `SaleLineRow` with `owner`, `ExpenseSheet`, `CategoryFilter`, `SubPage`.

## Stage 1: Screens on sample data (mock mode)
1. **Analytics:**
   - Day · Month · Year, with ‹ › and a date or month picker;
   - category chips; Sales / Profit / Expenses / Net with ▲▼ and the same-span comparison;
   - bills and cash / UPI / udhar;
   - the **Stock / Repair / On-spot / Pre-order** split;
   - bars by hour, day or month (tap a bar to drill down);
   - Day: everything sold (rows below the minimum price in red), expenses, udhar given and collected;
   - Repairs by code; top items; by category; Export CSV.
2. **Workers:**
   - list with this month's sales; Add worker (name + password ≥ 10, needs an email code);
   - profile with Today / 7 / 30 days, Sales, Profit, "N below minimum", sales by day;
   - Reset password; Disable / Enable.
3. **Ledger & expenses:**
   - entries labelled Sale / Repair / On-spot / Pre-order / Bill (mixed), plus Expense (with who added it), Udhar paid and Advance;
   - in / out per day; Add expense;
   - a delivered pre-order shows only the balance on delivery day.
4. **Cost PIN:** status; Change (old PIN + new twice); Forgot (login password + email code); show for 5 / 10 / 30 s.
5. **Activity log** with filters (Logins / Cost reveals / PIN / Price edits) and **Devices** (log out one, log out all others).

**Done when:**
- All screens work at 375px in mock mode, light and dark.
- Day totals equal the sum of the listed lines; Month → tap a bar opens that day; Year shows 12 bars.
- Hide amounts blurs every ₹.
- `npx vitest run src/features/owner` is green.

## Stage 2: Real database
- Switch to Supabase; Analytics refreshes live via `live.subscribe`.
- **Done when:**
  - the two-phone test passes (worker bills `OA` ₹650 → Analytics and the profile add ₹650 sales / ₹150 profit without a refresh);
  - without a verified session, every owner port is denied;
  - a wrong PIN is logged.

## Stage 3: Polish
Empty states for a new shop; the Day view under 1 s on a year of data.

## Tests
```
npx vitest run src/features/owner
npx tsc -b
```

## Traps to watch
- **T1:** cost only after the PIN, never pre-loaded; `CostReveal` is Main's.
- **T5:** never cache analytics.
- **T4**, **T6**, **T8**.

## Handoff checklist (end of each stage)
- [ ] Tests and type-check green; 📌 checkpoints committed and pushed.
- [ ] Entry appended to `docs/progress.md`.
- [ ] Notes for others → "Notes between sessions".
