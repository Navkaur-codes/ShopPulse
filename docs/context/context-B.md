# context-B.md: Session B, Owner insights

**Branch:** `feat/owner` · **Folder:** `D:\client-project-2-B`
**Read first:** `CLAUDE.md`, `docs/claude-progressive.md`, this file, `docs/PLAN.md` (Screens → Admin; "i" button; Worker sales → owner analytics; Security)

## Mission
Give the owner the whole picture at a glance:
- today's sales and profit, live as the worker sells;
- day, month and year analytics, including any past date;
- each worker's sales;
- the ledger and expenses;
- private cost checks with ⓘ + PIN, and the cost PIN settings.
This replaces the handwritten diary.

## Owned paths (only edit these)
`src/features/owner/**`

## Never touch
Other `src/features/*`, `src/ports/**`, `src/contracts/**`, `src/components/**`, `src/app/**`, `supabase/**`, configs.
Need a change? Contract change request in `docs/progress.md`.

## Consumes (from Main)
- Ports: `analytics.today`, `analytics.day(date)`, `analytics.month(ym)`, `analytics.year(y)`, `analytics.byWorker`, `analytics.byCategory`, `sales.liveFeed` (Realtime), `ledger.list`, `expenses.create`, `workers.profile(id, range)`, `cost.reveal(itemOrCode, pin)`, `cost.setPin`, `cost.changePin`, `audit.list`, `devices.list`, `devices.logout`.
- Shared UI: `StatTile`, `Segmented`, `ListRow`, `Money` (masked + ⓘ), `HideAmountsToggle`, `Sheet`, chart helpers.

## Produces
Owner routes: `/o/today`, `/o/analytics`, `/o/ledger`, `/o/workers`, `/o/workers/:id`, `/o/activity`, `/o/devices`, `/o/settings/cost-pin`.

---

## Stage 1: Screens on sample data (mock mode)
**Tasks:**
1. **Today:**
   - sales, profit, net profit, bills, cash/UPI/udhar split with ▲/▼ vs yesterday;
   - live feed of worker sales;
   - items that went out of stock today; low stock; udhar due.
2. **Analytics** with Day · Month · Year tabs and a custom range:
   - **Day:** a date picker with ‹ › for previous/next day. Shows the full list of everything sold (time, item, code, qty, price sold at, profit, worker, customer, payment), plus that day's expenses, udhar given/collected, pre-orders delivered, and items gone out of stock.
   - **Month:** a bar per day; tapping a bar opens that day.
   - **Year:** a bar per month + yearly totals.
   - Category and type filters, top items, per-worker totals, CSV export (formula-injection safe).
   - At most 2–3 simple charts per tab, one axis each.
3. **Worker profiles:** sales by day; each line shows code, price sold at, profit; below-minimum sales flagged red; totals.
4. **Ledger and expenses:** every sale, expense, purchase, udhar and advance by date; add an expense.
5. **ⓘ cost reveal:** a PIN sheet → shows cost + min price for the set number of seconds → hides on tap, screen change or app going to the background.
6. **Cost PIN settings:** set, change (old PIN + email code), forgot (login password + email code), how long the cost stays visible (5/10/30 s).
7. **"Hide amounts" eye** blurs every ₹ figure on owner screens.
8. **Activity** (audit log, with filters) and **Devices** (log out one, or all).

**Done when:**
- All screens work at 375px in mock mode, light and dark.
- The Day view for any date lists every mock sale for that date.
- Month → tap a bar opens that day.
- Year shows 12 bars.
- The cost is not in the page before PIN entry (check the DOM).
- `npx vitest run src/features/owner` is green, including tests that totals equal the sum of the lines.

## Stage 2: Real database
- Switch to Supabase; the live feed uses Realtime; apply the owner's feedback.
- **Done when:** the two-phone test passes (worker sells `OA` ₹650 → Today, month and worker profile add ₹650 / ₹150 profit without a refresh); a wrong PIN is refused and logged; 5 wrong tries locks it.

## Stage 3: Polish
Number formatting, empty states for a new shop, speed on a year of data (Day view < 1 s).

## Mock strategy
Main's `src/ports/mock/` provides about 90 days of deterministic sample sales for charts. Never hard-code numbers in components.

## Tests
```
npx vitest run src/features/owner
npx tsc -b
```

## Traps to watch
T1 (cost only after PIN, never pre-loaded), T4, T5 (never cache analytics or costs), T6, T8

## Handoff checklist (end of each stage)
- [ ] Tests and type-check green; 📌 checkpoints committed and pushed.
- [ ] Entry appended to `docs/progress.md` in this branch.
- [ ] Notes for others → "Notes between sessions".
