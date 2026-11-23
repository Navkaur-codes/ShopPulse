# context-A.md: Session A, Counter (worker screens)

**Branch:** `feat/counter` · **Folder:** `D:\client-project-2-A`
**Read first:** `CLAUDE.md`, `docs/claude-progressive.md`, this file, `docs/PLAN.md` ("⭐ Approved by the client" + "Click-through → real build: security rules").
**UI spec (read-only, not in git):** `D:\client-project-2\clickthrough\src\screens\worker\{Stock,Bill,BillSheets,MyDay}.tsx`. Copy the layout, flow and wording. Do not copy its data handling: the security rules table says what changes.

## Mission
What the worker does at the counter, fast with one hand:
- find stock for a phone model;
- bill a customer for stock, repair and on-spot lines in one bill;
- see their own day and add an expense.

## Owned paths (only edit these)
`src/features/worker/**`

## Never touch
Other `src/features/*`, `src/ports/**`, `src/contracts/**`, `src/components/**`, `src/app/**`, `src/lib/**`, `supabase/**`, configs.
Need a change? Add a contract change request in `docs/progress.md`.

## Produces (pages the shell already routes to; Main left placeholders)
- `StockPage` → `/w/stock`
- `BillPage` → `/w/bill`
- `MyDayPage` → `/w/day`

(Orders and Customers belong to Session C.)

## Consumes (from Main)
- **Ports** (`src/ports`): `catalog.items/categories/repairs`, `bills.record`, `bills.void`, `bills.myDay`, `expenses.add`, `settings.get`.
- **Lib:** `findCode`, `searchItems`, `stockState`, `billTotal` from `src/lib/logic.ts`; `rupees` etc. from `src/lib/format.ts`.
- **Shared UI** (`src/components`):
  - the ui kit: `Card`, `Row`, `Field`, `MoneyInput`, `Stepper`, `Segmented`, `Toast`, `Empty`, `StatTile`, …;
  - `StockBrowser`, `ItemPickerSheet`, `CustomerPicker`, `AddReorderSheet`, `NewPreorderSheet`, `ExpenseSheet`, `SaleLineRow`.

## Stage 1: Screens on sample data (mock mode)
1. **Stock:**
   - `StockBrowser` (model/item search, category chips, All / In stock / Low / Out);
   - an out-of-stock row gets **Add to reorder** (`AddReorderSheet`) and **Pre-order** (`NewPreorderSheet`).
2. **Bill:**
   - one code box: a stock quality code (`OA`) or a repair code (`F1`, which asks for the charge);
   - **Stock / Repair / On-spot** buttons; on-spot takes name + CP + SP typed by the worker;
   - qty stepper (capped at stock for stock lines) and price per line;
   - `CustomerPicker` (required for Udhar); Cash / UPI / Udhar;
   - the total bar sits above the tab bar;
   - Save → `bills.record` → toast "Bill saved · ₹… · N left" with Undo (`bills.void`).
   - The default price comes from the item's or code's **suggested price**.
   - **No cost, min or profit is ever shown.** The only exception is the CP the worker types for an on-spot line, on that unsaved line.
3. **My Day:** bills today, total billed, cash / UPI / udhar, my bills (`SaleLineRow` without `owner`), my expenses + Add expense, Log out.

**Done when:**
- All three screens work at 375px in mock mode, light and dark.
- A mock bill with stock + repair + on-spot lines lowers stock only for the stock line.
- Udhar can't be saved without a customer.
- `OA` fills the quality and `F1` asks for the charge.
- "cover a15" finds the right items.
- `npx vitest run src/features/worker` is green.

## Stage 2: Real database
- `VITE_DATA_MODE=supabase` on the test project.
- Server errors in plain words ("Only 0 of OA left").
- **Done when:** the worker bills `OA` at ₹650 → the owner's Analytics shows it within seconds, and the network tab shows no response with cost fields.

## Stage 3: Polish
Search under 200 ms on 1,000 items; recent models (localStorage, model names only); empty and error states; final copy.

## Tests
```
npx vitest run src/features/worker
npx tsc -b
```

## Traps to watch
- **T1:** no cost on worker screens.
- **T2:** bills only through `bills.record`.
- **T5**, **T6**, **T8**.
- Never create fake data in `features/worker`: mock data comes from `src/ports/mock/`.

## Handoff checklist (end of each stage)
- [ ] Tests and type-check green; 📌 checkpoints committed and pushed.
- [ ] Entry appended to `docs/progress.md`.
- [ ] Notes for others → "Notes between sessions".
