# context-A.md: Session A, Counter (worker screens)

**Branch:** `feat/counter` · **Folder:** `D:\client-project-2-A`
**Read first:** `CLAUDE.md`, `docs/claude-progressive.md`, this file, `docs/PLAN.md` (Screens → Worker; Customer on every sale; Categories; Price codes)

## Mission
Everything the worker does at the counter, fast on a phone with one hand:
- find stock for a phone model;
- make a sale with an item or code, the price sold at, and the customer;
- see their own day.
This replaces the owner digging through the shop and writing in the diary.

## Owned paths (only edit these)
`src/features/worker/**` (pages, components, tests)

## Never touch
`src/features/{owner,customers,orders,items,admin}/**`, `src/ports/**`, `src/contracts/**`, `src/components/**`, `src/app/**`, `supabase/**`, configs.
Need a change? Add a contract change request in `docs/progress.md`.

## Consumes (from Main)
- Ports: `items.search`, `items.byModel`, `items.byCode`, `categories.list`, `sales.record`, `sales.myDay`, `customers.search`, `customers.create`, `reorders.add`, `preorders.create`.
- Shared UI: `CategoryFilter`, `CustomerPicker`, `Sheet`, `ListRow`, `Pill`, `StatTile`, `Segmented`, `Toast`, `EmptyState`.

## Produces
Worker routes plugged into the shell's worker tab bar: `/w/stock`, `/w/sell`, `/w/day`.
(Orders and Customers tabs belong to Session C.)

---

## Stage 1: Screens on sample data (mock mode)
**Tasks:**
1. **Stock:**
   - search by phone model (fuzzy: "note 13", "iphone15") or item name;
   - `CategoryFilter` (Cables shows every type; type chips narrow it);
   - In stock / Low / Out filter;
   - rows show name, type, location, qty pill;
   - out-of-stock rows get "Add to reorder" and "Pre-order" (the pre-order opens C's form through the shared route).
2. **Sell:**
   - add lines by search or by typing a code (`OA` → resolves to its item and quality); qty stepper; "price sold at" with a numeric keypad;
   - `CustomerPicker` (optional for cash/UPI, **required for Udhar**); payment Cash / UPI / Udhar; total;
   - Save → toast "Sale saved · 7 left" with Undo (5 s);
   - **No cost, min price or profit anywhere.**
3. **My Day:** today's bills count and total, and a list of own sales (time, item, code, qty, price). No profit.

**Done when:**
- All three screens work at 375px wide in mock mode, light and dark.
- A mock sale lowers mock stock.
- Udhar can't be saved without a customer.
- Typing `OA` fills the item.
- `npx vitest run src/features/worker` is green.
- Searching "cover a15" finds the right items.

## Stage 2: Real database
**Tasks:**
- Switch to `VITE_DATA_MODE=supabase` on the test project.
- Handle server errors in plain words ("Out of stock: only 0 left").
- Sales go only through `sales.record` (checked function).
- Apply the owner's feedback from CHECKPOINT 1.

**Done when:**
- In the two-phone test, a worker sale of `OA` at ₹650 shows on the owner's Today within seconds.
- Worker screens make no request that returns cost fields (check the network tab).

## Stage 3: Polish
- Speed: Stock search under 200 ms on 1,000 items.
- Recent models remembered (localStorage, model ids only).
- Empty states, error states, final copy.

## Mock strategy
Ports in mock mode return deterministic sample items, codes and customers from `src/ports/mock/` (Main-owned). Never create your own fake data inside `features/worker`.

## Tests
```
npx vitest run src/features/worker
npx tsc -b
```

## Traps to watch
T1 (no costs on worker screens), T2 (sales only via `sales.record`), T5, T6, T8

## Handoff checklist (end of each stage)
- [ ] Tests and type-check green; every finished task given as a 📌 checkpoint and pushed.
- [ ] Entry appended to `docs/progress.md` (Log + your Session board row note) in this branch.
- [ ] Anything other sessions need → "Notes between sessions" in `docs/progress.md`.
